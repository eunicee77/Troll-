/* 12/9 v3：开场调节面板 —— 时间轴版。只管开场（index.html）。按 P 打开/关上。
   每段一条时间轴：圆点左右拖 = 改出现时间；按住 Shift 拖 = 后面的一起移（间隔不变）。
   字幕是横条（深色 = 打字，浅色 = 停留）。「▶ 播放整段」从头播到尾，红线跟着走。
   改了自动存在这台电脑的浏览器里；调好点「复制数值」发给 Claude。 */
(function(){
const KEY='troll-opening-tune', SPEED=()=>(window.VOICE&&VOICE.CFG.speed)||80;
const sub=(txt,hold)=>({txt,hold});
// 每个事件：k=数值名；base=相对谁（'click' 点信封 / 'peel' 撕贴纸 / 没有 = 这段开始）；sub=字幕
const SC={
 1:{title:'① 信封和车票',ev:[
  {k:'s1_postmark',lab:'邮戳亮一下'},
  {k:'s1_line1',lab:"A letter for me? There's no address…",sub:sub("A letter for me? There's no address…",3000)},
  {k:'s1_click',lab:'【玩家点信封】试播时自动点',test:1},
  {k:'s1_ticketOut',base:'s1_click',lab:'车票往上抽出'},
  {k:'s1_ticketFront',base:'s1_click',lab:'车票放大到前面'},
  {k:'s1_line3',base:'s1_click',lab:'A child ticket… from 2009?',sub:sub('A child ticket… from 2009?','s1_hold4')},
  {k:'s1_continue',base:'s1_click',lab:'可以点下一步了'}],
  extra:[['s1_hold4','A child ticket… from 2009? 停留多久',500,8000]]},
 2:{title:'② 火车站',ev:[
  {k:'s2_left',lab:'左图（关着的门）'},
  {k:'s2_bar',lab:'中间横条'},
  {k:'s2_right',lab:'右图（开着的门）+ 叮咚'},
  {k:'s2_announce',lab:'广播 This is Berrylands'},
  {k:'s2_line1',lab:'Next stop: Berrylands.',sub:sub('Next stop: Berrylands.')},
  {k:'s2_steps',lab:'第一个脚印'},
  {k:'@lastStep',lab:'最后一个脚印（拖它 = 改脚印快慢）',get:()=>OT.s2_steps+7*OT.s2_stepMs,set:v=>OT.s2_stepMs=Math.max(150,Math.round((v-OT.s2_steps)/7/10)*10)},
  {k:'@exit',lab:'出口大图',get:()=>OT.s2_steps+8*OT.s2_stepMs+OT.s2_exit,set:v=>OT.s2_exit=Math.max(0,v-OT.s2_steps-8*OT.s2_stepMs)}],
  extra:[]},
 3:{title:'③ 桥洞选动物',ev:[
  {k:'s3_hello',lab:'Hello?（后面接回声）',sub:sub('Hello?',0)},
  {k:'s3_tease1',lab:'贴纸第一次翘角'},
  {k:'s3_peel',lab:'【玩家撕下贴纸】试播时自动撕',test:1},
  {k:'s3_handDown',base:'s3_peel',lab:'手放下去'},
  {k:'s3_paws',base:'s3_peel',lab:'动物爪子出现'},
  {k:'s3_banner',base:'s3_peel',lab:'大字 The underpass turns you into…'},
  {k:'s3_btns',base:'s3_peel',lab:'两个按钮出现'}],
  extra:[['s3_echoGap','每遍回声之间',0,3000],['s3_echoEnd','最后一遍回声后多久消失',0,6000],['s3_teaseEvery','贴纸每隔多久翘一次',1000,10000],['s3_bubbleAfterClip','关掉剪报后：气泡冒出来',0,5000]]},
 4:{title:'💭 气泡',ev:[],extra:[['b_width','气泡最大宽度（像素）',150,600],['b_vw','气泡最大宽度（占屏幕 %）',10,50],['b_right','离右边（屏幕 %）',0,60],['b_bottom','离下边（屏幕 %）',0,60],['b_font','字大小（像素）',10,40]]}
};
const abs=e=>e.get?e.get():OT[e.k]+(e.base?OT[e.base]:0);
const setAbs=(e,v)=>{v=Math.max(e.base?OT[e.base]:0,Math.round(v/50)*50);if(e.set)e.set(v);else OT[e.k]=v-(e.base?OT[e.base]:0);};
const subLen=e=>e.sub?[e.sub.txt.length*SPEED(),typeof e.sub.hold==='string'?OT[e.sub.hold]:(e.sub.hold!=null?e.sub.hold:2200)]:null;
function save(){const d={};for(const k in OT_DEFAULT)if(OT[k]!==OT_DEFAULT[k])d[k]=OT[k];try{localStorage.setItem(KEY,JSON.stringify(d))}catch(e){}}
function applyBubble(){const t=document.getElementById('think');if(!t)return;const on=document.body.classList.contains('otp-on');
  const x=t.querySelector('.txt');if(x)x.style.fontSize=OT.b_font+'px';
  if(!on){t.style.width=`min(${OT.b_width}px,${OT.b_vw}vw)`;t.style.right=OT.b_right+'vw';t.style.bottom=OT.b_bottom+'vh';t.style.transform='';t.style.transformOrigin='';return;}
  // 面板开着：游戏缩在上半屏，气泡按同样比例缩小、放在缩小后画面的同一个位置（看起来跟全屏时一样）
  const W=innerWidth,H=innerHeight,sf=Math.min(W/1920,H/1080),ss=Math.min(W/1920,H*.52/1080);
  const wFull=Math.min(OT.b_width,OT.b_vw*W/100);
  const rStage=(OT.b_right*W/100-(W-1920*sf)/2)/sf, bStage=(OT.b_bottom*H/100-(H-1080*sf)/2)/sf;
  const oy=(H*.52-1080*ss)/2;
  t.style.width=wFull+'px';t.style.transformOrigin='100% 100%';t.style.transform=`scale(${ss/sf})`;
  t.style.right=((W-1920*ss)/2+rStage*ss)+'px';t.style.bottom=(H-(oy+1080*ss)+bStage*ss)+'px';}
applyBubble();addEventListener('resize',applyBubble);

const css=document.createElement('style');css.textContent=`
#otp{position:fixed;left:0;right:0;bottom:0;height:48vh;z-index:9999;background:rgba(18,16,24,.95);color:#eee;
 font:13px/1.35 -apple-system,'PingFang SC',sans-serif;display:none;flex-direction:column;box-shadow:0 -6px 30px rgba(0,0,0,.6)}
#otp.on{display:flex}
body.otp-on #sub{bottom:calc(48vh + 4.7vh)!important}body.otp-on #sub2{bottom:calc(48vh + 3vh)!important}
#otp .hd{padding:8px 12px;border-bottom:1px solid #444;display:flex;gap:6px;flex-wrap:wrap;align-items:center}
#otp .tab{background:#2a2638}#otp .tab.cur{background:#7a6cc0;border-color:#b3a8f0}
#otp .sp{flex:1}
#otp .tip{color:#aaa;font-size:12px;padding:4px 12px 0}
#otp .bd{overflow:auto;flex:1;padding:4px 12px 12px;position:relative}
#otp .tl{position:relative}
#otp .rw{display:flex;align-items:center;height:26px;border-bottom:1px solid rgba(255,255,255,.05)}
#otp .lb{width:300px;flex:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-right:8px}
#otp .lb .t{color:#ffd98a;display:inline-block;width:52px}
#otp .lb .g{color:#8fd0ff;display:inline-block;width:62px;font-size:12px}
#otp .rw.test .lb{color:#ff9a9a}
#otp .tr{position:relative;flex:1;height:100%}
#otp .dot{position:absolute;top:50%;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:#ffd98a;cursor:ew-resize;z-index:3;box-shadow:0 0 0 2px #000}
#otp .rw.test .dot{background:#ff6a6a;border-radius:3px}
#otp .rw.chg .dot{background:#9fe0a0}
#otp .bar{position:absolute;top:50%;height:8px;margin-top:-4px;border-radius:4px;pointer-events:none}
#otp .bar.ty{background:#c9b56a}#otp .bar.ho{background:rgba(201,181,106,.35)}
#otp .ruler{display:flex;height:20px;position:sticky;top:0;background:rgba(18,16,24,.98);z-index:4}
#otp .ruler .tr span{position:absolute;top:2px;font-size:11px;color:#999;transform:translateX(-50%)}
#otp .ruler .tr i{position:absolute;bottom:0;width:1px;height:6px;background:#666}
#otp .grid{position:absolute;top:0;bottom:0;width:1px;background:rgba(255,255,255,.06);pointer-events:none}
#otp .ph{position:absolute;top:0;bottom:0;width:2px;background:#ff3b3b;z-index:5;pointer-events:none;display:none}
#otp .ex{margin-top:10px;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:4px 18px}
#otp .ex label{display:flex;justify-content:space-between}#otp .ex label i{font-style:normal;color:#ffd98a}
#otp .ex input{width:100%}
#otp button{font:inherit;background:#3a3550;color:#fff;border:1px solid #6a6390;border-radius:6px;padding:4px 10px;cursor:pointer}
#otp button:hover{background:#544c78}
#otp textarea{width:100%;height:60px;font:11px monospace;background:#111;color:#cfc;border:1px solid #444;display:none}`;
document.head.appendChild(css);
const P=document.createElement('div');P.id='otp';
P.innerHTML=`<div class="hd">${[1,2,3,4].map(n=>`<button class="tab" data-tab="${n}">${SC[n].title}</button>`).join('')}
<span class="sp"></span><button id="otPlay">▶ 播放整段</button><button id="otCopy">📋 复制数值</button><button id="otReset">全部恢复原样</button><button id="otClose">关闭 (P)</button></div>
<div class="tip">拖圆点 = 改什么时候出现；按住 <b>Shift</b> 拖 = 它后面的一起移，间隔不变。黄字 = 第几秒，蓝字 = 离上一个隔多久。横条：深 = 打字，浅 = 停留。红色方块 = 玩家的动作（试播时自动做）。绿点 = 改过的。</div>
<div class="bd"><textarea id="otTxt" readonly></textarea><div id="otBody"></div></div>`;
document.body.appendChild(P);
['click','pointerdown','mousedown','touchstart','keydown'].forEach(ev=>P.addEventListener(ev,e=>{if(ev!=='keydown'||e.key!=='p'&&e.key!=='P')e.stopPropagation();}));
let cur=1,RANGE=15000,playT0=0,playScene=0;
const fmt=v=>(v/1000).toFixed(2)+'s';
function render(){
  P.querySelectorAll('.tab').forEach(b=>b.classList.toggle('cur',+b.dataset.tab===cur));
  P.querySelector('#otPlay').style.visibility=cur===4?'hidden':'visible';
  const S=SC[cur],B=P.querySelector('#otBody');let h='';
  if(S.ev.length){
    let mx=0;S.ev.forEach(e=>{const l=subLen(e);mx=Math.max(mx,abs(e)+(l?l[0]+l[1]:0));});
    RANGE=Math.max(10000,Math.ceil((mx+2500)/1000)*1000);
    let ticks='';for(let s=0;s<=RANGE/1000;s++){const x=s*1000/RANGE*100;ticks+=`<i style="left:${x}%"></i><span style="left:${x}%">${s}</span>`;}
    h+=`<div class="tl"><div class="ruler"><div class="lb">时间（秒）</div><div class="tr">${ticks}</div></div>`;
    const order=S.ev.map((e,i)=>[abs(e),i]).sort((a,b)=>a[0]-b[0]),prev={};
    order.forEach(([t,i],j)=>prev[i]=j?t-order[j-1][0]:null);
    S.ev.forEach((e,i)=>{const t=abs(e),l=subLen(e),chg=e.get?false:OT[e.k]!==OT_DEFAULT[e.k];
      let bars='';if(l){const a=t/RANGE*100,w1=l[0]/RANGE*100,w2=l[1]/RANGE*100;bars=`<div class="bar ty" style="left:${a}%;width:${w1}%"></div><div class="bar ho" style="left:${a+w1}%;width:${w2}%"></div>`;}
      h+=`<div class="rw${e.test?' test':''}${chg?' chg':''}" data-i="${i}"><div class="lb"><span class="t">${fmt(t)}</span><span class="g">${prev[i]==null?'':'+'+fmt(prev[i])}</span>${e.lab}</div><div class="tr">${bars}<div class="dot" style="left:${t/RANGE*100}%"></div></div></div>`;});
    h+=`<div class="ph"></div></div>`;
  }
  if(S.extra.length){h+=`<div class="ex">`+S.extra.map(([k,lab,mn,mx])=>{const st=k.startsWith('b_')?1:50,u=k.startsWith('b_')?(k==='b_width'||k==='b_font'?' px':' %'):'';
    return `<div data-k="${k}"><label><span>${lab}</span><i>${u?OT[k]+u:fmt(OT[k])}</i></label><input type="range" min="${mn}" max="${mx}" step="${st}" value="${OT[k]}"></div>`;}).join('')+`</div>`;
    if(cur===4)h+=`<p style="color:#aaa">在这个标签里气泡会一直显示在桥洞画面上。面板开着时游戏缩在上半屏；按 P 关掉面板能看真实大小（关掉后气泡还会留着，方便对比），再按 P 回来接着调。</p>`;}
  B.innerHTML=h;
  const bub=B.querySelector('#otBub');if(bub)bub.onclick=()=>{const t=document.getElementById('think');if(!t)return;if(!document.getElementById('s3').classList.contains('on')){__go(3);setTimeout(()=>t.classList.add('on'),400);}else t.classList.toggle('on');};
}
// 拖圆点
let drag=null;
P.addEventListener('pointerdown',e=>{const d=e.target.closest('.dot');if(!d)return;const rw=d.closest('.rw'),S=SC[cur],i=+rw.dataset.i,tr=d.parentNode.getBoundingClientRect();
  const snap=S.ev.map(x=>abs(x));drag={i,tr,snap,shift:e.shiftKey,x0:e.clientX};d.setPointerCapture(e.pointerId);e.preventDefault();});
P.addEventListener('pointermove',e=>{if(!drag)return;const S=SC[cur],dt=(e.clientX-drag.x0)/drag.tr.width*RANGE,me=S.ev[drag.i];
  if(drag.shift||e.shiftKey){const t0=drag.snap[drag.i];
    S.ev.map((x,j)=>[drag.snap[j],j]).filter(([t,j])=>j===drag.i||t>t0||(t===t0&&j>drag.i)).sort((a,b)=>a[0]-b[0]).forEach(([t,j])=>setAbs(S.ev[j],t+dt));}
  else setAbs(me,drag.snap[drag.i]+dt);
  render();});
P.addEventListener('pointerup',()=>{if(drag){drag=null;save();render();}});
P.addEventListener('input',e=>{const r=e.target.closest('[data-k]');if(!r)return;const k=r.dataset.k;OT[k]=+e.target.value;save();if(k.startsWith('b_'))applyBubble();
  const u=k.startsWith('b_')?(k==='b_width'||k==='b_font'?' px':' %'):'';r.querySelector('i').textContent=u?OT[k]+u:fmt(OT[k]);});
P.addEventListener('change',e=>{if(e.target.closest('[data-k]'))render();});
function bubPreview(on){window.__bubPreview=on;const t=document.getElementById('think');if(!t)return;
  if(on){if(!document.getElementById('s3').classList.contains('on')&&window.__go)__go(3);t.classList.add('on');}else t.classList.remove('on');}
P.querySelectorAll('.tab').forEach(b=>b.onclick=()=>{cur=+b.dataset.tab;bubPreview(cur===4);render();});   // 12/9：点「气泡」标签就跳到桥洞、气泡一直显示
// 播放整段：从头播，玩家动作自动做，红线跟着走
const fakeTimers=[];
P.querySelector('#otPlay').onclick=()=>{if(!window.__go||cur===4)return;fakeTimers.forEach(clearTimeout);fakeTimers.length=0;
  __go(cur);playScene=cur;playT0=performance.now();
  if(cur===1)fakeTimers.push(setTimeout(()=>{const s=document.getElementById('s1');if(s)s.dispatchEvent(new MouseEvent('click',{bubbles:true}));},OT.s1_click));
  if(cur===3)fakeTimers.push(setTimeout(()=>window.__peel&&__peel('koala'),OT.s3_peel));};
(function tick(){const ph=P.querySelector('.ph');if(ph){const t=performance.now()-playT0;
  if(playScene===cur&&playT0&&t<RANGE){const tr=P.querySelector('.ruler .tr');ph.style.display='block';ph.style.left=(tr.offsetLeft+t/RANGE*tr.offsetWidth)+'px';}else ph.style.display='none';}
  requestAnimationFrame(tick);})();
// 切到别的场景（比如点了游戏）就停掉自动动作
const og=window.__go;if(og)window.__go=n=>{fakeTimers.forEach(clearTimeout);fakeTimers.length=0;playT0=0;og(n);};
P.querySelector('#otClose').onclick=()=>show(false);
let armed=0;P.querySelector('#otReset').onclick=e=>{const b=e.target;if(Date.now()-armed>3000){armed=Date.now();b.textContent='再点一次确认';setTimeout(()=>b.textContent='全部恢复原样',3000);return;}
  b.textContent='全部恢复原样';Object.assign(OT,OT_DEFAULT);save();applyBubble();render();};
P.querySelector('#otCopy').onclick=()=>{const d={};for(const k in OT_DEFAULT)if(OT[k]!==OT_DEFAULT[k])d[k]=OT[k];
  const txt='开场调节：'+JSON.stringify(d);const ta=P.querySelector('#otTxt');ta.value=txt;ta.style.display='block';ta.select();
  const ok=()=>{const b=P.querySelector('#otCopy');b.textContent='✅ 已复制，粘贴给 Claude';setTimeout(()=>b.textContent='📋 复制数值',2500);};
  (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(ok).catch(()=>{try{document.execCommand('copy');ok();}catch(e){}});};
function show(on){if(on&&cur===4)bubPreview(true);P.classList.toggle('on',on);document.body.classList.toggle('otp-on',on);dispatchEvent(new Event('resize'));applyBubble();if(on)render();}
addEventListener('keydown',e=>{if((e.key==='p'||e.key==='P')&&!e.metaKey&&!e.ctrlKey)show(!P.classList.contains('on'));});
})();
