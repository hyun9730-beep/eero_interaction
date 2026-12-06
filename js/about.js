(()=>{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const slides=$$('.slide'), N=slides.length, STEP=90;   // 90°: neighbours sit below the screen edge
let cur=0, busy=false;

/* dial labels — one per page, 90° apart on the gear */
const ring=$('#ring');
slides.forEach((s,i)=>{
  const l=document.createElement('div');l.className='lbl';l.style.transform=`rotate(${i*STEP}deg)`;
  l.innerHTML=`<span><b>${String(i+1).padStart(2,'0')}</b>${s.dataset.t}</span>`;ring.appendChild(l);
});
const lbls=[...ring.children];

function go(n,instant){
  n=Math.max(0,Math.min(N-1,n));
  if(n===cur&&!instant)return false;
  const prev=cur; cur=n;
  slides.forEach((s,i)=>{
    const off=i-cur;
    s.style.transform=`translate3d(calc(${off} * var(--d)),0,0) scale(${off?0.865:1})`;
    s.classList.toggle('active',off===0);
    s.classList.toggle('far',Math.abs(off)>1);
    s.inert=off!==0;
    s.setAttribute('aria-hidden',off!==0);
  });
  const rot=`rotate(${-cur*STEP}deg)`;
  ring.style.transform=rot; $('#gear').style.transform=rot;
  // only the labels next to the current one are drawn, so labels 4 apart never overlap
  lbls.forEach((l,i)=>l.classList.toggle('near',Math.abs(i-cur)<=1||i===prev));
  clearTimeout(go.t);go.t=setTimeout(()=>lbls.forEach((l,i)=>l.classList.toggle('near',Math.abs(i-cur)<=1)),1300);
  if(!atHome())try{history.replaceState(null,'','#p'+(cur+1))}catch(e){}
  onEnter();
  // swipe guide: shown on page 1 until the visitor slides once; tapping it moves to page 2
  const gd=document.getElementById('guide');
  if(gd){if(cur>0)gd.classList.remove('show');else if(!go.slid)gd.classList.add('show');if(cur>0&&!instant)go.slid=true;}
  return true;
}
/* graphic modes: load only the visible graphic */
const modes=document.getElementById('modes'),mBtns=[...modes.querySelectorAll('.seg button')],mFrames=[...modes.querySelectorAll('.mframe')];
let mode=0;
function loadMode(on){
  mFrames.forEach((f,i)=>{const ifr=f.querySelector('iframe');
    if(on&&i===mode){if(!ifr.getAttribute('src')||ifr.getAttribute('src')==='about:blank')ifr.src=ifr.dataset.src;}
    else if(!on||i!==mode){clearTimeout(f.t);f.t=setTimeout(()=>{if(!on||i!==mode)ifr.src='about:blank'},on?800:0)}
  });
}
function setMode(i){
  mode=i;mBtns.forEach((b,k)=>{b.classList.toggle('on',k===i);b.setAttribute('aria-selected',k===i)});
  mFrames.forEach((f,k)=>f.classList.toggle('on',k===i));
  loadMode(true);
}
mBtns.forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();setMode(+b.dataset.m)}));

