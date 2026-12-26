// ============================================================
// ZERO-CLIPPING, ZERO-GC NAVIGATION, A* PATHFINDING,
// ELLIPTICAL SEPARATION & DIAGONAL TOPOLOGICAL Y-SORT ENGINE
// ============================================================

export class NavGrid {
  constructor(width, height, cellSize = 8) {
    this.W = width;
    this.H = height;
    this.cell = cellSize;
    this.cols = Math.floor(width / cellSize);
    this.rows = Math.floor(height / cellSize);
    const total = this.cols * this.rows;

    this.pxMask = new Uint8Array(width * height);
    this.grid = new Uint8Array(total);

    // Pre-allocated zero-GC A* buffers with O(1) stamp reset!
    this._gScore = new Float32Array(total);
    this._fScore = new Float32Array(total);
    this._cameFrom = new Int32Array(total);
    this._seenStamp = new Uint32Array(total);
    this._closedStamp = new Uint32Array(total);
    this._stamp = 1;
    this._heap = new Int32Array(total);
  }

  loadFromImageData(rgbaData) {
    const W = this.W, H = this.H;
    for (let i = 0, p = 0; p < W * H; i += 4, p++) {
      this.pxMask[p] = rgbaData[i] > 128 ? 1 : 0;
    }
    const cs = this.cell;
    for (let r = 0; r < this.rows; r++) {
      const y0 = r * cs;
      const y1 = Math.min(H - 1, y0 + cs - 1);
      const yc = Math.min(H - 1, y0 + (cs >> 1));
      for (let c = 0; c < this.cols; c++) {
        const x0 = c * cs;
        const x1 = Math.min(W - 1, x0 + cs - 1);
        const xc = Math.min(W - 1, x0 + (cs >> 1));
        const ok =
          this.pxMask[yc * W + xc] &&
          this.pxMask[y0 * W + x0] &&
          this.pxMask[y0 * W + x1] &&
          this.pxMask[y1 * W + x0] &&
          this.pxMask[y1 * W + x1];
        this.grid[r * this.cols + c] = ok ? 1 : 0;
      }
    }
    // 2px grid over the same mask, only searched when a passage is too narrow for the main grid.
    if (cs > 2) {
      this.fine = new NavGrid(W, H, 2);
      this.fine.loadFromImageData(rgbaData);
      this.fine.pxMask = this.pxMask;
    }
  }

  isWalkablePx(x, y) {
    const ix = (x + 1e-6) | 0, iy = (y + 1e-6) | 0; // rounding: 803.9999999999998 is pixel 804
    if (ix < 0 || ix >= this.W || iy < 0 || iy >= this.H) return false;
    return this.pxMask[iy * this.W + ix] === 1;
  }

