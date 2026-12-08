/* 3D bench + troll, fixed on the ground. Drawn into <canvas id="b3d"> which sits in the world layer,
   so walking moves it together with the collage. Sitting down moves the 3D camera round to his right side;
   ← / → turn your head while seated. His look: back drawing from behind, Eunice's side drawing from his right. */
import * as THREE from './three.module.min.js';
const cv=document.getElementById('b3d');
const R=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true,preserveDrawingBuffer:true});
R.setPixelRatio(1);R.setSize(1920,1080,false);R.outputColorSpace=THREE.SRGBColorSpace;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(40,1920/1080,.05,100);
scene.add(new THREE.AmbientLight(0xffe2c4,1.55));
const sun=new THREE.DirectionalLight(0xffd9a8,1.4);sun.position.set(.5,6,-4);scene.add(sun);
/* --- bench (sizes in metres), wood posterised like the collage --- */
const woodTex=(()=>{const c=document.createElement('canvas');c.width=256;c.height=32;const x=c.getContext('2d');
  x.fillStyle='#a8744c';x.fillRect(0,0,256,32);
  for(let i=0;i<14;i++){x.fillStyle=['#b98557','#96643f','#a06c45'][i%3];x.fillRect(0,Math.random()*32,256,1+Math.random()*3)}
  x.fillStyle='rgba(255,226,170,.35)';x.fillRect(0,0,256,4);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})();
const wood=new THREE.MeshLambertMaterial({map:woodTex});
const iron=new THREE.MeshLambertMaterial({color:0x4a3122});
const bench=new THREE.Group();scene.add(bench);
const box=(w,h,d,m,x,y,z,rx=0)=>{const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);b.position.set(x,y,z);b.rotation.x=rx;bench.add(b);return b};
for(let i=0;i<4;i++)box(1.8,.035,.095,wood,0,.45,-.17+i*.115);                 /* seat slats */
for(let i=0;i<3;i++)box(1.8,.09,.03,wood,0,.58+i*.12,.25+i*.03,-.22);          /* backrest slats (back is towards where you start) */
for(const sx of [-.86,.86]){
  box(.05,.45,.05,iron,sx,.225,-.18);box(.05,.9,.05,iron,sx,.45,.24,-.22);      /* legs */
  box(.06,.04,.5,iron,sx,.66,-.02);box(.05,.2,.04,iron,sx,.56,-.24)}            /* armrests */
box(1.72,.04,.04,iron,0,.42,-.2);box(1.72,.04,.04,iron,0,.42,.2);
/* --- troll: billboards on the left half of the seat --- */
const TX=-.55,TZ=.0,SEAT=.45;
const loader=new THREE.TextureLoader();
const planeMat=()=>new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,alphaTest:.02,side:THREE.DoubleSide});
const mk=(w,h,ox=0)=>{const g=new THREE.PlaneGeometry(w,h);g.translate(ox,h/2,0);const m=new THREE.Mesh(g,planeMat());return m};
const troll=new THREE.Group();troll.position.set(TX,SEAT-.06,TZ);scene.add(troll);
const back=mk(1.1,1.1*696/852);back.material.map=loader.load('troll-back.webp',t=>t.colorSpace=THREE.SRGBColorSpace);troll.add(back);
const sideH=.85;let side=mk(sideH*1.295,sideH),sideStone=mk(sideH*1.295,sideH);troll.add(side);troll.add(sideStone);
let arm=mk(.26,.325),armStone=mk(.26,.325);arm.visible=armStone.visible=false;   /* her side drawing already has his hand */
side.renderOrder=2;sideStone.renderOrder=3;arm.renderOrder=4;armStone.renderOrder=5;back.renderOrder=1;
/* his hand on his body: the arm drawing hangs from inside his fur down to where the little hand is in the side drawing */
const HAND=[.58,.73];       /* little hand in the side drawing (0–1 across, 0–1 down) */
const texFrom=(img)=>{   /* copy into its own canvas so a later change to the <img> can't corrupt the GPU copy */
  let src=img;if(img.tagName==='IMG'){src=document.createElement('canvas');src.width=img.naturalWidth;src.height=img.naturalHeight;src.getContext('2d').drawImage(img,0,0)}
  const t=new THREE.CanvasTexture(src);t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t};
const keep={};
function syncTex(mesh,el,key,aspectFix){   /* follow the <img>/<canvas> the page prepared (Eunice's drawings, stone) */
  if(!el)return;const src=el.tagName==='IMG'?el.currentSrc||el.src:el.width+'x'+el.height;
  if(el.tagName==='IMG'&&!(el.complete&&el.naturalWidth))return;
  if(keep[key]!==src||(el.tagName==='CANVAS'&&el.width>1)){
    if(keep[key]!==src){if(mesh.material.map)mesh.material.map.dispose();mesh.material.map=el.tagName==='CANVAS'?new THREE.CanvasTexture(el):texFrom(el);mesh.material.map.colorSpace=THREE.SRGBColorSpace;keep[key]=src;
      if(aspectFix){const a=(el.naturalWidth||el.width)/(el.naturalHeight||el.height);aspectFix(a)}}
    else mesh.material.map.needsUpdate=true;mesh.material.needsUpdate=true}}
