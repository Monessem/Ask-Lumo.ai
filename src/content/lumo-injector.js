/**
 * Ask Lumo AI — Lumo Injector (v5.0 — Tiptap + Enter-to-submit)
 * ------------------------------------------------------------------
 * Content script on https://lumo.proton.me/* pages.
 *
 * Lumo AI differs from the old Duck.ai target in three important ways:
 *
 *   1. The chat input is a Tiptap/ProseMirror rich-text editor
 *      (<textarea class="tiptap ProseMirror composer">). Setting
 *      `el.value = ...` does NOT update Tiptap's internal state, so the
 *      send-button never enables. We use `document.execCommand
 *      ('insertText', false, prompt)` instead, which Tiptap intercepts.
 *
 *   2. There is no visible "Send" button. Lumo submits on Enter. When
 *      `autoSubmit` is true, we dispatch a synthetic Enter keydown on
 *      the editor.
 *
 *   3. Lumo may show a "What's new" / "Introducing Lumo 2.0" modal
 *      (or a "Save your chat history" banner) on first visit. The
 *      injector tries to dismiss it automatically before injecting the
 *      prompt, so the textarea becomes reachable.
 *
 * Features:
 *   - Reads prompt ID from URL hash (#p=<id>) and injects into chat
 *   - Dismisses Lumo's first-run / "what's new" modal if present
 *   - Forces text direction (RTL/LTR) on Lumo's chat bubbles
 *   - Falls back to clipboard copy if injection fails
 * ------------------------------------------------------------------
 */

