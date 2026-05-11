import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { PageManager } from "./page-manager.js";

const FORM_DESCRIPTION =
  "Use enctype='multipart/form-data' when the form includes actual file inputs. " +
  "Text fields are returned as-is. File inputs are saved to temp and the saved path is returned. " +
  "A <file-picker> custom element is available for native file selection. " +
  "Use this exact structure — only class, style, placeholder, and button text may be changed: " +
  "<file-picker><input type='text' name='[FIELD]' placeholder='[PLACEHOLDER]'><button type='button'>[BUTTON]</button></file-picker>";

export function registerTools(
  server: McpServer,
  pageManager: PageManager,
  staticFiles: string[],
) {
  const staticList =
    staticFiles.length > 0
      ? "Available static files: " + staticFiles.join(", ")
      : "No static files available.";

  server.registerTool(
    "host_html",
    {
      description:
        "Host an HTML page and open it in the browser. " +
        "Use mode='display' to show a page and return immediately. " +
        "Use mode='form' to wait for form submission and return the submitted data. " +
        staticList +
        ". " +
        FORM_DESCRIPTION,
      inputSchema: {
        html: z.string().min(1).describe("Full HTML content to host"),
        mode: z
          .enum(["display", "form"])
          .describe(
            "display: show page and return immediately; form: block until form POST",
          ),
        timeout: z
          .number()
          .positive()
          .optional()
          .describe(
            "Timeout in seconds for display mode only (default: 300). Form mode blocks indefinitely.",
          ),
      },
    },
    async ({ html, mode, timeout }, extra) => {
      const result = await pageManager.host(html, mode, timeout, extra.signal);

      return {
        content: [
          { type: "text" as const, text: JSON.stringify(result, null, 2) },
        ],
      };
    },
  );

  server.registerTool(
    "close_page",
    {
      description: "Close a hosted page by its ID.",
      inputSchema: {
        page_id: z.string().min(1).describe("The page ID to close"),
      },
    },
    async ({ page_id }) => {
      const success = pageManager.close(page_id);
      return {
        content: [
          {
            type: "text" as const,
            text: JSON.stringify({ success }),
          },
        ],
      };
    },
  );
}
