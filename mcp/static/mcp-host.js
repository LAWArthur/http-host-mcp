// mcp-host.js — utility library auto-injected into every hosted page
// Provides widgets and helpers for MCP-hosted HTML pages.

// --- FilePicker: wraps a text input + button, clicking opens native file dialog ---
// The input MUST be type="text" (not type="file").
// The button text can be anything. Example:
//   <file-picker>
//     <input type="text" name="myfile" placeholder="Paste URL or click...">
//     <button type="button">Browse...</button>
//   </file-picker>
class FilePicker extends HTMLElement {
  connectedCallback() {
    // Defer so children are fully parsed before we query them.
    setTimeout(() => this.setup());
  }

  setup() {
    const input = this.querySelector("input");
    const button = this.querySelector("button");
    if (!input || !button) return;

    const origText = button.textContent || "...";

    button.addEventListener("click", async () => {
      button.disabled = true;
      button.textContent = "...";
      try {
        const res = await fetch("/api/file-path");
        const data = await res.json();
        if (data.path) {
          input.value = data.path;
        }
      } catch {
        // keep old value on error
      } finally {
        button.disabled = false;
        button.textContent = origText;
      }
    });
  }
}

customElements.define("file-picker", FilePicker);
