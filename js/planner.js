// Drawer planner: pure functions, no DOM. Used by index.html and tested in Node.
// Facts measured from the Master set STLs (2026-05-26):
//  - grid pitch 55 mm; BaseGrid_AxB is A*55-0.1 mm, 3.85 mm thick, files exist only for A <= B <= 10
//  - Edgegrid_N Grid + Gmm is exactly N*55 mm long and G mm wide (N 1-10, G 1-54), 4 mm thick
//  - box height nH = 21 + 18*(n-1) mm
const PLAN = { GRID: 55, MAX_CELLS: 10, BASE_T: 3.85, MAX_GAP: 54 };

// Bed sizes are the printable X x Y area in mm. Check your slicer if unsure.
const PRINTERS = [
  { group: 'Bambu Lab', name: 'A1 mini', x: 180, y: 180, bambu: 'Mini' },
  { group: 'Bambu Lab', name: 'A1', x: 256, y: 256, bambu: 'A1' },
  { group: 'Bambu Lab', name: 'P1P', x: 256, y: 256, bambu: 'P1P' },
  { group: 'Bambu Lab', name: 'P1S', x: 256, y: 256, bambu: 'P1S' },
  // P2S: 256 x 256 x 256 mm (bambulab.com/en/p2s/specs).
  { group: 'Bambu Lab', name: 'P2S', x: 256, y: 256 },
  { group: 'Bambu Lab', name: 'X1 Carbon / X1E', x: 256, y: 256, bambu: 'X1C' },
  // X2D: 256 x 256 with the main nozzle, 235.5 x 256 with the auxiliary nozzle or both (Bambu buying guide, X2D FAQ).
  { group: 'Bambu Lab', name: 'X2D, main nozzle', x: 256, y: 256 },
  { group: 'Bambu Lab', name: 'X2D, both nozzles', x: 235.5, y: 256 },
  // H2D: 325 x 320 with one nozzle, 300 x 320 with both. The 350 mm "total" can't be used by a single nozzle.
  { group: 'Bambu Lab', name: 'H2D, single nozzle', x: 325, y: 320, bambu: 'H2D' },
  { group: 'Bambu Lab', name: 'H2D, both nozzles', x: 300, y: 320, bambu: 'H2D' },
  // H2C: 325 x 320 left nozzle, 300 x 320 shared by both (wiki.bambulab.com/en/h2/manual/max-printable-area).
  { group: 'Bambu Lab', name: 'H2C, single nozzle', x: 325, y: 320, bambu: 'H2C' },
  { group: 'Bambu Lab', name: 'H2C, both nozzles', x: 300, y: 320, bambu: 'H2C' },
  { group: 'Bambu Lab', name: 'H2S', x: 340, y: 320, bambu: 'H2S' },
  // P3C and H3C (tool changers): build volume from Bambu's buying guide (bambulab.com/en/support/buying-guide).
  // No `bambu` key yet: the Master set (2026-05-26) has no ready-made 3MF projects for them.
  { group: 'Bambu Lab', name: 'P3C', x: 256, y: 256 },
  { group: 'Bambu Lab', name: 'H3C', x: 330, y: 320 },
  { group: 'Prusa', name: 'MINI+', x: 180, y: 180 },
  { group: 'Prusa', name: 'MK4 / MK4S', x: 250, y: 210 },
  { group: 'Prusa', name: 'CORE One', x: 250, y: 220 },
  { group: 'Prusa', name: 'XL', x: 360, y: 360 },
  { group: 'Creality', name: 'Ender-3 V3', x: 220, y: 220 },
  { group: 'Creality', name: 'K1', x: 220, y: 220 },
  { group: 'Creality', name: 'K1 Max', x: 300, y: 300 },
  { group: 'Voron', name: '2.4 (350)', x: 350, y: 350 },
];

const boxHeight = n => 21 + 18 * (n - 1);

// Split n cells into the fewest near-equal parts of at most L cells each.
function splitCells(n, L) {
  if (n <= 0) return [];
  const k = Math.ceil(n / L), base = Math.floor(n / k), rem = n % k;
  return Array.from({ length: k }, (_, i) => base + (i < rem ? 1 : 0));
}

const baseFile = (a, b) => `01_Boxes and grids/Base grids/BaseGrid_${Math.min(a, b)}x${Math.max(a, b)}.STL`;
const edgeFile = (n, g) => `01_Boxes and grids/Edgegrids/Edgegrid_${n} Grid + ${g}mm.STL`;

function sideGaps(total, mode) {           // mode: 'start' | 'end' | 'split'
  const t = Math.floor(total + 1e-6);
  let a = mode === 'end' ? 0 : mode === 'start' ? t : Math.floor(t / 2);
  let b = t - a;
  return [a >= 1 ? a : 0, b >= 1 ? b : 0];
}