/* per-slide: restart the layer video, cycle metaball <-> shape on the conditions page */
/* 02 fluid time bar — the fixed 9–18 work block melts into the rest of the day */
const FBar=(()=>{
  const cv=document.getElementById('fbar');if(!cv)return{enter(){},leave(){}};
  const ctx=cv.getContext('2d'),W=1460,H=560,T=7.5,BX=194,BW=1072,BY=180,BH=154,R=20,BLUR=62;
  const off=document.createElement('canvas'),oc=off.getContext('2d');let S=2;
  const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2,eo=t=>1-Math.pow(1-t,3),cl=v=>Math.max(0,Math.min(1,v)),seg=(t,a,b)=>cl((t-a)/(b-a)),hx=h=>BX+BW*h/24;
  function size(){S=Math.min(2,Math.max(1,devicePixelRatio||1))*cv.clientWidth/W||2;cv.width=off.width=Math.round(W*S);cv.height=off.height=Math.round(H*S)}
  function lin(c,x,y,w,h,deg,stops){const a=deg*Math.PI/180,dx=Math.sin(a),dy=-Math.cos(a),L=Math.abs(w*dx)+Math.abs(h*dy),cx=x+w/2,cy=y+h/2,sx=cx-dx*L/2,sy=cy-dy*L/2;
    const ps=stops.map(s=>s[1]/100),lo=Math.min(...ps),hi=Math.max(...ps),g=c.createLinearGradient(sx+dx*L*lo,sy+dy*L*lo,sx+dx*L*hi,sy+dy*L*hi);
    for(const [col,p] of stops)g.addColorStop((p/100-lo)/(hi-lo),col);return g}
  function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
  function draw(t){
    ctx.setTransform(S,0,0,S,0,0);ctx.clearRect(0,0,W,H);
    const bw=BW*eo(seg(t,0,1.1));if(bw<2)return;
    ctx.save();rr(ctx,BX,BY,Math.max(bw,R*2),BH,R);ctx.clip();
    ctx.fillStyle='#fff';ctx.fillRect(BX,BY,BW,BH);
    ctx.save();ctx.translate(BX+.1396*BW,BY+1.3436*BH);ctx.scale(1.8492*BW,1.6751*BH);
    const lg=ctx.createRadialGradient(0,0,0,0,0,1);lg.addColorStop(0,'rgba(249,255,188,0.4)');lg.addColorStop(1,'rgba(191,242,79,0.4)');ctx.fillStyle=lg;ctx.fillRect(-2,-2,4,4);ctx.restore();
    oc.setTransform(S,0,0,S,0,0);oc.clearRect(0,0,W,H);
    const blockIn=eo(seg(t,.6,1.3)),k=ease(seg(t,1.25,4.3)),bx=hx(9),bw2=hx(18)-hx(9);
    const g1=lin(oc,bx,BY,bw2,BH,263,[['#F49C4B',-4.55],['#FFCA6E',120.21]]),g2=lin(oc,bx,BY,bw2,BH,268,[['#F49C4B',-7.69],['#FF9525',11.09],['#FFCA6E',84.34],['#FFBC14',122.53]]);
    for(const [g,a] of [[g1,1],[g2,k]]){oc.globalAlpha=blockIn*a;oc.fillStyle=g;oc.fillRect(Math.floor(bx),BY,Math.ceil(bw2)+1,BH)}
    oc.globalAlpha=1;
    ctx.setTransform(1,0,0,1,0,0);const fb=k*BLUR*S;ctx.filter=fb>.3?`blur(${fb}px)`:'none';ctx.drawImage(off,0,0);ctx.filter='none';
    ctx.restore();ctx.setTransform(S,0,0,S,0,0);
    // "Work" — small, on the orange block
    ctx.globalAlpha=blockIn*(1-.35*k);ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font="400 20px 'articulat-cf','Asta Sans',sans-serif";ctx.fillText('Work',bx+bw2/2,BY+BH/2);
    const la=eo(seg(t,.8,1.5));ctx.fillStyle='#282829';ctx.textBaseline='top';ctx.font="400 20px 'Asta Sans',sans-serif";
    for(const h of [0,9,18,24]){ctx.globalAlpha=la;ctx.fillText(String(h).padStart(2,'0')+':00',hx(h),BY+BH+22)}
    ctx.globalAlpha=1;
  }
  let raf=0,t0=0;
  function loop(now){const t=Math.min((now-t0)/1000,T);draw(t);if(t<T)raf=requestAnimationFrame(loop)}
  size();draw(1.6);
  addEventListener('resize',()=>{size();draw(raf?T:1.6)});
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(!raf)draw(1.6)});
  return{enter(){cancelAnimationFrame(raf);t0=performance.now()+350;raf=requestAnimationFrame(loop)},leave(){cancelAnimationFrame(raf);raf=0;setTimeout(()=>{if(!raf)draw(1.6)},700)}};
})();