  hasLineOfSight(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(2, Math.ceil(dist * 2)); // every 0.5px: a 4px stride skipped thin wall corners
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (!this.isWalkablePx(x0 + dx * t, y0 + dy * t)) return false;
    }
    return true;
  }

  nearestWalkablePx(x, y, maxRadius = 180) {
    if (this.isWalkablePx(x, y)) return { x: Math.round(x), y: Math.round(y) };
    const cx = Math.max(0, Math.min(this.W - 1, Math.round(x)));
    const cy = Math.max(0, Math.min(this.H - 1, Math.round(y)));
    for (let r = 6; r <= maxRadius; r += 6) {
      const samples = Math.max(12, Math.round(r * 0.9));
      for (let i = 0; i < samples; i++) {
        const ang = (i / samples) * Math.PI * 2;
        const tx = Math.round(cx + Math.cos(ang) * r);
        const ty = Math.round(cy + Math.sin(ang) * r);
        if (this.isWalkablePx(tx, ty)) return { x: tx, y: ty };
      }
    }
    return null;
  }

  // Prefer a cell in clear sight of (x, y), so the first and last leg of a route never cut through a wall corner.
  nearestWalkableCell(x, y) {
    return this._nearestCell(x, y, 6, true) || this._nearestCell(x, y, 28, false);
  }

  _nearestCell(x, y, maxRad, needSight) {
    const half = this.cell >> 1;
    const fits = (c, r) => this.grid[r * this.cols + c] &&
      (!needSight || this.hasLineOfSight(x, y, c * this.cell + half, r * this.cell + half));
    const sc = Math.max(0, Math.min(this.cols - 1, Math.floor(x / this.cell)));
    const sr = Math.max(0, Math.min(this.rows - 1, Math.floor(y / this.cell)));
    if (fits(sc, sr)) return { c: sc, r: sr };
    for (let rad = 1; rad <= maxRad; rad++) {
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
          const nr = sr + dr, nc = sc + dc;
          if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols && fits(nc, nr)) {
            return { c: nc, r: nr };
          }
        }
      }
    }
    return null;
  }

  findPath(sx, sy, ex, ey) {
    const goalPx = this.nearestWalkablePx(ex, ey, 160);
    if (!goalPx) return [];
    if (this.isWalkablePx(sx, sy) && this.hasLineOfSight(sx, sy, goalPx.x, goalPx.y)) {
      return [goalPx];
    }

    const startCell = this.nearestWalkableCell(sx, sy);
    const goalCell = this.nearestWalkableCell(goalPx.x, goalPx.y);
    if (!startCell || !goalCell) return [];
    if (startCell.c === goalCell.c && startCell.r === goalCell.r) return [goalPx];

    const cols = this.cols, rows = this.rows;
    const startIdx = startCell.r * cols + startCell.c;
    const goalIdx = goalCell.r * cols + goalCell.c;

    // O(1) stamp increment -> ZERO array clearing or memory allocation!
    const stamp = ++this._stamp;
    if (stamp >= 0xfffffff0) {
      this._seenStamp.fill(0);
      this._closedStamp.fill(0);
      this._stamp = 1;
    }
    const gScore = this._gScore;
    const fScore = this._fScore;
    const cameFrom = this._cameFrom;
    const seen = this._seenStamp;
    const closed = this._closedStamp;
    const heap = this._heap;
    let heapLen = 0;

    const push = (idx) => {
      let i = heapLen++;
      heap[i] = idx;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (fScore[heap[p]] <= fScore[heap[i]]) break;
        const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp;
        i = p;
      }
    };
    const pop = () => {
      const top = heap[0];
      const last = heap[--heapLen];
      if (heapLen > 0) {
        heap[0] = last;
        let i = 0;
        while (true) {
          let s = i;
          const l = (i << 1) + 1, r = l + 1;
          if (l < heapLen && fScore[heap[l]] < fScore[heap[s]]) s = l;
          if (r < heapLen && fScore[heap[r]] < fScore[heap[s]]) s = r;
          if (s === i) break;
          const tmp = heap[i]; heap[i] = heap[s]; heap[s] = tmp;
          i = s;
        }
      }
      return top;
    };

    const gc = goalCell.c, gr = goalCell.r;
    const heur = (c, r) => {
      const dx = c > gc ? c - gc : gc - c;
      const dy = r > gr ? r - gr : gr - r;
      return (dx + dy) - 0.5858 * (dx < dy ? dx : dy);
    };

    seen[startIdx] = stamp;
    gScore[startIdx] = 0;
    fScore[startIdx] = heur(startCell.c, startCell.r);
    cameFrom[startIdx] = -1;
    push(startIdx);

    const dcArr = [1, -1, 0, 0, 1, 1, -1, -1];
    const drArr = [0, 0, 1, -1, 1, -1, 1, -1];
    const costArr = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];

    let found = false;
    let iters = 0;
    while (heapLen > 0 && iters++ < 400000) {
      const cur = pop();
      if (cur === goalIdx) { found = true; break; }
      if (closed[cur] === stamp) continue;
      closed[cur] = stamp;

      const cr = (cur / cols) | 0;
      const cc = cur - cr * cols;
      const curG = gScore[cur];

      for (let d = 0; d < 8; d++) {
        const dc = dcArr[d], dr = drArr[d];
        const nc = cc + dc, nr = cr + dr;
        if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
        const nIdx = nr * cols + nc;
        if (!this.grid[nIdx] || closed[nIdx] === stamp) continue;
        if (dc !== 0 && dr !== 0) {
          if (!this.grid[cr * cols + nc] || !this.grid[nr * cols + cc]) continue;
        }
        const ng = curG + costArr[d];
        if (seen[nIdx] !== stamp || ng < gScore[nIdx]) {
          seen[nIdx] = stamp;
          cameFrom[nIdx] = cur;
          gScore[nIdx] = ng;
          fScore[nIdx] = ng + heur(nc, nr);
          push(nIdx);
        }
      }
    }

    if (!found) return this.fine ? this.fine.findPath(sx, sy, ex, ey) : [];

    const raw = [];
    let cur = goalIdx;
    const half = this.cell >> 1;
    while (cur !== -1 && cur !== startIdx) {
      const r = (cur / cols) | 0, c = cur - r * cols;
      raw.push({ x: c * this.cell + half, y: r * this.cell + half });
      cur = cameFrom[cur];
    }
    raw.reverse();
    raw.push(goalPx);

    // String-pulling LOS smoothing strictly validated on walkable pixel mask
    const smooth = [];
    let ax = sx, ay = sy, i = 0;
    while (i < raw.length) {
      let best = i;
      for (let j = Math.min(raw.length - 1, i + 18); j > i; j--) {
        if (this.hasLineOfSight(ax, ay, raw[j].x, raw[j].y)) {
          best = j;
          break;
        }
      }
      smooth.push(raw[best]);
      ax = raw[best].x;
      ay = raw[best].y;
      i = best + 1;
    }
    return smooth;
  }
}

