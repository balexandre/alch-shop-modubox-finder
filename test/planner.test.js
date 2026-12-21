// Unit tests for js/planner.js. No dependencies: run with `node --test test/`.
// Expected numbers are worked out by hand from the rules in planner.js (55 mm grid, max 10 cells per file).
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { planDrawer, splitCells, PRINTERS, PLAN, cleanBoxes, boxesToText, boxesFromText, freeSpot, fitsBed, insideSize, boxesForObject } = require('../js/planner.js');

const G = PLAN.GRID;
const bedOf = name => { const p = PRINTERS.find(q => q.name === name); assert.ok(p, `preset ${name}`); return { bedX: p.x, bedY: p.y }; };
const qty = (r, file) => r.list.filter(l => l.path.endsWith(file)).reduce((s, l) => s + l.qty, 0);

test('splitCells: fewest near-equal parts, largest first', () => {
  assert.deepEqual(splitCells(10, 4), [4, 3, 3]);
  assert.deepEqual(splitCells(8, 4), [4, 4]);
  assert.deepEqual(splitCells(4, 4), [4]);
  assert.deepEqual(splitCells(1, 10), [1]);
  assert.deepEqual(splitCells(0, 4), []);
  assert.deepEqual(splitCells(-3, 4), []);
  for (let L = 1; L <= 10; L++) for (let n = 1; n <= 40; n++) {
    const parts = splitCells(n, L);
    assert.equal(parts.reduce((a, b) => a + b, 0), n, `sum n=${n} L=${L}`);
    assert.equal(parts.length, Math.ceil(n / L), `count n=${n} L=${L}`);
    assert.ok(Math.max(...parts) <= L && Math.max(...parts) - Math.min(...parts) <= 1, `even n=${n} L=${L}`);
  }
});

test('input errors', () => {
  const bed = { bedX: 256, bedY: 256 };
  assert.match(planDrawer({ W: 0, D: 300, ...bed }).error, /width and depth/);
  assert.match(planDrawer({ W: '', D: 300, ...bed }).error, /width and depth/);
  assert.match(planDrawer({ W: 300, D: 300 }).error, /printer/);
  assert.match(planDrawer({ W: 55, D: 300, ...bed }).error, /at least 56 mm/);             // 55 + 1 mm clearance
  assert.match(planDrawer({ W: 300, D: 300, bedX: 50, bedY: 256 }).error, /print bed/);
  assert.ok(!planDrawer({ W: 56, D: 56, ...bed }).error, 'exactly one cell plus clearance fits');
});

test('560 x 470 drawer on a 256 x 256 bed (A1)', () => {
  const r = planDrawer({ W: 560, D: 470, ...bedOf('A1') });
  assert.equal(r.nx, 10); assert.equal(r.ny, 8);                    // 559 / 55, 469 / 55
  assert.deepEqual(r.cellsPerTile, [4, 4]);
  assert.deepEqual(r.gaps, { left: 4, right: 5, back: 14, front: 15 }); // 9 mm and 29 mm left over, split
  assert.equal(r.slackX, 0); assert.equal(r.slackY, 0);
  assert.equal(r.tiles.length, 6);                                   // [4,3,3] x [4,4]
  assert.equal(qty(r, 'BaseGrid_4x4.STL'), 2);
  assert.equal(qty(r, 'BaseGrid_3x4.STL'), 4);
  assert.deepEqual(r.tiles[0], { x: 4, y: 14, w: 220, d: 220, a: 4, b: 4, path: '01_Boxes and grids/Base grids/BaseGrid_4x4.STL' });
  assert.equal(r.edges.length, 10);                                  // left 2, right 2, back 3, front 3
  assert.equal(qty(r, 'Edgegrid_4 Grid + 4mm.STL'), 2);
  assert.equal(qty(r, 'Edgegrid_4 Grid + 5mm.STL'), 2);
  assert.equal(qty(r, 'Edgegrid_4 Grid + 14mm.STL'), 1);
  assert.equal(qty(r, 'Edgegrid_3 Grid + 14mm.STL'), 2);
  assert.equal(qty(r, 'Edgegrid_3 Grid + 15mm.STL'), 2);
  assert.equal(r.corners.length, 4);
  // Both corners on a side (14 + 1 kerf + 15 mm) come from one 55 mm piece.
  assert.deepEqual(r.fillers.map(f => [f.side, f.gap, f.cuts]), [['left', 4, [14, 15]], ['right', 5, [14, 15]]]);
  const note = r.list.find(l => l.path.endsWith('Edgegrid_1 Grid + 4mm.STL'));
  assert.equal(note.qty, 1); assert.match(note.note, /14 mm \+ 15 mm/);
  assert.equal(r.heights, null);
});

