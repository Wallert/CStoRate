# CStoRate development guide

[Back to README](../README.md) · [User guide](USER_GUIDE.md) · [Changelog](CHANGELOG.md)

## Run locally

Install Node.js 20.19+ on the 20.x line, 22.12+ on the 22.x line, or 24+. The supported range is in [package.json](../package.json). CI uses Node.js 22.

```bash
git clone https://github.com/Wallert/CStoRate.git
cd CStoRate
npm run dev
```

On Windows, you can also launch [start.bat](../start.bat). Open [http://127.0.0.1:8080](http://127.0.0.1:8080/) and stop the server with Ctrl+C. Set the `PORT` environment variable before starting the server to use another port.

The local server uses Node.js built-ins and binds to the loopback interface. You can run it before installing test dependencies. Serve the site over HTTP so the browser can load native JavaScript modules. The site loads fonts, Lucide, html2canvas and Steam artwork over the network.

## Project layout

| Path | Purpose |
| --- | --- |
| [index.html](../index.html) | Page structure, external resources and the editor entry point |
| [assets/js/app.js](../assets/js/app.js) | Connects feature methods to the editor and starts the app |
| [assets/js/core](../assets/js/core/) | Board state, defaults, history, storage and import validation |
| [assets/js/features](../assets/js/features/) | Board, cards, tiers, drag and drop, library, search, sharing and export |
| [assets/js/services](../assets/js/services/) | Steam requests, timeouts and provider selection |
| [assets/js/ui](../assets/js/ui/) | Controls, dialogs and notifications |
| [assets/css/style.css](../assets/css/style.css) | Imports component stylesheets in cascade order |
| [scripts/dev-server.js](../scripts/dev-server.js) | Serves public assets and proxies two Steam endpoints |
| [tests](../tests/) | Integration, regression, stress, server and browser suites |

When adding JavaScript or CSS, import it from the relevant entry point or module and register its path relative to `assets/` in the local server's asset list. Check the page locally and under the GitHub Pages project path.

## Run the tests

From the repository root, install the locked dependencies and the Chromium version used by Playwright.

```bash
npm ci
npx playwright install chromium
npm run check
npm run test:browser
```

| Command | Coverage |
| --- | --- |
| `npm run check` | Syntax checks followed by the DOM, stress and server suites |
| `npm run test:core` | Integration and regression tests with the [jsdom harness](../tests/harness.js) |
| `npm run test:stress` | State changes, imported data and storage failures |
| `npm run test:server` | Static assets and local proxy behaviour with simulated upstream responses |
| `npm run test:browser` | Chromium tests using [Playwright](../tests/e2e/playwright.config.js) |
| `npm run test:headed` | The same Chromium tests with a visible browser window |

The DOM harness uses esbuild to load the editor into jsdom. The browser suite starts its own server on port 17831 and loads the native modules. It uses local fixtures for Steam responses, images and CDN scripts. Verify live provider availability separately. Failure screenshots go to `.artifacts/playwright/`.

The [CI workflow](../.github/workflows/ci.yml) runs on pushes to `main` and `develop` and on pull requests. It runs `npm run check`, installs Chromium with its Linux dependencies, then runs the browser suite. [View workflow runs](https://github.com/Wallert/CStoRate/actions/workflows/ci.yml).

## Storage and history

The [storage module](../assets/js/core/storage.js) keeps tab drafts, recovery snapshots and named lists in browser storage. A reload reuses the tab's draft key. The [library](../assets/js/features/library.js) checks a saved list's revision before writing. On localhost and HTTPS, browsers with Web Locks serialize saves and deletes for the same list. Without Web Locks, revision checks alone cannot guarantee ordering for simultaneous writes.

The [history module](../assets/js/core/history.js) limits undo and redo together to 50 entries and 8,388,608 UTF-16 code units of serialized snapshots. The oldest steps are dropped when a limit is reached. Board and import limits are in [config.js](../assets/js/config.js) and [import.js](../assets/js/core/import.js).

## Steam requests

The [Steam service](../assets/js/services/steam.js) tries the local proxy on localhost. On GitHub Pages it tries Jina Reader, then AllOrigins. The local server forwards requests to two fixed Steam Store endpoints.

| Local path | Query |
| --- | --- |
| `/api/storesearch/` | `term` with 2 to 100 characters. The server requests English results for the US store. |
| `/api/appdetails/` | `appids` containing one numeric App ID of up to 10 digits. |

To use your own same-origin proxy, add this element to the head of [index.html](../index.html).

```html
<meta name="steam-proxy" content="/steam-api/">
```

Serve `/steam-api/storesearch/` and `/steam-api/appdetails/` on that origin. Use the local server as a reference for restricting upstream requests to Steam, validating query parameters, limiting response sizes and enforcing timeouts.

## Deploy to GitHub Pages

1. Under **Settings → Pages**, select **Deploy from a branch**, then **main** and **/ (root)**.
2. Publish the tested changes to `main`. GitHub Pages serves `index.html` and `assets/` directly without a build step.
3. Check [GitHub Actions](https://github.com/Wallert/CStoRate/actions) for CI and Pages deployment. Open the [published site](https://wallert.github.io/CStoRate/), verify the footer version and try adding a tier, undoing and redoing it.

For a versioned release, keep the footer, package files and [changelog](CHANGELOG.md) in sync. Create the tag on the tested commit and publish the [GitHub Release](https://github.com/Wallert/CStoRate/releases).
