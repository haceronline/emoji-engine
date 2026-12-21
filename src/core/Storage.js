// src/core/Storage.js
// Versioned storage layer with legacy key migration support.

(function () {
    const VERSION = 2;
    const VERSION_KEY = 'ANTIGRAVITY_STORAGE_VERSION';
    const LOCAL_PREFIX = `ANTIGRAVITY_V${VERSION}_LOCAL:`;
    const SESSION_PREFIX = `ANTIGRAVITY_V${VERSION}_SESSION:`;

    function safeParse(raw) {
        if (raw === null || raw === undefined) return null;
        try {
            return JSON.parse(raw);
        } catch (e) {
            return raw;
        }
    }

    function storageGet(storage, prefix, key) {
        return safeParse(storage.getItem(prefix + key));
    }

    function storageSet(storage, prefix, key, value) {
        storage.setItem(prefix + key, JSON.stringify(value));
    }

    function migrateKnownLocalKeys() {
        const staticKeys = [
            'antigravity_map',
            'map_walker',
            'map_drift',
            'antigravity_grid',
            'asset_registry',
            'antigravity_current_scene',
            'antigravity_scene'
        ];

        staticKeys.forEach((key) => {
            if (localStorage.getItem(LOCAL_PREFIX + key) !== null) return;
            const raw = localStorage.getItem(key);
            if (raw !== null) {
                localStorage.setItem(LOCAL_PREFIX + key, raw);
            }
        });

        // Copy scene file entries (antigravity_scene_<name>)
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !key.startsWith('antigravity_scene_')) continue;
            if (localStorage.getItem(LOCAL_PREFIX + key) !== null) continue;
            const raw = localStorage.getItem(key);
            if (raw !== null) {
                localStorage.setItem(LOCAL_PREFIX + key, raw);
            }
        }
    }

    function migrateKnownSessionKeys() {
        const sessionKeys = ['ANTIGRAVITY_SESSION_CONFIG', 'session_config'];
        sessionKeys.forEach((key) => {
            if (sessionStorage.getItem(SESSION_PREFIX + key) !== null) return;
            const raw = sessionStorage.getItem(key);
            if (raw !== null) {
                sessionStorage.setItem(SESSION_PREFIX + key, raw);
            }
        });
    }

    function migratePrefixedNamespace(storage, fromPrefix, toPrefix) {
        if (!fromPrefix || fromPrefix === toPrefix) return;
        const toCopy = [];
        for (let i = 0; i < storage.length; i++) {
            const key = storage.key(i);
            if (!key || !key.startsWith(fromPrefix)) continue;
            const suffix = key.slice(fromPrefix.length);
            const targetKey = toPrefix + suffix;
            if (storage.getItem(targetKey) !== null) continue;
            toCopy.push([targetKey, storage.getItem(key)]);
        }
        toCopy.forEach(([k, v]) => {
            if (v !== null) storage.setItem(k, v);
        });
    }

    const AGStorage = {
        version: VERSION,

        migrate() {
            if (typeof localStorage === 'undefined' || typeof sessionStorage === 'undefined') return;
            const marker = parseInt(localStorage.getItem(VERSION_KEY) || '0', 10);
            if (marker >= VERSION) return;

            if (marker > 0) {
                const prevLocalPrefix = `ANTIGRAVITY_V${marker}_LOCAL:`;
                const prevSessionPrefix = `ANTIGRAVITY_V${marker}_SESSION:`;
                migratePrefixedNamespace(localStorage, prevLocalPrefix, LOCAL_PREFIX);
                migratePrefixedNamespace(sessionStorage, prevSessionPrefix, SESSION_PREFIX);
            }

            if (marker < 1) {
                migrateKnownLocalKeys();
                migrateKnownSessionKeys();
            }

            if (marker === 1) {
                // Ensure late-added keys are copied when upgrading from v1 namespace.
                migrateKnownLocalKeys();
                migrateKnownSessionKeys();
            }

            localStorage.setItem(VERSION_KEY, String(VERSION));
            console.log(`[Storage] migrated to v${VERSION}`);
        },

        getLocal(key, legacyKeys = []) {
            if (typeof localStorage === 'undefined') return null;
            const direct = storageGet(localStorage, LOCAL_PREFIX, key);
            if (direct !== null) return direct;

            for (const legacyKey of legacyKeys) {
                const raw = localStorage.getItem(legacyKey);
                if (raw !== null) return safeParse(raw);
            }
            return null;
        },

        setLocal(key, value, options = {}) {
            if (typeof localStorage === 'undefined') return;
            storageSet(localStorage, LOCAL_PREFIX, key, value);
            const legacyKeys = options.legacyKeys || [];
            legacyKeys.forEach((legacyKey) => {
                localStorage.setItem(legacyKey, typeof value === 'string' ? value : JSON.stringify(value));
            });
        },

        removeLocal(key, options = {}) {
            if (typeof localStorage === 'undefined') return;
            localStorage.removeItem(LOCAL_PREFIX + key);
            const legacyKeys = options.legacyKeys || [];
            legacyKeys.forEach((legacyKey) => localStorage.removeItem(legacyKey));
        },

        getSession(key, legacyKeys = []) {
            if (typeof sessionStorage === 'undefined') return null;
            const direct = storageGet(sessionStorage, SESSION_PREFIX, key);
            if (direct !== null) return direct;

            for (const legacyKey of legacyKeys) {
                const raw = sessionStorage.getItem(legacyKey);
                if (raw !== null) return safeParse(raw);
            }
            return null;
        },

        setSession(key, value, options = {}) {
            if (typeof sessionStorage === 'undefined') return;
            storageSet(sessionStorage, SESSION_PREFIX, key, value);
            const legacyKeys = options.legacyKeys || [];
            legacyKeys.forEach((legacyKey) => {
                sessionStorage.setItem(legacyKey, typeof value === 'string' ? value : JSON.stringify(value));
            });
        },

        removeSession(key, options = {}) {
            if (typeof sessionStorage === 'undefined') return;
            sessionStorage.removeItem(SESSION_PREFIX + key);
            const legacyKeys = options.legacyKeys || [];
            legacyKeys.forEach((legacyKey) => sessionStorage.removeItem(legacyKey));
        }
    };

    if (typeof window !== 'undefined') {
        window.AGStorage = AGStorage;
        window.AGStorage.migrate();
    }
})();
