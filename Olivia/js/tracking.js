// 【Olivia 的副本】从 Eunice/js/tracking.js 复制（12/6，commit 2913768），内容没改。
// 以后 Eunice 改了她那份，想同步就再复制一次覆盖这个文件。我的房间只用这一份，不碰 Eunice 文件夹。

// tracking.js — webcam face + hand tracking (MediaPipe) and microphone claps, shared by all rooms.
// Everything runs on the player's own computer. Nothing is recorded, saved or uploaded.
//
//   TRACK.start()          -> Promise<true|false>   asks for the camera (face)
//   TRACK.enableHands()    -> also follow one hand (for wiping ink by waving); loads a second model
//   TRACK.startMic()       -> Promise<true|false>   asks for the microphone (bat claps)
//   TRACK.on(ev, fn)       -> events: 'mouth' (koala eats), 'clap', 'shake' (head shaken no-no), 'tilt' (head tipped to one side)
//   TRACK.state            -> live numbers: jaw, pitch, yaw, roll, near, headDown, hand {x,y}, waving, mic ...
//   TRACK.charging()       -> rhino: head bowed down (not just leaning in)
//   TRACK.clarity()        -> rhino: 0 = far/blurry .. 1 = close/sharp
//   press C in a room      -> small camera preview + live numbers, for tuning
//
// NOTE: the claude.ai preview frame does not allow the camera or mic. Open the game from
// GitHub Pages or a local server to test the body controls.
(function () {
  const CFG = {
    jawOpen: 0.42,      // 0..1, how wide the mouth must open (about twice normal talking)
    holdSec: 0.5,       // must stay open this long
    coolSec: 1.2,       // then wait before it can fire again
    headDown: 0.22,     // rhino: tip the head clearly down this much (vs. normal) to charge
    chargeHold: 0.35,   // ...and keep it down this long before the charge starts
    leanVeto: 1.12,     // leaning in closer than this (x normal) never counts as charging — it means "look closer"
    tiltRad: 0.30,      // head tipped sideways this much (about 17°) ...
    tiltHold: 0.35,     // ... held this long = 'tilt' (bat: hang / stand)
    shakeAmp: 0.16,     // head shake: each swing left/right must be at least this big (turn units)
    shakeSwings: 3,     // ... and this many swings ...
    shakeWithin: 1.1,   // ... within this many seconds = 'shake' (bat flicks ink off)
    waveSpeed: 0.9,     // hand moving faster than this (screen widths per second) counts as waving
    clapPeak: 0.12,     // mic: a sharp sound louder than this ... (12/6: was 0.28, real claps on a laptop mic were quieter)
    clapOverAvg: 3.5,     // ... and this many times louder than the room's usual noise = 'clap'
    version: '0.10.14',
  };
  const VISION = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${CFG.version}`;
  const MODELS = ['models/face_landmarker.task',   // put a copy here to work offline
    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'];
  const HAND_MODELS = ['models/hand_landmarker.task',
    'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'];

  const listeners = {};
  const state = { ok: false, jaw: 0, pitch: 0, yaw: 0, roll: 0, near: 0, msg: 'camera off',
    // relative to how you sat in the first 1.5 s (your "normal"):
    nearRatio: 1,    // >1 = closer to the screen than normal, <1 = further away
    headDown: 0,     // how far the head is tipped down compared with normal (0 = normal, negative = looking up)
    tilt: 0,         // sideways head tip compared with normal (radians)
    charge: false,   // rhino charge on/off (with hold time + hysteresis so it doesn't flicker)
    hand: null, waving: false, handSpeed: 0, handsMsg: 'hands off',
    mic: 0, micMsg: 'mic off',
    calibrated: false };
  let calib = [], calibT = 0, downT = 0, tiltT = 0, tiltArmed = true, shakeLog = [], lastYawDir = 0, yawExt = 0, shakeCool = 0;
  let video, vision, landmarker, hands, handFrame = 0, lastHand = null, openT = 0, coolT = 0, lastT = 0, dbg;

  const emit = (ev, ...a) => (listeners[ev] || []).forEach(f => f(...a));

  async function loadVision() {
    if (!vision) {
      const { FaceLandmarker, HandLandmarker, FilesetResolver } = await import(`${VISION}/vision_bundle.mjs`);
      vision = { FaceLandmarker, HandLandmarker, fileset: await FilesetResolver.forVisionTasks(`${VISION}/wasm`) };
    }
    return vision;
  }
  async function make(Kind, paths, opts) {
    for (const path of paths) {
      try { return await Kind.createFromOptions(vision.fileset, { baseOptions: { modelAssetPath: path, delegate: 'GPU' }, runningMode: 'VIDEO', ...opts }); }
      catch (e) { console.warn('[tracking] model failed:', path, e); }
    }
    return null;
  }

  async function start() {
    if (landmarker) return true;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera API');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' } });
      video = document.createElement('video');
      Object.assign(video, { srcObject: stream, muted: true, playsInline: true });
      await video.play();
      state.msg = 'loading face model…';
      await loadVision();
      landmarker = await make(vision.FaceLandmarker, MODELS, { numFaces: 1, outputFaceBlendshapes: true });
      if (!landmarker) throw new Error('face model could not load');
      state.ok = true; state.msg = 'tracking';
      requestAnimationFrame(loop);
      if (wantHands) enableHands();
      return true;
    } catch (e) {
      console.warn('[tracking]', e);
      state.msg = 'camera unavailable: ' + (e.message || e.name);
      return false;
    }
  }

  let wantHands = false;
  async function enableHands() {
    wantHands = true;
    if (hands || !video) return;       // will start when the camera starts
    state.handsMsg = 'loading hand model…';
    await loadVision();
    hands = await make(vision.HandLandmarker, HAND_MODELS, { numHands: 1 });
    state.handsMsg = hands ? 'hands on' : 'hand model failed';
  }

  // ---- microphone: claps ----
  let mic = null;
  async function startMic() {
    if (mic) return true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const ac = new (window.AudioContext || window.webkitAudioContext)();
      const src = ac.createMediaStreamSource(stream), an = ac.createAnalyser(); an.fftSize = 1024; src.connect(an);
      mic = { ac, an, buf: new Float32Array(an.fftSize), avg: 0.01, cool: 0, last: performance.now() };
      const wake = () => { if (ac.state === 'suspended') ac.resume(); };
      addEventListener('pointerdown', wake); addEventListener('keydown', wake); wake();
      state.micMsg = 'mic';
      micLoop();
      return true;
    } catch (e) { console.warn('[tracking] mic', e); state.micMsg = 'mic unavailable: ' + (e.message || e.name); return false; }
  }
  function micLoop() {
    requestAnimationFrame(micLoop);
    const now = performance.now(), dt = (now - mic.last) / 1000; mic.last = now;
    mic.an.getFloatTimeDomainData(mic.buf);
    let peak = 0, sum = 0; for (const v of mic.buf) { const a = Math.abs(v); if (a > peak) peak = a; sum += v * v; }
    const rms = Math.sqrt(sum / mic.buf.length);
    state.mic = peak; if (mic.ac.state !== 'running') state.micMsg = 'mic paused, click the page';
    else if (state.micMsg.startsWith('mic paused')) state.micMsg = 'mic';
    if (mic.cool > 0) mic.cool -= dt;
    if (peak > CFG.clapPeak && peak > mic.avg * CFG.clapOverAvg && mic.cool <= 0) { emit('clap'); mic.cool = 0.35; state.lastClap = now; }
    mic.avg += (Math.max(rms, 0.003) - mic.avg) * Math.min(1, dt * 1.5);   // the room's usual loudness, follows slowly
    if (dbg) drawDebug();
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!landmarker || video.readyState < 2) return;
    const dt = lastT ? (now - lastT) / 1000 : 0; lastT = now;
    const r = landmarker.detectForVideo(video, now);
    // hand (every other frame, to keep the game smooth)
    if (hands && (handFrame++ & 1)) {
      const hr = hands.detectForVideo(video, now), lm = hr.landmarks?.[0];
      if (lm) {
        const p = { x: 1 - lm[9].x, y: lm[9].y, t: now };            // palm centre, mirrored like a mirror
        if (lastHand) { const sp = Math.hypot(p.x - lastHand.x, p.y - lastHand.y) / Math.max(0.001, (now - lastHand.t) / 1000);
          state.handSpeed += (sp - state.handSpeed) * 0.5; }
        state.hand = p; lastHand = p;
      } else { state.hand = null; lastHand = null; state.handSpeed *= 0.5; }
      state.waving = !!state.hand && state.handSpeed > CFG.waveSpeed;
    }
    const face = r.faceLandmarks?.[0], shapes = r.faceBlendshapes?.[0]?.categories;
    if (!face) { state.jaw = 0; openT = 0; state.charge = false; downT = 0; tiltT = 0; drawDebug(); return; }
    state.jaw = shapes?.find(c => c.categoryName === 'jawOpen')?.score ?? 0;
    // head pose from landmarks: nose tip vs face centre (rough but enough for turning / nodding)
    const nose = face[1], top = face[10], chin = face[152], L = face[234], R = face[454], eL = face[33], eR = face[263];
    const midX = (L.x + R.x) / 2, midY = (top.y + chin.y) / 2, w = Math.abs(R.x - L.x), h = Math.abs(chin.y - top.y);
    state.yaw = (nose.x - midX) / w * 2;      // about -1 .. 1
    state.pitch = (nose.y - midY) / h * 2;    // positive = looking down
    state.roll = Math.atan2((eR.y - eL.y) * 480, (eR.x - eL.x) * 640);   // sideways tip, radians
    state.near = w;                           // face width in the picture, bigger = closer
    // learn your normal distance and head angle for the first 1.5 s, then compare against it
    // (12/6: skip the first second — people are still looking up at the browser's "allow camera" box —
    //  then learn over 2 s. Press R any time to learn your normal position again.)
    if (!state.calibrated) {
      if (calibT === 0) emit('calibrating');
      calibT += dt;
      if (calibT > 1.0) calib.push([w, state.pitch, state.roll]);
      if (calibT > 3.0 && calib.length > 10) {
        const med = i => calib.map(c => c[i]).sort((a, b) => a - b)[calib.length >> 1];
        state.baseNear = med(0); state.basePitch = med(1); state.baseRoll = med(2); state.calibrated = true; calib = [];
        emit('calibrated');
      }
    } else {
      state.nearRatio = w / state.baseNear;
      state.headDown = state.pitch - state.basePitch;
      state.tilt = state.roll - state.baseRoll;
      // charge = head bowed down (not leaning towards the screen), held for a moment
      const leaning = state.nearRatio > CFG.leanVeto;
      if (!state.charge) {
        downT = (state.headDown > CFG.headDown && !leaning) ? downT + dt : 0;
        if (downT >= CFG.chargeHold) state.charge = true;
      } else if (state.headDown < CFG.headDown * 0.6 || leaning) { state.charge = false; downT = 0; }
      // tilt: tip your head to one side and hold; straighten up before it can fire again
      if (Math.abs(state.tilt) > CFG.tiltRad) { tiltT += dt; if (tiltT >= CFG.tiltHold && tiltArmed) { emit('tilt'); tiltArmed = false; } }
      else { tiltT = 0; if (Math.abs(state.tilt) < CFG.tiltRad * 0.5) tiltArmed = true; }
    }
    // head shake: count quick left-right swings of the nose
    if (shakeCool > 0) shakeCool -= dt;
    const dir = Math.sign(state.yaw - yawExt);
    if (Math.abs(state.yaw - yawExt) > CFG.shakeAmp && dir !== lastYawDir) {
      shakeLog.push(now); lastYawDir = dir; yawExt = state.yaw;
    } else if ((dir === lastYawDir && dir * (state.yaw - yawExt) > 0)) yawExt = state.yaw;   // keep following the swing to its end
    shakeLog = shakeLog.filter(t => now - t < CFG.shakeWithin * 1000);
    if (shakeLog.length >= CFG.shakeSwings && shakeCool <= 0) { emit('shake'); shakeLog = []; shakeCool = 1; }
    // mouth: open wide and hold
    if (coolT > 0) coolT -= dt;
    if (state.jaw > CFG.jawOpen) {
      openT += dt;
      if (openT >= CFG.holdSec && coolT <= 0) { emit('mouth'); openT = 0; coolT = CFG.coolSec; }
    } else openT = 0;
    drawDebug();
  }

  function toggleDebug() {
    if (dbg) { dbg.remove(); dbg = null; return; }
    dbg = document.createElement('div');
    dbg.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:99;background:#000c;color:#fff;font:13px/1.4 monospace;padding:8px;border-radius:8px;width:240px;pointer-events:none';
    dbg.innerHTML = '<canvas width="200" height="150" style="width:200px;transform:scaleX(-1);display:block;margin-bottom:6px;background:#222"></canvas><div></div>';
    document.body.append(dbg);
  }
  function drawDebug() {
    if (!dbg) return;
    const c = dbg.querySelector('canvas'), t = dbg.querySelector('div');
    if (video) c.getContext('2d').drawImage(video, 0, 0, 200, 150);
    const bar = v => '█'.repeat(Math.round(Math.max(0, Math.min(1, v)) * 12)).padEnd(12, '·');
    const clapNow = state.lastClap && performance.now() - state.lastClap < 400;
    t.innerHTML = [state.ok && !state.calibrated ? 'calibrating… look at the screen normally' : state.msg + ' · R = recalibrate',
      `mouth ${bar(state.jaw)} ${state.jaw.toFixed(2)} (eat > ${CFG.jawOpen})`,
      `turn  ${state.yaw.toFixed(2)}   nod ${state.pitch.toFixed(2)}`,
      `near  ${state.near.toFixed(2)}  (x${state.nearRatio.toFixed(2)} of normal)`,
      `head down ${state.headDown.toFixed(2)} (charge > ${CFG.headDown})${state.charge ? ' CHARGE' : ''}`,
      `tilt ${(state.tilt * 57.3).toFixed(0)}° (hang > ${(CFG.tiltRad * 57.3).toFixed(0)}°)`,
      `${state.handsMsg}: ${state.hand ? 'speed ' + state.handSpeed.toFixed(2) : 'no hand'}${state.waving ? ' WAVING' : ''}`,
      `${state.micMsg} ${bar(state.mic / 0.3)} ${state.mic.toFixed(2)} (clap > ${CFG.clapPeak})${clapNow ? ' CLAP' : ''}`].map(s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('<br>');
  }
  addEventListener('keydown', e => { if (e.code === 'KeyC' && !e.repeat) { toggleDebug(); drawDebug(); } });

  window.TRACK = { start, startMic, enableHands, state, CFG, toggleDebug, on(ev, fn) { (listeners[ev] ||= []).push(fn); },
    recalibrate() { state.calibrated = false; state.charge = false; calib = []; calibT = 0; } };
  addEventListener('keydown', e => { if (e.code === 'KeyR' && !e.repeat && state.ok) window.TRACK.recalibrate(); });
  window.TRACK.clarity = () => state.ok && state.calibrated ? Math.max(0, Math.min(1, (state.nearRatio - 0.85) / 0.45)) : null;
  window.TRACK.charging = () => state.ok && state.calibrated && state.charge;
})();
