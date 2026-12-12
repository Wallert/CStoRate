# CStoRate — Steam game tier list maker

Rank your Steam games, save multiple tier lists in your browser, and share a link or export your board as a PNG.

<a href="https://wallert.github.io/CStoRate/"><img src="docs/images/try-cstorate.svg" width="148" height="39" align="absmiddle" alt="Try CStoRate now"></a> &nbsp; **[Open&nbsp;tier&nbsp;list&nbsp;maker](https://wallert.github.io/CStoRate/)**

![A completed board with Portal 2, Elden Ring and Baldur’s Gate 3 in tier S and five more games ranked in tiers A and B.](docs/images/tier-list-preview.png)

---

## ✨ Features

- **Steam Search & Fast Import:** Search games by name or paste Steam store links / App IDs directly.
- **Drag & Drop:** Move games between tiers, reorder them within a row, or drag to the trash bin to delete.
- **Mobile Controls:** Swipe over cards to scroll, hold a card for 450 ms to drag, or tap it to choose a tier. Mouse dragging and keyboard controls are also available.
- **Compact Phone Settings:** List Info, Add Games and Actions start collapsed on phone-width screens. Tap a heading to open it; list search stays visible. Desktop panels stay open.
- **Card Styles:** Switch between horizontal banners and vertical posters, with adjustable card sizes.
- **PNG & JSON Export:** Save high-resolution images of your tier lists or export your config to JSON.
- **Undo and Redo** let you reverse changes to the title, games, tiers and their order, including Clear Tiers and Reset All.
- **Auto-Save** keeps a local draft for each tab. Use Save List to update a named list in My Library.

---

## 💻 How to Run Locally

For the best search experience (and to bypass browser CORS limits on Steam API), run it locally:

1. Clone or download this repository.
2. Install Node.js 20.19+ on the 20.x line, 22.12+ on the 22.x line, or 24+. Run **`start.bat`** (Windows) or start the included local server:
   ```bash
   npm run dev
   ```
3. Open `http://127.0.0.1:8080` in your browser. The server binds only to loopback and serves only the website assets and two fixed Steam API endpoints; no extra server package is downloaded.

---

## 🛠️ Built With

- Plain HTML5, CSS3 & JavaScript (Vanilla JS, no heavy frameworks)
- [Lucide Icons](https://lucide.dev/)
- [html2canvas](https://html2canvas.hertzen.com/) for PNG image generation

## Editing and recovery

Use **Ctrl+Z** to undo and **Ctrl+Y** or **Ctrl+Shift+Z** to redo. On macOS use **Cmd+Z** and **Cmd+Shift+Z**. Text fields keep their native shortcuts. The toolbar buttons also work on phones.

History holds up to 50 edits within a shared budget of 8,388,608 UTF-16 code units. Large boards may have fewer steps. Reloading, opening another board or saving a conflict copy clears the in-memory history. Search, card preferences and library operations stay outside undo history.

## Local data and recovery

Reloading a tab restores its draft. A fresh tab starts from the most recent draft. Open **My Library → Drafts from other tabs** to open a copy of another draft or discard it. Drafts remain in browser storage after their tabs close and count toward its storage limit.

When you save a list in one tab, other tabs without local edits can refresh automatically. If your own changes conflict, choose **Save as a new copy**, **Load latest version**, or **Cancel**. A deleted list can only be saved as a copy. Current browsers on localhost and HTTPS use Web Locks to serialize saves and deletes. Browsers without Web Locks still check revisions but cannot guarantee ordering for simultaneous writes.

Autosave and My Library live in this browser profile and website origin. The status underneath the board controls shows whether the latest changes were saved, including when Actions is collapsed. If browser storage is blocked or full, open **Actions → Save JSON** before closing the tab.

Loading JSON, a share link, a saved list, or Reset All preserves one previous board. Use **Restore previous board** to recover it, including after reload. This recovery slot is separate from Undo and Redo. JSON is the portable backup between localhost, GitHub Pages and other browsers.

Boards support up to **50 tiers / 1000 games**. JSON imports are limited to **5 MiB** and combined image strings to **3 MiB**. Share links support up to **500,000 encoded characters**. Use JSON for larger boards.

## Quality checks

```bash
npm ci
npm run check
npx playwright install chromium
npm run test:browser
```

The check command validates JavaScript syntax and runs offline DOM integration/regression tests, stress tests, and HTTP tests for the local server. Run **npm run test:headed** to watch Chromium. Playwright uses an isolated browser profile and local fixtures for Steam, images and CDN scripts. It checks app behavior independently of the live Steam providers. CI runs both suites on pushes to main and develop and on pull requests.

## Project layout

- [assets/js](assets/js/) contains the editor modules. [app.js](assets/js/app.js) connects the board, library, Steam requests and interface. Run the site over HTTP so browsers can load the modules.
- [assets/css](assets/css/) contains the component stylesheets. [style.css](assets/css/style.css) specifies their loading order.
- [scripts/dev-server.js](scripts/dev-server.js) serves the public assets. Register new JavaScript and CSS files in its asset list.
- [tests](tests/) groups the integration, regression, stress, server and browser suites. The DOM tests use jsdom and esbuild. Playwright loads the site directly using [its configuration](tests/e2e/playwright.config.js).
- [docs](docs/) holds the [changelog](docs/CHANGELOG.md) and README images.

## Deployment

In GitHub, open **Settings → Pages**, select **Deploy from a branch**, then choose **main** and **/ (root)**. GitHub Pages serves `index.html` and `assets/` directly without a build step. Check the deployment in the repository’s Actions tab and the version in the live site’s footer.

The local Node.js server proxies Steam requests during development. On GitHub Pages, the app uses Jina Reader and falls back to AllOrigins. If a provider is unavailable or rate-limited, use **Retry search**.

On a host with your own Steam proxy, add `<meta name="steam-proxy" content="/steam-api/">` to `index.html`. Serve `/steam-api/storesearch/` and `/steam-api/appdetails/` on the same origin. Restrict upstream requests to Steam and enforce query validation, response size limits and timeouts.

## Releases

Current version **1.1.1**. See [GitHub Releases](https://github.com/Wallert/CStoRate/releases) for tagged versions and [changelog](docs/CHANGELOG.md) for the full history.

---

## 📜 License

Distributed under the [MIT License](LICENSE).
