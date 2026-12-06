// tracking.js — webcam face tracking (MediaPipe Face Landmarker), shared by all rooms.
// Everything runs on the player's own computer. Nothing is recorded, saved or uploaded.
//
//   TRACK.start()          -> Promise<true|false>   asks for the camera
//   TRACK.on('mouth', fn)  -> fn() when the mouth is opened wide and held (koala eats a leaf)
//   TRACK.state            -> { jaw, pitch, yaw, near, ok }  live numbers for other animals
//   press D in a room      -> small camera preview + live numbers, for tuning
//
// NOTE: the claude.ai preview frame does not allow the camera. Open the game from
// GitHub Pages or VS Code Live Server to test the body controls.
(function () {
  const CFG = {
    jawOpen: 0.42,      // 0..1, how wide the mouth must open (about twice normal talking)
    holdSec: 0.5,       // must stay open this long
    coolSec: 1.2,       // then wait before it can fire again
    headDown: 0.10,     // rhino: tip the head down this much (vs. normal) to charge
    version: '0.10.14',
  };
  const VISION = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${CFG.version}`;
  const MODELS = ['models/face_landmarker.task',   // put a copy here to work offline
    'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'];

  const listeners = {};
  const state = { ok: false, jaw: 0, pitch: 0, yaw: 0, near: 0, msg: 'camera off',
    // relative to how you sat in the first 1.5 s (your "normal"):
    nearRatio: 1,    // >1 = closer to the screen than normal, <1 = further away
    headDown: 0,     // how far the head is tipped down compared with normal (0 = normal)
    calibrated: false };
  let calib = [], calibT = 0;
  let video, landmarker, openT = 0, coolT = 0, lastT = 0, dbg;

  const emit = (ev) => (listeners[ev] || []).forEach(f => f());

  async function start() {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera API');
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' } });
      video = document.createElement('video');
      Object.assign(video, { srcObject: stream, muted: true, playsInline: true });
      await video.play();
      state.msg = 'loading face model…';
      const { FaceLandmarker, FilesetResolver } = await import(`${VISION}/vision_bundle.mjs`);
      const fileset = await FilesetResolver.forVisionTasks(`${VISION}/wasm`);
      for (const path of MODELS) {
        try {
          landmarker = await FaceLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: path, delegate: 'GPU' },
            runningMode: 'VIDEO', numFaces: 1, outputFaceBlendshapes: true,
          });
          break;
        } catch (e) { console.warn('[tracking] model failed:', path, e); }
      }
      if (!landmarker) throw new Error('face model could not load');
      state.ok = true; state.msg = 'tracking';
      requestAnimationFrame(loop);
      return true;
    } catch (e) {
      console.warn('[tracking]', e);
      state.msg = 'camera unavailable: ' + (e.message || e.name);
      return false;
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!landmarker || video.readyState < 2) return;
    const dt = lastT ? (now - lastT) / 1000 : 0; lastT = now;
    const r = landmarker.detectForVideo(video, now);
    const face = r.faceLandmarks?.[0], shapes = r.faceBlendshapes?.[0]?.categories;
    if (!face) { state.jaw = 0; openT = 0; drawDebug(); return; }
    state.jaw = shapes?.find(c => c.categoryName === 'jawOpen')?.score ?? 0;
    // head pose from landmarks: nose tip vs face centre (rough but enough for turning / nodding)
    const nose = face[1], top = face[10], chin = face[152], L = face[234], R = face[454];
    const midX = (L.x + R.x) / 2, midY = (top.y + chin.y) / 2, w = Math.abs(R.x - L.x), h = Math.abs(chin.y - top.y);
    state.yaw = (nose.x - midX) / w * 2;      // about -1 .. 1
    state.pitch = (nose.y - midY) / h * 2;    // positive = looking down
    state.near = w;                           // face width in the picture, bigger = closer
    // learn your normal distance and head angle for the first 1.5 s, then compare against it
    if (!state.calibrated) {
      calib.push([w, state.pitch]); calibT += dt;
      if (calibT > 1.5 && calib.length > 10) {
        const med = i => calib.map(c => c[i]).sort((a, b) => a - b)[calib.length >> 1];
        state.baseNear = med(0); state.basePitch = med(1); state.calibrated = true; calib = [];
      }
    } else {
      state.nearRatio = w / state.baseNear;
      state.headDown = state.pitch - state.basePitch;
    }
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
    dbg.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:99;background:#000c;color:#fff;font:13px/1.4 monospace;padding:8px;border-radius:8px;width:220px';
    dbg.innerHTML = '<canvas width="200" height="150" style="width:200px;transform:scaleX(-1);display:block;margin-bottom:6px;background:#222"></canvas><div></div>';
    document.body.append(dbg);
  }
  function drawDebug() {
    if (!dbg) return;
    const c = dbg.querySelector('canvas'), t = dbg.querySelector('div');
    if (video) c.getContext('2d').drawImage(video, 0, 0, 200, 150);
    const bar = v => '█'.repeat(Math.round(Math.max(0, Math.min(1, v)) * 12)).padEnd(12, '·');
    t.innerHTML = [state.msg,
      `mouth ${bar(state.jaw)} ${state.jaw.toFixed(2)} (eat > ${CFG.jawOpen})`,
      `turn  ${state.yaw.toFixed(2)}   nod ${state.pitch.toFixed(2)}`,
      `near  ${state.near.toFixed(2)}  (x${state.nearRatio.toFixed(2)} of normal)`,
      `head down ${state.headDown.toFixed(2)} (charge > ${CFG.headDown})`].map(s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('<br>');
  }
  addEventListener('keydown', e => { if (e.code === 'KeyD' && !e.repeat) { toggleDebug(); drawDebug(); } });

  window.TRACK = { start, state, CFG, on(ev, fn) { (listeners[ev] ||= []).push(fn); },
    recalibrate() { state.calibrated = false; calib = []; calibT = 0; } };
  // rhino helpers: how clear the view is (0 = blurry/dark when far, 1 = sharp/bright when close) and whether charging
  window.TRACK.clarity = () => state.ok && state.calibrated ? Math.max(0, Math.min(1, (state.nearRatio - 0.85) / 0.45)) : null;
  window.TRACK.charging = () => state.ok && state.calibrated && state.headDown > CFG.headDown;
})();
