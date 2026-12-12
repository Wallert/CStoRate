import { BOARD_LIMITS, DEFAULT_TITLE } from '../config.js';

export const portable = {
    async exportToPng() {
        if (this.isExporting) return;
        if (typeof html2canvas === 'undefined') {
            this.showToast("PNG Export library (html2canvas) is not available", "error");
            return;
        }

        this.showToast("Compiling tier list image... Please wait.", "success");

        const actions = document.querySelectorAll('.tier-row-actions');
        const boardControls = document.querySelector('.board-builder-controls');
        const controls = [...actions, ...(boardControls ? [boardControls] : [])];
        const originalDisplays = controls.map(control => control.style.display);
        this.isExporting = true;
        if (this.dom.btnExportPng) this.dom.btnExportPng.disabled = true;

        try {
            actions.forEach(a => a.style.display = 'none');
            if (boardControls) boardControls.style.display = 'none';

            const board = this.dom.tierListBoard;
            const width = Math.max(1, board.scrollWidth || board.offsetWidth || 1);
            const height = Math.max(1, board.scrollHeight || board.offsetHeight || 1);
            const scale = Math.min(2, 16000 / width, 16000 / height, Math.sqrt(32000000 / (width * height)));
            if (scale < 0.5) throw new Error('Board is too large for PNG. Use Save JSON or reduce the card size.');
            const canvas = await html2canvas(board, {
                backgroundColor: '#0a0b10',
                scale,
                useCORS: true,
                allowTaint: false,
                logging: false
            });

            const link = document.createElement('a');
            link.download = `${this.downloadFilename()}_tierlist.png`;
            let objectUrl = null;
            if (typeof canvas.toBlob === 'function' && typeof URL.createObjectURL === 'function') {
                const blob = await new Promise((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Empty PNG')), 'image/png'));
                objectUrl = URL.createObjectURL(blob);
                link.href = objectUrl;
            } else {
                link.href = canvas.toDataURL('image/png');
            }
            document.body.appendChild(link);
            link.click();
            link.remove();
            if (objectUrl) setTimeout(() => URL.revokeObjectURL(objectUrl), 30000);

            this.showToast("PNG exported successfully!", "success");
        } catch (e) {
            console.error("Export failure:", e);
            this.showToast(e.message?.includes('too large') ? e.message : 'Could not generate PNG. Try a smaller card size or Save JSON.', 'error');
        } finally {
            controls.forEach((control, index) => control.style.display = originalDisplays[index]);
            this.isExporting = false;
            if (this.dom.btnExportPng) this.dom.btnExportPng.disabled = false;
        }
    },

    downloadFilename() {
        return (this.state.listTitle.trim() || 'Gaming Tier List')
            .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_').replace(/\s+/g, '_').slice(0, 100).replace(/[. ]+$/, '') || 'Gaming_Tier_List';
    },

    backupJson() {
        const formatGames = (games) => games.map(g => ({
            id: String(g.id),
            name: g.name || '',
            image: g.image || '',
            source: g.source || 'steam'
        }));

        const exportPayload = {
            version: "1.0",
            title: this.state.listTitle.trim() || DEFAULT_TITLE,
            tiers: this.state.tiers.map(t => ({
                id: String(t.id),
                label: String(t.label),
                color: String(t.color),
                games: formatGames(t.games || [])
            })),
            pool: formatGames(this.state.pool || []),
            cardStyle: this.state.cardStyle,
            cardSize: this.state.cardSize
        };

        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportPayload, null, 2));

        const downloadAnchor = document.createElement('a');
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", `${this.downloadFilename()}_config.json`);
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();

        this.showToast("Config JSON downloaded", "success");
    },

    importJson(event) {
        const file = event?.target?.files?.[0];
        if (!file) return;
        if (this.dom.fileImport) this.dom.fileImport.value = '';
        this.activeImportReader?.abort?.();
        this.activeImportReader = null;
        if (file.size > BOARD_LIMITS.jsonBytes) {
            this.showToast('JSON files must be 5 MiB or smaller', 'error');
            return;
        }
        const reader = new FileReader();
        this.activeImportReader = reader;
        reader.onload = (event) => {
            if (this.activeImportReader !== reader) return;
            this.activeImportReader = null;
            try {
                const raw = event.target.result;
                if (typeof raw !== 'string' || raw.length > BOARD_LIMITS.jsonBytes) throw new Error('JSON text exceeds the 5 MiB budget');
                const sanitized = this.validateAndSanitizeImport(JSON.parse(raw));
                if (!this.preservePreviousBoard()) return;
                this.applyBoard(sanitized);
                this.showToast('JSON Config loaded successfully!', 'success');
            } catch (error) {
                this.showToast(`Failed to parse config: ${error.message}`, 'error');
            }
        };
        reader.onerror = () => {
            if (this.activeImportReader !== reader) return;
            this.activeImportReader = null;
            this.showToast('Failed to read JSON file from disk', 'error');
        };
        try { reader.readAsText(file); }
        catch (error) {
            this.activeImportReader = null;
            this.showToast(`Failed to read file: ${error.message}`, 'error');
        }
    }
};