function planDrawer({ W, D, H = 0, clear = 1, topClear = 2, bedX, bedY, edgeX = 'split', edgeY = 'split', fillCorners = true }) {
  const G = PLAN.GRID;
  W = +W; D = +D; H = +H || 0; clear = +clear || 0; topClear = +topClear || 0; bedX = +bedX; bedY = +bedY;
  if (!(W > 0 && D > 0)) return { error: 'Enter the inside width and depth of your drawer.' };
  if (!(bedX > 0 && bedY > 0)) return { error: 'Pick a printer or enter a bed size.' };
  const nx = Math.floor((W - clear + 0.1) / G), ny = Math.floor((D - clear + 0.1) / G);
  if (nx < 1 || ny < 1) return { error: `The drawer must be at least ${G + clear} mm in both directions to fit one grid cell.` };
  const Lbig = Math.min(PLAN.MAX_CELLS, Math.floor((Math.max(bedX, bedY) + 0.1) / G));
  const Lsmall = Math.min(PLAN.MAX_CELLS, Math.floor((Math.min(bedX, bedY) + 0.1) / G));
  if (Lsmall < 1) return { error: `The print bed must be at least ${G} mm in both directions.` };

  // Base tiles: try the long bed axis along the drawer width, then along the depth. Keep the fewer tiles.
  const optA = [splitCells(nx, Lbig), splitCells(ny, Lsmall)], optB = [splitCells(nx, Lsmall), splitCells(ny, Lbig)];
  const [px, py] = optA[0].length * optA[1].length <= optB[0].length * optB[1].length ? optA : optB;

  const [left, right] = sideGaps(W - clear - nx * G, edgeX === 'left' ? 'start' : edgeX === 'right' ? 'end' : 'split');
  const [back, front] = sideGaps(D - clear - ny * G, edgeY === 'back' ? 'start' : edgeY === 'front' ? 'end' : 'split');
  const x0 = left, y0 = back;                                     // y grows from the back (top of the drawing) to the front

  const tiles = [];
  let yy = y0;
  for (const b of py) {
    let xx = x0;
    for (const a of px) { tiles.push({ x: xx, y: yy, w: a * G, d: b * G, a, b, path: baseFile(a, b) }); xx += a * G; }
    yy += b * G;
  }

  const edges = [], Le = Lbig;
  const strip = (side, cells, gap, horizontal, fixed, start) => {
    if (!gap) return;
    let pos = start;
    for (const n of splitCells(cells, Le)) {
      edges.push(horizontal ? { side, x: pos, y: fixed, w: n * G, d: gap, n, gap, path: edgeFile(n, gap) }
                            : { side, x: fixed, y: pos, w: gap, d: n * G, n, gap, path: edgeFile(n, gap) });
      pos += n * G;
    }
  };
  strip('left', ny, left, false, 0, y0);
  strip('right', ny, right, false, x0 + nx * G, y0);
  strip('back', nx, back, true, 0, x0);
  strip('front', nx, front, true, y0 + ny * G, x0);
  // Corners where a side strip meets a back/front strip. No file is that small, so we cut them from
  // Edgegrid_1 Grid + <side gap>mm (55 mm long): one piece can give both corners on a side if they fit.
  const corners = [], fillers = [], KERF = 1;
  for (const [side, cx, cw] of [['left', 0, left], ['right', x0 + nx * G, right]]) {
    const mine = [];
    for (const [cy, cd] of [[0, back], [y0 + ny * G, front]]) if (cw && cd) { const c = { side, x: cx, y: cy, w: cw, d: cd, filled: !!fillCorners }; corners.push(c); mine.push(c); }
    if (!fillCorners || !mine.length) continue;
    const pieces = [];                                 // first-fit packing of corner lengths into 55 mm pieces
    for (const c of mine) { const pc = pieces.find(p => p.used + KERF + c.d <= G); if (pc) { pc.cuts.push(c.d); pc.used += KERF + c.d; } else pieces.push({ cuts: [c.d], used: c.d }); }
    for (const pc of pieces) fillers.push({ side, gap: cw, cuts: pc.cuts, path: edgeFile(1, cw) });
  }

  // Heights: conservative, it assumes boxes don't nest into the grid or into each other.
  let heights = null;
  if (H > 0) {
    const avail = H - topClear - PLAN.BASE_T;
    heights = { avail: Math.round(avail * 10) / 10, rows: [1, 2, 3, 4, 5, 6].map(n => ({ n, h: boxHeight(n), stack: Math.max(0, Math.floor(avail / boxHeight(n))) })) };
    heights.tallest = heights.rows.filter(r => r.stack >= 1).map(r => r.n).pop() || 0;
  }

  const count = {};
  for (const p of [...tiles, ...edges]) count[p.path] = (count[p.path] || 0) + 1;
  const list = Object.entries(count).map(([path, qty]) => ({ path, qty, note: '' })).sort((a, b) => a.path.localeCompare(b.path, undefined, { numeric: true }));
  const fcount = {};
  for (const f of fillers) { const note = `corner filler: cut into ${f.cuts.map(c => c + ' mm').join(' + ')} long pieces`; const k = f.path + '|' + note; (fcount[k] ??= { path: f.path, qty: 0, note }).qty++; }
  list.push(...Object.values(fcount));

  return { W, D, nx, ny, gridW: nx * G, gridD: ny * G, gaps: { left, right, back, front }, slackX: +(W - clear - nx * G - left - right).toFixed(1),
    slackY: +(D - clear - ny * G - back - front).toFixed(1), tiles, edges, corners, fillers, heights, list, cellsPerTile: [Lbig, Lsmall] };
}

