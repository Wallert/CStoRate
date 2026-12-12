const { defineConfig } = require('@playwright/test');
const port = 17831;
const baseURL = 'http://127.0.0.1:' + port;
module.exports = defineConfig({
    testDir: './e2e',
    outputDir: '.artifacts/playwright',
    timeout: 20000,
    workers: 2,
    use: { baseURL, browserName: 'chromium', viewport: { width: 1440, height: 1000 }, actionTimeout: 4500, screenshot: 'only-on-failure' },
    webServer: { command: 'node scripts/dev-server.js', env: { PORT: String(port) }, url: baseURL }
});