const sideImg=document.getElementById('sideImg'),armImg=document.getElementById('armImg');
const sideStoneEl=document.getElementById('sideStone'),armStoneEl=document.getElementById('armStone');
function placeArm(){   /* paw end of the arm sits on the little hand */
  const sw=side.geometry.parameters.width,sh=sideH;
  const hx=-sw/2+HAND[0]*sw,hy=(1-HAND[1])*sh;
  for(const m of [arm,armStone]){m.position.set(hx,hy,.02);m.rotation.z=-.55}   /* rotated: base up-left inside the fur, paw down-right */
}
const resizeSide=a=>{for(const m of [side,sideStone]){m.geometry.dispose();const g=new THREE.PlaneGeometry(sideH*a,sideH);g.translate(0,sideH/2,0);m.geometry=g}placeArm()};
const resizeArm=a=>{const h=.34;for(const m of [arm,armStone]){m.geometry.dispose();const g=new THREE.PlaneGeometry(h*a,h);g.translate(-(.306-.5)*h*a,-(1-.137)*h+h/2,0);  /* origin at the paw */
  g.translate(0,0,0);m.geometry=g}placeArm()};
placeArm();
/* --- camera path --- */
const STAND={p:new THREE.Vector3(0,1.6,11.1),t:new THREE.Vector3(0,3.0,0),fov:40};
const SEATP=new THREE.Vector3(.8,1.0,.02);
const v=new THREE.Vector3(),tg=new THREE.Vector3(),tmp=new THREE.Vector3();
const ease=x=>x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2;
let t0=performance.now();
function frame(now){
  const S=window.SIT||{e:0,turnS:0,s:1,tx:0,ty:0,ox:960},e=S.e,turn=S.turnS;
  /* walking: the canvas moves with the collage. Seated: it is pinned to the screen (the 3D camera does the moving) */
  const a=1+(1/S.s-1)*e;
  cv.style.transformOrigin=`${S.ox.toFixed(1)}px 600px`;
  cv.style.transform=`scale(${a.toFixed(4)}) translate(${(-S.tx*e).toFixed(1)}px,${(-S.ty*e).toFixed(1)}px)`;
  /* position: from where you stand, forward, round the right end of the bench, down onto the seat */
  const q=ease(e);
  v.lerpVectors(STAND.p,SEATP,q);v.x+=Math.sin(Math.PI*q)*1.1;v.y+=Math.sin(Math.PI*q)*.15;
  cam.position.copy(v);
  /* where you look: at the bench → straight ahead (the bridge) when seated; turning swings your head left to him */
  const yaw=turn*1.45,pitch=-.1-turn*.14;
  tg.set(SEATP.x-Math.sin(yaw)*3,SEATP.y+Math.tan(pitch)*3,SEATP.z-Math.cos(yaw)*3);
  tmp.lerpVectors(STAND.t,tg,q);cam.lookAt(tmp);
  cam.fov=STAND.fov+(60-STAND.fov)*q;cam.updateProjectionMatrix();
  /* the troll faces the camera (yaw only); back drawing from behind, side drawing from his right */
  const ang=Math.atan2(cam.position.x-TX,cam.position.z-TZ);   /* 0 = behind him, π/2 = his right */
  troll.rotation.y=ang;
  const w=Math.min(1,Math.max(0,(ang-.35)/.7));
  back.material.opacity=1-w;
  for(const m of [side,arm])m.material.opacity=w;
  sideStone.material.opacity=w;armStone.material.opacity=w;
  const onTop=w>.5;for(const m of [back,side,sideStone]){if(m.material.depthTest===onTop){m.material.depthTest=!onTop;m.material.needsUpdate=true}m.renderOrder=onTop?10+m.renderOrder%10:m.renderOrder%10}
  /* breathing (the BE takes over this value) */
  const b=window.trollBreath??(1+Math.sin((now-t0)/1000*2*Math.PI/6.5)*.018);
  troll.scale.set(1,b,1);
  /* glow / squeeze from the page */
  const th=document.getElementById('thand');
  const near=th&&th.classList.contains('near'),sq=th&&th.classList.contains('squeeze');
  side.material.color.setScalar(near?1.08:.92);back.material.color.setScalar(.95);
  if(sq){if(!frame.sq)frame.sq=now;const k=(now-frame.sq)/900;troll.scale.x=k<1?1-Math.sin(Math.PI*k)*.025:1}
  syncTex(side,sideImg,'side',resizeSide);
  syncTex(sideStone,sideStoneEl,'sideS');
  R.render(scene,cam);
  /* tell the page where his hand (the paw) is on screen */
  side.updateWorldMatrix(true,false);{const sw=side.geometry.parameters.width;tmp.set(-sw/2+HAND[0]*sw,(1-HAND[1])*sideH,0).applyMatrix4(side.matrixWorld).project(cam)}
  const cr=cv.getBoundingClientRect(),sr=document.getElementById('stage').getBoundingClientRect(),k=sr.width/1920;
  const px=(cr.left-sr.left+(tmp.x+1)/2*cr.width)/k,py=(cr.top-sr.top+(1-tmp.y)/2*cr.height)/k;
  window.gripScreen=(w>.6&&tmp.z<1)?[px,py]:null;
  requestAnimationFrame(frame)}
requestAnimationFrame(frame);