test('bigger bed uses bigger tiles (H3C, 330 x 320)', () => {
  const r = planDrawer({ W: 560, D: 470, ...bedOf('H3C') });
  assert.deepEqual(r.cellsPerTile, [6, 5]);
  assert.equal(r.tiles.length, 4);                                   // [5,5] x [4,4]
  assert.equal(qty(r, 'BaseGrid_4x5.STL'), 4);                       // file names are always AxB with A <= B
});

test('rectangular bed: the long axis goes where it saves tiles', () => {
  // 250 x 210 bed (MK4): 4 cells along the long axis, 3 along the short one.
  // 4 x 7 cells: long axis across = [4] x [3,2,2] = 3 tiles; long axis along the depth = [2,2] x [4,3] = 4 tiles.
  let r = planDrawer({ W: 4 * G + 1, D: 7 * G + 1, ...bedOf('MK4 / MK4S') });
  assert.deepEqual(r.cellsPerTile, [4, 3]);
  assert.deepEqual(r.tiles.map(t => [t.a, t.b]), [[4, 3], [4, 2], [4, 2]]);
  // The same drawer turned 90°: now the long axis goes along the depth.
  r = planDrawer({ W: 7 * G + 1, D: 4 * G + 1, ...bedOf('MK4 / MK4S') });
  assert.deepEqual(r.tiles.map(t => [t.a, t.b]), [[3, 4], [2, 4], [2, 4]]);
});

test('a huge custom bed is capped at the biggest files (10 cells)', () => {
  const r = planDrawer({ W: 12 * G + 1, D: 11 * G + 1, bedX: 1000, bedY: 800 });
  assert.deepEqual(r.cellsPerTile, [10, 10]);
  assert.deepEqual(r.tiles.map(t => [t.a, t.b]), [[6, 6], [6, 6], [6, 5], [6, 5]]);
  assert.ok(r.edges.length === 0);
  assert.ok(planDrawer({ W: 22 * G + 30, D: 2 * G + 30, bedX: 1000, bedY: 800 }).edges.every(e => e.n <= 10));
});

test('edge placement options', () => {
  const bed = bedOf('A1');
  let r = planDrawer({ W: 560, D: 470, edgeX: 'left', edgeY: 'front', ...bed });
  assert.deepEqual(r.gaps, { left: 9, right: 0, back: 0, front: 29 });
  assert.deepEqual(r.edges.map(e => e.side).sort(), ['front', 'front', 'front', 'left', 'left']);
  assert.equal(r.corners.length, 1);
  assert.deepEqual(r.fillers.map(f => f.cuts), [[29]]);
  r = planDrawer({ W: 560, D: 470, edgeX: 'right', edgeY: 'back', ...bed });
  assert.deepEqual(r.gaps, { left: 0, right: 9, back: 29, front: 0 });
  assert.equal(r.tiles[0].x, 0); assert.equal(r.tiles[0].y, 29);
});

test('gaps under 1 mm get no strip; the rest is slack', () => {
  const r = planDrawer({ W: 10 * G + 1.5, D: 4 * G + 1, bedX: 256, bedY: 256 });
  assert.deepEqual(r.gaps, { left: 0, right: 0, back: 0, front: 0 });
  assert.equal(r.slackX, 0.5); assert.equal(r.slackY, 0);
  assert.equal(r.edges.length, 0); assert.equal(r.corners.length, 0);
});

test('clearance is taken off before counting cells', () => {
  assert.equal(planDrawer({ W: 111, D: 111, clear: 1, bedX: 256, bedY: 256 }).nx, 2);
  assert.equal(planDrawer({ W: 111, D: 111, clear: 2, bedX: 256, bedY: 256 }).nx, 1);
});

test('corner fill off: corners listed but nothing to cut', () => {
  const r = planDrawer({ W: 560, D: 470, fillCorners: false, bedX: 256, bedY: 256 });
  assert.equal(r.corners.length, 4);
  assert.ok(r.corners.every(c => !c.filled));
  assert.equal(r.fillers.length, 0);
  assert.ok(r.list.every(l => !l.note));
});

