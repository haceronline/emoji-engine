// src/core/MapContracts.js
// Canonical MAPS v2 contract values.

(function () {
    const MapContracts = Object.freeze({
        ROOT_GRID_SIZE: 8,
        SUBGRID_SIZE: 8,
        MAX_FRACTAL_DEPTH: 3,

        getRootGridSize() {
            return this.ROOT_GRID_SIZE;
        },

        getSubgridSize() {
            return this.SUBGRID_SIZE;
        },

        getMaxFractalDepth() {
            return this.MAX_FRACTAL_DEPTH;
        },

        canEnterDepth(nextDepth) {
            return Number(nextDepth) <= this.MAX_FRACTAL_DEPTH;
        },

        warnDepthExceeded(nextDepth) {
            const msg = `Max fractal depth is ${this.MAX_FRACTAL_DEPTH}. Requested depth: ${nextDepth}.`;
            if (typeof console !== 'undefined' && console.warn) {
                console.warn(msg);
            }
            return msg;
        }
    });

    if (typeof window !== 'undefined') {
        window.MapContracts = MapContracts;
    }
})();