/* 05 same action, different time — one "Cooking" card splits into Work / Chore / Hobby */
const SameAct=(()=>{
  const st=document.getElementById('saStage');if(!st)return{enter(){},leave(){}};
  const T=7,cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),seg=(t,a,b)=>cl((t-a)/(b-a));
  const io=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,eo=x=>1-Math.pow(1-x,3);
  const ob=x=>{const c1=1.4,c3=c1+1;return x<=0?0:1+c3*Math.pow(x-1,3)+c1*Math.pow(x-1,2)};
  const lerp=(a,b,k)=>a+(b-a)*k;
  const KINDS=[
   {k:'Work',sub:'요리가 직업인 사람',bg:'linear-gradient(263deg,#F49C4B -4.55%,#FFCA6E 120.21%)',tx:'#FFFFFF',sc:'rgba(255,255,255,.85)'},
   {k:'Chore',sub:'매일의 집안일인 사람',bg:'linear-gradient(263deg,#FFE35A -4%,#FFF7C4 120%)',tx:'#94730C',sc:'rgba(148,115,12,.75)'},
   {k:'Hobby',sub:'주말에 즐기는 취미인 사람',bg:'radial-gradient(184.92% 167.51% at 13.96% 134.36%,rgba(249,255,188,.85) 0%,rgba(191,242,79,.85) 100%),#FFF',tx:'#5E7A1E',sc:'rgba(94,122,30,.75)'}];
  const CW=26,GAP=8.6,N=KINDS.length,MID=73,xs=KINDS.map((_,i)=>MID+(i-(N-1)/2)*(CW+GAP));
  const mk=html=>{const e=document.createElement('div');e.className='sa-card';e.innerHTML=html;st.appendChild(e);return e};
  const cards=KINDS.map(d=>mk(`<div class="fill" style="background:${d.bg}"></div><div class="nm">Cooking</div><div class="kd" style="color:${d.tx}"><b>${d.k}</b><small style="color:${d.sc}">${d.sub}</small></div>`));
  const src=mk('<div class="nm">Cooking</div>');
  function draw(t){
    const ap=eo(seg(t,.2,1)),sq=Math.sin(Math.PI*seg(t,1.2,1.7));
    src.style.left=(MID-CW/2)+'rem';src.style.opacity=ap*(t<1.75?1:0);
    src.style.transform=`translateY(${(1-ap)*1.7}rem) scale(${(.94+.06*ap)*(1-.05*sq)},${(.94+.06*ap)*(1+.03*sq)})`;
    cards.forEach((c,i)=>{
      const s0=1.7+Math.abs(i-(N-1)/2)*.08,k=ob(seg(t,s0,s0+1.1));
      c.style.left=(lerp(MID,xs[i],k)-CW/2)+'rem';c.style.opacity=t<1.7?0:1;c.style.zIndex=10-Math.round(Math.abs(i-(N-1)/2)*2);
      const f0=2.7+i*.18,fc=eo(seg(t,f0,f0+.8));c.querySelector('.fill').style.opacity=fc;
      const so=io(seg(t,f0+.05,f0+.5)),si=io(seg(t,f0+.2,f0+.7)),nm=c.querySelector('.nm'),kd=c.querySelector('.kd');
      nm.style.opacity=1-so;nm.style.filter=`blur(${(.7*so).toFixed(2)}rem)`;nm.style.transform=`scale(${1-.06*so})`;
      kd.style.opacity=si;kd.style.filter=`blur(${(.7*(1-si)).toFixed(2)}rem)`;kd.style.transform=`scale(${1.06-.06*si})`;
      c.style.transform=`scale(${1+.05*Math.sin(Math.PI*seg(t,f0,f0+.6))})`;
    });
  }
  let raf=0,t0=0;
  function loop(now){const t=Math.min((now-t0)/1000,T);draw(t);if(t<T)raf=requestAnimationFrame(loop);else raf=0}
  draw(T);
  return{enter(){cancelAnimationFrame(raf);t0=performance.now()+400;draw(0);raf=requestAnimationFrame(loop)},
         leave(){cancelAnimationFrame(raf);raf=0;setTimeout(()=>{if(!raf)draw(T)},700)}};
})();

function onEnter(){
  const barSlide=document.getElementById('fbar')&&document.getElementById('fbar').closest('.slide');
  if(barSlide&&slides[cur]===barSlide)FBar.enter();else FBar.leave();
  {const s=document.getElementById('saStage');if(s&&slides[cur]===s.closest('.slide'))SameAct.enter();else SameAct.leave();}
  const conds=document.getElementById('conds');
  slides.forEach((s,i)=>{const v=s.querySelector('video');if(!v)return;
    if(i===cur){try{v.currentTime=0}catch(e){}v.play().catch(()=>{})}else v.pause();});
  loadMode(!!(slides[cur]&&slides[cur].contains(modes)));
  clearTimeout(onEnter.t);conds.classList.remove('shape');
  // recovery: the pulse graphic is loaded fresh on every visit so the blue particle grows again
  const rp=document.querySelector('.rec-pulse iframe');
  if(rp){const on=slides[cur]&&slides[cur].contains(rp);clearTimeout(rp.t);if(on)rp.src=rp.dataset.src;else rp.t=setTimeout(()=>{rp.src='about:blank'},700);}
  const pops=[...document.querySelectorAll('#pops .pop')];clearTimeout(onEnter.p);pops.forEach(p=>p.classList.remove('on','out'));
  if(slides[cur]&&slides[cur].contains(pops[0])){
    let k=-1;
    const next=()=>{
      if(k>=0)pops[k].classList.replace('on','out');
      k++;
      if(k<pops.length){pops[k].classList.add('on');onEnter.p=setTimeout(next,k===pops.length-1?4200:2800)}
      else{onEnter.p=setTimeout(()=>{pops.forEach(p=>p.classList.remove('out'));k=-1;next()},900)}
    };
    onEnter.p=setTimeout(next,3600);
  }
  if(slides[cur]&&slides[cur].contains(conds)){
    const cycle=on=>{onEnter.t=setTimeout(()=>{conds.classList.toggle('shape',on);cycle(!on)},on?2800:4200)};
    cycle(true);
  }
}
const atHome=()=>document.body.classList.contains('at-home');
function step(d){
  if(busy||atHome())return;
  if(go(cur+d)){busy=true;setTimeout(()=>busy=false,1150)}
}

