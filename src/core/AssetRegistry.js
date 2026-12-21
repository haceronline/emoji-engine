// src/core/AssetRegistry.js
// Shared asset catalog used by MODELS and MAPS.

(function () {
    const KEY = 'asset_registry';
    const SCHEMA = 'asset_registry';
    const STORAGE_VERSION = 1;

    function deepClone(v) {
        return JSON.parse(JSON.stringify(v));
    }

    function toModelObject(obj) {
        const cloned = deepClone(obj);
        return cloned;
    }

    function normalizeAsset(assetLike) {
        return DataModel.createAssetDefinition({
            id: assetLike.id,
            name: assetLike.name || assetLike.id,
            emoji: assetLike.emoji || '📦',
            model: toModelObject(assetLike.model || assetLike),
            tags: Array.isArray(assetLike.tags) ? assetLike.tags : []
        });
    }

    function readRawRegistry() {
        if (typeof AGStorage !== 'undefined') {
            const data = AGStorage.getLocal(KEY);
            if (Array.isArray(data)) return data;
            if (data && typeof data === 'object' && data.schema === SCHEMA && data.payload && Array.isArray(data.payload.assets)) {
                return data.payload.assets;
            }
        }
        return [];
    }

    function tryLegacySceneObjects() {
        if (typeof AGStorage === 'undefined') return [];
        const current = AGStorage.getLocal('antigravity_current_scene', ['antigravity_current_scene']) || 'default';
        const candidateKeys = [`antigravity_scene_${current}`, 'antigravity_scene_default', 'antigravity_scene'];
        for (const key of candidateKeys) {
            const raw = AGStorage.getLocal(key, [key]);
            if (!raw) continue;
            try {
                const parsed = (typeof raw === 'string') ? JSON.parse(raw) : raw;
                if (Array.isArray(parsed) && parsed.length > 0) return parsed;
            } catch (e) {
                // ignore malformed legacy data
            }
        }
        return [];
    }

    const AssetRegistry = {
        getAll() {
            let list = readRawRegistry();
            if (!list.length) {
                const legacy = tryLegacySceneObjects();
                if (legacy.length) {
                    list = legacy.map((obj) => normalizeAsset(obj));
                    this.setAll(list);
                }
            }
            return list.map((a) => normalizeAsset(a));
        },

        setAll(assets) {
            const normalized = (Array.isArray(assets) ? assets : []).map((a) => normalizeAsset(a));
            if (typeof AGContracts !== 'undefined') {
                normalized.forEach((asset) => AGContracts.assertAssetDefinition(asset, 'AssetRegistry.setAll'));
            }
            if (typeof AGStorage !== 'undefined') {
                const envelope = (typeof DataModel !== 'undefined' && typeof DataModel.createStorageEnvelope === 'function')
                    ? DataModel.createStorageEnvelope(SCHEMA, { assets: normalized }, STORAGE_VERSION)
                    : { schema: SCHEMA, storageVersion: STORAGE_VERSION, payload: { assets: normalized } };
                AGStorage.setLocal(KEY, envelope);
            }
        },

        syncFromModelObjects(objects) {
            const list = (Array.isArray(objects) ? objects : []).map((obj) => normalizeAsset({
                id: obj.id,
                name: obj.id,
                emoji: obj.emoji || '📦',
                model: obj,
                tags: obj.tags || []
            }));
            this.setAll(list);
        },

        findById(id) {
            return this.getAll().find((a) => a.id === id) || null;
        },

        // Seed any missing default prefab assets so PLAY/MAPS always have the
        // full catalog (including newly-added prefab types) even before the
        // MODELS studio has been opened. Idempotent: only adds what's absent.
        ensureDefaults() {
            if (typeof PrefabLibrary === 'undefined' || !PrefabLibrary.buildDefaultAssets) return;
            const existing = this.getAll();
            const haveIds = new Set(existing.map((a) => a.id));
            const additions = PrefabLibrary.buildDefaultAssets().filter((def) => def && !haveIds.has(def.id));
            if (additions.length) {
                this.setAll(existing.concat(additions));
            }
            return additions.length;
        }
    };

    if (typeof window !== 'undefined') {
        window.AssetRegistry = AssetRegistry;
    }
})();
