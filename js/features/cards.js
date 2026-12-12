export const cards = {
    createGameCardDom(game, sourceId) {
        const card = document.createElement('div');
        card.className = 'game-card';
        card.dataset.gameId = String(game.id);
        card.dataset.sourceId = sourceId;
        card.draggable = false;
        card.tabIndex = 0;
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `Game card: ${game.name}`);

        card.addEventListener('keydown', (e) => {
            if (e.target.closest('a')) return;
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.activeMobileGame = game;
                this.draggedSourceId = card.dataset.sourceId || sourceId;
                this.openMobileModal(game);
            }
        });

        const img = document.createElement('img');
        img.className = 'game-card-img';
        img.alt = game.name;
        img.loading = 'lazy';
        img.decoding = 'async';
        img.draggable = false;
        img.crossOrigin = 'anonymous';

        try {
            Object.defineProperty(img, 'src', {
                get() { return this.getAttribute('src') || ''; },
                set(v) { this.setAttribute('src', v); },
                configurable: true
            });
        } catch (e) {
            // Graceful fallback if DOM environment restricts property redefinition
        }

        const attachTextFallback = () => {
            img.style.display = 'none';
            card.classList.add('no-image');
            if (!card.querySelector('.game-card-text')) {
                const text = document.createElement('div');
                text.className = 'game-card-text';
                text.textContent = game.name;
                card.appendChild(text);
            }
        };

        if (this.state.cardStyle === 'vertical') {
            const verticalUrl = `https://cdn.cloudflare.steamstatic.com/steam/apps/${game.id}/library_600x900.jpg`;
            img.src = verticalUrl;
            img.onerror = () => {
                img.src = game.image || `https://cdn.akamai.steamstatic.com/steam/apps/${game.id}/header.jpg`;
                img.onerror = () => {
                    attachTextFallback();
                };
            };
        } else {
            img.src = game.image || `https://cdn.akamai.steamstatic.com/steam/apps/${game.id}/header.jpg`;
            img.onerror = () => {
                attachTextFallback();
            };
        }
        card.appendChild(img);

        const overlay = document.createElement('div');
        overlay.className = 'game-card-overlay';
        overlay.textContent = game.name;
        card.appendChild(overlay);

        const steamLink = document.createElement('a');
        steamLink.className = 'steam-link-btn';
        steamLink.href = `https://store.steampowered.com/app/${game.id}/`;
        steamLink.target = '_blank';
        steamLink.rel = 'noopener noreferrer';
        const linkIcon = document.createElement('i');
        linkIcon.setAttribute('data-lucide', 'external-link');
        steamLink.appendChild(linkIcon);
        steamLink.title = "View on Steam";
        steamLink.addEventListener('click', (e) => e.stopPropagation());
        steamLink.addEventListener('dragstart', (e) => { e.preventDefault(); e.stopPropagation(); });
        card.appendChild(steamLink);

        // Custom Mouse Drag (allows wheel scrolling during drag)
        card.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return; // left click only
            if (touchId !== null || Date.now() < suppressTouchClickUntil) return;
            if (e.target.closest('.steam-link-btn')) return; // don't drag on steam link
            if (e.target.closest('a')) return;

            this._customDrag = {
                active: true,
                started: false,
                gameId: String(game.id),
                sourceId: card.dataset.sourceId || sourceId,
                startX: e.clientX,
                startY: e.clientY,
                mirror: null,
                card: card,
                lastClientY: e.clientY
            };
        });

        // Keep native dragstart for test harness compatibility
        card.addEventListener('dragstart', (e) => {
            this.draggedGameId = String(game.id);
            this.draggedSourceId = card.dataset.sourceId || sourceId;
            card.style.opacity = '0.5';
            card.dataset.isDragging = 'true';
            e.dataTransfer.setData('text/plain', String(game.id));
        });

        card.addEventListener('dragend', () => {
            card.style.opacity = '1';
            card.dataset.justDragged = 'true';
            setTimeout(() => {
                delete card.dataset.isDragging;
                delete card.dataset.justDragged;
            }, 150);
        });

        // Let swipes scroll; only a stationary hold arms touch dragging.
        let touchStartX = 0;
        let touchStartY = 0;
        let touchDragged = false;
        let touchMoved = false;
        let touchScrolling = false;
        let touchId = null;
        let mirrorEl = null;
        let holdTimer = null;
        let suppressTouchClickUntil = 0;

        const positionTouchMirror = (x, y) => {
            if (!mirrorEl) {
                mirrorEl = card.cloneNode(true);
                mirrorEl.classList.add('touch-drag-mirror');
                mirrorEl.setAttribute('aria-hidden', 'true');
                mirrorEl.inert = true;
                mirrorEl.style.cssText = `position:fixed;pointer-events:none;z-index:9999;opacity:0.85;width:${card.offsetWidth}px;height:${card.offsetHeight}px;`;
                document.body.appendChild(mirrorEl);
            }
            mirrorEl.style.left = `${x - card.offsetWidth / 2}px`;
            mirrorEl.style.top = `${y - card.offsetHeight / 2}px`;
        };

        const cancelTouch = () => {
            clearTimeout(holdTimer);
            holdTimer = null;
            mirrorEl?.remove();
            mirrorEl = null;
            card.style.opacity = '1';
            document.querySelectorAll('.drag-over').forEach(zone => zone.classList.remove('drag-over'));
            if (touchDragged || touchMoved) suppressTouchClickUntil = Date.now() + 400;
            delete card.dataset.touchDragged;
            touchId = null;
            touchDragged = false;
            touchMoved = false;
            touchScrolling = false;
            if (this.cancelTouchDrag === cancelTouch) {
                this.cancelTouchDrag = null;
                this.draggedGameId = null;
                this.draggedSourceId = null;
            }
        };

        card.addEventListener('contextmenu', event => {
            if (touchId !== null && !event.target.closest('a')) event.preventDefault();
        });

        card.addEventListener('touchstart', (e) => {
            if (e.target.closest('a')) return;
            if (e.touches.length !== 1) { cancelTouch(); return; }
            this.cancelTouchDrag?.();
            this.cancelTouchDrag = cancelTouch;
            const touch = e.touches[0];
            touchId = touch.identifier ?? 0;
            touchStartX = touch.clientX;
            touchStartY = touch.clientY;
            touchDragged = false;
            touchMoved = false;
            touchScrolling = false;
            suppressTouchClickUntil = 0;
            holdTimer = setTimeout(() => {
                holdTimer = null;
                if (touchId === null || !card.isConnected) { cancelTouch(); return; }
                touchDragged = true;
                card.dataset.touchDragged = 'true';
                card.style.opacity = '0.4';
                this.draggedGameId = String(game.id);
                this.draggedSourceId = card.dataset.sourceId || sourceId;
                positionTouchMirror(touchStartX, touchStartY);
            }, 450);
        }, { passive: true });

        card.addEventListener('touchmove', (e) => {
            if (touchId === null) return;
            if (e.touches.length !== 1) { cancelTouch(); return; }
            const touch = Array.from(e.touches).find(t => (t.identifier ?? 0) === touchId);
            if (!touch) { cancelTouch(); return; }
            if (touchScrolling) return;
            const dx = touch.clientX - touchStartX;
            const dy = touch.clientY - touchStartY;

            if (!touchDragged) {
                if (Math.hypot(dx, dy) > 8) {
                    touchMoved = true;
                    touchScrolling = true;
                    clearTimeout(holdTimer);
                    holdTimer = null;
                }
                return;
            }

            if (touchDragged) {
                if (!e.cancelable) { cancelTouch(); return; }
                e.preventDefault();

                if (Math.hypot(dx, dy) > 8) touchMoved = true;
                positionTouchMirror(touch.clientX, touch.clientY);

                document.querySelectorAll('.droppable-row').forEach(zone => zone.classList.remove('drag-over'));
                const elemBelow = document.elementFromPoint(touch.clientX, touch.clientY);
                if (elemBelow) {
                    const dropzone = elemBelow.closest('.droppable-row');
                    if (dropzone) dropzone.classList.add('drag-over');
                }
            }
        }, { passive: false });

        const handleTouchEnd = (e) => {
            const ended = Array.from(e.changedTouches || []).find(t => (t.identifier ?? 0) === touchId);
            if (!ended) return;
            const shouldDrop = touchDragged && touchMoved;
            if (touchDragged && e.cancelable) e.preventDefault();
            cancelTouch();

            if (shouldDrop) {
                const touch = ended;
                if (touch) {
                    const elemBelow = document.elementFromPoint(touch.clientX, touch.clientY);
                    if (elemBelow) {
                        const dropzone = elemBelow.closest('.droppable-row');
                        if (dropzone) {
                            const destTierId = dropzone.dataset.tierId;
                            const targetCard = elemBelow.closest('.game-card');
                            if (targetCard === card) return;
                            let targetGameId = null;
                            let insertAfter = false;

                            if (targetCard) {
                                targetGameId = targetCard.dataset.gameId;
                                const rect = targetCard.getBoundingClientRect();
                                insertAfter = touch.clientX > rect.left + rect.width / 2;
                            }

                            const currentSourceId = card.dataset.sourceId || sourceId;
                            if (destTierId === 'trash') {
                                this.deleteGame(String(game.id), currentSourceId);
                            } else if (destTierId) {
                                this.moveGameToDestination(String(game.id), currentSourceId, destTierId, targetGameId, insertAfter);
                            }
                        }
                    }
                }
            }
        };

        card.addEventListener('touchend', handleTouchEnd);
        card.addEventListener('touchcancel', cancelTouch);

        // Click handler triggers mobile quick selection screen ONLY if not dragging
        card.addEventListener('click', (e) => {
            if (Date.now() < suppressTouchClickUntil || card.dataset.isDragging || card.dataset.touchDragged || card.dataset.justDragged) {
                delete card.dataset.touchDragged;
                delete card.dataset.justDragged;
                return;
            }
            this.activeMobileGame = game;
            this.draggedSourceId = card.dataset.sourceId || sourceId;
            this.openMobileModal(game);
        });

        return card;
    },

    applyCardStyleClasses() {
        const board = this.dom.tierListBoard || document.getElementById('tier-list-board');
        const pool = this.dom.unassignedPool || document.getElementById('unassigned-pool');

        if (!board || !pool) return;

        if (this.state.cardStyle === 'vertical') {
            board.classList.remove('layout-horizontal');
            board.classList.add('layout-vertical');
            pool.classList.remove('layout-horizontal');
            pool.classList.add('layout-vertical');
        } else {
            board.classList.remove('layout-vertical');
            board.classList.add('layout-horizontal');
            pool.classList.remove('layout-vertical');
            pool.classList.add('layout-horizontal');
        }
    },

    updateCardStyle(style) {
        this.state.cardStyle = style;
        this.updateToggleButtonsActiveState();
        this.applyCardStyleClasses();
        this.renderBoard();
        this.renderPool();
        this.markDirty();
        this.showToast(`Switched layout to ${style === 'horizontal' ? 'Horizontal' : 'Vertical'} cards`, "success");
    },

    applyCardSizeClasses() {
        const board = this.dom.tierListBoard || document.getElementById('tier-list-board');
        const pool = this.dom.unassignedPool || document.getElementById('unassigned-pool');

        if (!board || !pool) return;

        const sizes = ['tiny', 'small', 'medium', 'large', 'xl', 'xxl'];
        sizes.forEach(s => {
            board.classList.remove(`size-${s}`);
            pool.classList.remove(`size-${s}`);
        });

        board.classList.add(`size-${this.state.cardSize}`);
        pool.classList.add(`size-${this.state.cardSize}`);
    },

    updateCardSize(size) {
        if (this.state.cardSize === size) return;
        this.state.cardSize = size;
        this.updateToggleButtonsActiveState();
        this.applyCardSizeClasses();
        this.markDirty();
        this.showToast(`Switched card size to ${size.toUpperCase()}`, "success");
    },

    updateToggleButtonsActiveState() {
        if (this.dom.layoutToggles) {
            this.dom.layoutToggles.forEach(btn => {
                btn.setAttribute('aria-pressed', String(btn.dataset.layout === this.state.cardStyle));
                if (btn.dataset.layout === this.state.cardStyle) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
        }
        if (this.dom.sizeToggles) {
            this.dom.sizeToggles.forEach(btn => {
                btn.setAttribute('aria-pressed', String(btn.dataset.size === this.state.cardSize));
                if (btn.dataset.size === this.state.cardSize) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
        }
    }
};
