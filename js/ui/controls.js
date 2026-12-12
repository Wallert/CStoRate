export const controls = {
    bindSettingsDisclosures() {
        if (typeof window.matchMedia !== 'function') return;
        const phone = window.matchMedia('(max-width: 768px)');
        const groups = Array.from(document.querySelectorAll('.settings-group'));
        const mobileOpen = new Map(groups.map(group => [group, false]));
        const adapt = () => {
            groups.forEach(group => {
                const summary = group.querySelector('.settings-summary');
                if (phone.matches) {
                    // Never hide a form control that has focus during a resize.
                    if (group.querySelector('.settings-content').contains(document.activeElement)) {
                        mobileOpen.set(group, true);
                    }
                    group.open = mobileOpen.get(group);
                    summary.tabIndex = 0;
                    summary.removeAttribute('aria-disabled');
                } else {
                    group.open = true;
                    summary.tabIndex = -1;
                    summary.setAttribute('aria-disabled', 'true');
                }
            });
        };
        groups.forEach(group => {
            group.querySelector('.settings-summary').addEventListener('click', event => {
                if (!phone.matches) event.preventDefault();
            });
            group.addEventListener('toggle', () => {
                if (phone.matches) mobileOpen.set(group, group.open);
                else if (!group.open) group.open = true;
            });
        });
        adapt();
        if (phone.addEventListener) phone.addEventListener('change', adapt);
        else phone.addListener(adapt);
    },

    bindToolbarLayout() {
        if (typeof ResizeObserver !== 'function') return;
        const controls = this.dom.boardSearch?.closest('.board-toolbar-controls');
        const size = controls?.querySelector('.toolbar-size');
        if (!size) return;
        this.toolbarResizeObserver = new ResizeObserver(([entry]) => {
            // Keep keyboard/reading order aligned with the responsive grid.
            // This threshold matches the toolbar's CSS container breakpoint.
            const centered = entry.contentRect.width > 680;
            const search = controls.querySelector('.board-search');
            if (centered ? search.nextElementSibling === size : size.nextElementSibling === search) return;
            const focused = document.activeElement;
            if (centered) controls.appendChild(size);
            else controls.insertBefore(size, search);
            if (size.contains(focused)) focused.focus({ preventScroll: true });
        });
        this.toolbarResizeObserver.observe(this.dom.boardToolbar);
    },

    refreshIcons() {
        try {
            const l = (typeof window !== 'undefined' && window.lucide) ? window.lucide : (typeof lucide !== 'undefined' ? lucide : null);
            if (l && typeof l.createIcons === 'function') {
                l.createIcons();
            }
        } catch (e) {
            // Ignore icon rendering error in non-browser env
        }
    },

    cacheDomElements() {
        this.dom = {
            tabs: document.querySelectorAll('.nav-btn'),
            tabContents: document.querySelectorAll('.tab-content'),
            listTitleInput: document.getElementById('list-title'),
            layoutToggles: document.querySelectorAll('#layout-toggle-group .btn-toggle'),
            sizeToggles: document.querySelectorAll('#size-toggle-group .btn-toggle'),
            boardToolbar: document.querySelector('.board-toolbar'),
            tierListBoard: document.getElementById('tier-list-board'),
            boardTitleDisplay: document.getElementById('board-title-display'),
            steamSearch: document.getElementById('steam-search'),
            searchSpinner: document.getElementById('search-spinner'),
            searchDropdown: document.getElementById('search-dropdown'),
            searchStatus: document.getElementById('steam-search-status'),
            retrySearch: document.getElementById('btn-retry-search'),
            boardSearch: document.getElementById('board-search'),
            boardSearchStatus: document.getElementById('board-search-status'),
            boardSearchFeedback: document.getElementById('board-search-feedback'),
            boardSearchResults: document.getElementById('board-search-results'),
            clearBoardSearch: document.getElementById('btn-clear-board-search'),
            steamIdInput: document.getElementById('steam-id-input'),
            btnAddById: document.getElementById('btn-add-by-id'),
            btnSave: document.getElementById('btn-save'),
            btnShareCurrent: document.getElementById('btn-share-current'),
            btnExportPng: document.getElementById('btn-export-png'),
            btnExportJson: document.getElementById('btn-export-json'),
            btnImportTrigger: document.getElementById('btn-import-trigger'),
            fileImport: document.getElementById('file-import'),
            btnReset: document.getElementById('btn-reset'),
            btnResetAll: document.getElementById('btn-reset-all'),
            tierRowsContainer: document.getElementById('tier-rows-container'),
            btnAddTier: document.getElementById('btn-add-tier'),
            unassignedPool: document.getElementById('unassigned-pool'),
            trashDropzone: document.getElementById('trash-dropzone'),
            poolCount: document.getElementById('pool-count'),
            poolEmptyState: document.getElementById('pool-empty-state'),
            templatesGrid: document.getElementById('templates-grid'),
            libraryGrid: document.getElementById('library-grid'),
            libraryCount: document.getElementById('library-count'),

            // Modals
            mobileMoveModal: document.getElementById('mobile-move-modal'),
            mobileGameName: document.getElementById('mobile-game-name'),
            mobileTierSelectGrid: document.getElementById('mobile-tier-select-grid'),
            btnMobileReturnPool: document.getElementById('btn-mobile-return-pool'),
            btnMobileDelete: document.getElementById('btn-mobile-delete'),
            btnCloseMobileModal: document.getElementById('btn-close-mobile-modal'),

            tierEditModal: document.getElementById('tier-edit-modal'),
            editTierLabel: document.getElementById('edit-tier-label'),
            colorPresets: document.querySelectorAll('.color-preset'),
            customColorPicker: document.getElementById('edit-tier-color-custom'),
            btnSaveTierSettings: document.getElementById('btn-save-tier-settings'),
            btnCloseTierEditModal: document.getElementById('btn-close-tier-edit-modal'),
            btnCancelTierEdit: document.getElementById('btn-cancel-tier-edit'),

            confirmModal: document.getElementById('confirm-modal'),
            confirmTitle: document.getElementById('confirm-modal-title'),
            confirmMessage: document.getElementById('confirm-modal-message'),
            confirmModalTitle: document.getElementById('confirm-modal-title'),
            confirmModalMessage: document.getElementById('confirm-modal-message'),
            btnCloseConfirmModal: document.getElementById('btn-close-confirm-modal'),
            btnConfirmCancel: document.getElementById('btn-confirm-cancel'),
            btnConfirmOk: document.getElementById('btn-confirm-ok'),

            toastContainer: document.getElementById('toast-container')
        };
    },

    bindEvents() {
        // Tab switching
        if (this.dom.tabs) {
            this.dom.tabs.forEach(tab => {
                tab.addEventListener('click', () => {
                    const targetTab = tab.dataset.tab;
                    this.switchTab(targetTab);
                });
                tab.addEventListener('keydown', (event) => {
                    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
                    event.preventDefault();
                    const tabs = Array.from(this.dom.tabs);
                    const currentIndex = tabs.indexOf(tab);
                    let nextIndex = currentIndex;
                    if (event.key === 'Home') nextIndex = 0;
                    else if (event.key === 'End') nextIndex = tabs.length - 1;
                    else if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
                    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
                    const nextTab = tabs[nextIndex];
                    this.switchTab(nextTab.dataset.tab);
                    nextTab.focus();
                });
            });
        }

        // List Title sync
        if (this.dom.listTitleInput) {
            this.dom.listTitleInput.addEventListener('input', (e) => {
                if (this.state.listTitle !== e.target.value) this.recordEdit('title');
                this.state.listTitle = e.target.value;
                this.markDirty();
                if (this.dom.boardTitleDisplay) {
                    this.dom.boardTitleDisplay.textContent = e.target.value.toUpperCase();
                }
            });
        }

        // Card style toggle buttons click listener
        if (this.dom.layoutToggles) {
            this.dom.layoutToggles.forEach(btn => {
                btn.addEventListener('click', () => {
                    this.updateCardStyle(btn.dataset.layout);
                });
            });
        }

        // Card size toggle buttons click listener
        if (this.dom.sizeToggles) {
            this.dom.sizeToggles.forEach(btn => {
                btn.addEventListener('click', () => {
                    this.updateCardSize(btn.dataset.size);
                });
            });
        }

        // Steam autocomplete search & keydown ESC listener
        if (this.dom.steamSearch) {
            this.dom.steamSearch.addEventListener('input', (e) => {
                this.handleSearchInput(e.target.value);
            });
            this.dom.steamSearch.addEventListener('keydown', event => this.handleSearchKey(event));
            this.dom.steamSearch.addEventListener('focus', () => {
                if (this.dom.steamSearch.value.trim().length >= 2) this.handleSearchInput(this.dom.steamSearch.value);
            });
        }
        this.dom.retrySearch?.addEventListener('click', () => this.handleSearchInput(this.dom.steamSearch.value, true));
        this.dom.boardSearch?.addEventListener('input', () => this.refreshBoardSearch());
        this.dom.clearBoardSearch?.addEventListener('click', () => {
            this.dom.boardSearch.value = '';
            this.refreshBoardSearch();
            this.dom.boardSearch.focus();
        });
        this.dom.boardSearch?.addEventListener('keydown', event => {
            if (event.key === 'Escape') this.dom.clearBoardSearch.click();
        });

        // Global Keydown for Escape key (close modals and search dropdown)
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Tab' && this.activeModal) {
                this.trapModalFocus(e);
            }
            if (e.key === 'Escape') {
                this.dismissSearch();
                if (this.activeModal === this.dom.mobileMoveModal) this.closeMobileModal();
                else if (this.activeModal === this.dom.tierEditModal) this.closeTierEditModal();
                else if (this.activeModal === this.dom.confirmModal) this.closeConfirmModal();
                else if (this.activeModal) this.closeModal(this.activeModal);
            }
        });

        // Close search dropdown on click outside
        document.addEventListener('click', (e) => {
            if (this.dom.steamSearch && this.dom.searchDropdown) {
                if (!e.target.closest('.search-container')) {
                    this.dismissSearch();
                }
            }
        });

        this.bindMouseDrag();

        // Add game by ID or URL
        if (this.dom.btnAddById) {
            this.dom.btnAddById.addEventListener('click', () => {
                this.handleAddByLinkOrId().catch(err => {
                    this.showToast("Failed to fetch game details", "error");
                });
            });
        }
        if (this.dom.steamIdInput) {
            this.dom.steamIdInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.handleAddByLinkOrId().catch(err => {
                        this.showToast("Failed to fetch game details", "error");
                    });
                }
            });
        }

        // Action Buttons
        if (this.dom.btnSave) this.dom.btnSave.addEventListener('click', () => this.saveActiveList());
        if (this.dom.btnShareCurrent) this.dom.btnShareCurrent.addEventListener('click', () => this.shareCurrentList());
        if (this.dom.btnExportPng) this.dom.btnExportPng.addEventListener('click', () => this.exportToPng());
        if (this.dom.btnExportJson) this.dom.btnExportJson.addEventListener('click', () => this.backupJson());
        if (this.dom.btnImportTrigger) this.dom.btnImportTrigger.addEventListener('click', () => this.dom.fileImport.click());
        if (this.dom.fileImport) this.dom.fileImport.addEventListener('change', (e) => this.importJson(e));
        if (this.dom.btnReset) this.dom.btnReset.addEventListener('click', () => this.resetBoard());
        if (this.dom.btnResetAll) this.dom.btnResetAll.addEventListener('click', () => this.fullResetBoard());

        // Add Row
        if (this.dom.btnAddTier) this.dom.btnAddTier.addEventListener('click', () => this.addNewTier());

        // Save Tier Row settings
        if (this.dom.btnSaveTierSettings) this.dom.btnSaveTierSettings.addEventListener('click', () => this.saveTierRowSettings());

        // Preset color pickers inside modal
        if (this.dom.colorPresets) {
            this.dom.colorPresets.forEach(preset => {
                preset.addEventListener('click', () => {
                    this.dom.colorPresets.forEach(p => p.classList.remove('active'));
                    preset.classList.add('active');
                    if (this.dom.customColorPicker) this.dom.customColorPicker.value = preset.dataset.color;
                });
            });
        }

        // Custom color picker inside modal overrides presets
        if (this.dom.customColorPicker) {
            this.dom.customColorPicker.addEventListener('input', (e) => {
                if (this.dom.colorPresets) {
                    this.dom.colorPresets.forEach(p => p.classList.remove('active'));
                }
            });
        }

        // Modal close buttons
        if (this.dom.btnCloseMobileModal) {
            this.dom.btnCloseMobileModal.addEventListener('click', () => this.closeMobileModal());
        }
        if (this.dom.btnCloseTierEditModal) {
            this.dom.btnCloseTierEditModal.addEventListener('click', () => this.closeTierEditModal());
        }
        if (this.dom.btnCancelTierEdit) {
            this.dom.btnCancelTierEdit.addEventListener('click', () => this.closeTierEditModal());
        }

        // Confirmation modal buttons
        if (this.dom.btnCloseConfirmModal) {
            this.dom.btnCloseConfirmModal.addEventListener('click', () => this.closeConfirmModal());
        }
        if (this.dom.btnConfirmCancel) {
            this.dom.btnConfirmCancel.addEventListener('click', () => this.closeConfirmModal());
        }
        if (this.dom.btnConfirmOk) {
            this.dom.btnConfirmOk.addEventListener('click', () => {
                const cb = this.confirmCallback;
                this.closeConfirmModal();
                if (cb) cb();
            });
        }

        // Mobile actions binding
        if (this.dom.btnMobileReturnPool) {
            this.dom.btnMobileReturnPool.addEventListener('click', () => {
                if (this.activeMobileGame) {
                    this.moveGameToDestination(this.activeMobileGame.id, this.draggedSourceId, 'pool');
                }
                this.closeMobileModal();
            });
        }

        if (this.dom.btnMobileDelete) {
            this.dom.btnMobileDelete.addEventListener('click', () => {
                if (this.activeMobileGame) {
                    this.deleteGame(this.activeMobileGame.id, this.draggedSourceId);
                }
                this.closeMobileModal();
            });
        }
    },

    switchTab(tabId) {
        if (tabId === 'library') this.renderDrafts();
        if (this.dom.tabs) {
            this.dom.tabs.forEach(btn => {
                const active = btn.dataset.tab === tabId;
                btn.classList.toggle('active', active);
                btn.setAttribute('aria-selected', String(active));
                btn.tabIndex = active ? 0 : -1;
            });
        }

        if (this.dom.tabContents) {
            this.dom.tabContents.forEach(content => {
                const active = content.id === `tab-${tabId}`;
                content.classList.toggle('active', active);
                content.hidden = !active;
            });
        }

        if (tabId === 'library') {
            this.renderLibrary();
        }
    }
};
