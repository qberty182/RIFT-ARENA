/* RIFT ARENA - navigation graph built from the arena geometry */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const WY = RA.WALKWAY_Y;
  const PY = RA.PLATFORM_Y;

  // Shared navigation finalizer: auto-connects nearby nodes on the same level,
  // builds the A* helpers and runs a reachability sanity check.
  // cfg: { nodes, adj, indexByKey, extra, startNode }
  RA.finalizeNavigation = function (arena, cfg) {
    const nodes = cfg.nodes;
    const adj = cfg.adj;
    const indexByKey = cfg.indexByKey || new Map();
    const n = nodes.length;
    const addEdge = (a, b, type, directed) => {
      if (a === b || a === undefined || b === undefined || a < 0 || b < 0 || a >= n || b >= n) return;
      if (adj[a].some((e) => e.to === b)) return;
      const A = nodes[a], B = nodes[b];
      const dist = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
      const cost = type === 'pad' ? dist * 0.55 : dist;
      adj[a].push({ to: b, type: type || 'walk', cost });
      nodes[a].edges.push(b);
      if (!directed) {
        adj[b].push({ to: a, type: type || 'walk', cost });
        nodes[b].edges.push(a);
      }
    };

    // ---------------------------------------------------------- auto-connect nearby nodes on the same level
    const walkable = (a, b) => {
      const dx = b.x - a.x, dz = b.z - a.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 1e-3) return true;
      const steps = Math.max(4, Math.ceil(dist / 0.42));
      const y = a.y;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        const x = a.x + dx * t, z = a.z + dz * t;
        if (arena.collidesAt(x, y + 0.09, z, 0.27, 1.54)) return false;
        const fh = arena.floorHeightAt(x, z, y + 0.6, 0.04);
        if (fh < y - 0.6) return false;
      }
      return true;
    };
    let autoEdges = 0;
    // Avoid creating auto-links that skim across a jump pad on the ground (unless a pad node is an endpoint),
    // so bots only get launched when they actually path to the pad.
    const passesPad = (a, b) => {
      if (Math.abs(a.y) > 0.5 || !arena.pads || !arena.pads.length) return false;
      if (a.type === 'pad' || b.type === 'pad') return false;
      const dx = b.x - a.x, dz = b.z - a.z;
      const l2 = dx * dx + dz * dz;
      if (l2 < 1e-6) return false;
      for (let k = 0; k < arena.pads.length; k++) {
        const p = arena.pads[k];
        let t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2;
        t = Math.max(0, Math.min(1, t));
        const qx = a.x + dx * t, qz = a.z + dz * t;
        if (Math.hypot(qx - p.x, qz - p.z) < 1.12) return true;
      }
      return false;
    };
    for (let i = 0; i < n; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < n; j++) {
        const b = nodes[j];
        if (Math.abs(a.y - b.y) > 0.06) continue;
        const dx = a.x - b.x, dz = a.z - b.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < 0.36 || d2 > 36.0) continue;
        // avoid duplicate checking if already connected by an explicit edge
        if (adj[i].some((e) => e.to === j)) continue;
        if (passesPad(a, b)) continue;
        if (walkable(a, b)) {
          addEdge(i, j, 'walk');
          autoEdges++;
        }
      }
    }

    // ---------------------------------------------------------- nearest node + A*
    const nearestNode = (x, y, z, opts) => {
      const o = opts || {};
      let best = -1, bestScore = Infinity;
      const yw = o.yWeight === undefined ? 8 : o.yWeight;
      const maxDy = o.maxDy === undefined ? 99 : o.maxDy;
      for (let i = 0; i < n; i++) {
        const nd = nodes[i];
        const dy = Math.abs(nd.y - y);
        if (dy > maxDy) continue;
        if (o.filter && !o.filter(nd)) continue;
        const score = Math.hypot(nd.x - x, nd.z - z) + dy * yw;
        if (score < bestScore) { bestScore = score; best = i; }
      }
      return best;
    };
    const nearestNodeToItem = (item) => nearestNode(item.pos.x, item.pos.y, item.pos.z);

    const findPath = (start, goal) => {
      if (start < 0 || goal < 0) return [];
      if (start === goal) return [start];
      const gScore = new Float32Array(n).fill(Infinity);
      const fScore = new Float32Array(n).fill(Infinity);
      const came = new Int32Array(n).fill(-1);
      const closed = new Uint8Array(n);
      gScore[start] = 0;
      const h = (id) => {
        const a = nodes[id], b = nodes[goal];
        return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) * 0.5;
      };
      fScore[start] = h(start);
      const heap = [{ id: start, f: fScore[start] }];
      const push = (id, f) => {
        heap.push({ id, f });
        let i = heap.length - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (heap[p].f <= heap[i].f) break;
          const tmp = heap[p]; heap[p] = heap[i]; heap[i] = tmp; i = p;
        }
      };
      const pop = () => {
        const top = heap[0];
        const last = heap.pop();
        if (heap.length) {
          heap[0] = last;
          let i = 0;
          for (;;) {
            const l = i * 2 + 1, r = l + 1;
            let m = i;
            if (l < heap.length && heap[l].f < heap[m].f) m = l;
            if (r < heap.length && heap[r].f < heap[m].f) m = r;
            if (m === i) break;
            const tmp = heap[m]; heap[m] = heap[i]; heap[i] = tmp; i = m;
          }
        }
        return top;
      };
      while (heap.length) {
        const cur = pop().id;
        if (closed[cur]) continue;
        if (cur === goal) {
          const path = [cur];
          let c = cur;
          while (came[c] !== -1) { c = came[c]; path.push(c); }
          path.reverse();
          return path;
        }
        closed[cur] = 1;
        const edges = adj[cur];
        for (let k = 0; k < edges.length; k++) {
          const e = edges[k];
          if (closed[e.to]) continue;
          const tentative = gScore[cur] + e.cost;
          if (tentative < gScore[e.to]) {
            came[e.to] = cur;
            gScore[e.to] = tentative;
            fScore[e.to] = tentative + h(e.to);
            push(e.to, fScore[e.to]);
          }
        }
      }
      return [];
    };

    const nav = Object.assign({
      nodes, adj, nearestNode, nearestNodeToItem, findPath, indexByKey, walkable,
      stats: { nodes: n, edges: adj.reduce((s, a) => s + a.length, 0), autoEdges },
      nodePos: (id) => {
        const nd = nodes[id];
        return { x: nd.x, y: nd.y, z: nd.z };
      },
    }, cfg.extra || {});
    arena.nav = nav;

    // keep spawn points linked to their nearest nav node
    for (const sp of arena.spawnPoints) sp.node = nearestNode(sp.x, sp.y, sp.z);
    // console-only sanity check that every node can be reached from a ground node
    try {
      const seen = new Uint8Array(n);
      let start = cfg.startNode !== undefined ? cfg.startNode : nearestNode(0, 0, -18);
      if (start < 0) {
        for (let i = 0; i < n; i++) {
          if (nodes[i].type === 'ground' || nodes[i].type === 'platform' || nodes[i].type === 'pad') { start = i; break; }
        }
      }
      if (start < 0 && n) start = 0;
      const q = n ? [start] : []; if (n) seen[start] = 1; let count = 0;
      while (q.length) {
        const c = q.pop(); count++;
        for (const e of adj[c]) if (!seen[e.to]) { seen[e.to] = 1; q.push(e.to); }
      }
      const unreachable = [];
      for (let i = 0; i < n; i++) if (!seen[i]) unreachable.push(nodes[i].type + '@' + nodes[i].x.toFixed(1) + ',' + nodes[i].y.toFixed(1) + ',' + nodes[i].z.toFixed(1));
      nav.stats.reachable = count;
      nav.stats.unreachable = unreachable;
      if (unreachable.length) console.warn('[RIFT] unreachable nav nodes:', unreachable);
    } catch (e) { console.warn('nav check failed', e); }
    console.info('[RIFT] navigation (' + (arena.mapId || 'rift') + '):', nav.stats.nodes, 'nodes,', nav.stats.edges, 'directed edges,', nav.stats.reachable, 'reachable');
    return nav;
  };

  RA.buildNavigation = function (arena) {
    const nodes = [];
    const adj = [];
    const indexByKey = new Map();
    const addNode = (x, y, z, type, key) => {
      const id = nodes.length;
      nodes.push({ id, x, y, z, type, edges: [] });
      adj.push([]);
      if (key) indexByKey.set(key, id);
      return id;
    };
    const addEdge = (a, b, type, directed) => {
      if (a === b || a === undefined || b === undefined || a < 0 || b < 0) return;
      if (adj[a].some((e) => e.to === b)) return;
      const A = nodes[a], B = nodes[b];
      const dist = Math.hypot(A.x - B.x, A.y - B.y, A.z - B.z);
      const cost = type === 'pad' ? dist * 0.55 : dist;
      adj[a].push({ to: b, type: type || 'walk', cost });
      nodes[a].edges.push(b);
      if (!directed) {
        adj[b].push({ to: a, type: type || 'walk', cost });
        nodes[b].edges.push(a);
      }
    };
    const r3 = (v) => Math.round(v * 100) / 100;

    // ---------------------------------------------------------- 1. ground grid
    const coords = [];
    for (let i = 0; i <= 14; i++) coords.push(-25.2 + i * 3.6);
    const gy = 0.003;
    for (const z of coords) {
      for (const x of coords) {
        if (arena.collidesAt(x, gy + 0.07, z, 0.31, 1.66)) continue;
        const fh = arena.floorHeightAt(x, z, gy + 0.6, 0.05);
        if (fh < gy - 0.1) continue;
        addNode(x, gy, z, 'ground', 'g:' + r3(x) + ':' + r3(z));
      }
    }

    // ---------------------------------------------------------- 2. central platform
    const pc = [-5.2, -2.6, 0, 2.6, 5.2];
    const py = PY + 0.003;
    for (let iz = 0; iz < pc.length; iz++) {
      for (let ix = 0; ix < pc.length; ix++) {
        const x = pc[ix], z = pc[iz];
        if (arena.collidesAt(x, py + 0.07, z, 0.31, 1.66)) continue;
        const fh = arena.floorHeightAt(x, z, py + 0.6, 0.05);
        if (fh < PY - 0.05) continue;
        addNode(x, py, z, 'platform', 'p:' + ix + ':' + iz);
      }
    }

    // ---------------------------------------------------------- 3. short platform stairs
    const pdirs = [
      { name: 'E', dx: 1, dz: 0, edge: 'p:4:2' },
      { name: 'W', dx: -1, dz: 0, edge: 'p:0:2' },
      { name: 'N', dx: 0, dz: -1, edge: 'p:2:0' },
      { name: 'S', dx: 0, dz: 1, edge: 'p:2:4' },
    ];
    for (const d of pdirs) {
      const footX = d.dx * 9.25, footZ = d.dz * 9.25;
      const foot = addNode(footX, gy, footZ, 'pfoot', 'pf:' + d.name);
      const chain = [indexByKey.get(d.edge)];
      for (let k = 1; k <= 3; k++) {
        const dist = 6.5 + (k - 0.5) * 0.62;
        const id = addNode(d.dx * dist, PY - k * 0.45 + 0.003, d.dz * dist, 'pstep', 'ps:' + d.name + ':' + k);
        chain.push(id);
      }
      chain.push(foot);
      for (let i = 0; i < chain.length - 1; i++) addEdge(chain[i], chain[i + 1], 'stair');
      // corridor exits on both sides of the low cover barricades
      const px = -d.dz, pz = d.dx, off = 2.65;
      for (const s of [-1, 1]) {
        const cid = addNode(footX + px * off * s, gy, footZ + pz * off * s, 'pcorr', 'pc:' + d.name + ':' + s);
        addEdge(foot, cid, 'walk');
      }
    }

    // ---------------------------------------------------------- 4. upper walkways
    const wy = WY + 0.003;
    const wcoords = [];
    for (let z = -25.2; z <= 25.21; z += 3.6) wcoords.push(Math.round(z * 100) / 100);
    const ncoords = [];
    for (let x = -21.6; x <= 21.61; x += 3.6) ncoords.push(Math.round(x * 100) / 100);
    for (const z of wcoords) {
      addNode(-25.6, wy, z, 'walkway', 'w:' + r3(-25.6) + ':' + r3(z));
      addNode(25.6, wy, z, 'walkway', 'w:' + r3(25.6) + ':' + r3(z));
    }
    for (const x of ncoords) {
      addNode(x, wy, -25.6, 'walkway', 'w:' + r3(x) + ':' + r3(-25.6));
      addNode(x, wy, 25.6, 'walkway', 'w:' + r3(x) + ':' + r3(25.6));
    }
    addNode(-25.6, wy, -8.9, 'wattach', 'wa:W');
    addNode(25.6, wy, 8.9, 'wattach', 'wa:E');
    addNode(8.9, wy, -25.6, 'wattach', 'wa:N');
    addNode(-8.9, wy, 25.6, 'wattach', 'wa:S');

    // ---------------------------------------------------------- 5. tower stairs to walkways
    const RISE = WY / 12, DEPTH = 0.62;
    const tspecs = [
      { name: 'W', axis: 'z', dir: 1, cross: -21.0, start: -16.2, land: [-20.7, -8.95] },
      { name: 'E', axis: 'z', dir: -1, cross: 21.0, start: 16.2, land: [20.7, 8.95] },
      { name: 'N', axis: 'x', dir: -1, cross: -21.0, start: 16.2, land: [8.95, -20.7] },
      { name: 'S', axis: 'x', dir: 1, cross: 21.0, start: -16.2, land: [-8.95, 20.7] },
    ];
    const towerMeta = {};
    for (const sp of tspecs) {
      let footX, footZ;
      if (sp.axis === 'z') { footX = sp.cross; footZ = sp.start - sp.dir * 1.3; }
      else { footZ = sp.cross; footX = sp.start - sp.dir * 1.3; }
      const foot = addNode(footX, gy, footZ, 'tfoot', 'tf:' + sp.name);
      const chain = [foot];
      const mids = [];
      for (const i of [3, 6, 9, 12]) {
        const along = sp.start + sp.dir * (i - 0.5) * DEPTH;
        const y = i * RISE + 0.003;
        let x, z;
        if (sp.axis === 'z') { x = sp.cross; z = along; } else { x = along; z = sp.cross; }
        const id = addNode(x, y, z, 'tstep', 'ts:' + sp.name + ':' + i);
        chain.push(id);
        mids.push(id);
      }
      const landing = addNode(sp.land[0], wy, sp.land[1], 'tland', 'tl:' + sp.name);
      chain.push(landing);
      for (let i = 0; i < chain.length - 1; i++) addEdge(chain[i], chain[i + 1], 'stair');
      towerMeta[sp.name] = { foot, mids, top: mids[mids.length - 1], landing, attachKey: 'wa:' + sp.name };
    }

    // ---------------------------------------------------------- 6. jump pads (directed shortcut up)
    const padDefs = [
      { name: 'N', x: 0, z: -16, dest: 'w:' + r3(0) + ':' + r3(-25.6) },
      { name: 'S', x: 0, z: 16, dest: 'w:' + r3(0) + ':' + r3(25.6) },
      { name: 'E', x: 16, z: 0, dest: 'w:' + r3(25.6) + ':' + r3(0) },
      { name: 'W', x: -16, z: 0, dest: 'w:' + r3(-25.6) + ':' + r3(0) },
    ];
    const padNodes = {};
    for (const pd of padDefs) {
      const padId = addNode(pd.x, gy, pd.z, 'pad', 'pad:' + pd.name);
      const destId = indexByKey.get(pd.dest);
      if (destId !== undefined) addEdge(padId, destId, 'pad', true);
      padNodes[pd.name] = padId;
    }

    RA.finalizeNavigation(arena, { nodes, adj, indexByKey, extra: { towerMeta, padNodes } });
  };
})();
