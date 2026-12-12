import { newListId } from '../core/validation.js';

export const library = {
    updateLibraryBadge() {
        if (!this.dom.libraryCount) return;
        const count = this.state.savedLists.length;
        this.dom.libraryCount.textContent = count;
        this.dom.libraryCount.style.display = count > 0 ? 'inline-block' : 'none';
    },

    onLibraryChange() {
        const old = this.state.savedLists.find(list => list.id === this.state.id);
        this.loadLibraryFromStorage();
        this.updateLibraryBadge();
        this.renderLibrary();
        if (!this.state.id) return;
        const latest = this.state.savedLists.find(list => list.id === this.state.id);
        if (latest?.revision === this.baseRevision) return;
        const same = old && old.revision === this.baseRevision &&
            old.title === this.state.listTitle && old.cardStyle === this.state.cardStyle &&
            old.cardSize === this.state.cardSize &&
            JSON.stringify([old.tiers, old.pool]) === JSON.stringify([this.state.tiers, this.state.pool]);
        if (latest && same && !this.activeModal && !this._customDrag?.active && !this.draggedGameId &&
            !this.activeImportReader && !this.activeDetailsAbortController && document.activeElement !== this.dom.listTitleInput) {
            this.applyBoard(this.validateAndSanitizeImport(latest), latest.id, latest.revision);
            this.showToast('Updated from another tab.', 'success');
        } else {
            this.showToast('This list changed in another tab. Save List to review your options.', 'error');
        }
    },

    showSaveConflict(latest) {
        const modal = document.getElementById('conflict-modal');
        const load = document.getElementById('btn-conflict-load');
        const copy = document.getElementById('btn-conflict-copy');
        const close = () => this.closeModal(modal);
        document.getElementById('conflict-message').textContent = latest
            ? 'Another tab saved a newer version. Save a copy to keep both, or load the latest version. Your current board will be available under Restore previous board.'
            : 'This list was deleted in another tab. Save your changes as a new copy.';
        load.hidden = !latest;
        load.onclick = () => {
            close();
            this.loadLibraryFromStorage();
            this.loadSavedList(latest.id);
        };
        copy.onclick = () => { close(); this.saveActiveList(true); };
        document.getElementById('btn-conflict-cancel').onclick = close;
        this.openModal(modal, copy);
    },

    saveActiveList(asCopy = false) {
        const id = this.state.id;
        if (!id || asCopy) return this.commitList(newListId(), 1, asCopy);
        const base = this.baseRevision;
        return this.withLibraryLock(id, () => {
            if (this.state.id !== id || this.baseRevision !== base) return;
            this.loadLibraryFromStorage();
            const latest = this.state.savedLists.find(list => list.id === id);
            if (!latest || latest.revision !== base) return this.showSaveConflict(latest);
            this.commitList(id, base + 1);
        });
    },

    commitList(listId, revision, asCopy = false) {
        if (!this.state.listTitle.trim()) {
            this.showToast('Please give your tier list a title first', 'error');
            return;
        }
        const title = asCopy ? this.state.listTitle.slice(0, 113) + ' (Copy)' : this.state.listTitle;
        let config;
        try { config = this.validateAndSanitizeImport({ ...this.boardSnapshot(), title }); }
        catch (error) { this.showToast('Cannot save this board: ' + error.message, 'error'); return; }
        const list = { ...config, id: listId, revision, lastEdited: new Date().toLocaleString() };
        if (!this.writeLibraryList(listId, list)) return;
        if (asCopy) this.clearHistory();
        this.state.id = listId;
        this.baseRevision = revision;
        this.state.listTitle = config.title;
        this.dom.listTitleInput.value = config.title;
        this.dom.boardTitleDisplay.textContent = config.title.toUpperCase();
        this.saveAutoSave();
        this.showToast('Saved "' + list.title + '" successfully!', 'success');
    },

    loadSavedList(listId) {
        const list = this.state.savedLists.find(l => l.id === listId);
        if (!list || !this.preservePreviousBoard()) return;
        const config = this.validateAndSanitizeImport(JSON.parse(JSON.stringify(list)));
        this.applyBoard(config, list.id, list.revision);
        this.switchTab('builder');
        this.showToast(`Loaded list "${list.title}"`, 'success');
    },

    duplicateSavedList(listId) {
        const original = this.state.savedLists.find(l => l.id === listId);
        if (!original) return;
        const clone = JSON.parse(JSON.stringify(original));
        clone.id = newListId();
        clone.revision = 1;
        clone.title = `${original.title.slice(0, 113)} (Copy)`;
        clone.lastEdited = new Date().toLocaleString();
        if (this.writeLibraryList(clone.id, clone)) this.showToast(`Cloned list as "${clone.title}"`, 'success');
    },

    deleteSavedList(listId, revision = this.state.savedLists.find(item => item.id === listId)?.revision) {
        return this.withLibraryLock(listId, () => {
            this.loadLibraryFromStorage();
            const current = this.state.savedLists.find(item => item.id === listId);
            if (!current || current.revision !== revision) {
                this.renderLibrary();
                this.showToast('This list changed in another tab. Check it before deleting.', 'error');
                return;
            }
            this.removeLibraryEntry(listId);
        });
    },

    removeLibraryEntry(listId) {
        if (!this.writeLibraryList(listId, null)) return;
        if (this.state.id === listId) {
            this.state.id = null;
            this.saveAutoSave();
        }
        this.showToast('Tier list deleted permanently', 'success');
    },

    renderLibrary() {
        this.renderDrafts();
        if (!this.dom.libraryGrid) return;
        this.dom.libraryGrid.replaceChildren();

        if (this.state.savedLists.length === 0) {
            const emptyState = document.createElement('div');
            emptyState.className = 'library-empty-state';
            const icon = document.createElement('i');
            icon.setAttribute('data-lucide', 'folder-open');
            const h3 = document.createElement('h3');
            h3.textContent = 'Your library is empty';
            const p = document.createElement('p');
            p.textContent = 'Build and save your custom tier lists to see them listed here!';
            emptyState.append(icon, h3, p);
            this.dom.libraryGrid.appendChild(emptyState);
            if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
            return;
        }

        this.state.savedLists.forEach(list => {
            const card = document.createElement('div');
            card.className = 'saved-card';

            const poolCount = Array.isArray(list.pool) ? list.pool.length : 0;
            const tierCount = Array.isArray(list.tiers) ? list.tiers.length : 0;
            const gamesInTiers = Array.isArray(list.tiers) ? list.tiers.reduce((acc, t) => acc + (Array.isArray(t.games) ? t.games.length : 0), 0) : 0;
            const totalGames = poolCount + gamesInTiers;

            const header = document.createElement('div');
            header.className = 'saved-header';
            const titleH3 = document.createElement('h3');
            titleH3.className = 'saved-title';
            titleH3.textContent = list.title || 'Untitled List';
            const dateSpan = document.createElement('span');
            dateSpan.className = 'saved-date';
            dateSpan.textContent = `Last Saved: ${list.lastEdited || ''}`;
            header.append(titleH3, dateSpan);

            const stats = document.createElement('div');
            stats.className = 'saved-stats';

            const item1 = document.createElement('div');
            item1.className = 'saved-stat-item';
            const icon1 = document.createElement('i');
            icon1.setAttribute('data-lucide', 'gamepad-2');
            const span1 = document.createElement('span');
            span1.textContent = `${totalGames} Game${totalGames !== 1 ? 's' : ''}`;
            item1.append(icon1, span1);

            const item2 = document.createElement('div');
            item2.className = 'saved-stat-item';
            const icon2 = document.createElement('i');
            icon2.setAttribute('data-lucide', 'rows-4');
            const span2 = document.createElement('span');
            span2.textContent = `${tierCount} Tier${tierCount !== 1 ? 's' : ''}`;
            item2.append(icon2, span2);

            stats.append(item1, item2);

            const actions = document.createElement('div');
            actions.className = 'saved-actions';

            const btnLoad = document.createElement('button');
            btnLoad.className = 'btn btn-primary btn-load-list';
            const loadIcon = document.createElement('i');
            loadIcon.setAttribute('data-lucide', 'folder-open');
            btnLoad.append(loadIcon, document.createTextNode(' Load'));
            btnLoad.addEventListener('click', () => this.loadSavedList(list.id));

            const btnShare = document.createElement('button');
            btnShare.className = 'btn btn-outline btn-share-list';
            const shareIcon = document.createElement('i');
            shareIcon.setAttribute('data-lucide', 'share-2');
            btnShare.append(shareIcon, document.createTextNode(' Share'));
            btnShare.addEventListener('click', () => this.shareSavedList(list.id));

            const btnClone = document.createElement('button');
            btnClone.className = 'btn btn-outline btn-clone-list';
            const cloneIcon = document.createElement('i');
            cloneIcon.setAttribute('data-lucide', 'copy');
            btnClone.append(cloneIcon, document.createTextNode(' Clone'));
            btnClone.addEventListener('click', () => this.duplicateSavedList(list.id));

            const btnDelete = document.createElement('button');
            btnDelete.className = 'btn btn-danger btn-delete-list';
            const delIcon = document.createElement('i');
            delIcon.setAttribute('data-lucide', 'trash-2');
            btnDelete.append(delIcon, document.createTextNode(' Delete'));
            btnDelete.addEventListener('click', () => {
                this.showConfirmModal(
                    "Delete Tier List",
                    `Are you sure you want to permanently delete "${list.title || 'Untitled List'}"?`,
                    () => this.deleteSavedList(list.id, list.revision)
                );
            });

            actions.append(btnLoad, btnShare, btnClone, btnDelete);

            card.append(header, stats, actions);
            this.dom.libraryGrid.appendChild(card);
        });

        if (typeof lucide !== 'undefined' && lucide.createIcons) lucide.createIcons();
    }
};
