# AI Humanizer Lab: Browser Extension

Send selected text from any web page to [AI Humanizer Lab](https://aihumanizerlab.com): humanize stiff AI drafts, paraphrase passages, check grammar, or run AI detection.

Plain Manifest V3 with no build step and no external dependencies. Compatible with Chrome, Microsoft Edge, Brave, Arc, and Firefox 140+.

## Features

- **Context menu:** Highlight text on any page, right-click, open **AI Humanizer Lab**, and pick a tool.
- **Clean popup:** Select text (or paste it), choose one of four tools (Humanize, Paraphrase, AI Detector, Grammar), see live word count, and open it pre-filled on the site.
- **Privacy-first transport:** Selected text travels in the `#text=` URL hash fragment, which browsers do not send in server requests or access logs.
- **11 interface locales:** English, Spanish, Portuguese (Brazil), French, German, Russian, Arabic, Polish, Dutch, Swedish, and Korean.
- **Light and dark mode:** Automatically matches your system theme.
- **Zero tracking:** No host permissions, no background network calls, no content scripts injected into pages.

## Install locally (unpacked)

1. Open `chrome://extensions`, `edge://extensions`, or `about:debugging#/runtime/this-firefox`.
2. Enable **Developer mode** (Chromium browsers).
3. Click **Load unpacked** and select this folder.

## Permissions

- `activeTab` and `scripting`: read your current selection only when you click the extension or context menu.
- `storage`: remember an optional custom API base URL (default: `https://aihumanizerlab.com`).
- `contextMenus`: add the right-click **AI Humanizer Lab** submenu.

## Package for stores

```bash
zip -r aihumanizerlab-extension.zip manifest.json background.js popup.html popup.css popup.js icons _locales
```

## Notes

- AI detection is an estimate, not proof, and no rewriting tool can guarantee how third-party detectors score a text.
- Free to use on [aihumanizerlab.com](https://aihumanizerlab.com) with no sign-up required.
