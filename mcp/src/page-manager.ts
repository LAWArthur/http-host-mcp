import type { Request } from "express";
import { v4 as uuidv4 } from "uuid";
import open from "open";
import { HttpServer, type PageHandlers } from "./http-server.js";

const DEFAULT_DISPLAY_TIMEOUT = 300; // 5 minutes

type PageEntry = {
  mode: "display" | "form";
  timer?: NodeJS.Timeout;
  resolve?: (data: Record<string, string>) => void;
  reject?: (err: Error) => void;
};

export type HostResult = {
  page_id: string;
  url: string;
};

function confirmHtml(data: Record<string, string>): string {
  const rows = Object.entries(data)
    .map(([k, v]) => `<tr><td>${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
    .join("");
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Submitted</title></head>
<body style="display:flex;align-items:center;justify-content:center;height:100vh;margin:0;font-family:sans-serif;text-align:center">
  <div>
    <h2>Submitted</h2>
    <table style="margin:0 auto;border-collapse:collapse">${rows}</table>
    <p style="color:#888;font-size:14px">You may close this tab now.</p>
  </div>
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const HOST_SCRIPT = '<script src="/static/mcp-host.js"></script>';

function injectHostScript(html: string): string {
  const headMatch = html.match(/<head[^>]*>/i);
  if (headMatch) {
    return html.replace(headMatch[0], headMatch[0] + HOST_SCRIPT);
  }
  const bodyMatch = html.match(/<body[^>]*>/i);
  if (bodyMatch) {
    return html.replace(bodyMatch[0], bodyMatch[0] + HOST_SCRIPT);
  }
  return HOST_SCRIPT + html;
}

export class PageManager {
  private httpServer = new HttpServer();
  private pages = new Map<string, PageEntry>();
  private serverStarted = false;
  private staticDir: string;

  constructor(staticDir: string) {
    this.staticDir = staticDir;
  }

  private async ensureServer(): Promise<void> {
    if (!this.serverStarted) {
      await this.httpServer.start(this.staticDir);
      this.serverStarted = true;
    }
  }

  async host(
    html: string,
    mode: "display" | "form",
    timeoutSeconds?: number,
    signal?: AbortSignal,
  ): Promise<HostResult | Record<string, string>> {
    await this.ensureServer();

    const pageId = uuidv4();
    const entry: PageEntry = { mode };
    this.pages.set(pageId, entry);

    const finalHtml = injectHostScript(html);

    const handlers: PageHandlers = {
      onGet: (_req, res) => {
        res.type("text/html").send(finalHtml);
      },
      onPost: (req, res) => {
        if (mode === "display") {
          res.status(403).send("Form submission not allowed in display mode");
          return;
        }
        const data = extractFormData(req);
        res.type("text/html").send(confirmHtml(data));
        this.cleanup(pageId);
        entry.resolve?.(data);
      },
    };

    this.httpServer.register(pageId, handlers);

    const url = `http://127.0.0.1:${this.httpServer.getPort()}/pages/${pageId}`;
    await open(url);

    if (mode === "display") {
      const timeout = timeoutSeconds ?? DEFAULT_DISPLAY_TIMEOUT;
      entry.timer = setTimeout(() => {
        this.cleanup(pageId);
      }, timeout * 1000);
    }

    if (signal) {
      signal.addEventListener(
        "abort",
        () => {
          this.cleanup(pageId);
          entry.reject?.(new Error("Tool call cancelled"));
        },
        { once: true },
      );
    }

    if (mode === "display") {
      return { page_id: pageId, url };
    }

    return new Promise<Record<string, string>>((resolve, reject) => {
      entry.resolve = resolve;
      entry.reject = reject;
    });
  }

  close(pageId: string): boolean {
    const entry = this.pages.get(pageId);
    if (!entry) return false;
    clearTimeout(entry.timer);
    this.cleanup(pageId);
    entry.reject?.(new Error("Page closed"));
    return true;
  }

  private cleanup(pageId: string): void {
    const entry = this.pages.get(pageId);
    if (!entry) return;
    clearTimeout(entry.timer);
    this.pages.delete(pageId);
    this.httpServer.unregister(pageId);

    if (this.pages.size === 0) {
      this.httpServer.stop();
      this.serverStarted = false;
    }
  }

  async shutdown(): Promise<void> {
    for (const [id, entry] of this.pages) {
      clearTimeout(entry.timer);
      entry.reject?.(new Error("Server shutting down"));
      this.httpServer.unregister(id);
    }
    this.pages.clear();
    await this.httpServer.stop();
    this.serverStarted = false;
  }
}

function extractFormData(req: Request): Record<string, string> {
  const result: Record<string, string> = {};

  // Text fields
  for (const [key, value] of Object.entries(req.body)) {
    if (typeof value === "string") {
      result[key] = value;
    } else if (value !== undefined && value !== null) {
      result[key] = String(value);
    }
  }

  // File fields
  const files = req.files as Express.Multer.File[] | undefined;
  if (files && files.length > 0) {
    for (const file of files) {
      const existing = result[file.fieldname];
      if (existing !== undefined) {
        result[file.fieldname] = existing + "\n" + file.path;
      } else {
        result[file.fieldname] = file.path;
      }
    }
  }

  return result;
}
