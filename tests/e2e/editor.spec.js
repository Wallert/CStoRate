const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');

const modules = path.join(__dirname, '../..', 'node_modules');
const fixture = { title: 'Legacy board', pool: [], tiers: [
    { id: 'old', label: 'S', color: '#ff79c6', games: [{ id: '620', name: 'Portal 2', image: '' }] }
] };

async function add(page, id = '620') {
    await page.fill('#steam-id-input', id);
    await page.click('#btn-add-by-id');
    await expect(page.locator('.game-card[data-game-id="' + id + '"]')).toHaveCount(1);
}

async function dragToS(page) {
    // Keep both endpoints in view so scrolling doesn't move the target during the drag.
    await page.setViewportSize({ width: 1440, height: 1600 });
    await page.evaluate(() => window.scrollTo({top:0,behavior:'instant'}));
    const source = await page.locator('.game-card').boundingBox();
    const target = await page.locator('.tier-row-content').first().boundingBox();
    await page.mouse.move(source.x + 30, source.y + 30);
    await page.mouse.down();
    await page.mouse.move(target.x + 45, target.y + 45, { steps: 12 });
    await page.mouse.up();
    await expect(page.locator('.tier-row-content').first().locator('.game-card')).toHaveCount(1);
}

test.beforeEach(async ({ context, page }) => {
    await context.route('**/*', route => {
        const url = new URL(route.request().url());
        const send = file => route.fulfill({ path: path.join(modules, file),
            contentType: 'application/javascript', headers: { 'access-control-allow-origin': '*' } });
        if (url.hostname === 'unpkg.com') return send('lucide/dist/umd/lucide.min.js');
        if (url.hostname === 'cdnjs.cloudflare.com') return send('html2canvas/dist/html2canvas.min.js');
        if (url.pathname.startsWith('/api/appdetails')) {
            const id = url.searchParams.get('appids');
            return route.fulfill({ json: { [id]: { success: true, data: { name: 'Game ' + id } } } });
        }
        if (url.pathname.startsWith('/api/storesearch')) {
            return route.fulfill({ json: { items: [{ id: 620, name: 'Portal 2' }] } });
        }
        if (route.request().resourceType() === 'image') return route.fulfill({
            contentType: 'image/svg+xml', headers: { 'access-control-allow-origin': '*' },
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="90"><rect width="100%" height="100%" fill="#0284c7"/></svg>'
        });
        if (url.hostname === '127.0.0.1') return route.continue();
        return route.abort();
    });
    await page.goto('/');
    await expect(page.locator('.tier-row')).toHaveCount(5);
});

test('Steam search adds one card and prevents duplicates', async ({page}) => {
    await page.fill('#steam-search', 'Portal');
    await page.getByRole('option').first().click();
    await add(page);
    await expect(page.locator('#pool-count')).toHaveText('1 game');
});

test('mouse drag to S survives a reload', async ({page}) => {
    await add(page);
    const row = page.locator('.tier-row-content').first();
    await dragToS(page);
    await expect(row.locator('.game-card')).toHaveCount(1);
    await page.reload();
    await expect(row.locator('.game-card')).toHaveCount(1);
});

test('tier labels and colors', async ({page}) => {
    await page.locator('.tier-label-banner').first().click();
    await page.fill('#edit-tier-label', 'Best');
    await page.locator('[data-color="#50fa7b"]').click();
    await page.click('#btn-save-tier-settings');
    await expect(page.getByRole('button', {name:'Edit tier Best'})).toHaveCSS('background-color','rgb(80, 250, 123)');
});

test('keyboard opens the card menu and removes a game', async ({page}) => {
    await add(page);
    await page.locator('.game-card').press('Enter');
    await page.click('#btn-mobile-delete');
    await expect(page.locator('.game-card')).toHaveCount(0);
});

test('layout preferences persist', async ({page}) => {
    for (const sel of ['[data-layout=vertical]', '[data-size=large]']) await page.click(sel);
    await page.reload();
    for (const sel of ['[data-layout=vertical]', '[data-size=large]']) await expect(page.locator(sel)).toHaveAttribute('aria-pressed','true');
});

test('save and load a list', async ({page}) => {
    await page.fill('#list-title','Favourites');
    await page.click('#btn-save');
    await page.click('#tab-button-library');
    await page.click('.btn-load-list');
    await expect(page.locator('#list-title')).toHaveValue('Favourites');
});

