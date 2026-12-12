export const gestures = {
    bindMouseDrag() {
        this._customDrag = {
            active: false,
            started: false,
            gameId: null,
            sourceId: null,
            startX: 0,
            startY: 0,
            mirror: null,
            card: null,
            lastClientY: 0
        };

        let edgeScrollSpeed = 0;
        let edgeScrollFrameId = null;

        const runEdgeScrollLoop = () => {
            if (edgeScrollSpeed !== 0) {
                window.scrollBy(0, edgeScrollSpeed);
                edgeScrollFrameId = requestAnimationFrame(runEdgeScrollLoop);
            } else {
                edgeScrollFrameId = null;
            }
        };

        const stopEdgeScroll = () => {
            edgeScrollSpeed = 0;
            if (edgeScrollFrameId) {
                cancelAnimationFrame(edgeScrollFrameId);
                edgeScrollFrameId = null;
            }
        };

        this.cancelMouseDrag = () => {
            stopEdgeScroll();
            const drag = this._customDrag;
            drag?.mirror?.remove();
            if (drag?.card) {
                drag.card.style.opacity = '1';
                delete drag.card.dataset.isDragging;
                if (drag.started) {
                    drag.card.dataset.justDragged = 'true';
                    setTimeout(() => { delete drag.card.dataset.justDragged; }, 150);
                }
            }
            document.body.style.userSelect = '';
            document.querySelectorAll('.drag-over').forEach(zone => zone.classList.remove('drag-over'));
            this._customDrag = { active: false, started: false };
            this.draggedGameId = null;
        };
        window.addEventListener('blur', () => { this.cancelMouseDrag(); this.cancelTouchDrag?.(); });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape') { this.cancelMouseDrag(); this.cancelTouchDrag?.(); }
        });

        const updateEdgeScroll = (clientY) => {
            const topZone = 140;
            const bottomZone = window.innerHeight - 140;
            if (clientY < topZone) {
                const ratio = Math.min(1, Math.max(0, (topZone - clientY) / topZone));
                edgeScrollSpeed = -Math.round(2 + ratio * 20);
                if (!edgeScrollFrameId) edgeScrollFrameId = requestAnimationFrame(runEdgeScrollLoop);
            } else if (clientY > bottomZone) {
                const ratio = Math.min(1, Math.max(0, (clientY - bottomZone) / 140));
                edgeScrollSpeed = Math.round(2 + ratio * 20);
                if (!edgeScrollFrameId) edgeScrollFrameId = requestAnimationFrame(runEdgeScrollLoop);
            } else {
                edgeScrollSpeed = 0;
            }
        };

        // --- Global mousemove: move mirror, highlight drop zones, edge-scroll ---
        document.addEventListener('mousemove', (e) => {
            const cd = this._customDrag;
            if (!cd.active) return;

            const dx = e.clientX - cd.startX;
            const dy = e.clientY - cd.startY;

            // Activate drag after 6px movement (so clicks still work)
            if (!cd.started && Math.hypot(dx, dy) > 6) {
                cd.started = true;
                this.draggedGameId = cd.gameId;
                this.draggedSourceId = cd.sourceId;
                if (cd.card) {
                    cd.card.style.opacity = '0.4';
                    cd.card.dataset.isDragging = 'true';
                }
                // Create floating mirror clone
                const mirror = cd.card.cloneNode(true);
                mirror.classList.add('custom-drag-mirror');
                mirror.style.cssText = `position:fixed;pointer-events:none;z-index:9999;opacity:0.88;width:${cd.card.offsetWidth}px;height:${cd.card.offsetHeight}px;transition:none;box-shadow:0 12px 40px rgba(0,0,0,.55);`;
                document.body.appendChild(mirror);
                cd.mirror = mirror;
                document.body.style.userSelect = 'none';
            }

            if (!cd.started) return;

            cd.lastClientY = e.clientY;

            // Move mirror
            if (cd.mirror) {
                cd.mirror.style.left = `${e.clientX - cd.card.offsetWidth / 2}px`;
                cd.mirror.style.top = `${e.clientY - cd.card.offsetHeight / 2}px`;
            }

            // Highlight drop zones
            document.querySelectorAll('.droppable-row').forEach(z => z.classList.remove('drag-over'));
            if (document.elementFromPoint) {
                const elem = document.elementFromPoint(e.clientX, e.clientY);
                if (elem) {
                    const dz = elem.closest('.droppable-row');
                    if (dz) dz.classList.add('drag-over');
                }
            }

            // Edge auto-scroll
            updateEdgeScroll(e.clientY);
        });

        // --- Global mouseup: finalize the drop ---
        document.addEventListener('mouseup', (e) => {
            const cd = this._customDrag;
            if (!cd.active) return;

            stopEdgeScroll();

            // Remove mirror
            if (cd.mirror) { cd.mirror.remove(); cd.mirror = null; }

            // Restore card
            if (cd.card) {
                cd.card.style.opacity = '1';
                if (cd.started) cd.card.dataset.justDragged = 'true';
                const cardRef = cd.card;
                setTimeout(() => { delete cardRef.dataset.isDragging; delete cardRef.dataset.justDragged; }, 150);
            }

            document.querySelectorAll('.droppable-row').forEach(z => z.classList.remove('drag-over'));
            document.body.style.userSelect = '';

            // Skip drop if mouse barely moved from start (prevents accidental reorder on click)
            const totalDist = Math.hypot(e.clientX - cd.startX, e.clientY - cd.startY);
            if (cd.started && totalDist > 15 && document.elementFromPoint) {
                const elem = document.elementFromPoint(e.clientX, e.clientY);
                if (elem) {
                    const dropzone = elem.closest('.droppable-row');
                    if (dropzone) {
                        const destTierId = dropzone.dataset.tierId;
                        const targetCard = elem.closest('.game-card');
                        let targetGameId = null;
                        let insertAfter = false;

                        if (targetCard && targetCard !== cd.card) {
                            targetGameId = targetCard.dataset.gameId;
                            const rect = targetCard.getBoundingClientRect();
                            insertAfter = e.clientX > rect.left + rect.width / 2;
                        }

                        if (destTierId === 'trash') {
                            this.deleteGame(String(cd.gameId), cd.sourceId);
                        } else if (destTierId) {
                            // Same tier + no target card: only move if cursor is clearly away from the original card
                            if (destTierId === cd.sourceId && !targetGameId && cd.card && cd.card.getBoundingClientRect) {
                                const r = cd.card.getBoundingClientRect();
                                const overOriginal = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
                                if (!overOriginal) {
                                    this.moveGameToDestination(String(cd.gameId), cd.sourceId, destTierId, targetGameId, insertAfter);
                                }
                            } else {
                                this.moveGameToDestination(String(cd.gameId), cd.sourceId, destTierId, targetGameId, insertAfter);
                            }
                        }
                    }
                }
            }

            // Reset
            this.draggedGameId = null;
            this.draggedSourceId = null;
            this._customDrag = { active: false, started: false, gameId: null, sourceId: null, startX: 0, startY: 0, mirror: null, card: null, lastClientY: 0 };
        });

        // Keep native dragover/drop as fallback for test harness simulated drag
        document.addEventListener('dragover', (e) => { e.preventDefault(); });
        document.addEventListener('dragend', stopEdgeScroll);
        document.addEventListener('drop', stopEdgeScroll);
    },

    bindDragDropEvents(zone) {
        zone.addEventListener('dragover', (e) => {
            e.preventDefault();
            zone.classList.add('drag-over');
        });

        zone.addEventListener('dragleave', () => {
            zone.classList.remove('drag-over');
        });

        zone.addEventListener('drop', (e) => {
            e.preventDefault();
            zone.classList.remove('drag-over');

            const gameId = this.draggedGameId;
            const destTierId = zone.dataset.tierId;

            let targetCard = e.target ? e.target.closest('.game-card') : null;
            if (!targetCard && typeof document !== 'undefined') {
                if (document.elementFromPoint) {
                    const elem = document.elementFromPoint(e.clientX, e.clientY);
                    if (elem) targetCard = elem.closest('.game-card');
                }
                if (!targetCard) {
                    const cards = Array.from(zone.querySelectorAll('.game-card'));
                    for (const c of cards) {
                        if (c.getBoundingClientRect) {
                            const r = c.getBoundingClientRect();
                            if (r && e.clientX >= r.left && e.clientX <= r.left + r.width && e.clientY >= r.top && e.clientY <= r.top + r.height) {
                                targetCard = c;
                                break;
                            }
                        }
                    }
                }
            }
            let targetGameId = null;
            let insertAfter = false;

            if (targetCard) {
                targetGameId = targetCard.dataset.gameId;
                const rect = targetCard.getBoundingClientRect();
                insertAfter = e.clientX > rect.left + rect.width / 2;
            }

            if (gameId && destTierId) {
                if (destTierId === 'trash') {
                    this.deleteGame(String(gameId), this.draggedSourceId);
                } else {
                    this.moveGameToDestination(String(gameId), this.draggedSourceId, destTierId, targetGameId, insertAfter);
                }
            }
        });
    }
};
