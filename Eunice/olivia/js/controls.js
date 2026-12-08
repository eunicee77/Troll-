// controls.js — Olivia 房间共用的操作（键盘 + 身体动作），和 Eunice 的 bat.html / koala.html 保持一样。
// 先在页面里按顺序引入：js/tracking.js → js/controls.js，然后：
//
//   CTRL.init('owl', { toast })      选动物；toast(文字) 用来在屏幕上弹提示（可以不传）
//   CTRL.cameraButton(按钮, 文字)    “Use camera” 按钮：开摄像头；蝙蝠另外开麦克风，其他动物开手势
//   每一帧：const c = CTRL.update(dt)
//     c.move     前进 1 / 后退 -1 / 0      （犀牛冲撞时自动 = 1）
//     c.turn     右转 1 / 左转 -1 / 0
//     c.charging 犀牛正在冲撞
//     c.chargeT  冲撞了几秒（用来慢慢加速）
//     c.clarity  犀牛看清楚的程度 0..1（凑近屏幕 / 按住 W）
//     c.flyLevel 猫头鹰 / 蝙蝠飞的高度：0 地上，1 低飞，2 高飞
//   CTRL.on(事件, 函数)：
//     'fly'   (高度, 旧高度)  起飞 / 降落 / 换高度
//     'echo'  蝙蝠回声定位（拍手 或 W）
//     'hang'  蝙蝠倒挂 / 站起（头歪向一边 或 S）
//     'flick' 蝙蝠甩掉墨汁（摇头 或 A / D）
//     'eat'   考拉吃叶子（张大嘴 或 W）
//     'chargeStart' / 'chargeEnd'  犀牛开始 / 停止冲撞
//   CTRL.HELP[动物]  左下角说明文字（英文，和 Eunice 一样）
//
// 键盘（和 Eunice 完全一样）：↑ ↓ 走 · ← → 转 · Space 飞 · W / S / A / D 动物能力
//   C 显示摄像头数字 · R 重新记住你“正常”的头的位置 · 1 2 3 4 换动物测试
(function () {
  const CONFIG = {
    // 猫头鹰 / 蝙蝠：抬头起飞、低头降落（数值和 Eunice 12/6 调好的一样）
    lookUp: -0.16,      // 抬头超过这个才算（她测到抬头约 -0.23）
    lookDown: 0.22,     // 低头超过这个才算（她测到低头约 +0.25 ~ +0.45）
    nodHold: 0.4,       // 要保持这么多秒
    nodCool: 1.2,       // 换一次高度后，要等这么多秒才能再换
    nodReset: 0.06,     // 头回到正中间（小于这个）才能再点一次头
    maxFly: 2,          // 最高（0 地上 … 2 高飞）
    // 12/8：飞行改成和 Eunice 的 bat.html 一样 —— 头抬多高就一直往上，低头一直往下（像摇杆），Space 按住上升、Shift 按住下降
    flyDead: 0.02, flyFull: 0.09,   /* 12/8：更灵敏 */ flyRate: 1.5,   // 死区、多歪算全速、每秒升多少层
    swapKeys: true,     // 1 2 3 4 换动物（测试用，正式展示时改成 false）
  };

  // 左下角说明（游戏里的字用英文）
  const HELP = {
    rhino: '<b>Hold W</b> or lean in close: see better<br><b>Hold S</b> or bow your head: charge (bursts boxes)',
    owl:   '<b>Hold Space</b> or look up: fly up · <b>Shift</b> or look down: go down',
    bat:   '<b>W</b> or clap: echolocation<br><b>S</b> or tip your head to one side: hang / stand<br><b>Hold Space</b> or look up: fly up · <b>Shift</b> or look down: go down<br><b>A / D</b> or shake your head: flick ink off',
    koala: '<b>W</b> or open your mouth wide: eat a leaf',
  };
  const FLY = { owl: true, bat: true };

  let A = 'owl', toast = () => {}, dead = false;
  const keys = {}, listeners = {};
  const emit = (ev, ...a) => (listeners[ev] || []).forEach(f => f(...a));
  // 飞行用的状态
  let flyLevel = 0, flyCool = 0, nodArmed = true, upT = 0, downT = 0, hdS = 0;
  // 犀牛用的状态
  let charging = false, chargeT = 0, chargeHinted = false;

  // ---------- 飞：Space 一层一层往上，到最高再按一次直接落地；抬头 +1 层，低头 -1 层 ----------
  function flyStep(dir) {
    if (!FLY[A] || dead) return;
    const to = dir > 0 ? Math.min(CONFIG.maxFly, flyLevel + 1) : dir < 0 ? Math.max(0, flyLevel - 1) : (flyLevel < CONFIG.maxFly ? flyLevel + 1 : 0);
    if (to === flyLevel) return;
    toast(to === 0 ? 'You land.' : to > flyLevel ? (to === CONFIG.maxFly ? 'You fly up high.' : 'You take off.') : 'You fly lower.');
    const old = flyLevel; flyLevel = to; emit('fly', to, old);
  }

  // ---------- 键盘 ----------
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.repeat) return;
    const k = e.code;
    if (CONFIG.swapKeys && /^Digit[1-4]$/.test(k) && window.FLOW && CTRL.room) FLOW.swap(CTRL.room, ['rhino', 'owl', 'bat', 'koala'][+k.slice(5) - 1]);
    if (k === 'Space' && FLY[A]) { /* 按住上升，在 update 里处理 */ }
    else if (k === 'KeyW' || k === 'Space') { if (A === 'bat') emit('echo'); else if (A === 'koala') emit('eat'); }
    if (k === 'KeyS' && A === 'bat') emit('hang');
    if ((k === 'KeyA' || k === 'KeyD') && A === 'bat') emit('flick');
    if (k.startsWith('Arrow') || k === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => keys[e.code] = false);
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });   // 切出窗口时不卡键

  // ---------- 身体动作（来自 tracking.js） ----------
  TRACK.on('mouth', () => { if (A === 'koala' && !dead) emit('eat'); });
  TRACK.on('clap',  () => { if (A === 'bat' && !dead) emit('echo'); });
  TRACK.on('shake', () => { if (A === 'bat' && !dead) emit('flick'); });
  TRACK.on('tilt',  () => { if (A === 'bat' && !dead) emit('hang'); });
  TRACK.on('calibrating', () => toast('Look at the screen normally for a moment…'));
  TRACK.on('calibrated',  () => { toast('Got it: that\'s your normal position.'); hdS = 0; nodArmed = true; });

  // ---------- 每一帧调用 ----------
  function update(dt) {
    const S = TRACK.state, cam = S.ok && S.calibrated && !dead;
    const turn = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);

    // 犀牛：按住 S 或低头 = 冲撞（自动往前冲）
    const was = charging;
    charging = A === 'rhino' && !dead && (keys.KeyS || TRACK.charging());
    if (charging && !was) { emit('chargeStart'); if (!chargeHinted) { toast('Charge! Lift your head (or let go of S) to stop'); chargeHinted = true; } }
    if (!charging && was) emit('chargeEnd');
    chargeT = charging ? chargeT + dt : 0;
    const move = charging ? 1 : (keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0);

    // 犀牛：按住 W 或凑近屏幕 = 看清楚
    const clarity = A === 'rhino' ? (keys.KeyW ? 1 : TRACK.clarity() ?? 0.3) : 1;

    // 猫头鹰 / 蝙蝠：连续飞（12/8，和 Eunice 的 bat.html 一样）
    if (FLY[A] && !dead) {
      let climb = 0;
      if (cam) { hdS += (S.headDown - hdS) * Math.min(1, dt * 6);
        const amt = Math.max(0, Math.abs(hdS) - CONFIG.flyDead) / (CONFIG.flyFull - CONFIG.flyDead);
        climb = -Math.sign(hdS) * Math.min(1, amt); }   // 抬头（headDown 是负的）= 往上
      if (keys.Space) climb = 1;
      if (keys.ShiftLeft || keys.ShiftRight) climb = -1;
      const old = flyLevel;
      flyLevel = Math.max(0, Math.min(CONFIG.maxFly, flyLevel + climb * CONFIG.flyRate * dt));
      if (old === 0 && flyLevel > 0) emit('fly', 1, 0);
      else if (old > 0 && flyLevel === 0) emit('fly', 0, 1);
    }
    return { move, turn, charging, chargeT, clarity, flyLevel, flying: flyLevel > 0 };
  }

  // ---------- “Use camera” 按钮 ----------
  function cameraButton(btn, msg) {
    const say = t => { if (msg) msg.textContent = t; };
    btn.addEventListener('mousedown', e => e.stopPropagation());
    btn.onclick = async e => {
      e.stopPropagation(); say('starting…');
      const ok = await TRACK.start();
      say(ok ? 'on (camera only reads movement, nothing is saved)' : 'not available here — works on GitHub Pages / Live Server');
      if (!ok) return;
      if (A === 'bat') { if (await TRACK.startMic()) say((msg ? msg.textContent : '') + ' · mic on: clap!'); }
      else TRACK.enableHands();   // 其他动物：挥手擦墨汁（TRACK.state.waving / TRACK.state.hand）
    };
  }

  window.CTRL = {
    CONFIG, HELP, keys, room: null,
    init(animal, opts = {}) { A = animal; if (opts.toast) toast = opts.toast; if (opts.room) this.room = opts.room; flyLevel = 0; },
    get animal() { return A; },
    setDead(v) { dead = v; },
    on(ev, fn) { (listeners[ev] ||= []).push(fn); },
    update, cameraButton, flyStep,
  };
})();