test('import legacy JSON and download a portable copy', async ({page}) => {
    await page.setInputFiles('#file-import',{ name:'legacy.json', mimeType:'application/json', buffer: Buffer.from(JSON.stringify(fixture)) });
    await expect(page.locator('#list-title')).toHaveValue(fixture.title);
    const download = page.waitForEvent('download');
    await page.click('#btn-export-json');
    const data = JSON.parse(fs.readFileSync(await (await download).path()));
    expect(data.tiers[0].games[0].id).toBe('620');
});

test('html2canvas produces a real PNG', async ({page}) => {
    await add(page);
    await dragToS(page);
    const download = page.waitForEvent('download');
    await page.click('#btn-export-png');
    const png = fs.readFileSync(await (await download).path());
    expect(png.subarray(1,4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBeGreaterThan(300);
    // Verify that the blue test cover made it into the download.
    const cover = await page.evaluate(async base64 => {
        const image = new Image();
        image.src = 'data:image/png;base64,' + base64;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.width;
        canvas.height = image.height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
        let count = 0;
        for (let i = 0; i < pixels.length; i += 4) {
            if (pixels[i] === 2 && pixels[i+1] === 132 && pixels[i+2] === 199) count++;
        }
        return count;
    }, png.toString('base64'));
    expect(cover).toBeGreaterThan(500);
});

test('legacy share link and recovery', async ({page}) => {
    await add(page);
    const payload = {t:'Shared', r:[], p:[['99','Example','']]};
    await page.goto('/?open=1#share=' + Buffer.from(encodeURIComponent(JSON.stringify(payload))).toString('base64'));
    await expect(page.locator('#list-title')).toHaveValue('Shared');
    await page.click('#btn-restore-board');
    await expect(page.locator('.game-card[data-game-id="620"]')).toHaveCount(1);
});

test('phone settings expand', async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('#steam-search')).toBeHidden();
    await page.locator('summary').nth(1).click();
    await expect(page.locator('#steam-search')).toBeVisible();
});

test('desktop and phone widths keep controls within the viewport', async ({page}) => {
    for (const [width, height] of [[360,800],[390,844],[768,1024],[1366,768],[1920,1080],[2560,1440]]) {
        await page.setViewportSize({ width,height });
        await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        await expect.poll(() => page.evaluate(() => Math.ceil(Math.max(...Array.from(document.querySelectorAll(".board-toolbar, .tier-row, .sidebar, .app-header, .games-pool, .board-toolbar button"), el => el.getBoundingClientRect().right))))).toBeLessThanOrEqual(width);
        if (process.env.CAPTURE) await page.screenshot({path:'.artifacts/'+process.env.CAPTURE+'/'+width+'.png', fullPage:true, animations:'disabled'});
    }
});

async function twoTabs(page, context) {
    await page.fill('#list-title', 'Original');
    await page.click('#btn-save');
    await expect(page.locator('#library-count')).toHaveText('1');
    const other = await context.newPage();
    await other.goto('/');
    await expect(other.locator('#list-title')).toHaveValue('Original');
    return other;
}

test('concurrent writes keep separate drafts and offer a copy', async ({page,context}) => {
    const other = await twoTabs(page,context);
    await add(page,'111');
    await add(other,'222');
    await Promise.all([page.click('#btn-save'), other.click('#btn-save')]);
    const dialogs = [page,other].map(tab => tab.locator('#conflict-modal'));
    await expect.poll(async () => (await Promise.all(dialogs.map(d => d.isVisible()))).filter(Boolean).length).toBe(1);
    const stale = await dialogs[0].isVisible() ? page : other;
    await stale.click('#btn-conflict-cancel');
    await Promise.all([page.reload(), other.reload()]);
    await expect(page.locator('.game-card')).toHaveAttribute('data-game-id','111');
    await expect(other.locator('.game-card')).toHaveAttribute('data-game-id','222');
    await stale.click('#btn-save');
    await stale.click('#btn-conflict-copy');
    await stale.click('#tab-button-library');
    await expect(stale.locator('.btn-load-list')).toHaveCount(2);
    await expect(stale.locator('#other-drafts')).toBeVisible();
});

