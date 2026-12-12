import { DEFAULT_TITLE } from '../config.js';

export function defaultBoard() {
    return {
        id: null, // set if loaded from saved list
        listTitle: DEFAULT_TITLE,
        tiers: [
            { id: "tier-s", label: "S", color: "#ff79c6", games: [] },
            { id: "tier-a", label: "A", color: "#ffb86c", games: [] },
            { id: "tier-b", label: "B", color: "#f1fa8c", games: [] },
            { id: "tier-c", label: "C", color: "#50fa7b", games: [] },
            { id: "tier-d", label: "D", color: "#8be9fd", games: [] }
        ],
        pool: [],
        cardStyle: "horizontal", // 'horizontal' (headers) or 'vertical' (library posters)
        cardSize: "medium"
    };
}
