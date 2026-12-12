import { BOARD_LIMITS } from '../config.js';

export const sharing = {
    generateShareUrl(listState) {
        const formatGames = (games) => (games || []).map(g => [
            String(g.id),
            g.name || '',
            g.image || ''
        ]);

        const compactPayload = {
            t: listState.listTitle?.trim() || 'Gaming Tier List',
            r: (listState.tiers || []).map(t => ({
                l: String(t.label),
                c: String(t.color),
                g: formatGames(t.games)
            })),
            p: formatGames(listState.pool),
            st: listState.cardStyle || 'horizontal',
            sz: listState.cardSize || 'medium'
        };

        const jsonString = JSON.stringify(compactPayload);
        const encoded = btoa(encodeURIComponent(jsonString));
        if (encoded.length > BOARD_LIMITS.shareChars) throw new Error('This board is too large for a share link. Use Save JSON instead.');

        const baseUrl = window.location.origin + window.location.pathname;
        return `${baseUrl}#share=${encoded}`;
    },

    async copyToClipboard(text) {
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
                return true;
            }
        } catch (e) {
            // Fallback for non-HTTPS or test environments
        }

        const previousFocus = document.activeElement;
        const textArea = document.createElement('textarea');
        try {
            textArea.value = text;
            textArea.style.cssText = 'position:fixed;left:-999999px;top:-999999px';
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();
            return !!document.execCommand('copy');
        } catch (error) {
            return false;
        } finally {
            textArea.remove();
            previousFocus?.focus?.();
        }
    },

    async shareCurrentList() {
        try {
            const shareUrl = this.generateShareUrl(this.state);
            const success = await this.copyToClipboard(shareUrl);
            if (success) {
                this.showToast("Share link copied to clipboard!", "success");
            } else {
                this.showToast("Failed to copy link automatically", "error");
            }
        } catch (error) { this.showToast(error.message, 'error'); }
    },

    async shareSavedList(listId) {
        const targetList = this.state.savedLists.find(l => l.id === listId);
        if (!targetList) return;

        try {
            const shareUrl = this.generateShareUrl({
                listTitle: targetList.title,
                tiers: targetList.tiers,
                pool: targetList.pool,
                cardStyle: targetList.cardStyle,
                cardSize: targetList.cardSize
            });

            const success = await this.copyToClipboard(shareUrl);
            if (success) {
                this.showToast(`Share link for "${targetList.title}" copied!`, "success");
            } else {
                this.showToast("Failed to copy link automatically", "error");
            }
        } catch (error) { this.showToast(error.message, 'error'); }
    },

    checkAndLoadShareUrl() {
        if (typeof window === 'undefined' || !window.location || !window.location.hash) return;
        const hash = window.location.hash;
        if (!hash.startsWith('#share=')) return;

        try {
            const rawBase64 = hash.replace(/^#share=/, '');
            if (rawBase64.length > BOARD_LIMITS.shareChars) throw new Error('Shared payload is too large');
            const jsonStr = decodeURIComponent(atob(rawBase64));
            const payload = JSON.parse(jsonStr);

            if (!payload || typeof payload !== 'object') return;
            if (!Array.isArray(payload.r) || !Array.isArray(payload.p)) throw new Error('Invalid shared payload');

            const importedState = {
                title: payload.t || "Shared Tier List",
                tiers: (payload.r || []).map((t, idx) => ({
                    id: `tier-${idx}-${Date.now()}`,
                    label: String(t.l || `Tier ${idx + 1}`),
                    color: String(t.c || "#ff79c6"),
                    games: (t.g || []).map(g => ({
                        id: String(g[0]),
                        name: String(g[1] || ''),
                        image: String(g[2] || ''),
                        source: 'steam'
                    }))
                })),
                pool: (payload.p || []).map(g => ({
                    id: String(g[0]),
                    name: String(g[1] || ''),
                    image: String(g[2] || ''),
                    source: 'steam'
                })),
                cardStyle: payload.st || 'horizontal',
                cardSize: payload.sz || 'medium'
            };

            const sanitizedState = this.validateAndSanitizeImport(importedState);

            if (!this.preservePreviousBoard()) return;
            this.applyBoard(sanitizedState);

            this.switchTab('builder');

            // Clean URL hash without reloading page
            if (window.history && window.history.replaceState) {
                window.history.replaceState(null, '', window.location.pathname);
            }

            this.showToast(`Shared Tier List "${sanitizedState.title}" loaded!`, "success");
        } catch (e) {
            this.showToast("Failed to parse shared link", "error");
        }
    }
};
