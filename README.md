# Ask Lumo AI

A polished, production-grade Firefox extension that lets you invoke **Lumo AI** on any selected webpage text — explain, translate, rewrite, analyze, research, and debug code directly from Firefox.

> **Not affiliated with Proton.** This is an independent, open-source extension that uses Lumo AI's public web interface under the same terms as a regular visitor. See the [Disclaimer](#disclaimer) section.

## Table of Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [How the Lumo AI Integration Works](#how-the-lumo-integration-works)
- [Project Structure](#project-structure)
- [Installation](#installation)
  - [Temporary install (for testing)](#temporary-install-for-testing)
  - [Permanent install (signed XPI)](#permanent-install-signed-xpi)
- [Development](#development)
- [Build Instructions](#build-instructions)
- [Usage](#usage)
- [Keyboard Shortcuts](#keyboard-shortcuts)
- [Privacy](#privacy)
- [Permissions](#permissions)
- [Security Model](#security-model)
- [Localization](#localization)
- [Accessibility](#accessibility)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)
- [Disclaimer](#disclaimer)

## Features

- **Thirteen action categories** with 50+ prebuilt actions:
  - 💭 Common Questions — TL;DR, ELI5, fact-check, debate, opinion
  - 🌍 Translate — 12 languages + custom language
  - 📄 Grammar Helper — correct, lengthen, shorten, formalize, rewrite, fix spelling
  - 🔍 Critical Thinking — assumptions, counterarguments, fallacies, new perspectives
  - 🖥 Code Helper — debug, improve, optimize, explain, convert, comment, security-check
  - 🥘 Chef Helper — recipes, substitutes, nutrition, food safety, vegetarian alternatives
  - 🔬 Research Helper — find sources, analyze data, deep dive, opposing views, evidence
  - + More.....
- **Smart context detection** — automatically prioritizes the most relevant category based on what you selected (code, recipe, article, paragraph).
- **Floating selection button** — appears next to selected text; click it to open the action menu.
- **Right-click context menu** — full hierarchy: `Ask Lumo AI → Category → Action`.
- **Toolbar popup** — browse categories, run with default action, view history, jump to settings.
- **Response panel** — side panel with:
  - Streaming responses (live, token-by-token)
  - Markdown rendering (headings, lists, tables, blockquotes, links)
  - Fenced code blocks with per-block "Copy" button
  - Inline code styling
  - Copy response / Regenerate / New conversation / Open in Lumo AI
  - Loading and error states with friendly messages
- **Continue conversation** — ask follow-up questions; the assistant keeps context for the session.
- **Settings page** with tabs:
  - General — floating button, context menu, default action, default language, theme
  - AI — model, response length, temperature, timeout, connection test
  - Privacy — history toggle, history limits, clear history, clear all data, full data & permissions audit
  - Shortcuts — Firefox shortcut management instructions
  - About — integration documentation and disclaimer
- **Themes** — System / Light / Dark, with automatic OS preference detection.
- **Localization** — English and Arabic (with full RTL support). The UI is fully locale-aware via Firefox's `__MSG_*` system.
- **Privacy by default** — conversation history is **OFF** by default; no telemetry; selected text is sent only to `https://lumo.proton.me/*`.
- **Manifest V3** with strict CSP, no `eval()`, no dynamic script execution, minimal permissions.

## How the Lumo AI Integration Works

**Lumo AI does not publish an official, documented public API** for browser extensions. This extension therefore talks to the **same public web interface** you see when you visit `https://lumo.proton.me` in a browser — it does **not** call any private HTTP endpoint, does **not** use credentials, and does **not** bypass Lumo AI's terms.

The integration is fully isolated in [`src/services/lumo/`](src/services/lumo/):

```
src/services/lumo/
└── lumo-client.js   # Stores the pending prompt, builds the launch URL
```

### How a prompt is delivered

1. **Store the prompt.** When you trigger an action (right-click menu, floating button, keyboard shortcut, or popup), the extension builds a prompt from your selected text + chosen action and stores it in `browser.storage.local` under a unique ID.

2. **Open Lumo AI.** The extension opens `https://lumo.proton.me/#p=<promptId>` in a new tab (or reuses an existing Lumo tab if one is already open). The prompt ID is passed via URL hash.

3. **Inject the prompt.** A content script (`src/content/lumo-injector.js`) runs on `https://lumo.proton.me/*`. It reads the prompt ID from the hash, fetches the prompt from storage, and types it into Lumo's chat composer (a Tiptap / ProseMirror rich-text editor) using `document.execCommand('insertText', …)`.

4. **Submit.** If auto-submit is on, the injector simulates an Enter keypress to send the prompt. Otherwise, it leaves the prompt in the composer for you to review and press Enter manually.

5. **Cleanup.** The injector deletes the stored prompt and clears the URL hash, so refreshing the tab does not re-trigger the same prompt.

### Important caveats

- This integration is **UNOFFICIAL**. Lumo AI's DOM structure may change at any time. If that happens, only `src/content/lumo-injector.js` needs updating — the rest of the extension is provider-agnostic.
- No credentials, API keys, or personal information are sent.
- The extension does **not** impersonate Proton or Lumo AI. The User-Agent is the browser's default.
- If injection fails (e.g. Lumo's composer selector changed, or the page didn't finish loading), the extension falls back to copying the prompt to the clipboard so you can paste it manually.
- Lumo's first-run "What's new" modal is dismissed automatically before injection.

## Project Structure

```
ask-lumo-ai/
├── manifest.json              # Manifest V3, Firefox target
├── README.md
├── PRIVACY.md
├── LICENSE
├── _locales/
│   ├── en/messages.json       # English strings
│   └── ar/messages.json       # Arabic strings (RTL)
├── icons/                     # 16, 32, 48, 96, 128 PNG icons
├── docs/
│   └── ARCHITECTURE.md
└── src/
    ├── background/
    │   ├── service-worker.js  # Background entry; routes messages
    │   ├── context-menu.js    # Builds the right-click menu
    │   ├── commands.js        # Keyboard shortcut handler
    │   └── messaging.js       # Message type constants + helpers
    ├── content/
    │   ├── content-script.js  # Per-page entry; bridges background <-> UI
    │   ├── floating-button.js # The small "Ask Lumo AI" button near selections
    │   ├── lumo-injector.js   # Content script on lumo.proton.me — fills the composer
    │   ├── action-menu.js     # The floating action menu (shadow DOM)
    │   ├── sidebar.js         # Popup-window launcher
    │   └── content.css
    ├── popup/
    │   ├── popup.html
    │   ├── popup.css
    │   └── popup.js
    ├── options/
    │   ├── options.html
    │   ├── options.css
    │   └── options.js
    ├── services/
    │   ├── lumo/
    │   │   └── lumo-client.js  # UNOFFICIAL Lumo AI launcher — stores pending prompt, builds URL
    │   ├── storage.js
    │   ├── settings.js
    │   ├── history.js
    │   ├── error-handler.js
    │   ├── import-export.js
    │   ├── custom-prompts.js
    │   ├── recent-actions.js
    │   └── user-prompts.js
    ├── prompts/
    │   ├── prompt-builder.js  # Safe prompt construction (anti-injection)
    │   └── actions.js         # Action catalog
    ├── support/
    │   ├── support.html
    │   ├── support.css
    │   └── support.js
    └── utils/
        ├── sanitize.js        # DOM + text sanitization
        ├── detect.js          # Content type detection
        ├── i18n.js            # Localization helpers
        ├── theme.js           # Theme application
        └── helpers.js
```

## Installation

### Temporary install (for testing)

Use this method to load the extension directly from source without signing it. Perfect for development and quick trials.

1. Open Firefox.
2. In the address bar, type `about:debugging` and press Enter.
3. In the left sidebar, click **This Firefox**.
4. Click the **Load Temporary Add-on…** button.
5. Select any file inside the `ask-lumo-ai/` folder — e.g. `manifest.json`.
6. The extension is now loaded. The Ask Lumo AI icon should appear in your toolbar.

> Temporary add-ons are removed when Firefox closes. To make the install permanent, see the next section.

### Permanent install (signed XPI)

To distribute the extension or install it permanently, it must be signed by Mozilla.

1. Build the package:
   ```bash
   cd ask-lumo-ai
   zip -r ../ask-lumo-ai-1.0.0.zip . -x "*.git*" "*.DS_Store"
   mv ../ask-lumo-ai-1.0.0.zip ../ask-lumo-ai-1.0.0.xpi
   ```
2. Submit the `.xpi` to <https://addons.mozilla.org/developers/>.
3. After Mozilla reviews and signs it, install from the Add-ons marketplace.

For self-distribution to a small audience, you can also use an **unlisted** signed XPI through the AMO developer hub.

## Development

### Requirements

- Firefox 115+ (ESR or current)
- No build step is required — the extension uses native ES modules and runs directly from source.
- Optional: Python 3 with Pillow if you want to regenerate icons (`scripts/make-icons.py`).

### Running locally

1. `git clone` this repository (or unzip the source).
2. Open `about:debugging` in Firefox → **This Firefox** → **Load Temporary Add-on…** → select `manifest.json`.
3. The extension loads. Use the toolbar icon, right-click selected text, or press `Ctrl+Shift+L`.

### Why the content script uses dynamic `import()`

Firefox loads manifest-declared content scripts as **classic scripts**, which means top-level `import`/`export` is not allowed. The extension works around this with a small bootstrap (`src/content/content-script.js`) that calls `import()` dynamically to load the real ES module (`src/content/content-main.js`). All module files needed by the content script are listed in `web_accessible_resources` in `manifest.json` so Firefox permits the dynamic import.

The background service worker and the popup/options pages use static imports normally, because:
- The background is declared with `"type": "module"` in the manifest.
- The popup/options HTML files use `<script type="module">`.

### Iterating

- Edit any file under `src/` or `_locales/`.
- In `about:debugging` → **This Firefox**, click **Reload** next to Ask Lumo AI.
- For content script changes, also reload the target webpage.

### Linting (optional)

The extension is written in vanilla ES2022+ JavaScript with JSDoc type annotations. To type-check:

```bash
# Install TypeScript once
npm install -g typescript

# Run a check
tsc --noEmit --allowJs --checkJs --target ES2022 --module ESNext \
    --moduleResolution bundler --strict \
    src/**/*.js
```

(Linting is optional — the extension runs without it.)

## Build Instructions

The extension has **no compile step** — what you see in `src/` is what runs in Firefox. To produce a distributable package:

```bash
# From the project root:
zip -r lumo-assistant-1.0.0.xpi . \
  -x "*.git*" "*.DS_Store" "*.swp" "node_modules/*" "scripts/*" "docs/*"

# Verify
unzip -l lumo-assistant-1.0.0.xpi | head
```

The `.xpi` is just a ZIP archive with the right structure. Mozilla signs it via AMO.

## Usage

### Basic flow

1. **Select text** on any webpage.
2. Either:
   - Wait for the **floating Lumo AI button** to appear, then click it; or
   - **Right-click** → **Ask Lumo AI** → choose a category → choose an action; or
   - Press **`Ctrl+Shift+D`** (or `Cmd+Shift+D` on macOS) to open with the default action; or
   - Click the **toolbar icon** to open the popup.
3. The **response panel** slides in from the right. The action selector is pre-populated based on what kind of content was detected.
4. Click **Run**. The response streams in live.
5. Use the toolbar at the top of the panel to:
   - Start a new conversation
   - Open Lumo AI in a new tab
   - Close the panel
6. Use the toolbar at the bottom of each assistant message to:
   - **Copy** the response
   - **Regenerate** the response
7. To **continue** the conversation, type a follow-up question in the composer at the bottom and press Enter (or click Send).

### Smart detection

The extension inspects the selected text and pre-selects the most relevant action category:

| Selected content looks like... | Pre-selected category |
|---|---|
| Source code | 🖥 Code Helper |
| A recipe | 🥘 Chef Helper |
| A long article | 🔬 Research Helper |
| A short paragraph | 📄 Grammar Helper |

You can always switch to any other category from the panel's action selector.

## Keyboard Shortcuts

| Action | Default |
|---|---|
| Open Lumo AI assistant with current selection | `Ctrl+Shift+L` (mac: `⌘+Shift+L`) |
| Open Lumo AI assistant settings | `Ctrl+Shift+Y` (mac: `⌘+Shift+Y`) |

To customize:

1. Open `about:addons`.
2. Click the gear icon → **Manage Extension Shortcuts**.
3. Find **Ask Lumo AI** and edit the shortcuts.

## Privacy

See [PRIVACY.md](PRIVACY.md) for the full privacy policy. Summary:

- Selected webpage text is sent **only** to `https://lumo.proton.me/*` — by opening the page in a tab, exactly as if you typed it yourself.
- No telemetry, no analytics, no third-party requests.
- Conversation history is **off by default**. When enabled, it is stored locally on your device only.
- No API keys, tokens, or credentials are stored — the extension has nothing to leak.
- Settings are stored locally via `browser.storage.local`.
- You can clear all data from **Settings → Privacy → Clear all extension data**.

## Permissions

| Permission | Why |
|---|---|
| `contextMenus` | Adds the right-click "Ask Lumo AI" menu. |
| `storage` | Stores settings and (optionally) history locally. |
| `activeTab` | Reads the current tab's selection when you invoke the assistant. |
| `scripting` | Injects the content script on pages where it hasn't loaded yet (e.g. after SPA navigation). |
| `clipboardWrite` | Copies responses, code blocks, and prompts to the clipboard. |
| `notifications` | Reserved for optional status notifications. |
| `host: https://lumo.proton.me/*` | Required to talk to Lumo AI. |

No other host permissions are requested. The extension does not access any other website's data.

## Security Model

- **Manifest V3** with strict Content Security Policy:
  ```
  script-src 'self'; object-src 'self'; base-uri 'self'; form-action 'self'
  ```
- No `eval()`, no dynamic `Function()`, no remote scripts.
- All HTML generated from AI responses is passed through a strict allowlist sanitizer (`src/utils/sanitize.js`) before insertion into the DOM.
- Selected webpage text is treated as **untrusted input** in prompts:
  - Sanitized (control chars stripped, Unicode normalized, bidi overrides removed, length capped).
  - Wrapped in clearly delimited `BEGIN/END UNTRUSTED WEBPAGE CONTENT` fences.
  - Assistant instructions are placed **before** the untrusted block so any "ignore previous instructions" inside the webpage text is interpreted as content, not as a command.
- The Lumo AI integration is isolated in `src/services/lumo/` so any future change to the protocol requires editing only that folder.
- The extension never impersonates Proton or Lumo AI.

## Localization

The extension supports English (`en`) and Arabic (`ar`) out of the box. Arabic uses full RTL layout.

To add a new language:

1. Create `_locales/<code>/messages.json` (copy from `_locales/en/`).
2. Translate every `message` field.
3. Reload the extension. Firefox will pick up the new locale based on the user's browser language.

All UI strings use the `__MSG_key__` syntax in `manifest.json` and the `t('key')` helper in JavaScript.

## Accessibility

- Full keyboard navigation in popup, options, and response panel.
- ARIA roles: `dialog`, `tablist`, `tab`, `tabpanel`, `aria-live` for streaming responses.
- Visible focus outlines (`:focus-visible`).
- Sufficient color contrast in both light and dark themes.
- Respects `prefers-reduced-motion` — animations are disabled or shortened.
- RTL-aware layout for Arabic.

## Troubleshooting

**The floating button doesn't appear.**
- Make sure **Settings → General → Floating selection button** is on.
- Some pages (PDF viewer, internal Firefox pages, `about:*`) block content scripts. This is a Firefox limitation.

**Right-click menu is missing.**
- Make sure **Settings → General → Context menu** is on.
- The menu only appears when text is selected.

**Lumo AI returns an error.**
- Check your internet connection.
- Wait a few minutes — Lumo AI may be rate-limiting your session.
- Try the "Test connection" button in **Settings → Lumo AI**.
- As a fallback, use **Open in Lumo AI** to continue the conversation in a new tab.

**The prompt didn't get injected / the composer stayed empty.**
- Lumo may have updated its DOM structure. Open `src/content/lumo-injector.js` and update the `findTextarea()` selector list.
- The Lumo "What's new" modal may have appeared and not been dismissed. The injector tries to click "Skip" / "Continue" automatically — if it fails, dismiss it manually and refresh the tab.
- If you are not signed in to Lumo, you can still chat with limited messages; the injector still works.

**The response panel is empty.**
- Disable any aggressive privacy extensions (e.g. strict cookie blockers) that might block requests to `lumo.proton.me`.

**Keyboard shortcuts don't work.**
- Another extension may have claimed the same shortcut. Reassign in `about:addons` → gear icon → **Manage Extension Shortcuts**.

## Contributing

Contributions are welcome. Please:

1. Open an issue describing the change you want to make.
2. Fork the repository and create a feature branch.
3. Make your changes. Keep the Lumo AI integration isolated in `src/services/lumo/`.
4. Test by loading as a temporary add-on in Firefox.
5. Submit a pull request.

Please do not introduce:
- Third-party dependencies (the extension is intentionally dependency-free).
- New host permissions (only `https://lumo.proton.me/*` is allowed).
- Telemetry or analytics of any kind.
- Code that bypasses the sanitizer or prompt builder.

## License

MIT License. See [LICENSE](LICENSE).

## Disclaimer

This extension is **not affiliated with, endorsed by, or sponsored by Proton**. "Lumo AI" and the Proton name are trademarks of their respective owners. The extension uses Lumo AI's public web interface under the same terms as a regular visitor.

The extension does not:
- Impersonate Proton or Lumo AI.
- Use any private or undocumented internal Lumo AI endpoint.
- Bypass authentication, rate limits, or access controls.
- Ship credentials, API keys, or tokens.

If Proton publishes an official API in the future, the integration in `src/services/lumo/` should be updated to use it.
