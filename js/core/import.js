import { BOARD_LIMITS } from '../config.js';
import { allocateId, sanitizeImageUrl } from './validation.js';

export const validation = {
    validateAndSanitizeImport(data) {
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
            throw new Error("Invalid root object structure");
        }

        if (typeof data.title !== 'string' || !data.title.trim()) {
            throw new Error("Missing or invalid 'title' string property");
        }

        if (!Array.isArray(data.tiers)) {
            throw new Error("Missing or invalid 'tiers' array property");
        }

        if (!Array.isArray(data.pool)) {
            throw new Error("Missing or invalid 'pool' array property");
        }

        const hexColorRegex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
        const seenGameIds = new Set();
        const seenTierIds = new Set(['pool', 'trash']);
        let imageBudget = 0;
        if (data.tiers.length > BOARD_LIMITS.tiers) throw new Error('A maximum of 50 tiers is supported');
        const totalGames = data.pool.length + data.tiers.reduce((sum, tier) => sum + (Array.isArray(tier?.games) ? tier.games.length : 0), 0);
        if (totalGames > BOARD_LIMITS.games) throw new Error('A maximum of 1000 games is supported');

        const sanitizeGame = (g, gIdx, location) => {
            if (!g || typeof g !== 'object') {
                throw new Error(`Game at index ${gIdx} in ${location} is invalid`);
            }
            if (g.id === undefined || g.id === null) {
                throw new Error(`Game at index ${gIdx} in ${location} missing required fields`);
            }
            if (typeof g.name !== 'string') {
                throw new Error(`Game at index ${gIdx} in ${location} missing required fields`);
            }
            if (typeof g.image !== 'string') {
                throw new Error(`Game at index ${gIdx} in ${location} missing required fields`);
            }

            const id = allocateId(g.id, seenGameIds, `game-${location === 'pool' ? 'pool' : 'tier'}-${gIdx}`);

            const name = g.name.trim().slice(0, 200);
            const image = sanitizeImageUrl(g.image);
            imageBudget += image.length;
            if (imageBudget > 3 * 1024 * 1024) throw new Error('Combined image data exceeds 3 MiB');

            const source = g.source ? String(g.source).slice(0, 50) : 'steam';
            return { id, name, image, source };
        };

        const validatedTiers = data.tiers.map((t, idx) => {
            if (!t || typeof t !== 'object') {
                throw new Error(`Invalid tier structure at index ${idx}`);
            }
            if (t.id === undefined || t.id === null || typeof t.label !== 'string' || typeof t.color !== 'string' || !Array.isArray(t.games)) {
                throw new Error(`Tier at index ${idx} missing required fields (id, label, color, games)`);
            }

            const id = allocateId(t.id, seenTierIds, `tier-${idx}`);
            const label = t.label.trim().slice(0, 30) || `Tier ${idx + 1}`;
            const color = hexColorRegex.test(t.color.trim()) ? t.color.trim() : '#6272a4';
            const games = t.games.map((g, gIdx) => sanitizeGame(g, gIdx, `tier "${label || idx}"`));

            return { id, label, color, games };
        });

        const validatedPool = data.pool.map((g, gIdx) => sanitizeGame(g, gIdx, 'pool'));

        const cardStyle = ['horizontal', 'vertical'].includes(data.cardStyle) ? data.cardStyle : 'horizontal';
        const cardSize = ['tiny', 'small'].includes(data.cardSize) ? 'small'
            : ['xl', 'xxl', 'large'].includes(data.cardSize) ? 'large' : 'medium';

        return {
            version: "1.0",
            title: data.title.trim().slice(0, 120),
            tiers: validatedTiers,
            pool: validatedPool,
            cardStyle,
            cardSize
        };
    }
};
