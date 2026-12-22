// src/scenes/SceneTemplates.js
// Scenes to start from. Plain data in the same shape SceneStudio saves:
//   people[].takes[shotId] = { x, z, rot, move, to?, off?, track? }  (a take lasts
//   until the next shot that has its own); objects[] = { model, x, z, rot, size };
//   shots[].from / .to = camera { x, y, z (what it looks at), yaw, pitch, dist, fov }

const SceneTemplates = (function () {
    'use strict';

    const lens = (mm) => 2 * Math.atan(12 / mm);
    const cam = (x, y, z, yaw, pitch, dist, mm) => ({ x, y, z, yaw, pitch, dist, fov: lens(mm) });
    const thing = (model, x, z, rot = 0, size = 1) => ({ model, x, z, rot, size });
    const person = (color, takes, who = 'mannequin') => ({ who, color, takes });
    const ORANGE = '#f07a2b', WHITE = '#eceae4', BLUE = '#4b7bf0';

    const list = [
        {
            id: 'stairs', name: 'Meeting on the stairs', look: 'world', aspect: '16:9',
            people: [
                person(ORANGE, { a: { x: -40, z: 230, rot: 0, move: 'walk', to: { x: -30, z: 60 } }, b: { x: -30, z: 60, rot: 0.6, move: 'talk' }, c: { x: -30, z: 60, rot: 0.7, move: 'listen' } }),
                person(WHITE, { a: { x: 70, z: 20, rot: -0.5, move: 'phone' }, b: { x: 60, z: 30, rot: -1.1, move: 'listen' }, c: { x: 60, z: 30, rot: -1.2, move: 'talk' } })
            ],
            objects: [thing('Stairs', 0, -110), thing('Railing', -130, -40, Math.PI / 2), thing('Railing', 150, -40, Math.PI / 2), thing('Shutter', -220, -170, 0)],
            shots: [
                { id: 'a', dur: 3.5, move: 'push', from: cam(0, 85, 20, 0.35, 0.12, 620, 35), to: cam(0, 95, 20, 0.35, 0.1, 480, 35) },
                { id: 'b', dur: 3, move: 'still', from: cam(-25, 128, 55, 1.15, 0.03, 210, 50) },
                { id: 'c', dur: 3, move: 'pull', from: cam(52, 130, 30, -0.75, 0.02, 190, 50), to: cam(45, 122, 30, -0.75, 0.03, 260, 50) }
            ]
        },
        {
            id: 'chase', name: 'Street chase', look: 'world', aspect: '16:9',
            people: [
                person(BLUE, { a: { x: -260, z: 40, rot: Math.PI / 2, move: 'run', to: { x: 330, z: 40 } }, b: { x: -200, z: 30, rot: Math.PI / 2, move: 'run', to: { x: 460, z: 30 } } }),
                person(ORANGE, { a: { x: -470, z: 70, rot: Math.PI / 2, move: 'run', to: { x: 170, z: 60 } }, b: { x: -380, z: 75, rot: Math.PI / 2, move: 'run', to: { x: 300, z: 75 } } })
            ],
            objects: [thing('Shop', -300, -140), thing('Bldg', -90, -170), thing('Bldg', 80, -170), thing('Kiosk', 250, -130), thing('Tree', 380, -140), thing('Car', -120, 190, Math.PI / 2), thing('Hydrant', 40, -60), thing('StreetLamp', 170, -60), thing('Vending', -400, -110), thing('Bldg', 480, -200)],
            shots: [
                { id: 'a', dur: 3, move: 'right', from: cam(-240, 80, 0, 0, 0.1, 560, 35), to: cam(190, 80, 0, 0, 0.1, 560, 35) },
                { id: 'b', dur: 3, move: 'pull', from: cam(-200, 95, 55, 1.4, 0.05, 300, 35), to: cam(460, 95, 55, 1.4, 0.05, 330, 35) }
            ]
        },
        {
            id: 'sofa', name: 'Sofa conversation', look: 'studio', aspect: '16:9',
            people: [
                person(ORANGE, { a: { x: -36, z: 12, rot: 0.25, move: 'sit' } }),
                person(WHITE, { a: { x: 190, z: 130, rot: -2.1, move: 'talk' }, b: { x: 190, z: 130, rot: -2.1, move: 'listen' } })
            ],
            objects: [thing('Sofa', 0, 0), thing('Plant', -130, -20), thing('FloorLamp', 130, -30), thing('Table', 0, 130, 0, 0.7), thing('Shelf', -230, -40)],
            shots: [
                { id: 'a', dur: 4, move: 'push', from: cam(50, 75, 50, 0.1, 0.16, 640, 35), to: cam(60, 80, 50, 0.1, 0.14, 520, 35) },
                { id: 'b', dur: 3, move: 'still', from: cam(-36, 92, 15, 0.75, 0.04, 230, 50) }
            ]
        },
        {
            id: 'me', name: 'My character on stage', look: 'world', aspect: '9:16',
            people: [person(ORANGE, { a: { x: 0, z: 0, rot: 0, move: 'dance' } }, 'me')],
            objects: [thing('FilmLight', -170, -70, 0.9), thing('FilmLight', 170, -70, -0.9)],
            shots: [{ id: 'a', dur: 6, move: 'orbitR', from: cam(0, 85, 0, -0.5, 0.1, 480, 35), to: cam(0, 85, 0, 0.5, 0.1, 480, 35) }]
        },
        {
            id: 'empty', name: 'Empty set', look: 'world', aspect: '16:9', people: [], objects: [],
            shots: [{ id: 'a', dur: 4, move: 'still', from: cam(0, 80, 0, 0.3, 0.15, 560, 35) }]
        }
    ];
    return { list, lens, get(id) { return JSON.parse(JSON.stringify(list.find((t) => t.id === id) || list[0])); } };
})();

if (typeof window !== 'undefined') window.SceneTemplates = SceneTemplates;
