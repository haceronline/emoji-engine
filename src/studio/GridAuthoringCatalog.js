// src/studio/GridAuthoringCatalog.js
// Static catalog data and pure authoring helpers extracted from GridEditor.
// Add a new tile type here: push to CATALOG, handle in getEmoji + defaultCollisionType.

const GridAuthoringCatalog = (() => {

    const CATALOG = [
        { id: 'select',        icon: '🖱️', name: 'Select' },
        { id: 'floor',         icon: '🟦', name: 'Floor' },
        { id: 'wall',          icon: '🧱', name: 'Wall' },
        { id: 'spawn',         icon: '🚩', name: 'Spawn' },
        { id: 'objective',     icon: '⎈',  name: 'Objective' },
        { id: 'collectible',   icon: '💎', name: 'Collectible' },
        { id: 'npc',           icon: '🧑', name: 'NPC' },
        { id: 'interior_door', icon: '🚪', name: 'InteriorDoor' },
        { id: 'erase',         icon: '❌', name: 'Erase' }
    ];

    function getEmoji(type, assets) {
        if (type === 'objective')     return '⎈';
        if (type === 'collectible')   return '💎';
        if (type === 'npc')           return '🧑';
        if (type === 'floor')         return '🟦';
        if (type === 'wall')          return '🧱';
        if (type === 'spawn')         return '🚩';
        if (type === 'interior_door') return '🚪';
        const asset = assets && assets[type];
        return asset ? (asset.emoji || '📦') : '❓';
    }

    function defaultCollisionType(type) {
        if (type === 'wall') return 'block';
        if (type === 'objective' || type === 'interior_door' || type === 'collectible') return 'trigger';
        return 'none';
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

    return { CATALOG, getEmoji, defaultCollisionType, applyRectStroke, applyLineStroke };
})();

if (typeof window !== 'undefined') window.GridAuthoringCatalog = GridAuthoringCatalog;
