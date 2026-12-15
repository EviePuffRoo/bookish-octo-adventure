'use strict';
// ---- palette & fonts ----
const PAPER='#EFE8D6', SAGE='#A9C3B6', BLUE='#23408E', GREEN='#3D6B35', MADDER='#A8432A';
const F_HEAD='"IM Fell English", serif', F_HAND='"Reenie Beanie", cursive', F_MONO='"Cutive Mono", monospace';
const DIP_DEPTH=0.07;
const W=1280, H=800, CELL=12;
const cv=document.getElementById('c'), ctx=cv.getContext('2d');

// ---- helpers ----
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const easeOutBack=(t,s=1.70158)=>{const c=s+1;return 1+c*Math.pow(t-1,3)+s*Math.pow(t-1,2)};
const easeInQuad=t=>t*t, easeOut=t=>1-(1-t)*(1-t);
function hash(n){n=Math.sin(n*127.1+311.7)*43758.5453;return n-Math.floor(n)}
function noise(x){const i=Math.floor(x),f=x-i,u=f*f*(3-2*f);return hash(i)*(1-u)+hash(i+1)*u}
let rs=1;function rnd(){rs=(rs*16807)%2147483647;return rs/2147483647}

// ---- paper (cached) ----
const paper=document.createElement('canvas');paper.width=W;paper.height=H;
(function(){const p=paper.getContext('2d');p.fillStyle=PAPER;p.fillRect(0,0,W,H);
 for(let x=0,i=0;x<=W;x+=CELL,i++){p.strokeStyle=SAGE;p.globalAlpha=i%5?0.45:0.9;p.beginPath();p.moveTo(x+.5,0);p.lineTo(x+.5,H);p.stroke()}
 for(let y=0,i=0;y<=H;y+=CELL,i++){p.strokeStyle=SAGE;p.globalAlpha=i%5?0.45:0.9;p.beginPath();p.moveTo(0,y+.5);p.lineTo(W,y+.5);p.stroke()}
 p.globalAlpha=.08;p.fillStyle=SAGE;let s=7;for(let i=0;i<400;i++){s=(s*16807)%2147483647;const x=s/2147483647*W;s=(s*16807)%2147483647;const y=s/2147483647*H;s=(s*16807)%2147483647;const z=1+Math.floor(s/2147483647*3);p.fillRect(x,y,z,z)}
})();

// ---- ballpoint ink ----
// pts: [[x,y],...]; draws first `reveal` fraction by arc length. seed keeps jitter stable.
function ink(pts,color,seed,reveal=1,wBase=1.4,jit=0.6){
  if(pts.length<2)return;
  let len=0;const seg=[];for(let i=1;i<pts.length;i++){const d=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(d);len+=d}
  const target=len*clamp(reveal,0,1);let acc=0;
  ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineCap='round';
  let last=null;
  for(let i=1;i<pts.length;i++){
    let [x0,y0]=pts[i-1],[x1,y1]=pts[i];let d=seg[i-1];if(d===0)continue;
    let f=1;if(acc+d>target){f=(target-acc)/d;if(f<=0)break}
    x1=x0+(x1-x0)*f;y1=y0+(y1-y0)*f;
    const nx=-(y1-y0)/d,ny=(x1-x0)/d,j=(hash(seed*13+i)-.5)*2*jit;
    if(hash(seed*31+i*7)<1/40){acc+=d;last=null;continue} // skip gap
    ctx.lineWidth=wBase*(0.8+0.4*noise(seed+acc*0.02));
    ctx.beginPath();ctx.moveTo(x0+nx*(last??0),y0+ny*(last??0));ctx.lineTo(x1+nx*j,y1+ny*j);ctx.stroke();
    last=j;acc+=d;
    if(i===1){ctx.beginPath();ctx.arc(pts[0][0],pts[0][1],1.25,0,7);ctx.fill()}
    if(f<1)break;
  }
  if(reveal>=1){const e=pts[pts.length-1];ctx.beginPath();ctx.arc(e[0],e[1],1.25,0,7);ctx.fill()}
}
function seg2(a,b,n=0){const L=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(2,Math.ceil(L/10)),o=[];for(let i=0;i<=k;i++)o.push([a[0]+(b[0]-a[0])*i/k,a[1]+(b[1]-a[1])*i/k]);return o}
function poly(pts,close){const o=[];for(let i=0;i<pts.length-(close?0:1);i++)o.push(...seg2(pts[i],pts[(i+1)%pts.length]).slice(i?1:0));return o}
function hatch(path,color,spacing,reveal=1,seed=1){ // 45deg hatching clipped to path (path: closed point list)
  ctx.save();ctx.beginPath();path.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.clip();
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;path.forEach(p=>{x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])});
  const h=y1-y0,n=Math.ceil((x1-x0+h)/spacing)*reveal;
  for(let i=0;i<n;i++){const sx=x0-h+i*spacing;ink([[sx,y1],[sx+h,y0]],color,seed+i,1,.8,.4)}
  ctx.restore();
}
function text(s,x,y,font,size,color,align='left',alpha=1){ctx.save();ctx.font=size+'px '+font;ctx.fillStyle=color;ctx.globalAlpha=alpha;ctx.textAlign=align;ctx.fillText(s,x,y);ctx.restore()}

