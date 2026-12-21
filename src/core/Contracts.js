// src/core/Contracts.js
// Runtime assertions for cross-module contracts.

(function () {
    function fail(code, message, context) {
        const detail = `[Contract:${code}] ${message}`;
        console.error(detail, context || {});
        throw new Error(detail);
    }

    function assert(condition, code, message, context) {
        if (!condition) fail(code, message, context);
    }

    function assertAssetDefinition(asset, context) {
        assert(!!window.DataModel, 'MISSING_DATAMODEL', 'DataModel is not available', context);
        const result = window.DataModel.validateAssetDefinition(asset);
        if (!result.ok) {
            fail('ASSET_DEFINITION_INVALID', result.errors.join('; '), { asset, context });
        }
        return true;
    }

    function assertMapInstance(instance, context) {
        assert(!!window.DataModel, 'MISSING_DATAMODEL', 'DataModel is not available', context);
        const result = window.DataModel.validateMapInstance(instance);
        if (!result.ok) {
            fail('MAP_INSTANCE_INVALID', result.errors.join('; '), { instance, context });
        }
        return true;
    }

    function assertAnimationClip(clip, context) {
        assert(!!window.DataModel, 'MISSING_DATAMODEL', 'DataModel is not available', context);
        const normalized = window.DataModel.createAnimationClip(clip);
        const result = window.DataModel.validateAnimationClip(normalized);
        if (!result.ok) {
            fail('ANIMATION_CLIP_INVALID', result.errors.join('; '), { clip, context });
        }
        return true;
    }

    if (typeof window !== 'undefined') {
        window.AGContracts = {
            assert,
            assertAssetDefinition,
            assertMapInstance,
            assertAnimationClip
        };
    }
})();
