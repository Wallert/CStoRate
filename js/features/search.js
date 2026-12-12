import { steamId, sanitizeImageUrl } from '../core/validation.js';

export const search = {
    handleSearchInput(query, retry = false) {
        query = String(query).trim().slice(0, 100);
        if (this.dom.retrySearch) this.dom.retrySearch.hidden = true;
        if (this.dom.searchStatus) this.dom.searchStatus.textContent = '';
        if (this.dom.searchDropdown) this.dom.searchDropdown.style.display = 'none';
        this.dom.steamSearch?.setAttribute('aria-expanded', 'false');
        this.dom.steamSearch?.removeAttribute('aria-activedescendant');
        clearTimeout(this.searchTimeout);

        if (this.activeSearchAbortController) {
            this.activeSearchAbortController.abort();
            this.activeSearchAbortController = null;
        }

        if (query.trim().length < 2) {
            if (this.dom.searchDropdown) this.dom.searchDropdown.style.display = 'none';
            if (this.dom.searchSpinner) this.dom.searchSpinner.style.display = 'none';
            return;
        }

        if (this.dom.searchSpinner) this.dom.searchSpinner.style.display = 'block';
        if (this.dom.searchStatus) this.dom.searchStatus.textContent = 'Searching Steam… New searches can take a few seconds.';

        this.activeSearchAbortController = new AbortController();
        const signal = this.activeSearchAbortController.signal;

        this.searchTimeout = setTimeout(async () => {
            try {
                const cacheKey = query.trim().toLowerCase();
                if (!retry && this.searchCache.has(cacheKey)) {
                    this.renderSearchDropdown(this.searchCache.get(cacheKey));
                    return;
                }

                const steamSearchUrl = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=english&cc=US`;
                const result = await this.fetchSteamJson(steamSearchUrl, signal);

                if (signal.aborted) return;

                const items = [];
                for (const item of result.items) {
                    if (!/^\d{1,10}$/.test(String(item?.id)) || typeof item.name !== 'string') continue;
                    const name = item.name.trim().slice(0, 200);
                    if (!name) continue;
                    const image = item.tiny_image || item.image;
                    items.push({ id: steamId(item.id), name, image: typeof image === 'string' && image.length <= 2048 ? sanitizeImageUrl(image) : '' });
                    if (items.length === 8) break;
                }
                if (items.length) {
                    this.searchCache.set(cacheKey, items);
                    if (this.searchCache.size > 100) this.searchCache.delete(this.searchCache.keys().next().value);
                    this.renderSearchDropdown(items);
                } else {
                    this.searchLocalTemplates(query);
                }
            } catch (err) {
                if (signal.aborted || err.name === 'AbortError') return;
                this.renderSearchMessage('Steam search could not respond. Retry or add a game by App ID.', true);
                if (this.dom.retrySearch) this.dom.retrySearch.hidden = false;
            } finally {
                if (!signal.aborted && this.dom.searchSpinner) {
                    this.dom.searchSpinner.style.display = 'none';
                    if (this.dom.searchStatus) this.dom.searchStatus.textContent = this.dom.retrySearch?.hidden === false ? 'Steam search is unavailable.' : '';
                }
            }
        }, 400);
    },

    searchLocalTemplates(query) {
        this.renderSearchMessage('No games found. Try App ID directly.');
    },

    renderSearchMessage(message, isError = false) {
        if (this.dom.searchDropdown) {
            const emptyItem = document.createElement('div');
            emptyItem.className = `autocomplete-item${isError ? ' autocomplete-error' : ''}`;
            const emptySpan = document.createElement('span');
            emptySpan.className = 'game-title';
            emptySpan.textContent = message;
            emptyItem.appendChild(emptySpan);
            this.dom.searchDropdown.replaceChildren(emptyItem);
            this.dom.searchDropdown.style.display = 'block';
            this.dom.steamSearch?.setAttribute('aria-expanded', 'true');
        }
    },

    renderSearchDropdown(items) {
        if (!this.dom.searchDropdown) return;
        this.dom.searchDropdown.replaceChildren();

        // Show up to 8 results
        this.searchSelection = -1;
        items.filter(item => /^\d{1,10}$/.test(String(item.id))).slice(0, 8).forEach((item, index) => {
            const el = document.createElement('button');
            el.type = 'button';
            el.className = 'autocomplete-item';
            el.setAttribute('role', 'option');
            el.id = `search-option-${index}`;
            el.tabIndex = -1;
            el.setAttribute('aria-selected', 'false');

            const imageUrl = sanitizeImageUrl(item.image || `https://cdn.akamai.steamstatic.com/steam/apps/${item.id}/header.jpg`);

            const img = document.createElement('img');
            img.src = imageUrl;
            img.loading = 'lazy';
            img.decoding = 'async';
            img.crossOrigin = 'anonymous';
            img.onerror = function() {
                this.src = `https://shared.fastly.steamstatic.com/store_images_shared/v2/apps/${item.id}/header.jpg`;
                this.onerror = () => { this.style.display = 'none'; };
            };

            const titleSpan = document.createElement('span');
            titleSpan.className = 'game-title';
            titleSpan.textContent = item.name;
            const existing = this.findBoardGame(item.id);
            if (existing) {
                const location = document.createElement('small');
                location.className = 'search-game-location';
                location.textContent = `Already in ${existing.location}`;
                titleSpan.appendChild(location);
            }

            el.append(img, titleSpan);

            el.addEventListener('click', () => {
                this.addGameToPool(String(item.id), item.name, imageUrl);
                if (this.dom.steamSearch) this.dom.steamSearch.value = '';
                this.dom.searchDropdown.style.display = 'none';
                this.dismissSearch();
            });

            this.dom.searchDropdown.appendChild(el);
        });

        this.dom.searchDropdown.style.display = 'block';
        this.dom.steamSearch?.setAttribute('aria-expanded', 'true');
    },

    dismissSearch() {
        clearTimeout(this.searchTimeout);
        this.activeSearchAbortController?.abort();
        this.dom.searchDropdown.style.display = 'none';
        this.dom.searchSpinner.style.display = 'none';
        this.dom.steamSearch.setAttribute('aria-expanded', 'false');
        this.dom.steamSearch.removeAttribute('aria-activedescendant');
        if (this.dom.searchStatus) this.dom.searchStatus.textContent = '';
        if (this.dom.retrySearch) this.dom.retrySearch.hidden = true;
    },

    handleSearchKey(event) {
        if (event.key === 'Escape' || event.key === 'Tab') { this.dismissSearch(); return; }
        const options = Array.from(this.dom.searchDropdown.querySelectorAll('[role="option"]'));
        if (event.key === 'Enter' && (!options.length || this.dom.searchDropdown.style.display === 'none')) {
            event.preventDefault();
            if (this.dom.searchSpinner.style.display === 'block') return;
            this.handleSearchInput(this.dom.steamSearch.value, true);
            return;
        }
        if (!options.length || this.dom.searchDropdown.style.display === 'none') return;
        if (event.key === 'Enter') {
            event.preventDefault();
            options[Math.max(0, this.searchSelection ?? -1)]?.click();
            return;
        }
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const current = this.searchSelection ?? -1;
        if (event.key === 'Home') this.searchSelection = 0;
        else if (event.key === 'End' || (event.key === 'ArrowUp' && current < 0)) this.searchSelection = options.length - 1;
        else this.searchSelection = (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
        options.forEach((option, index) => option.setAttribute('aria-selected', String(index === this.searchSelection)));
        this.dom.steamSearch.setAttribute('aria-activedescendant', options[this.searchSelection].id);
        options[this.searchSelection].scrollIntoView?.({ block: 'nearest' });
    },

    refreshBoardSearch() {
        if (!this.dom.boardSearch) return;
        const query = this.dom.boardSearch.value.trim().normalize('NFKC').toLocaleLowerCase();
        this.dom.clearBoardSearch.hidden = !query;
        if (this.dom.boardSearchFeedback) this.dom.boardSearchFeedback.hidden = !query;
        this.dom.boardSearchResults.replaceChildren();
        this.dom.boardSearchResults.hidden = !query;
        if (!query) {
            this.dom.boardSearchStatus.textContent = 'Search across every tier and the unassigned pool.';
            return;
        }
        const matches = this.boardGames().filter(({ game }) =>
            String(game.name).normalize('NFKC').toLocaleLowerCase().includes(query) || steamId(game.id) === steamId(query));
        this.dom.boardSearchStatus.textContent = matches.length
            ? `${matches.length} game${matches.length === 1 ? '' : 's'} found${matches.length > 20 ? ' · showing the first 20' : ''}. Select a result to jump to its card.`
            : 'This game is not in this list.';
        matches.slice(0, 20).forEach(entry => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'board-search-result';
            const name = document.createElement('span');
            name.textContent = entry.game.name;
            const location = document.createElement('small');
            location.textContent = `${entry.location} · App ID ${entry.game.id}`;
            button.append(name, location);
            button.addEventListener('click', () => this.revealBoardGame(entry));
            this.dom.boardSearchResults.appendChild(button);
        });
    }
};
