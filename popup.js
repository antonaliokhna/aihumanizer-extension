/**
 * AI Humanizer Lab: popup logic.
 *
 * Two flows:
 *  1. "Open in AI Humanizer Lab" (default): opens the tool page with the text
 *     pre-filled via the #text= hash fragment. Everything (reCAPTCHA, history)
 *     stays on the site, so the extension never needs credentials or API keys.
 *  2. "Direct API": POSTs to {apiBase}/api/v1/{tool}. Meant for self-hosted
 *     deployments without reCAPTCHA. Against the public site the call is
 *     rejected and the error directs users back to the site flow.
 */

const DEFAULT_API_BASE = 'https://aihumanizerlab.com';
const MAX_HASH_CHARS = 30_000;
const TOOL_PATHS = {
  humanize: '/',
  paraphrase: '/paraphraser',
  detect: '/ai-detector',
  grammar: '/grammar-checker',
};

const $ = (id) => document.getElementById(id);

let activeTab = null;

function countWords(text) {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

function updateWordCount() {
  const count = countWords($('text').value);
  $('word-count').textContent = `${count} ${count === 1 ? 'word' : 'words'}`;
}

function setSelectedTool(tool) {
  $('tool').value = tool;
  document.querySelectorAll('.tool-chip').forEach((chip) => {
    chip.classList.toggle('active', chip.dataset.tool === tool);
  });
}

async function loadSettings() {
  const { apiBase } = await chrome.storage.local.get('apiBase');
  $('api-base').value = apiBase || DEFAULT_API_BASE;
  return apiBase || DEFAULT_API_BASE;
}

async function grabSelection() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tab || null;
  if (!tab) return;
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => (window.getSelection ? String(window.getSelection()) : ''),
    });
    if (result && result.trim()) {
      $('text').value = result;
      $('selection-status').textContent = 'Selection loaded from page';
    } else {
      const [{ result: fieldText }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => {
          const el = document.activeElement;
          if (!el) return '';
          if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
            return el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? undefined);
          }
          if (el.isContentEditable) {
            const sel = window.getSelection();
            return sel ? String(sel) : '';
          }
          return '';
        },
      });
      if (fieldText && fieldText.trim()) {
        $('text').value = fieldText;
        $('selection-status').textContent = 'Selection loaded from field';
      } else {
        $('selection-status').textContent = 'No selection found. Paste text below.';
      }
    }
  } catch {
    $('selection-status').textContent = 'Cannot read this page. Paste text below.';
  }
  updateWordCount();
}

function showError(message) {
  const el = $('error');
  el.textContent = message;
  el.classList.remove('hidden');
}

function clearError() {
  $('error').classList.add('hidden');
}

async function runOnSite() {
  clearError();
  const text = $('text').value.trim();
  const tool = $('tool').value;
  if (!text) {
    showError('Paste or select some text first.');
    return;
  }
  const apiBase = await loadSettings();
  const origin = new URL(apiBase).origin;
  const path = TOOL_PATHS[tool] || '/';
  const url = `${origin}${path}#text=${encodeURIComponent(text.slice(0, MAX_HASH_CHARS))}`;
  await chrome.tabs.create({ url });
  window.close();
}

async function runDirectApi() {
  clearError();
  const text = $('text').value.trim();
  const tool = $('tool').value;
  if (!text) {
    showError('Paste or select some text first.');
    return;
  }
  const apiBase = await loadSettings();
  const btn = $('run-api');
  btn.disabled = true;
  btn.textContent = 'Working...';
  try {
    const response = await fetch(`${apiBase.replace(/\/$/, '')}/api/v1/${tool}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ content: text, model: 'basic', recaptcha_token: '' }),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      const message =
        body?.detail?.message || body?.detail || `Request failed (${response.status})`;
      throw new Error(
        response.status === 400 && /recaptcha/i.test(String(message))
          ? 'This deployment requires reCAPTCHA. Use "Open in AI Humanizer Lab" instead.'
          : String(message),
      );
    }
    const data = await response.json();
    const output =
      data.output ||
      (data.ai_score !== undefined
        ? `${data.ai_score}% AI: ${data.verdict}`
        : JSON.stringify(data).slice(0, 400));
    $('output').value = output;
    $('result').classList.remove('hidden');
  } catch (err) {
    showError(
      err.message === 'Failed to fetch'
        ? `Cannot reach ${apiBase}. Check the API base URL in settings.`
        : err.message,
    );
  } finally {
    btn.disabled = false;
    btn.textContent = 'Direct API';
  }
}

async function copyResult() {
  await navigator.clipboard.writeText($('output').value);
  $('copy').textContent = 'Copied';
  setTimeout(() => ($('copy').textContent = 'Copy'), 1500);
}

async function replaceOnPage() {
  clearError();
  const output = $('output').value;
  if (!output || !activeTab?.id) return;
  try {
    await chrome.scripting.executeScript({
      target: { tabId: activeTab.id },
      func: (replacement) => {
        const replaceInEditable = (el) => {
          if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') {
            const { selectionStart, selectionEnd, value } = el;
            el.value = value.slice(0, selectionStart) + replacement + value.slice(selectionEnd);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            return true;
          }
          if (el.isContentEditable) {
            document.execCommand('insertText', false, replacement);
            return true;
          }
          return false;
        };
        const active = document.activeElement;
        if (active && replaceInEditable(active)) return;
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed && sel.rangeCount) {
          const range = sel.getRangeAt(0);
          range.deleteContents();
          range.insertNode(document.createTextNode(replacement));
        }
      },
      args: [output],
    });
    window.close();
  } catch {
    showError('Cannot write to this page. Copy the result instead.');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  grabSelection();

  $('text').addEventListener('input', updateWordCount);
  document.querySelectorAll('.tool-chip').forEach((chip) => {
    chip.addEventListener('click', () => setSelectedTool(chip.dataset.tool));
  });
  $('settings-toggle').addEventListener('click', () => {
    $('settings').classList.toggle('hidden');
  });
  $('settings-save').addEventListener('click', async () => {
    const value = $('api-base').value.trim() || DEFAULT_API_BASE;
    await chrome.storage.local.set({ apiBase: value });
    $('settings').classList.add('hidden');
  });
  $('run').addEventListener('click', runOnSite);
  $('run-api').addEventListener('click', runDirectApi);
  $('copy').addEventListener('click', copyResult);
  $('replace').addEventListener('click', replaceOnPage);
});