test('heights: stack counts and tallest box', () => {
  const r = planDrawer({ W: 300, D: 300, H: 120, bedX: 256, bedY: 256 });
  assert.equal(r.heights.avail, 114.2);                              // 120 - 2 top clearance - 3.85 base grid
  assert.deepEqual(r.heights.rows.map(x => [x.n, x.h, x.stack]), [[1, 21, 5], [2, 39, 2], [3, 57, 2], [4, 75, 1], [5, 93, 1], [6, 111, 1]]);
  assert.equal(r.heights.tallest, 6);
  assert.equal(planDrawer({ W: 300, D: 300, H: 100, bedX: 256, bedY: 256 }).heights.tallest, 5);
  assert.equal(planDrawer({ W: 300, D: 300, H: 20, bedX: 256, bedY: 256 }).heights.tallest, 0);
});

test('invariants across many drawers and every preset', () => {
  const fits = (l, w, bx, by) => (l <= bx + 0.1 && w <= by + 0.1) || (l <= by + 0.1 && w <= bx + 0.1);
  let plans = 0;
  for (const p of PRINTERS) for (let W = 60; W <= 1200; W += 47) for (let D = 60; D <= 900; D += 53) {
    for (const [edgeX, edgeY] of [['split', 'split'], ['left', 'front'], ['right', 'back']]) {
      const r = planDrawer({ W, D, bedX: p.x, bedY: p.y, edgeX, edgeY }), at = `${p.name} ${W}x${D} ${edgeX}/${edgeY}`;
      assert.ok(!r.error, at + ': ' + r.error);
      plans++;
      // Tiles cover every cell exactly once, each fits the bed and exists as a file (A <= B <= 10).
      assert.equal(r.tiles.reduce((s, t) => s + t.a * t.b, 0), r.nx * r.ny, at);
      for (const t of r.tiles) {
        assert.ok(t.a <= PLAN.MAX_CELLS && t.b <= PLAN.MAX_CELLS, at);
        assert.ok(fits(t.w - 0.1, t.d - 0.1, p.x, p.y), `${at}: tile ${t.a}x${t.b} too big`);
        const m = t.path.match(/BaseGrid_(\d+)x(\d+)\.STL$/); assert.ok(+m[1] <= +m[2], at);
      }
      for (const e of r.edges) {
        assert.ok(e.gap >= 1 && e.gap <= PLAN.MAX_GAP && Number.isInteger(e.gap), `${at}: gap ${e.gap}`);
        assert.ok(e.n >= 1 && e.n <= PLAN.MAX_CELLS && fits(e.n * G, e.gap, p.x, p.y), `${at}: edge ${e.n}`);
      }
      for (const f of r.fillers) assert.ok(f.cuts.reduce((s, c) => s + c, 0) + (f.cuts.length - 1) <= G, at);
      // Tiles, strips and corners cover the used area with no overlaps and stay inside the drawer.
      const g = r.gaps, usedW = g.left + r.gridW + g.right, usedD = g.back + r.gridD + g.front;
      assert.ok(usedW <= W - 1 + 1e-9 && usedD <= D - 1 + 1e-9, at);
      assert.ok(r.slackX >= 0 && r.slackX < 1 && r.slackY >= 0 && r.slackY < 1, at);
      const rects = [...r.tiles, ...r.edges, ...r.corners];
      assert.equal(rects.reduce((s, q) => s + q.w * q.d, 0), usedW * usedD, `${at}: area`);
      for (let i = 0; i < rects.length; i++) {
        const a = rects[i];
        assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= usedW && a.y + a.d <= usedD, `${at}: outside`);
        for (let j = i + 1; j < rects.length; j++) {
          const b = rects[j];
          assert.ok(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.d <= b.y || b.y + b.d <= a.y, `${at}: overlap`);
        }
      }
      // The file list adds up to every piece.
      assert.equal(r.list.reduce((s, l) => s + l.qty, 0), r.tiles.length + r.edges.length + r.fillers.length, at);
    }
  }
  assert.ok(plans > 5000, `checked ${plans} plans`);
});