// ---- game data ----
const VARIETIES=['Scarlet Runner','Sweet Pea','Early Nantes','Marrowfat','Cos Lettuce','Nasturtium','Painted Lady','Black Beauty','Hollyhock','Giant Sunflower','Savoy Cabbage','Moon Carrot'];
const HZ_MIN=100,HZ_MAX=900, PLOTS=12;
const DIAL={cx:640,cy:775,r:165,a0:Math.PI+0.18,a1:2*Math.PI-0.18};
const PLOT={x:540,y:150,w:96,h:120,gx:24,gy:14};
const SLOT={x:1000,w:272,y:716}; // receipt slot at the page's right edge
const easeIO=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
let G, pen={t:0,mode:'none'}, wipe=null, clock=0, paused=false;
const SEASON0=Math.max(1,Math.min(10,parseInt(new URLSearchParams(location.search).get('season'))||1));
function newRun(){
  G={season:SEASON0,tol:Math.max(70,140*Math.pow(0.88,SEASON0-1)),state:'idle',pos:0,vel:0,holdT:0,lockPos:0,lockT:0,
     plots:[],weeds:0,order:[],idx:0,target:0,lines:[],vigour:0,over:null,time:0,note:1,sweepT:0,sT:0,frostT:0,frostDur:100,plateT:1,locked:null};
  newSeason(true);
}
function newSeason(first){
  G.plots=[];G.idx=0;G.order=[];noteList=[];
  const v=VARIETIES.slice().sort(()=>Math.random()-.5);
  for(let i=0;i<PLOTS;i++)G.order.push(v[i]);
  if(!first){G.tol=Math.max(70,G.tol*0.88);G.season++}
  G.kinds=kindsFor(G.season);
  G.sT=0;G.frostT=0;G.frostDur=Math.max(55,100-8*(G.season-1));G.weeds=0;
  nextSeed();
  openingNotes();
}
// seed kinds: plain, drift (note slides), swift (slides fast), heirloom (two locks: note, then its octave), twin (heirloom whose octave also slides)
const KIND_NEW={1:null,2:'drift',3:'heirloom',4:'swift',5:'twin'};
const KIND_NOTE={drift:'new this season: drifting seeds, the note slides',heirloom:'new this season: heirlooms, lock the note, then its octave',swift:'new this season: swift drifters, the note runs',twin:'new this season: twin heirlooms, the octave slides'};
const KIND_TAG={drift:'drifting',swift:'swift drift',heirloom:'heirloom',twin:'twin heirloom'};
function kindsFor(season){
  const pool=['drift','heirloom','swift','twin'].slice(0,Math.min(4,season-1)),k=[];
  if(!pool.length)return Array(PLOTS).fill('plain');
  const nw=KIND_NEW[Math.min(season,5)],cnt=season<=5?4:3;
  if(season<=5)for(let i=0;i<cnt;i++)k.push(nw);
  while(k.length<PLOTS)k.push(Math.random()<0.4?'plain':pool[Math.floor(Math.random()*pool.length)]);
  if(season>5)for(let i=0;i<k.length;i++)if(Math.random()<0.15)k[i]='plain';
  return k.sort(()=>Math.random()-.5);
}
const isHeir=k=>k==='heirloom'||k==='twin';
function nextSeed(){G.plateT=0;G.kind=G.kinds[G.idx]||'plain';G.stage=0;G.pending=false;G.first=null;
  if(isHeir(G.kind)){G.t1=0.05+Math.random()*0.33;G.t2=(2*hzOf(G.t1)-HZ_MIN)/(HZ_MAX-HZ_MIN);G.base=G.t1}
  else G.base=0.08+Math.random()*0.84;
  startStage()}
function startStage(){G.target=G.base;G.drv=0;
  const k=G.kind;if(k==='drift'||k==='swift'||(k==='twin'&&G.stage===1)){const sp=k==='swift'?0.075:k==='twin'?0.05:0.04;
    G.drv=(G.base>0.55?-1:G.base<0.3?1:(Math.random()<.5?-1:1))*sp}
  G.state='idle';G.pos=0}
const hzOf=p=>Math.round(HZ_MIN+p*(HZ_MAX-HZ_MIN));
const tolFrac=()=>G.tol/(HZ_MAX-HZ_MIN);

// ---- sound (WebAudio, synthesised) ----
let AC=null,humA,humB,humG;
function audio(){if(AC)return AC;try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return null}
  humG=AC.createGain();humG.gain.value=0;humG.connect(AC.destination);
  humA=AC.createOscillator();humB=AC.createOscillator();humA.type='sine';humB.type='triangle';
  const gb=AC.createGain();gb.gain.value=.5;humA.connect(humG);humB.connect(gb);gb.connect(humG);humA.start();humB.start();return AC}
function tone(f,t0,dur,type='sine',vol=.12,f2){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain(),t=AC.currentTime+t0;
  o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g);g.connect(AC.destination);o.start(t);o.stop(t+dur+.05)}
// lock tones: weeds = low falling buzz (saw+square); plain sprout = rising sine chord (3 notes vigorous, 2 middling);
// drifting = the same chord bent by a wobbling glide (wavering triangle pair); heirloom = bell (triangle fundamental + octave + twelfth, long ring), stage 1 a lower bell
function sfxLock(grade,quiet,kind,stage){if(!AC)return;
  if(grade==='weeds'){tone(110,0,.45,'sawtooth',.08,70);tone(117,0,.45,'square',.04,66)}
  else if(isHeir(kind)){const f=stage===0?392:523.25;tone(f,0,1.6,'triangle',.14);tone(f*2,.0,1.3,'sine',.09);tone(f*3,.0,.9,'sine',.05);
    if(grade==='vigorous')tone(f*1.5,.12,1.2,'triangle',.08);if(stage===1)tone(f*4,.25,1,'sine',.05)}
  else if(kind==='drift'||kind==='swift'){const b=grade==='vigorous'?[440,554.37,659.25]:[440,554.37],sw=kind==='swift'?1.35:1.15;
    b.forEach((f,i)=>{tone(f,.05+i*.09,.9,'triangle',.1,f*sw);tone(f*sw,.5+i*.09,.6,'triangle',.06,f)})}
  else{const b=grade==='vigorous'?[523.25,659.25,783.99]:[440,523.25];b.forEach((f,i)=>tone(f,.05+i*.09,.9,'sine',.12));}
  if(!quiet)for(let i=0;i<6;i++)tone(1800+hash(i)*600,.08+i*.075,.03,'square',.025)} // receipt chatter
