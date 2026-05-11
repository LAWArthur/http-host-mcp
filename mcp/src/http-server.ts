import express, { type Request, type Response } from "express";
import { readdirSync, statSync, mkdirSync } from "fs";
import { join, extname } from "path";
import { tmpdir } from "os";
import { randomUUID } from "crypto";
import { execSync } from "child_process";
import multer from "multer";
import getPort from "get-port";

const uploadDir = join(tmpdir(), "http-host-mcp-uploads");
mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (_req, file, cb) => {
      cb(null, randomUUID() + extname(file.originalname));
    },
  }),
});

export type PageHandlers = {
  onGet: (req: Request, res: Response) => void;
  onPost: (req: Request, res: Response) => void;
};

export class HttpServer {
  private app: express.Application | null = null;
  private server: ReturnType<typeof express.prototype.listen> | null = null;
  private port: number = 0;
  private pages = new Map<string, PageHandlers>();
  private staticDir: string | null = null;

  async start(staticDir?: string): Promise<number> {
    if (this.server) return this.port;

    this.port = await getPort();
    this.app = express();

    if (staticDir) {
      this.staticDir = staticDir;
      this.app.use("/static", express.static(staticDir));
    }

    // Native file picker endpoint
    this.app.get("/api/file-path", (_req, res) => {
      try {
        const path = openFilePicker();
        if (path) {
          res.json({ path });
        } else {
          res.json({ path: null });
        }
      } catch (err: any) {
        res.status(500).json({ error: err.message });
      }
    });

    this.app.get("/pages/:id", (req, res) => {
      const page = this.pages.get(req.params.id);
      if (page) {
        page.onGet(req, res);
      } else {
        res.status(404).send("Page not found");
      }
    });

    this.app.use(express.urlencoded({ extended: true }));
    this.app.use(express.json());

    this.app.post("/pages/:id", upload.any(), (req, res) => {
      const pageId = String(req.params.id);
      const page = this.pages.get(pageId);
      if (page) {
        page.onPost(req, res);
      } else {
        res.status(404).send("Page not found");
      }
    });

    // Reject POSTs to any other URL
    this.app.post("*", (_req, res) => {
      res.status(403).send("POST not allowed here");
    });

    return new Promise((resolve, reject) => {
      this.server = this.app!.listen(this.port, "127.0.0.1", () =>
        resolve(this.port),
      );
      this.server.on("error", reject);
    });
  }

  listStaticFiles(): string[] {
    if (!this.staticDir) return [];
    try {
      const entries = readdirSync(this.staticDir, {
        recursive: true,
      }) as string[];
      return entries
        .filter((e) => statSync(join(this.staticDir!, e)).isFile())
        .map((f) => "/static/" + f.replace(/\\/g, "/"));
    } catch {
      return [];
    }
  }

  register(pageId: string, handlers: PageHandlers): void {
    this.pages.set(pageId, handlers);
  }

  unregister(pageId: string): void {
    this.pages.delete(pageId);
  }

  getPort(): number {
    return this.port;
  }

  getPageCount(): number {
    return this.pages.size;
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          this.server = null;
          this.app = null;
          resolve();
        });
      } else {
        resolve();
      }
    });
  }
}

function openFilePicker(): string | null {
  const raw = pickFileRaw();
  if (!raw) return null;
  return pathToFileUrl(raw);
}

function pickFileRaw(): string | null {
  if (process.platform === "win32") {
    const script =
      "[Console]::OutputEncoding=[Text.Encoding]::UTF8;" +
      "Add-Type -AssemblyName System.Windows.Forms;" +
      "$d=New-Object System.Windows.Forms.OpenFileDialog;" +
      "$d.Title='Select a file';" +
      "if($d.ShowDialog() -eq 'OK'){$d.FileName}";
    const out = execSync(
      `powershell -NoProfile -Command "${script}"`,
      { encoding: "utf-8", timeout: 60000 },
    );
    return out.trim() || null;
  }

  if (process.platform === "darwin") {
    const out = execSync(
      `osascript -e 'POSIX path of (choose file with prompt "Select a file")'`,
      { encoding: "utf-8", timeout: 60000 },
    );
    return out.trim() || null;
  }

  const out = execSync(
    "zenity --file-selection --title='Select a file' 2>/dev/null",
    { encoding: "utf-8", timeout: 60000, shell: "/bin/bash" },
  );
  return out.trim() || null;
}

function pathToFileUrl(p: string): string {
  const normalized = p.replace(/\\/g, "/");
  if (normalized.match(/^[A-Za-z]:/)) {
    return "file:///" + normalized;
  }
  if (normalized.startsWith("/")) {
    return "file://" + normalized;
  }
  return "file:///" + normalized;
}
