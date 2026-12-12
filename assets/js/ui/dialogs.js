import { tierTextColor } from '../core/validation.js';

export const dialogs = {
    showConfirmModal(title, message, onConfirm, okText = "Confirm", isDanger = true) {
        const titleEl = this.dom.confirmTitle || this.dom.confirmModalTitle || document.getElementById('confirm-modal-title');
        const msgEl = this.dom.confirmMessage || this.dom.confirmModalMessage || document.getElementById('confirm-modal-message');

        if (titleEl) titleEl.textContent = title;
        if (msgEl) msgEl.textContent = message;

        const badge = document.getElementById('confirm-modal-badge');
        if (badge) {
            if (isDanger) {
                badge.className = 'confirm-badge-icon';
            } else {
                badge.className = 'confirm-badge-icon warning-badge';
            }
        }

        const okBtn = this.dom.btnConfirmOk;
        if (okBtn) {
            okBtn.textContent = okText;
            okBtn.className = isDanger ? 'btn btn-danger' : 'btn btn-warning';
        }

        this.confirmCallback = onConfirm;
        this.openModal(this.dom.confirmModal, okBtn);
        this.refreshIcons();
    },

    closeConfirmModal() {
        this.closeModal(this.dom.confirmModal);
        this.confirmCallback = null;
    },

    openModal(modal, preferredFocus = null) {
        if (!modal) return;
        this.lastFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        this.activeModal = modal;
        modal.style.display = 'flex';
        modal.setAttribute('aria-hidden', 'false');
        const background = document.querySelector('.app-container');
        if (background) background.setAttribute('inert', '');

        const focusTarget = preferredFocus || modal.querySelector('button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
    },

    closeModal(modal) {
        if (!modal || (this.activeModal !== modal && modal.style.display === 'none')) return;
        modal.style.display = 'none';
        modal.setAttribute('aria-hidden', 'true');
        if (this.activeModal === modal) this.activeModal = null;

        const background = document.querySelector('.app-container');
        if (background && !this.activeModal) background.removeAttribute('inert');
        if (!this.activeModal && this.lastFocusedElement && typeof this.lastFocusedElement.focus === 'function') {
            this.lastFocusedElement.focus();
        }
        if (!this.activeModal) this.lastFocusedElement = null;
    },

    trapModalFocus(event) {
        if (!this.activeModal) return;
        const focusable = Array.from(this.activeModal.querySelectorAll(
            'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )).filter(element => element.offsetParent !== null || element === document.activeElement);
        if (focusable.length === 0) {
            event.preventDefault();
            return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    },

    openMobileModal(game) {
        this.dom.mobileGameName.textContent = game.name;
        this.dom.mobileTierSelectGrid.replaceChildren();

        // Dynamically build tier selections matching their custom color banners
        this.state.tiers.forEach(tier => {
            const btn = document.createElement('button');
            btn.className = 'tier-select-btn';
            btn.style.backgroundColor = tier.color;
            btn.style.color = tierTextColor(tier.color);
            btn.textContent = tier.label;
            btn.addEventListener('click', () => {
                this.moveGameToDestination(game.id, this.draggedSourceId, tier.id);
                this.closeMobileModal();
            });
            this.dom.mobileTierSelectGrid.appendChild(btn);
        });

        this.openModal(this.dom.mobileMoveModal);
    },

    closeMobileModal() {
        this.closeModal(this.dom.mobileMoveModal);
        this.activeMobileGame = null;
    },

    showToast(message, type = "success") {
        if (!this.dom.toastContainer) return;
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;

        const iconName = type === 'success' ? 'check-circle' : 'alert-circle';
        const icon = document.createElement('i');
        icon.setAttribute('data-lucide', iconName);

        const textSpan = document.createElement('span');
        textSpan.textContent = String(message);

        toast.append(icon, textSpan);

        this.dom.toastContainer.appendChild(toast);
        this.refreshIcons();

        // Fade slide transitions out
        setTimeout(() => {
            toast.style.animation = 'slideInToast 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.25) reverse';
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 3000);
    },

    showFatalError(message) {
        const host = document.querySelector('.app-main') || document.body;
        if (!host || document.getElementById('fatal-app-error')) return;
        const error = document.createElement('div');
        error.id = 'fatal-app-error';
        error.className = 'fatal-app-error';
        error.setAttribute('role', 'alert');
        error.textContent = message;
        host.prepend(error);
    }
};
