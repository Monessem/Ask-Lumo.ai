# Privacy Policy — Ask Lumo AI

**Last updated:** 2026-08-14

This document explains, in plain language, what data the Ask Lumo AI extension processes, where it goes, and how you can control it.

## TL;DR

- The extension sends your **selected webpage text** to **Lumo AI only** — when and only when you trigger an action. It does this by opening `https://lumo.proton.me/` in a tab and typing your prompt into the chat composer, exactly as you would do manually.
- **No telemetry, no analytics, no third-party requests.**
- Conversation history is **off by default**. When you enable it, it stays on your device.
- No API keys, tokens, or credentials are stored — the extension has nothing to leak.
- You can clear all data at any time from **Settings → Privacy**.

## What data is processed

### 1. Selected webpage text

- **What:** the text you highlight on a webpage before invoking the assistant.
- **Where it goes:** sent only to `https://lumo.proton.me/*` as part of a chat prompt.
- **When:** only when you explicitly trigger an action (right-click menu, floating button, keyboard shortcut, or popup).
- **How long retained by Lumo AI:** governed by Lumo AI's own privacy policy. The extension has no control over Lumo AI's retention.
- **Sanitization:** before being sent, the text is sanitized — control characters, zero-width characters, and Unicode bidi overrides are stripped, and the text is capped at 12,000 characters.

### 2. Action choice

- **What:** which action you picked (e.g. "Explain like I'm five", "Translate to French").
- **Where it goes:** incorporated into the prompt sent to Lumo AI.
- **Local processing:** the action label is also used locally to render the user message bubble in the response panel.

### 3. Conversation history (optional)

- **What:** the prompts and responses exchanged during a session.
- **Where it stays:** on your device, via `browser.storage.local`. Never uploaded.
- **Default:** OFF.
- **Limit:** you can configure the maximum number of stored conversations (default: 50).
- **Clearing:** Settings → Privacy → Clear conversation history.

### 4. Settings

- **What:** your preferences (theme, model, language, etc.).
- **Where:** on your device, via `browser.storage.local`. Never uploaded.

### 5. No session token, no credentials

- The extension does **not** call any private HTTP endpoint, does **not** use any API key, and does **not** read or store any session token from Lumo AI.
- It opens Lumo AI's public web page in a tab and types the prompt into the composer using the DOM — the same thing a human user would do.
- Your Proton account (if you are signed in to Lumo in this browser) is **not** accessed by the extension. Sign-in state is managed entirely by the browser and Proton, not by the extension.

## What data is NOT processed

- Browsing history.
- Page contents beyond the text you explicitly select.
- Form inputs, cookies, or local storage of any website.
- Your Proton account (the extension does not use accounts; Lumo AI itself is anonymous).
- Telemetry, analytics, crash reports, or usage statistics.
- Third-party services — there are none.

## Permissions

| Permission | Why |
|---|---|
| `contextMenus` | Adds the right-click "Ask Lumo AI" menu. |
| `storage` | Stores settings and (optionally) history locally. |
| `activeTab` | Reads the current tab's selection when you invoke the assistant. |
| `scripting` | Injects the content script on pages where it hasn't loaded yet. |
| `clipboardWrite` | Copies responses, code blocks, and prompts to the clipboard. |
| `notifications` | Reserved for optional status notifications (not currently used). |
| `host: https://lumo.proton.me/*` | Required to talk to Lumo AI. |

The extension does **not** request:
- `<all_urls>` host permission (we use `activeTab` + `scripting` instead).
- `webRequest` or `webRequestBlocking`.
- `tabs` (we only need the active tab via `activeTab`).
- `cookies`.
- `history` or `bookmarks`.
- Any access to other websites' data.

## Data flow

```
User selects text on webpage
        │
        ▼
User invokes an action
        │
        ▼
Content script reads selection (activeTab permission)
        │
        ▼
Background service builds a safe prompt and stores it
under a unique ID in browser.storage.local
        │
        ▼
Extension opens https://lumo.proton.me/#p=<promptId>
(either in a new tab or by reusing an existing Lumo tab)
        │
        ▼
lumo-injector.js reads the prompt ID from the URL hash,
fetches the stored prompt, and types it into Lumo's chat
composer (Tiptap / ProseMirror editor)
        │
        ▼
If auto-submit is on, the injector simulates Enter to send.
Otherwise, you review the prompt and press Enter yourself.
        │
        ▼
The stored prompt is then deleted from local storage.
```

No step in this flow sends data anywhere except `https://lumo.proton.me/*` — and only the prompt text you wrote is delivered, by being typed into the page exactly as if you typed it manually. After that, your input is governed by Proton Lumo's own Privacy & Terms.

## How to clear your data

| Action | Where |
|---|---|
| Clear conversation history | Settings → Privacy → Clear conversation history |
| Clear all extension data (settings + history) | Settings → Privacy → Clear all extension data |
| Disable history collection | Settings → Privacy → Store conversation history locally (toggle off) |
| Remove the extension entirely | about:addons → Ask Lumo AI → Remove |

Removing the extension deletes all locally stored data automatically.

## Children's privacy

The extension does not knowingly collect any personal data from anyone, including children. Lumo AI itself is governed by Proton's privacy policy.

## Changes to this policy

Material changes will be noted in the project's CHANGELOG and reflected in the "Last updated" date above.

## Contact

For privacy questions or concerns, please open an issue in the project's source repository.
