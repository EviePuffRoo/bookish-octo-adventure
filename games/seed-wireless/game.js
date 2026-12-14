'use strict';
// ---- palette & fonts ----
const PAPER='#EFE8D6', SAGE='#A9C3B6', BLUE='#23408E', GREEN='#3D6B35', MADDER='#A8432A';
const F_HEAD='"IM Fell English", serif', F_HAND='"Reenie Beanie", cursive', F_MONO='"Cutive Mono", monospace';
const W=1280, H=800, CELL=12;
const cv=document.getElementById('c'), ctx=cv.getContext('2d');

// ---- helpers ----
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const easeOutBack=t=>{const c=1.70158+1;return 1+c*Math.pow(t-1,3)+1.70158*Math.pow(t-1,2)};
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
const DIAL={cx:640,cy:740,r:230,a0:Math.PI+0.18,a1:2*Math.PI-0.18};
const PLOT={x:700,y:150,w:100,h:120,gx:12,gy:14};
let G;
function newRun(){
  G={season:1,tol:55,state:'idle',pos:0,vel:0,holdT:0,lockPos:0,lockT:0,
     plots:[],weeds:0,order:[],idx:0,target:0,lines:[],vigour:0,over:null,time:0,note:1,sweepT:0};
  newSeason(true);
}
function newSeason(first){
  G.plots=[];G.idx=0;G.order=[];
  const v=VARIETIES.slice().sort(()=>Math.random()-.5);
  for(let i=0;i<PLOTS;i++)G.order.push(v[i]);
  if(!first){G.tol=Math.max(14,G.tol*0.85);G.season++}
  nextSeed();
}
function nextSeed(){G.target=0.08+Math.random()*0.84;G.state='idle';G.pos=0}
const hzOf=p=>Math.round(HZ_MIN+p*(HZ_MAX-HZ_MIN));
const tolFrac=()=>G.tol/(HZ_MAX-HZ_MIN);

// ---- input ----
let down=false;
function press(){if(down)return;down=true;
  if(G.over){if(G.over.t>1.2)newRun();return}
  if(G.state==='idle'){G.state='dip';G.holdT=0}}
function release(){if(!down)return;down=false;
  if(G.state==='dip'||G.state==='sweep')lock()}
addEventListener('keydown',e=>{if(e.code==='Space'){e.preventDefault();if(!e.repeat)press()}});
addEventListener('keyup',e=>{if(e.code==='Space')release()});
cv.addEventListener('pointerdown',e=>{e.preventDefault();press()});
addEventListener('pointerup',release);addEventListener('pointercancel',release);

function lock(){
  G.lockPos=G.pos;G.state='locked';G.lockT=0;
  const d=Math.abs(G.pos-G.target),t=tolFrac();
  const grade=d<=t?'vigorous':d<=t*2.2?'middling':'weeds';
  const i=G.idx,col=i%4,row=Math.floor(i/4);
  const plot={col,row,grade,name:G.order[i],hz:hzOf(G.pos),born:G.time,seed:Math.floor(Math.random()*1000)+1};
  plot.vine=makeVine(plot);
  G.plots.push(plot);
  if(grade==='weeds')G.weeds++;else G.vigour+=grade==='vigorous'?2:1;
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
  const h=p.grade==='vigorous'?PLOT.h-30:PLOT.h*0.5,pts=[];
  for(let i=0;i<=24;i++){const t=i/24;pts.push([cx+Math.sin(t*5+p.seed)*8*t,by-t*h])}
  const top=pts[pts.length-1];const sp=[];for(let i=0;i<=30;i++){const a=i*0.5,r=1+i*0.35;sp.push([top[0]+Math.cos(a)*r-r*0+0,top[1]-6+Math.sin(a)*r])}
  const leaves=[0.35,0.62].map((t,k)=>{const b=pts[Math.round(t*24)],s=k?1:-1;return{x:b[0],y:b[1],s,sz:p.grade==='vigorous'?1:0.7}});
  return{kind:'vine',pts:pts.concat(sp),leaves};
}