function sfxStamp(){tone(90,0,.35,'sine',.3,40);tone(300,0,.08,'square',.05,100)}
function sfxFrost(){tone(70,0,.7,'triangle',.1,45)}
function updateHum(){if(!AC||!humG)return;const t=AC.currentTime,sw=G.state==='sweep'&&!paused&&!G.over;
  const f=220+G.pos*440,ft=220+G.target*440,prox=clamp(1-Math.abs(G.pos-G.target)/0.4,0,1);
  humB.frequency.setTargetAtTime(f,t,.03);humA.frequency.setTargetAtTime(ft,t,.03);
  humG.gain.setTargetAtTime(sw?0.012+prox*prox*prox*0.28:0,t,.04)}

// ---- input ----
let down=false;
function setPause(on){
  if(on===paused||G.over||wipe)return;paused=on;
  if(on){down=false;if(G.state==='dip'||G.state==='sweep'){G.state='idle';G.pos=0;G.target=G.base}pen={t:0,mode:'in'}}
  else pen={t:0,mode:'out'}}
function press(){audio();if(AC&&AC.state==='suspended')AC.resume();if(down)return;down=true;
  if(wipe)return;
  if(paused){setPause(false);return}
  if(G.over){if(G.over.t>1.2)wipe={t:0,done:false};return}
  if(G.state==='idle'){G.state='dip';G.holdT=0}}
function release(){if(!down)return;down=false;
  if(G.state==='dip'){G.state='idle';G.pos=0;return} // tapped before the sweep began: nothing heard yet, so no lock (it used to lock at the dial minimum, 100 Hz)
  if(G.state==='sweep')lock()}
addEventListener('blur',()=>setPause(true));
addEventListener('keydown',e=>{if(e.code==='Escape'){setPause(!paused);return}if(e.code==='Space'){e.preventDefault();if(!e.repeat)press()}});
addEventListener('keyup',e=>{if(e.code==='Space')release()});
cv.addEventListener('pointerdown',e=>{e.preventDefault();press()});
addEventListener('pointerup',release);addEventListener('pointercancel',release);

function lock(){
  G.lockPos=G.pos;G.state='locked';G.lockT=0;
  const d=Math.abs(G.pos-G.target),t=tolFrac();
  let grade=d<=t?'vigorous':d<=t*2?'middling':'weeds';
  if(isHeir(G.kind)&&G.stage===0){sfxLock(grade,true,G.kind,0);G.first={grade,pos:G.pos};G.pending=true;return}
  sfxLock(grade,false,G.kind,G.stage);
  const heir=isHeir(G.kind);
  if(heir){const rk={vigorous:0,middling:1,weeds:2},g0=G.first.grade;if(rk[g0]>rk[grade])grade=g0}
  const i=G.idx,col=i%4,row=Math.floor(i/4);
  const plot={tip:G.pos,col,row,grade,name:G.order[i],hz:hzOf(G.pos),heir,born:G.time,seed:Math.floor(Math.random()*1000)+1};
  plot.vine=makeVine(plot);
  G.plots.push(plot);addNote(plot);
  if(grade==='weeds')G.weeds++;else G.vigour+=(grade==='vigorous'?2:1)*(heir?2:1);
  G.lines.push(plot);if(G.lines.length>7)G.lines.shift();
  G.idx++;
}
function plotRect(c,r){return{x:PLOT.x+c*(PLOT.w+PLOT.gx),y:PLOT.y+r*(PLOT.h+PLOT.gy)}}
function makeVine(p){
  const o=plotRect(p.col,p.row);const cx=o.x+PLOT.w/2,by=o.y+PLOT.h-10;
  if(p.grade==='weeds'){ // tight scribbled loops
    const pts=[];let x=cx-30,y=by-30;for(let i=0;i<70;i++){const a=i*0.9;pts.push([cx+Math.cos(a)*(14+hash(i+p.seed)*18)+(i-35)*0.7,by-40+Math.sin(a)*(12+hash(i*3+p.seed)*16)-i*0.25])}
    return{kind:'weed',pts};
  }
  const h=p.grade==='vigorous'?PLOT.h-42:PLOT.h*0.45,pts=[];
  for(let i=0;i<=24;i++){const t=i/24;pts.push([cx+Math.sin(t*5+p.seed)*5*t,by-t*h])}
  const top=pts[pts.length-1];const sp=[];for(let i=0;i<=30;i++){const a=i*0.5,r=1+i*0.28;sp.push([top[0]+Math.cos(a)*r,top[1]-6+Math.sin(a)*r])}
  const vig=p.grade==='vigorous',sz=vig?1.3:0.75;
  const leaves=(vig?[[0.22,-1.0],[0.34,1.0],[0.5,-0.9],[0.62,0.9],[0.78,-0.7],[0.88,0.7]]:[[0.42,-0.95],[0.68,0.95]]).map(([t,d])=>{const b=pts[Math.round(t*24)];return{x:b[0],y:b[1],d,sz}});
  // sprout: leaves the needle tip on the dial rim, out past the tick numbers, round the outer arc to a lane left of the plot grid,
  // up that lane, then in along the clear gap under the plot's row (or the page edge below the last row) and up into the plot
  const ta=dialAngle(clamp(p.tip,0,1)),R0=DIAL.r+3,R1=DIAL.r+68,laneX=PLOT.x-40,pol=(an,R)=>[DIAL.cx+Math.cos(an)*R,DIAL.cy+Math.sin(an)*R],
    la=Math.PI+Math.acos(clamp((DIAL.cx-laneX)/R1,-1,1)),gy=p.row<2?o.y+PLOT.h+PLOT.gy/2:o.y+PLOT.h+8;
  // leave the ink knot on the rim, hug just outside the tick ends to the gap between two Hz numbers, then out past the numbers
  const step=(DIAL.a1-DIAL.a0)/8,te=DIAL.a0+(clamp(Math.round((ta-DIAL.a0)/step-.5),0,7)+.5)*step;
  const arcTo=(from,to,R)=>{const n=Math.max(1,Math.ceil(Math.abs(to-from)*R/CELL)),o=[];for(let i=1;i<=n;i++)o.push(pol(from+(to-from)*i/n,R));return o};
  const route=[pol(ta,DIAL.r),pol(ta,R0),...arcTo(ta,te,R0),pol(te,R1),...arcTo(te,la,R1)];
  route.push([laneX,gy],[pts[0][0],gy],pts[0]);
  const trav=[];for(let i=0;i<route.length-1;i++){const a=route[i],b=route[i+1],L=Math.hypot(b[0]-a[0],b[1]-a[1]),k=Math.max(1,Math.round(L/CELL));
    for(let j=(i?1:0);j<=k;j++){const w=(j===0||j===k&&i===route.length-2)?0:(hash(p.seed*7+i*50+j)-.5)*2.6;const dx=b[0]-a[0],dy=b[1]-a[1],n=L||1;
      trav.push([a[0]+dx*j/k-dy/n*w,a[1]+dy*j/k+dx/n*w])}}
  const plen=a=>{let l=0;for(let i=1;i<a.length;i++)l+=Math.hypot(a[i][0]-a[i-1][0],a[i][1]-a[i-1][1]);return l};
  const L1=plen(trav),L2=plen(pts.concat(sp));
  const bloom=vig?{x:top[0],y:top[1]-6}:null;
  return{kind:'vine',pts:trav.concat(pts.concat(sp)),leaves,bloom,L1,L2};
}
function leafPoly(l,sc){ // pointed lens leaf, base on the stem, pointing up and out
  const len=32*l.sz*sc,wd=8.5*l.sz*sc,dir=-Math.PI/2+l.d,ca=Math.cos(dir),sa=Math.sin(dir),up=[],dn=[];
  for(let i=0;i<=10;i++){const t=i/10,w=wd*Math.sin(Math.PI*Math.pow(t,0.8));
    const bx=l.x+ca*len*t,by=l.y+sa*len*t;up.push([bx-sa*w,by+ca*w]);dn.push([bx+sa*w,by-ca*w])}
  return{poly:up.concat(dn.reverse()),axis:[[l.x,l.y],[l.x+ca*len,l.y+sa*len]]};
}

