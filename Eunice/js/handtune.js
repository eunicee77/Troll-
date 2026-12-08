// handtune.js — 测试版用：调整两只手的位置（12/8）。
// 点右上角「调整手」→ 直接用鼠标拖手；滑杆调 左右 / 上下 / 大小；「复制数值」发给 Claude 写死进去。
// 调过的数值存在这台电脑的浏览器里（localStorage），刷新也还在。
//   HANDTUNE.attach({ key, L, R, unit, scale, defaults, onOpen })
//     L / R：两只手的 <img>（position:absolute/fixed，用 left / bottom / height 定位）
//     unit：'px'（开场舞台 1920×1080）或 'vw'（房间 5，left 用 vw、bottom/height 用 vh）
//     scale()：开场舞台缩放比例（屏幕像素 → 舞台像素），房间 5 不用
(function () {
  const css = document.createElement('style');
  css.textContent = `
  #htBtn{position:fixed;right:12px;top:110px;z-index:2000;font:13px -apple-system,Helvetica,Arial,sans-serif;padding:6px 12px;border-radius:16px;border:1px solid #fff9;background:#000a;color:#fff;cursor:pointer}
  #htPanel{position:fixed;right:12px;top:146px;z-index:2000;width:240px;padding:12px 14px;border-radius:12px;background:#151210ee;color:#eee;font:13px/1.4 -apple-system,Helvetica,Arial,sans-serif;display:none}
  #htPanel.on{display:block}
  #htPanel label{display:flex;align-items:center;gap:8px;margin:6px 0}
  #htPanel label span{width:34px}#htPanel input[type=range]{flex:1}
  #htPanel .row{display:flex;gap:6px;margin-top:8px}
  #htPanel button{flex:1;font:inherit;padding:5px;border-radius:8px;border:1px solid #fff6;background:#fff1;color:#fff;cursor:pointer}
  #htPanel button.sel{background:#fff;color:#222}
  #htPanel textarea{width:100%;height:46px;margin-top:6px;font:11px monospace;background:#0008;color:#ddd;border:0;border-radius:6px}
  .ht-on{pointer-events:auto!important;cursor:grab;outline:2px dashed #ffd36a;outline-offset:2px}`;
  document.head.appendChild(css);

  function attach({ key, L, R, unit = 'px', scale = () => 1, defaults, onOpen }) {
    const K = 'troll-hands-' + key, U = unit === 'px' ? ['px', 'px', 'px'] : ['vw', 'vh', 'vh'];
    let v = JSON.parse(JSON.stringify(defaults));
    try { Object.assign(v, JSON.parse(localStorage.getItem(K) || '{}')); } catch (e) {}
    const els = { L, R };
    const apply = () => { for (const s of ['L', 'R']) { const e = els[s], g = v[s]; e.style.left = g.left + U[0]; e.style.bottom = g.bottom + U[1]; e.style.height = g.height + U[2]; e.style.width = 'auto'; } };
    const save = () => { try { localStorage.setItem(K, JSON.stringify(v)); } catch (e) {} out.value = JSON.stringify({ [key]: v }); };
    apply();

    const btn = document.createElement('button'); btn.id = 'htBtn'; btn.textContent = '调整手';
    const pan = document.createElement('div'); pan.id = 'htPanel';
    const R1 = unit === 'px' ? [[-200, 1920], [-900, 400], [200, 1400]] : [[-20, 100], [-60, 30], [10, 120]];
    pan.innerHTML = `<div class="row" style="margin-top:0"><button data-s="L">左手</button><button data-s="R">右手</button><button data-s="B">两只一起</button></div>
      <label><span>左右</span><input type="range" data-k="left" step="1"></label>
      <label><span>上下</span><input type="range" data-k="bottom" step="1"></label>
      <label><span>大小</span><input type="range" data-k="height" step="1"></label>
      <div style="opacity:.6;font-size:11px">也可以直接用鼠标拖手</div>
      <div class="row"><button id="htCopy">复制数值</button><button id="htReset">恢复原样</button></div>
      <textarea id="htOut" readonly></textarea>`;
    const add = () => document.body.append(btn, pan);
    document.body ? add() : document.addEventListener('DOMContentLoaded', add);
    const out = pan.querySelector('#htOut');
    let sel = 'B';
    const rng = [...pan.querySelectorAll('input')];
    rng.forEach((r, i) => { r.min = R1[i][0]; r.max = R1[i][1]; });
    const sync = () => { const g = v[sel === 'B' ? 'L' : sel]; rng.forEach(r => r.value = g[r.dataset.k]); pan.querySelectorAll('[data-s]').forEach(b => b.classList.toggle('sel', b.dataset.s === sel)); save(); };
    pan.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { sel = b.dataset.s; sync(); });
    rng.forEach(r => r.oninput = () => {
      const k = r.dataset.k, nv = +r.value;
      if (sel === 'B') {   // 两只一起：大小、上下一样；左右以中间为轴对称移动
        if (k === 'left') { const d = nv - v.L.left; v.L.left += d; v.R.left -= d; } else { v.L[k] = nv; v.R[k] = nv; }
      } else v[sel][k] = nv;
      apply(); save();
    });
    let open = false;
    btn.onclick = e => { e.stopPropagation(); open = !open; pan.classList.toggle('on', open); L.classList.toggle('ht-on', open); R.classList.toggle('ht-on', open); if (open && onOpen) onOpen(); sync(); };
    ['mousedown', 'pointerdown', 'click', 'keydown'].forEach(ev => pan.addEventListener(ev, e => e.stopPropagation()));
    // 直接拖
    for (const s of ['L', 'R']) {
      const e = els[s];
      e.addEventListener('pointerdown', ev => {
        if (!open) return; ev.preventDefault(); ev.stopPropagation(); sel = s; sync(); e.setPointerCapture(ev.pointerId);
        const x0 = ev.clientX, y0 = ev.clientY, g0 = { ...v[s] };
        const mv = m => {
          const dx = m.clientX - x0, dy = m.clientY - y0;
          if (unit === 'px') { const k = scale(); v[s].left = Math.round(g0.left + dx / k); v[s].bottom = Math.round(g0.bottom - dy / k); }
          else { v[s].left = +(g0.left + dx / innerWidth * 100).toFixed(1); v[s].bottom = +(g0.bottom - dy / innerHeight * 100).toFixed(1); }
          apply(); sync();
        };
        const up = () => { e.removeEventListener('pointermove', mv); e.removeEventListener('pointerup', up); };
        e.addEventListener('pointermove', mv); e.addEventListener('pointerup', up);
      });
    }
    pan.querySelector('#htCopy').onclick = async () => { save(); out.select(); try { await navigator.clipboard.writeText(out.value); pan.querySelector('#htCopy').textContent = '已复制'; } catch (e) { pan.querySelector('#htCopy').textContent = '请手动复制下面的字'; } };
    pan.querySelector('#htReset').onclick = () => { v = JSON.parse(JSON.stringify(defaults)); try { localStorage.removeItem(K); } catch (e) {} apply(); sync(); };
    return { apply, values: () => v };
  }
  window.HANDTUNE = { attach };
})();
