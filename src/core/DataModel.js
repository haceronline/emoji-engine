// src/core/DataModel.js
// Canonical data model definitions and normalizers.

(function () {
    const DataModel = {
        version: 2,
        storageVersion: 1,

        createAssetDefinition(input = {}) {
            return {
                id: String(input.id || ''),
                name: String(input.name || input.id || ''),
                emoji: String(input.emoji || '📦'),
                model: input.model || null,
                tags: Array.isArray(input.tags) ? input.tags : [],
                metadata: input.metadata || {}
            };
        },

        createMapInstance(input = {}) {
            return {
                assetId: String(input.assetId || ''),
                mode: String(input.mode || 'WALKER'),
                transform: {
                    position: DataModel._vector(input.transform && input.transform.position),
                    rotation: DataModel._vector(input.transform && input.transform.rotation),
                    scale: DataModel._vector(input.transform && input.transform.scale, 1)
                },
                metadata: input.metadata || {}
            };
        },

        createMapSnapshot(input = {}) {
            const mode = String(input.mode || 'WALKER');
            const list = Array.isArray(input.instances) ? input.instances : [];
            return {
                mode,
                instances: list.map((entry, idx) => DataModel._snapshotEntry(entry, mode, idx)),
                metadata: input.metadata || {}
            };
        },

        createStorageEnvelope(schema, payload, storageVersion = 1) {
            return {
                schema: String(schema || 'unknown'),
                storageVersion: Number(storageVersion || 1),
                payload: payload || null
            };
        },

        createAnimationClip(input = {}) {
            const clip = {
                name: String(input.name || 'Untitled'),
                duration: Number(input.duration || 1),
                loop: input.loop !== undefined ? !!input.loop : true,
                tracks: {},
                metadata: input.metadata || {}
            };

            const tracks = input.tracks || {};
            for (const trackName in tracks) {
                const source = Array.isArray(tracks[trackName]) ? tracks[trackName] : [];
                clip.tracks[trackName] = source.map((k) => ({
                    t: typeof k.t === 'number' ? k.t : Number(k.time || 0),
                    v: Object.prototype.hasOwnProperty.call(k, 'v') ? k.v : k.value
                }));
            }
            return clip;
        },

        validateAssetDefinition(asset) {
            const errors = [];
            if (!asset || typeof asset !== 'object') errors.push('asset must be an object');
            if (!asset.id) errors.push('asset.id is required');
            if (!asset.name) errors.push('asset.name is required');
            if (!asset.emoji) errors.push('asset.emoji is required');
            if (!asset.model) errors.push('asset.model is required');
            if (asset.tags && !Array.isArray(asset.tags)) errors.push('asset.tags must be an array');
            return { ok: errors.length === 0, errors };
        },

        validateMapInstance(instance) {
            const errors = [];
            if (!instance || typeof instance !== 'object') errors.push('mapInstance must be an object');
            if (!instance.assetId) errors.push('mapInstance.assetId is required');
            if (!instance.mode) errors.push('mapInstance.mode is required');
            if (!instance.transform || typeof instance.transform !== 'object') errors.push('mapInstance.transform is required');
            return { ok: errors.length === 0, errors };
        },

        validateMapSnapshot(snapshot) {
            const errors = [];
            if (!snapshot || typeof snapshot !== 'object') errors.push('snapshot must be an object');
            if (!snapshot.mode) errors.push('snapshot.mode is required');
            if (!Array.isArray(snapshot.instances)) errors.push('snapshot.instances must be an array');
            return { ok: errors.length === 0, errors };
        },

        validateAnimationClip(clip) {
            const errors = [];
            if (!clip || typeof clip !== 'object') errors.push('clip must be an object');
            if (!clip.name) errors.push('clip.name is required');
            if (!(typeof clip.duration === 'number' && clip.duration > 0)) errors.push('clip.duration must be > 0');
            if (typeof clip.loop !== 'boolean') errors.push('clip.loop must be boolean');
            if (!clip.tracks || typeof clip.tracks !== 'object') errors.push('clip.tracks is required');
            return { ok: errors.length === 0, errors };
        },

        _vector(value, fallback = 0) {
            return {
                x: typeof (value && value.x) === 'number' ? value.x : fallback,
                y: typeof (value && value.y) === 'number' ? value.y : fallback,
                z: typeof (value && value.z) === 'number' ? value.z : fallback
            };
        },

        _snapshotEntry(entry, mode, idx) {
            const source = entry || {};
            const hasTransform = !!source.transform;
            const position = hasTransform ? (source.transform.position || source.pos) : source.pos;
            const rotation = hasTransform ? (source.transform.rotation || source.rot) : source.rot;
            const scale = hasTransform ? (source.transform.scale || source.scale) : source.scale;
            const base = JSON.parse(JSON.stringify(source));
            return Object.assign(base, {
                id: String(source.id || `inst_${idx}`),
                assetId: String(source.assetId || source.type || source.id || ''),
                type: String(source.type || 'Group'),
                mode: String(source.mode || mode || 'WALKER'),
                pos: DataModel._vector(position, 0),
                rot: DataModel._vector(rotation, 0),
                scale: DataModel._vector(scale, 1),
                metadata: source.metadata || {},
                collision: source.collision || null,
                color: source.color || null,
                emoji: source.emoji || null,
                displayName: source.displayName || null,
                children: Array.isArray(source.children) ? source.children : []
            });
        }
    };

    if (typeof window !== 'undefined') {
        window.DataModel = DataModel;
    }
})();
