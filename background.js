/**
 * AI Humanizer Lab: background worker.
 *
 * Context-menu flow: right-click a selection -> AI Humanizer Lab -> tool.
 * Opens the tool page with the text pre-filled via the #text= hash fragment
 * (same channel as the popup's "Run on site"). The fragment never reaches a
 * server, so the selected text stays out of access logs. No credentials, no
 * API keys, no network calls from the extension itself.
 */

const DEFAULT_API_BASE = 'https://aihumanizerlab.com';

const MENU_TOOLS = [
  { id: 'aihl-humanize', title: chrome.i18n.getMessage('menuHumanize') || 'Humanize this text', path: '/' },
  { id: 'aihl-paraphrase', title: chrome.i18n.getMessage('menuParaphrase') || 'Paraphrase this text', path: '/paraphraser' },
  { id: 'aihl-detect', title: chrome.i18n.getMessage('menuDetect') || 'Check for AI', path: '/ai-detector' },
  { id: 'aihl-grammar', title: chrome.i18n.getMessage('menuGrammar') || 'Check grammar', path: '/grammar-checker' },
];

const MAX_HASH_CHARS = 30_000;

function registerMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'aihl-parent',
      title: 'AI Humanizer Lab',
      contexts: ['selection'],
    });
    for (const tool of MENU_TOOLS) {
      chrome.contextMenus.create({
        id: tool.id,
        parentId: 'aihl-parent',
        title: tool.title,
        contexts: ['selection'],
      });
    }
  });
}

chrome.runtime.onInstalled.addListener(registerMenus);
chrome.runtime.onStartup?.addListener(registerMenus);

async function grabEditableSelection(tabId) {
  try {
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId },
      func: () => {
        const el = document.activeElement;
        if (el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT')) {
          return el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? undefined) || '';
        }
        const sel = window.getSelection();
        return sel ? String(sel) : '';
      },
    });
    return result || '';
  } catch {
    return '';
  }
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const tool = MENU_TOOLS.find((item) => item.id === info.id);
  if (!tool) return;
  let text = (info.selectionText || '').trim();
  if (!text && tab?.id !== undefined) {
    text = (await grabEditableSelection(tab.id)).trim();
  }
  if (!text) return;
  const { apiBase } = await chrome.storage.local.get('apiBase');
  const origin = new URL(apiBase || DEFAULT_API_BASE).origin;
  const url = `${origin}${tool.path}#text=${encodeURIComponent(text.slice(0, MAX_HASH_CHARS))}`;
  await chrome.tabs.create({ url });
});
