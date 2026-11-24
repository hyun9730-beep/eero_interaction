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
function onEnter(){
  const conds=document.getElementById('conds');
  slides.forEach((s,i)=>{const v=s.querySelector('video');if(!v)return;
    if(i===cur){try{v.currentTime=0}catch(e){}v.play().catch(()=>{})}else v.pause();});
  loadMode(!!(slides[cur]&&slides[cur].contains(modes)));
  clearTimeout(onEnter.t);conds.classList.remove('shape');
  const pops=[...document.querySelectorAll('#pops .pop')];clearTimeout(onEnter.p);pops.forEach(p=>p.classList.remove('on','out'));
  if(slides[cur]&&slides[cur].contains(pops[0])){
    let k=-1;
    const next=()=>{
      if(k>=0)pops[k].classList.replace('on','out');
      k++;
      if(k<pops.length){pops[k].classList.add('on');onEnter.p=setTimeout(next,k===pops.length-1?4200:2800)}
      else{onEnter.p=setTimeout(()=>{pops.forEach(p=>p.classList.remove('out'));k=-1;next()},900)}
    };
    onEnter.p=setTimeout(next,1300);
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
$('#toAbout').onclick=()=>{go(0);home(false)};

/* 11 — band of circles (sizes per condition) */
const COLS=[199,351,503,655,807,959,1111,1264], ROWS=[255,336,413,486,563];
const COL=['#E3FB79','#8BF0EF','#C1A7FB','#92B3FA','#FFAA86'];
const RAD=[[30,73,47,22,47],[47,27,19,47,27],[21,9,21,21,35],[47,22,47,38,47],[27,47,76,47,8],[15,15,73,73,15],[12,23,47,24,35],[47,22,22,47,70]];
let svg='';
ROWS.forEach((y,r)=>COLS.forEach((x,c)=>{
  svg+=`<circle cx="${x}" cy="${y}" r="${RAD[c][r]}" fill="${COL[r]}" fill-opacity=".88" style="transition-delay:${(.6+c*.36+r*.05).toFixed(2)}s"/>`;
}));
$('#band').innerHTML=svg;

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
})();
