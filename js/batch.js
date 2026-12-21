/* RIFT ARENA – render batching: bake immutable meshes into fewer, larger draw calls.
 *
 * Everything in the game is procedural, so a single prop is often 5–12 separate Mesh objects.
 * Two bakers cover the two common cases:
 *   - batchStatic(root, { keep }) flattens static arena geometry into buckets by material,
 *     shadow flags and (optionally) a coarse X/Z grid so frustum culling still helps.
 *   - batchRigid(root) merges the direct mesh children of each Group. Animated groups (turret
 *     limbs, weapon mounts, pickup roots) keep their transforms, but each rigid part costs one
 *     draw call per material instead of one per box/cylinder.
 *
 * A mesh is only touched when its geometry can be baked safely: position/normal/uv, one material,
 * no custom callbacks, no renderOrder tricks, no instancing/skinning, no children.
 * Anything animated or toggled at runtime must be passed in `keep` or left out by the caller.
 */
(function () {
  'use strict';
  const RA = (window.RA = window.RA || {});
  const T = THREE;

  function _eligible(mesh) {
    if (!mesh || !mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh) return false;
    if (!mesh.geometry || !mesh.material || Array.isArray(mesh.material)) return false;
    if (mesh.material.isShaderMaterial || mesh.material.isRawShaderMaterial) return false;
    if (mesh.material.vertexColors || mesh.material.visible === false) return false;
    if (mesh.children.length) return false;
    if (mesh.visible === false) return false;
    if (mesh.renderOrder !== 0 || mesh.layers.mask !== 1) return false;
    if (mesh.frustumCulled === false) return false;
    if (mesh.userData && mesh.userData.noBatch) return false;
    // Custom per-object draw hooks must keep running on the original object.
    if (mesh.onBeforeRender !== T.Object3D.prototype.onBeforeRender) return false;
    const geo = mesh.geometry;
    if (geo.morphAttributes && Object.keys(geo.morphAttributes).length) return false;
    // BoxGeometry carries material-index groups even when a single material is used. They are
    // irrelevant to the single-material draw path that this baker only accepts, so they must
    // not disqualify the (very common) box mesh.
    if (geo.drawRange && geo.drawRange.count !== Infinity) return false;
    const a = geo.attributes;
    if (!a.position || !a.normal || !a.uv) return false;
    if (a.position.isInterleavedBufferAttribute || a.normal.isInterleavedBufferAttribute || a.uv.isInterleavedBufferAttribute) return false;
    if (a.position.itemSize !== 3 || a.normal.itemSize !== 3 || a.uv.itemSize !== 2) return false;
    return true;
  }

  function _newMatrix(spaceInv, mesh) {
    const m = new T.Matrix4().multiplyMatrices(spaceInv, mesh.matrixWorld);
    return m.determinant() > 0 ? m : null; // mirrored meshes would invert triangle winding
  }

  // Copy position/normal/uv from non-indexed, world-baked clones into one BufferGeometry.
  // Indexed inputs are expanded; the arena totals only a few tens of thousands of triangles,
  // and the trade keeps the merge logic small and allocation-free at render time.
  function _merge(entries, material, name) {
    const prepared = [];
    let total = 0;
    for (const it of entries) {
      const src = it.geometry;
      const g = src.index ? src.toNonIndexed() : src.clone();
      g.applyMatrix4(it.matrix);
      const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
      const count = pos.count;
      total += count;
      prepared.push({ g, pos, nor, uv, count });
    }
    if (!total) return null;
    const position = new Float32Array(total * 3);
    const normal = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    let o = 0;
    for (const p of prepared) {
      position.set(p.pos.array, o * 3);
      normal.set(p.nor.array, o * 3);
      uv.set(p.uv.array, o * 2);
      o += p.count;
      p.g.dispose(); // temporary clone only; the source geometry is still alive until removal
    }
    const merged = new T.BufferGeometry();
    merged.name = name || 'batch';
    merged.setAttribute('position', new T.BufferAttribute(position, 3));
    merged.setAttribute('normal', new T.BufferAttribute(normal, 3));
    merged.setAttribute('uv', new T.BufferAttribute(uv, 2));
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    return { geometry: merged, vertices: total, material };
  }

  function _finishBatch(merged, first, name) {
    const mesh = new T.Mesh(merged.geometry, merged.material);
    mesh.name = name;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.renderOrder = first.renderOrder;
    mesh.userData.batched = true;
    mesh.matrixAutoUpdate = false; // local matrix is identity: vertices are already in the target space
    return mesh;
  }

  // ------------------------------------------------------------------ rigid groups
  function batchRigid(root, options) {
    const o = options || {};
    const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    let before = 0;
    root.traverse((n) => { if (n.isMesh) before++; });
    root.updateMatrixWorld(true);
    const groups = [];
    root.traverse((n) => { if (n.isGroup) groups.push(n); });
    const removed = new Set();
    let mergedGroups = 0, batches = 0, sources = 0, vertices = 0;
    for (const group of groups) {
      if (group.userData && group.userData.noBatch) continue;
      const inv = new T.Matrix4().copy(group.matrixWorld).invert();
      const buckets = new Map();
      for (const child of group.children.slice()) {
        if (!_eligible(child)) continue;
        if (o.filter && !o.filter(child)) continue;
        const matrix = _newMatrix(inv, child);
        if (!matrix) continue;
        const key = child.material.uuid + '|' + (child.castShadow ? 1 : 0) + '|' + (child.receiveShadow ? 1 : 0);
        let b = buckets.get(key);
        if (!b) { b = { material: child.material, members: [] }; buckets.set(key, b); }
        b.members.push({ mesh: child, matrix });
      }
      for (const b of buckets.values()) {
        if (b.members.length < (o.minBatch === undefined ? 2 : o.minBatch)) continue;
        const first = b.members[0].mesh;
        const merged = _merge(b.members.map((m) => ({ geometry: m.mesh.geometry, matrix: m.matrix })), b.material,
          'batch:' + (b.material.name || b.material.type) + ':' + group.name);
        if (!merged) continue;
        const mesh = _finishBatch(merged, first, 'rigid:' + (group.name || 'group') + ':' + (b.material.name || b.material.type));
        mesh.frustumCulled = true;
        group.add(mesh);
        for (const m of b.members) {
          removed.add(m.mesh.geometry);
          group.remove(m.mesh);
        }
        mergedGroups++; batches++; sources += b.members.length; vertices += merged.vertices;
      }
    }
    _disposeOrphans(root, removed);
    let after = 0;
    root.traverse((n) => { if (n.isMesh) after++; });
    return { mode: 'rigid', beforeMeshes: before, afterMeshes: after, mergedGroups, batches, sources, vertices,
      ms: +((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2) };
  }

  // ------------------------------------------------------------------ static arena batches
  function batchStatic(root, options) {
    const o = options || {};
    const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const cell = o.cellSize === undefined ? 16 : o.cellSize;
    const minBatch = o.minBatch === undefined ? 2 : o.minBatch;
    const excluded = new Set();
    for (const ref of (o.keep || [])) {
      if (!ref || typeof ref.traverse !== 'function') continue;
      ref.traverse((n) => excluded.add(n));
    }
    root.updateMatrixWorld(true);
    const invRoot = new T.Matrix4().copy(root.matrixWorld).invert();
    let before = 0;
    root.traverse((n) => { if (n.isMesh) before++; });
    const buckets = new Map();
    const removed = new Set();
    root.traverse((mesh) => {
      if (mesh === root || excluded.has(mesh) || !_eligible(mesh)) return;
      if (o.filter && !o.filter(mesh)) return;
      const matrix = _newMatrix(invRoot, mesh);
      if (!matrix) return;
      const geo = mesh.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      const c = new T.Vector3();
      geo.boundingBox.getCenter(c).applyMatrix4(mesh.matrixWorld);
      const cx = cell > 0 ? Math.floor(c.x / cell) : 0, cz = cell > 0 ? Math.floor(c.z / cell) : 0;
      const key = mesh.material.uuid + '|' + (mesh.castShadow ? 1 : 0) + '|' + (mesh.receiveShadow ? 1 : 0) + '|' + cx + ':' + cz;
      let b = buckets.get(key);
      if (!b) { b = { material: mesh.material, members: [], cx, cz }; buckets.set(key, b); }
      b.members.push({ mesh, matrix });
    });
    let batches = 0, sources = 0, vertices = 0, cells = 0;
    let spatialBatches = 0, fallbackBatches = 0, fallbackSources = 0;
    const seenCells = new Set();
    const leftovers = new Map();
    const commit = (b, name, cellKey) => {
      const first = b.members[0].mesh;
      const merged = _merge(b.members.map((m) => ({ geometry: m.mesh.geometry, matrix: m.matrix })), b.material,
        'batch:' + (b.material.name || b.material.type));
      if (!merged) return false;
      const mesh = _finishBatch(merged, first, name);
      root.add(mesh);
      for (const m of b.members) {
        removed.add(m.mesh.geometry);
        if (m.mesh.parent) m.mesh.parent.remove(m.mesh);
      }
      batches++; sources += b.members.length; vertices += merged.vertices;
      if (cellKey) { spatialBatches++; seenCells.add(cellKey); } else { fallbackBatches++; fallbackSources += b.members.length; }
      return true;
    };
    for (const b of buckets.values()) {
      if (b.members.length < minBatch) {
        // A lone mesh in this spatial cell may still share a material with lone meshes in other
        // cells. Carry it into a second, cell-less pass instead of leaving it as its own draw call.
        for (const m of b.members) {
          const key = m.mesh.material.uuid + '|' + (m.mesh.castShadow ? 1 : 0) + '|' + (m.mesh.receiveShadow ? 1 : 0);
          let l = leftovers.get(key);
          if (!l) { l = { material: m.mesh.material, members: [] }; leftovers.set(key, l); }
          l.members.push(m);
        }
        continue;
      }
      commit(b, 'static:' + (b.material.name || b.material.type) + ':' + b.cx + ':' + b.cz, b.cx + ':' + b.cz);
    }
    // Second pass: only the leftovers, grouped by material + shadow flags without a spatial cell.
    // The resulting meshes span cells (slightly larger culling bounds), but each removes several
    // small draw calls that the 16 m grid split apart.
    for (const b of leftovers.values()) {
      if (b.members.length < minBatch) continue;
      commit(b, 'static2:' + (b.material.name || b.material.type), '');
    }
    cells = seenCells.size;
    _disposeOrphans(root, removed);
    let after = 0;
    root.traverse((n) => { if (n.isMesh) after++; });
    return { mode: 'static', map: o.label || '', cellSize: cell, beforeMeshes: before, afterMeshes: after,
      batches, sources, skipped: before - after, vertices, cells,
      spatialBatches, fallbackBatches, fallbackSources,
      ms: +((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2) };
  }

  function _disposeOrphans(root, removed) {
    if (!removed.size) return;
    const still = new Set();
    root.traverse((n) => { if (n.isMesh && n.geometry) still.add(n.geometry); });
    for (const g of removed) if (!still.has(g) && g.dispose) g.dispose();
  }

  RA.Batch = { batchStatic, batchRigid, _eligible };
})();
