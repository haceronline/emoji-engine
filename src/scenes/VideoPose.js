// src/scenes/VideoPose.js
// Turns a video into a scene: finds the people in every frame, the cuts, and a
// camera that frames them the same way. Runs in the browser; the video never
// leaves the device. The detector (MediaPipe Pose Landmarker, Apache-2.0) is
// only downloaded the first time someone uses this.
//
// Limits, by design of one-camera capture: the camera is assumed level and still
// within a shot (its own motion ends up in the people), the lens is assumed, and
// hidden limbs are a guess.

const VideoPose = (function () {
    'use strict';

    const CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
    const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task';
    const FPS = 12, UNITS = 94, FOV = 42 * Math.PI / 180, MAX_PEOPLE = 5;
    // Joint → landmark(s) to average, in the order of Mannequin.JOINTS
    const FROM = { head: [7, 8], neck: [11, 12], sL: [11], sR: [12], eL: [13], eR: [14], wL: [15], wR: [16], hL: [23], hR: [24], kL: [25], kR: [26], aL: [27], aR: [28], tL: [31], tR: [32], nose: [0] };
    const BODY = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];

    let detector = null;

    async function load() {
        if (detector) return detector;
        const { FilesetResolver, PoseLandmarker } = await import(`${CDN}/vision_bundle.mjs`);
        const files = await FilesetResolver.forVisionTasks(`${CDN}/wasm`);
        const make = (delegate) => PoseLandmarker.createFromOptions(files, {
            baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'IMAGE', numPoses: MAX_PEOPLE,
            minPoseDetectionConfidence: 0.35, minPosePresenceConfidence: 0.5
        });
        detector = await make('GPU').catch(() => make('CPU'));
        return detector;
    }

    const seek = (video, t) => new Promise((done, fail) => {
        const timer = setTimeout(() => fail(new Error('The video could not be read')), 8000);
        video.addEventListener('seeked', () => { clearTimeout(timer); done(); }, { once: true });
        video.currentTime = t;
    });

    // The detector shrinks its picture a lot and misses people who are small in
    // it, so it also looks at three square crops. The same person found twice is
    // kept once: the finding with more of the body inside its picture wins.
    const view = document.createElement('canvas');
    function findPeople(pose, video) {
        const W = video.videoWidth, H = video.videoHeight, side = Math.min(W, H), found = [];
        const crops = [[0, 0, W, H]];
        if (Math.max(W, H) > side * 1.15) [0, 0.5, 1].forEach((k) => crops.push([(W - side) * k, (H - side) * k, side, side]));
        crops.forEach(([x, y, w, h]) => {
            const k = Math.min(1, 640 / Math.max(w, h));
            view.width = Math.round(w * k); view.height = Math.round(h * k);
            view.getContext('2d').drawImage(video, x, y, w, h, 0, 0, view.width, view.height);
            const seen = pose.detect(view);
            seen.landmarks.forEach((marks, n) => {
                const inside = BODY.filter((i) => marks[i].x > 0.01 && marks[i].x < 0.99 && marks[i].y > 0.01 && marks[i].y < 0.99);
                // Upside down is nearly always a mistake: a last resort.
                const upright = marks[23].y + marks[24].y > marks[11].y + marks[12].y ? 1 : 0.7;
                const sure = upright * inside.reduce((s, i) => s + (marks[i].visibility === undefined ? 1 : marks[i].visibility), 0) / BODY.length;
                if (sure < 0.45) return;
                found.push({ sure, world: seen.worldLandmarks[n], image: marks.map((m) => ({ x: (x + m.x * w) / W, y: (y + m.y * h) / H, visibility: m.visibility })) });
            });
        });
        const apart = (a, b) => {
            const d = (p, q) => Math.hypot((p.x - q.x) * W, (p.y - q.y) * H), t = a.image;
            const size = Math.max(d(t[11], t[24]), d(t[12], t[23]), 1);
            const middle = (q) => ({ x: [11, 12, 23, 24].reduce((s, i) => s + q.image[i].x, 0) / 4, y: [11, 12, 23, 24].reduce((s, i) => s + q.image[i].y, 0) / 4 });
            return d(middle(a), middle(b)) / size;
        };
        return found.sort((a, b) => b.sure - a.sure).filter((p, i, all) => !all.slice(0, i).some((q) => apart(q, p) < 0.6)).slice(0, MAX_PEOPLE);
    }

    // One detected person → joints in camera space (units; x right, y up, z towards the viewer).
    function locate(image, world, aspect) {
        const seen = BODY.filter((i) => (image[i].visibility === undefined ? 1 : image[i].visibility) > 0.5);
        const use = seen.length >= 4 ? seen : BODY.slice(0, 8);
        const avg = (fn) => use.reduce((s, i) => s + fn(i), 0) / use.length;
        const u = avg((i) => image[i].x * aspect), v = avg((i) => image[i].y);
        const wx = avg((i) => world[i].x), wy = avg((i) => world[i].y);
        let top = 0, bottom = 0;
        use.forEach((i) => {
            const dx = world[i].x - wx, dy = world[i].y - wy;
            top += (image[i].x * aspect - u) * dx + (image[i].y - v) * dy;
            bottom += dx * dx + dy * dy;
        });
        const k = Math.max(0.02, top / (bottom || 1));       // picture heights per metre
        const f = 0.5 / Math.tan(FOV / 2);
        return { u, v, depth: f / k, center: [(u - aspect / 2) / f, (v - 0.5) / f], wx, wy, world };
    }

    function smooth(list, radius) {                          // gaussian over time, skipping gaps
        return list.map((value, i) => {
            if (value === null) return null;
            let sum = 0, weight = 0;
            const reach = Math.ceil(radius * 2);
            for (let d = -reach; d <= reach; d++) {
                const q = list[i + d];
                if (q === null || q === undefined) continue;
                const w = Math.exp(-(d * d) / (2 * radius * radius));
                sum += q * w; weight += w;
            }
            return sum / weight;
        });
    }

    // Everything seen between two cuts → people with joints, and the camera.
    function buildShot(frames, aspect) {
        const tracks = [];
        frames.forEach((people, i) => {
            const free = new Set(tracks);
            people.forEach((p) => {
                let best = null, near = 0.22;
                free.forEach((t) => { const d = Math.hypot(t.u - p.u, t.v - p.v); if (i - t.last < FPS && d < near) { near = d; best = t; } });
                if (!best) { best = { at: Array(frames.length).fill(null) }; tracks.push(best); }
                free.delete(best);
                best.at[i] = p; best.u = p.u; best.v = p.v; best.last = i;
            });
        });
        const kept = tracks.filter((t) => t.at.filter(Boolean).length >= Math.min(5, frames.length * 0.5))
            .sort((a, b) => b.at.filter(Boolean).length - a.at.filter(Boolean).length).slice(0, MAX_PEOPLE);
        // Someone standing who is read upside down for a moment was misread.
        const upright = (p) => p.world[23].y + p.world[24].y > p.world[11].y + p.world[12].y;
        kept.forEach((t) => {
            const seen = t.at.filter(Boolean);
            if (seen.filter(upright).length > seen.length / 2) t.at = t.at.map((p) => (p && upright(p) ? p : null));
        });
        const names = Object.keys(FROM);
        const people = kept.map((t) => {
            const depth = smooth(t.at.map((p) => p && p.depth), 3);
            const raw = t.at.map((p, i) => p && names.map((n) => {
                const mean = (axis) => FROM[n].reduce((s, l) => s + p.world[l][axis], 0) / FROM[n].length;
                return [p.center[0] * depth[i] + mean('x') - p.wx, -(p.center[1] * depth[i] + mean('y') - p.wy), -(depth[i] + mean('z'))];
            }));
            // Lost for a moment: go straight from the last sighting to the next.
            for (let i = 1, last = raw[0] ? 0 : -1; i < raw.length; i++) {
                if (!raw[i]) continue;
                for (let g = last + 1; last >= 0 && g < i; g++) raw[g] = raw[i].map((q, n) => q.map((v, axis) => raw[last][n][axis] + (v - raw[last][n][axis]) * (g - last) / (i - last)));
                last = i;
            }
            const out = raw.map((f) => f && f.map((q) => q.slice()));
            names.forEach((_, n) => [0, 1, 2].forEach((axis) => {
                smooth(raw.map((f) => f && f[n][axis]), 0.9).forEach((value, i) => { if (value !== null) out[i][n][axis] = value; });
            }));
            return out;
        });
        // The ground: where feet usually are. The scene is centred on the people.
        const feet = [], depths = [];
        const L = names.indexOf('aL'), Rr = names.indexOf('aR');
        people.forEach((frames2) => frames2.forEach((f) => { if (f) { feet.push(Math.min(f[L][1], f[Rr][1])); depths.push((f[L][2] + f[Rr][2]) / 2); } }));
        const at = (list, q, or) => (list.length ? list.sort((a, b) => a - b)[Math.floor((list.length - 1) * q)] : or);
        const ground = at(feet, 0.25, -1.5) - 0.07, middle = at(depths, 0.5, -4);
        const height = -ground * UNITS, away = -middle * UNITS;
        return {
            duration: frames.length / FPS,
            camera: { x: 0, y: height, z: 0, yaw: 0, pitch: 0, dist: away, fov: FOV },
            people: people.map((list) => ({ fps: FPS, frames: list.map((f) => f && f.map((q) => [q[0], q[1] - ground, q[2] - middle].map((n) => Math.round(n * UNITS))).flat()) }))
        };
    }

    return {
        FPS,
        /**
         * @param {HTMLVideoElement} video  loaded, same-origin or blob
         * @param {(done: number, stage: string) => boolean} tell  return false to cancel
         */
        async capture(video, tell, limit = 30) {
            tell(0, 'load');
            const pose = await load();
            if (tell(0, 'read') === false) return null;
            const aspect = video.videoWidth / video.videoHeight;
            const end = Math.min(video.duration, limit), total = Math.max(1, Math.floor(end * FPS));
            const small = document.createElement('canvas');
            small.width = 48; small.height = 27;
            const ctx = small.getContext('2d', { willReadFrequently: true });
            const shots = [[]];
            let before = null, usual = 4;
            for (let i = 0; i < total; i++) {
                if (tell(i / total, 'read') === false) return null;
                await seek(video, Math.min(end - 0.01, (i + 0.5) / FPS));
                ctx.drawImage(video, 0, 0, 48, 27);
                const now = ctx.getImageData(0, 0, 48, 27).data;
                if (before) {
                    let diff = 0;
                    for (let k = 0; k < now.length; k += 4) diff += Math.abs(now[k] - before[k]) + Math.abs(now[k + 1] - before[k + 1]) + Math.abs(now[k + 2] - before[k + 2]);
                    diff /= now.length * 0.75;
                    if (diff > 6 && diff > usual * 3.5 && shots[shots.length - 1].length > 3) shots.push([]);
                    else usual = usual * 0.8 + Math.max(2, diff) * 0.2;
                }
                before = now;
                shots[shots.length - 1].push(findPeople(pose, video).map((p) => locate(p.image, p.world, aspect)));
            }
            return { aspect, shots: shots.map((frames) => buildShot(frames, aspect)) };
        }
    };
})();

if (typeof window !== 'undefined') window.VideoPose = VideoPose;
