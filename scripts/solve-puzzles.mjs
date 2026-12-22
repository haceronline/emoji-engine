// Finds the fewest moves of every PUZZLE level and checks them against `best`.
//   node scripts/solve-puzzles.mjs
import fs from 'node:fs';
import vm from 'node:vm';

const file = new URL('../src/games/puzzle/PuzzleGame.js', import.meta.url);
const source = fs.readFileSync(file, 'utf8');
const levels = vm.runInNewContext(source.match(/const PUZZLE_LEVELS = (\[[\s\S]*?\n\]);/)[1]);

export function solve(rows, ice) {
    const W = Math.max(...rows.map((r) => r.length)), walls = new Set(), marks = new Set(), boxes = [];
    let me = 0;
    rows.forEach((row, y) => [...row].forEach((c, x) => {
        const k = y * W + x;
        if (c === '#') walls.add(k);
        if ('.*+'.includes(c)) marks.add(k);
        if ('$*'.includes(c)) boxes.push(k);
        if ('@+'.includes(c)) me = k;
    }));
    const seen = new Set(), queue = [[me, boxes.sort((a, b) => a - b), 0]];
    for (let i = 0; i < queue.length; i++) {
        const [at, now, moves] = queue[i];
        if (now.every((k) => marks.has(k))) return moves;
        for (const step of [1, -1, W, -W]) {
            const to = at + step;
            if (walls.has(to)) continue;
            let next = now;
            const box = now.indexOf(to);
            if (box >= 0) {
                if (walls.has(to + step) || now.includes(to + step)) continue;
                next = now.slice();
                let end = to + step;
                while (ice && !walls.has(end + step) && !now.includes(end + step)) end += step;
                next[box] = end;
                next.sort((a, b) => a - b);
            }
            const key = `${to}|${next}`;
            if (seen.has(key)) continue;
            seen.add(key);
            queue.push([to, next, moves + 1]);
        }
    }
    return null;
}

let bad = 0;
for (const { name, best, map, world } of levels) {
    const moves = solve(map, world === 'ice'), ok = moves === best;
    if (!ok) bad++;
    console.log(`${ok ? '✓' : '✗'} ${name}: ${moves} moves${ok ? '' : ` (says ${best})`}`);
}
process.exit(bad ? 1 : 0);
