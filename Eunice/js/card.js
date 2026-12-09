// card.js — 所有房间统一的说明卡片（12/8）。用她画的提示图标，每个图标配两三个英文词。
// 进房间时自动弹出（游戏暂停），点 "Use camera" 或 "Play with keyboard" 关掉；左下角 "?" 随时再打开。
// 进房间提示、晕倒提示都写在卡片上，游戏中不再弹。
//   CARD.mount({ room, animal, camBtn })   camBtn：房间原来的 "Use camera" 按钮（卡片会替它点）
//   CARD.html({ room, animal })            只要卡片里的内容（考拉房间自己有弹窗，用这个）
(function () {
  const ROOT = new URL('..', document.currentScript.src).href, H = ROOT + 'assets/animals/hints/';
  const NAMES = { quake: 'Rumbleland', dark: 'Knockland', bat: 'Sdnalyrreb', koala: 'Smellyland', artefact: 'Artefact' };
  const TIPS = {   // 进房间提示（按房间 / 动物）
    quake: { _: 'The ground keeps shaking. Boxes run around.', rhino: 'The shaking barely bothers you. Click a running box to stop it, then charge.' },
    dark:  { _: 'It is very dark. A soft tapping waits by the stones. Loud knocking means trouble.', owl: 'You can see in the dark. Look for a faint golden glow.' },
    bat:   { _: 'Everything is upside down. Some boxes hide ink bombs.', bat: 'Clap: the ink bombs glow red.' },
    koala: { _: 'The fog is poisonous. Eucalyptus leaves help.', koala: 'Your home ground. The fog can\'t hurt you. Climb the tree.' },
    artefact: { _: 'Stones are hidden in the boxes. Someone keeps closing them. Remember which ones you opened.' },
  };
  // [图标（一张或两张交替）, 动作 → 结果, 键盘]
  const ROWS = {
    owl:   [[['owl-center', 'owl-up'], 'Look up → fly up', 'Space'], [['owl-center', 'owl-down'], 'Look down → go down', 'Shift']],
    bat:   [[['bat-clap'], 'Clap → echo', 'W'], [['bat-shake-1', 'bat-shake-2'], 'Shake head → flick ink', 'A / D'], [['dark-center', 'dark-down'], 'Look up / down → fly', 'Space / Shift']],
    rhino: [[['rhino-lean'], 'Lean in → see clearer', 'W'], [['dark-center', 'dark-down'], 'Bow head → charge', 'S']],
    koala: [[['koala-mouth'], 'Open mouth → eat leaf', 'W']],
  };
  const css = document.createElement('style');
  css.textContent = `
  #hcard{position:fixed;inset:0;z-index:58;display:none;align-items:center;justify-content:center;background:rgba(8,6,4,.55)}
  #hcard.on{display:flex}
  #hcard .hc{background:rgba(24,19,14,.94);color:#eee;border-radius:18px;padding:26px 32px 22px;max-width:min(560px,90vw);text-align:center;box-shadow:0 18px 50px #0008}
  .hc{font:15px/1.45 -apple-system,BlinkMacSystemFont,'Helvetica Neue',Helvetica,Arial,sans-serif}
  .hc-title{font:600 42px/1.1 'Cormorant Garamond',Georgia,serif;letter-spacing:.02em;margin-bottom:6px}
  .hc-tip{opacity:.9;margin:0 0 14px}
  .hc-rows{display:flex;flex-wrap:wrap;gap:12px 22px;justify-content:center;margin:6px 0 12px}
  .hc-row{display:flex;flex-direction:column;align-items:center;width:132px}
  .hc-ic{position:relative;width:92px;height:92px}
  .hc-ic img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
  .hc-ic img+img{animation:hcSwap 1.6s steps(1) infinite}
  @keyframes hcSwap{0%{opacity:0}50%{opacity:1}}
  .hc-row b{font-weight:600;margin-top:4px}
  .hc-row small{opacity:.6;font-size:12px}
  .hc-keys{font-size:13px;opacity:.7;margin:4px 0}
  .hc-faint{font-size:13px;opacity:.7}
  .hc-btns{display:flex;gap:10px;justify-content:center;margin-top:16px;flex-wrap:wrap}
  .hc-btns button{font:inherit;font-size:15px;padding:9px 20px;border-radius:24px;border:1px solid #fff8;background:none;color:#fff;cursor:pointer}
  .hc-btns button:first-child{background:#fff;color:#222}
  .hc-msg{font-size:12px;opacity:.65;margin-top:8px;min-height:1em}
  #hcQ{position:fixed;left:12px;bottom:12px;z-index:57;width:36px;height:36px;border-radius:50%;border:2px solid #fff9;background:#0007;color:#fff;font:bold 18px system-ui;cursor:pointer}
  #help,#coach,#title{display:none!important}
  #rname{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;background:#0b0907;color:#f3e9d6;pointer-events:none;
    font:600 clamp(56px,8vw,120px)/1 'Cormorant Garamond',Georgia,serif;letter-spacing:.04em;transition:opacity 1s}
  #rname span{opacity:0;transform:translateY(10px);transition:opacity 1s,transform 1.4s}
  #rname.in span{opacity:1;transform:none}`;
  document.head.appendChild(css);

  // 12/8：每个房间自己的提示行（图标路径从 assets/ 开始）
  const ROOM_ROWS = {
    bat:   [[['@room3-upside/ink1'], 'Hold the mouse → rub ink off', 'mouse']],
    koala: [[['@room4-koala/leaf-dark'], 'Click a leaf → pick it', 'click']],
  };
  const icon = i => i[0] === '@' ? ROOT + 'assets/' + i.slice(1) + (i.includes('leaf') ? '.webp' : '.png') : H + i + '.png';
  function html({ room, animal }) {
    const tip = (TIPS[room] || {})[animal] || (TIPS[room] || {})._ || '';
    const rows = [];   // 12/9：动作改成需要的时候再弹大提示（guide.js）
    return `<div class="hc-title">${NAMES[room] || ''}</div>
      <p class="hc-tip">Find 5 stones to open the door.</p>
      <div class="hc-rows">${rows.map(([ims, txt, key]) => `<div class="hc-row"><div class="hc-ic">${ims.map(i => `<img src="${icon(i)}" alt="">`).join('')}</div><b>${txt}</b><small>${key}</small></div>`).join('')}</div>
      <div class="hc-keys">↑ ↓ walk · ← → turn · drag to look · click to open / pick up</div>
      ${room === 'artefact' ? '' : '<div class="hc-faint">If you faint, the room starts again.</div>'}`;
  }
  // 12/8：每进一个房间，屏幕中间先浮出房间名，两秒后淡掉
  function title(room) {
    const el = document.createElement('div'); el.id = 'rname'; el.innerHTML = `<span>${NAMES[room] || ''}</span>`;
    const add = () => { document.body.appendChild(el); requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in'))); };
    document.body ? add() : document.addEventListener('DOMContentLoaded', add);
    setTimeout(() => { el.style.opacity = 0; }, 2400);
    setTimeout(() => el.remove(), 3500);
  }
  function mount({ room, animal, camBtn }) {
    title(room);
    const wrap = document.createElement('div'); wrap.id = 'hcard';
    wrap.innerHTML = `<div class="hc">${html({ room, animal })}<div class="hc-btns"><button data-k="cam">Use camera</button><button data-k="key">Play with keyboard</button></div><div class="hc-msg">The camera only reads your movements. Nothing is recorded or saved.</div></div>`;
    const q = document.createElement('button'); q.id = 'hcQ'; q.textContent = '?'; q.title = 'How to play';
    const add = () => { document.body.append(wrap, q); };
    document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', add) : add();
    const stop = e => e.stopPropagation();
    ['mousedown', 'pointerdown', 'click'].forEach(ev => { wrap.addEventListener(ev, stop); q.addEventListener(ev, stop); });
    let camOn = false;
    const open = () => { wrap.classList.add('on'); if (window.MEMORY) MEMORY.active = true; };
    const close = () => { wrap.classList.remove('on'); if (window.MEMORY) MEMORY.active = false; };
    const remember = v => { try { sessionStorage.setItem('troll-cam', v); localStorage.setItem('troll-cam', v + '|' + Date.now()); } catch (e) {} };
    wrap.querySelector('[data-k=cam]').onclick = () => { remember('cam'); if (!camOn && camBtn) { camOn = true; camBtn.click(); } close(); };
    wrap.querySelector('[data-k=key]').onclick = () => { remember('key'); close(); };
    q.onclick = open;
    const icon = document.getElementById('icon');   // 尔多隆的房间左上角本来就有可以点的头像 / ?：用它打开卡片，不另外放 ?
    if (icon && getComputedStyle(icon).pointerEvents !== 'none') { q.style.display = 'none'; icon.addEventListener('mousedown', e => { e.stopPropagation(); open(); }); }
    if (camBtn) camBtn.style.display = 'none';
    // 12/9：摄像头只在第一关问一次，之后的房间记住选择
    let saved = null; try { saved = sessionStorage.getItem('troll-cam'); if (!saved) { const [v, t] = (localStorage.getItem('troll-cam') || '').split('|'); if (v && Date.now() - +t < 4 * 3600e3) saved = v; } } catch (e) {}
    if (saved === 'cam' && camBtn) { camOn = true; setTimeout(() => camBtn.click(), 300); }
    if (!saved) open();
    window.CARD.open = open; window.CARD.close = close;
  }
  window.CARD = { html, mount, title, NAMES };
})();
