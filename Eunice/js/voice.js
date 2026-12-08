// 桥洞 · 咕噜话（动森式）+ 字幕打字机
// 定稿参数（12/8）：柔和音色 triangle、音高 371、78ms/字、音量 75
// 用法：
//   VOICE.say(el, "A letter for me? There's no address…")            → 打字 + 声音，返回 Promise（打完时 resolve）
//   VOICE.say(el, "…hello…", {echo:true, vol:.5, pitch:.92})          → 回声版
// 浏览器要求：第一次发声前必须有一次用户点击/按键（开场点信封就够了）。
(function(){
  const CFG = { wave:'triangle', formant:1800, pitch:371, speed:78, volume:75 };
  let AC = null;
  function ac(){
    if(!AC) AC = new (window.AudioContext||window.webkitAudioContext)();
    if(AC.state==='suspended') AC.resume();
    return AC;
  }
  const FORM = {a:[800,1200], e:[500,1900], i:[320,2300], o:[500,900], u:[350,800]};
  function blip(ch, t, dur, base, vol, dest){
    const a = ac(), c = ch.toLowerCase();
    if(!/[a-z0-9]/.test(c)) return;
    const code = c.charCodeAt(0);
    const f = base * Math.pow(2, ((code*7)%12 - 5)/24) * (0.97 + Math.random()*.06);
    const o = a.createOscillator(), g = a.createGain(), lp = a.createBiquadFilter();
    o.type = CFG.wave;
    o.frequency.setValueAtTime(f*1.08, t);
    o.frequency.exponentialRampToValueAtTime(f*.92, t+dur);
    const fm = FORM[c] || [600 + (code%5)*120, CFG.formant];
    lp.type = 'lowpass'; lp.frequency.value = fm[1]*1.6;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t+.008);
    g.gain.exponentialRampToValueAtTime(.001, t+dur);
    o.connect(lp); lp.connect(g); g.connect(dest);
    o.start(t); o.stop(t+dur+.02);
  }
  function echoBus(opt={}){
    const a = ac(), d = a.createDelay(), fb = a.createGain(), lp = a.createBiquadFilter(), out = a.createGain();
    d.delayTime.value = opt.delay || .18; fb.gain.value = opt.fb || .45;   // 12/8：可以调长回声
    lp.type = 'lowpass'; lp.frequency.value = 1200; out.gain.value = opt.wet || .5;
    out.connect(a.destination); out.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(a.destination);
    return out;
  }
  // el: 字幕元素；文字一个一个打出来，每个字母响一下
  function say(el, text, opt={}){
    return new Promise(res=>{
      let a; try{ a = ac(); }catch(e){ a = null; }
      const sp = opt.speed || CFG.speed;
      const base = CFG.pitch * (opt.pitch||1);
      const vol = CFG.volume/100 * .35 * (opt.vol||1);
      const dest = a ? (opt.echo ? echoBus(opt) : a.destination) : null;
      el.textContent = '';
      [...text].forEach((ch,i)=>setTimeout(()=>{
        el.textContent += ch;
        if(a && !opt.mute) blip(ch, a.currentTime, sp/1000*.9, base, vol, dest);
        if(i === text.length-1) res();
      }, i*sp));
      if(!text.length) res();
    });
  }
  window.VOICE = { say, CFG };
})();
