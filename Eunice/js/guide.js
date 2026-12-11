// guide.js — 12/9：所有房间共用的引导（Eunice 12/8 深夜 + 12/9 定的规则）。在 memory.js / card.js 后面引入。
//   GUIDE.init({ animal, room, total, camera, targets })   targets() → 还没捡的石头（或装着石头的箱子）的 THREE 物体数组
//   GUIDE.got(n)          捡到第 n 块：右上角石头变黑，找石头的计时清零
//   GUIDE.teach(key)      弹大提示卡片（charge / lean / fly / clap / shake / rub / mouth / leaf）
//   GUIDE.did(key)        玩家做对了：卡片缩小飞到左上角，变成小圆图标
//   GUIDE.mouseMode()     true = 没开摄像头（键盘玩家）
// 键盘：方向键和 WASD 都能走（WASD 在这里翻译成方向键）。动作键：E（拍手 / 吃叶子 / 凑近）、Q（甩墨水）、Shift（犀牛冲）。
// 找石头：进房间开始计时，10 秒没捡到 → 最近的石头上闪光；25 秒 → 屏幕边缘箭头指方向；每捡到一块重新计时。
(function () {
  const ROOT = new URL('..', document.currentScript.src).href, I = ROOT + 'assets/hints-ui/';
  const HINT1 = 25, HINT2 = 50;   // 12/9 17:05 Eunice 定：25 秒闪、50 秒箭头（原来 20 / 40）
  const css = document.createElement('style');
  css.textContent = `
  @font-face{font-family:'Jost';src:url(${ROOT}assets/fonts/Jost.ttf) format('truetype');font-weight:100 900}
  #mode,#keys,#help,span:has(>#st),#toast,#coach,#stones,#hint,.hc-keys,.hc-faint,#iconHint,#hcQ{display:none!important}
  #gSt{position:fixed;top:12px;right:14px;z-index:40;display:flex;gap:10px;padding:10px 12px;border-radius:14px;background:rgba(20,16,12,.55)}
  #gSt i{position:relative;width:70px;height:54px;border-radius:50%;border:3px dashed rgba(239,227,200,.75)}
  #gSt i img{position:absolute;left:50%;top:50%;width:84%;height:84%;object-fit:contain;transform:translate(-50%,-50%);animation:gIn .5s ease-out;filter:drop-shadow(0 2px 3px rgba(0,0,0,.6))}
  #gSt i.on{border-color:rgba(239,227,200,.25)}
  #gCol{position:fixed;left:14px;z-index:40;display:grid;gap:10px;justify-items:start;font:400 13px/1.2 'Jost',system-ui,sans-serif;color:#f3e9d6}
  .gWalk{display:flex;align-items:center;gap:7px;background:rgba(20,16,12,.7);padding:5px 9px;border-radius:9px}
  .gKg{display:grid;grid-template-columns:repeat(3,17px);gap:2px}.gKg span:empty{visibility:hidden}
  .gK{display:inline-grid;place-items:center;min-width:17px;height:17px;border:1.3px solid #f3e9d6;border-radius:4px;font:700 9px system-ui;padding:0 2px}
  #gIc{display:flex;gap:22px;flex-wrap:wrap;max-width:46vw}
  .gMini{display:grid;justify-items:center;gap:3px;animation:gIn .4s ease-out;cursor:pointer}
  .gMini b{position:relative;width:76px;height:76px;border-radius:50%;background:#efe3c8;overflow:hidden;box-shadow:0 0 0 3px #fff}
  .gMini b .anim{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(.5)}
  .gMini b>img{position:absolute;inset:12%;width:76%;height:76%;object-fit:contain}
  .gMini:hover b{box-shadow:0 0 0 3px #ffd98a}
  .gMini span{font:600 12px/1.25 'Jost';background:rgba(20,16,12,.75);padding:2px 7px;border-radius:5px;text-align:center}
  .gMini span em{display:block;font-style:normal;font-weight:400;opacity:.75;font-size:11px}
  @keyframes gIn{from{opacity:0;transform:translate(-50%,-50%) scale(.4)}to{opacity:1;transform:translate(-50%,-50%)}}
  #gPoison{position:fixed;inset:0;z-index:20;pointer-events:none;opacity:0;transition:opacity .8s;box-shadow:inset 0 0 160px 60px rgba(118,122,40,.75)}
  #gPoison.on{opacity:1}
  .gFloat{position:fixed;z-index:41;font:600 15px 'Jost';color:#d9e07a;text-shadow:0 1px 3px #000;pointer-events:none;animation:gUp 2.2s ease-out forwards}
  @keyframes gUp{from{opacity:0;transform:translateY(6px)}20%{opacity:1}to{opacity:0;transform:translateY(-22px)}}
  .gHurt{animation:gRed .5s steps(2) 3}@keyframes gRed{0%{filter:none}50%{filter:sepia(1) saturate(6) hue-rotate(-30deg) brightness(1.2)}}
  #gBig{position:fixed;left:50%;top:46%;z-index:45;transform:translate(-50%,-50%) scale(.9);opacity:0;pointer-events:none;transition:.35s;display:grid;justify-items:center;gap:12px;
    background:rgba(239,227,200,.95);color:#1d1814;padding:24px 36px 20px;border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.5);min-width:300px;text-align:center}
  #gBig.show{opacity:1;transform:translate(-50%,-50%) scale(1)}
  #gBig.show .lfClick,#gBig.again{pointer-events:auto;cursor:pointer}
  #gBig .lfClick:hover{filter:brightness(1.1)}
  #gBig.fly{transition:.55s cubic-bezier(.5,0,.75,0);opacity:0}
  #gBig h2{margin:0;font:500 24px/1.3 'Jost';max-width:340px}
  #gBig small{opacity:.6;font:400 14px 'Jost';letter-spacing:.03em}
  #gBig .two{display:flex;gap:26px}#gBig .half{display:grid;justify-items:center;gap:8px;width:190px;transition:opacity .4s,filter .4s}
  #gBig .half.off{opacity:.35;filter:grayscale(1)}#gBig .half h2{font-size:19px}
  .anim{position:relative;width:150px;height:120px}.anim img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
  .anim.sq{width:120px}.anim.sq2{width:150px}.anim.sq2 .face{width:72%!important;left:0!important}
  @keyframes ofk{0%,100%{transform:translateX(0) scaleX(1)}25%{transform:translateX(-24%) scaleX(.82)}75%{transform:translateX(24%) scaleX(.82)}}
  @keyframes rfk{0%,15%{transform:translate(0,0)}50%,70%{transform:translate(-1.21%,18.14%)}100%{transform:translate(0,0)}}
  @keyframes rak{0%,15%{opacity:0;transform:translateY(-8%)}50%,70%{opacity:1;transform:translateY(0)}100%{opacity:0;transform:translateY(-8%)}}
  .a-rf{animation:rfk 2s cubic-bezier(.45,0,.55,1) infinite}.a-ra{animation:rak 2s ease-in-out infinite}
  @keyframes swp{0%,49.9%{opacity:1}50%,100%{opacity:0}}.a-close,.a-kl{animation:swp 1.4s steps(1) infinite}
  @keyframes cl{0%,100%{transform:translateX(-16px) rotate(-10deg)}45%,55%{transform:translateX(0) rotate(0)}}
  @keyframes cr{0%,100%{transform:translateX(16px) rotate(10deg)}45%,55%{transform:translateX(0) rotate(0)}}
  .a-cL{animation:cl .9s cubic-bezier(.5,0,.5,1) infinite;transform-origin:40% 100%}.a-cR{animation:cr .9s cubic-bezier(.5,0,.5,1) infinite;transform-origin:60% 100%}
  @keyframes sfk{0%,100%{transform:translateX(0)}25%{transform:translateX(-14%) scaleX(.85)}75%{transform:translateX(14%) scaleX(.85)}}
  @keyframes slk{0%,100%{opacity:.2}25%{opacity:1}75%{opacity:0}}@keyframes srk{0%,100%{opacity:.2}25%{opacity:0}75%{opacity:1}}
  .a-sf{animation:sfk .8s ease-in-out infinite}.a-sl{animation:slk .8s ease-in-out infinite}.a-sr{animation:srk .8s ease-in-out infinite}
  .arr2{position:absolute;right:4px;top:5%;height:90%;width:30%;display:flex;gap:4px;justify-content:center}.arr2 img{position:static!important;width:auto!important;height:100%!important}
  @keyframes udk{0%,8%{transform:translateY(0)}22%,38%{transform:translateY(-16%) scaleY(.9)}50%{transform:translateY(0)}64%,80%{transform:translateY(16%) scaleY(.9)}92%,100%{transform:translateY(0)}}
  @keyframes auk{0%,8%{opacity:.2}22%,38%{opacity:1}50%,100%{opacity:.2}}@keyframes adk{0%,50%{opacity:.2}64%,80%{opacity:1}92%,100%{opacity:.2}}
  .a-ud{animation:udk 3.2s cubic-bezier(.45,0,.55,1) infinite}.a-au2{animation:auk 3.2s ease-in-out infinite}.a-ad2{animation:adk 3.2s ease-in-out infinite}
  .anim.ln4{width:200px;height:120px}
  .hd2{position:absolute;left:4%;top:18%;width:66px;height:66px;border-radius:50%;background:#505050}.hd2 i{position:absolute;right:12px;top:22px;width:8px;height:8px;border-radius:50%;background:#000}
  .lap{position:absolute;right:2%;top:10%;width:46%;height:82%}
  .scrn{position:absolute;left:8%;right:0;top:0;bottom:16%;border:4px solid #4a4a4a;border-radius:6px;background:#dfe6ee;overflow:hidden;display:grid;place-items:center}
  .scrn img{position:static!important;width:70%!important;height:70%!important;object-fit:contain}
  .base{position:absolute;left:0;right:-6%;bottom:6%;height:7%;background:#4a4a4a;border-radius:3px}
  @keyframes l4{0%,12%{transform:translateX(0)}55%,80%{transform:translateX(34px)}100%{transform:translateX(0)}}
  @keyframes sc{0%,12%{filter:blur(6px);opacity:.55}55%,80%{filter:blur(0);opacity:1}100%{filter:blur(6px);opacity:.55}}
  .a-lean4{animation:l4 2.4s cubic-bezier(.45,0,.55,1) infinite}.a-stc{animation:sc 2.4s cubic-bezier(.45,0,.55,1) infinite}
  .anim.ms{width:190px;height:120px}.ms .inkblot{position:absolute;left:18%;top:16%;width:64%!important;height:68%!important;opacity:.85}
  .ms .cur{width:44px!important;height:58px!important;left:0;top:0;inset:auto!important;animation:msk 1.6s ease-in-out infinite}
  @keyframes msk{0%,100%{transform:translate(20px,20px)}25%{transform:translate(130px,40px)}50%{transform:translate(30px,62px)}75%{transform:translate(135px,70px)}}
  .anim.lf{width:110px;height:110px}.lf .arrow{position:absolute;left:50%;top:-34px;width:0;height:0;margin-left:-11px;border:11px solid transparent;border-top:18px solid #c4162a;border-bottom:0;animation:bob .8s ease-in-out infinite}
  @keyframes bob{0%,100%{transform:translateY(0)}50%{transform:translateY(10px)}}
  .gSpark{position:fixed;z-index:30;width:78px;height:78px;margin:-39px 0 0 -39px;pointer-events:none;display:none}
  .gSpark img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;animation:blink 1.5s steps(1) infinite;filter:drop-shadow(0 0 6px rgba(255,236,170,.9))}
  .gSpark img:nth-child(2){animation-delay:.5s}.gSpark img:nth-child(3){animation-delay:1s}
  @keyframes blink{0%{opacity:1}33.3%{opacity:.2}66.6%{opacity:0}}
  #gEdge{position:fixed;z-index:31;width:120px;height:120px;margin:-60px 0 0 -60px;pointer-events:none;display:none;animation:edgeBlink .9s steps(2) infinite}
    #gEdge i{position:absolute;inset:0}#gEdge i::after{content:"";position:absolute;right:-4px;top:50%;margin-top:-30px;border:30px solid transparent;border-left:56px solid #f3e0a8;border-right:0;filter:drop-shadow(0 0 6px rgba(255,236,170,.9))}
  @keyframes edgeBlink{0%{opacity:1}50%{opacity:.35}}`;
  document.head.appendChild(css);

  // ---------- 图标（Eunice 画的 hints 图拼成的小动画） ----------
  const im = (n, cls = '', st = '') => `<img class="${cls}" src="${I + n}.png" style="${st}" alt="">`;
  const ANIM = {
    charge: `<div class="anim">${im('rb')}${im('rf', 'a-rf')}${im('ra', 'a-ra')}</div>`,
    ramtree: `<div class="anim">${im('rb')}${im('rf', 'a-rf')}${im('ra', 'a-ra')}</div>`,   // 12/9 17:50：犀牛撞树，同一个低头动画
    mouth: `<div class="anim">${im('km')}${im('kmc', 'a-close')}${im('kml', 'a-kl')}</div>`,
    clap: `<div class="anim">${im('clL', 'a-cL')}${im('clR', 'a-cR')}</div>`,
    fly: `<div class="anim sq2">${im('ob', 'face')}${im('of', 'face a-ud')}<div class="arr2">${im('aup', 'a-au2')}${im('adn', 'a-ad2')}</div></div>`,
    lean: `<div class="anim ln4"><div class="lap"><div class="scrn">${im('stone', 'a-stc')}</div><div class="base"></div></div><div class="hd2 a-lean4"><i></i></div></div>`,
    shake: `<div class="anim">${im('sb')}${im('sf', 'a-sf')}${im('sl', 'a-sl')}${im('sr', 'a-sr')}</div>`,
    rub: `<div class="anim ms"><img class="inkblot" src="${ROOT}assets/room3-upside/ink1.png" alt="">${im('cursor', 'cur')}</div>`,
  };
  const TXT = {   // [大卡片的句子, 灰色小字, 小图标的名字, 小图标的按键]
    charge: ['Lower your head to charge and break boxes', 'or hold Shift', 'Charge', 'Shift'],
    ramtree: ['Charge into the tree to knock the box down', 'or hold Shift', 'Ram tree', 'Shift'],
    lean: ['Lean in to see clearly', 'or hold E', 'Look closer', 'E'],
    fly: ['Look up to fly, down to land', 'or hold Space / Shift', 'Fly', 'Space / Shift'],
    clap: ['Clap once to send an echo', 'or press E', 'Echo', 'E'],
    shake: ['Shake your head to wipe the ink', 'or press Q', 'Wipe ink', 'Q'],
    rub: ['Move the mouse over the ink to wipe it', '', 'Wipe ink', 'Mouse'],
    mouth: ['Open your mouth to eat a leaf', 'or press E', 'Eat leaf', 'E'],
    leaf: ['', '', 'Eat leaf', 'E'],
    pick: ['', '', 'Pick leaf', 'Click'],
  };
  const LEAF = ROOT + 'assets/room4-koala/leaf-dark.webp';
  const miniPic = k => k === 'pick' ? `<img src="${LEAF}" alt="">` : (ANIM[k === 'leaf' ? 'mouth' : k] || '');

  let A = 'human', ROOMID = '', camera = null, targets = () => [], total = 5, got = 0, onFreeLeaf = null, started = false;
  let col, icRow, big, stEl, spark, edge, poisonEl, want = null, leafStep = 0, queue = [], learned = new Set(), lostT = 0, last = performance.now();
  // 12/9：学会的动作整局都记着（换房间也是），不用每个房间再教一次
  const KEY = 'troll-learned';
  try { (JSON.parse(sessionStorage.getItem(KEY)) || []).forEach(k => learned.add(k)); } catch (e) {}
  const saveLearned = () => { try { sessionStorage.setItem(KEY, JSON.stringify([...learned])); } catch (e) {} };
  // 这个房间用得到的动作才放小图标（墨水只在蝙蝠房，回声考拉房用不到，叶子只在考拉房）
  const useful = k => !((k === 'shake' || k === 'rub') && ROOMID !== 'bat') && !(k === 'shake' && A !== 'bat') && !(k === 'rub' && A === 'bat')   /* 12/11：只有蝙蝠摇头，其他动物用鼠标擦 */ && !(k === 'clap' && ROOMID === 'koala') && !((k === 'pick' || k === 'leaf') && ROOMID !== 'koala')
    && !(k === 'mouth' && A !== 'koala') && !((k === 'charge' || k === 'lean') && A !== 'rhino') && !(k === 'fly' && A !== 'owl' && A !== 'bat') && !(k === 'clap' && A !== 'bat');
  function build() {
    stEl = document.createElement('div'); stEl.id = 'gSt'; document.body.appendChild(stEl); drawStones();
    col = document.createElement('div'); col.id = 'gCol';
    col.innerHTML = `<div class="gWalk"><div class="gKg"><span></span><span class="gK">↑</span><span></span><span class="gK">←</span><span class="gK">↓</span><span class="gK">→</span></div><span>or</span><div class="gKg"><span></span><span class="gK">W</span><span></span><span class="gK">A</span><span class="gK">S</span><span class="gK">D</span></div><span>walk</span></div><div id="gIc"></div>`;
    document.body.appendChild(col); icRow = col.querySelector('#gIc');
    icRow.addEventListener('pointerdown', e => { const m = e.target.closest('.gMini'); if (!m) return; e.stopPropagation(); again(m.dataset.k); });
    icRow.addEventListener('mousedown', e => e.stopPropagation());
    big = document.createElement('div'); big.id = 'gBig'; document.body.appendChild(big);
    big.addEventListener('pointerdown', e => {
      if (e.target.closest('.lfClick')) { e.stopPropagation(); if (onFreeLeaf) onFreeLeaf(); did('leafpick'); return; }
      if (big.classList.contains('again')) { e.stopPropagation(); hideAgain(); }
    });
    big.addEventListener('mousedown', e => e.stopPropagation());
    spark = document.createElement('div'); spark.className = 'gSpark'; spark.innerHTML = im('sparkle-1') + im('sparkle-2') + im('sparkle-3'); document.body.appendChild(spark);
    edge = document.createElement('div'); edge.id = 'gEdge'; edge.innerHTML = '<i></i>'; document.body.appendChild(edge);
    poisonEl = document.createElement('div'); poisonEl.id = 'gPoison'; document.body.appendChild(poisonEl);
    for (const k of learned) if (useful(k)) addMini(k);
    place(); setInterval(place, 800);
  }
  // 左上角那一列放在房间原来的头像 / 血条下面
  function place() { const h = document.getElementById('hud'); col.style.top = ((h ? h.getBoundingClientRect().bottom : 70) + 10) + 'px'; }
  let stoneImgs = [];
  // 石头图四周的透明边裁掉，每块石头都一样大、居中卡在圈里
  function trim(src, cb) { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), w = c.width = im.naturalWidth, h = c.height = im.naturalHeight, g = c.getContext('2d'); g.drawImage(im, 0, 0);
    let d; try { d = g.getImageData(0, 0, w, h).data; } catch (e) { cb(src); return; } let x0 = w, y0 = h, x1 = 0, y1 = 0;
    // 12/9 17:20：只看「实心」的地方（alpha > 128），再去掉零星的小点（某一列/行实心像素太少就不算），石头才会在圆框正中间
    const col = new Uint32Array(w), row = new Uint32Array(h);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 128) { col[x]++; row[y]++; }
    const cm = Math.max(...col) * 0.06, rm = Math.max(...row) * 0.06;
    for (let x = 0; x < w; x++) if (col[x] > cm) { if (x < x0) x0 = x; x1 = x; }
    for (let y = 0; y < h; y++) if (row[y] > rm) { if (y < y0) y0 = y; y1 = y; }
    { const px = (x1 - x0) * 0.04, py = (y1 - y0) * 0.04; x0 = Math.max(0, x0 - px | 0); y0 = Math.max(0, y0 - py | 0); x1 = Math.min(w, x1 + px | 0); y1 = Math.min(h, y1 + py | 0); }
    if (x1 <= x0) { cb(src); return; } const o = document.createElement('canvas'); o.width = x1 - x0; o.height = y1 - y0; o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height); cb(o.toDataURL()); }; im.onerror = () => cb(src); im.src = src; }
  function drawStones() { if (stEl) stEl.innerHTML = [...Array(total)].map((_, i) => `<i class="${i < got ? 'on' : ''}">${stoneImgs[i] ? `<img src="${stoneImgs[i]}" alt="">` : ''}</i>`).join(''); }

  // 说明卡片 / 房间名 / 拼图 / 尔多隆黑暗房的 Listen first 开着的时候：不弹提示、不计时
  function blocked() {
    if (document.querySelector('#hcard.on, #start.on, #rname, #mem.on, #propBig.on')) return true;
    const it = document.getElementById('intro'); if (!it) return false;
    const cs = getComputedStyle(it); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05;
  }
  // ---------- 大提示 ----------
  function cardHTML(k) {
    const pickHalf = `<div class="half" id="gL1"><div class="anim lf lfClick"><i class="arrow"></i><img src="${LEAF}" alt=""></div><h2>Click the leaf to collect it</h2><small>here's one to start</small></div>`;
    if (k === 'leaf') return `<div class="two">${pickHalf}<div class="half" id="gL2">${ANIM.mouth}<h2>Open your mouth to eat it</h2><small>or press E</small></div></div>`;
    if (k === 'pick') return pickHalf;
    const [t, s] = TXT[k]; return ANIM[k] + `<h2>${t}</h2>` + (s ? `<small>${s}</small>` : '');
  }
  function teach(k) {
    if (k === 'shake' && A !== 'bat') k = 'rub'; else if (k === 'rub' && A === 'bat') k = 'shake';   // 12/11
    if (k && !big) { setTimeout(() => teach(k), 300); return; }
    if (!k || learned.has(k) || want === k || queue.includes(k)) return;
    if (blocked()) { setTimeout(() => teach(k), 700); return; }   // 等说明卡片 / 房间名 / 拼图关掉
    if (want) { queue.push(k); return; }
    want = k; leafStep = 0; big.className = ''; big.innerHTML = cardHTML(k);
    requestAnimationFrame(() => big.classList.add('show'));
  }
  // 点左上角的小图标：把那张大卡片再拿出来看（点卡片或 5 秒后收起）
  let againT = 0;
  function again(k) {
    if (want) return;
    big.className = 'again'; big.innerHTML = (k === 'leaf' || k === 'pick') ? cardHTML(k).replace(/lfClick/g, '') : cardHTML(k);
    requestAnimationFrame(() => big.classList.add('show'));
    clearTimeout(againT); againT = setTimeout(hideAgain, 5000);
  }
  function hideAgain() { if (big.classList.contains('again')) big.className = ''; }
  function did(k) {
    if (want === 'leaf') {   // 考拉：先捡（左半变灰），再吃（右半变灰）
      if (k === 'leafpick' && leafStep === 0) { leafStep = 1; big.querySelector('#gL1').classList.add('off'); return; }
      if (k === 'mouth' && leafStep === 1) { big.querySelector('#gL2').classList.add('off'); k = 'leaf'; } else return;
    }
    if (want === 'pick' && k === 'leafpick') k = 'pick';
    if (!k || !TXT[k]) return;
    if ((k === 'shake' && A !== 'bat') || (k === 'rub' && A === 'bat')) return;   // 12/11：别的动物摇头 / 按 Q 不算「擦墨水」
    if (k !== want) { if (!learned.has(k) && !queue.includes(k)) { learned.add(k); saveLearned(); if (useful(k)) addMini(k); } return; }
    learned.add(k); saveLearned(); want = null;
    const r = icRow.getBoundingClientRect(), x = r.right + 40 - innerWidth / 2, y = r.top + 40 - innerHeight * 0.46;
    setTimeout(() => {
      big.classList.add('fly'); big.style.transform = `translate(-50%,-50%) translate(${x}px,${y}px) scale(.15)`;
      setTimeout(() => { big.className = ''; big.style.transform = ''; addMini(k); if (queue.length) setTimeout(() => teach(queue.shift()), 600); }, 560);
    }, k === 'leaf' || k === 'pick' ? 700 : 250);
  }
  function addMini(k) {
    if (!icRow || icRow.querySelector(`[data-k="${k}"]`)) return;
    if (!useful(k)) return;
    if ((k === 'rub' && icRow.querySelector('[data-k="shake"]')) || (k === 'shake' && icRow.querySelector('[data-k="rub"]'))) return;
    if (k === 'mouth' && icRow.querySelector('[data-k="leaf"]')) return;   // 考拉：吃叶子只留一个图标
    if (k === 'leaf') { const m = icRow.querySelector('[data-k="mouth"]'); if (m) m.remove(); }
    const d = document.createElement('div'); d.className = 'gMini'; d.dataset.k = k; d.title = 'Show again';
    d.innerHTML = `<b>${miniPic(k)}</b><span>${TXT[k][2]}<em>${TXT[k][3]}</em></span>`; icRow.appendChild(d);
  }
  // 考拉房毒雾：屏幕边缘泛橄榄色 + 血条闪红 + 血条旁飘 poison fog
  let poisonOn = false, poisonFloatT = 0;
  function poison(on) {
    if (!poisonEl) return;
    if (on !== poisonOn) { poisonOn = on; poisonEl.classList.toggle('on', on); }
    if (on && performance.now() > poisonFloatT) {
      poisonFloatT = performance.now() + 5000;
      const hp = document.getElementById('hp'), bar = hp && (hp.closest('.bar') || hp.parentElement);
      if (bar) { bar.classList.remove('gHurt'); void bar.offsetWidth; bar.classList.add('gHurt');
        const r = bar.getBoundingClientRect(), f = document.createElement('div'); f.className = 'gFloat'; f.textContent = 'poison fog';
        f.style.left = (r.right + 10) + 'px'; f.style.top = (r.top - 4) + 'px'; document.body.appendChild(f); setTimeout(() => f.remove(), 2300); }
    }
  }

  // ---------- 键盘：WASD = 方向键；E / Q / Shift = 动作 ----------
  const MOVE = { KeyW: 'ArrowUp', KeyA: 'ArrowLeft', KeyS: 'ArrowDown', KeyD: 'ArrowRight' };
  const held = {};
  function fake(type, key, code) { window.dispatchEvent(new KeyboardEvent(type, { key, code, bubbles: true })); }
  function remap(e) {
    if (!e.isTrusted) return;
    const c = e.code, down = e.type === 'keydown';
    if (e.shiftKey === false && !c.startsWith('Shift')) releaseShift();   // 12/9：见下面 releaseShift
    held[c] = down;
    if (down && (MOVE[c] || c.startsWith('Arrow'))) started = true;
    let to = null;
    if (MOVE[c]) to = [MOVE[c], MOVE[c]];
    else if (c === 'KeyE') to = ['w', 'KeyW'];
    else if (c === 'KeyQ') to = ['a', 'KeyA'];
    else if ((c === 'ShiftLeft' || c === 'ShiftRight') && A === 'rhino') to = ['s', 'KeyS'];
    if (!to) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (down && e.repeat) return;
    fake(e.type, to[0], to[1]);
    if (down) {   // 键盘也算「学会了」
      if (c === 'KeyE') did({ bat: 'clap', koala: 'mouth', rhino: 'lean' }[A] || '');
      if (c === 'KeyQ') did('shake');
    }
  }
  addEventListener('keydown', remap, true); addEventListener('keyup', remap, true);
  // 12/9 17:40：松开 Shift 有时收不到（Mac 的中文输入法用 Shift 切中英文，会吃掉 keyup）→ 犀牛一直冲。
  // 任何鼠标/键盘事件里只要 shiftKey 已经是 false，就当 Shift 松开了；窗口失焦也全部松开。
  function releaseShift() { for (const c of ['ShiftLeft', 'ShiftRight']) if (held[c]) { held[c] = false; if (A === 'rhino') fake('keyup', 's', 'KeyS'); } }
  ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup'].forEach(ev => addEventListener(ev, e => { if (e.isTrusted && e.shiftKey === false && !(e.code || '').startsWith('Shift')) releaseShift(); }, true));
  addEventListener('blur', () => { releaseShift(); for (const c in held) if (held[c]) { held[c] = false; const m = MOVE[c]; if (m) fake('keyup', m, m); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseShift(); });

  // ---------- 身体动作也算 ----------
  function hookTrack() {
    if (!window.TRACK) return;
    TRACK.on('clap', () => did('clap'));
    TRACK.on('shake', () => did('shake'));
    TRACK.on('mouth', () => did('mouth'));
  }

  // ---------- 每帧：找石头的提示 + 持续动作（冲、飞、凑近）----------
  const subOn = () => { const s = document.getElementById('sub'); return s && s.textContent.trim() && +getComputedStyle(s).opacity > 0.1; };
  const paused = () => !started || (window.MEMORY && MEMORY.active) || blocked() || subOn();
  let V = null;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (want === 'charge' && (held.ShiftLeft || held.ShiftRight || (window.TRACK && TRACK.charging && TRACK.charging()))) did('charge');
    if (want === 'fly' && (held.Space || held.ShiftLeft || held.ShiftRight || (window.TRACK && TRACK.state.ok && Math.abs(TRACK.state.headDown || 0) > 0.05))) did('fly');
    if (want === 'lean' && (held.KeyE || (window.TRACK && TRACK.clarity && (TRACK.clarity() ?? 0) > 0.75))) did('lean');
    { const vf = document.getElementById('viewfinder'); if (stEl) stEl.style.visibility = vf && getComputedStyle(vf).display !== 'none' ? 'hidden' : ''; }   // 仓库：举起相机时让开，不挡 ✕
    const toDoor = got >= total && doorObj;   // 12/9 17:45：石头集齐 → 马上指向门（闪光 + 屏幕边缘箭头），不用等
    if (!camera || (got >= total && !toDoor)) { spark.style.display = edge.style.display = 'none'; return; }
    if (!toDoor) { if (!paused()) lostT += dt;
      if (lostT < HINT1) { spark.style.display = edge.style.display = 'none'; return; } }
    const list = toDoor ? [doorObj] : targets().filter(Boolean); if (!list.length) { spark.style.display = edge.style.display = 'none'; return; }
    const Vec = camera.position.constructor;   // 房间可能是 module，没有全局 THREE
    V = V || new Vec(); const cp = camera.getWorldPosition(new Vec());
    let best = null, bd = 1e9;
    for (const o of list) { const p = o.getWorldPosition(new Vec()); const d = p.distanceTo(cp); if (d < bd) { bd = d; best = p; } }
    best.y += 0.35; V.copy(best).project(camera);
    const behind = V.z > 1, W = innerWidth, H = innerHeight;
    let sx = (V.x + 1) / 2 * W, sy = (1 - V.y) / 2 * H;
    const on = !behind && sx > 0 && sx < W && sy > 0 && sy < H;
    spark.style.display = on ? 'block' : 'none';
    if (on) { spark.style.left = sx + 'px'; spark.style.top = sy + 'px'; }
    if ((toDoor || lostT >= HINT2) && !on) {
      if (behind) { sx = W - sx; sy = H - sy; }
      const ang = Math.atan2(sy - H / 2, sx - W / 2), m = 46;
      const k = Math.min((W / 2 - m) / Math.abs(Math.cos(ang) || 1e-6), (H / 2 - m) / Math.abs(Math.sin(ang) || 1e-6));
      edge.style.display = 'block'; edge.style.left = (W / 2 + Math.cos(ang) * k) + 'px'; edge.style.top = (H / 2 + Math.sin(ang) * k) + 'px';
      edge.querySelector('i').style.transform = `rotate(${ang}rad)`;
    } else edge.style.display = 'none';
  }

  let doorObj = null;
  window.GUIDE = {
    init(o) {
      A = o.animal || A; ROOMID = o.room || ''; camera = o.camera || null; targets = o.targets || targets; total = o.total || 5; got = 0; lostT = 0; onFreeLeaf = o.onFreeLeaf || null;
      const go = () => { build(); hookTrack(); requestAnimationFrame(loop); };
      document.body ? go() : addEventListener('DOMContentLoaded', go);
    },
    door(o) { doorObj = o; },   // 12/9：房间告诉我门在哪（一个 Object3D）
    got(n, src) { got = n; lostT = 0; drawStones(); if (src) trim(src, u => { stoneImgs[n - 1] = u; drawStones(); }); },
    poison,
    teach, did,
    mouseMode: () => !(window.TRACK && TRACK.state && TRACK.state.ok),
    get animal() { return A; },
    _dbg: () => ({ lostT, n: targets().length, cam: !!camera, got, total, paused: !!paused() }),
  };
})();