/* wheel: one gesture = one page (trackpads fire many events per swipe) */
let idle=true, quiet;
function wheelStep(v){
  clearTimeout(quiet); quiet=setTimeout(()=>idle=true,240);
  if(!idle||busy||Math.abs(v)<8)return;
  idle=false; step(v>0?1:-1);
}
addEventListener('wheel',e=>{
  e.preventDefault();
  wheelStep(Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY);
},{passive:false});
addEventListener('message',e=>{
  const d=e.data||{};
  if(typeof d.eeroWheel==='number')wheelStep(d.eeroWheel);
  if(d.eeroKey==='ArrowRight')step(1); if(d.eeroKey==='ArrowLeft')step(-1);
});
addEventListener('keydown',e=>{
  if(['ArrowRight','PageDown',' '].includes(e.key)){e.preventDefault();step(1)}
  if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();step(-1)}
  if(e.key==='Home')go(0); if(e.key==='End')go(N-1);
});
let sx=null,sy=0;
$('#stage').addEventListener('pointerdown',e=>{sx=e.clientX;sy=e.clientY});
addEventListener('pointerup',e=>{if(sx===null)return;const dx=e.clientX-sx,dy=e.clientY-sy;sx=null;if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy))step(dx<0?1:-1)});
slides.forEach((s,i)=>s.addEventListener('click',()=>{if(i!==cur)step(i>cur?1:-1)}));
function home(on){
  document.body.classList.toggle('at-home',on);
  try{history.replaceState(null,'',on?'#home':'#p'+(cur+1))}catch(e){}
}
$('#toMain').onclick=()=>home(true);
// touching anywhere on the screen turns the guide off (it stays off for this visit)
addEventListener('pointerdown',()=>{const g=document.getElementById('guide');if(g&&g.classList.contains('show')){g.classList.remove('show');go.slid=true}},true);
document.getElementById('guide').addEventListener('click',e=>e.stopPropagation());
$('#toAbout').onclick=()=>{go(0);home(false)};

/* 11 — band of circles (sizes per condition) */
const COLS=[199,351,503,655,807,959,1111,1264], ROWS=[255,336,413,486,563];
const COL=['#E3FB79','#8BF0EF','#C1A7FB','#92B3FA','#FFAA86'];
const RAD=[[30,73,47,22,47],[47,27,19,47,27],[21,9,21,21,35],[47,22,47,38,47],[27,47,76,47,8],[15,15,73,73,15],[12,23,47,24,35],[47,22,22,47,70]];
let svg='';
ROWS.forEach((y,r)=>COLS.forEach((x,c)=>{
  svg+=`<circle cx="${x}" cy="${y}" r="${RAD[c][r]}" fill="${COL[r]}" fill-opacity=".88" style="transition-delay:${(.6+c*.36+r*.05).toFixed(2)}s"/>`;
}));
if($('#band'))$('#band').innerHTML=svg;

/* links to Feel your Time: fade out first when the page runs in its own tab */
document.querySelectorAll('a[href^="feel-your-time.html"]').forEach(a=>a.addEventListener('click',e=>{
  if(window.top!==window)return;               // inside an iframe the link opens on its own
  e.preventDefault();document.body.classList.add('leaving');
  setTimeout(()=>{location.href=a.href},480);
}));

