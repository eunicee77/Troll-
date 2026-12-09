// memory.js — 石头 + 记忆拼图 + 字幕（所有房间共用）。要先引入 flow.js 和 voice.js。
//   MEMORY.setup(ROOM)          房间开始时调用一次 → MEMORY.quota = 这个房间有几块特殊石头
//   MEMORY.pickSpecial(n)       从 0..n-1 随机挑 quota 个 → Set（哪几块石头是特殊的）
//   MEMORY.stone(special)       捡到石头：特殊 → 弹拼图 + 字幕；普通 → 字幕 "Just a stone."  返回 Promise
//   MEMORY.say(text)            底部字幕（打字机 + 咕噜话），返回 Promise
//   MEMORY.active               拼图弹着的时候 = true，房间的循环看到就暂停
// 6 块拼图分配：抽中的第 1 个房间 3 块、第 2 个房间 2 块、房间 5 一块（最后捡的那块）。
(function () {
  const ROOT = new URL('..', document.currentScript.src).href;
  const IMG = ROOT + 'assets/memory/';
  const ORDER = [1, 5, 6, 4, 2, 3];
  // 12/9 晚：最后一块固定 The kid… is me.；右下角红绳那块（piece 6）从两句里挑；其他从下面随机抽，不重复
  const POOL = ['A piece of… something.', "I've seen this somewhere.", 'Who is this?', 'I know these animals.',
                'Someone kept this for a long time.', 'Why does this feel so familiar?', 'Drawn in crayon. By a child.', "It's starting to come together."].sort(() => Math.random() - 0.5);
  const P6 = ["It looks like a warm child's drawing.", 'Who is this person?'][Math.random() * 2 | 0];
  const LINES = ORDER.map((p, i) => i === 5 ? 'The kid… is me.' : p === 6 ? P6 : POOL.pop());   // 12/8：最后一块固定是有小孩脸的那块（piece-3），配 The kid… is me.   // 第几次捡到 → 亮哪一块（piece-N.png 按位置编号；6 是右下角红绳那块）

  // ---- 字体 + 样式 ----
  const fl = document.createElement('link'); fl.rel = 'stylesheet';
  fl.href = 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&display=swap';
  document.head.appendChild(fl);
  const css = document.createElement('style');
  css.textContent = `
  #sub{position:fixed;left:50%;bottom:9vh;transform:translateX(-50%);width:min(90vw,1000px);text-align:center;z-index:60;pointer-events:none;
    font:500 clamp(24px,2.6vw,36px)/1.3 'Cormorant Garamond',Georgia,serif;color:#fff;text-shadow:0 1px 3px #000,0 0 14px rgba(0,0,0,.75);transition:opacity .6s}
  #mem{position:fixed;inset:0;z-index:55;display:flex;align-items:center;justify-content:center;background:rgba(12,8,5,.5);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);opacity:0;pointer-events:none;transition:opacity .5s}
  #mem.on{opacity:1;pointer-events:auto}
  #memBoard{position:relative;width:min(70vw,900px,calc((100vh - 260px) * 916 / 644));aspect-ratio:916/644;margin-bottom:8vh}
  #memBoard>img{position:absolute;inset:0;width:100%;height:100%}
  #memBoard .slots{opacity:.5}
  #memBoard .pc{opacity:0;filter:drop-shadow(3px 6px 6px rgba(20,12,6,.5))}
  #memBoard .pc.had{opacity:1}
  #memBoard .pc.in{animation:memPop 1.1s cubic-bezier(.2,.9,.25,1.15) forwards}
  @keyframes memPop{0%{opacity:0;transform:scale(1.12) rotate(4deg)}60%{opacity:1}100%{opacity:1;transform:none}}
  #memStone{position:absolute;left:50%;top:45%;width:min(22vw,220px);translate:-50% -50%;opacity:0;filter:drop-shadow(0 8px 18px rgba(0,0,0,.55));transition:opacity .35s}
  #memStone.on{opacity:1;animation:memStonePop .9s cubic-bezier(.2,.9,.25,1.2)}
  @keyframes memStonePop{0%{transform:scale(.4) rotate(-12deg)}100%{transform:none}}
  #memCap{position:absolute;left:0;right:0;top:calc(45% + min(11vw,110px) + 18px);text-align:center;color:#fff;font:500 clamp(22px,2.4vw,32px) 'Cormorant Garamond',Georgia,serif;text-shadow:0 1px 3px #000;opacity:0;transition:opacity .35s}
  #memCap.on{opacity:1}
  #memGlow{position:absolute;left:83.4%;top:72.1%;width:7%;aspect-ratio:3/2;translate:-50% -50%;border-radius:50%;
    background:radial-gradient(#ff4a3a,rgba(255,74,58,.6) 45%,transparent 70%);opacity:0;pointer-events:none}
  #memGlow.on{animation:memBlink 1.1s ease-in-out 4}
  @keyframes memBlink{0%,100%{opacity:0}50%{opacity:1}}`;
  document.head.appendChild(css);

  let sub, mem, board, glow, stoneEl, pcs = [];
  function build() {
    if (sub) return;
    sub = document.createElement('div'); sub.id = 'sub'; document.body.appendChild(sub);
    mem = document.createElement('div'); mem.id = 'mem';
    mem.innerHTML = `<img id="memStone" alt=""><div id="memCap">Memory stone</div><div id="memBoard"><img class="slots" src="${IMG}puzzle-slots.png" alt=""><div id="memGlow"></div></div>`;
    document.body.appendChild(mem);
    board = mem.querySelector('#memBoard'); glow = mem.querySelector('#memGlow'); stoneEl = mem.querySelector('#memStone');
    for (let k = 1; k <= 6; k++) { const im = new Image(); im.src = IMG + `piece-${k}.png`; im.className = 'pc'; board.insertBefore(im, glow); pcs[k] = im; }
  }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', build) : build();

  const wait = ms => new Promise(r => setTimeout(r, ms));
  let sayId = 0, typing = Promise.resolve();
  async function say(text, opt = {}) {
    build(); const id = ++sayId;
    const typed = typing.then(() => { sub.style.opacity = 1; return window.VOICE ? VOICE.say(sub, text, opt) : (sub.textContent = text); });
    typing = typed.catch(() => {});   // 两句话不会同时打字：排队
    await typed; if (id !== sayId) return;
    if (opt.keep) return;
    await wait(opt.hold || 2200);
    if (id === sayId) sub.style.opacity = 0;
  }

  const M = {
    active: false, quota: 1, offset: 5, found: 0, LINES, say,
    stop() { sayId++; typing = Promise.resolve(); if (window.VOICE && VOICE.stop) VOICE.stop(); if (sub) { sub.style.opacity = 0; sub.textContent = ''; } },   // 12/9：开场重播用
    setup(ROOM) {
      const n = ROOM.rooms.length, i = ROOM.i, room = ROOM.rooms[i];
      if (n === 1) { M.quota = room === 'artefact' ? 1 : 2; M.offset = room === 'artefact' ? 5 : 0; }   // 单独测试一个房间
      else if (i === n - 1) { M.quota = 1; M.offset = 5; }
      else { const m = n - 1, q = k => Math.floor(5 / m) + (k < 5 % m ? 1 : 0);
             M.quota = q(i); M.offset = 0; for (let k = 0; k < i; k++) M.offset += q(k); }
      M.found = 0;
      return M.quota;
    },
    pickSpecial(n) { const a = [...Array(n).keys()].sort(() => Math.random() - .5); return new Set(a.slice(0, Math.min(M.quota, n))); },
    async stone(special, img) {   // img：这块石头的图（特殊石头先在屏幕中间弹出来）
      if (!special) return say('Just a stone.', { hold: 1600 });
      build();
      const no = Math.min(6, M.offset + (++M.found));   // 第几块拼图（1–6）
      M.active = true;
      for (let k = 1; k <= 6; k++) pcs[k].className = 'pc';
      for (let j = 0; j < no - 1; j++) pcs[ORDER[j]].className = 'pc had';
      glow.classList.remove('on');
      board.style.opacity = 0; mem.classList.add('on');
      if (img) { const cap = mem.querySelector('#memCap'); stoneEl.src = img; stoneEl.classList.add('on'); cap.classList.add('on'); await wait(1500); stoneEl.classList.remove('on'); cap.classList.remove('on'); await wait(350); }   // 12/8：先弹出记忆石头的图标
      board.style.transition = 'opacity .4s'; board.style.opacity = 1;
      await wait(400);
      pcs[ORDER[no - 1]].className = 'pc in';
      await wait(1300);
      if (no === 6) { glow.classList.add('on'); await wait(1600); }
      await say(LINES[no - 1], { keep: true });
      await wait(no === 6 ? 2600 : 1800);
      mem.classList.remove('on'); sub.style.opacity = 0;
      await wait(500);
      M.active = false;
      return no;
    },
  };
  window.MEMORY = M;
})();
