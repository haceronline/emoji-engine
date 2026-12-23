// src/graphics/Look.js
// Faces and hats, shared by every skin (the classic body and the mannequin) and
// by the people in CINEMATIC.
//
// Both draw in "head space": the origin is the centre of the head, x to its
// right on screen, y down, z out of the face. A head is an ellipsoid with radii
// [rx, ry, rz], so features sit on the skin whatever its shape.

const AGLook = (function () {
    'use strict';

    // Eyes and mouth are built from two marks: a dot, and a stroke that bends.
    //   dot: [x, y, size]          arc: [x, y, width, curve]  curve > 0 smiles
    // Units: a head is 30 across the radius. `f` holds the sliders of ME.
    const EXPRESSIONS = {
        none:      { icon: '⚪', name: 'Blank', marks: () => [] },
        Geometric: { icon: '🙂', name: 'Classic', marks: (f) => [...eyes(f), mouth(f, f.smile * 10)] },
        happy:     { icon: '😄', name: 'Happy', marks: (f) => [...lids(f, 5), mouth(f, 9, 1.25)] },
        wink:      { icon: '😉', name: 'Wink', marks: (f) => [eyes(f)[0], lids(f, 3)[1], mouth(f, 6)] },
        cool:      { icon: '😎', name: 'Visor', marks: (f) => [{ visor: true }, mouth(f, 4, 0.8)] },
        wow:       { icon: '😮', name: 'Wow', marks: (f) => [...eyes(f, 1.25), { dot: [0, f.mouthY + 2, f.mouthWidth * 0.4], ink: 'mouth' }] },
        angry:     { icon: '😠', name: 'Angry', marks: (f) => [...eyes(f), ...brows(f), mouth(f, -5)] },
        sleepy:    { icon: '😴', name: 'Sleepy', marks: (f) => [...lids(f, -3), { dot: [0, f.mouthY + 1, 2.6], ink: 'mouth' }] }
    };

    const eyes = (f, k = 1) => [-1, 1].map((s) => ({ dot: [s * f.eyeSpacing, f.eyeHeight, f.eyeSize * k] }));
    const lids = (f, curve) => [-1, 1].map((s) => ({ arc: [s * f.eyeSpacing, f.eyeHeight, f.eyeSize * 2.6, -curve], r: Math.max(1.3, f.eyeSize * 0.3) }));
    const brows = (f) => [-1, 1].map((s) => ({ line: [s * (f.eyeSpacing - f.eyeSize), f.eyeHeight - f.eyeSize - 1, s * (f.eyeSpacing + f.eyeSize), f.eyeHeight - f.eyeSize - 6] }));
    const mouth = (f, curve, k = 1) => ({ arc: [0, f.mouthY, f.mouthWidth * k * 1.3, curve], ink: 'mouth' });

    /** Draw a face on a head with radii r = [rx, ry, rz]. */
    function face(f, r) {
        if (!f || f.style === 'none') return;
        const u = r[0] / 30;                       // face units → this head
        noStroke();
        if (f.style === 'Emoji') { emoji(f.emoji, r); return; }
        const look = EXPRESSIONS[f.style] || EXPRESSIONS.Geometric;

        // The point of the skin under (x, y).
        const skin = (x, y) => {
            const px = Math.max(-r[0] * 0.92, Math.min(r[0] * 0.92, x * u)), py = Math.max(-r[1] * 0.92, Math.min(r[1] * 0.92, y * u));
            return [px, py, r[2] * Math.sqrt(Math.max(0.04, 1 - (px / r[0]) ** 2 - (py / r[1]) ** 2))];
        };
        const press = (x, y, size) => {
            const [px, py, pz] = skin(x, y);
            push();
            translate(px, py, pz);
            rotateY(Math.asin(px / r[0]) * 0.9);
            scale(1, 1, 0.45);
            sphere(size * u, 14, 10);
            pop();
        };
        const draw = (points, size) => {
            if (typeof AGShapes === 'undefined') { points.forEach(([x, y]) => press(x, y, size)); return; }
            AGShapes.draw({ shape: 'tube', p: points.map(([x, y]) => skin(x, y).map((v) => Math.round(v * 10) / 10)), t: Math.round(size * u * 100) / 100 });
        };
        look.marks(f).forEach((m) => {
            const color = m.ink === 'mouth' ? f.mouthColor : f.eyeColor;
            fill(color); ambientMaterial(color);
            if (m.dot) press(...m.dot);
            else if (m.arc) {
                const [x, y, w, curve] = m.arc;
                draw([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const t = i / 4 - 1; return [x + t * w / 2, y - t * t * curve + curve * 0.4]; }), m.r || f.mouthHeight * 0.55);
            } else if (m.line) {
                const [x1, y1, x2, y2] = m.line;
                draw([0, 1, 2, 3].map((i) => [x1 + (x2 - x1) * i / 3, y1 + (y2 - y1) * i / 3]), 1.5);
            } else if (m.visor) {
                push();
                translate(0, f.eyeHeight * u, 0);
                scale(r[0] * 1.03, Math.max(5, f.eyeSize * 1.9) * u, r[2] * 1.05);
                sphere(1, 24, 12);
                pop();
            }
        });
    }

    // One picture per emoji for the whole page: textures are expensive to make.
    const pictures = {};
    function emoji(char, r) {
        let g = pictures[char];
        if (!g) {
            g = pictures[char] = createGraphics(256, 256);
            g.textAlign(CENTER, CENTER);
            g.textSize(200);
            g.text(char, 128, 138);
        }
        push();
        translate(0, 0, r[2] + 1);
        texture(g);
        plane(r[0] * 2.35, r[0] * 2.35);
        pop();
    }

    // ── Hats ────────────────────────────────────────────────────────────────
    const HATS = {
        none: { icon: '🙂', name: 'None' },
        hair: { icon: '💇', name: 'Hair' },
        cap: { icon: '🧢', name: 'Cap' },
        beanie: { icon: '🧶', name: 'Beanie' },
        headphones: { icon: '🎧', name: 'Headphones' },
        wizard: { icon: '🧙', name: 'Wizard' },
        magician: { icon: '🎩', name: 'Top hat' },
        cowboy: { icon: '🤠', name: 'Cowboy hat' },
        crown: { icon: '👑', name: 'Crown' }
    };

    // The upper part of a head, `out` thicker than the skin, from height `from` up
    // (from = 0 is the middle of the head, 1 its top).
    const domes = {};
    function dome(r, out, from) {
        const key = from.toFixed(2);
        domes[key] = domes[key] || {
            shape: 'lathe', n: 24, smooth: true,
            p: [[0, from], ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = Math.asin(from) + (Math.PI / 2 - Math.asin(from)) * i / 8; return [Math.max(0, Math.cos(a)), Math.sin(a)]; })]
        };
        push();
        translate(0, -r[1] * out * (1 + from) / 2, 0);
        scale(r[0] * out, r[1] * out, r[2] * out);
        AGShapes.draw(domes[key]);
        pop();
    }

    const disc = (y, rx, h, rz = rx) => { push(); translate(0, y, 0); scale(1, 1, rz / rx); cylinder(rx, h, 24, 1); pop(); };

    /** Draw a hat on a head with radii r. acc = { type, color, secondaryColor }. */
    function hat(acc, r) {
        if (!acc || !HATS[acc.type] || acc.type === 'none' || typeof AGShapes === 'undefined') return;
        const [rx, ry, rz] = r;
        const ink = (c) => { fill(c); ambientMaterial(c); };
        noStroke();
        push();
        ink(acc.color);
        if (acc.type === 'hair') {
            push(); rotateX(0.42); dome(r, 1.1, 0.12); pop();
            push(); translate(0, -ry * 0.25, -rz * 0.35); scale(rx * 1.06, ry * 0.85, rz * 0.8); sphere(1, 20, 14); pop();
        } else if (acc.type === 'cap') {
            dome(r, 1.09, 0.28);
            push(); translate(0, -ry * 0.33, rz * 0.98); rotateX(0.12); scale(rx * 0.92, ry * 0.06, rz * 0.78); cylinder(1, 1, 24, 1); pop();
            ink(acc.secondaryColor);
            push(); translate(0, -ry * 1.09, 0); sphere(rx * 0.13, 10, 8); pop();
        } else if (acc.type === 'beanie') {
            dome([rx, ry * 1.12, rz], 1.1, 0.2);
            ink(acc.secondaryColor);
            disc(-ry * 0.36, rx * 1.1, ry * 0.3, rz * 1.1);
            push(); translate(0, -ry * 1.36, 0); sphere(rx * 0.3, 14, 10); pop();
        } else if (acc.type === 'headphones') {
            push(); translate(0, -ry * 0.02, 0); scale(1, ry / rx, 1); AGShapes.draw({ shape: 'torus', r: 1, t: 0.09, n: 28 }); pop();
        } else if (acc.type === 'wizard') {
            disc(-ry * 0.55, rx * 1.65, ry * 0.08);
            push(); translate(0, -ry * 1.7, 0); rotateX(PI); cone(rx * 0.98, ry * 2.3, 24, 1); pop();
            ink(acc.secondaryColor);
            disc(-ry * 0.68, rx * 0.99, ry * 0.2);
        } else if (acc.type === 'magician') {
            disc(-ry * 0.6, rx * 1.5, ry * 0.08);
            disc(-ry * 1.45, rx * 0.95, ry * 1.7);
            ink(acc.secondaryColor);
            disc(-ry * 0.78, rx * 0.97, ry * 0.26);
        } else if (acc.type === 'cowboy') {
            push(); translate(0, -ry * 0.5, 0);
            [-1, 1].forEach((s) => { push(); rotateZ(s * -0.2); translate(s * rx * 0.72, -ry * 0.02, 0); scale(rx * 1.02, ry * 0.07, rz * 1.35); sphere(1, 20, 10); pop(); });
            pop();
            push(); translate(0, -ry * 0.98, 0); scale(rx * 0.92, ry * 0.66, rz * 0.98); sphere(1, 20, 14); pop();
            [-1, 1].forEach((s) => { push(); translate(s * rx * 0.36, -ry * 1.4, 0); scale(rx * 0.42, ry * 0.3, rz * 0.8); sphere(1, 14, 10); pop(); });
            ink(acc.secondaryColor);
            disc(-ry * 0.66, rx * 0.96, ry * 0.14, rz * 1.02);
        } else if (acc.type === 'crown') {
            ink('#ffc83d');
            disc(-ry * 0.82, rx * 0.8, ry * 0.3);
            for (let i = 0; i < 6; i++) {
                const a = i / 6 * TWO_PI;
                push(); translate(Math.sin(a) * rx * 0.7, -ry * 1.12, Math.cos(a) * rx * 0.7);
                push(); rotateX(PI); cone(rx * 0.2, ry * 0.42, 8, 1); pop();
                translate(0, -ry * 0.24, 0); sphere(rx * 0.09, 8, 6);
                pop();
            }
        }
        pop();
        if (acc.type === 'headphones') {
            // The band is a half ring: the lower half hides inside the ear cups' line.
            push(); noStroke();
            [-1, 1].forEach((s) => {
                ink(acc.color);
                push(); translate(s * rx * 1.05, 0, 0); rotateZ(HALF_PI); cylinder(rx * 0.42, rx * 0.3, 20, 1); pop();
                ink(acc.secondaryColor);
                push(); translate(s * rx * 1.22, 0, 0); rotateZ(HALF_PI); cylinder(rx * 0.26, rx * 0.06, 20, 1); pop();
            });
            pop();
        }
    }

    return {
        EXPRESSIONS, HATS, face, hat,
        /** How the player looks, in the terms Mannequin.draw understands. */
        style(config) {
            const c = config.colors;
            return { skin: c.head, top: c.body, legs: c.limb, shoes: c.shoes || c.limb, build: config.meta.build, face: config.face, hat: config.accessories };
        }
    };
})();

if (typeof window !== 'undefined') window.AGLook = AGLook;
