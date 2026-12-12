import { BOARD_LIMITS, DEFAULT_TITLE, LEGACY_LIBRARY, DRAFT_PREFIX, LIST_PREFIX } from '../config.js';
import { newListId } from './validation.js';

export const storage = {
    // New tabs can inherit sessionStorage, so reuse a writer key only on reload.
    initDraft() {
        let previous;
        try {
            if (performance.getEntriesByType?.('navigation')[0]?.type === 'reload') {
                previous = sessionStorage.getItem(DRAFT_PREFIX);
            }
        } catch { /* Storage may be blocked. */ }
        this.draftKey = previous?.startsWith(DRAFT_PREFIX) ? previous : DRAFT_PREFIX + newListId();
        try { sessionStorage.setItem(DRAFT_PREFIX, this.draftKey); } catch { /* use latest */ }
        this.recoveryKey = this.draftKey + ':previous';
        this.baseRevision = 0;
    },

    listDrafts() {
        const drafts = [];
        try {
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (!key?.startsWith(DRAFT_PREFIX) || key.endsWith(':previous')) continue;
                try {
                    const raw = localStorage.getItem(key);
                    if (!raw || raw.length > BOARD_LIMITS.jsonBytes) continue;
                    const { listTitle, savedAt } = JSON.parse(raw);
                    if (typeof listTitle === 'string' && Number.isFinite(savedAt)) {
                        drafts.push({ key, listTitle, savedAt });
                    }
                } catch { /* Ignore a damaged entry without hiding other drafts. */ }
            }
        } catch { /* Unavailable local storage. */ }
        return drafts.sort((a, b) => b.savedAt - a.savedAt);
    },

    renderDrafts() {
        const root = document.getElementById('other-drafts');
        const rows = root.querySelector('ul');
        rows.replaceChildren();
        for (const draft of this.listDrafts()) {
            if (draft.key === this.draftKey) continue;
            const row = document.createElement('li');
            const name = document.createElement('span');
            name.textContent = draft.listTitle + ' · ' + new Date(draft.savedAt).toLocaleString();
            const open = document.createElement('button');
            open.className = 'btn btn-outline';
            open.textContent = 'Open copy';
            open.onclick = () => {
                try {
                    const raw = localStorage.getItem(draft.key);
                    if (!raw || raw.length > BOARD_LIMITS.jsonBytes) throw new Error('Invalid draft');
                    const data = JSON.parse(raw);
                    const config = this.validateAndSanitizeImport({ ...data, title: data.listTitle });
                    if (!this.preservePreviousBoard()) return;
                    this.applyBoard(config);
                    this.switchTab('builder');
                } catch { this.showToast('Could not open this draft.', 'error'); }
            };
            const remove = document.createElement('button');
            remove.className = 'btn btn-outline';
            remove.textContent = 'Discard';
            remove.onclick = () => this.showConfirmModal('Discard draft', 'Delete this draft and its previous board?', () => {
                try {
                    const current = JSON.parse(localStorage.getItem(draft.key));
                    if (current?.savedAt !== draft.savedAt) {
                        this.showToast('This draft has changed. Check it again.', 'error');
                    } else {
                        localStorage.removeItem(draft.key);
                        localStorage.removeItem(draft.key + ':previous');
                    }
                    this.renderDrafts();
                } catch { this.showToast('Could not discard this draft.', 'error'); }
            }, 'Discard');
            row.append(name, open, remove);
            rows.appendChild(row);
        }
        root.hidden = !rows.childElementCount;
    },

    previousBoard() {
        return localStorage.getItem(this.recoveryKey) ||
            (this.inheritedRecovery && localStorage.getItem(this.inheritedRecovery));
    },

    preservePreviousBoard() {
        const snapshot = JSON.stringify(this.boardSnapshot());
        try {
            localStorage.setItem(this.recoveryKey, snapshot);
            this.updateRecoveryButton();
            return true;
        } catch (error) {
            this.showToast('Cannot back up the current board. Download Save JSON before replacing it.', 'error');
            return false;
        }
    },

    updateRecoveryButton() {
        const button = document.getElementById('btn-restore-board');
        if (!button) return;
        try { button.hidden = !this.previousBoard(); }
        catch (error) { button.hidden = true; }
    },

    restorePreviousBoard() {
        try {
            const raw = this.previousBoard();
            if (!raw || raw.length > BOARD_LIMITS.jsonBytes) throw new Error('No valid previous board');
            const config = JSON.parse(raw);
            const sanitized = this.validateAndSanitizeImport({ ...config, title: config.listTitle });
            if (!this.preservePreviousBoard()) return;
            this.applyBoard(sanitized, config.id || null, config.revision || 0);
            this.showToast('Previous board restored. You can switch back with the same button.', 'success');
        } catch (error) {
            this.showToast('Could not restore the previous board', 'error');
        }
    },

    loadAutoSave() {
        try {
            const latest = this.listDrafts()[0];
            const source = localStorage.getItem(this.draftKey) ? this.draftKey : latest?.key;
            this.inheritedRecovery = source ? source + ':previous' : 'steam_tier_master_recovery';
            this.updateRecoveryButton();
            const data = localStorage.getItem(source || 'steam_tier_master_autosave');
            if (data) {
                if (data.length > BOARD_LIMITS.jsonBytes) throw new Error('Autosave exceeds read budget');
                const config = JSON.parse(data);
                if (config && typeof config === 'object' && !Array.isArray(config)) {
                    const sanitized = this.validateAndSanitizeImport({
                        title: config.listTitle?.trim() || DEFAULT_TITLE,
                        tiers: config.tiers,
                        pool: config.pool,
                        cardStyle: config.cardStyle,
                        cardSize: config.cardSize
                    });
                    this.state.id = config.id ? String(config.id) : null;
                    this.baseRevision = Number.isSafeInteger(config.revision) ? config.revision : 0;
                    this.state.listTitle = sanitized.title;
                    this.state.tiers = sanitized.tiers;
                    this.state.pool = sanitized.pool;
                    this.state.cardStyle = sanitized.cardStyle;
                    this.state.cardSize = sanitized.cardSize;

                    if (this.dom.listTitleInput) {
                        this.dom.listTitleInput.value = this.state.listTitle;
                    }
                    if (this.dom.boardTitleDisplay) {
                        this.dom.boardTitleDisplay.textContent = this.state.listTitle.toUpperCase();
                    }
                }
            }
        } catch (e) {
            this.showToast('Saved draft could not be read. Its original data has been retained.', 'error');
        }
    },

    saveAutoSave() {
        try {
            const serialized = JSON.stringify({ ...this.boardSnapshot(), savedAt: Date.now() });
            if (serialized.length > BOARD_LIMITS.jsonBytes) throw new Error('Board exceeds storage budget');
            localStorage.setItem(this.draftKey, serialized);
            this.isDirty = false;
            this.storageWarningShown = false;
            this.updateSaveStatus('Saved locally');
            return true;
        } catch (error) {
            this.isDirty = true;
            this.updateSaveStatus('Not saved — use Actions → Save JSON', true);
            if (!this.storageWarningShown) {
                this.showToast('Autosave failed. Download Save JSON to protect your changes.', 'error');
                this.storageWarningShown = true;
            }
            return false;
        }
    },

    loadLibraryFromStorage() {
        try {
            const records = new Map();
            this.legacyListIds = new Set();
            const legacy = localStorage.getItem(LEGACY_LIBRARY);
            if (legacy && legacy.length <= 20 * BOARD_LIMITS.jsonBytes) {
                try {
                    const lists = JSON.parse(legacy);
                    if (Array.isArray(lists)) {
                        for (const list of lists) {
                            if (!list?.id) continue;
                            const id = String(list.id);
                            this.legacyListIds.add(id);
                            records.set(id, list);
                        }
                    }
                } catch { /* A damaged legacy array must not hide newer lists. */ }
            }
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (!key?.startsWith(LIST_PREFIX)) continue;
                const id = key.slice(LIST_PREFIX.length);
                const raw = localStorage.getItem(key);
                if (!raw || raw.length > BOARD_LIMITS.jsonBytes) continue;
                try {
                    const list = JSON.parse(raw);
                    // A tombstone overrides a deleted record in the read-only legacy array.
                    if (list === null) records.delete(id);
                    else if (list.id === id) records.set(id, list);
                } catch { /* Skip malformed entries individually. */ }
            }
            this.state.savedLists = Array.from(records.values()).flatMap(list => {
                try {
                    if (!list || typeof list !== 'object' || !list.id) return [];
                    const sanitized = this.validateAndSanitizeImport(list);
                    return [{
                        ...sanitized,
                        id: String(list.id),
                        revision: Number.isSafeInteger(list.revision) ? list.revision : 0,
                        lastEdited: typeof list.lastEdited === 'string' ? list.lastEdited : ''
                    }];
                } catch (error) {
                    return [];
                }
            });
        } catch (e) {
            this.state.savedLists = [];
        }
    },

    writeLibraryList(id, list) {
        try {
            const key = LIST_PREFIX + id;
            if (list || this.legacyListIds.has(id)) localStorage.setItem(key, JSON.stringify(list));
            else localStorage.removeItem(key);
        } catch (error) {
            this.showToast('Could not save the library to LocalStorage (storage quota exceeded or unavailable). Download Save JSON.', 'error');
            return false;
        }
        const index = this.state.savedLists.findIndex(item => item.id === id);
        if (list && index < 0) this.state.savedLists.push(list);
        else if (list) this.state.savedLists[index] = list;
        else if (index >= 0) this.state.savedLists.splice(index, 1);
        this.updateLibraryBadge();
        this.renderLibrary();
        return true;
    },

    withLibraryLock(id, callback) {
        const run = () => {
            try { return callback(); }
            catch { this.showToast('Cannot access the library. Download Save JSON.', 'error'); }
        };
        // Serialize the read/check/write across cooperating tabs, including deletes.
        if (!navigator.locks) return run();
        return navigator.locks.request(LIST_PREFIX + id, run).catch(() => {
            this.showToast('Could not lock this list. Retry or download Save JSON.', 'error');
        });
    }
};
