// src/studio/GridMigration.js
// Normalises serialised grid data from legacy formats to the canonical grid size.
// Pure utility — no DOM, no game state.

const GridMigration = (() => {

    function _createEmptyGrid(size) {
        return Array(size).fill(null).map(() => Array(size).fill(null));
    }

    function _isGridShape(grid, size) {
        return Array.isArray(grid)
            && grid.length === size
            && grid.every((row) => Array.isArray(row) && row.length === size);
    }

    function _gridHasCollision(grid, tx, ty, w, h) {
        for (let y = ty; y < ty + h; y++) {
            for (let x = tx; x < tx + w; x++) {
                if (grid[y][x] !== null) return true;
            }
        }
        return false;
    }

    /**
     * Migrate a legacy 16×16 grid to 8×8 by halving coordinates.
     * Objects that land on occupied cells after scaling are dropped.
     */
    function _migrate16To8(legacyGrid) {
        const TARGET = 8;
        const nextGrid = _createEmptyGrid(TARGET);
        const seen     = new Set();
        const objects  = [];

        for (let y = 0; y < 16; y++) {
            for (let x = 0; x < 16; x++) {
                const cell = legacyGrid[y][x];
                if (!cell) continue;
                const key = (cell && cell.id !== undefined) ? String(cell.id) : `legacy_${x}_${y}`;
                if (seen.has(key)) continue;
                seen.add(key);
                objects.push({
                    key,
                    type: cell.type,
                    id:   cell.id !== undefined ? cell.id : key,
                    x:    Number.isFinite(cell.x) ? cell.x : x,
                    y:    Number.isFinite(cell.y) ? cell.y : y,
                    w:    Math.max(1, Number.isFinite(cell.w) ? cell.w : 1),
                    h:    Math.max(1, Number.isFinite(cell.h) ? cell.h : 1),
                    rot:  Number.isFinite(cell.rot) ? cell.rot : 0
                });
            }
        }

        let placed  = 0;
        let dropped = 0;

        for (let i = 0; i < objects.length; i++) {
            const obj = objects[i];
            const nx  = Math.max(0, Math.min(TARGET - 1, Math.floor(obj.x / 2)));
            const ny  = Math.max(0, Math.min(TARGET - 1, Math.floor(obj.y / 2)));
            const nw  = Math.max(1, Math.min(TARGET - nx, Math.round(obj.w / 2)));
            const nh  = Math.max(1, Math.min(TARGET - ny, Math.round(obj.h / 2)));

            if (_gridHasCollision(nextGrid, nx, ny, nw, nh)) {
                dropped += 1;
                continue;
            }

            const migrated = { type: obj.type, id: obj.id, x: nx, y: ny, w: nw, h: nh, rot: obj.rot };
            for (let yy = ny; yy < ny + nh; yy++) {
                for (let xx = nx; xx < nx + nw; xx++) {
                    nextGrid[yy][xx] = migrated;
                }
            }
            placed += 1;
        }

        console.warn(
            `[GridMigration] Migrated 16×16 → 8×8. ` +
            `Objects before: ${objects.length}, placed: ${placed}, dropped: ${dropped}.`
        );
        return nextGrid;
    }

    /**
     * Ensure `parsed` matches `targetSize × targetSize`.
     * Handles the legacy 16×16 → 8×8 migration automatically.
     * Returns a fresh empty grid if the shape is unrecognised.
     *
     * @param {any}    parsed     — JSON.parse result from localStorage
     * @param {number} targetSize — canonical grid size (e.g. 8)
     * @returns {Array<Array>}    normalised grid
     */
    function normalize(parsed, targetSize) {
        if (_isGridShape(parsed, targetSize)) return parsed;

        if (targetSize === 8 && _isGridShape(parsed, 16)) {
            return _migrate16To8(parsed);
        }

        console.warn(`[GridMigration] Unrecognised grid shape. Expected ${targetSize}×${targetSize}. Resetting.`);
        return _createEmptyGrid(targetSize);
    }

    return { normalize };
})();

if (typeof window !== 'undefined') window.GridMigration = GridMigration;
