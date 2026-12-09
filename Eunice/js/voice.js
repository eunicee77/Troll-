// 桥洞 · 咕噜话 + 字幕打字机
// 12/8 11:10 定稿：用 Eunice 自己念的 26 个字母录音（assets/audio/voice-alphabet-sprite.mp3，a–z 每格 0.6 秒），「像单词」模式
//   加快/变高 1.9×、语速 80ms/字、起伏 41。每个字母只取发音那一小段：b d g j k p t v z y 取开头，f l m n s x r h w 取结尾，元音取中间；
//   c、q 用 k；连续相同字母只发一次；词尾不发音的 e 跳过；每个词随机偏一点音高，句尾问句上扬、陈述句下降。
// 用法（和原来一样）：
//   VOICE.say(el, "A letter for me? There's no address…")            → 打字 + 声音，返回 Promise（打完时 resolve）
//   VOICE.say(el, "…hello…", {echo:true, vol:.5, pitch:.92})          → 回声版（可另传 delay / fb / wet）
// 浏览器要求：第一次发声前必须有一次用户点击/按键。录音还没载入好时，那一句只打字不出声。
(function(){
  const SRC = new URL('../assets/audio/voice-alphabet-sprite.mp3', document.currentScript.src).href;
  const CFG = { rate:1.9, speed:80, lilt:.41, volume:.8 };
  const SLOT = .6, DIG = {0:'o',1:'w',2:'t',3:'t',4:'f',5:'f',6:'s',7:'s',8:'e',9:'n'};
  const ALIAS = {c:'k', q:'k'}, FRONT = 'bdgjkptvzy', END = 'flmnsxrhw';
  let AC = null, BUF = null, EDGES = null, loading = null;
  function ac(){
    if(!AC) AC = new (window.AudioContext||window.webkitAudioContext)();
    if(AC.state==='suspended') AC.resume();
    return AC;
  }
  function load(){
    if(!loading) loading = fetch(SRC).then(r=>r.arrayBuffer()).then(b=>new Promise((ok,no)=>ac().decodeAudioData(b, ok, no)))
      .then(b=>{ BUF = b; EDGES = edges(b); }).catch(()=>{});
    return loading;
  }
  // 每个字母那一格里真正有声音的开始 / 结束（阈值 15% 峰值）
  function edges(b){
    const d = b.getChannelData(0), sr = b.sampleRate, fr = Math.round(sr*.01), out = [];
    for(let k=0;k<26;k++){
      const s0 = Math.round(k*SLOT*sr), n = Math.round(SLOT*sr/fr), e = []; let mx = 0;
      for(let j=0;j<n;j++){ let q=0; for(let i=0;i<fr;i++){ const v=d[s0+j*fr+i]||0; q+=v*v; } q=Math.sqrt(q/fr); e.push(q); if(q>mx) mx=q; }
      let on=0, off=n-1; while(on<n && e[on]<mx*.15) on++; while(off>on && e[off]<mx*.15) off--;
      out.push([k*SLOT+on*.01, k*SLOT+(off+1)*.01]);
    }
    return out;
  }
  function slice(c){
    c = ALIAS[c]||c; const k = c.charCodeAt(0)-97, [on,off] = EDGES[k], L = off-on;
    if(FRONT.includes(c)) return [on, Math.min(.1, L)];
    if(END.includes(c)) return [Math.max(on, off-.11), Math.min(.11, L)];
    return [on+L*.2, Math.min(.12, L*.6)];
  }
  function blip(c, t, rate, vol, dest){
    const [st, du] = slice(c), a = ac(), s = a.createBufferSource(), g = a.createGain(), len = du/rate;
    s.buffer = BUF; s.playbackRate.value = rate;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t+.012);
    g.gain.setValueAtTime(vol, t+len*.6); g.gain.linearRampToValueAtTime(0, t+len);
    s.connect(g); g.connect(dest); s.start(t, st, du+.01);
  }
  function echoBus(opt={}){
    const a = ac(), d = a.createDelay(), fb = a.createGain(), lp = a.createBiquadFilter(), out = a.createGain();
    d.delayTime.value = opt.delay || .2; fb.gain.value = opt.fb || .45;
    lp.type = 'lowpass'; lp.frequency.value = 1600; out.gain.value = opt.wet || .55;
    out.connect(a.destination); out.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(a.destination);
    return out;
  }
  // el: 字幕元素；文字一个一个打出来，每个字母响一下
  let PEND = [];   // 12/9：开场面板「重播」时要能把正在打的字停掉
  function stop(){ PEND.forEach(clearTimeout); PEND = []; }
  function say(el, text, opt={}){
    return new Promise(res=>{
      let a = null; try { a = ac(); } catch(e) {}
      const ready = a && BUF && !opt.mute;
      const sp = opt.speed || CFG.speed, R = CFG.rate*(opt.pitch||1), lilt = CFG.lilt, vol = CFG.volume*(opt.vol||1);
      const dest = ready ? (opt.echo ? echoBus(opt) : a.destination) : null;
      const n = text.length, q = /\?\s*…?$/.test(text); let ws = 0;
      el.textContent = '';
      [...text].forEach((ch,i)=>PEND.push(setTimeout(()=>{
        el.textContent += ch;
        if(i === n-1) res();
        if(!ready) return;
        let c = ch.toLowerCase();
        if(ch === ' '){ ws = (Math.random()-.5)*lilt*.3; return; }
        if(DIG[c]) c = DIG[c];
        if(!/[a-z]/.test(c)) return;
        const prev = (text[i-1]||'').toLowerCase(), next = text[i+1]||' ';
        if(prev === c) return;                                                   // 连续相同字母只发一次
        if(c==='e' && !/[a-z]/i.test(next) && i>2 && /[a-z]{3}$/i.test(text.slice(i-3,i))) return;   // 词尾不发音的 e
        const p = i/n; let r = R*(1+ws+(Math.random()-.5)*.08*lilt);
        if(p > .75) r *= q ? 1+(p-.75)*1.2*lilt : 1-(p-.75)*.5*lilt;           // 问句上扬、陈述句下降
        blip(c, a.currentTime, r, vol, dest);
      }, i*sp)));
      if(!n) res();
    });
  }
  load();
  ['pointerdown','keydown'].forEach(ev=>addEventListener(ev, ()=>{ try{ ac(); }catch(e){} }, {once:true, capture:true}));
  window.VOICE = { say, stop, CFG, load };
})();
