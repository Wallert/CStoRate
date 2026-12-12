// Budget both stacks together. Snapshots omit the library and all DOM nodes.
const MAX_ACTIONS = 50;
const MAX_CHARS = 8 * 1024 * 1024;

export const historyControls = {
    bindHistory() {
        this.undoButton = document.getElementById('btn-undo');
        this.redoButton = document.getElementById('btn-redo');
        this.clearHistory();
        this.undoButton.addEventListener('click', () => this.stepHistory(false));
        this.redoButton.addEventListener('click', () => this.stepHistory(true));
        this.dom.listTitleInput.addEventListener('blur', () => { this.editingTitle = false; });
        document.addEventListener('keydown', event => {
            if (event.defaultPrevented || event.altKey || event.isComposing ||
                !(event.ctrlKey || event.metaKey) || this.activeModal ||
                document.getElementById('tab-builder').hidden ||
                event.target.isContentEditable || event.target.closest?.('input, textarea, select, [contenteditable]')) return;
            const key = event.key.toLowerCase();
            const z = key === 'z' || event.code === 'KeyZ';
            const y = key === 'y' || event.code === 'KeyY';
            if (!z && !y) return;
            event.preventDefault();
            this.stepHistory(y || event.shiftKey);
        });
    },

    clearHistory() {
        this.past = [];
        this.future = [];
        this.editingTitle = false;
        this.refreshHistory();
    },

    refreshHistory() {
        this.undoButton.disabled = !this.past.length;
        this.redoButton.disabled = !this.future.length;
    },

    historyEntry(reset) {
        const { listTitle, tiers, pool } = this.state;
        // Reset All is the only history action that also detaches the active
        // library record. Ordinary edits never roll back a successful save.
        const data = reset ? this.boardSnapshot() : { listTitle, tiers, pool };
        return { reset, json: JSON.stringify(data) };
    },

    pushHistory(stack, entry) {
        stack.push(entry);
        let chars = [...this.past, ...this.future].reduce((n, item) => n + item.json.length, 0);
        const other = stack === this.past ? this.future : this.past;
        while (this.past.length + this.future.length > MAX_ACTIONS || chars > MAX_CHARS) {
            const oldest = stack.length > 1 || !other.length ? stack : other;
            chars -= oldest.shift().json.length;
        }
        this.refreshHistory();
    },

    recordEdit(kind) {
        if (kind === 'title' && this.editingTitle) return;
        this.editingTitle = kind === 'title';
        this.future.length = 0;
        this.pushHistory(this.past, this.historyEntry(kind === 'reset'));
    },

    stepHistory(redo) {
        const source = redo ? this.future : this.past;
        if (this.activeModal || !source.length) return;
        this.editingTitle = false;
        const entry = source.pop();
        this.pushHistory(redo ? this.past : this.future, this.historyEntry(entry.reset));
        const { revision, ...board } = JSON.parse(entry.json);
        this.cancelPendingWork();
        if (entry.reset) this.baseRevision = revision;
        Object.assign(this.state, board);
        this.renderActiveBoard();
    }
};