// ---- update ----
function update(dt){
  G.time+=dt;
  if(G.over){G.over.t+=dt;return}
  if(G.state==='dip'){G.holdT+=dt;G.pos=-0.03*Math.sin(Math.min(1,G.holdT/0.12)*Math.PI/2)*1; if(G.holdT>0.12){G.state='sweep';G.pos=0;G.sweepT=0}}
  else if(G.state==='sweep'){G.sweepT+=dt;G.vel=0.14+0.55*G.pos*G.pos+0.25*G.pos;G.pos+=G.vel*dt;if(G.pos>=1){G.pos=1;lock()}}
  else if(G.state==='locked'){G.lockT+=dt;
    if(G.lockT>1.5){ // done
      if(G.weeds>=PLOTS/2){G.over={t:0,kind:'WEEDED'};return}
      if(G.idx>=PLOTS){newSeason(false);return}
      nextSeed();
    }}
}
function needlePos(){
  if(G.state==='locked'){const k=clamp((G.lockT-0.5)/0.7,0,1);
    if(G.lockT<0.5)return G.lockPos;
    const e=easeOutBack(k);return G.lockPos*(1-e)}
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
    if(big)text(String(hzOf(p)),cx+Math.cos(a)*(r+24),cy+Math.sin(a)*(r+24)+5,F_HAND,22,BLUE,'center')}
  // needle
  const p=needlePos(),prox=G.state==='locked'?0:clamp(1-Math.abs(p-G.target)/0.18,0,1);
  const amp=(1.2+prox*prox*9);
  const a=dialAngle(clamp(p,-0.05,1.02)),len=r-6,pts=[];
  for(let i=0;i<=14;i++){const t=i/14,w=(noise(G.time*(8+prox*14)+i*0.6)-.5)*2*amp*t;
    const px=cx+Math.cos(a)*len*t,py=cy+Math.sin(a)*len*t;pts.push([px-Math.sin(a)*w,py+Math.cos(a)*w])}
  ink(pts,BLUE,99,1,1.9,.5);
  // rest tremble: tiny; knob
  const kn=[];for(let i=0;i<=16;i++){const t=i/16*Math.PI*2;kn.push([cx+Math.cos(t)*16,cy+Math.sin(t)*16])}
  ink(kn,BLUE,77,1,1.6);hatch(kn,BLUE,3,1,5);
  if(G.state==='idle'&&G.idx===0&&G.season===1){text('hold to listen →',cx-250,cy+36,F_HAND,34,BLUE);ink([[cx-120,cy+28],[cx-80,cy+34],[cx-40,cy+24]],BLUE,5,1,1.4)}
}
function drawPlots(){
  for(let r=0;r<3;r++)for(let c=0;c<4;c++){
    const o=plotRect(c,r),x=o.x,y=o.y;
    ink(poly([[x,y],[x+PLOT.w,y],[x+PLOT.w,y+PLOT.h],[x,y+PLOT.h],[x,y]]),BLUE,300+r*4+c,1,1.3);
    ink(poly([[x+4,y+4],[x+PLOT.w-4,y+4],[x+PLOT.w-4,y+PLOT.h-4],[x+4,y+PLOT.h-4],[x+4,y+4]]),BLUE,350+r*4+c,1,.9);
  }
  for(const p of G.plots){
    const t=clamp((G.time-p.born-0.1)/1.1,0,1),e=easeOut(t),v=p.vine;
    if(v.kind==='weed'){ink(v.pts,MADDER,p.seed,e,1.4,.8)}
    else{ink(v.pts,GREEN,p.seed,e,1.7);
      const lt=clamp((t-.7)/.3,0,1),sc=lt<.7?lt/.7*1.1:1.1-(lt-.7)/.3*.1;
      if(lt>0)for(const l of v.leaves){const s=sc*l.sz,pp=[];
        for(let i=0;i<=12;i++){const u=i/12*Math.PI;pp.push([l.x+l.s*Math.sin(u)*22*s*Math.cos(0.5)+l.s*i/12*30*s,l.y-i/12*14*s-Math.sin(u)*7*s])}
        for(let i=12;i>=0;i--){const u=i/12*Math.PI;pp.push([l.x+l.s*(i/12*30*s-Math.sin(u)*6*s),l.y-i/12*14*s+Math.sin(u)*7*s])}
        hatch(pp,GREEN,3,1,p.seed);ink(pp.concat([pp[0]]),GREEN,p.seed+5,1,1.1,.4)}}
  }
  // halfway tick + weed tally
  const ty=PLOT.y+3*(PLOT.h+PLOT.gy)-PLOT.gy;
  ink([[1180,PLOT.y],[1200,PLOT.y]],MADDER,444,1,1.4);
  text('half → weeded',1160,PLOT.y-8,F_HAND,22,MADDER);
  for(let i=0;i<G.weeds;i++){const gx=1215+Math.floor(i/5)*22,k=i%5,gy=PLOT.y+20;
    if(k<4)ink([[gx,gy+k*0],[gx,gy+16]].map(p=>[p[0]+k*4-6,p[1]]),MADDER,500+i,1,1.4);else ink([[gx-4,gy+14],[gx+14,gy+2]],MADDER,500+i,1,1.4)}
}
function drawPlate(){
  const x=40,y=120,w=250,h=300;
  ink(poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]),BLUE,600,1,1.4);
  ink(poly([[x+6,y+6],[x+w-6,y+6],[x+w-6,y+h-6],[x+6,y+h-6],[x+6,y+6]]),BLUE,601,1,.9);
  const name=G.order[Math.min(G.idx,PLOTS-1)];
  // seed packet
  const pk=[[x+60,y+50],[x+190,y+50],[x+190,y+190],[x+60,y+190]];
  ink(poly(pk.concat([pk[0]])),BLUE,610,1,1.5);hatch(pk,BLUE,6,1,3);
  const lab=[[x+78,y+92],[x+172,y+92],[x+172,y+150],[x+78,y+150]];ctx.save();ctx.fillStyle=PAPER;ctx.beginPath();lab.forEach((q,i)=>i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]));ctx.fill();ctx.restore();
  ink(poly(lab.concat([lab[0]])),BLUE,611,1,1.2);
  text('SEED',x+125,y+128,F_HEAD,22,BLUE,'center');
  text(name,x+w/2,y+235,F_HEAD,26,BLUE,'center');
  text('No. '+(Math.min(G.idx+1,PLOTS))+' of '+PLOTS,x+w/2,y+270,F_HAND,26,BLUE,'center');
}
function drawReceipt(){
  const x=40,y=470,w=300;
  ctx.save();ctx.fillStyle=PAPER;ctx.globalAlpha=1;
  const top=[];for(let i=0;i<=15;i++)top.push([x+i*w/15,y+(i%2?6:0)]);
  ctx.beginPath();top.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.lineTo(x+w,y+250);ctx.lineTo(x,y+250);ctx.closePath();ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.06)';ctx.fill();ctx.restore();
  for(let i=0;i<3;i++)ink([[x+w+3+i*3,y+8],[x+w+3+i*3,y+250]],SAGE,700+i,1,1.2);
  ink(top,BLUE,701,1,.8,.3);
  let ly=y+30;
  G.lines.forEach(p=>{
    const s=p.name.slice(0,13).padEnd(13)+' '+p.hz+' '+(p.grade==='weeds'?'weeds':p.grade==='vigorous'?'vigor':'middl');
    const col=p.grade==='weeds'?MADDER:BLUE;
    text(s,x+13,ly+1,F_MONO,15,col,'left',.3);text(s,x+12,ly,F_MONO,15,col,'left',.85);ly+=26});
  text('vigour: '+G.vigour,x+12,y+238,F_MONO,16,BLUE,'left',.85);
}
function drawTitle(){
  text('Seed Wireless',60,70,F_HEAD,46,BLUE);
  text('— Season '+['I','II','III','IV','V','VI','VII','VIII','IX','X'][Math.min(G.season-1,9)],360,70,F_HAND,38,BLUE);
  const k=easeOut(clamp(G.time/0.6,0,1));ink([[56,82],[56+(480-56)*k,84]],BLUE,800,1,1.5);
}
function drawOver(){
  const o=G.over,k=clamp(o.t/0.8,0,1),e=easeOut(k);
  const w=300,h=250,x=640-w/2,y=-300+(400-(-300)+0)*easeInQuad(Math.min(1,o.t/0.6))-h/2+150;
  ctx.save();ctx.translate(0,0);ctx.fillStyle=PAPER;ctx.fillRect(x,Math.min(y,260),w,h);
  ink(poly([[x,Math.min(y,260)],[x+w,Math.min(y,260)],[x+w,Math.min(y,260)+h],[x,Math.min(y,260)+h],[x,Math.min(y,260)]]),BLUE,900,1,1.2);
  ctx.restore();
  if(o.t>0.7){const st=clamp((o.t-0.7)/0.15,0,1),sq=1+0.06*Math.sin(clamp((o.t-0.85)/0.3,0,1)*Math.PI);
    ctx.save();ctx.translate(640,390);ctx.rotate(-8*Math.PI/180);ctx.scale(sq*(2-st),sq*(2-st));ctx.globalAlpha=st;
    ink(poly([[-110,-40],[110,-40],[110,40],[-110,40],[-110,-40]]),MADDER,901,1,2.4);
    text(o.kind,0,12,F_HEAD,40,MADDER,'center');text('Season '+G.season,0,32,F_HAND,22,MADDER,'center');ctx.restore();}
  if(o.t>1.2)text('hold to sow again',640,560,F_HAND,38,BLUE,'center');
}
function draw(){
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=SAGE;ctx.fillRect(0,0,W,H);
  ctx.translate(W/2,H/2);ctx.rotate(0.4*Math.PI/180);ctx.translate(-W/2,-H/2);
  ctx.drawImage(paper,0,0);
  drawTitle();drawPlate();drawReceipt();drawPlots();drawDial();
  if(G.over)drawOver();
}
// ---- loop ----
function fit(){const s=Math.min(innerWidth/W,innerHeight/H);cv.style.width=W*s+'px';cv.style.height=H*s+'px'}
addEventListener('resize',fit);fit();
newRun();
let last=performance.now();
function frame(t){const dt=Math.min(0.05,(t-last)/1000);last=t;update(dt);draw();requestAnimationFrame(frame)}
requestAnimationFrame(frame);
