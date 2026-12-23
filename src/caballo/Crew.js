// src/caballo/Crew.js
// The talented horses of Ciudad Constitución. Each one plays something, and asks for
// something before joining (Mundo.js). Whoever joins stays with you for good, and
// brings one more track to the game where you make the beat (Beat.js).

window.Crew = (function () {
    'use strict';

    const KEY = AGEdition.key('crew');
    // `horse`: its number in the stable. `ask`: what it wants, in emojis. `plot`: where it lives on the map.
    const ALL = [
        { id: 'grave', icon: '🎸', name: 'GRAVE', track: 'bass', horse: 2, plot: [3, 1.9], ask: '⤴️⤴️ › 🪵✨', color: '#8b5cff' },
        { id: 'teclas', icon: '🎹', name: 'TECLAS', track: 'keys', horse: 3, plot: [4, 4.2], ask: '💵 300', color: '#19d3c5' },
        { id: 'rasca', icon: '💿', name: 'RASCA', track: 'scratch', horse: 4, plot: [6.3, 3.4], ask: '🐎💨 ?', color: '#ffc21a' },
        { id: 'micro', icon: '🎤', name: 'MICRO', track: 'voice', horse: 5, plot: [4, 6.4], ask: '🎛️ 1-0 !', color: '#ff3d8b' }
    ];
    let have = [];
    try { have = (JSON.parse(localStorage.getItem(KEY)) || []).filter((id) => ALL.some((c) => c.id === id)); } catch (e) { /* nobody yet */ }

    /** What each one plays, in front of it. t: seconds. on: it is sounding. */
    const PLAYS = {
        grave(t) {
            push(); translate(26, -58, 46); rotateZ(-0.62); rotateY(0.25);
            fill('#8b5cff'); emissiveMaterial(52, 24, 120); AGShapes.draw({ shape: 'round', w: 44, h: 40, d: 12, r: 10 });
            fill('#1a1424'); emissiveMaterial(0, 0, 0); translate(0, -56, 0); AGShapes.draw({ shape: 'round', w: 9, h: 78, d: 8, r: 3 });
            fill('#ffc21a'); translate(0, -44, 0); AGShapes.draw({ shape: 'round', w: 16, h: 20, d: 9, r: 4 }); pop();
        },
        teclas(t, on) {
            push(); translate(0, -52, 78); rotateX(-0.25); fill('#1a1424'); emissiveMaterial(0, 0, 0); AGShapes.draw({ shape: 'round', w: 132, h: 12, d: 40, r: 5 });
            for (let i = 0; i < 9; i++) { const down = on && Math.floor(t * 8) % 9 === i; push(); translate(-54 + i * 13.5, down ? -6 : -9, 3); if (down) { fill('#19d3c5'); emissiveMaterial('#19d3c5'); } else { fill('#f7f4ff'); emissiveMaterial(60, 60, 70); } box(11.5, 6, 28); pop(); }
            pop();
            push(); emissiveMaterial(0, 0, 0); fill('#30283f'); [-46, 46].forEach((x) => { push(); translate(x, -24, 78); cylinder(4, 50, 8, 1); pop(); }); pop();
        },
        rasca(t, on) {
            push(); translate(0, -44, 82); fill('#1a1424'); emissiveMaterial(0, 0, 0); AGShapes.draw({ shape: 'round', w: 136, h: 16, d: 60, r: 6 });
            [-34, 34].forEach((x, i) => { push(); translate(x, -11, 0); rotateY(on ? Math.sin(t * 9 + i) * 1.4 : t * 2.4); fill('#07060c'); cylinder(27, 4, 26, 1); fill(i ? '#ff3d8b' : '#ffc21a'); emissiveMaterial(i ? '#ff3d8b' : '#ffc21a'); translate(0, -3, 0); cylinder(9, 3, 16, 1); translate(15, 0, 0); box(12, 2, 3); pop(); });
            pop();
            push(); emissiveMaterial(0, 0, 0); fill('#30283f'); translate(0, -18, 82); AGShapes.draw({ shape: 'round', w: 100, h: 36, d: 40, r: 6 }); pop();
        },
        micro(t) {
            push(); translate(0, 0, 74); fill('#c9c4dc'); emissiveMaterial(20, 20, 26); push(); translate(0, -3, 0); cylinder(20, 6, 18, 1); pop(); push(); translate(0, -52, 0); cylinder(3, 100, 8, 1); pop();
            translate(0, -108, -4); rotateX(0.5 + Math.sin(t * 6) * 0.08); fill('#22202c'); cylinder(6, 26, 10, 1); fill('#ff3d8b'); emissiveMaterial('#ff3d8b'); translate(0, -17, 0); sphere(11, 14, 10); pop();
        }
    };

    return {
        ALL,
        has: (id) => have.includes(id),
        get size() { return have.length; },
        add(id) { if (have.includes(id)) return; have.push(id); try { localStorage.setItem(KEY, JSON.stringify(have)); } catch (e) { /* only until you leave */ } },
        /** At the origin, looking at +z. */
        draw(c, t, { on = false, act = null, run = 0 } = {}) {
            const memo = c.memo || (c.memo = {}), look = c.look || (c.look = AGEdition.horse(c.horse, CONFIG)), hop = on ? Math.abs(Math.sin(t * Math.PI * 1.5)) * 9 : 0;
            noStroke(); emissiveMaterial(0, 0, 0);
            push(); translate(0, -hop, 0); Quadruped.draw('horse', act || (on ? 'cheer' : 'stand'), t + c.horse, run, { ...look, memo }); pop();
            if (!act) { push(); noStroke(); PLAYS[c.id](t, on); pop(); emissiveMaterial(0, 0, 0); }
        }
    };
})();
