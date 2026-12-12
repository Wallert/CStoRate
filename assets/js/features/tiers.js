import { BOARD_LIMITS } from '../config.js';
import { allocateId } from '../core/validation.js';

export const tiers = {
    moveRowOrder(index, direction) {
        const destIndex = index + direction;
        if (!this.state.tiers[index] || !this.state.tiers[destIndex] || index === destIndex) return;

        this.recordEdit();
        // Swap tier positions
        const temp = this.state.tiers[index];
        this.state.tiers[index] = this.state.tiers[destIndex];
        this.state.tiers[destIndex] = temp;

        this.renderBoard();
        this.markDirty();
        this.saveAutoSave();
    },

    addNewTier() {
        if (this.state.tiers.length >= BOARD_LIMITS.tiers) {
            this.showToast('A maximum of 50 tiers is supported', 'error');
            return;
        }
        const uniqueId = allocateId(`tier-${Date.now()}`, new Set(this.state.tiers.map(t => t.id)), 'tier');
        const newTier = {
            id: uniqueId,
            label: "NEW TIER",
            color: "#6272a4",
            games: []
        };
        this.recordEdit();
        this.state.tiers.push(newTier);
        this.renderBoard();
        this.markDirty();
        this.saveAutoSave();
        this.showToast("Added new tier row", "success");
    },

    deleteTierRow(tierId) {
        const tierIndex = this.state.tiers.findIndex(t => t.id === tierId);
        if (tierIndex === -1) return;

        const tier = this.state.tiers[tierIndex];

        this.recordEdit();
        // Move all placed games back into the pool
        if (tier.games.length > 0) {
            this.state.pool.push(...tier.games);
        }

        this.state.tiers.splice(tierIndex, 1);

        this.renderBoard();
        this.renderPool();
        this.markDirty();
        this.saveAutoSave();
        this.showToast(`Deleted row and returned games to pool`, "success");
    },

    openTierEditModal(tierId) {
        const tier = this.state.tiers.find(t => t.id === tierId);
        if (!tier) return;

        this.activeEditTierId = tierId;
        this.dom.editTierLabel.value = tier.label;
        this.dom.customColorPicker.value = tier.color;

        // Highlight preset color if matching
        this.dom.colorPresets.forEach(preset => {
            if (preset.dataset.color.toLowerCase() === tier.color.toLowerCase()) {
                preset.classList.add('active');
            } else {
                preset.classList.remove('active');
            }
        });

        this.openModal(this.dom.tierEditModal, this.dom.editTierLabel);
    },

    closeTierEditModal() {
        this.closeModal(this.dom.tierEditModal);
        this.activeEditTierId = null;
    },

    saveTierRowSettings() {
        const tier = this.state.tiers.find(t => t.id === this.activeEditTierId);
        if (!tier) return;

        const label = this.dom.editTierLabel.value.trim();
        const color = this.dom.customColorPicker.value;

        if (!label) {
            this.showToast("Tier label cannot be empty", "error");
            return;
        }

        if (tier.label !== label.slice(0, 30) || tier.color !== color) this.recordEdit();
        tier.label = label.slice(0, 30);
        tier.color = color;

        this.renderBoard();
        this.closeTierEditModal();
        this.markDirty();
        this.saveAutoSave();
        this.showToast("Tier settings updated successfully", "success");
    }
};
