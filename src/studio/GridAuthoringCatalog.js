// src/studio/GridAuthoringCatalog.js
// Static catalog data and pure authoring helpers extracted from GridEditor.
// Add a new tile type here: push to CATALOG, handle in getEmoji + defaultCollisionType.

const GridAuthoringCatalog = (() => {

    const CATALOG = [
        { id: 'select',        icon: '👆', name: 'Select' },
        { id: 'floor',         icon: '🟦', name: 'Floor' },
        { id: 'grass',         icon: '🟩', name: 'Grass' },
        { id: 'sand',          icon: '🟨', name: 'Sand' },
        { id: 'wood',          icon: '🟫', name: 'Wood' },
        { id: 'road',          icon: '⬛', name: 'Road' },
        { id: 'water',         icon: '🌊', name: 'Water' },
        { id: 'wall',          icon: '🧱', name: 'Wall' },
        { id: 'spawn',         icon: '🚩', name: 'Start' },
        { id: 'objective',     icon: '🎯',  name: 'Goal' },
        { id: 'collectible',   icon: '💎', name: 'Gem' },
        { id: 'npc',           icon: '🧑', name: 'Person' },
        { id: 'interior_door', icon: '🚪', name: 'Door' },
        { id: 'erase',         icon: '❌', name: 'Erase' }
    ];

    // What you walk on. Anything else can stand on top of it.
    const GROUNDS = { floor: '#7b8393', grass: '#6c9b55', sand: '#cfb27a', wood: '#a87b50', road: '#484d59', water: '#3f9abb' };
    // Models you can walk through or under; the rest stop you.
    const PASSABLE = new Set(['Arch', 'Bridge', 'Flower', 'Lantern', 'Flag', 'Balloon', 'Cone', 'Pallet', 'Ladder', 'Ramp', 'Mushroom', 'Bush']);

    function getEmoji(type, assets) {
        if (type === 'objective')     return '🎯';
        if (type === 'collectible')   return '💎';
        if (type === 'npc')           return '🧑';
        if (type === 'floor')         return '🟦';
        if (type === 'wall')          return '🧱';
        if (type === 'spawn')         return '🚩';
        if (type === 'interior_door') return '🚪';
        const asset = assets && assets[type];
        const tile = CATALOG.find((t) => t.id === type);
        return asset ? (asset.emoji || '📦') : (tile ? tile.icon : '❓');
    }

    function defaultCollisionType(type) {
        if (type === 'wall' || type === 'water') return 'block';
        if (type === 'objective' || type === 'interior_door' || type === 'collectible') return 'trigger';
        if (GROUNDS[type] || type === 'spawn' || type === 'npc') return 'none';
        return PASSABLE.has(String(type).split('_')[0]) ? 'none' : 'block';      // your own models are solid too
    }

    function applyRectStroke(start, end, gridSize, clickFn) {
        const minX = Math.max(0, Math.min(start.x, end.x));
        const maxX = Math.min(gridSize - 1, Math.max(start.x, end.x));
        const minY = Math.max(0, Math.min(start.y, end.y));
        const maxY = Math.min(gridSize - 1, Math.max(start.y, end.y));
        for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
                clickFn(x, y);
            }
        }
    }

    // Bresenham line rasterisation.
    function applyLineStroke(start, end, gridSize, clickFn) {
        let x0 = start.x;
        let y0 = start.y;
        const x1 = end.x;
        const y1 = end.y;
        const dx  = Math.abs(x1 - x0);
        const sx  = x0 < x1 ? 1 : -1;
        const dy  = -Math.abs(y1 - y0);
        const sy  = y0 < y1 ? 1 : -1;
        let err = dx + dy;

        while (true) {
            clickFn(x0, y0);
            if (x0 === x1 && y0 === y1) break;
            const e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
            if (x0 < 0 || x0 > gridSize - 1 || y0 < 0 || y0 > gridSize - 1) break;
        }
    }

    return { CATALOG, GROUNDS, getEmoji, defaultCollisionType, applyRectStroke, applyLineStroke };
})();

if (typeof window !== 'undefined') window.GridAuthoringCatalog = GridAuthoringCatalog;
