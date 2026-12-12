import { DEFAULT_TITLE } from '../config.js';
import { defaultBoard } from './defaults.js';

export const state = {
    markDirty() {
        this.isDirty = true;
        this.updateSaveStatus('Unsaved changes');
    },

    updateSaveStatus(message, failed = false) {
        const status = document.getElementById('save-status');
        if (!status) return;
        status.textContent = message;
        status.classList.toggle('save-error', failed);
    },

    boardSnapshot() {
        return {
            id: this.state.id, revision: this.baseRevision,
            listTitle: this.state.listTitle.trim() || DEFAULT_TITLE,
            tiers: this.state.tiers, pool: this.state.pool,
            cardStyle: this.state.cardStyle, cardSize: this.state.cardSize
        };
    },

    applyBoard(config, id = null, revision = 0) {
        this.baseRevision = revision;
        this.cancelPendingWork();
        if (this.activeModal) this.closeModal(this.activeModal);
        this.state.id = id;
        this.state.listTitle = config.title;
        this.state.tiers = config.tiers;
        this.state.pool = config.pool;
        this.state.cardStyle = config.cardStyle;
        this.state.cardSize = config.cardSize;
        this.dom.listTitleInput.value = config.title;
        this.dom.boardTitleDisplay.textContent = config.title.toUpperCase();
        this.updateToggleButtonsActiveState();
        this.applyCardStyleClasses();
        this.applyCardSizeClasses();
        this.renderBoard();
        this.renderPool();
        this.markDirty();
        this.saveAutoSave();
    },

    cancelPendingWork() {
        clearTimeout(this.searchTimeout);
        this.activeSearchAbortController?.abort();
        this.activeDetailsAbortController?.abort();
        this.activeDetailsAbortController = null;
        if (this.dom.steamIdInput) this.dom.steamIdInput.disabled = false;
        if (this.dom.btnAddById) this.dom.btnAddById.disabled = false;
        this.activeImportReader?.abort?.();
        this.activeImportReader = null;
        this.cancelTouchDrag?.();
        this.cancelMouseDrag?.();
        if (this.dom.searchDropdown) this.dom.searchDropdown.style.display = 'none';
        if (this.dom.searchSpinner) this.dom.searchSpinner.style.display = 'none';
        if (this.dom.searchStatus) this.dom.searchStatus.textContent = '';
        if (this.dom.retrySearch) this.dom.retrySearch.hidden = true;
        this.dom.steamSearch?.setAttribute('aria-expanded', 'false');
        this.dom.steamSearch?.removeAttribute('aria-activedescendant');
    },

    clearTiers() {
        this.showConfirmModal(
            "Clear Tiers",
            "Are you sure you want to move all games from tier rows back into the unassigned pool?",
            () => {
                let movedCount = 0;
                this.state.tiers.forEach(tier => {
                    if (tier.games && tier.games.length > 0) {
                        movedCount += tier.games.length;
                        this.state.pool.push(...tier.games);
                        tier.games = [];
                    }
                });

                this.renderBoard();
                this.renderPool();
                this.markDirty();
                this.saveAutoSave();
                this.showToast(`Moved ${movedCount} game${movedCount !== 1 ? 's' : ''} to pool`, "success");
            },
            "Clear Tiers",
            false
        );
    },

    fullResetBoard() {
        this.showConfirmModal(
            "Reset All",
            "Are you sure you want to completely wipe the board, pool, and reset all tiers to default?",
            () => {
                if (!this.preservePreviousBoard()) return;
                this.cancelPendingWork();
                Object.assign(this.state, defaultBoard());
                this.baseRevision = 0;
                this.dom.listTitleInput.value = this.state.listTitle;
                this.dom.boardTitleDisplay.textContent = this.state.listTitle.toUpperCase();

                this.updateToggleButtonsActiveState();
                this.applyCardStyleClasses();
                this.applyCardSizeClasses();

                this.renderBoard();
                this.renderPool();
                this.markDirty();
                this.saveAutoSave();
                this.showToast("Tier list completely reset to default state", "success");
            },
            "Reset All",
            true
        );
    },

    resetBoard() {
        this.showConfirmModal(
            "Reset Board",
            "Are you sure you want to reset the board? This will return all tier list games to the pool.",
            () => {
                this.state.id = null; // Reset active list session ID
                this.state.tiers.forEach(tier => {
                    if (tier.games.length > 0) {
                        this.state.pool.push(...tier.games);
                    }
                    tier.games = [];
                });

                this.renderBoard();
                this.renderPool();
                this.markDirty();
                this.saveAutoSave();
                this.showToast("Board reset complete", "success");
            },
            "Reset Board",
            false
        );
    }
};
