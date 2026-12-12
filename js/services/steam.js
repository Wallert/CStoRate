import { BOARD_LIMITS } from '../config.js';

async function readSteamResponse(response) {
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Missing response body');
    const decoder = new TextDecoder();
    const parts = [];
    let bytes = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            bytes += value.byteLength;
            if (bytes > BOARD_LIMITS.jsonBytes) {
                await reader.cancel();
                throw new Error('Response is too large');
            }
            parts.push(decoder.decode(value, { stream: true }));
        }
        parts.push(decoder.decode());
        return parts.join('').trim();
    } finally {
        reader.releaseLock();
    }
}

export const steam = {
    async fetchJsonWithTimeout(url, { signal = null, timeoutMs = 6500 } = {}) {
        const controller = new AbortController();
        const abortFromParent = () => controller.abort();
        if (signal) {
            if (signal.aborted) controller.abort();
            else signal.addEventListener('abort', abortFromParent, { once: true });
        }

        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const response = await fetch(url, { signal: controller.signal });
            if (!response.ok) throw new Error(`HTTP ${response.status || 'error'}`);
            const raw = await readSteamResponse(response);
            try {
                return JSON.parse(raw);
            } catch (directParseError) {
                // Jina Reader wraps non-HTML responses in a short Markdown envelope.
                const markerIndex = raw.indexOf('Markdown Content:');
                const payloadText = markerIndex >= 0 ? raw.slice(markerIndex + 'Markdown Content:'.length).trim() : raw;
                const objectStart = payloadText.indexOf('{');
                const arrayStart = payloadText.indexOf('[');
                const starts = [objectStart, arrayStart].filter(index => index >= 0);
                if (starts.length === 0) throw directParseError;
                const start = Math.min(...starts);
                const opening = payloadText[start];
                const end = payloadText.lastIndexOf(opening === '{' ? '}' : ']');
                if (end <= start) throw directParseError;
                return JSON.parse(payloadText.slice(start, end + 1));
            }
        } catch (error) {
            if (controller.signal.aborted && !(signal && signal.aborted)) {
                throw new Error('Request timed out');
            }
            throw error;
        } finally {
            clearTimeout(timeoutId);
            if (signal) signal.removeEventListener('abort', abortFromParent);
        }
    },

    async fetchSteamJson(steamUrl, signal = null) {
        const parsedUrl = new URL(steamUrl);
        if (parsedUrl.hostname !== 'store.steampowered.com') {
            throw new Error('Unsupported Steam endpoint');
        }

        const candidates = [];
        const isLocalHost = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
        const configuredProxy = document.querySelector('meta[name="steam-proxy"]')?.content;
        if (configuredProxy && /^\/(?!\/)[A-Za-z0-9/_-]*\/$/.test(configuredProxy)) {
            candidates.push(`${configuredProxy}${parsedUrl.pathname.replace(/^\/api\//, '')}${parsedUrl.search}`);
        } else if (isLocalHost) candidates.push(`${parsedUrl.pathname}${parsedUrl.search}`);

        // Jina Reader currently provides a CORS-enabled pass-through for public JSON.
        candidates.push(`https://r.jina.ai/https://store.steampowered.com${parsedUrl.pathname}${parsedUrl.search}`);
        candidates.push(`https://api.allorigins.win/raw?url=${encodeURIComponent(steamUrl)}`);

        let lastError = null;
        for (const url of candidates) {
            try {
                // Reader may need to fetch a new query upstream before replying.
                const result = await this.fetchJsonWithTimeout(url, { signal, timeoutMs: url.startsWith('https://r.jina.ai/') ? 15000 : 6500 });
                const valid = parsedUrl.pathname.includes('storesearch')
                    ? Array.isArray(result?.items)
                    : typeof result?.[parsedUrl.searchParams.get('appids')]?.success === 'boolean';
                if (!valid) throw new Error('Invalid Steam response');
                return result;
            } catch (error) {
                if (signal && signal.aborted) throw error;
                lastError = error;
            }
        }
        throw lastError || new Error('Steam service is unavailable');
    },

    async handleAddByLinkOrId() {
        if (!this.dom.steamIdInput) return;
        const input = this.dom.steamIdInput.value.trim();
        if (!input) return;

        // Try extracting ID from store URLs, community URLs, query params, or plain app IDs
        let appId = null;
        const linkMatch = input.match(/(?:app\/|appID=)(\d+)/i);
        if (linkMatch && linkMatch[1]) {
            appId = linkMatch[1];
        } else if (/^\d+$/.test(input)) {
            appId = input;
        }

        if (!appId || !/^\d{1,10}$/.test(appId)) {
            this.showToast("Could not parse Steam URL or App ID", "error");
            return;
        }
        appId = String(Number(appId));
        const existing = this.findBoardGame(appId);
        if (existing) { this.warnDuplicate(existing); return; }

        this.dom.steamIdInput.disabled = true;
        if (this.dom.btnAddById) this.dom.btnAddById.disabled = true;
        this.showToast("Fetching game metadata from Steam...", "success");

        if (this.activeDetailsAbortController) this.activeDetailsAbortController.abort();
        this.activeDetailsAbortController = new AbortController();
        const signal = this.activeDetailsAbortController.signal;

        try {
            if (this.detailsCache.has(appId)) {
                const cached = this.detailsCache.get(appId);
                this.addGameToPool(appId, cached.name, cached.image);
                this.dom.steamIdInput.value = '';
                return;
            }

            const detailsUrl = `https://store.steampowered.com/api/appdetails/?appids=${appId}`;
            const details = await this.fetchSteamJson(detailsUrl, signal);
            if (signal.aborted) return;

            // Process details
            if (details && details[appId] && details[appId].success) {
                const gameInfo = details[appId].data;
                if (!gameInfo || typeof gameInfo.name !== 'string') throw new Error('Invalid game metadata');
                const name = String(gameInfo.name || `Steam App #${appId}`);
                const image = gameInfo.header_image || `https://cdn.akamai.steamstatic.com/steam/apps/${appId}/header.jpg`;
                this.detailsCache.set(appId, { name, image });
                if (this.detailsCache.size > 100) this.detailsCache.delete(this.detailsCache.keys().next().value);
                this.addGameToPool(String(appId), name, image);
                this.dom.steamIdInput.value = '';
            } else {
                this.showToast("Steam app was not found", "error");
            }
        } catch (err) {
            if (!signal.aborted) {
                this.showToast("Could not reach Steam. Please retry shortly.", "error");
            }
        } finally {
            if (this.activeDetailsAbortController && this.activeDetailsAbortController.signal === signal) {
                this.dom.steamIdInput.disabled = false;
                if (this.dom.btnAddById) this.dom.btnAddById.disabled = false;
                this.activeDetailsAbortController = null;
            }
        }
    }
};
