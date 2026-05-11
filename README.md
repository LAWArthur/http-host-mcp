# http-host-mcp

A local MCP server that lets AI agents host HTML pages and capture form submissions.
Includes a curated static asset library and an interactive interview system for
gathering complex user input.

## Project structure

```
http-host-mcp/
├── mcp/                    # MCP server source
│   ├── src/
│   │   ├── index.ts        # Entry point: McpServer + StdioServerTransport
│   │   ├── tools.ts        # MCP tool definitions (host_html, close_page)
│   │   ├── http-server.ts  # Express HTTP server + native file picker API
│   │   └── page-manager.ts # Page lifecycle, form capture, auto-injection
│   ├── static/             # Auto-served static assets
│   │   ├── tailwind.js
│   │   ├── bootstrap.min.css / .bundle.min.js
│   │   ├── alpine.min.js
│   │   └── mcp-host.js
│   ├── package.json
│   └── tsconfig.json
├── agents/
│   └── form-builder.md     # Subagent: builds HTML forms, calls host_html
├── skills/
│   └── ask-good-questions/
│       └── Skill.md        # Guides the main agent on when/how to ask questions
├── AGENTS.md               # Combined instructions — copy to global CLAUDE.md
└── README.md
```

## Installing the MCP server

```bash
cd mcp
npm install
npm run build
```

Then add it to your MCP client configuration. For example, in Claude Code's `.mcp.json`:

```json
{
  "http-host-mcp": {
    "type": "stdio",
    "command": "npx",
    "args": [
      "tsx",
      "E:/Projects/http-host-mcp/mcp/src/index.ts"
    ],
    "env": {}
  }
}
```

Other MCP-compatible clients can use the same server via stdio transport.

The server exposes two tools:

- **`host_html`** — host an HTML page, open browser, optionally wait for form submission
- **`close_page`** — close a hosted page by ID

## Static assets

Files in `mcp/static/` are auto-served at `/static/<filename>`. The tool description
lists all available files so agents know what to reference. `mcp-host.js` is auto-injected
into every hosted page — agents do not need to include it manually.

| File | Source |
|---|---|
| `tailwind.js` | [Tailwind CSS Play CDN](https://cdn.tailwindcss.com) (browser runtime, generates styles on the fly) |
| `bootstrap.min.css` | [Bootstrap 5.3](https://cdn.jsdelivr.net/npm/bootstrap@5.3/dist/css/bootstrap.min.css) |
| `bootstrap.bundle.min.js` | [Bootstrap 5.3](https://cdn.jsdelivr.net/npm/bootstrap@5.3/dist/js/bootstrap.bundle.min.js) (includes Popper) |
| `alpine.min.js` | [Alpine.js v3](https://cdn.jsdelivr.net/npm/alpinejs@3/dist/cdn.min.js) |
| `mcp-host.js` | Project-authored — auto-injected library providing `<file-picker>` and future widgets |

## Using the interview system

The form-builder subagent and ask-good-questions guidance help the AI gather complex
input from users through interactive browser forms instead of plain-text back-and-forth.

### Deploy the subagent

Copy `agents/form-builder.md` to your client's agent directory (e.g. `.claude/agents/` for Claude Code).
The subagent knows how to build HTML forms using the available static assets and file-picker,
then calls `host_html(mode="form")` to host them and wait for submission.

### Load the question-design guidance (recommended)

Copy the contents of `AGENTS.md` into your global system prompt (e.g. `~/.claude/CLAUDE.md`
for Claude Code). This loads the question-design principles into every session, so the
agent always knows when to reach for a form vs. a simple single-choice question.

Alternatively, deploy the skill: `skills/ask-good-questions/` → `.claude/skills/`.
However, skills use progressive disclosure — the body only loads after the skill is
triggered, so the decision framework may not be available when the agent first decides
which tool to use. Embedding in the global prompt avoids this.

### What the form-builder can build

- Sliders for numeric ranges with live value readout
- File pickers via native OS dialog (returns `file:///` URLs)
- Conditional sections that show/hide based on prior answers
- Checkbox groups, radio groups, select dropdowns
- Text areas for free-form input
- Live visual previews alongside controls
- Multi-step flows with tabs
