// src/graphics/Quick.js
// p5 saves and restores the whole state of the picture (camera, every light, forty more
// things) in new objects on every push() and pop(), and reads every colour again on every
// fill(). With a town full of people that is most of the time of a phone. Same functions
// here, same results: states are reused, lights and cameras are only copied when something
// changes them, and a colour that was already read is remembered.

(function () {
    'use strict';
    if (typeof p5 === 'undefined' || !p5.RendererGL) return;

    const P = p5.prototype, G = p5.RendererGL.prototype;
    const LIGHTS = ['ambientLightColors', 'specularColors', 'directionalLightDirections', 'directionalLightDiffuseColors', 'directionalLightSpecularColors', 'pointLightPositions', 'pointLightDiffuseColors', 'pointLightSpecularColors', 'spotLightPositions', 'spotLightDirections', 'spotLightDiffuseColors', 'spotLightSpecularColors', 'spotLightAngle', 'spotLightConc'];
    const KEPT = LIGHTS.concat('uPMatrix', '_curCamera', 'userFillShader', 'userStrokeShader', 'userPointShader', 'pointSize', 'curStrokeWeight', 'curStrokeColor', 'curFillColor', 'curAmbientColor', 'curSpecularColor', 'curEmissiveColor',
        '_hasSetAmbient', '_useSpecularMaterial', '_useEmissiveMaterial', '_useShininess', 'constantAttenuation', 'linearAttenuation', 'quadraticAttenuation', '_enableLighting', '_useNormalMaterial', '_tex', 'drawMode', '_currentNormal', 'curBlendMode', 'activeImageLight',
        '_doStroke', '_strokeSet', '_doFill', '_fillSet', '_tint', '_imageMode', '_rectMode', '_ellipseMode', '_textFont', '_textLeading', '_leadingSet', '_textSize', '_textAlign', '_textBaseline', '_textStyle', '_textWrap');

    // ── push and pop ────────────────────────────────────────────────────────
    const slowPush = G.push, slowPop = G.pop;
    // One line per property: the browser runs this much faster than a loop over names.
    const save = new Function('r', 's', KEPT.map((k) => `s.${k} = r.${k};`).join('\n'));
    const load = new Function('r', 's', KEPT.map((k) => `r.${k} = s.${k};`).join('\n'));
    const clipping = (r) => r._clipping || (r._clipDepths && r._clipDepths.length > 0);
    G.push = function () {
        if (clipping(this)) return slowPush.call(this);
        const pool = this._agStates || (this._agStates = []), depth = this._pushPopDepth++;
        const s = pool[depth] || (pool[depth] = { quick: true, mv: new Float32Array(16), colorMode: null });
        s.mv.set(this.uMVMatrix.mat4);
        save(this, s);
        return s;
    };
    G.pop = function (s) {
        if (!s.quick) return slowPop.call(this, s);
        this._pushPopDepth--;
        this.uMVMatrix.mat4.set(s.mv);
        load(this, s);
    };
    const push = P.push, pop = P.pop;
    P.push = function () {
        if (!(this._renderer instanceof p5.RendererGL)) return push.call(this);
        const s = this._renderer.push();
        if (s.quick) { s.colorMode = this._colorMode; this._styles.push(s); } else this._styles.push({ props: { _colorMode: this._colorMode }, renderer: s });
    };
    P.pop = function () {
        const s = this._styles[this._styles.length - 1];
        if (!s || !s.quick) return pop.call(this);
        this._styles.pop();
        this._renderer.pop(s);
        this._colorMode = s.colorMode;
    };

    // Saved states share these with the present one, so whoever changes them takes a copy first.
    const before = (names, act) => names.forEach((n) => { const was = P[n]; if (was) P[n] = function (...a) { if (this._renderer instanceof p5.RendererGL) act(this._renderer); return was.apply(this, a); }; });
    before(['ambientLight', 'directionalLight', 'pointLight', 'spotLight', 'lights', 'noLights', 'imageLight', 'specularColor'], (r) => LIGHTS.forEach((k) => { r[k] = r[k].slice(); }));
    before(['camera', 'perspective', 'ortho', 'frustum', 'setCamera'], (r) => {
        if (typeof AGWorld !== 'undefined') AGWorld.flush(r);
        if (r._pushPopDepth > 0) { r._curCamera = r._curCamera.copy(); r.uPMatrix = r.uPMatrix.copy(); }
    });

    // ── Boxes, spheres and cylinders ────────────────────────────────────────
    G.drawBuffersScaled = function (id, x, y, z) {
        const m = this.uMVMatrix.mat4, a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8], j = m[9], k = m[10], l = m[11];
        m[0] *= x; m[1] *= x; m[2] *= x; m[3] *= x; m[4] *= y; m[5] *= y; m[6] *= y; m[7] *= y; m[8] *= z; m[9] *= z; m[10] *= z; m[11] *= z;
        try { this.drawBuffers(id); } finally { m[0] = a; m[1] = b; m[2] = c; m[3] = d; m[4] = e; m[5] = f; m[6] = g; m[7] = h; m[8] = i; m[9] = j; m[10] = k; m[11] = l; }
    };

    // ── Colours ─────────────────────────────────────────────────────────────
    const known = new Map(), unit = (v) => (v <= 0 ? 0 : v >= 255 ? 1 : v / 255);
    const plain = (p) => p._colorMode === 'rgb' && p._colorMaxes.rgb.every((v) => v === 255);
    /** The four numbers of a colour, or null if p5 has to work it out. */
    const read = (p, a) => {
        const v = a[0];
        if (a.length === 1 && v instanceof p5.Color) return v._array;
        if (!plain(p)) return null;
        if (typeof v === 'string' && a.length === 1) {
            let c = known.get(v);
            if (!c) { if (known.size > 600) known.clear(); known.set(v, c = P.color.call(p, v)._array); }
            return c;
        }
        for (let i = 0; i < a.length; i++) if (typeof a[i] !== 'number' || a[i] !== a[i]) return null;
        if (a.length === 1 || a.length === 2) return [unit(v), unit(v), unit(v), a.length === 2 ? unit(a[1]) : 1];
        if (a.length === 3 || a.length === 4) return [unit(v), unit(a[1]), unit(a[2]), a.length === 4 ? unit(a[3]) : 1];
        return null;
    };
    const fill = G.fill;
    G.fill = function (...a) {
        const c = read(this._pInst, a);
        if (!c) return fill.apply(this, a);
        this.curFillColor = c; this.drawMode = 'fill'; this._useNormalMaterial = false; this._tex = null;
    };
    const material = (name, set) => { const was = P[name]; P[name] = function (...a) { const c = read(this, a), r = this._renderer; if (!c || !(r instanceof p5.RendererGL)) return was.apply(this, a); set(r, c); r._useNormalMaterial = false; r._enableLighting = true; return this; }; };
    material('ambientMaterial', (r, c) => { r._hasSetAmbient = true; r.curAmbientColor = c; r._doFill = true; });
    material('emissiveMaterial', (r, c) => { r.curEmissiveColor = c; r._useEmissiveMaterial = true; });
})();