test('printer presets', () => {
  const keys = PRINTERS.map(p => p.group + '|' + p.name);
  assert.equal(new Set(keys).size, keys.length, 'unique group|name');
  for (const p of PRINTERS) assert.ok(p.x >= G && p.y >= G, p.name);
  // Every `bambu` code must be one the index builder parses, or the Bambu tip can never match a file.
  const src = fs.readFileSync(path.join(__dirname, '..', 'tools', 'build_index.py'), 'utf8');
  const known = JSON.parse(src.match(/^PRINTERS = (\[.*\])$/m)[1]);
  for (const p of PRINTERS) if (p.bambu) assert.ok(known.includes(p.bambu), `${p.name}: ${p.bambu}`);
  // index.html falls back to this preset when a saved one is gone.
  assert.ok(keys.includes('Bambu Lab|A1'));
});

test('placed boxes: links, bad data and overlaps', () => {
  const list = [{ s: 'regular', h: 2, x: 0, y: 0, w: 2, d: 3 }, { s: 'stack', h: 6, x: 2, y: 0, w: 1, d: 1 }];
  assert.equal(boxesToText(list), 'regular.2.0.0.2.3_stack.6.2.0.1.1');
  assert.deepEqual(boxesFromText(boxesToText(list)), list);
  for (const t of ['', 'x', 'regular.2.0.0.2', 'regular.7.0.0.1.1', 'regular.2.-1.0.1.1', 'regular.2.0.0.1.5.1', 'evil.2.0.0.1.1', 'regular.2..0.1.1', 'regular.2.0.0.13.1']) assert.deepEqual(boxesFromText(t), [], t);
  assert.equal(cleanBoxes([list[0], { ...list[0], x: 1, y: 2 }]).length, 1, 'overlap dropped');
  for (const v of [undefined, null, {}, 'x', [null, 3]]) assert.deepEqual(cleanBoxes(v), []);
});

test('first free spot and print bed', () => {
  const b = (x, y, w, d) => ({ s: 'regular', h: 2, x, y, w, d });
  assert.deepEqual(freeSpot([], b(0, 0, 2, 2), 3, 3), b(0, 0, 2, 2));
  assert.deepEqual(freeSpot([b(0, 0, 2, 2)], b(0, 0, 1, 3), 3, 3), b(2, 0, 1, 3));
  assert.deepEqual(freeSpot([b(0, 0, 2, 2)], b(0, 0, 3, 1), 3, 3), b(0, 2, 3, 1));
  assert.equal(freeSpot([b(1, 1, 1, 1)], b(0, 0, 2, 2), 3, 3), null);
  assert.ok(fitsBed(b(0, 0, 4, 4), 220, 220));             // 219.8 mm
  assert.ok(!fitsBed(b(0, 0, 4, 5), 256, 256));            // 274.8 mm
  assert.ok(fitsBed(b(0, 0, 4, 5), 325, 220) && fitsBed(b(0, 0, 5, 4), 220, 325));
});

test('boxes for an object', () => {
  const r1 = v => v.map(x => +x.toFixed(1));
  assert.deepEqual(r1(insideSize({ w: 1, d: 1, h: 2 })), [49.8, 49.8, 32.8]);
  assert.deepEqual(r1(insideSize({ w: 2, d: 3, h: 4 })), [93.8, 148.8, 68.8]);
  assert.deepEqual(r1(insideSize({ w: 1, d: 1, h: 1, stack: true })), [32.4, 32.4, 11]);
  assert.deepEqual(r1(insideSize({ w: 3, d: 0.5, h: 3 })), [148.8, 11.3, 50.8]);      // ribs, unlike 0.5 x 3
  assert.deepEqual(r1(insideSize({ w: 0.5, d: 3, h: 3 })), [21.3, 158.8, 50.8]);
  const all = []; for (let w = 1; w <= 4; w++) for (let d = 1; d <= 4; d++) for (let h = 1; h <= 6; h++) all.push({ w, d, h });
  const find = (L, W, H, tip) => boxesForObject({ L, W, H, tip }, all).map(b => `${b.w}x${b.d} ${b.h}H`);
  assert.deepEqual(find(49, 49, 32), ['1x1 2H']);
  assert.deepEqual(find(49, 49, 33), ['2x2 3H']);             // ribs take 8 mm a side from 3H up
  assert.equal(find(100, 40, 30)[0], '1x2 2H');
  assert.deepEqual(find(40, 100, 30), find(100, 40, 30));    // turned flat
  assert.deepEqual(find(30, 30, 120), []);                   // too tall to stand
  assert.equal(find(30, 30, 120, true)[0], '1x3 2H');        // lying down
  assert.deepEqual(find(300, 300, 10), []);
});
