// src/core/AnimationClipRegistry.js
// Fase 3 — Creator Pipeline: shared library of authored animation clips.
//
// MOVE saves KeyframeClips here; ME (and any consumer) can load them so
// an animation authored in one studio plays on the character everywhere. Pure
// data + a small install helper — no DOM, mirrors AssetRegistry's shape.
//
// Stored shape: array of clip JSON { name, duration, loop, tracks }.

(function () {
    'use strict';

    const KEY = 'animation_clips';

    function _read() {
        try {
            if (typeof AGStorage !== 'undefined') {
                const v = AGStorage.getLocal(KEY, [KEY]);
                if (Array.isArray(v)) return v;
                if (v && v.payload && Array.isArray(v.payload.clips)) return v.payload.clips;
            } else if (typeof localStorage !== 'undefined') {
                const raw = localStorage.getItem(KEY);
                if (raw) {
                    const p = JSON.parse(raw);
                    if (Array.isArray(p)) return p;
                    if (p && p.payload && Array.isArray(p.payload.clips)) return p.payload.clips;
                }
            }
        } catch (e) { /* ignore */ }
        return [];
    }

    function _write(list) {
        const envelope = { schema: 'animation_clips', storageVersion: 1, payload: { clips: list } };
        try {
            if (typeof AGStorage !== 'undefined') AGStorage.setLocal(KEY, envelope, { legacyKeys: [KEY] });
            else if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(envelope));
        } catch (e) { /* storage full */ }
    }

    const AnimationClipRegistry = {
        getAll() {
            return _read();
        },

        names() {
            return _read().map((c) => c.name).filter(Boolean);
        },

        findByName(name) {
            return _read().find((c) => c.name === name) || null;
        },

        // Save (insert or replace by name). Accepts a clip JSON or a clip with
        // toJSON(). Optional `meta` (category, tags, source, frames…) is merged
        // with any existing metadata so re-saving doesn't wipe it.
        save(clipLike, meta) {
            if (!clipLike) return false;
            const data = (typeof clipLike.toJSON === 'function') ? clipLike.toJSON() : clipLike;
            if (!data || !data.name) return false;
            // Assert only the core clip shape (meta is additive, not contracted).
            if (typeof AGContracts !== 'undefined' && typeof AGContracts.assertAnimationClip === 'function') {
                AGContracts.assertAnimationClip(
                    { name: data.name, duration: data.duration, loop: data.loop, tracks: data.tracks },
                    'AnimationClipRegistry.save'
                );
            }
            const list = _read();
            const idx = list.findIndex((c) => c.name === data.name);
            const prevMeta = (idx >= 0 && list[idx].meta) ? list[idx].meta : {};
            const inMeta = meta || data.meta || {};
            const mergedMeta = Object.assign(
                { category: 'Custom', tags: [], source: 'authored', createdAt: Date.now() },
                prevMeta, inMeta
            );
            const clean = {
                name: data.name,
                duration: data.duration,
                loop: data.loop !== false,
                tracks: data.tracks || {},
                ...(data.marks ? { marks: data.marks } : {}),
                ...(data.recipe ? { recipe: data.recipe } : {}),
                meta: mergedMeta
            };
            if (idx >= 0) list[idx] = clean; else list.push(clean);
            _write(list);
            return true;
        },

        remove(name) {
            const list = _read().filter((c) => c.name !== name);
            _write(list);
        },

        // Update just the metadata of a stored clip (e.g. tags/category).
        setMeta(name, metaPatch) {
            const list = _read();
            const idx = list.findIndex((c) => c.name === name);
            if (idx < 0) return false;
            list[idx].meta = Object.assign({ category: 'Custom', tags: [] }, list[idx].meta || {}, metaPatch || {});
            _write(list);
            return true;
        },

        // Instantiate every stored clip as a KeyframeClip and add it to an
        // AnimationController. Returns the list of installed names.
        installInto(animator, config) {
            if (!animator || typeof KeyframeClip === 'undefined') return [];
            const installed = [];
            _read().forEach((data) => {
                try {
                    const clip = new KeyframeClip(config || { anatomy: (typeof CONFIG !== 'undefined' ? CONFIG.anatomy : {}) }, {
                        name: data.name,
                        duration: data.duration,
                        loop: data.loop !== false,
                        tracks: data.tracks || {}
                    });
                    animator.addClip(data.name, clip);
                    installed.push(data.name);
                } catch (e) { /* skip malformed clip */ }
            });
            return installed;
        }
    };

    if (typeof window !== 'undefined') {
        window.AnimationClipRegistry = AnimationClipRegistry;
    }
})();