(function () {
  'use strict';

  const PROMPTS_KEY = 'lumo.prompts';
  const SETTINGS_KEY = 'lumo.settings';
  const POLL_MS = 150;
  const MAX_WAIT_MS = 30000;
  const MODAL_DISMISS_MAX_TRIES = 20; // ~3s @ 150ms

  if (window.__lumoInjectorLoaded) return;
  window.__lumoInjectorLoaded = true;

  let processing = false;
  let processedId = null;
  let currentDirection = null;
  let modalDismissTries = 0;

  console.log('[Ask Lumo AI] Injector v5.0 loaded on', location.href);

  // Start immediately.
  setTimeout(check, 100);
  setInterval(check, 500);
  window.addEventListener('hashchange', () => {
    // Reset processedId so we can process a new prompt on the same tab.
    processedId = null;
    setTimeout(check, 100);
  });

  // Apply text direction immediately and re-apply periodically.
  applyTextDirection();
  setInterval(applyTextDirection, 1000);

  // Re-apply on DOM changes (Lumo is a React SPA).
  const dirObserver = new MutationObserver(() => {
    applyTextDirection();
  });
  if (document.documentElement) {
    dirObserver.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['dir']
    });
  }

  function storage() {
    return browser.storage.local;
  }

  // ====== Text Direction Forcing (question + answer only) ======
  async function applyTextDirection() {
    try {
      const settings = await getSettings();
      let dir = settings.textDirection || 'auto';

      // Auto: derive from response language.
      if (dir === 'auto') {
        const RTL_LANGS = ['ar', 'he', 'fa', 'ur'];
        if (settings.responseLanguage && RTL_LANGS.includes(settings.responseLanguage)) {
          dir = 'rtl';
        } else {
          // For auto + non-RTL language, don't force anything.
          removeDirectionStyle();
          currentDirection = null;
          return;
        }
      }

      // Only apply if changed.
      if (dir === currentDirection) return;
      currentDirection = dir;

      // Inject CSS targeting ONLY the chat bubbles, not the whole page.
      //
      // Lumo AI message structure (observed on https://lumo.proton.me):
      //   <div class="lumo-message-chain">
      //     <div class="lumo-chat-item user-msg ...">       ← user question
      //       <div class="flex flex-column ...">            ← text wrapper
      //         <div class="...">question text</div>
      //       </div>
      //     </div>
      //     <div class="lumo-chat-item assistant-msg ...">  ← assistant answer
      //       <div class="...">
      //         <div class="prose / markdown / ...">answer text</div>
      //       </div>
      //     </div>
      //   </div>
      //
      // Composer (input): <textarea class="tiptap ProseMirror composer" ...>
      let style = document.getElementById('lumo-rtl-style');
      if (!style) {
        style = document.createElement('style');
        style.id = 'lumo-rtl-style';
        document.head.appendChild(style);
      }
      style.textContent = `
        /* User question text — target the inner bubble, not the row */
        .lumo-chat-item.user-msg,
        .lumo-chat-item.user-msg * {
          direction: ${dir} !important;
          text-align: ${dir === 'rtl' ? 'right' : 'left'} !important;
        }
        /* Assistant answer text (prose/markdown content) */
        .lumo-chat-item.assistant-msg,
        .lumo-chat-item.assistant-msg .prose,
        .lumo-chat-item.assistant-msg .prose *,
        .lumo-chat-item.assistant-msg .markdown,
        .lumo-chat-item.assistant-msg .markdown *,
        .lumo-chat-item.assistant-msg [class*="prose"],
        .lumo-chat-item.assistant-msg [class*="prose"] * {
          direction: ${dir} !important;
          text-align: ${dir === 'rtl' ? 'right' : 'left'} !important;
        }
        /* Chat input (Tiptap editor) */
        textarea.tiptap.ProseMirror.composer,
        textarea.composer,
        textarea[placeholder*="Ask anything"] {
          direction: ${dir} !important;
          text-align: ${dir === 'rtl' ? 'right' : 'left'} !important;
        }
        /* Code blocks always LTR — never flip */
        pre, code, pre *, code *,
        [class*="code-block"], [class*="CodeBlock"],
        [data-testid*="code"],
        .prose pre, .prose code,
        .markdown pre, .markdown code {
          direction: ltr !important;
          text-align: left !important;
        }
      `;

      console.log('[Ask Lumo AI] Applied text direction (Q&A only):', dir);
    } catch (e) {
      // Settings not ready yet — retry later.
    }
  }

  function removeDirectionStyle() {
    const style = document.getElementById('lumo-rtl-style');
    if (style) style.remove();
  }

  async function getSettings() {
    try {
      const result = await storage().get(SETTINGS_KEY);
      return result[SETTINGS_KEY] || { textDirection: 'auto', responseLanguage: 'auto' };
    } catch {
      return { textDirection: 'auto', responseLanguage: 'auto' };
    }
  }

  // ====== Prompt Injection ======
  function getPromptIdFromUrl() {
    const hash = location.hash || '';
    const match = hash.match(/[#&]p=([a-z0-9-]+)/i);
    return match ? match[1] : null;
  }

  async function check() {
    if (processing) return;

    const promptId = getPromptIdFromUrl();
    if (!promptId) return;
    if (promptId === processedId) return;

    const payload = await readPrompt(promptId);
    if (!payload) {
      processedId = promptId;
      return;
    }

    console.log('[Ask Lumo AI] Got prompt:', promptId, 'autoSubmit:', payload.autoSubmit, 'len:', payload.prompt.length);

    // Lumo has no CAPTCHA. We do, however, try to dismiss any blocking
    // first-run / "what's new" modal before injecting.
    tryDismissModal();

    processing = true;
    processedId = promptId;

    try {
      await inject(payload);
      await deletePrompt(promptId);
      console.log('[Ask Lumo AI] Injection complete');
      try { history.replaceState(null, '', location.pathname + location.search); } catch {}
    } catch (err) {
      console.warn('[Ask Lumo AI] Injection failed:', err.message);
      await fallback(payload.prompt);
      await deletePrompt(promptId);
      try { history.replaceState(null, '', location.pathname + location.search); } catch {}
    } finally {
      processing = false;
    }
  }

  /**
   * Try to dismiss Lumo's "What's new / Introducing Lumo 2.0" modal
   * and any "Skip" / "Continue" / "Got it" interstitials. Safe to call
   * when no modal is present.
   */
  function tryDismissModal() {
    if (modalDismissTries >= MODAL_DISMISS_MAX_TRIES) return;
    modalDismissTries++;

    const dismissers = [
      // "What's new" carousel — "Skip" button is preferred.
      'button[class*="button-ghost"]:not([disabled])',
    ];

    // Look for buttons whose text content matches known dismiss labels.
    const allBtns = Array.from(document.querySelectorAll('button'));
    const target = allBtns.find((b) => {
      if (b.disabled || b.offsetParent === null) return false;
      const txt = (b.textContent || '').trim().toLowerCase();
      // "Skip" is the most common dismiss button label.
      return txt === 'skip' || txt === 'continue' || txt === 'got it' || txt === 'dismiss' || txt === 'close';
    });

    if (target) {
      try {
        target.click();
        console.log('[Ask Lumo AI] Dismissed modal button:', target.textContent.trim());
      } catch {}
    }
  }

  async function readPrompt(id) {
    try {
      const result = await storage().get(PROMPTS_KEY);
      const map = (result[PROMPTS_KEY] && typeof result[PROMPTS_KEY] === 'object') ? result[PROMPTS_KEY] : {};
      return map[id] || null;
    } catch (e) {
      return null;
    }
  }

  async function deletePrompt(id) {
    try {
      const result = await storage().get(PROMPTS_KEY);
      const map = (result[PROMPTS_KEY] && typeof result[PROMPTS_KEY] === 'object') ? result[PROMPTS_KEY] : {};
      if (map[id]) {
        delete map[id];
        await storage().set({ [PROMPTS_KEY]: map });
      }
    } catch (e) {}
  }

  /**
   * Inject the prompt into Lumo's Tiptap editor and optionally submit
   * by simulating an Enter keypress.
   *
   * @param {{prompt:string, autoSubmit:boolean}} payload
   */
  async function inject(payload) {
    const { prompt, autoSubmit } = payload;

    // Wait for the Tiptap textarea to appear. Lumo's first-run flow
    // may delay it by a second or two while the modal is dismissed.
    const ta = await waitFor(() => {
      // Try dismissing the modal in case it's still up.
      tryDismissModal();
      const el = findTextarea();
      if (el && !el.disabled) return el;
      return null;
    }, MAX_WAIT_MS);
    if (!ta) throw new Error('Lumo composer textarea not found');

    console.log('[Ask Lumo AI] Composer found, focusing...');
    ta.focus();
    ta.click();
    await sleep(120);

    // Tiptap / ProseMirror intercepts `beforeinput` and `input` events
    // from `document.execCommand('insertText', ...)`. This is the most
    // reliable way to programmatically type into a Tiptap editor without
    // reaching into its private editor instance.
    const inserted = insertViaExecCommand(ta, prompt);
    if (!inserted) {
      // Fallback: try the React-style value setter + input event.
      setReactValue(ta, prompt);
    }
    await sleep(350);

    // Verify the editor picked up the text. If not, try once more with
    // a longer settle delay.
    if (!editorHasText(ta, prompt)) {
      ta.focus();
      await sleep(150);
      const retried = insertViaExecCommand(ta, prompt);
      if (!retried) setReactValue(ta, prompt);
      await sleep(400);
    }

    if (autoSubmit) {
      await submitViaEnter(ta);
    } else {
      showReadyHint();
    }
  }

  /**
   * Type text into a Tiptap editor via execCommand('insertText').
   * Returns true if the command was accepted (not explicitly rejected).
   */
  function insertViaExecCommand(ta, text) {
    try {
      // execCommand is deprecated but still works in Firefox MV3 content
      // scripts (and is the only public way to drive Tiptap without
      // reaching into its private `editor` instance). It must be called
      // while the editor is focused.
      ta.focus();
      const ok = document.execCommand('insertText', false, text);
      // Tiptap dispatches an `input` event on successful insert — fire
      // one explicitly just in case.
      ta.dispatchEvent(new InputEvent('input', {
        bubbles: true,
        cancelable: true,
        inputType: 'insertText',
        data: text
      }));
      return ok;
    } catch (e) {
      console.warn('[Ask Lumo AI] execCommand insertText failed', e);
      return false;
    }
  }

  /**
   * Set the textarea's `.value` and dispatch an `input` event. This is
   * the React-friendly way, but Tiptap usually ignores it. Kept as a
   * last-resort fallback.
   */
  function setReactValue(ta, value) {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, value);
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /**
   * Submit the prompt by simulating an Enter keypress on the composer.
   * Lumo submits the chat on Enter (no Shift) when the editor is
   * non-empty and not focused on a multiline.
   */
  async function submitViaEnter(ta) {
    // Give Tiptap a moment to register the input before we submit.
    await sleep(150);

    const enterEvent = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
      shiftKey: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      repeat: false,
      isComposing: false
    });
    ta.dispatchEvent(enterEvent);
    // Some key handling is on `keypress` (older) or `keyup`.
    ta.dispatchEvent(new KeyboardEvent('keypress', {
      key: 'Enter', code: 'Enter', keyCode: 13, which: 13,
      bubbles: true, cancelable: true
    }));
    ta.dispatchEvent(new KeyboardEvent('keyup', {
      key: 'Enter', code: 'Enter', keyCode: 13, which: 13,
      bubbles: true, cancelable: true
    }));
    console.log('[Ask Lumo AI] Enter dispatched on composer');

    // Confirm a user message appeared. If not, show the ready hint so
    // the user can press Enter manually.
    await sleep(800);
    const userMsg = document.querySelector('.lumo-chat-item.user-msg');
    if (!userMsg) {
      console.warn('[Ask Lumo AI] Submit did not produce a user message; show ready hint');
      showReadyHint();
    }
  }

  /**
   * Heuristic: does the Tiptap editor currently show the prompt text?
   * Tiptap stores content in its internal model, but for a plain
   * single-line prompt the textarea's `value` should also reflect it.
   */
  function editorHasText(ta, expected) {
    const v = (ta.value || '').trim();
    if (v && v.length >= Math.min(20, expected.length * 0.5)) return true;
    // Also check the rendered text content (Tiptap sometimes renders
    // into a parallel div, not the textarea itself).
    const wrapper = ta.closest('.lumo-input-container, .lumo-input');
    if (wrapper) {
      const rendered = wrapper.textContent || '';
      if (rendered.includes(expected.slice(0, 30))) return true;
    }
    return false;
  }

  /**
   * Find the Lumo composer textarea.
   *
   * Lumo's composer is `<textarea class="tiptap ProseMirror composer"
   * placeholder="Ask anything…">`. The selector order matters — we try
   * the most specific first to avoid grabbing a hidden textarea.
   */
  function findTextarea() {
    const candidates = [
      'textarea.tiptap.ProseMirror.composer',
      'textarea.tiptap.ProseMirror',
      'textarea.composer',
      'textarea[placeholder*="Ask anything"]',
      'textarea[placeholder*="Ask"]',
      'textarea[placeholder*="essage"]',
      'form textarea',
      'textarea'
    ];
    for (const sel of candidates) {
      const els = document.querySelectorAll(sel);
      for (const el of els) {
        // `offsetParent` is null for hidden elements (display:none etc).
        // BUT it's also null for position:fixed elements, so we use
        // getBoundingClientRect as a secondary check.
        if (el.offsetParent !== null) return el;
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) return el;
      }
    }
    return null;
  }

  function waitFor(fn, timeout) {
    return new Promise((resolve) => {
      const start = Date.now();
      const tick = () => {
        try {
          const val = fn();
          if (val) return resolve(val);
        } catch (e) {}
        if (Date.now() - start >= timeout) return resolve(null);
        setTimeout(tick, POLL_MS);
      };
      tick();
    });
  }

  function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

  async function fallback(prompt) {
    try {
      await navigator.clipboard.writeText(prompt);
      showBanner('Ask Lumo AI: Prompt copied to clipboard. Paste with Ctrl+V and press Enter.');
    } catch {
      showBanner('Ask Lumo AI: Could not inject. Copy manually.', prompt);
    }
  }

  function showReadyHint() {
    removeBanner();
    const b = document.createElement('div');
    b.id = 'lumo-banner';
    // Lumo's accent color is #6d4aff (violet). Use it for the banner.
    b.style.cssText = 'position:fixed;top:16px;left:16px;right:16px;z-index:2147483647;' +
      'background:#6d4aff;color:#fff;padding:10px 14px;border-radius:8px;' +
      'font:12px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;' +
      'box-shadow:0 4px 16px rgba(0,0,0,.2);max-width:500px;margin:0 auto;';
    b.textContent = 'Ask Lumo AI: Prompt is ready — press Enter to send.';
    document.body.appendChild(b);
    setTimeout(() => removeBanner(), 5000);
  }

  function showBanner(msg, copyText) {
    removeBanner();
    const b = document.createElement('div');
    b.id = 'lumo-banner';
    b.style.cssText = 'position:fixed;top:16px;left:16px;right:16px;z-index:2147483647;' +
      'background:#1f2937;color:#fff;padding:12px 16px;border-radius:10px;' +
      'font:13px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;' +
      'box-shadow:0 8px 24px rgba(0,0,0,.25);max-width:600px;margin:0 auto;';
    b.textContent = msg;
    if (copyText) {
      const pre = document.createElement('pre');
      pre.textContent = copyText;
      pre.style.cssText = 'background:rgba(255,255,255,.1);padding:8px;border-radius:6px;font-size:12px;max-height:200px;overflow:auto;white-space:pre-wrap;margin:8px 0 0';
      b.appendChild(pre);
    }
    document.body.appendChild(b);
    setTimeout(() => removeBanner(), 15000);
  }

  function removeBanner() {
    const b = document.getElementById('lumo-banner');
    if (b) b.remove();
  }
})();
