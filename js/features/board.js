import { BOARD_LIMITS } from '../config.js';
import { steamId, tierTextColor, sanitizeImageUrl } from '../core/validation.js';

export const board = {
    renderBoard() {
        this.dom.tierRowsContainer.replaceChildren();

        this.state.tiers.forEach((tier, index) => {
            const row = document.createElement('div');
            row.className = 'tier-row';
            row.dataset.tierId = tier.id;

            // Tier Banner
            const banner = document.createElement('button');
            banner.type = 'button';
            banner.className = 'tier-label-banner';
            banner.style.backgroundColor = tier.color;
            banner.style.color = tierTextColor(tier.color);
            const labelSpan = document.createElement('span');
            labelSpan.textContent = tier.label;
            banner.appendChild(labelSpan);
            banner.title = "Click to edit row label or color";
            banner.setAttribute('aria-label', `Edit tier ${tier.label}`);
            banner.addEventListener('click', () => this.openTierEditModal(tier.id));

            // Content Dropzone
            const content = document.createElement('div');
            content.className = 'tier-row-content droppable-row';
            content.dataset.tierId = tier.id;

            // Populate placed games inside row
            if (tier.games.length > 0) {
                tier.games.forEach(game => {
                    content.appendChild(this.createGameCardDom(game, tier.id));
                });
            }

            // Drag-and-drop event bindings for row content
            this.bindDragDropEvents(content);

            // Row Controls (Up, Down, Settings, Delete)
            const controls = document.createElement('div');
            controls.className = 'tier-row-actions';

            const btnUp = document.createElement('button');
            btnUp.className = 'row-action-btn';
            const iconUp = document.createElement('i');
            iconUp.setAttribute('data-lucide', 'chevron-up');
            btnUp.appendChild(iconUp);
            btnUp.title = "Move Row Up";
            btnUp.setAttribute('aria-label', `Move ${tier.label} tier up`);
            btnUp.disabled = index === 0;
            btnUp.addEventListener('click', () => this.moveRowOrder(index, -1));

            const btnDown = document.createElement('button');
            btnDown.className = 'row-action-btn';
            const iconDown = document.createElement('i');
            iconDown.setAttribute('data-lucide', 'chevron-down');
            btnDown.appendChild(iconDown);
            btnDown.title = "Move Row Down";
            btnDown.setAttribute('aria-label', `Move ${tier.label} tier down`);
            btnDown.disabled = index === this.state.tiers.length - 1;
            btnDown.addEventListener('click', () => this.moveRowOrder(index, 1));

            const btnSettings = document.createElement('button');
            btnSettings.className = 'row-action-btn';
            const iconSettings = document.createElement('i');
            iconSettings.setAttribute('data-lucide', 'sliders-horizontal');
            btnSettings.appendChild(iconSettings);
            btnSettings.title = "Settings";
            btnSettings.setAttribute('aria-label', `Edit ${tier.label} tier settings`);
            btnSettings.addEventListener('click', () => this.openTierEditModal(tier.id));

            const btnDelete = document.createElement('button');
            btnDelete.className = 'row-action-btn btn-del-row';
            const iconDelete = document.createElement('i');
            iconDelete.setAttribute('data-lucide', 'x');
            btnDelete.appendChild(iconDelete);
            btnDelete.title = "Delete Row (Games will return to pool)";
            btnDelete.setAttribute('aria-label', `Delete ${tier.label} tier`);
            btnDelete.addEventListener('click', () => this.deleteTierRow(tier.id));

            controls.appendChild(btnUp);
            controls.appendChild(btnDown);
            controls.appendChild(btnSettings);
            controls.appendChild(btnDelete);

            row.appendChild(banner);
            row.appendChild(content);
            row.appendChild(controls);

            this.dom.tierRowsContainer.appendChild(row);
        });

        this.refreshIcons();
        this.refreshBoardSearch();
    },

    renderPool() {
        // Clear all elements except the empty state
        const cards = this.dom.unassignedPool.querySelectorAll('.game-card');
        cards.forEach(c => c.remove());

        if (this.state.pool.length === 0) {
            this.dom.poolEmptyState.style.display = 'flex';
            this.dom.poolCount.textContent = '0 games';
        } else {
            this.dom.poolEmptyState.style.display = 'none';
            this.dom.poolCount.textContent = `${this.state.pool.length} game${this.state.pool.length > 1 ? 's' : ''}`;

            this.state.pool.forEach(game => {
                this.dom.unassignedPool.appendChild(this.createGameCardDom(game, 'pool'));
            });
        }

        // Bind drag & drop for pool itself guarded against listener duplication
        if (this.dom.unassignedPool && !this.dom.unassignedPool.dataset.bound) {
            this.bindDragDropEvents(this.dom.unassignedPool);
            this.dom.unassignedPool.dataset.bound = 'true';
        }
        if (this.dom.trashDropzone && !this.dom.trashDropzone.dataset.bound) {
            this.bindDragDropEvents(this.dom.trashDropzone);
            this.dom.trashDropzone.dataset.bound = 'true';
        }
        this.refreshIcons();
        this.refreshBoardSearch();
    },

    updatePoolCountDisplay() {
        this.refreshBoardSearch();
        if (this.state.pool.length === 0) {
            this.dom.poolEmptyState.style.display = 'flex';
            this.dom.poolCount.textContent = '0 games';
        } else {
            this.dom.poolEmptyState.style.display = 'none';
            this.dom.poolCount.textContent = `${this.state.pool.length} game${this.state.pool.length > 1 ? 's' : ''}`;
        }
    },

    appendToDestContainer(node, destId) {
        if (destId === 'pool') {
            this.dom.unassignedPool.appendChild(node);
        } else {
            const content = document.querySelector(`.tier-row-content[data-tier-id="${destId}"]`);
            if (content) content.appendChild(node);
        }
    },

    addGameToPool(id, name, image) {
        const stringId = steamId(id);
        const existing = this.findBoardGame(stringId);
        if (existing) { this.warnDuplicate(existing); return false; }
        if (this.state.pool.length + this.state.tiers.reduce((n, t) => n + t.games.length, 0) >= BOARD_LIMITS.games) {
            this.showToast('A maximum of 1000 games is supported', 'error');
            return;
        }
        const cleanImage = sanitizeImageUrl(image);

        const cleanName = String(name || `Steam App #${stringId}`).trim().slice(0, 200);
        const newGame = { id: stringId, name: cleanName, image: cleanImage, source: "steam" };
        this.recordEdit();
        this.state.pool.push(newGame);
        this.renderPool();
        this.saveAutoSave();
        this.showToast(`Added "${name}" to unassigned pool`, "success");
        return true;
    },

    moveGameToDestination(gameId, sourceId, destId, targetGameId = null, insertAfter = false) {
        const source = sourceId === 'pool' ? this.state.pool : this.state.tiers.find(t => t.id === sourceId)?.games;
        const destination = destId === 'pool' ? this.state.pool : this.state.tiers.find(t => t.id === destId)?.games;
        if (!source || !destination) return false;
        const index = source.findIndex(g => String(g.id) === String(gameId));
        if (index < 0 || String(targetGameId) === String(gameId)) return false;
        if (targetGameId && !destination.some(g => String(g.id) === String(targetGameId))) return false;
        if (source === destination && !targetGameId && index === source.length - 1) return false;
        if (source === destination && targetGameId) {
            const targetIndex = source.findIndex(g => String(g.id) === String(targetGameId));
            if (index === targetIndex + (insertAfter ? 1 : -1)) return false;
        }
        this.recordEdit();
        const game = source.splice(index, 1)[0];
        let destinationIndex = targetGameId ? destination.findIndex(g => String(g.id) === String(targetGameId)) : destination.length;
        if (targetGameId && insertAfter) destinationIndex++;
        destination.splice(destinationIndex, 0, game);

        const node = document.querySelector(`.game-card[data-game-id="${gameId}"]`);
        const target = targetGameId ? document.querySelector(`.game-card[data-game-id="${targetGameId}"]`) : null;
        if (node) {
            node.dataset.sourceId = destId;
            if (target) insertAfter ? target.after(node) : target.before(node);
            else this.appendToDestContainer(node, destId);
        } else {
            this.renderPool();
            this.renderBoard();
        }
        this.updatePoolCountDisplay();
        this.saveAutoSave();
        return true;
    },

    deleteGame(gameId, sourceId) {
        const stringId = String(gameId);
        const games = sourceId === 'pool' ? this.state.pool : this.state.tiers.find(t => t.id === sourceId)?.games;
        if (!games?.some(game => String(game.id) === stringId)) return;
        this.recordEdit();
        if (sourceId === 'pool') {
            this.state.pool = this.state.pool.filter(g => String(g.id) !== stringId);
        } else {
            const tier = this.state.tiers.find(t => t.id === sourceId);
            if (tier) {
                tier.games = tier.games.filter(g => String(g.id) !== stringId);
            }
        }

        const node = document.querySelector(`.game-card[data-game-id="${gameId}"]`);
        if (node) node.remove();

        this.updatePoolCountDisplay();
        this.saveAutoSave();
        this.showToast("Game removed from board", "success");
    },

    boardGames() {
        return [
            ...this.state.tiers.flatMap(tier => tier.games.map(game => ({ game, sourceId: tier.id, location: `tier ${tier.label}` }))),
            ...this.state.pool.map(game => ({ game, sourceId: 'pool', location: 'unassigned pool' }))
        ];
    },

    findBoardGame(id) {
        return this.boardGames().find(entry => steamId(entry.game.id) === steamId(id));
    },

    warnDuplicate(entry) {
        this.showToast(`"${entry.game.name}" is already on the board — in ${entry.location}. A duplicate was not added.`, 'error');
        this.revealBoardGame(entry);
    },

    revealBoardGame(entry) {
        const card = Array.from(document.querySelectorAll('.game-card')).find(node =>
            node.dataset.gameId === String(entry.game.id) && node.dataset.sourceId === entry.sourceId);
        card?.scrollIntoView?.({ block: 'center', behavior: 'auto' });
        card?.focus({ preventScroll: true });
    }
};
