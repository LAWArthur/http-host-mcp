import { readdirSync, statSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { PageManager } from "./page-manager.js";
import { registerTools } from "./tools.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectRoot = join(__dirname, "..");
const staticDir = join(projectRoot, "static");

function scanStaticFiles(): string[] {
  try {
    const entries = readdirSync(staticDir, { recursive: true }) as string[];
    return entries
      .filter((e) => statSync(join(staticDir, e)).isFile() && e !== "mcp-host.js")
      .map((f) => "/static/" + f.replace(/\\/g, "/"));
  } catch {
    return [];
  }
}

async function main() {
  const staticFiles = scanStaticFiles();
  const pageManager = new PageManager(staticDir);

  const server = new McpServer({
    name: "http-host-mcp",
    version: "1.0.0",
  });

  registerTools(server, pageManager, staticFiles);

  const transport = new StdioServerTransport();
  await server.connect(transport);

  const shutdown = async () => {
    await pageManager.shutdown();
    await server.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start MCP server:", err);
  process.exit(1);
});