// ---- margin notes ledger ----
const NOTES={
'Scarlet Runner':['Grandfather grew these up the shed. Hummed to them, too.','Slugs got the lot. He would have laughed.'],
'Sweet Pea':['Picked before breakfast, pinned to Mother\'s collar.','Thin and yellow. Wrong weather, wrong note.'],
'Early Nantes':['Sweetest carrot there is. Sow thin, say the books.','Forked and bitter. Stones in the bed, I expect.'],
'Marrowfat':['Soaked overnight, as the Wireless Society advises.','Mouldy in the pod. Do not tell Mr Hale.'],
'Cos Lettuce':['Crisp by June. Mrs Pym swears by it with vinegar.','Bolted at once. Hot week.'],
'Nasturtium':['Peppery leaves in sandwiches. Pretty on the wall.','Only leaves, no flowers. Too much dung.'],
'Painted Lady':['Seen in the Crystal Palace show, 1887.','Faded to dull pink. A poor tuning.'],
'Black Beauty':['Heard the hum clear as a bell on the wireless.','Shrivelled. Mistuned by a hair.'],
'Hollyhock':['Taller than Father by August. He measured.','Rust on every leaf. Burn them.'],
'Giant Sunflower':['Seeds kept for the sparrows. Winter feed.','Blown flat in the gale. Lost it.'],
'Savoy Cabbage':['Frost sweetens it, so they say. Hardy thing.','Caterpillars. Always the caterpillars.'],
'Moon Carrot':['Sown by the moon, per the old almanac.','Moon was wrong, or I was. Wrong note.']};
// note regions [x,w,yMin,yMax]: right margin above the receipt, lower-left, between plate and vine lane, the dial's lower-left and lower-right corners
const noteRegions=[[1010,236,196,455],[40,190,456,790],[305,170,130,430],[872,124,566,790],[250,200,456,610],[250,150,616,720]];
let noteList=[];
function openingNotes(n){ // 2-3 notes from earlier seasons already on the page
  const c=n||2+Math.floor(Math.random()*2),v=VARIETIES.slice().sort(()=>Math.random()-.5);
  for(let i=0;i<c;i++)addNote({name:v[i],grade:Math.random()<.3?'weeds':'vigorous',seed:Math.floor(Math.random()*1000)+1},true)}
function wrapNote(raw,MW){ctx.font='32px '+F_HAND;const lines=[];let cur='';
  for(const w of raw.split(' ')){const test=cur?cur+' '+w:w;if(ctx.measureText(test).width>MW&&cur){lines.push(cur);cur=w}else cur=test}
  if(cur)lines.push(cur);return lines}
function findSpot(raw){ // first free spot, regions in priority order; notes pile up and never overlap
  for(const [x,w,y0,y1] of noteRegions){const lines=wrapNote(raw,w-8),h=(lines.length-1)*32+44;
    for(let y=y0+28;y+h-28<=y1;y+=16){let ok=true;
      for(const n of noteList){if(x-6<n.x+n.w+18&&x+w+10>n.x-6&&y-28<n.y+(n.lines.length-1)*32+16&&y+h-28>n.y-34){ok=false;break}}
      if(ok)return{x,y,w:w-8,lines}}}
  return null}