/* start */
let start=0,deep=false;try{const m=location.hash.match(/^#p(\d+)$/);if(m){start=Math.min(N,Math.max(1,+m[1]))-1;deep=true}}catch(e){}
if(deep)document.body.classList.remove('at-home');
document.querySelectorAll('.slide,.gear').forEach(s=>s.style.transition='none');
cur=-1; go(start,true);
requestAnimationFrame(()=>requestAnimationFrame(()=>document.querySelectorAll('.slide,.gear').forEach(s=>s.style.transition='')));

/* patch11: 10p accordion + dial table of contents */
(function(){
  const acc=document.getElementById('pbAcc');
  if(acc)acc.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const it=b.parentElement,open=!it.classList.contains('open');
    acc.querySelectorAll('.pb-it').forEach(x=>{x.classList.remove('open');x.firstElementChild.setAttribute('aria-expanded','false')});
    if(open){it.classList.add('open');b.setAttribute('aria-expanded','true')}});
  const sl=[...document.querySelectorAll('#stage .slide')];
  const hit=document.createElement('button');hit.className='dial-hit';hit.type='button';hit.setAttribute('aria-label','전체 목차 열기');
  const toc=document.createElement('nav');toc.className='toc';toc.setAttribute('aria-label','전체 목차');
  const scrim=document.createElement('div');scrim.className='toc-scrim';
  toc.innerHTML='<ol>'+sl.map((s,i)=>'<li><button type="button" data-i="'+i+'"><b>'+String(i+1).padStart(2,'0')+'</b>'+s.dataset.t+'</button></li>').join('')+'</ol>';
  document.body.append(scrim,toc,hit);
  const close=()=>{toc.classList.remove('open');scrim.classList.remove('open')};
  const open=()=>{const c=sl.findIndex(s=>s.classList.contains('active'));toc.querySelectorAll('button').forEach((b,i)=>b.classList.toggle('cur',i===c));toc.classList.add('open');scrim.classList.add('open')};
  hit.addEventListener('click',e=>{e.stopPropagation();toc.classList.contains('open')?close():open()});
  scrim.addEventListener('click',close);
  toc.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;close();go(+b.dataset.i)});
  toc.addEventListener('wheel',e=>e.stopPropagation(),{passive:true});
  addEventListener('keydown',e=>{if(e.key==='Escape')close()});
})();

/* patch12: 10p toggles open and close one after another when the page is entered; a click takes over */
(function(){
  const acc=document.getElementById('pbAcc');if(!acc)return;
  const slide=acc.closest('.slide'),its=[...acc.querySelectorAll('.pb-it')];let tm=[];
  const set=k=>its.forEach((x,i)=>{x.classList.toggle('open',i===k);x.firstElementChild.setAttribute('aria-expanded',i===k)});
  const stop=()=>{tm.forEach(clearTimeout);tm=[]};
  const run=()=>{stop();set(-1);its.forEach((_,i)=>tm.push(setTimeout(()=>set(i),1300+i*3000)));tm.push(setTimeout(()=>set(-1),1300+its.length*3000))};
  acc.addEventListener('pointerdown',stop,true);
  let was=false;new MutationObserver(()=>{const a=slide.classList.contains('active');if(a&&!was)run();if(!a&&was){stop();set(-1)}was=a}).observe(slide,{attributes:true,attributeFilter:['class']});
  if(slide.classList.contains('active')){was=true;run()}
})();

/* patch14: Feel your Time card drawn live with the same card renderer */
(function(){
  const im=document.getElementById('homeCard');if(!im)return;
  const draw=async()=>{try{const E=window.EeroCard,st=E.newState(4242);st.q=[42,28,78,36,22];st.theme='metaball';
    const c=await E.renderCard(st,720);im.src=c.toDataURL('image/png');im.classList.add('on')}catch(e){console.warn(e)}};
  if(window.EeroCard)draw();else{const sc=document.createElement('script');sc.src='js/eero-card.js';sc.onload=draw;document.head.appendChild(sc)}
})();

/* patch16: back to the main screen after 2 minutes with no movement or input */
(function(){
  const IDLE=120000;let last=Date.now();const bump=()=>{last=Date.now()};
  ['pointerdown','pointermove','wheel','keydown','touchstart'].forEach(t=>addEventListener(t,bump,{passive:true,capture:true}));
  addEventListener('message',e=>{const d=e.data||{};if(d.eeroAct||typeof d.eeroWheel==='number'||d.eeroKey)bump()});
  setInterval(()=>{if(!atHome()&&Date.now()-last>IDLE){const t=document.querySelector('.toc.open');if(t)t.classList.remove('open');const sc=document.querySelector('.toc-scrim.open');if(sc)sc.classList.remove('open');home(true);bump()}},3000);
})();
})();
