// src/core/AssetRegistry.js
// Shared asset catalog used by MODELS and MAPS.

(function () {
    const KEY = 'asset_registry';
    const SCHEMA = 'asset_registry';
    const STORAGE_VERSION = 1;
    const LIBRARY_KEY = 'asset_library_version';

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
                name: (typeof PrefabLibrary !== 'undefined' && PrefabLibrary.labelForId) ? PrefabLibrary.labelForId(obj.id) : obj.id,
                emoji: obj.emoji || '📦',
                model: obj,
                tags: obj.tags || []
            }));
            this.setAll(list);
        },

        findById(id) {
            return this.getAll().find((a) => a.id === id) || null;
        },

        // Bring the ready-made models up to date once per library version, so
        // PLAY and MAPS have them all before MODELS is ever opened. Models the
        // user has edited are left alone, and ones they delete stay deleted.
        ensureDefaults() {
            if (typeof PrefabLibrary === 'undefined' || !PrefabLibrary.buildDefaultAssets) return;
            if (AGStorage.getLocal(LIBRARY_KEY) === PrefabLibrary.VERSION && readRawRegistry().length) return 0;
            const latest = new Map(PrefabLibrary.buildDefaultAssets().map((def) => [def.id, def]));
            const list = this.getAll().map((a) => {
                const def = latest.get(a.id);
                latest.delete(a.id);
                return def && PrefabLibrary.isUntouched(a.model) ? def : a;
            });
            this.setAll(list.concat([...latest.values()]));
            AGStorage.setLocal(LIBRARY_KEY, PrefabLibrary.VERSION);
            return latest.size;
        }
    };

    if (typeof window !== 'undefined') {
        window.AssetRegistry = AssetRegistry;
    }
})();
