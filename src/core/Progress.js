// src/core/Progress.js
// Fase 2 — Game Loop: lightweight persistent progress tracker.
// Records which prebuilt maps the player has completed, per mode, so the
// PLAY map selector can show a ✓. Uses AGStorage when available, falling
// back to localStorage. Pure data — no DOM, no game references.

(function () {
    'use strict';

    const KEY = 'ag_progress';

    function _read() {
        try {
            if (typeof AGStorage !== 'undefined') {
                const v = AGStorage.getLocal(KEY, [KEY]);
                if (v && typeof v === 'object') return v;
            } else if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem(KEY);
                if (raw) return JSON.parse(raw);
            }
        } catch (e) { /* ignore corrupt data */ }
        return { completedMaps: {} };
    }

    function _write(data) {
        try {
            if (typeof AGStorage !== 'undefined') {
                AGStorage.setLocal(KEY, data, { legacyKeys: [KEY] });
            } else if (typeof localStorage !== 'undefined') {
                localStorage.setItem(KEY, JSON.stringify(data));
            }
        } catch (e) { /* storage full / unavailable */ }
    }

    function _modeKey(mode) {
        return (mode === 'DRIFT') ? 'DRIFT' : 'WALKER';
    }

    // ── Catálogo de desbloqueos ─────────────────────────────────────────────
    // type: 'theme' → preset de color | 'hat' → accesorio
    // Las gemas se acumulan de por vida; el desbloqueo es automático al
    // superar el umbral — sin compra explícita.
    const UNLOCK_CATALOG = [
        { id: 'theme-neon',     label: 'Neon',    gemCost: 5,  type: 'theme', value: 'Neon' },
        { id: 'hat-wizard',     label: 'Wizard',  gemCost: 8,  type: 'hat',   value: 'wizard' },
        { id: 'theme-cool',     label: 'Cool',    gemCost: 12, type: 'theme', value: 'Cool' },
        { id: 'hat-magician',   label: 'Magician',gemCost: 15, type: 'hat',   value: 'magician' },
        { id: 'theme-warm',     label: 'Warm',    gemCost: 20, type: 'theme', value: 'Warm' },
        { id: 'theme-dracula',  label: 'Dracula', gemCost: 25, type: 'theme', value: 'Dracula' }
    ];

    const AGProgress = {
        // ── Map completion ────────────────────────────────────────────────
        markComplete(mode, mapId) {
            if (!mapId) return;
            const data = _read();
            if (!data.completedMaps) data.completedMaps = {};
            const m = _modeKey(mode);
            if (!data.completedMaps[m]) data.completedMaps[m] = {};
            data.completedMaps[m][mapId] = { at: Date.now() };
            _write(data);
        },

        isComplete(mode, mapId) {
            if (!mapId) return false;
            const data = _read();
            const m = _modeKey(mode);
            return !!(data.completedMaps && data.completedMaps[m] && data.completedMaps[m][mapId]);
        },

        completedFor(mode) {
            const data = _read();
            const m = _modeKey(mode);
            if (!data.completedMaps || !data.completedMaps[m]) return [];
            return Object.keys(data.completedMaps[m]);
        },

        reset(mode) {
            const data = _read();
            if (!data.completedMaps) return;
            if (mode) delete data.completedMaps[_modeKey(mode)];
            else data.completedMaps = {};
            _write(data);
        },

        // ── Gem banking ───────────────────────────────────────────────────
        // Gems se acumulan de por vida entre sesiones.
        addGems(n) {
            if (!n || n <= 0) return;
            const data = _read();
            data.totalGems = (data.totalGems || 0) + n;
            _write(data);
            window.dispatchEvent(new CustomEvent('ag-gems-changed', { detail: { total: data.totalGems } }));
        },

        totalGems() {
            return _read().totalGems || 0;
        },

        // ── Unlock system ─────────────────────────────────────────────────
        // Un item se desbloquea automáticamente cuando totalGems >= gemCost.
        CATALOG: UNLOCK_CATALOG,

        isUnlocked(itemId) {
            const item = UNLOCK_CATALOG.find(u => u.id === itemId);
            if (!item) return true; // ítems no en el catálogo están siempre disponibles
            return this.totalGems() >= item.gemCost;
        },

        isThemeUnlocked(themeName) {
            const item = UNLOCK_CATALOG.find(u => u.type === 'theme' && u.value === themeName);
            if (!item) return true; // 'Mono' y 'Cool' son libres (si no están en catálogo)
            return this.totalGems() >= item.gemCost;
        },

        isHatUnlocked(hatName) {
            const item = UNLOCK_CATALOG.find(u => u.type === 'hat' && u.value === hatName);
            if (!item) return true;
            return this.totalGems() >= item.gemCost;
        },

        // Coste de un item; 0 si está libre o no existe en catálogo.
        costOf(type, value) {
            const item = UNLOCK_CATALOG.find(u => u.type === type && u.value === value);
            return item ? item.gemCost : 0;
        }
    };

    // Auto-wire: escuchar coleccionables y acumular gemas.
    if (typeof window !== 'undefined') {
        window.addEventListener('antigravity-collectible', () => {
            if (typeof AGProgress !== 'undefined') AGProgress.addGems(1);
        });
    }

    if (typeof window !== 'undefined') {
        window.AGProgress = AGProgress;
    }
})();