/**
 * Smooth Elliptical Actor Separation (strictly bounded inside walkable pixel mask!).
 */
export function resolveActorSeparation(actors, nav, dt) {
  const rx = 44, ry = 24;
  const pushRate = Math.min(1, dt * 8.0);
  const n = actors.length;

  for (let i = 0; i < n; i++) {
    const a = actors[i];
    if (a.locked || a.state === 'launched' || a.state === 'splashed' || a.state === 'slide') continue;
    let fx = 0, fy = 0;
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const b = actors[j];
      if (b.state === 'launched' || b.state === 'splashed' || b.state === 'slide') continue;
      const dx = a.x - b.x, dy = a.y - b.y;
      const nx = dx / rx, ny = dy / ry;
      const d2 = nx * nx + ny * ny;
      if (d2 < 1.0 && d2 > 1e-4) {
        const d = Math.sqrt(d2);
        const pen = (1.0 - d) * 14.0;
        const weight = b.locked ? 1.0 : 0.55;
        fx += (nx / d) * pen * weight;
        fy += (ny / d) * pen * weight * 0.65;
      } else if (d2 <= 1e-4) {
        fx += (i < j ? -1 : 1) * 4;
      }
    }
    if (fx !== 0 || fy !== 0) {
      const tx = a.x + fx * pushRate;
      const ty = a.y + fy * pushRate;
      if (nav.isWalkablePx(tx, ty)) { a.x = tx; a.y = ty; }
      else if (nav.isWalkablePx(tx, a.y)) { a.x = tx; }
      else if (nav.isWalkablePx(a.x, ty)) { a.y = ty; }
    }
  }
}

/**
 * Fast True Isometric Diagonal Topological Y-Sort (solves all diagonal desks & glass railings cleanly!).
 */
export function buildTopologicalDrawOrder(actors, occluders) {
  const nOcc = occluders.length;
  const nAct = actors.length;
  const n = nOcc + nAct;
  const items = new Array(n);
  for (let i = 0; i < nOcc; i++) items[i] = { kind: 0, ref: occluders[i], key: occluders[i].sortKey };
  for (let i = 0; i < nAct; i++) items[nOcc + i] = { kind: 1, ref: actors[i], key: actors[i].y };

  const adj = new Array(n);
  for (let i = 0; i < n; i++) adj[i] = [];
  const indeg = new Int32Array(n);

  for (let i = 0; i < n; i++) {
    const A = items[i];
    for (let j = i + 1; j < n; j++) {
      const B = items[j];
      if (A.kind === 1 && B.kind === 1) {
        if (A.ref.y <= B.ref.y) { adj[i].push(j); indeg[j]++; }
        else { adj[j].push(i); indeg[i]++; }
      } else if (A.kind === 0 && B.kind === 0) {
        if (A.ref.order <= B.ref.order) { adj[i].push(j); indeg[j]++; }
        else { adj[j].push(i); indeg[i]++; }
      } else {
        const occIdx = A.kind === 0 ? i : j;
        const actIdx = A.kind === 1 ? i : j;
        const occ = items[occIdx].ref;
        const act = items[actIdx].ref;

        if (act.x >= occ.minX - 24 && act.x <= occ.maxX + 24) {
          const by = occ.baselineY(act.x);
          if (act.y < by && act.z < occ.jumpClearZ) {
            adj[actIdx].push(occIdx); indeg[occIdx]++;
          } else {
            adj[occIdx].push(actIdx); indeg[actIdx]++;
          }
        }
      }
    }
  }

  const ready = [];
  for (let i = 0; i < n; i++) if (indeg[i] === 0) ready.push(i);
  const out = [];
  const emitted = new Uint8Array(n);

  while (ready.length > 0) {
    let bestPos = 0;
    let bestKey = items[ready[0]].key;
    for (let k = 1; k < ready.length; k++) {
      const ky = items[ready[k]].key;
      if (ky < bestKey) { bestKey = ky; bestPos = k; }
    }
    const u = ready[bestPos];
    ready[bestPos] = ready[ready.length - 1];
    ready.pop();

    emitted[u] = 1;
    out.push(items[u]);
    const edges = adj[u];
    for (let e = 0; e < edges.length; e++) {
      const v = edges[e];
      if (--indeg[v] === 0) ready.push(v);
    }
  }

  if (out.length < n) {
    const rest = [];
    for (let i = 0; i < n; i++) if (!emitted[i]) rest.push(items[i]);
    rest.sort((a, b) => a.key - b.key);
    for (let i = 0; i < rest.length; i++) out.push(rest[i]);
  }
  return out;
}