// ---- Boxes placed in the drawer ----
// A placed box is { s: style id, h: height 1-6, x, y: cell of its back-left corner, w, d: size in cells }.
const PLACED_STYLES = ['regular', 'stack', 'split'], MAX_BOXES = 500;
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.d && b.y < a.y + a.d;

// Keep only valid boxes that don't overlap an earlier one. For data from links and browser storage.
function cleanBoxes(list) {
  const out = [], int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  for (const b of Array.isArray(list) ? list : []) {
    if (out.length >= MAX_BOXES) break;
    if (!b || !PLACED_STYLES.includes(b.s) || !int(b.h, 1, 6) || !int(b.w, 1, 12) || !int(b.d, 1, 12) || !int(b.x, 0, 999) || !int(b.y, 0, 999)) continue;
    const c = { s: b.s, h: b.h, x: b.x, y: b.y, w: b.w, d: b.d };
    if (!out.some(o => overlaps(o, c))) out.push(c);
  }
  return out;
}

// Link form: style.height.x.y.w.d, joined with "_".
const boxesToText = list => list.map(b => [b.s, b.h, b.x, b.y, b.w, b.d].join('.')).join('_');
const boxesFromText = text => cleanBoxes(text.split('_').filter(t => t.split('.').length === 6).map(t => { const [s, ...n] = t.split('.'); const [h, x, y, w, d] = n.map(v => v === '' ? NaN : +v); return { s, h, x, y, w, d }; }));

// First free place for a box, row by row from the back-left corner. Null when there is none.
function freeSpot(list, box, nx, ny) {
  for (let y = 0; y + box.d <= ny; y++) for (let x = 0; x + box.w <= nx; x++) {
    const c = { ...box, x, y };
    if (!list.some(o => overlaps(o, c))) return c;
  }
  return null;
}

// A box is 0.2 mm smaller than its cells in both directions.
function fitsBed(box, bedX, bedY) {
  const w = box.w * PLAN.GRID - 0.2, d = box.d * PLAN.GRID - 0.2;
  return (w <= bedX && d <= bedY) || (d <= bedX && w <= bedY);
}

// ---- Find a box by object size ----
// Free room inside a box in mm, rounded down. Checked against all 3,588 open boxes of the 2026-05-26 set:
// nothing above the 6.2 mm floor ridges reaches further in from the outside than `side`. Split boxes have 10 mm floor
// ridges, so don't use this for them. (Regular and Split 6H 1x5 are saved lying on their side in that set.)
// Stackable boxes have a lip, and the box above needs the top 3.8 mm.
function insideSize({ w, d, h, stack = false }) {
  const small = w < 1 || (w < 2 && w * d <= 1.5);                 // no ribs in the smallest boxes
  const side = stack ? (h === 1 ? 11.2 : h === 2 || small ? 4.7 : 8) : (h === 1 ? 4.5 : h === 2 ? 2.5 : small ? 3 : 8);
  const mm = n => n * PLAN.GRID - 0.2 - 2 * side;
  return [mm(w), mm(d), boxHeight(h) - 6.2 - (stack ? 3.8 : 0)];
}

// Boxes ({ w, d, h }) an object of L x W x H mm fits in, smallest footprint first. The object may be turned flat, and
// with `tip` also laid on its side. A box is left out when a smaller one that is no taller also works.
function boxesForObject({ L, W, H, tip = false }, boxes, stack = false) {
  const ways = [[L, W, H]]; if (tip) ways.push([L, H, W], [W, H, L]);
  const fits = r => ways.some(([a, b, c]) => c <= r[2] && ((a <= r[0] && b <= r[1]) || (b <= r[0] && a <= r[1])));
  const hits = boxes.map(b => ({ ...b, room: insideSize({ ...b, stack }) })).filter(b => fits(b.room))
    .sort((a, b) => a.w * a.d - b.w * b.d || a.h - b.h || Math.abs(a.w - a.d) - Math.abs(b.w - b.d) || a.w - b.w);
  const out = [], within = (a, b) => (a.w <= b.w && a.d <= b.d) || (a.d <= b.w && a.w <= b.d);
  for (const b of hits) if (!out.some(o => o.h <= b.h && within(o, b))) out.push(b);
  return out;
}

if (typeof module !== 'undefined') module.exports = { planDrawer, splitCells, PRINTERS, PLAN, overlaps, cleanBoxes, boxesToText, boxesFromText, freeSpot, fitsBed, insideSize, boxesForObject };
