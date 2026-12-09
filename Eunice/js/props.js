// props.js — 12/9：墙上的照片 / 剪报 / 字条（所有房间共用）。在 guide.js 后面引入。
//   PROPS.init(THREE, scene, camera)
//   PROPS.add({ src, w, x, y, z, ry, rz, glow, tint })   src 从 assets/ 开始写，例如 'props-1209/bat-1-arch.png'
//   PROPS.noteNearStone(targets)    第一个房间：字条 I kept it for you 放在离门口最近的石头旁边（会闪）
// 点任何一张都能放大看（再点一下关掉）。glow:true 的那张会一亮一暗地闪。
(function () {
  const ROOT = new URL('..', document.currentScript.src).href + 'assets/';
  let T, scene, camera, ray, loader;
  const meshes = [], glows = [];
  const css = document.createElement('style');
  css.textContent = `#propBig{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;background:rgba(10,7,5,.82);cursor:pointer}
  #propBig.on{display:flex;flex-direction:column;gap:2.5vh}#propBig img{max-width:84vw;max-height:72vh;box-shadow:0 18px 50px rgba(0,0,0,.6)}
  #propBig p{position:static;margin:0;color:#ccc;font:14px 'Jost',system-ui,sans-serif;text-align:center}
  #propBig p b{display:block;font-weight:500;font-size:22px;color:#f3e9d6;margin-bottom:8px;max-width:80vw}
  #propCap{position:fixed;z-index:30;pointer-events:none;transform:translate(-50%,10px);max-width:340px;text-align:center;font:500 16px/1.3 'Jost',system-ui,sans-serif;color:#f3e9d6;background:rgba(20,16,12,.62);padding:5px 12px;border-radius:8px;opacity:0;transition:opacity .4s}
  #propCap.on{opacity:1}`;   /* 12/9 17:35 Eunice 定 A+B：走近海报下面出一行说明；点开放大后也有同一句 */
  document.head.appendChild(css);
  let big;
  function open(src, cap) {
    if (!big) { big = document.createElement('div'); big.id = 'propBig'; big.innerHTML = '<img alt=""><p>Click to close</p>'; document.body.appendChild(big);
      big.addEventListener('pointerdown', e => { e.stopPropagation(); close(); }); big.addEventListener('mousedown', e => e.stopPropagation()); }
    big.querySelector('img').src = src; big.querySelector('p').innerHTML = (cap ? '<b>' + cap + '</b>' : '') + 'Click to close'; big.classList.add('on'); if (window.MEMORY) MEMORY.active = true;
  }
  function close() { big.classList.remove('on'); if (window.MEMORY) MEMORY.active = false; swallow = performance.now() + 300; }
  let swallow = 0;

  function glowTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 10, 64, 64, 64); r.addColorStop(0, 'rgba(255,226,140,1)'); r.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c);
  }
  let GT;
  function srgb(t) { if ('colorSpace' in t && T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; else if (T.sRGBEncoding) t.encoding = T.sRGBEncoding; return t; }
  function add(o) {
    const g = new T.Group(); g.position.set(o.x, o.y, o.z); g.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0); scene.add(g);
    const tex = srgb(loader.load(ROOT + o.src, t => { const a = t.image.height / t.image.width; m.scale.set(o.w, o.w * a, 1); if (m.userData.back) m.userData.back.scale.set(o.w * 1.12, o.w * a * 1.35, 1); if (gl) gl.scale.set(o.w * 1.5, o.w * a * 1.5, 1); }));
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.04, side: T.DoubleSide, fog: false, color: o.tint ?? 0xb9b1a4 }));   // 12/9 晚：调暗一点，跟环境融在一起
    if (o.back) { const bk = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0xd8c9a6, side: T.DoubleSide, fog: false })); bk.position.z = -0.005; bk.renderOrder = 2; g.add(bk); m.userData.back = bk; }
    m.renderOrder = 3; m.userData.big = ROOT + o.src; m.userData.cap = o.cap || ''; g.add(m); meshes.push(m);
    let gl = null;
    if (o.glow) {
      GT = GT || glowTex();
      gl = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: GT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, side: T.DoubleSide }));
      gl.position.z = -0.01; gl.renderOrder = 2; g.add(gl); glows.push(gl); m.userData.glow = gl;
    }
    return g;
  }
  function tick(now) {   // 闪：亮一下、暗一下（不是平滑呼吸）
    requestAnimationFrame(tick);
    const on = Math.floor(now / 650) % 2 === 0;
    for (const gl of glows) gl.material.opacity = on ? 0.95 : 0.25;
    caption();
  }
  // 走近（2.6 米内、正对着、在画面里）就在海报下面出一行说明；只显示最近的一张
  let capEl, V;
  function caption() {
    if (!camera) return;
    if (!capEl) { capEl = document.createElement('div'); capEl.id = 'propCap'; document.body.appendChild(capEl); V = [new T.Vector3(), new T.Vector3(), new T.Vector3()]; }
    const cp = camera.getWorldPosition(V[0]); let best = null, bd = 2.6;
    if (!(big && big.classList.contains('on')) && !document.querySelector('#hcard.on, #mem.on, #start.on'))
      for (const m of meshes) { if (!m.userData.cap || !m.visible) continue; const p = m.getWorldPosition(V[1]); const d = p.distanceTo(cp); if (d >= bd) continue;
        const v = p.clone().project(camera); if (v.z > 1 || Math.abs(v.x) > 0.8 || Math.abs(v.y) > 0.9) continue; best = m; bd = d; }
    if (!best) { capEl.classList.remove('on'); return; }
    // 海报在屏幕上靠下的那条边（倒立房世界是倒的，所以上下两边都算一下）
    const a = best.localToWorld(V[1].set(0, -0.5, 0)).project(camera), b = best.localToWorld(V[2].set(0, 0.5, 0)).project(camera), low = a.y < b.y ? a : b;
    if (capEl.textContent !== best.userData.cap) capEl.textContent = best.userData.cap;
    capEl.style.left = ((low.x + 1) / 2 * innerWidth) + 'px'; capEl.style.top = Math.min(innerHeight - 50, (1 - low.y) / 2 * innerHeight) + 'px'; capEl.classList.add('on');
  }
  function pick(e) {
    if (performance.now() < swallow) { e.stopImmediatePropagation(); return; }
    if (!camera || !meshes.length || (big && big.classList.contains('on'))) return;
    if (document.querySelector('#hcard.on, #mem.on, #start.on')) return;
    ray = ray || new T.Raycaster();
    ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: -(e.clientY / innerHeight) * 2 + 1 }, camera);
    const hit = ray.intersectObjects(meshes, false)[0];
    if (hit && hit.distance < 7) { e.stopImmediatePropagation(); e.preventDefault(); swallow = performance.now() + 300; open(hit.object.userData.big, hit.object.userData.cap);
      const gl = hit.object.userData.glow; if (gl) { gl.visible = false; glows.splice(glows.indexOf(gl), 1); } }   // 看过的就不再闪
  }
  addEventListener('pointerdown', pick, true);
  addEventListener('mousedown', e => { if (performance.now() < swallow) e.stopImmediatePropagation(); }, true);
  addEventListener('click', e => { if (performance.now() < swallow) e.stopImmediatePropagation(); }, true);

  window.PINS = {
    init(THREE, sc, cam) { T = THREE; scene = sc; camera = cam; loader = new T.TextureLoader(); requestAnimationFrame(tick); },
    add,
    _dbg: () => ({ meshes, caption, camera }),   // 测试用
    // 字条：挨着离门口（玩家起点）最近的那块石头，竖在地上，面朝门口
    noteNearStone(targets, tries = 0) {
      const list = (targets() || []).filter(Boolean);
      if (!list.length) { if (tries < 20) setTimeout(() => PINS.noteNearStone(targets, tries + 1), 500); return; }
      const cp = camera.getWorldPosition(new T.Vector3());
      let best = null, bd = 1e9;
      for (const o of list) { const p = o.getWorldPosition(new T.Vector3()); const d = p.distanceTo(cp); if (d < bd) { bd = d; best = p; } }
      const ang = Math.atan2(cp.x - best.x, cp.z - best.z);
      add({ src: 'props-1208/note-i-kept-it-for-you-paper.png', tint: 0xffffff, w: 0.7,   /* 12/9 17:15：重做成一张带纸的字条（原来透明底，放大后黑字看不见） */ x: best.x + Math.cos(ang) * 0.45, y: Math.max(best.y, 0) + 0.32, z: best.z - Math.sin(ang) * 0.45, ry: ang, glow: true });
    },
  };
})();
