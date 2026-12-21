// src/core/MapService.js
// Canonical API for mode-isolated map persistence.

(function () {
    // Nuevos modos se auto-registran aquí: clave de storage = 'map_<id en minúscula>'
    const MODE_KEYS = {
        WALKER:   'map_walker',
        DRIFT:    'map_drift',
        PLATFORM: 'map_platform',
        STEALTH:  'map_stealth',
        RUNNER:   'map_runner',
        GOLF:     'map_golf',
        PUZZLE:   'map_puzzle',
        ARENA:    'map_arena'
    };
    const PLAYTEST_KEY_PREFIX = 'map_playtest_snapshot_';

    // Devuelve el modo canónico. Si es desconocido, lo pasa tal cual en mayúsculas.
    function normalizeMode(mode) {
        const m = String(mode || 'WALKER').toUpperCase();
        return MODE_KEYS[m] ? m : 'WALKER';
    }

    function legacyKeysForMode(mode) {
        const m = normalizeMode(mode);
        if (m === 'DRIFT') return ['antigravity_map_drift'];
        if (m === 'WALKER') return ['antigravity_map_walker', 'antigravity_map'];
        return [];  // nuevos modos no tienen claves legacy
    }

    // Asegura que la clave de storage existe para cualquier modo registrado
    function keyForMode(mode) {
        const m = String(mode || 'WALKER').toUpperCase();
        if (!MODE_KEYS[m]) MODE_KEYS[m] = 'map_' + m.toLowerCase();
        return MODE_KEYS[m];
    }

    const SCHEMA = 'map_snapshot';
    const STORAGE_VERSION = 1;

    function normalizeSnapshot(mode, source) {
        const m = normalizeMode(mode);
        if (typeof DataModel === 'undefined') {
            const list = Array.isArray(source) ? source : (source && Array.isArray(source.instances) ? source.instances : []);
            return { mode: m, instances: list, metadata: {} };
        }
        if (Array.isArray(source)) {
            return DataModel.createMapSnapshot({ mode: m, instances: source, metadata: { migratedFrom: 'legacy_array' } });
        }
        if (source && typeof source === 'object' && Array.isArray(source.instances)) {
            return DataModel.createMapSnapshot({
                mode: source.mode || m,
                instances: source.instances,
                metadata: source.metadata || {}
            });
        }
        return DataModel.createMapSnapshot({ mode: m, instances: [] });
    }

    function toEnvelope(mode, data) {
        const snapshot = normalizeSnapshot(mode, data);
        if (typeof DataModel === 'undefined') {
            return { schema: SCHEMA, storageVersion: STORAGE_VERSION, payload: snapshot };
        }
        return DataModel.createStorageEnvelope(SCHEMA, snapshot, STORAGE_VERSION);
    }

    function fromStored(mode, raw) {
        if (!raw) return null;
        // Legacy: raw array payload.
        if (Array.isArray(raw)) {
            return normalizeSnapshot(mode, raw);
        }
        // Canonical envelope.
        if (raw && typeof raw === 'object' && raw.schema === SCHEMA && raw.payload) {
            return normalizeSnapshot(mode, raw.payload);
        }
        // Legacy v0 object with instances.
        if (raw && typeof raw === 'object' && Array.isArray(raw.instances)) {
            return normalizeSnapshot(mode, raw);
        }
        return null;
    }

    function deepClone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    // Tracks which prebuilt preset id (if any) is currently loaded per mode.
    // Set by the PLAY map selector / preset application; read by games when
    // they emit the level-complete event so progress can be attributed.
    // ACTIVE_MAP_ID se expande dinámicamente para aceptar cualquier modo
    const ACTIVE_MAP_ID = (typeof AGStorage !== 'undefined' && AGStorage.getLocal('active_map_ids')) || {};

    const MapService = {
        keyForMode(mode) {
            return keyForMode(mode);   // usa la función local que auto-registra
        },

        setActiveMapId(mode, mapId) {
            const m = String(mode || 'WALKER').toUpperCase();
            ACTIVE_MAP_ID[m] = mapId || null;
            if (typeof AGStorage !== 'undefined') AGStorage.setLocal('active_map_ids', ACTIVE_MAP_ID);
        },

        activeMapId(mode) {
            const m = String(mode || 'WALKER').toUpperCase();
            return ACTIVE_MAP_ID[m] || null;
        },

        load(mode) {
            const key = this.keyForMode(mode);
            if (typeof AGStorage !== 'undefined') {
                const raw = AGStorage.getLocal(key, legacyKeysForMode(mode));
                const snapshot = fromStored(mode, raw);
                if (!snapshot) return null;
                if (typeof AGContracts !== 'undefined' && typeof DataModel !== 'undefined') {
                    const check = DataModel.validateMapSnapshot(snapshot);
                    if (!check.ok) {
                        throw new Error(`[MapService.load] invalid map snapshot: ${check.errors.join('; ')}`);
                    }
                }
                return snapshot.instances;
            }
            if (typeof localStorage === 'undefined') return null;
            const raw = localStorage.getItem(key) || localStorage.getItem(legacyKeysForMode(mode)[0]);
            if (!raw) return null;
            try {
                const parsed = JSON.parse(raw);
                const snapshot = fromStored(mode, parsed);
                return snapshot ? snapshot.instances : null;
            } catch (e) {
                return null;
            }
        },

        save(mode, data) {
            const key = this.keyForMode(mode);
            const envelope = toEnvelope(mode, data);
            if (typeof AGContracts !== 'undefined' && typeof DataModel !== 'undefined') {
                const check = DataModel.validateMapSnapshot(envelope.payload);
                if (!check.ok) {
                    throw new Error(`[MapService.save] invalid map snapshot: ${check.errors.join('; ')}`);
                }
            }
            if (typeof AGStorage !== 'undefined') {
                AGStorage.setLocal(key, envelope, { legacyKeys: legacyKeysForMode(mode) });
                return;
            }
            if (typeof localStorage !== 'undefined') {
                localStorage.setItem(key, JSON.stringify(envelope));
            }
        },

        clear(mode) {
            this.save(mode, []);
        },

        playtestKeyForMode(mode) {
            return `${PLAYTEST_KEY_PREFIX}${normalizeMode(mode)}`;
        },

        freezePlaytestSnapshot(mode, rawSnapshot) {
            const key = this.playtestKeyForMode(mode);
            const payload = toEnvelope(mode, Array.isArray(rawSnapshot) ? deepClone(rawSnapshot) : []);
            if (typeof AGStorage !== 'undefined') {
                AGStorage.setSession(key, payload);
            } else if (typeof sessionStorage !== 'undefined') {
                sessionStorage.setItem(key, JSON.stringify(payload));
            }
            return payload;
        },

        getPlaytestSnapshot(mode) {
            const key = this.playtestKeyForMode(mode);
            if (typeof AGStorage !== 'undefined') {
                const raw = AGStorage.getSession(key);
                const snapshot = fromStored(mode, raw);
                return snapshot ? deepClone(snapshot.instances) : null;
            }
            if (typeof sessionStorage !== 'undefined') {
                const raw = sessionStorage.getItem(key);
                if (!raw) return null;
                try {
                    const parsed = JSON.parse(raw);
                    const snapshot = fromStored(mode, parsed);
                    return snapshot ? deepClone(snapshot.instances) : null;
                } catch (e) {
                    return null;
                }
            }
            return null;
        },

        inspect(mode) {
            const key = this.keyForMode(mode);
            if (typeof AGStorage !== 'undefined') {
                return AGStorage.getLocal(key, legacyKeysForMode(mode));
            }
            if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem(key);
                if (!raw) return null;
                try {
                    return JSON.parse(raw);
                } catch (e) {
                    return null;
                }
            }
            return null;
        },

        clearPlaytestSnapshot(mode) {
            if (mode) {
                const key = this.playtestKeyForMode(mode);
                if (typeof AGStorage !== 'undefined') AGStorage.removeSession(key);
                else if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
                return;
            }
            ['WALKER', 'DRIFT'].forEach((m) => this.clearPlaytestSnapshot(m));
        }
    };

    if (typeof window !== 'undefined') {
        window.MapService = MapService;
    }
})();
