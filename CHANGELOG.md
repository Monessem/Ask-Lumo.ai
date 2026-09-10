# CHANGELOG

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [5.8.0] — 2026-08-17

### Changed
- Rebranded from "Ask Duck.ai" to **Ask Lumo AI** — the extension now drives Proton's Lumo AI at `https://lumo.proton.me/` instead of DuckDuckGo Duck.ai.
- All Duck.ai URLs, storage keys, command IDs, and i18n strings renamed to Lumo equivalents.
- Keyboard shortcut for opening the assistant changed from `Ctrl+Shift+D` to `Ctrl+Shift+L` (L for Lumo).
- Floating button, action menu, and ready-hint banner now use Lumo's brand violet (`#6d4aff`) accent.
- Content script `duckai-injector.js` rewritten as `lumo-injector.js` (v5.0):
  - Targets Lumo's Tiptap / ProseMirror composer via `textarea.tiptap.ProseMirror.composer`.
  - Injects the prompt using `document.execCommand('insertText', …)` instead of `el.value = …` — Tiptap's internal model only updates via `beforeinput` / `input` events.
  - Submits via simulated Enter keypress (no visible Send button in Lumo's UI).
  - Auto-dismisses Lumo's first-run "What's new / Introducing Lumo 2.0" modal before injection.
  - Removes Duck.ai-specific CAPTCHA detection (Lumo has no equivalent challenge).
  - Text-direction CSS now targets `.lumo-chat-item.user-msg` / `.lumo-chat-item.assistant-msg` instead of `[data-testid="user-message"]`.
- Manifest V3 host permission changed from `https://duck.ai/*` to `https://lumo.proton.me/*`.
- CSP `connect-src` updated from `https://duck.ai` to `https://lumo.proton.me`.
- Firefox extension ID changed to `ask-lumo-ai@ask-lumo-ai.github.io`.
- README, PRIVACY, ARCHITECTURE, and LICENSE updated to describe the injection-based integration (no HTTP API, no session token, no credentials).

### Removed
- Dead documentation references to non-existent `lumo-service.js` and `models.js` (the extension is purely a launcher + injector; no HTTP/SSE client is shipped).

## [1.0.0] — 2026-08-14

### Added
- Initial release.
- Six action categories: Common Questions, Translate, Grammar Helper, Critical Thinking, Code Helper, Chef Helper, Research Helper.
- 50+ prebuilt AI actions.
- Smart content-type detection (code, recipe, article, paragraph).
- Floating selection button next to selected text.
- Full right-click context menu hierarchy.
- Toolbar popup with categories, history, and shortcuts.
- Side response panel with streaming, Markdown rendering, code blocks, copy buttons.
- Continue-conversation support with follow-up questions.
- Settings page with General / AI / Privacy / Shortcuts / About tabs.
- Themes: System / Light / Dark with OS preference detection.
- Localization: English and Arabic (RTL).
- Manifest V3 with strict CSP.
- Isolated Lumo AI integration module (unofficial, public web interface).
- Privacy-by-default: history off, no telemetry, single-host permission.
- Keyboard shortcuts: `Ctrl+Shift+L` (open assistant), `Ctrl+Shift+Y` (open settings).
- Accessibility: keyboard nav, ARIA, focus management, reduced-motion support.
- README, PRIVACY, LICENSE, ARCHITECTURE docs.