function addNote(p,pre){
  const t=NOTES[p.name]||['',''];const raw=t[p.grade==='weeds'?1:0];
  let sp=findSpot(raw);
  if(!sp&&noteList.length){noteList.shift();sp=findSpot(raw)} // page full: the oldest note is rubbed out
  if(!sp)return;
  noteList.push({w:sp.w,lines:sp.lines,x:sp.x,y:sp.y,born:pre?-100:G.time+1.2,bad:p.grade==='weeds',seed:p.seed});
}
function drawNotes(){
  for(const n of noteList){
    let al=1;if(n.out!==undefined)al=1-clamp((G.time-n.out)/0.7,0,1);
    const age=G.time-n.born;if(age<0)continue;
    const rot=(hash(n.seed)-.5)*0.03;
    ctx.save();ctx.translate(n.x,n.y);ctx.rotate(rot);ctx.globalAlpha=1;
    n.lines.forEach((ln,i)=>{
      const k=easeOut(clamp((age-i*0.7)/0.9,0,1));if(k<=0)return;
      ctx.save();ctx.beginPath();ctx.rect(-4,i*32-30,(n.w+14)*k+4,42);ctx.clip();
      text(ln,0,i*32,F_HAND,32,n.bad?MADDER:BLUE,'left',al*0.9);ctx.restore();
      if(k<1){ctx.fillStyle=n.bad?MADDER:BLUE;ctx.beginPath();ctx.arc((n.w+14)*k,i*32-8+Math.sin(age*30)*2,1.6,0,7);ctx.fill()}
    });
    ctx.restore();
  }
}

// ---- update ----
function update(dt){updateHum();
  if(wipe){wipe.t+=dt;if(!wipe.done&&wipe.t>0.35){newRun();wipe.done=true}if(wipe.t>0.7)wipe=null}
  if(pen.mode!=='none'){pen.t+=dt;if(pen.mode==='out'&&pen.t>0.5)pen={t:0,mode:'none'}}
  if(paused)return;
  G.time+=dt;G.sT+=dt;G.plateT=Math.min(1,G.plateT+dt/0.4);
  if(G.over){G.over.t+=dt;if(!G.over.snd&&G.over.t>1.0){G.over.snd=1;sfxStamp()}return}
  G.frostT+=dt;if(G.frostT>=G.frostDur){G.frostT=G.frostDur;G.over={t:0,kind:'FROSTED',snd:0};return}
  if(G.state==='dip'){G.holdT+=dt;const h=G.holdT; // anticipation: ease down 70ms, hold ~120ms at the bottom, ease back 70ms, then sweep (the old code snapped to 0 the instant the ramp reached full depth)
    G.pos=-DIP_DEPTH*(h<0.07?easeOut(h/0.07):h<0.19?1:1-easeIO(clamp((h-0.19)/0.07,0,1)));
    if(h>=0.26){G.state='sweep';G.pos=0;G.sweepT=0}}
  else if(G.state==='sweep'){G.sweepT+=dt;if(G.drv)G.target=clamp(G.base+G.drv*G.sweepT,0.05,0.95);G.vel=0.12+0.4*G.pos*G.pos+0.2*G.pos;G.pos+=G.vel*dt;if(G.pos>=1){G.pos=1;lock()}}
  else if(G.state==='locked'){G.lockT+=dt;
    if(G.lockT>1.5){ // done
      if(G.weeds>=PLOTS/2){G.over={t:0,kind:'WEEDED',snd:0};return}
      if(G.idx>=PLOTS){newSeason(false);return}
      if(G.pending){G.pending=false;G.stage=1;G.base=G.t2;startStage();return}
      nextSeed();
    }}
}
function needlePos(){
  if(G.state==='locked'){const k=clamp((G.lockT-0.4)/1.05,0,1);
    if(G.lockT<0.4)return G.lockPos;
    const e=easeOutBack(k,2.6);return G.lockPos*(1-e)+0.07*Math.exp(-2.2*k)*Math.sin(4*Math.PI*k)}
  if(G.state==='idle')return G.pos+(noise(G.time*5)-.5)*0.012;
  return G.pos;
}

