import { LEGACY_LIBRARY, DRAFT_PREFIX, LIST_PREFIX } from './js/config.js';
import { defaultBoard } from './js/core/defaults.js';
import { steam } from './js/services/steam.js';
import { historyControls } from './js/core/history.js';
import { storage } from './js/core/storage.js';
import { state } from './js/core/state.js';
import { board } from './js/features/board.js';
import { cards } from './js/features/cards.js';
import { gestures } from './js/features/drag-drop.js';
import { tiers } from './js/features/tiers.js';
import { library } from './js/features/library.js';
import { sharing } from './js/features/sharing.js';
import { portable } from './js/features/export.js';
import { validation } from './js/core/import.js';
import { search } from './js/features/search.js';
import { dialogs } from './js/ui/dialogs.js';
import { controls } from './js/ui/controls.js';

class TierListApp {
    constructor() {
        this.state = { ...defaultBoard(), savedLists: [] };

        this.draggedGameId = null;
        this.draggedSourceId = null; // 'pool' or tier-id
        this.activeEditTierId = null;
        this.activeMobileGame = null;
        this.isDirty = false;

        // Search debounce & AbortController
        this.searchTimeout = null;
        this.activeSearchAbortController = null;
        this.activeDetailsAbortController = null;
        this.confirmCallback = null;
        this.autoSaveInterval = null;
        this.searchCache = new Map();
        this.detailsCache = new Map();
        this.activeModal = null;
        this.lastFocusedElement = null;

        this.initDraft();
        this.init();
    }

    init() {
        try {
            // Load saved library lists
            this.loadLibraryFromStorage();

            // Populate DOM elements and bindings
            this.cacheDomElements();
            window.addEventListener('storage', event => {
                if (event.key === null || event.key === LEGACY_LIBRARY || event.key.startsWith(LIST_PREFIX)) {
                    this.onLibraryChange();
                } else if (event.key?.startsWith(DRAFT_PREFIX) && !document.getElementById('tab-library').hidden) {
                    this.renderDrafts();
                }
            });
            this.bindEvents();
            this.bindHistory();
            document.getElementById('btn-restore-board')?.addEventListener('click', () => this.restorePreviousBoard());
            this.updateRecoveryButton();
            window.addEventListener('pagehide', () => { if (this.isDirty) this.saveAutoSave(); });
            document.addEventListener('visibilitychange', () => {
                if (document.hidden) {
                    if (this.isDirty) this.saveAutoSave();
                    this.cancelMouseDrag?.();
                    this.cancelTouchDrag?.();
                }
            });

            // Load autosave if it exists
            this.loadAutoSave();

            this.renderLibrary();

            // Check if user opened a shared tier list link
            this.checkAndLoadShareUrl();

            // Render library tab count badge
            this.updateLibraryBadge();

            // Initial style configuration
            this.updateToggleButtonsActiveState();
            this.applyCardStyleClasses();
            this.applyCardSizeClasses();

            // Render Active Board
            this.renderBoard();
            this.renderPool();

            // Auto initialize lucide icons
            this.refreshIcons();
            this.bindToolbarLayout();
            this.bindSettingsDisclosures();

            // Start autosave loop (saves state every 2 seconds if dirty)
            if (this.autoSaveInterval) clearInterval(this.autoSaveInterval);
            this.autoSaveInterval = setInterval(() => {
                if (this.isDirty) {
                    this.saveAutoSave();
                }
            }, 2000);
        } catch (err) {
            console.error("Failed to initialize TierListApp:", err);
            this.showFatalError("The saved board could not be loaded. Reset local data from your browser settings and reload the page.");
        }
    }
}

// Feature methods share a single controller per editor instance.
Object.assign(TierListApp.prototype,
    historyControls, steam, storage, state, board, cards, gestures, tiers,
    library, sharing, portable, validation, search, dialogs, controls
);

// Global entrypoint
if (typeof window !== 'undefined') {
    window.TierListApp = TierListApp;
    const initApp = () => {
        if (!window.app) {
            try {
                window.app = new TierListApp();
            } catch (e) {
                console.error("Failed to instantiate TierListApp:", e);
            }
        }
    };
    if (document.readyState === 'loading' && !document.body) {
        document.addEventListener('DOMContentLoaded', initApp);
    } else {
        initApp();
    }
}
