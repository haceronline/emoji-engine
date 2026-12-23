// src/caballo/Fauna.js
// Who lives in MUNDO CABALLO. The kinds of beborrones come from the show BBOLIVE;
// what each one looks like is our own drawing. The two bosses are cartoons made
// from their nicknames, a rubbish container and a golden mask: they are nobody.
//
//   Fauna.draw('rombo', t, { run: strides })     at the origin, facing +z
//   Fauna.dompe(boss, t)  Fauna.cara(boss, t)

(function () {
    'use strict';
    if (typeof WalkerGame === 'undefined') return;

    const GOLD = AGEdition.GOLD, { sin, cos, abs, max, floor } = Math;
    const ink = (c, glow) => { fill(c); ambientMaterial(c); if (glow) emissiveMaterial(c); };
    const egg = (x, y, z, rx, ry = rx, rz = rx) => { push(); translate(x, y, z); scale(rx, ry, rz); sphere(1, 16, 12); pop(); };
    const slab = (x, y, z, w, h, d, r = 5) => { push(); translate(x, y, z); AGShapes.draw({ shape: 'round', w, h, d, r }); pop(); };
    const look = (style) => ({ ...CONFIG.factory.face, style, eyeColor: style === 'cool' ? '#0c0c10' : CONFIG.factory.face.eyeColor });
    const FACE = { happy: look('happy'), cool: look('cool'), wink: look('wink'), plain: look('Geometric') };
    const face = (style, y, z, r, flat = r) => { push(); translate(0, y, z); AGLook.face(FACE[style], [r, r, flat]); pop(); };
    /** Two feet that walk under something with no legs of its own. */
    const feet = (step, color, wide = 16) => [-1, 1].forEach((s) => { const a = sin(step * 6.28 + (s > 0 ? 3.14 : 0)); ink(color); egg(s * wide, -7 - max(0, a) * 12, a * 16, 11, 7, 16); });
    const glove = (x, y, z) => { ink('#ffffff'); egg(x, y, z, 10); };

    const CEPAS = {
        caballo: { icon: '🐴', name: 'Caballo ligero', color: GOLD },
        rino: { icon: '🦏', name: 'Rinoceronte', color: '#a7b0c4' },
        rombo: { icon: '🔷', name: 'Rombo', color: '#38a9ff' },
        eje: { icon: '📐', name: 'Eje', color: '#3ddc84' },
        axis: { icon: '🪐', name: 'Axis', color: '#b07cff' },
        rongo: { icon: '🗿', name: 'Rongorongo', color: '#e09a4f' },
        tlacuache: { icon: '🍉', name: 'Tlacuache frutero', color: '#ff5d73' },
        ecus: { icon: '👾', name: 'Ecus digitalis', color: '#39ff88' },
        caricatura: { icon: '🤪', name: 'Cabeza de caricatura', color: '#ff7ad9' },
        gato: { icon: '🐈', name: 'Estúpido gato', color: '#ff9d2e' }
    };

    // Voxels of the Ecus digitalis: x, y, z, w, h, d in blocks of 10
    const BLOCKS = [[0, 6.5, 0, 4, 4, 8], [0, 10, 4, 2.6, 5, 2.6], [0, 13, 6, 3.4, 3.4, 5], [0, 15.4, 4.4, 1, 2, 1], [0, 8, -5, 1.4, 5, 1.4]];
    const GLYPH = [[[-9, 9], [0, -9], [9, 9]], [[-8, -8], [8, -8], [0, 9]], [[0, -10], [0, 10], [8, 2]], [[-9, 0], [0, -8], [9, 0], [0, 8], [-9, 0]]];

    const DRAW = {
        caballo: (t, o) => Quadruped.draw('horse', o.move || 'cheer', t, o.run || 0, { ...AGEdition.horse(o.n || 1, CONFIG), memo: o.memo }),
        rino: (t, o) => Quadruped.draw('rhino', o.run ? 'run' : 'stand', t, o.run || 0, { face: FACE.cool, chain: true, hat: { type: 'cap', color: '#111114', secondaryColor: GOLD }, memo: o.memo }),
        gato: (t, o) => Quadruped.draw('cat', o.move || (o.run ? 'run' : 'look'), t, o.run || 0, { face: FACE.plain, memo: o.memo }),
        tlacuache(t, o) {
            Quadruped.draw('possum', o.run ? 'run' : 'walk', t, o.run || t * 0.6, { face: FACE.happy, memo: o.memo });
            const y = -62 + sin(t * 6) * 2;                                        // the fruit on its back
            ink('#2fae5a'); egg(0, y - 6, -8, 19, 16, 19); ink('#1c7a3c'); [-1, 0, 1].forEach((k) => egg(k * 9, y - 7, -8, 2.4, 15.5, 18.4));
            ink('#ff9d2e'); egg(13, y - 20, 4, 8); ink('#ff4d5e'); egg(-9, y - 22, 2, 8); ink('#ffe14d'); egg(2, y - 27, -10, 6, 6, 13);
        },
        rombo(t, o) {
            const hop = abs(sin(t * 5)) * 12;
            feet(o.run || t, '#1c2c5e');
            push(); translate(0, -78 - hop, 0); rotateZ(sin(t * 5) * 0.08);
            ink('#38a9ff'); AGShapes.draw({ shape: 'prism', p: [[0, 62], [-50, 0], [0, -62], [50, 0]], d: 30 });
            ink('#bfe6ff'); push(); translate(0, 0, 15.5); AGShapes.draw({ shape: 'prism', p: [[0, 48], [-38, 0], [0, -48], [38, 0]], d: 3 }); pop();
            face('happy', -4, 12, 30, 8); pop();
            glove(56, -70 - hop + sin(t * 7) * 12, 6); glove(-56, -70 - hop - sin(t * 7) * 12, 6);
        },
        eje(t, o) {                                                              // the three axes of every 3D program, alive
            feet(o.run || t, '#30333d');
            push(); translate(0, -60 - abs(sin(t * 4)) * 10, 0); rotateY(sin(t * 1.4) * 0.35);
            [['#ff4d5e', 0, HALF_PI], ['#3ddc84', 0, PI], ['#4f8dff', -HALF_PI, 0]].forEach(([c, rx, rz], i) => {
                push(); if (i === 0) rotateZ(-HALF_PI); if (i === 1) rotateZ(PI); if (i === 2) { rotateY(-2.4); rotateX(HALF_PI); }
                ink(c); translate(0, 44, 0); cylinder(6, 46, 12, 1); translate(0, 34, 0); cone(14, 26, 14, 1); pop();
            });
            ink('#ffffff'); egg(0, 0, 0, 30); face('wink', 0, 0, 30); pop();
        },
        axis(t) {
            push(); translate(0, -84 + sin(t * 2) * 8, 0);
            ink('#b07cff'); egg(0, 0, 0, 31); face('cool', 0, 0, 31);
            [[0.4, 1.7, GOLD], [1.5, -1.2, '#5bf0ff'], [-0.9, 2.2, '#ff7ad9']].forEach(([a, v, c], i) => { push(); rotateZ(a); rotateX(t * v); scale(48 + i * 8); ink(c, true); AGShapes.draw({ shape: 'torus', r: 1, t: 0.06, n: 32 }); pop(); });
            pop();
        },
        rongo(t, o) {                                                            // a tablet of the old glyphs, dancing
            feet(o.run || t, '#5a3216', 20);
            push(); translate(0, -72, 0); rotateZ(sin(t * 5) * 0.14);
            ink('#a5642f'); slab(0, 0, 0, 84, 112, 26, 12); ink('#c98647'); slab(0, 0, 4, 72, 100, 22, 9);
            ink('#4a270f');
            for (let i = 0; i < 8; i++) { push(); translate(-26 + (i % 4) * 17.5, i < 4 ? -36 : 38, 15.6); AGShapes.draw({ shape: 'tube', p: GLYPH[(i * 3 + 1) % 4].map(([x, y]) => [x * 0.75, y, 0]), t: 1.7 }); pop(); }
            face('happy', 0, 10, 30, 8); pop();
            glove(54, -80 + sin(t * 10) * 16, 4); glove(-54, -80 - sin(t * 10) * 16, 4);
        },
        ecus(t, o) {
            const g = floor(t * 6), glitch = g % 9 === 0 ? 9 : 0, r = (o.run || t * 0.5) * 6.28;
            BLOCKS.forEach(([x, y, z, w, h, d], i) => { ink(i === 1 || i === 4 ? '#0b5c34' : (g + i) % 7 ? '#2be07a' : '#b6ffd6', true); push(); translate(x * 10 + (i % 2 ? glitch : -glitch), -y * 10, z * 10); box(w * 10, h * 10, d * 10); pop(); });
            ink('#0b5c34', true); [[-12, 28, 0], [12, 28, 3.1], [-12, -28, 3.1], [12, -28, 0]].forEach(([x, z, a]) => { push(); translate(x, -24, z + sin(r + a) * 14); box(12, 48, 12); pop(); });
            ink('#06130c'); [-1, 1].forEach((s) => { push(); translate(s * 10, -133, 85.5); box(7, 9, 2); pop(); });
        },
        caricatura(t, o) {
            feet(o.run || t, '#ff4d5e', 13);
            ink('#3b6cff'); egg(0, -38, 0, 20, 24, 17); ink('#ffffff'); egg(0, -30, 13, 4); egg(0, -44, 14, 4);
            push(); translate(0, -100 + sin(t * 6) * 4, 0); rotateZ(sin(t * 3) * 0.16);
            ink('#ffd9b3'); egg(0, 0, 0, 48, 44, 44); ink('#ff8fb0'); [-1, 1].forEach((s) => egg(s * 30, 12, 32, 8, 6, 5));
            [-1, 1].forEach((s) => { ink('#ffffff'); egg(s * 17, -12, 36, 16, 20, 12); ink('#111114'); egg(s * 17 + sin(t * 2.3) * 5, -8 + cos(t * 1.9) * 4, 47, 6, 8, 4); });
            ink('#7a1630'); egg(0, 20, 38, 18, 9 + abs(sin(t * 6)) * 6, 6); ink('#ff4d5e'); egg(0, -46, 0, 12, 10, 12); pop();
            glove(42, -58 + sin(t * 8) * 18, 8); glove(-42, -58 - sin(t * 8) * 18, 8);
        }
    };

    // Small fans with a phone. In a hurry, always.
    const LOOKS = ['#e0529c', '#5b7cfa', '#6ee7a8', '#ff9d5c'].map((top, i) => ({ skin: '#ffc93c', top, legs: '#27364f', shoes: '#ffffff', build: 0.2, face: { ...CONFIG.factory.face, style: 'happy' }, hat: { type: i % 2 ? 'cap' : 'beanie', color: ['#111114', '#e0245e'][i % 2], secondaryColor: '#ffffff' } }));
    function chirimiki(c, t) {
        push(); scale(0.68);
        const pose = c.fly > 0 ? 'jump' : c.pace > 40 ? 'run' : 'phone';
        if (c.fly > 0) { translate(0, -70, 0); rotateX(c.t * 9); translate(0, 70, 0); }
        Mannequin.draw(Mannequin.pose(pose, t + c.n, c.steps / 230), c.guard ? { ...LOOKS[c.n % 4], top: '#15151b', legs: '#15151b', hat: { type: 'cap', color: GOLD, secondaryColor: '#111114' } } : LOOKS[c.n % 4]);
        pop();
    }

    // ── The bosses ──────────────────────────────────────────────────────────
    function stars(y, r, t) { for (let i = 0; i < 5; i++) { const a = t * 4 + i * 1.257; push(); translate(sin(a) * r, y + sin(t * 6 + i) * 8, cos(a) * r); rotateY(t * 5); ink(GOLD, true); sphere(11, 6, 4); pop(); } }

    /** CABEZA DE DOMPE: a head that is a container, full to the top. */
    function dompe(b, t) {
        const open = b.state === 'dizzy' ? 1.25 : b.state === 'aim' || b.state === 'throw' ? 0.35 + abs(sin(t * 9)) * 0.5 : b.state === 'dash' ? 0.9 + sin(t * 30) * 0.2 : 0.12 + max(0, sin(t * 3)) * 0.15;
        const hop = b.state === 'dash' ? abs(sin(t * 16)) * 26 : abs(sin(t * 4)) * 7, tilt = b.state === 'dizzy' ? sin(t * 5) * 0.16 : b.state === 'warn' ? sin(t * 40) * 0.05 : 0, hurt = b.inv > 0 && floor(t * 18) % 2;
        const green = hurt ? '#ffffff' : '#2f8f4e', dark = hurt ? '#ffffff' : '#20683a';
        push(); translate(0, -hop, 0); rotateZ(tilt);
        [-1, 1].forEach((s) => { const a = sin(t * (b.state === 'dash' ? 18 : 6)) * s; ink('#23252c'); slab(s * 52, -26, a * 20, 46, 52, 70, 12); });
        ink('#4a4f5c'); egg(0, -84, 0, 78, 52, 60); ink('#e8b04a'); slab(0, -92, 0, 164, 14, 126, 6);
        const other = b.head && window.Lore ? Lore.heads[b.head] : null;
        if (other) other(b, t, (c) => (hurt ? '#ffffff' : c)); else {
        ink(dark); slab(0, -196, 0, 236, 40, 168, 8); ink(green); slab(0, -248, 0, 252, 100, 180, 10);
        ink(dark); [-84, -28, 28, 84].forEach((x) => slab(x, -250, 90, 14, 84, 10, 3)); [-1, 1].forEach((s) => slab(s * 132, -262, 0, 18, 22, 96, 5));
        [-1, 1].forEach((s) => { ink('#ffffff'); egg(s * 48, -268, 94, 28, 30, 14); ink('#111114'); if (b.state === 'dizzy') { push(); translate(s * 48, -268, 107); rotateZ(t * 6); box(34, 6, 4); box(6, 34, 4); pop(); } else egg(s * 48 - s * 5, -262, 105, 11, 13, 6); ink(dark); push(); translate(s * 48, -298, 100); rotateZ(s * 0.35); box(62, 12, 12); pop(); });
        ink('#1a0f12'); slab(0, -214, 90, 130, 24, 10, 8); ink('#f4e9c8'); [-42, -14, 14, 42].forEach((x, i) => slab(x, i % 2 ? -208 : -219, 95, 18, 13, 8, 3));
        // What it is full of, and the lid
        [['#3a3d47', -60, -20, 44], ['#24262e', 48, 20, 50], ['#6b4a2f', 0, -40, 38], ['#e0245e', -20, 40, 26], ['#ffd24a', 84, -36, 24], ['#3a3d47', 12, 24, 46]].forEach(([c, x, z, r], i) => { ink(c); egg(x, -300 - (i % 3) * 8 - open * 10, z, r, r * 0.8, r); });
        push(); translate(0, -302, -92); rotateX(open); ink(dark); slab(0, -9, 92, 262, 18, 192, 7); ink('#111114'); slab(0, -20, 160, 70, 9, 16, 3); pop();
        }
        [-1, 1].forEach((s) => { const up = b.state === 'aim' || b.state === 'throw' ? -110 : 0; ink('#4a4f5c'); egg(s * 142, -128 + up * 0.6 + sin(t * 6) * 8 * s, 22, 22, 46, 22); ink('#e8b04a'); egg(s * 150, -86 + up + sin(t * 6) * 8 * s, 40, 34); });
        pop();
        if (b.state === 'dizzy') stars(-370, 110, t);
        ink('#111114'); for (let i = 0; i < 6; i++) egg(sin(t * 3 + i * 2) * (120 + i * 9), -330 - sin(t * 5 + i) * 40, cos(t * 2.6 + i * 2.1) * 110, 4);
    }

    /** EL CARA DE L.: a golden mask with a wig. When the wig goes, the dog comes out. */
    function cara(b, t) {
        const hurt = b.inv > 0 && floor(t * 18) % 2, dog = b.phase > 1, gold = hurt ? '#ffffff' : dog ? '#d99a35' : GOLD, tilt = b.state === 'dizzy' ? sin(t * 5) * 0.2 : b.state === 'warn' ? sin(t * 40) * 0.05 : 0, talk = b.state === 'fire' ? abs(sin(t * 14)) : abs(sin(t * 3)) * 0.4;
        const y = -235 - sin(t * 2) * 10 - (b.state === 'dash' ? abs(sin(t * 14)) * 24 : 0);
        push(); rotateZ(tilt);
        [-1, 1].forEach((s) => { ink('#15151b'); egg(s * 38, -34, sin(t * 7) * 14 * s, 24, 38, 26); ink('#ffffff'); egg(s * 38, -9, sin(t * 7) * 14 * s + 12, 26, 10, 38); });
        ink('#15151b'); egg(0, -104, 0, 78, 62, 58); ink(GOLD, true); push(); translate(0, -140, 10); rotateX(1.15); scale(56); AGShapes.draw({ shape: 'torus', r: 1, t: 0.15, n: 26 }); pop(); push(); translate(0, -96, 62); rotateX(HALF_PI); cylinder(24, 9, 22, 1); pop();
        push(); translate(0, y, 0);
        ink(gold); if (!dog) emissiveMaterial(70, 46, 0); egg(0, 0, 0, 104, 108, 96); emissiveMaterial(0, 0, 0);
        if (dog) {
            ink('#7a4a1c'); [-1, 1].forEach((s) => { push(); translate(s * 104, -26, 0); rotateZ(s * (-0.25 + sin(t * 6) * 0.1)); egg(0, 26, 0, 24, 66, 38); pop(); });
            ink('#f3d9a4'); egg(0, 30, 84, 50, 34, 38); ink('#1a1216'); egg(0, 8, 118, 18, 13, 10); ink('#7a1630'); egg(0, 56 + talk * 8, 88, 34, 8 + talk * 20, 22); ink('#ff6f91'); egg(0, 66 + talk * 22, 104, 15, 20, 7);
            ink('#c8ccd6'); push(); translate(0, 100, 0); rotateX(HALF_PI); scale(74); AGShapes.draw({ shape: 'torus', r: 1, t: 0.14, n: 24 }); pop();
        } else {
            // Short in front, long behind
            ink('#1b1418'); egg(0, -70, -10, 98, 58, 92); egg(0, 20, -74, 88, 118, 40); [-1, 1].forEach((s) => egg(s * 76, 70 + sin(t * 4 + s) * 5, -52, 26, 74, 28)); [-54, -18, 18, 54].forEach((x) => egg(x, -62, 66, 21, 26, 18));
            ink('#7a1630'); egg(0, 46, 84, 38, 9 + talk * 20, 14); ink('#ffffff'); [-24, -8, 8, 24].forEach((x) => slab(x, 41, 95, 14, 12, 6, 3));
        }
        ink('#0c0c10'); [-1, 1].forEach((s) => slab(s * 42, -16, 90, 70, 38, 14, 10)); slab(0, -24, 96, 30, 8, 8, 3); ink('#ffffff', true); [-1, 1].forEach((s) => { push(); translate(s * 42 - 14, -22, 98); rotateZ(0.6); box(7, 24, 2); pop(); });
        pop(); pop();
        if (b.state === 'dizzy') stars(-372, 100, t);
    }

    const hotdog = () => { ink('#e8a552'); egg(0, 9, 0, 40, 14, 19); ink('#e2553d'); egg(0, -3, 0, 47, 10, 10); ink('#ffd24a', true); [-28, -14, 0, 14, 28].forEach((x, i) => egg(x, -13, i % 2 ? 4 : -4, 8, 3, 3)); };
    const bag = () => { ink('#2a2c35'); egg(0, 0, 0, 30, 28, 30); egg(0, -30, 0, 9, 12, 9); };
    const coin = () => { ink(GOLD, true); push(); rotateX(HALF_PI); cylinder(30, 9, 22, 1); pop(); };

    window.Fauna = { CEPAS, draw(id, t, o = {}) { push(); noStroke(); (DRAW[id] || DRAW.caballo)(t, o); emissiveMaterial(0, 0, 0); pop(); }, chirimiki, dompe, cara, hotdog, bag, coin };
})();