// ---- draw ----
function dialAngle(p){return DIAL.a0+(DIAL.a1-DIAL.a0)*p}
function drawDial(){
  const {cx,cy,r}=DIAL;let n=0;
  const arc=[];for(let i=0;i<=60;i++){const a=DIAL.a0-0.08+(DIAL.a1-DIAL.a0+0.16)*i/60;arc.push([cx+Math.cos(a)*r,cy+Math.sin(a)*r])}
  ink(arc,BLUE,11,1,1.6);
  const arc2=arc.map(([x,y])=>[cx+(x-cx)*0.62,cy+(y-cy)*0.62]);ink(arc2,BLUE,12,1,1.2);
  ink(seg2([cx-r-10,cy],[cx+r+10,cy]),BLUE,13,1,1.4);
  for(let i=0;i<=40;i++){const p=i/40,a=dialAngle(p),big=i%5===0,r0=r-(big?20:11);
    ink([[cx+Math.cos(a)*r0,cy+Math.sin(a)*r0],[cx+Math.cos(a)*r,cy+Math.sin(a)*r]],BLUE,20+i,1,1.2,.4);
    if(big)text(String(hzOf(p)),cx+Math.cos(a)*(r+34),cy+Math.sin(a)*(r+34)+5,F_HAND,26,BLUE,'center')}
  if(isHeir(G.kind)&&G.first&&(G.stage===1||G.pending)){const a=dialAngle(G.first.pos);
    ink([[cx+Math.cos(a)*(r-24),cy+Math.sin(a)*(r-24)],[cx+Math.cos(a)*(r-38),cy+Math.sin(a)*(r-38)]],GREEN,31,1,2);
    text('I',cx+Math.cos(a)*(r-54),cy+Math.sin(a)*(r-54)+8,F_HAND,26,GREEN,'center')} // inside the rim so the vine (outside the numbers) never meets it
  if(G.drv&&(G.state==='idle'||G.state==='sweep'||G.state==='dip')){ // drift mark: a ghost tick that slides with the hidden pitch (offset a little so it hints, not gives it away)
    const ga=dialAngle(clamp(G.target+(hash(G.idx*13+G.stage)-.5)*0.08,0,1));
    ink([[cx+Math.cos(ga)*(r-34),cy+Math.sin(ga)*(r-34)],[cx+Math.cos(ga)*(r-8),cy+Math.sin(ga)*(r-8)]],MADDER,41,1,1.6,.5);
    ink([[cx+Math.cos(ga)*(r-34),cy+Math.sin(ga)*(r-34)],[cx+Math.cos(ga)*(r-34),cy+Math.sin(ga)*(r-34)+.1]],MADDER,42,1,3.2)}
  // ink knots where needles locked on a sprout; they stay after the needle springs back
  for(const pl of G.plots){if(!pl.vine||pl.vine.kind!=='vine')continue;
    const ka=dialAngle(clamp(pl.tip,0,1)),kx=cx+Math.cos(ka)*r,ky=cy+Math.sin(ka)*r,kk=easeOut(clamp((G.time-pl.born)/0.25,0,1)),kr=4.2*kk;
    if(kr<=0)continue;const ring=[];for(let i=0;i<=12;i++){const t=i/12*Math.PI*2,rr=kr*(1+(hash(pl.seed+i)-.5)*.25);ring.push([kx+Math.cos(t)*rr,ky+Math.sin(t)*rr])}
    hatch(ring,GREEN,2,1,pl.seed);ink(ring,GREEN,pl.seed+3,1,1.5,.3)}
  // needle
  const p=needlePos(),prox=G.state==='locked'?0:clamp(1-Math.abs(p-G.target)/0.4,0,1);
  const amp=(1.2+prox*prox*10);
  const a=dialAngle(clamp(p,-0.12,1.02)),len=r-6,pts=[];
  for(let i=0;i<=14;i++){const t=i/14,w=(noise(G.time*(8+prox*14)+i*0.6)-.5)*2*amp*t;
    const px=cx+Math.cos(a)*len*t,py=cy+Math.sin(a)*len*t;pts.push([px-Math.sin(a)*w,py+Math.cos(a)*w])}
  ink(pts,BLUE,99,1,1.9,.5);
  // rest tremble: tiny; knob
  const kn=[];for(let i=0;i<=16;i++){const t=i/16*Math.PI*2;kn.push([cx+Math.cos(t)*16,cy+Math.sin(t)*16])}
  ink(kn,BLUE,77,1,1.6);hatch(kn,BLUE,3,1,5);
  if(G.state==='idle'&&G.idx===0&&G.season===1&&!paused){const k=easeOut(clamp((G.time-0.6)/0.8,0,1));
    text('hold to listen',270,cy-34,F_HAND,38,BLUE,'left',k);
    ink([[300,cy-18],[390,cy-8],[500,cy-2],[600,cy-1]],BLUE,5,k,1.4);
    if(k>=1){ink([[588,cy-12],[606,cy-1],[586,cy+9]],BLUE,6,1,1.4)}}
}
function drawPlots(){
  for(let r=0;r<3;r++)for(let c=0;c<4;c++){
    const o=plotRect(c,r),x=o.x,y=o.y;
    const rv=easeOut(clamp((G.sT-0.15*(r*4+c)*0.4)/0.6,0,1));
    ink(poly([[x,y],[x+PLOT.w,y],[x+PLOT.w,y+PLOT.h],[x,y+PLOT.h],[x,y]]),BLUE,300+r*4+c,rv,1.3);
    ink(poly([[x+4,y+4],[x+PLOT.w-4,y+4],[x+PLOT.w-4,y+PLOT.h-4],[x+4,y+PLOT.h-4],[x+4,y+4]]),BLUE,350+r*4+c,rv,.9);
  }
  for(const p of G.plots){if(p.heir){const o=plotRect(p.col,p.row);text('II',o.x+12,o.y+PLOT.h-10,F_HAND,26,BLUE,'left',.8)}
    const v=p.vine,age=G.time-p.born;
    let t=clamp((age-0.1)/1.1,0,1),e=easeOut(t);
    if(v.kind==='vine'){const a1=easeIO(clamp(age/1.5,0,1)),a2=easeOut(clamp((age-1.5)/0.9,0,1));
      e=(v.L1*Math.min(1,a1)+v.L2*a2)/(v.L1+v.L2);t=age<2.4?0:1}
    if(v.kind==='weed'){ink(v.pts,MADDER,p.seed,e,1.4,.8)}
    else{ink(v.pts,GREEN,p.seed,e,1.7);
      const lt=v.kind==='vine'?clamp((age-2.4)/0.5,0,1):0,sc=lt<.7?lt/.7*1.1:1.1-(lt-.7)/.3*.1;
      if(lt>0)for(const l of v.leaves){const lp=leafPoly(l,sc);
        hatch(lp.poly,GREEN,3,1,p.seed);ink(lp.poly.concat([lp.poly[0]]),GREEN,p.seed+5,1,1.1,.3);ink(lp.axis,GREEN,p.seed+9,1,.9,.2)}
      if(v.bloom){const bt=clamp((age-2.8)/0.7,0,1),bs=bt<.7?bt/.7*1.15:1.15-(bt-.7)/.3*.15;
        if(bt>0)for(let k=0;k<8;k++){const lp=leafPoly({x:v.bloom.x,y:v.bloom.y,d:k*Math.PI/4+0.2,sz:0.8},bs);
          hatch(lp.poly,GREEN,2,1,p.seed+k);ink(lp.poly.concat([lp.poly[0]]),GREEN,p.seed+20+k,1,1.1,.3)}}}
  }
  // halfway tick + weed tally (right margin)
  const mx=1010;
  ink([[mx,PLOT.y],[mx+26,PLOT.y]],MADDER,444,1,1.4);
  text('half → weeded',mx,PLOT.y-10,F_HAND,28,MADDER);
  for(let i=0;i<G.weeds;i++){const g=Math.floor(i/5),k=i%5,gx=mx+6+g*40,gy=PLOT.y+16;
    if(k<4)ink([[gx+k*7,gy],[gx+k*7+1,gy+20]],MADDER,500+i,1,1.4);else ink([[gx-4,gy+15],[gx+30,gy+4]],MADDER,500+i,1,1.4)}
}
function drawPlate(){
  const e=easeIO(G.plateT),ox=-(1-e)*330,x=40+ox,y=120,w=250,h=300;
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
  ctx.fillStyle=PAPER;ctx.fillRect(x+2,y+2,w-4,h-4); // page turned under: covers grid
  ink(poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]),BLUE,600,1,1.4);
  ink(poly([[x+6,y+6],[x+w-6,y+6],[x+w-6,y+h-6],[x,y+h-6].map((v,i)=>i?v:x+6),[x+6,y+6]]),BLUE,601,1,.9);
  const li=G.state==='locked'&&!G.pending?G.idx-1:G.idx,name=G.order[clamp(li,0,PLOTS-1)];
  const pk=[[x+60,y+50],[x+190,y+50],[x+190,y+190],[x+60,y+190]];
  hatch(pk,BLUE,6,1,3);ink(poly(pk.concat([pk[0]])),BLUE,610,1,1.5);
  ink([[x+60,y+50],[x+125,y+80],[x+190,y+50]],BLUE,612,1,1.2); // flap
  const lab=[[x+78,y+96],[x+172,y+96],[x+172,y+156],[x+78,y+156]];ctx.fillStyle=PAPER;ctx.beginPath();lab.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.fill();
  ink(poly(lab.concat([lab[0]])),BLUE,611,1,1.2);
  text('SEED',x+125,y+135,F_HEAD,22,BLUE,'center');
  text(name,x+w/2,y+235,F_HEAD,26,BLUE,'center');
  const kt=G.kind&&G.kind!=='plain'&&!(G.state==='locked'&&!G.pending)?' · '+KIND_TAG[G.kind]+(isHeir(G.kind)?' '+(G.stage+1)+'/2':''):'';
  text('No. '+clamp(li+1,1,PLOTS)+' of '+PLOTS+kt,x+w/2,y+272,F_HAND,kt?26:30,BLUE,'center');
  if(G.state==='locked'&&!G.pending){const k=clamp((G.lockT-0.15)/0.3,0,1);ink([[x+w-70,y+24],[x+w-60,y+38],[x+w-34,y+10]],BLUE,620,k,2)}
  ctx.restore();
}
function slip(x,top,w,lines,clipY){
  const n=Math.max(1,Math.min(lines.length,7)),h=n*26+64;
  ctx.save();if(clipY!=null){ctx.beginPath();ctx.rect(0,0,W,clipY);ctx.clip()}
  const edge=[];for(let i=0;i<=15;i++)edge.push([x+i*w/15,top+(i%2?7:0)]);
  ctx.fillStyle=PAPER;ctx.beginPath();edge.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.lineTo(x+w,top+h);ctx.lineTo(x,top+h);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.06)';ctx.fill();
  for(let i=0;i<3;i++)ink([[x+w+2+i*2,top+10],[x+w+2+i*2,top+h]],BLUE,700+i,1,1,.3);
  ink(edge,BLUE,701,1,.8,.3);
  ink([[x+w-30,top-1],[x+w-22,top-5],[x+w-12,top+1]],BLUE,702,1,1); // curl
  const vis=lines.slice(-7);
  vis.forEach((p,i)=>{const ly=top+36+i*26;
    const gr=p.grade==='weeds'?'weeds':p.grade==='vigorous'?'vigorous':'middling';
    const col=BLUE,gc=p.grade==='weeds'?MADDER:BLUE;
    for(const [o,al] of [[1,.3],[0,.85]]){const yy=ly+o;
      text(p.name,x+12+o,yy,F_MONO,15,col,'left',al);text(String(p.hz),x+182+o,yy,F_MONO,15,col,'right',al);text(gr,x+190+o,yy,F_MONO,15,gc,'left',al)}});
  ink([[x+12,top+h-34],[x+w-12,top+h-34]],BLUE,703,1,.8,.3);
  text('vigour: '+G.vigour,x+13,top+h-12,F_MONO,16,BLUE,'left',.3);text('vigour: '+G.vigour,x+12,top+h-13,F_MONO,16,BLUE,'left',.85);
  ctx.restore();return h;
}
function drawReceipt(){
  const n=Math.max(1,Math.min(G.lines.length,7)),h=n*26+64;
  let shift=0;const last=G.lines[G.lines.length-1];
  if(last){const k=clamp((G.time-last.born)/0.45,0,1);shift=(1-Math.floor(k*6)/6)*26}
  // slot
  const sy=SLOT.y;
  if(G.lines.length)slip(SLOT.x,sy-h+shift,SLOT.w,G.lines,sy);
  ink(poly([[SLOT.x-12,sy],[SLOT.x+SLOT.w+12,sy+1]]),BLUE,710,1,2.2);
  ink(poly([[SLOT.x-4,sy+8],[SLOT.x+SLOT.w+4,sy+9]]),BLUE,711,1,1.2);
  ink(poly([[SLOT.x-12,sy],[SLOT.x-12,sy+16],[SLOT.x+SLOT.w+12,sy+16],[SLOT.x+SLOT.w+12,sy+1]]),BLUE,712,1,1.2);
  text('duplicate',SLOT.x+SLOT.w/2,sy+40,F_HAND,30,BLUE,'center',.8);
}
function drawTitle(){
  const nk=KIND_NEW[Math.min(G.season,5)];if(nk&&G.season<=5&&G.sT<9){const al=clamp(G.sT-0.6,0,1)*clamp((9-G.sT)/1.5,0,1);text(KIND_NOTE[nk],60,108,F_HAND,30,GREEN,'left',al)}
  text('Seed Wireless',60,70,F_HEAD,46,BLUE);
  text('— Season '+['I','II','III','IV','V','VI','VII','VIII','IX','X'][Math.min(G.season-1,9)],360,70,F_HAND,38,BLUE);
  const k=easeOut(clamp(G.sT/0.6,0,1));ink([[56,82],[56+(480-56)*k,84]],BLUE,800,1,1.5);
}
function drawFrost(){
  const fy=G.frostT/G.frostDur*H;if(fy<1)return;
  ctx.save();ctx.beginPath();ctx.rect(-30,-30,W+60,fy+30);ctx.clip();ctx.globalAlpha=.75;
  for(let sx=-H,i=0;sx<W;sx+=11,i++)ink([[sx,H],[sx+H,0]],SAGE,2000+i,1,1,.3);
  ctx.restore();
  for(let x=-10,i=0;x<W+10;x+=30,i++){const w1=(noise(x*.04)-.5)*5,w2=(noise(x*.04+1.3)-.5)*5;
    ink([[x,fy+w1],[x+19,fy+w2]],MADDER,3000+i,1,1.9,.5)}
}
function drawPen(){
  if(pen.mode==='none')return;
  const k=clamp(pen.t/0.5,0,1),p=pen.mode==='in'?easeOut(k):1-k*k;
  const roll=-(1-p)*760,cx=DIAL.cx,cy=DIAL.cy-84;
  ctx.save();ctx.translate(cx+roll,cy);ctx.rotate(-6*Math.PI/180+(1-p)*0.0);
  const L=170,R=13,body=[[-L,-R],[L,-R],[L,R],[-L,R]];
  ctx.fillStyle=PAPER;ctx.beginPath();body.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.fill();
  ctx.save();ctx.beginPath();ctx.rect(-L,-R,2*L,2*R);ctx.clip();
  const off=((roll*0.9)%36+36)%36;
  for(let x=-L-36+off;x<L;x+=36)ink([[x,-R],[x+8,R]],BLUE,4000+Math.round(x),1,1,.3);
  ctx.restore();
  hatch([[-L,R-8],[L,R-8],[L,R],[-L,R]],BLUE,3,1,9);
  ink([[-L,-R],[L,-R]],BLUE,4100,1,1.6);ink([[-L,R],[L,R]],BLUE,4101,1,1.6);
  ink([[L,-R],[L+8,-R+4],[L+8,R-4],[L,R]],BLUE,4102,1,1.5);
  const tip=[[-L,-R],[-L-46,-3],[-L-46,3],[-L,R]];ink(tip.concat([tip[0]]),BLUE,4103,1,1.5);hatch(tip,BLUE,3,1,4);
  ink([[L-30,-R],[L-30,R]],BLUE,4104,1,1.3);ink([[L-4,-R-2],[L+10,-R-24],[L+14,-R-22]],BLUE,4105,1,1.3); // clip
  ctx.restore();
  if(p>0.6)text('— resting —',cx,cy+58,F_HAND,34,BLUE,'center',clamp((p-.6)/.4,0,1));
}
function drawOver(){
  const o=G.over,n=Math.max(1,Math.min(G.lines.length,7)),h=n*26+64,w=SLOT.w;
  const t=Math.max(0,o.t-0.2),endTop=230;
  const startTop=SLOT.y-h;
  const x=SLOT.x+(640-w/2-SLOT.x)*easeOut(clamp(t/1.1,0,1));
  let top=startTop+Math.min(1,t/0.01)*0+0.5*2400*t*t; // gravity
  let sl=0;if(top>endTop){top=endTop;sl=1}
  if(o.t<0.2)top=startTop+Math.sin(o.t*60)*1.5; // tear jerk
  ctx.save();ctx.translate(x+w/2,top+h/2);ctx.rotate((1-easeOut(clamp(t/1.1,0,1)))*3*Math.PI/180);ctx.translate(-(x+w/2),-(top+h/2));
  slip(x,top,w,G.lines,null);ctx.restore();
  if(o.t>0.9){const st=clamp((o.t-0.9)/0.12,0,1),sq=1+0.06*Math.sin(clamp((o.t-1.02)/0.3,0,1)*Math.PI)*(st>=1?1:0);
    ctx.save();ctx.translate(640,endTop+h/2+10);ctx.rotate(-8*Math.PI/180);const sc=(2-st)*sq;ctx.scale(sc*(1+(sq-1)),sc*(2-sq));ctx.globalAlpha=st;
    ink(poly([[-112,-44],[112,-44],[112,44],[-112,44],[-112,-44]]),MADDER,901,1,2.6);
    ink(poly([[-104,-37],[104,-37],[104,37],[-104,37],[-104,-37]]),MADDER,902,1,1.2);
    text(o.kind,0,8,F_HEAD,42,MADDER,'center');text('Season '+G.season,0,30,F_HAND,26,MADDER,'center');ctx.restore();}
  if(o.t>1.2)text('hold to sow again',640,endTop+h+60,F_HAND,38,BLUE,'center',clamp((o.t-1.2)/0.4,0,1));
}
function drawWipe(){
  if(!wipe)return;
  const cover=wipe.t<0.35,e=easeIO(clamp((cover?wipe.t:wipe.t-0.35)/0.35,0,1));
  ctx.save();ctx.beginPath();
  let edge;
  if(cover){edge=W*(1-e);ctx.rect(edge,-30,W-edge+30,H+60)}else{edge=W*(1-e);ctx.rect(-30,-30,edge+30,H+60)}
  ctx.clip();ctx.drawImage(paper,0,0);ctx.restore();
  for(let i=0;i<3;i++)ink([[edge-i*6-4,0],[edge-i*6-2,H]],BLUE,5000+i,1,1.1,.5);
}
function draw(){
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=SAGE;ctx.fillRect(0,0,W,H);
  ctx.translate(W/2,H/2);ctx.rotate(0.4*Math.PI/180);ctx.translate(-W/2,-H/2);
  ctx.drawImage(paper,0,0);
  drawTitle();drawNotes();drawPlots();drawPlate();drawDial();
  if(!G.over)drawReceipt();
  drawFrost();
  if(G.over)drawOver();
  drawPen();drawWipe();
}
// ---- loop ----
function fit(){const s=Math.min(innerWidth/W,innerHeight/H);cv.style.width=W*s+'px';cv.style.height=H*s+'px'}
addEventListener('resize',fit);fit();
newRun();
let last=performance.now();
function frame(t){const dt=Math.min(0.05,(t-last)/1000);last=t;update(dt);draw();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
