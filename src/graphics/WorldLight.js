// src/graphics/WorldLight.js
// Lighting pipeline shared by PLAY and the studios (see Stage.js): soft sun shadows, hemisphere ambient, a sky that
// matches the distance fog, and filmic tone mapping.
//
// How it stays cheap: nothing is drawn twice through p5. While p5 draws the
// frame we note every lit solid (geometry id + matrix); at the end of the frame
// that list is replayed with raw WebGL into a depth map, which the NEXT frame
// samples. One frame of shadow latency, no extra p5 work, no changes to games.
//
// Games keep calling ambientLight() / directionalLight() as usual. The first
// directional light is the sun and casts the shadows.
//
// Needs WebGL2. Without it, install() returns false and p5's own lighting runs.

const AGWorld = (function () {
    'use strict';

    const SHADOW_UNIT = 7;
    const SMALL = navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 900;      // a phone: smooth comes first
    // No graphics card (Chrome with hardware acceleration off), or a computer that was too slow for it last time: the light version.
    const WEAK = !SMALL && (() => {
        try { const last = JSON.parse(localStorage.getItem('ag_quality')); if (last && last.step > 1 && Date.now() - last.at < 3 * 86400000) return true; } catch (e) { /* storage blocked */ }
        const gl = document.createElement('canvas').getContext('webgl2'), info = gl && gl.getExtension('WEBGL_debug_renderer_info'), name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
        if (gl) { const drop = gl.getExtension('WEBGL_lose_context'); if (drop) drop.loseContext(); }
        return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    })();
    const RICH = !SMALL && !WEAK;     // on a computer that can: materials, clouds, more lamps and a glow around the lights
    const LAMPS = RICH ? 10 : 6;
    const SHADOW_RADIUS = RICH ? 1700 : 1100;   // world units covered around the camera target
    const SHADOW_DEPTH = 3000;

    // Shared by the sky and the fog, so geometry dissolves into the horizon.
    const SKY_GLSL = `
uniform vec3 uSkyTop;
uniform vec3 uSkyBottom;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
vec3 skyColor(vec3 dir) {
    float up = -dir.y;                       // p5: +Y is down
    vec3 c = mix(uSkyBottom, uSkyTop, smoothstep(-0.02, 0.5, up));
    float s = max(dot(dir, -uSunDir), 0.0);
    return c + uSunColor * (0.16 * pow(s, 6.0) + 0.30 * pow(s, 90.0));
}`;

    const RICH_GLSL = `
#ifdef RICH
// What each surface is made of (see MATTER in Bake.js), without a single picture.
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float soft(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
float cloudy(vec2 p) { return soft(p) * 0.5 + soft(p * 2.03 + 7.1) * 0.3 + soft(p * 4.1 + 3.7) * 0.2; }
// The surface leans the way a height grows.
vec3 lean(vec3 n, vec3 p, float h, float much) {
    vec3 dx = dFdx(p), dy = dFdy(p), a = cross(dy, n), b = cross(n, dx);
    float det = dot(dx, a);
    vec3 g = sign(det) * (dFdx(h) * a + dFdy(h) * b) * much;
    float most = abs(det) * 0.9;                          // at the rim of a triangle the slope makes no sense
    return normalize(abs(det) * n - g * min(1.0, most / max(length(g), 1e-9)));
}
#endif
`;

    const VERT = `#version 300 es
precision highp float;
precision highp int;
in vec3 aPosition;
in vec3 aNormal;
in vec2 aTexCoord;
in vec4 aVertexColor;
uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform mat3 uNormalMatrix;
uniform bool uUseVertexColor;
uniform vec4 uMaterialColor;
out vec3 vView;
out vec3 vNormal;
out vec2 vUV;
out vec4 vColor;
void main() {
    vec4 p = uModelViewMatrix * vec4(aPosition, 1.0);
    vView = p.xyz;
    vNormal = uNormalMatrix * aNormal;
    vUV = aTexCoord;
    vColor = uUseVertexColor ? aVertexColor : uMaterialColor;
    gl_Position = uProjectionMatrix * p;
}`;

    // The same, for many copies of one mesh in a single order (see "Batches").
    const MANY_VERT = `#version 300 es
precision highp float;
precision highp int;
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec4 aVertexColor;
layout(location = 3) in vec4 iX;        // the three rows of its matrix
layout(location = 4) in vec4 iY;
layout(location = 5) in vec4 iZ;
layout(location = 6) in vec4 iColor;    // w below 0: painted point by point
layout(location = 7) in vec2 aMatter;   // what it is made of
uniform mat4 uProjectionMatrix;
out vec3 vView;
out vec3 vNormal;
out vec2 vUV;
out vec4 vColor;
void main() {
    vec4 q = vec4(aPosition, 1.0);
    vView = vec3(dot(iX, q), dot(iY, q), dot(iZ, q));
    vec3 a = iX.xyz, b = iY.xyz, c = iZ.xyz, x = cross(b, c), y = cross(c, a), z = cross(a, b);     // inverse transpose, up to its size
    vNormal = normalize(vec3(dot(x, aNormal), dot(y, aNormal), dot(z, aNormal)) * (dot(a, x) < 0.0 ? -1.0 : 1.0) + vec3(0.0, 0.0, 1e-12));
    if (dot(aNormal, aNormal) < 1e-6) vNormal = vec3(0.0);
    vUV = aMatter;
    vColor = iColor.w < 0.0 ? aVertexColor : iColor;
    gl_Position = uProjectionMatrix * vec4(vView, 1.0);
}`;

    const FRAG = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2DShadow;
in vec3 vView;
in vec3 vNormal;
in vec2 vUV;
in vec4 vColor;
out vec4 outColor;

#ifdef MANY
const bool uUseLighting = true, uSpecular = false, isTexture = false;
#else
uniform bool uUseLighting;
uniform bool isTexture;
uniform sampler2D uSampler;
uniform vec4 uTint;
uniform bool uSpecular;
#endif
uniform int uAmbientLightCount;
uniform vec3 uAmbientColor[5];
uniform int uDirectionalLightCount;
uniform vec3 uLightingDirection[5];
uniform vec3 uDirectionalDiffuseColors[5];
uniform int uPointLightCount;
uniform vec3 uPointLightLocation[5];
uniform vec3 uPointLightDiffuseColors[5];

uniform mat4 uInvView;
uniform mat4 uShadowMatrix;
uniform sampler2DShadow uShadowMap;
uniform float uShadowOn;
uniform float uFogDistance;
uniform float uGone;              // how much of the world has dissolved (see Seam.js)
uniform vec3 uKeep;               // the player stays
uniform float uGrid;              // 1 while the floor of the studios is drawn
#ifndef LITE
uniform int uLamps;               // street lights and neon: where (w: reach) and colour
uniform vec4 uLamp[LAMPS];
uniform vec3 uLampColor[LAMPS];
#endif
#ifdef RICH
uniform float uTime;
uniform float uNeon;              // the signs are on: 0 to 1
#endif
${SKY_GLSL}
${RICH_GLSL}
float grain(vec3 p) {             // one number per little cube of space
    p = floor(p);
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
}

float lines(vec2 p, float cell, float wide) {
    vec2 g = abs(fract(p / cell - 0.5) - 0.5) * cell, w = fwidth(p);
    vec2 a = (1.0 - smoothstep(vec2(wide), vec2(wide) + w * 1.5, g)) * clamp(cell / (w * 14.0), 0.0, 1.0);
    return max(a.x, a.y);
}

float sunVisibility(vec3 world, vec3 n) {
    if (uShadowOn < 0.5) return 1.0;
    vec3 s = (uShadowMatrix * vec4(world + n * 3.0, 1.0)).xyz * 0.5 + 0.5;
    vec2 edge = min(s.xy, 1.0 - s.xy);
    float inside = smoothstep(0.0, 0.06, min(edge.x, edge.y));
    if (inside <= 0.0 || s.z >= 1.0) return 1.0;
    vec2 px = 1.3 / vec2(textureSize(uShadowMap, 0));
#ifdef RICH
    // Twelve looks around the point, turned a different way in every pixel: soft edges, no steps.
    float turn = 6.2832 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float sum = 0.0;
    for (int i = 0; i < 12; i++) {
        float r = sqrt((float(i) + 0.5) / 12.0) * 2.1, a = float(i) * 2.39996 + turn;
        sum += texture(uShadowMap, vec3(s.xy + vec2(cos(a), sin(a)) * r * px, s.z - 0.0009));
    }
    return mix(1.0, sum / 12.0, inside);
#endif
    float lit = 0.0;
    for (int x = -1; x <= 1; x++)
        for (int y = -1; y <= 1; y++)
            lit += texture(uShadowMap, vec3(s.xy + vec2(x, y) * px, s.z - 0.0008));
    return mix(1.0, lit / 9.0, inside);
}

vec3 toneMap(vec3 x) {   // ACES fit (Narkowicz)
    return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

// LITE: the same picture without the costly extras, for the slowest machines.
#ifdef LITE
vec3 toLinear(vec3 c) { return c * c; }
vec3 toScreen(vec3 c) { return sqrt(c); }
#else
vec3 toLinear(vec3 c) { return pow(c, vec3(2.2)); }
vec3 toScreen(vec3 c) { return pow(c, vec3(1.0 / 2.2)); }
#endif

void main() {
#ifdef MANY
    vec4 base = vec4(vColor.rgb, 1.0);     // nothing here is thrown away, so phones can skip what is hidden
#else
    vec4 base = isTexture
        ? texture(uSampler, vUV) * vec4(uTint.rgb / 255.0, 1.0) * (uTint.a / 255.0)
        : vec4(vColor.rgb * vColor.a, vColor.a);
    if (base.a <= 0.003) discard;
#endif
    if (!uUseLighting) { outColor = base; return; }

    vec3 eye = uInvView[3].xyz;
    vec3 world = (uInvView * vec4(vView, 1.0)).xyz;
    vec3 dir = normalize(world - eye);

    if (uGrid > 0.5) {
        float far = length(world.xz - uKeep.xz);
        vec3 c = mix(skyColor(dir), vec3(0.135, 0.15, 0.2), exp(-far * far / 9000000.0));
        float a = lines(world.xz, 40.0, 0.5) * 0.10 * exp(-far / 900.0) + lines(world.xz, 320.0, 1.0) * 0.26 * exp(-far / 2600.0);
        c = mix(c, vec3(0.62, 0.72, 1.0), a);
        c *= 0.62 + 0.38 * sunVisibility(world, vec3(0.0, -1.0, 0.0));
        outColor = vec4(c, 1.0);
        return;
    }
    float edge = 0.0;
#ifndef MANY
    if (uGone > 0.001) {
        vec2 q = world.xz - uKeep.xz;
        bool stays = length(q) < 130.0 && world.y < uKeep.y - 2.0 && world.y > uKeep.y - 260.0;
        if (!stays) {
            // From the horizon towards the middle, in cubes that get smaller.
            float when = 0.42 * exp(-length(q) / 1700.0) + 0.36 * grain(world / 90.0 + 0.01) + 0.22 * grain(world / 22.0 + 0.01);
            float left = when - uGone * 1.02;
            if (left < 0.0) discard;
            edge = 1.0 - smoothstep(0.0, 0.07, left);
        }
    }
#endif

    // Immediate-mode shapes carry no usable normal: rebuild it from the surface.
    vec3 n = dot(vNormal, vNormal) > 1e-6 ? vNormal : cross(dFdx(vView), dFdy(vView));
    n = normalize(mat3(uInvView) * n);
    if (dot(n, dir) > 0.0) n = -n;

    vec3 albedo = toLinear(base.rgb / base.a);

    float gloss = 0.0, mirror = 0.0, through = 0.0;       // how it shines, how much sky it shows, light through leaves
    vec3 own = vec3(0.0);                                 // its own light
#ifdef RICH
    if (!isTexture && vUV.x > 10.5) {
        int made = int(vUV.x - 9.5);
        float away = distance(world, eye), close = exp(-away * away / 5000000.0), fine = exp(-away * away / 900000.0);
        vec2 q = abs(n.y) > 0.6 ? world.xz : abs(n.x) > abs(n.z) ? world.zy : world.xy;
        if (made == 1) {                                   // sand: dunes, ripples of the wind, grains
            float big = cloudy(q / 620.0), wind = sin((q.x * 0.8 + q.y * 0.45 + soft(q / 90.0) * 70.0) / 9.5);
            albedo *= mix(vec3(0.80, 0.70, 0.60), vec3(1.16, 1.09, 0.98), big);
            albedo *= 1.0 + (hash2(floor(q / 1.6)) - 0.5) * 0.22 * fine + wind * 0.045 * close;
            n = lean(n, world, wind * 1.5 * smoothstep(0.35, 0.7, big) + soft(q / 14.0) * 3.0, close);
            gloss = 0.05;
        } else if (made == 2) {                            // asphalt: worn lanes, patches, cracks, a film of oil
            float worn = cloudy(q / 260.0), crack = abs(soft(q / 74.0) - 0.5) + abs(soft(q / 31.0 + 9.0) - 0.5) * 0.35, stone = hash2(floor(q / 2.2));
            albedo *= mix(0.72, 1.22, worn);
            albedo *= 1.0 + (stone - 0.5) * 0.13 * fine;
            albedo *= mix(1.0, smoothstep(0.004, 0.03, crack) * 0.6 + 0.4, close);
            float dust = smoothstep(0.62, 0.86, cloudy(q / 190.0 + 40.0));
            albedo = mix(albedo, vec3(0.42, 0.29, 0.17), dust * 0.34);
            n = lean(n, world, stone * 0.16 + soft(q / 26.0) * 2.4, fine);
            albedo = mix(dot(albedo, vec3(0.34)) * vec3(1.42, 1.34, 1.28), albedo, 0.25 + 0.75 * uNeon);          // by day it is grey
            gloss = 0.62 * (1.0 - dust * 0.8); mirror = 0.10 * (1.0 - dust);
        } else if (made == 3) {                            // paving: slabs with their joints
            vec2 slab = q / 40.0, cell = floor(slab), e = abs(fract(slab) - 0.5);
            float joint = smoothstep(0.455, 0.49, max(e.x, e.y));
            albedo *= mix(1.0, 0.86 + 0.24 * hash2(cell), close) * (0.86 + 0.26 * cloudy(q / 170.0));
            albedo *= 1.0 - joint * 0.42 * close;
            n = lean(n, world, -joint * 2.0 + soft(q / 7.0) * 0.5, fine);
            gloss = 0.34; mirror = 0.05;
        } else if (made == 4) {                            // grass
            float tuft = cloudy(q / 44.0), blade = hash2(floor(q / vec2(2.0, 5.0)));
            albedo *= mix(vec3(0.62, 0.66, 0.44), vec3(1.20, 1.16, 0.92), cloudy(q / 380.0));
            albedo *= mix(1.0, 0.74 + 0.4 * tuft + (blade - 0.5) * 0.34 * fine, close);
            n = lean(n, world, tuft * 7.0, close); through = 0.2;
        } else if (made == 5) {                            // wood: the grain goes along
            float ring = sin((q.x * 0.9 + soft(q / vec2(9.0, 60.0)) * 22.0) / 1.7);
            albedo *= mix(1.0, 0.9 + ring * 0.09 + soft(q / vec2(4.0, 50.0)) * 0.18, close); gloss = 0.12;
        } else if (made == 6) {                            // water
            float wave = soft(q / 26.0 + uTime * vec2(0.5, 0.3)) + soft(q / 13.0 - uTime * vec2(0.4, 0.6)) * 0.5;
            n = lean(n, world, wave * 9.0, 1.0); gloss = 1.6; mirror = 0.55;
        } else if (made == 7) {                            // plaster: hand of lime, stains by the ground and under the roof
            float hand = cloudy(q / 60.0), rain = soft(vec2(q.x / 7.0, q.y / 160.0));
            albedo *= 0.88 + 0.2 * hand;
            albedo *= mix(vec3(0.66, 0.54, 0.44), vec3(1.0), smoothstep(0.0, 66.0 + 40.0 * soft(q / 30.0), -world.y));
            albedo *= 1.0 - 0.13 * smoothstep(0.55, 0.9, rain) * step(abs(n.y), 0.5);
            n = lean(n, world, hand * 2.6 + soft(q / 5.0) * 0.7, fine); gloss = 0.05;
        } else if (made == 8) { albedo *= 0.8; gloss = 1.8; mirror = 0.55; }      // chrome
        else if (made == 9) {                              // glass: the sky in it, or somebody at home
            vec2 room = floor(world.xz / 190.0) + floor(world.y / 70.0) * 7.0;
            float home = step(0.42, hash2(room + 3.0));
            albedo *= 0.35; gloss = 2.2; mirror = 0.62;
            own = home * uNeon * mix(vec3(1.0, 0.52, 0.18), vec3(1.0, 0.74, 0.40), hash2(room)) * (0.42 + 0.3 * soft(q / 22.0));
        } else if (made == 10) { gloss = 1.5; mirror = 0.22; }                      // car paint, under its lacquer
        else if (made == 11) {                             // leaves: the sun goes through
            float tuft = cloudy(q / 13.0);
            albedo *= mix(1.0, 0.62 + 0.72 * tuft, close); n = lean(n, world, tuft * 3.4, close); through = 0.55; gloss = 0.10;
        } else if (made == 12) { own = albedo * (0.5 + uNeon * 1.6); }              // a lamp
        else if (made == 13) { float s = cloudy(q / 24.0); albedo *= 0.72 + 0.5 * s; n = lean(n, world, s * 6.0, close); }
        else if (made == 14) { gloss = 0.3; mirror = 0.05; }
        if (dot(n, dir) > 0.0) n = normalize(n - dir * dot(n, dir) * 1.02);
    }
#endif
    float up = -n.y * 0.5 + 0.5;

    vec3 light = vec3(0.0);
    for (int i = 0; i < 5; i++)
        if (i < uAmbientLightCount) light += uAmbientColor[i];
    light *= mix(vec3(0.62, 0.58, 0.56), vec3(1.05, 1.10, 1.20), up);

    float shine = 0.0;
    for (int i = 0; i < 5; i++) {
        if (i < uDirectionalLightCount) {
            vec3 l = -normalize(uLightingDirection[i]);
            float d = max(dot(n, l), 0.0);
            if (i == 0) {
                float vis = d > 0.0 || through > 0.0 ? sunVisibility(world, n) : 0.0;
                light += uDirectionalDiffuseColors[0] * (d + through * (0.35 + 0.65 * pow(max(dot(dir, l), 0.0), 3.0)) * (1.0 - d)) * vis * 1.9;
#ifndef LITE
                shine = pow(max(dot(n, normalize(l - dir)), 0.0), 48.0) * vis * (1.0 + gloss * 2.2);
#endif
            } else {
                light += uDirectionalDiffuseColors[i] * d * 0.45;
            }
        }
#ifndef LITE
        if (i < uPointLightCount) {
            vec3 l = uPointLightLocation[i] - world;
            float dist2 = dot(l, l);
            light += uPointLightDiffuseColors[i] * max(dot(n, normalize(l)), 0.0) * 0.9 / (1.0 + dist2 / 160000.0);
        }
#endif
    }

#ifndef LITE
    vec3 gleam = vec3(0.0);
    for (int i = 0; i < LAMPS; i++) {
        if (i >= uLamps) break;
        vec3 l = uLamp[i].xyz - world;
        float q = dot(l, l) / (uLamp[i].w * uLamp[i].w), end = max(0.0, 1.0 - q * 0.11);
        light += uLampColor[i] * (0.25 + 0.75 * max(dot(n, normalize(l)), 0.0)) * end * end * 0.62 / (0.35 + q);
#ifdef RICH
        gleam += uLampColor[i] * pow(max(dot(n, normalize(normalize(l) - dir)), 0.0), 26.0) * end * end / (0.5 + q);        // the sign, on the wet-looking street
#endif
    }
#endif
    vec3 lit = albedo * light * 1.15;
#ifndef LITE
    float rim = pow(1.0 - max(dot(n, -dir), 0.0), 4.0);
    lit += uSunColor * shine * (uSpecular ? 0.35 : 0.17)
             + pow(uSkyBottom, vec3(2.2)) * rim * (uSpecular ? 0.45 : 0.10);
#ifdef RICH
    lit += gleam * gloss * 0.85 + own;
    if (mirror > 0.0) lit = mix(lit, pow(skyColor(reflect(dir, n)), vec3(2.2)) * 1.1 + gleam * gloss, clamp(mirror * (0.35 + 0.65 * pow(1.0 - max(dot(n, -dir), 0.0), 3.0)) , 0.0, 0.9));
#endif
#endif
    vec3 color = toScreen(toneMap(lit));
    color = clamp(mix(vec3(dot(color, vec3(0.3, 0.59, 0.11))), color, 1.14), 0.0, 1.0);      // bright and clean, like an emoji

    float d = distance(world, eye) / uFogDistance;
    color = mix(color, skyColor(dir), 1.0 - exp(-d * d));
    color = mix(color, vec3(1.0, 0.82, 0.3), edge * 0.85);
    outColor = vec4(color * base.a, base.a);
}`;

    const SCREEN_VERT = `#version 300 es
out vec2 vNdc;
void main() {
    vNdc = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0;
    gl_Position = vec4(vNdc, 0.0, 1.0);
}`;

    const SKY_FRAG = `#version 300 es
precision highp float;
in vec2 vNdc;
out vec4 outColor;
uniform mat4 uInvView;
uniform vec2 uTanFov;
uniform vec2 uShift;              // off-centre lens (CINEMATIC)
uniform float uTime;
uniform float uDay;
${SKY_GLSL}
${RICH_GLSL}
void main() {
    vec3 dir = normalize(mat3(uInvView) * vec3((vNdc + uShift) * uTanFov, -1.0));
    vec3 c = skyColor(dir);
#ifdef RICH
    float up = -dir.y, s = max(dot(dir, -uSunDir), 0.0), flat_ = max(dot(normalize(dir.xz), normalize(-uSunDir.xz)), 0.0);
    c = mix(c, uSkyBottom * vec3(1.18, 0.98, 0.86), exp(-abs(up) * 9.0) * 0.55);                  // the band of the horizon
    c += vec3(1.0, 0.36, 0.14) * pow(flat_, 5.0) * exp(-max(up, 0.0) * 4.2) * 0.30 * uDay;
    if (up > 0.015) {                                                                             // long clouds, lit from below
        vec2 p = dir.xz / (up + 0.14) * vec2(1.1, 2.3) + uTime * vec2(0.006, 0.002);
        float k = cloudy(p) + (cloudy(p * 3.1 + 11.0) - 0.5) * 0.34, body = smoothstep(0.52, 0.80, k) * smoothstep(0.015, 0.13, up) * (1.0 - smoothstep(0.55, 0.95, up));
        vec3 dark = mix(uSkyTop, uSkyBottom, 0.38) * 0.86, fire = mix(uSkyBottom, vec3(1.0, 0.62, 0.36), 0.35 + 0.5 * pow(flat_, 3.0));
        c = mix(c, mix(fire, dark, smoothstep(0.62, 0.92, k)), body * (0.42 + 0.4 * uDay));
    }
#endif
    float dither = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) / 255.0;
    outColor = vec4(c + dither, 1.0);
}`;

    const FLASH_FRAG = `#version 300 es
precision mediump float;
in vec2 vNdc;
out vec4 outColor;
uniform vec4 uColor;
void main() {   // stronger at the edges, so the action stays readable
    float a = uColor.a * mix(0.35, 1.0, smoothstep(0.2, 1.3, length(vNdc)));
    outColor = vec4(uColor.rgb * a, a);
}`;

    const DEPTH_VERT = `#version 300 es
layout(location = 0) in vec3 aPosition;
layout(location = 3) in vec4 iX;
layout(location = 4) in vec4 iY;
layout(location = 5) in vec4 iZ;
uniform mat4 uMatrix;
void main() { vec4 q = vec4(aPosition, 1.0); gl_Position = uMatrix * vec4(dot(iX, q), dot(iY, q), dot(iZ, q), 1.0); }`;

    const DEPTH_FRAG = `#version 300 es
precision mediump float;
void main() {}`;

    let R = null, gl = null, shader = null, full = null, lite = null;
    let sky, flash, depth, vaoScreen, shadowTex, shadowFbo;
    // A phone shows a quarter of the picture: half the detail in the shadows is not seen.
    let shadowSize = SMALL ? 1024 : 2048;
    let quiet = false, recording = false, uploaded = false, shadowReady = false, shadowsOn = true, enabled = true;
    let casterCount = 0, fogDistance = 3000, gone = 0, keep = [0, 0, 0];
    let lampCount = 0;
    const lampAt = new Float32Array(LAMPS * 4), lampColor = new Float32Array(LAMPS * 3);
    let glow = null, glowOn = RICH, neon = 0, day = 0;
    const invView = new Float32Array(16);
    const shadowMatrix = new Float32Array(16);
    const tmpA = new Float32Array(16);
    const skyTop = [0.1, 0.13, 0.2], skyBottom = [0.3, 0.27, 0.32];
    const sunDir = [-0.48, 0.81, -0.33], sunColor = [1, 0.95, 0.85];

    function multiply(out, a, b) {    // column-major a * b
        for (let c = 0; c < 16; c += 4) {
            const x = b[c], y = b[c + 1], z = b[c + 2], w = b[c + 3];
            for (let r = 0; r < 4; r++) out[c + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w;
        }
        return out;
    }

    function readCamera() {           // inverse of a rigid view matrix
        const v = R._curCamera.cameraMatrix.mat4;
        for (let c = 0; c < 3; c++) {
            for (let r = 0; r < 3; r++) invView[c * 4 + r] = v[r * 4 + c];
            invView[c * 4 + 3] = 0;
            invView[12 + c] = -(v[c * 4] * v[12] + v[c * 4 + 1] * v[13] + v[c * 4 + 2] * v[14]);
        }
        invView[15] = 1;
    }

    function program(vs, fs, names) {
        const p = gl.createProgram();
        [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([type, src]) => {
            const s = gl.createShader(type);
            gl.shaderSource(s, src);
            gl.compileShader(s);
            if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
            gl.attachShader(p, s);
        });
        gl.linkProgram(p);
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
        const u = {};
        names.forEach((n) => { u[n] = gl.getUniformLocation(p, n); });
        return { p, u };
    }

    const SKY_NAMES = ['uSkyTop', 'uSkyBottom', 'uSunDir', 'uSunColor', 'uInvView'];

    function setSky(u) {
        gl.uniform3fv(u.uSkyTop, skyTop);
        gl.uniform3fv(u.uSkyBottom, skyBottom);
        gl.uniform3fv(u.uSunDir, sunDir);
        gl.uniform3fv(u.uSunColor, sunColor);
        gl.uniformMatrix4fv(u.uInvView, false, invView);
    }

    function createShadowMap() {
        const size = shadowSize;
        shadowTex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + SHADOW_UNIT);
        gl.bindTexture(gl.TEXTURE_2D, shadowTex);
        gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, size, size);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
        shadowFbo = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shadowTex, 0);
        gl.drawBuffers([gl.NONE]);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.activeTexture(gl.TEXTURE0);
        shadowReady = false;
    }

    function drawScreen(prog) {
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(false);
        gl.bindVertexArray(vaoScreen);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindVertexArray(null);
        gl.depthMask(true);
        gl.enable(gl.DEPTH_TEST);
        R._curShader = null;          // make p5 rebind its own program
    }

    function updateShadowMatrix() {
        const cam = R._curCamera;
        const d = sunDir;
        // Light basis: r ⟂ d, u = d × r
        const ref = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
        let r = [ref[1] * d[2] - ref[2] * d[1], ref[2] * d[0] - ref[0] * d[2], ref[0] * d[1] - ref[1] * d[0]];
        const len = Math.hypot(r[0], r[1], r[2]);
        r = r.map((x) => x / len);
        const u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]];
        // Look a little ahead of the target, along the ground.
        const c = [cam.centerX - invView[8] * 350, 0, cam.centerZ - invView[10] * 350];
        const dot = (a) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
        // Snap to whole texels so shadow edges don't shimmer as the camera moves.
        const texel = (2 * SHADOW_RADIUS) / shadowSize;
        const cx = Math.round(dot(r) / texel) * texel;
        const cy = Math.round(dot(u) / texel) * texel;
        const cz = dot(d);
        for (let i = 0; i < 3; i++) {
            shadowMatrix[i * 4] = r[i] / SHADOW_RADIUS;
            shadowMatrix[i * 4 + 1] = u[i] / SHADOW_RADIUS;
            shadowMatrix[i * 4 + 2] = d[i] / SHADOW_DEPTH;
            shadowMatrix[i * 4 + 3] = 0;
        }
        shadowMatrix[12] = -cx / SHADOW_RADIUS;
        shadowMatrix[13] = -cy / SHADOW_RADIUS;
        shadowMatrix[14] = -cz / SHADOW_DEPTH;
        shadowMatrix[15] = 1;
    }

    // ── Batches ─────────────────────────────────────────────────────────────
    // A town is some fifteen hundred pieces (legs, wheels, leaves) made of a few dozen meshes.
    // One order each is what a phone cannot take, so solid pieces wait here, grouped by mesh,
    // and every group is a single order. They are opaque: the depth buffer puts them in order.
    // Whatever is see-through, textured or without light makes the waiting ones go first.
    const MANY = 16, CAST = 12;       // numbers per copy: matrix and colour; matrix
    const waiting = [], casting = [];
    let many = null, manyFull = null, manyLite = null, stream = null, lightsOf = null;
    const list = (size) => ({ geo: null, n: 0, size, quiet: false, data: new Float32Array(size * 8) });
    const room = (b) => { if ((b.n + 1) * b.size > b.data.length) { const d = new Float32Array(b.data.length * 2); d.set(b.data); b.data = d; } return b.n++ * b.size; };
    const rows = (d, i, m) => { d[i] = m[0]; d[i + 1] = m[4]; d[i + 2] = m[8]; d[i + 3] = m[12]; d[i + 4] = m[1]; d[i + 5] = m[5]; d[i + 6] = m[9]; d[i + 7] = m[13]; d[i + 8] = m[2]; d[i + 9] = m[6]; d[i + 10] = m[10]; d[i + 11] = m[14]; };

    /** What a mesh needs to be drawn by the dozen: its reach and its own set of pointers. */
    function prepare(geo) {
        if (geo.agReach === undefined) {
            let far = 0;
            geo.model.vertices.forEach((v) => { far = Math.max(far, v.x * v.x + v.y * v.y + v.z * v.z); });
            geo.agReach = Math.sqrt(far);
        }
        shader.useProgram();
        R.retainedMode.buffers.fill.forEach((b) => b._prepareBuffer(geo, shader));      // p5 fills the buffers
        const vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        [[0, geo.vertexBuffer, 3], [1, geo.normalBuffer, 3], [2, geo.model.vertexColors.length ? geo.colorBuffer : null, 4], [7, geo.uvBuffer, 2]].forEach(([at, buffer, size]) => {
            if (!buffer) return;
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
            gl.enableVertexAttribArray(at);
            gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
        });
        [3, 4, 5, 6].forEach((at) => { gl.enableVertexAttribArray(at); gl.vertexAttribDivisor(at, 1); });
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, geo.indexBuffer || null);
        gl.bindVertexArray(null);
        geo.agVao = vao;
    }

    function drawLists(lists, count) {
        let total = 0;
        for (let i = 0; i < count; i++) total += lists[i].n * lists[i].size;
        if (!stream) stream = { buffer: gl.createBuffer(), data: new Float32Array(8192) };
        if (stream.data.length < total) stream.data = new Float32Array(total * 2);
        for (let i = 0, at = 0; i < count; i++) { const b = lists[i], n = b.n * b.size; stream.data.set(n === b.data.length ? b.data : b.data.subarray(0, n), at); at += n; }
        gl.bindBuffer(gl.ARRAY_BUFFER, stream.buffer);
        gl.bufferData(gl.ARRAY_BUFFER, stream.data.subarray(0, total), gl.STREAM_DRAW);
        for (let i = 0, at = 0; i < count; i++) {
            const b = lists[i], g = b.geo, stride = b.size * 4;
            gl.bindVertexArray(g.agVao);
            gl.bindBuffer(gl.ARRAY_BUFFER, stream.buffer);
            for (let k = 0; k < 3; k++) gl.vertexAttribPointer(3 + k, 4, gl.FLOAT, false, stride, at + k * 16);
            gl.vertexAttribPointer(6, 4, gl.FLOAT, false, stride, b.size === MANY ? at + 48 : at);
            if (g.indexBuffer) gl.drawElementsInstanced(gl.TRIANGLES, g.vertexCount, g.indexBufferType || gl.UNSIGNED_SHORT, 0, b.n);
            else gl.drawArraysInstanced(gl.TRIANGLES, 0, g.vertexCount, b.n);
            at += b.n * stride;
        }
        gl.bindVertexArray(null);
    }

    let waitingCount = 0, gridding = false;
    /** Everything that waits is drawn now. */
    function flush() {
        if (!waitingCount) return;
        const count = waitingCount;
        waitingCount = 0;
        if (!uploaded) uploadFrame();
        gl.useProgram(many.p);
        setFrame(many.u);
        const L = lightsOf, u = many.u;
        gl.uniformMatrix4fv(u.uProjectionMatrix, false, R.uPMatrix.mat4);
        gl.uniform1i(u.uAmbientLightCount, L.ambient.length / 3);
        if (L.ambient.length) gl.uniform3fv(u.uAmbientColor, L.ambient);
        gl.uniform1i(u.uDirectionalLightCount, L.way.length / 3);
        if (L.way.length) { gl.uniform3fv(u.uLightingDirection, L.way); gl.uniform3fv(u.uDirectionalDiffuseColors, L.sun); }
        if (u.uPointLightCount) { gl.uniform1i(u.uPointLightCount, L.at.length / 3); if (L.at.length) { gl.uniform3fv(u.uPointLightLocation, L.at); gl.uniform3fv(u.uPointLightDiffuseColors, L.point); } }
        gl.disable(gl.BLEND);
        gl.depthMask(true);
        R._isBlending = false;
        // The ground goes last: most of it is already hidden behind something.
        const order = waiting.slice(0, count).sort((a, b) => a.quiet - b.quiet);
        drawLists(order, count);
        for (let i = 0; i < count; i++) { waiting[i].geo.agWait = null; waiting[i].geo = null; waiting[i].n = 0; }
        R._curShader = null;
    }

    /** A solid piece waits for its group. false: p5 has to draw it. */
    function wait(id) {
        const geo = R.retainedMode.geometry[id], c = R.curFillColor;
        if (!many || gridding || gone > 0.001 || !geo || !R._enableLighting || !R._doFill || R._tex || R._useNormalMaterial || R._useSpecularMaterial || R.userFillShader || R.geometryBuilder || R._isErasing
            || R.curBlendMode !== 'source-over' || c[3] < 1 || (R._doStroke && geo.lineVertexCount > 0) || !geo.vertexCount) return false;
        const L = lightsOf;
        if (!L || L.ambient !== R.ambientLightColors || L.way !== R.directionalLightDirections || L.at !== R.pointLightPositions) {
            flush();
            lightsOf = { ambient: R.ambientLightColors, way: R.directionalLightDirections, sun: R.directionalLightDiffuseColors, at: R.pointLightPositions, point: R.pointLightDiffuseColors };
        }
        if (!geo.agVao) prepare(geo);
        const m = R.uMVMatrix.mat4;
        if (!seen(m, geo.agReach)) return true;
        let b = geo.agWait;
        if (!b || b.quiet !== quiet) {
            b = waiting[waitingCount] || (waiting[waitingCount] = list(MANY));
            waitingCount++;
            b.geo = geo; b.n = 0; b.quiet = quiet; geo.agWait = b;
        }
        const i = room(b), d = b.data;
        rows(d, i, m);
        d[i + 12] = c[0]; d[i + 13] = c[1]; d[i + 14] = c[2]; d[i + 15] = geo.model.vertexColors.length ? -1 : 1;
        return true;
    }

    /** Is any of it inside the picture? */
    function seen(m, reach) {
        const s = Math.sqrt(Math.max(m[0] * m[0] + m[1] * m[1] + m[2] * m[2], m[4] * m[4] + m[5] * m[5] + m[6] * m[6], m[8] * m[8] + m[9] * m[9] + m[10] * m[10])) * reach;
        const p = R.uPMatrix.mat4, x = m[12], y = m[13], z = m[14];
        if (z - s > 0) return false;
        const a = Math.abs(p[0]), b = Math.abs(p[5]), sx = p[0] < 0 ? -1 : 1, sy = p[5] < 0 ? -1 : 1;
        // Side planes of the lens: |x a + z shift| <= -z
        const cx = x * a + z * p[8] * sx, cy = y * b + z * p[9] * sy, rx = s * Math.sqrt(a * a + (1 + Math.abs(p[8])) ** 2), ry = s * Math.sqrt(b * b + (1 + Math.abs(p[9])) ** 2);
        return Math.abs(cx) <= -z + rx && Math.abs(cy) <= -z + ry;
    }

    /** This piece will throw a shadow at the end of the frame. */
    function cast(id) {
        const geo = R.retainedMode.geometry[id];
        if (!geo || !geo.vertexCount) return;
        if (!geo.agVao) prepare(geo);
        let b = geo.agCast;
        if (!b) { b = casting[casterCount] || (casting[casterCount] = list(CAST)); casterCount++; b.geo = geo; b.n = 0; geo.agCast = b; }
        const i = room(b);
        rows(b.data, i, R.uMVMatrix.mat4);
    }
    const forget = () => { for (let i = 0; i < casterCount; i++) { if (casting[i].geo) casting[i].geo.agCast = null; casting[i].geo = null; casting[i].n = 0; } casterCount = 0; };

    function renderShadowMap() {
        updateShadowMatrix();
        multiply(tmpA, shadowMatrix, invView);
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadowFbo);
        gl.viewport(0, 0, shadowSize, shadowSize);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.5, 2);
        gl.useProgram(depth.p);
        gl.uniformMatrix4fv(depth.u.uMatrix, false, tmpA);
        drawLists(casting, casterCount);
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, R.canvas.width, R.canvas.height);
        R._curShader = null;
        shadowReady = true;
    }

    // Per-frame uniforms, sent the first time a lit object is drawn (by then the
    // game has positioned its camera).
    function uploadFrame() {
        uploaded = true;
        readCamera();
        shader.useProgram();
        setFrame(shader.agUniforms);
        gl.activeTexture(gl.TEXTURE0 + SHADOW_UNIT);
        gl.bindTexture(gl.TEXTURE_2D, shadowTex);
        gl.activeTexture(gl.TEXTURE0);
    }

    function setFrame(u) {
        setSky(u);
        gl.uniformMatrix4fv(u.uShadowMatrix, false, shadowMatrix);
        gl.uniform1f(u.uShadowOn, shadowsOn && shadowReady && gone < 0.3 ? 1 : 0);
        gl.uniform1f(u.uGone, gone);
        gl.uniform3fv(u.uKeep, keep);
        gl.uniform1f(u.uGrid, 0);
        gl.uniform1f(u.uFogDistance, fogDistance);
        if (u.uTime) gl.uniform1f(u.uTime, performance.now() / 1000 % 3600);
        if (u.uNeon) gl.uniform1f(u.uNeon, neon);
        setLamps(u);
    }

    function setLamps(u) {
        if (!u.uLamps) return;
        gl.uniform1i(u.uLamps, lampCount);
        if (lampCount) { gl.uniform4fv(u['uLamp[0]'], lampAt); gl.uniform3fv(u['uLampColor[0]'], lampColor); }
    }

    const defined = (src) => src.replace('#version 300 es', `#version 300 es\n#define LAMPS ${LAMPS}${RICH ? '\n#define RICH' : ''}`);

    // ── The glow around what shines ─────────────────────────────────────────
    // The finished picture is copied, its bright colours are spread twice (a tight halo and a
    // wide one) at a quarter and a sixteenth of the size, and everything goes back together.
    const PICK_FRAG = `#version 300 es
precision highp float;
in vec2 vNdc; out vec4 o; uniform sampler2D uFrom; uniform vec2 uStep; uniform int uWhat;
void main() {
    vec2 p = vNdc * 0.5 + 0.5;
    if (uWhat == 0) {                       // only colours that are bright: a white wall in the sun is not a lamp
        vec3 c = (texture(uFrom, p + uStep).rgb + texture(uFrom, p - uStep).rgb + texture(uFrom, p + uStep * vec2(1, -1)).rgb + texture(uFrom, p - uStep * vec2(1, -1)).rgb) * 0.25;
        float top = max(c.r, max(c.g, c.b)), low = min(c.r, min(c.g, c.b));
        o = vec4(c * smoothstep(0.88, 1.0, top) * mix(0.05, 1.0, smoothstep(0.25, 0.75, top - low)), 1.0);
    } else {
        o = texture(uFrom, p) * 0.227;
        o += (texture(uFrom, p + uStep * 1.385) + texture(uFrom, p - uStep * 1.385)) * 0.316;
        o += (texture(uFrom, p + uStep * 3.231) + texture(uFrom, p - uStep * 3.231)) * 0.0703;
    }
}`;
    const JOIN_FRAG = `#version 300 es
precision highp float;
in vec2 vNdc; out vec4 o; uniform sampler2D uFrom; uniform sampler2D uTight; uniform sampler2D uWide;
void main() {
    vec2 p = vNdc * 0.5 + 0.5;
    vec3 c = texture(uFrom, p).rgb, g = texture(uTight, p).rgb * 0.42 + texture(uWide, p).rgb * 0.62;
    c = 1.0 - (1.0 - c) * (1.0 - clamp(g, 0.0, 0.9));
    float l = dot(c, vec3(0.3, 0.59, 0.11));
    c = mix(c, c * mix(vec3(0.95, 0.97, 1.07), vec3(1.04, 1.0, 0.95), smoothstep(0.1, 0.8, l)), 0.8);      // cool in the shade, warm in the light
    c *= 1.0 - 0.17 * smoothstep(0.55, 1.5, length(vNdc));
    o = vec4(c, 1.0);
}`;
    function makeGlow() {
        const pick = program(SCREEN_VERT, PICK_FRAG, ['uFrom', 'uStep', 'uWhat']), join = program(SCREEN_VERT, JOIN_FRAG, ['uFrom', 'uTight', 'uWide']);
        const board = () => {
            const t = gl.createTexture(), f = gl.createFramebuffer();
            return { t, f, size(w, h) {
                this.w = w; this.h = h; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
                [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
                gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
            } };
        };
        const all = board(), a = board(), b = board(), c = board(), d = board();
        let W = 0, H = 0, tried = false;
        const pass = (to, from, x, y, what) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to.f); gl.viewport(0, 0, to.w, to.h); gl.bindTexture(gl.TEXTURE_2D, from.t); gl.uniform2f(pick.u.uStep, x, y); gl.uniform1i(pick.u.uWhat, what); gl.drawArrays(gl.TRIANGLES, 0, 3); };
        return () => {
            const w = R.canvas.width, h = R.canvas.height, at = SHADOW_UNIT + 1;
            gl.activeTexture(gl.TEXTURE0 + at);
            if (w !== W || h !== H) { W = w; H = h; all.size(w, h); [a, b].forEach((q) => q.size(Math.max(1, w >> 2), Math.max(1, h >> 2))); [c, d].forEach((q) => q.size(Math.max(1, w >> 4), Math.max(1, h >> 4))); }
            gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, all.f);
            if (!tried) while (gl.getError()) { /* not ours */ }
            gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
            if (!tried) { tried = true; if (gl.getError()) glowOn = false; }
            if (glowOn) {
                gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false); gl.bindVertexArray(vaoScreen);
                gl.useProgram(pick.p); gl.uniform1i(pick.u.uFrom, at);
                pass(a, all, 1 / w, 1 / h, 0); pass(b, a, 1 / a.w, 0, 1); pass(a, b, 0, 1 / a.h, 1);
                pass(c, a, 1 / c.w, 0, 1); pass(d, c, 0, 1 / c.h, 1); pass(c, d, 2 / c.w, 0, 1); pass(d, c, 0, 2 / c.h, 1);
                gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
                gl.useProgram(join.p); [[all, 'uFrom'], [a, 'uTight'], [d, 'uWide']].forEach(([q, n], i) => { gl.activeTexture(gl.TEXTURE0 + at + i); gl.bindTexture(gl.TEXTURE_2D, q.t); gl.uniform1i(join.u[n], at + i); });
                gl.drawArrays(gl.TRIANGLES, 0, 3);
                gl.bindVertexArray(null); gl.depthMask(true); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
            }
            gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h);
            gl.activeTexture(gl.TEXTURE0);
            R._curShader = null;
        };
    }

    const FRAME = SKY_NAMES.concat('uShadowMatrix', 'uShadowMap', 'uShadowOn', 'uFogDistance', 'uGone', 'uKeep', 'uGrid', 'uLamps', 'uLamp[0]', 'uLampColor[0]', 'uTime', 'uNeon');
    function manyShader(frag) {
        const s = program(MANY_VERT, frag.replace('#version 300 es', '#version 300 es\n#define MANY'), FRAME.concat('uProjectionMatrix', 'uAmbientLightCount', 'uAmbientColor', 'uDirectionalLightCount', 'uLightingDirection', 'uDirectionalDiffuseColors', 'uPointLightCount', 'uPointLightLocation', 'uPointLightDiffuseColors'));
        gl.useProgram(s.p);
        gl.uniform1i(s.u.uShadowMap, SHADOW_UNIT);
        R._curShader = null;
        return s;
    }

    function lightShader(frag) {
        const s = new p5.Shader(R, VERT, frag);
        s.init();
        s.agUniforms = {};
        FRAME.forEach((n) => {
            s.agUniforms[n] = gl.getUniformLocation(s._glProgram, n);
        });
        R._curShader = null;
        s.useProgram();
        gl.uniform1i(s.agUniforms.uShadowMap, SHADOW_UNIT);
        return s;
    }

    // In p5 a glow stays on for everything drawn after it, frame after frame, until
    // the whole picture is white. Here a new colour starts without any.
    function glowEnds(r) {
        const fill = r.fill;
        r.fill = function () {
            this.curEmissiveColor = [0, 0, 0, 0];
            this._useEmissiveMaterial = false;
            this._hasSetAmbient = false;
            return fill.apply(this, arguments);
        };
    }

    return {
        ready: false,

        install(renderer) {
            if (renderer && renderer.GL) glowEnds(renderer);
            if (!renderer || typeof WebGL2RenderingContext === 'undefined' || !(renderer.GL instanceof WebGL2RenderingContext)) return false;
            R = renderer;
            gl = R.GL;
            try {
                if (RICH && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192) shadowSize = 4096;
                sky = program(SCREEN_VERT, defined(SKY_FRAG), SKY_NAMES.concat('uTanFov', 'uShift', 'uTime', 'uDay'));
                flash = program(SCREEN_VERT, FLASH_FRAG, ['uColor']);
                depth = program(DEPTH_VERT, DEPTH_FRAG, ['uMatrix']);
                vaoScreen = gl.createVertexArray();
                createShadowMap();

                shader = full = lightShader(defined(FRAG));
                many = manyFull = manyShader(defined(FRAG));
                if (RICH) try { glow = makeGlow(); } catch (e) { console.warn('[WorldLight] no glow:', e.message); }
            } catch (e) {
                console.warn('[WorldLight] disabled, using p5 lighting:', e.message);
                R._curShader = null;
                return false;
            }

            const p5LightShader = R._getLightShader;
            R._getLightShader = function () {
                if (!recording) return p5LightShader.call(this);
                if (!uploaded) uploadFrame();
                return shader;
            };
            const p5DrawBuffers = R.drawBuffers;
            R.drawBuffers = function (id) {
                if (!recording) return p5DrawBuffers.call(this, id);
                if (shadowsOn && !quiet && this._enableLighting && this._doFill && !this._tex && this.curFillColor[3] > 0.9) cast(id);
                if (wait(id)) return this;
                flush();
                return p5DrawBuffers.call(this, id);
            };
            // Shapes made point by point do not pass through there.
            const p5EndShape = R.endShape;
            R.endShape = function (...a) { if (recording) flush(); return p5EndShape.apply(this, a); };
            const p5Free = R._freeBuffers;
            R._freeBuffers = function (id) {
                const geo = this.retainedMode.geometry[id];
                if (geo && geo.agVao) {
                    if (geo.agWait) flush();
                    if (geo.agCast) { geo.agCast.geo = null; geo.agCast.n = 0; }
                    gl.deleteVertexArray(geo.agVao); geo.agVao = null;
                }
                return p5Free.call(this, id);
            };
            this.ready = true;
            return true;
        },

        begin() {
            if (!this.ready) return;
            recording = true;
            uploaded = false;
            lightsOf = null;
            forget();
            gone = 0;
            lampCount = 0;
        },

        end() {
            if (!recording) return;
            flush();
            recording = false;
            const d = R.directionalLightDirections, c = R.directionalLightDiffuseColors;
            if (d.length >= 3) {
                const len = Math.hypot(d[0], d[1], d[2]) || 1;
                for (let i = 0; i < 3; i++) { sunDir[i] = d[i] / len; sunColor[i] = c[i]; }
            }
            if (shadowsOn && casterCount) renderShadowMap();
            if (glow && glowOn && enabled) glow();
        },

        /** Sky for this frame; also sets the fog colour. Colours are [r,g,b] 0-255. */
        sky(top, bottom) {
            flush();
            for (let i = 0; i < 3; i++) { skyTop[i] = top[i] / 255; skyBottom[i] = bottom[i] / 255; }
            readCamera();
            const proj = R.uPMatrix.mat4;
            gl.useProgram(sky.p);
            setSky(sky.u);
            // p5's projection flips Y, so keep the signs.
            gl.uniform2f(sky.u.uTanFov, 1 / proj[0], 1 / proj[5]);
            gl.uniform2f(sky.u.uShift, proj[8], proj[9]);
            gl.uniform1f(sky.u.uTime, performance.now() / 1000 % 3600);
            gl.uniform1f(sky.u.uDay, day);
            gl.disable(gl.BLEND);
            drawScreen();
            gl.enable(gl.BLEND);
        },

        flash(r, g, b, alpha) {
            flush();
            gl.useProgram(flash.p);
            gl.uniform4f(flash.u.uColor, r / 255, g / 255, b / 255, Math.min(1, alpha / 255));
            gl.enable(gl.BLEND);
            gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            drawScreen();
        },

        /** Part of the world that has dissolved, 0 to 1. `at`: who stays. */
        setGone(k, at) {
            flush();
            gone = k;
            if (at) keep = [at.x, at.y || 0, at.z];
            if (uploaded) { shader.useProgram(); gl.uniform1f(shader.agUniforms.uGone, gone); gl.uniform1f(shader.agUniforms.uShadowOn, shadowsOn && shadowReady && gone < 0.3 ? 1 : 0); }
        },
        /** The endless floor of the studios. `y`: its height. */
        grid(at = { x: 0, y: 0, z: 0 }) {
            if (!recording) return false;
            flush();
            const was = quiet;
            quiet = true;
            keep = [at.x, at.y || 0, at.z];
            push(); noStroke(); if (AGEdition.on) fill(38, 18, 66); else fill(40, 44, 58); ambientLight(255);
            shader.useProgram();
            if (!uploaded) uploadFrame();
            gl.uniform1f(shader.agUniforms.uGrid, 1); gl.uniform3fv(shader.agUniforms.uKeep, keep);
            gridding = true;
            translate(at.x, keep[1] + 1.5, at.z); rotateX(Math.PI / 2); plane(24000, 24000);
            gridding = false;
            pop();
            shader.useProgram();
            gl.uniform1f(shader.agUniforms.uGrid, 0);
            quiet = was;
            return true;
        },
        /** Before changing the camera, the lens or the depth buffer by hand. */
        flush(renderer = R) { if (recording && renderer === R) flush(); },
        /** While on, what is drawn casts no shadow (the ground, far things). */
        quiet(on) { quiet = !!on; },
        /** Up to `lampsMax` lights of this frame: [{ x, y, z, reach, c: [r, g, b] }], 1 is a good lamp. */
        lamps(list) {
            flush();
            lampCount = Math.min(LAMPS, list.length);
            for (let i = 0; i < lampCount; i++) { const l = list[i]; lampAt.set([l.x, l.y, l.z, l.reach], i * 4); lampColor.set(l.c, i * 3); }
            if (uploaded) { shader.useProgram(); setLamps(shader.agUniforms); }
        },
        lampsMax: LAMPS,
        /** Materials, glow and close-up detail, on a computer that can. */
        get rich() { return RICH && this.lit; },
        /** How late it is: `on`, the signs and the windows; `sun`, what is left of the day. Both 0 to 1. */
        hour(on, sun) { neon = on; day = sun; },
        /** The glow around the lights, the first thing to go when the machine is slow. */
        setGlow(on) { if (glowOn === !!on || !glow) return false; glowOn = !!on; },
        /** Distance at which things start melting into the sky. */
        setFog(distance) { if (distance !== fogDistance) flush(); fogDistance = distance; },
        setShadows(on) { shadowsOn = !!on; if (!on) shadowReady = false; },
        /** true = the light version: same colours, no shine, rim or lamps. */
        setLite(on) {
            if (!this.ready) return;
            flush();
            if (on && !lite) { const frag = FRAG.replace('#version 300 es', `#version 300 es\n#define LITE\n#define LAMPS ${LAMPS}`); lite = lightShader(frag); manyLite = manyShader(frag); }
            shader = on ? lite : full;
            many = on ? manyLite : manyFull;
            enabled = !on;
        },
        /** There is power for extra lights (not on the slowest machines). */
        get lit() { return this.ready && enabled; },
        stats() { return { ready: this.ready, casters: casterCount, enabled, shadowsOn }; }
    };
})();

if (typeof window !== 'undefined') window.AGWorld = AGWorld;