test('clean tabs follow a newer version and edited tabs can recover after loading it', async ({page,context}) => {
    const other = await twoTabs(page,context);
    await add(page,'111');
    await page.click('#btn-save');
    await expect(other.locator('.game-card')).toHaveCount(1);
    await add(other,'222');
    await add(page,'333');
    await page.click('#btn-save');
    await expect(page.locator('#save-status')).toHaveText('Saved locally');
    await other.click('#btn-save');
    await other.click('#btn-conflict-load');
    await expect(other.locator('[data-game-id="333"]')).toHaveCount(1);
    await other.click('#btn-restore-board');
    await expect(other.locator('[data-game-id="222"]')).toHaveCount(1);
});

test('a deleted list cannot be resurrected by a stale save', async ({page,context}) => {
    const other = await twoTabs(page,context);
    await add(other,'222');
    await page.click('#tab-button-library');
    await page.click('.btn-delete-list');
    await page.click('#btn-confirm-ok');
    await expect(other.locator('#library-count')).toBeHidden();
    await other.click('#btn-save');
    await expect(other.locator('#conflict-modal')).toBeVisible();
    await expect(other.locator('#btn-conflict-load')).toBeHidden();
    await other.keyboard.press('Escape');
    await expect(other.locator('.game-card')).toHaveCount(1);
});

test('undo, redo, title grouping and native input shortcuts', async ({page}) => {
    const undo = page.locator('#btn-undo');
    const redo = page.locator('#btn-redo');
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();
    await add(page);
    await dragToS(page);
    await undo.click();
    await expect(page.locator('#unassigned-pool .game-card')).toHaveCount(1);
    await page.keyboard.press('Control+y');
    await expect(page.locator('.tier-row .game-card')).toHaveCount(1);
    await page.locator('#list-title').fill('Top');
    await page.locator('#list-title').pressSequentially(' 100');
    await page.locator('#board-search').fill('Game');
    await page.keyboard.press('Control+z');
    await expect(page.locator('#list-title')).toHaveValue('Top 100');
    await undo.click();
    await expect(page.locator('#list-title')).toHaveValue('My Ultimate Gaming Tier List');
    await page.keyboard.press('Control+Shift+z');
    await expect(page.locator('#list-title')).toHaveValue('Top 100');
    await page.keyboard.press('Control+z');
    await page.click('#btn-add-tier');
    await expect(redo).toBeDisabled();
    await undo.click();
    await page.reload();
    await expect(page.locator('.tier-row')).toHaveCount(5);
    await expect(undo).toBeDisabled();
});

test('mobile undo and redo stay available with panels closed', async ({page}) => {
    await add(page);
    await page.setViewportSize({width:360,height:800});
    await page.click('#btn-undo');
    await expect(page.locator('.game-card')).toHaveCount(0);
    await page.click('#btn-redo');
    await expect(page.locator('.game-card')).toHaveCount(1);
});

test('previous drafts can be opened as a separate board after closing tabs', async ({page,context}) => {
    await add(page,'111');
    const other = await context.newPage();
    await other.goto('/');
    await add(other,'222');
    await page.close();
    await other.close();
    const reopened = await context.newPage();
    await reopened.goto('/');
    await expect(reopened.locator('.game-card')).toHaveCount(2);
    await reopened.click('#tab-button-library');
    await reopened.click('#other-drafts summary');
    await reopened.locator('#other-drafts li').last().getByText('Open copy').click();
    await expect(reopened.locator('.game-card')).toHaveCount(1);
    await expect(reopened.locator('#btn-undo')).toBeDisabled();
});

test('relative JS and CSS imports load from a Pages project subdirectory', async ({page}) => {
    await page.route('**/CStoRate/**', async route => {
        const url = new URL(route.request().url());
        url.pathname = url.pathname.replace('/CStoRate/', '/');
        const response = await route.fetch({url: url.href});
        await route.fulfill({response});
    });
    await page.goto('/CStoRate/');
    await expect(page.locator('.tier-row')).toHaveCount(5);
    await expect(page.locator('.history-controls')).toHaveCSS('display', 'flex');
    await page.click('#btn-add-tier');
    await page.click('#btn-undo');
    await expect(page.locator('.tier-row')).toHaveCount(5);
});
