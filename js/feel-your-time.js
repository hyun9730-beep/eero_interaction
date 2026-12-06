/* ================= 설정 ================= */
const CONFIG = {
  // QR이 가리킬 카드 페이지 주소. 비워두면 이 페이지 옆의 card.html을 써요.
  SHARE_URL: '',
  IDLE_RESULT_SEC: 60,
  IDLE_SEC: 120,
  // 첫 화면 카드 '지금 나는' 아래 문구가 바뀌는 모션
  INTRO_PHRASE: {
    EVERY: 2.8,      // 몇 초마다 바뀔지
    OUT:   0.4,      // 사라지는 시간(초)
    IN:    0.5,      // 나타나는 시간(초)
    MOVE:  8,        // 위로 움직이는 거리(px) — 0이면 제자리에서 페이드만
    EASE:  'cubic-bezier(.2,.7,.2,1)',
  },
  START_LEVEL: 20,   // 처음 슬라이더 위치 (0 = 완전히 그래요 · 100 = 전혀 아니에요) → 카드에는 80%
};
// Step 2 예시 문구 ('지금 ○○은' 뒤에 붙어요)
const PHRASES = ['여유롭게 티타임하는 시간', '홍익시디 졸전 관람 시간', '집중해서 일하는 시간', '혼자만의 휴식 시간', '친구와 함께하는 시간', '맛있는 걸 먹는 시간'];   // 줄 구성 2 · 3 · (1 + 직접 입력)
const E = EeroCard, QS = E.QS, clamp = E.clamp;

/* ================= 상태 ================= */
let st, base, current='intro', lastInput=performance.now();
const demo=E.newState(4242), demoBase=E.buildBase(demo.seed);
const viz=document.getElementById('viz');
const cv={ sh:document.getElementById('cvShadow'), meta:document.getElementById('cvMeta'), drop:document.getElementById('cvDrop'), lab:document.getElementById('cvLabel') };
const ctxSh=cv.sh.getContext('2d'), ctxLab=cv.lab.getContext('2d');
const metaR=E.makeMetaGL(cv.meta), dropR=E.makeDropGL(cv.drop);
viz.style.background=E.BG_CSS;
const $=s=>document.querySelector(s);
function activeState(){ return current==='intro' ? [demo,demoBase] : [st,base]; }

/* 이름 + 조사: 서현 → 서현은, 지수 → 지수는 */
function josa(name){
  const c=name.charCodeAt(name.length-1);
  if(c>=0xAC00 && c<=0xD7A3) return (c-0xAC00)%28 ? '은' : '는';
  return '는';
}
function whoPrefix(){ const n=(st&&st.name||'').trim(); return n ? `지금 ${n}${josa(n)}` : '지금 나는'; }
function applyName(){
  const who=whoPrefix();
  document.querySelectorAll('[data-who]').forEach(el=>el.textContent=who);
  document.querySelectorAll('[data-who-short]').forEach(el=>el.textContent=who);
  const n=(st&&st.name||'').trim();
  document.querySelectorAll('[data-who-to]').forEach(el=>el.textContent=n?`지금의 ${n}에게`:'지금의 나에게');
  updateDialText();
}

function newSession(){
  st=E.newState(); st.q=st.q.map(()=>CONFIG.START_LEVEL); base=E.buildBase(st.seed);
  JIG={}; FX=[null,null,null,null,null]; view={rx:st.pitch, ry:st.yaw};
  dialSel=-1; labPos.fill(null); setDialSel(0,true);
  themeChosen=false; document.querySelectorAll('.tpick').forEach(x=>x.classList.remove('on')); $('.theme-cards').classList.remove('chosen'); $('#themeNext').disabled=true;
  $('#nameInput').value=''; $('#startBtn').disabled=true;
  $('#timeText').value=''; pickedPhrase=''; syncText(); applyName(); updateHints();
}
function show(id){
  if(document.activeElement && document.activeElement.blur) document.activeElement.blur();
  document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id===id));
  const slot=document.querySelector(`#${id} [data-viz]`);
  if(slot && viz.parentElement!==slot) slot.appendChild(viz);
  current=id; lastInput=performance.now(); JIG={}; updateHints();
  flipCur=flipTarget=0; flipDrag=null; document.querySelectorAll('.screen').forEach(sc=>sc.classList.remove('flipped'));
  pageSpin=performance.now();   // 페이지가 바뀌면 카드가 한 바퀴
  document.querySelectorAll('.flip3d').forEach(f=>f.style.transform='');
  if(id!=='intro') viz.style.boxShadow=''; else resetIntro();
}
let pickedPhrase='';
function syncText(){
  const inp=$('#timeText'), custom=inp.value.trim(), v=custom||pickedPhrase;
  st.text = v ? `${whoPrefix()} ${v}` : '';
  $('#finishBtn').disabled=!v;
  document.querySelectorAll('.tag[data-p]').forEach(b=>b.classList.toggle('on',!custom && b.dataset.p===pickedPhrase));
  inp.parentElement.classList.toggle('on',!!custom);
  $('#times').classList.toggle('picked',!!v);
  if(inp.value){ const c=(syncText.c||(syncText.c=document.createElement('canvas').getContext('2d'))), cs=getComputedStyle(inp); c.font=`${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; inp.style.width=(c.measureText(inp.value).width+4)+'px'; } else inp.style.width='5.2em';     // 입력한 만큼 태그가 늘어나요
  const ph=$('#afPhrase'); ph.textContent=v||'○○하는 시간'; ph.classList.toggle('ph',!v);
}
function updateHints(){
  const h = (current!=='intro' && st && st.theme==='shape') ? '그래픽을 끌어서 옮기거나 톡 눌러보세요 · 빈 곳을 드래그하면 돌아가요' : '그래픽을 끌어서 옮기거나 톡 눌러보세요';
  document.querySelectorAll('[data-hint]').forEach(el=>el.textContent=h);
}
function buildUI(){
  const dotBg=v=>v.hex;
  buildDial();
  const CK='<svg class="ck" viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 8.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const tagBtn=t=>`<button class="tag" data-p="${t}">${CK}${t}</button>`;
  $('#times').innerHTML=`<div class="tag-row">${PHRASES.slice(0,2).map(tagBtn).join('')}</div>`+
    `<div class="tag-row">${PHRASES.slice(2,5).map(tagBtn).join('')}</div>`+
    `<div class="tag-row">${tagBtn(PHRASES[5])}<label class="tag tag-input">${CK}<input id="timeText" maxlength="16" placeholder="직접 입력" autocomplete="off" spellcheck="false" aria-label="직접 입력"></label></div>`;
  document.querySelectorAll('.tag[data-p]').forEach(b=>b.addEventListener('click',()=>{ const again=!$('#timeText').value.trim() && pickedPhrase===b.dataset.p; pickedPhrase=again?'':b.dataset.p; $('#timeText').value=''; syncText(); }));   // 한 번 더 누르면 선택 취소
  $('#timeText').addEventListener('input',()=>{ if($('#timeText').value.trim()) pickedPhrase=''; syncText(); });
  $('#timeText').addEventListener('keydown',e=>{ if(e.key==='Enter' && !$('#finishBtn').disabled) showResult(); });
  // 이름
  const startOK=()=>!!$('#nameInput').value.trim();
  $('#nameInput').addEventListener('input',()=>{ $('#startBtn').disabled=!startOK(); });
  const start=()=>{ if(!startOK()) return; st.name=$('#nameInput').value.trim(); applyName(); syncText(); show('theme'); };
  $('#startBtn').addEventListener('click',start);
  $('#nameInput').addEventListener('keydown',e=>{ if(e.key==='Enter') start(); });
  // 테마 선택 페이지
  document.querySelectorAll('.tpick').forEach(el=>el.addEventListener('click',()=>{
    st.theme=el.dataset.theme; themeChosen=true; JIG={};
    document.querySelectorAll('.tpick').forEach(x=>x.classList.toggle('on',x===el));
    $('.theme-cards').classList.add('chosen'); $('#themeNext').disabled=false;
    updateHints();
  }));
  $('#themeNext').addEventListener('click',()=>{ show('ask'); if(st.theme==='shape') setTimeout(pokeAll,450); });
  document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.go)));
  $('#finishBtn').addEventListener('click',showResult);
  $('#restartBtn').addEventListener('click',()=>{ newSession(); show('intro'); });
}

/* ================= 결과 + QR ================= */
function shareURL(){
  const baseURL = CONFIG.SHARE_URL || new URL('card.html', location.href.split('#')[0]).href;
  return baseURL + '#' + E.encode(st);
}
function fillResultBack(){   // 문구는 eero-card.js의 backCopy (휴대폰 저장 이미지와 같은 내용)
  const B=E.backCopy(st);
  $('#rbEn').textContent=B.en; $('#afTitle').textContent=B.en;   // 앞면 상단 = 뒷면 영문 제목
  $('#rbHead').textContent=B.ko; $('#rbBody').innerHTML=E.backHTML(B.lines);
}
let resStart=-1;
/* 첫 화면 카드: '지금 나는' 아래 문구가 몇 초마다 바뀌어요 */
let ifIdx=0;
(function rotatePhrase(){
  const P=CONFIG.INTRO_PHRASE, el=document.getElementById('ifPhrase');
  setTimeout(()=>{
    if(current!=='intro'){ rotatePhrase(); return; }
    el.style.transition=`opacity ${P.OUT}s ${P.EASE}, transform ${P.OUT}s ${P.EASE}`;
    el.style.opacity=0; el.style.transform=`translateY(${-P.MOVE}px)`;              // 위로 사라지고
    setTimeout(()=>{
      ifIdx=(ifIdx+1)%PHRASES.length; el.textContent=PHRASES[ifIdx];
      el.style.transition='none'; el.style.transform=`translateY(${P.MOVE}px)`;     // 아래에서
      el.getBoundingClientRect();
      el.style.transition=`opacity ${P.IN}s ${P.EASE}, transform ${P.IN}s ${P.EASE}`;
      el.style.opacity=1; el.style.transform='none';                                 // 올라오며 나타나요
      rotatePhrase();
    },P.OUT*1000);
  },CONFIG.INTRO_PHRASE.EVERY*1000);
})();
async function showResult(){
  syncText(); st.t=lastT%600; st.date=Date.now();
  show('result');
  const R=$('#result'); R.classList.remove('landed','split'); resStart=-1; $('#resGuide').classList.remove('show'); resGuideDone=false;
  const n=(st.name||'').trim(); $('#resName').textContent=n||'나';
  fillResultBack();
  const url=shareURL(), box=$('#qr'); box.innerHTML='';
  if(window.QRCode){
    new QRCode(box,{ text:url, width:320, height:320, colorDark:'#3F444C', colorLight:'#F3F6F8', correctLevel:QRCode.CorrectLevel.L });
    $('#qrFallback').textContent='';
  } else $('#qrFallback').textContent='QR 라이브러리를 불러오지 못했어요 (인터넷 연결 확인). 주소: '+url;
}

/* ================= 인터랙션 =================
   Metaball: 입자를 끌어서 옮기기 · 톡 누르면 출렁
   Shape: 도형을 끌면 옮겨지고, 빈 곳을 드래그하면 전체가 돌아가요. 도형을 누르면 그 자리가 눌리고, 빈 곳을 누르면 모두 출렁 */
let JIG={}, FX=[null,null,null,null,null], view={rx:-0.1,ry:0.25}, drag=null, lastParts=[], lastScale=1, lastT=0;
function jigOf(k,now){
  const j=JIG[k]; if(!j) return 0;
  const tt=(now-j.t)/1000; if(tt>4){ delete JIG[k]; return 0; } if(tt<0) return 0;
  return j.a*0.3*E.CARD.SQUISH*Math.exp(-tt*3)*Math.sin(tt*15);
}
function pokeMeta(hit,now){
  const reach=Math.max(hit.r*5,90*lastScale);
  lastParts.forEach(o=>{
    const d=Math.hypot(o.x-hit.x,o.y-hit.y); if(d>reach) return;
    JIG[o.k]={ t: now+(o===hit?0:d/lastScale*1.4), a: o===hit?1:0.55*(1-d/reach) };
  });
}
function pokeDrop(k,local,strength){ FX[k]={ hit:local, hitT:0, amp:strength, sq:strength, sqT:0 }; }
function pokeAll(){ QS.forEach((_,k)=>setTimeout(()=>pokeDrop(k,[(Math.random()-0.5)*0.8,0.3+Math.random()*0.4,0.45],0.8),k*110)); }
function toCard(e){
  const r=viz.getBoundingClientRect();
  return [(e.clientX-r.left)*(cv.lab.width/r.width), (e.clientY-r.top)*(cv.lab.height/r.height)];
}
function hitTest(x,y,S){
  let hit=null, best=1e9;
  lastParts.forEach(p=>{ const R=p.r*(S.theme==='shape'?E.dropRadius(p.k):1); const d=Math.hypot(x-p.x,y-p.y)/R; if(d<1.05 && d<best){ best=d; hit=p; } });
  return hit;
}
viz.addEventListener('pointerdown',e=>{
  const [x,y]=toCard(e), [S]=activeState();
  const hit=hitTest(x,y,S);
  if(!hit){ startFlip(e); return; }   // 빈 곳을 좌우로 끌면 카드가 뒤집혀요 (모든 페이지)
  drag={ id:e.pointerId, x0:e.clientX, y0:e.clientY, lx:e.clientX, ly:e.clientY, hit, moved:0, grab: hit?[x-hit.x,y-hit.y]:null, cx:x, cy:y };
  try{ viz.setPointerCapture(e.pointerId); }catch(_){}
});
viz.addEventListener('pointermove',e=>{
  if(!drag || e.pointerId!==drag.id) return;
  const dx=e.clientX-drag.lx, dy=e.clientY-drag.ly; drag.moved+=Math.abs(dx)+Math.abs(dy);
  const [S,B]=activeState();
  if(drag.moved>6){
    viz.classList.add('grabbing');
    if(!drag.hit && S.theme==='shape'){
      S.yaw+=dx*0.01; S.pitch=clamp(S.pitch+dy*0.01,-1.3,1.3);
    } else if(drag.hit){
      const [x,y]=toCard(e), W=cv.lab.width, k=drag.hit.k, home=E.homeOf(S,B[k],k,performance.now()/1000);
      S.off[k]=[ clamp((x-drag.grab[0])/W-home[0],-1,1), clamp((y-drag.grab[1])/W-home[1],-1.5,1.5) ];
    }
  }
  drag.lx=e.clientX; drag.ly=e.clientY;
});
function endDrag(e){
  if(!drag || e.pointerId!==drag.id) return;
  const [S]=activeState();
  if(drag.moved<=6){
    if(current==='ask' && drag.hit) setDialSel(drag.hit.k);
    if(S.theme==='shape'){
      if(drag.hit) pokeDrop(drag.hit.k, E.dropLocalHit(drag.hit,drag.cx,drag.cy,lastT,view,FX[drag.hit.k]), 1.0);
      else pokeAll();
    } else if(drag.hit) pokeMeta(drag.hit,performance.now());
  }
  drag=null; viz.classList.remove('grabbing');
  try{ viz.releasePointerCapture(e.pointerId); }catch(_){}
}
viz.addEventListener('pointerup',endDrag);
viz.addEventListener('pointercancel',endDrag);


/* ================= 카드 위 속성 라벨 (입자를 눌러 선택) ================= */
const LAB_EN=['Autonomy','Possibility','Detachment','Permission','Protection'];
let dialSel=-1; const labPos=[null,null,null,null,null];
const dialSlider=document.getElementById('dialSlider'), plabsEl=document.getElementById('plabs');
function buildDial(){
  plabsEl.innerHTML=LAB_EN.map((n,k)=>`<span class="plab" data-k="${k}">${n}</span>`).join('');
  plabsEl.querySelectorAll('.plab').forEach(el=>el.addEventListener('pointerdown',e=>{
    e.stopPropagation(); const k=+el.dataset.k; setDialSel(k); pokeK(k);
  }));
  dialSlider.addEventListener('input',()=>{ st.q[dialSel]=+dialSlider.value; paintSlider(); });
}
function pokeK(k){   // 선택하면서 출렁
  const p=lastParts.find(o=>o.k===k); if(!p) return;
  if(st.theme==='shape') pokeDrop(k,[(Math.random()-0.5)*0.6,0.35,0.45],1.0); else pokeMeta(p,performance.now());
}
function paintSlider(){
  const v=QS[dialSel]; dialSlider.style.setProperty('--p',dialSlider.value+'%');
  dialSlider.style.setProperty('--c',v.ui); dialSlider.style.setProperty('--c0',v.hex+'40');
}
function updateDialText(){ if(dialSel>=0) document.getElementById('dialQ').textContent=QS[dialSel].q.replace(/^지금 나는/,whoPrefix()); }
function setDialSel(k,force){
  if(k===dialSel && !force) return;
  dialSel=k; const q=document.getElementById('dialQ'), pill=document.getElementById('askPill');
  q.style.opacity=0; pill.style.opacity=0;
  setTimeout(()=>{ updateDialText(); pill.textContent=LAB_EN[k]; q.style.opacity=1; pill.style.opacity=1; },force?0:140);
  dialSlider.value=st.q[k]; paintSlider();
  plabsEl.querySelectorAll('.plab').forEach(el=>el.classList.toggle('on',+el.dataset.k===k));
}
function updateLabels(){   // 라벨이 각 입자의 중심을 따라다녀요 (입자 바깥쪽으로 간격을 두고)
  const host=document.getElementById('splitL').getBoundingClientRect(), r=viz.getBoundingClientRect();
  if(!r.width) return;
  const s=r.width/cv.lab.width, ccx=r.width/2, ccy=r.height/2;
  lastParts.forEach(p=>{
    const el=plabsEl.children[p.k]; if(!el) return;
    const R=p.r*(st.theme==='shape'?E.dropRadius(p.k):1)*s;
    let px=p.x*s, py=p.y*s, dx=px-ccx, dy=py-ccy, d=Math.hypot(dx,dy);
    if(d<1){ dx=-1; dy=0; d=1; }
    const ux=dx/d, uy=dy/d, ext=Math.abs(ux)*el.offsetWidth/2+Math.abs(uy)*el.offsetHeight/2, gap=R+ext+16*r.width/(670/1.48);
    const tx=r.left-host.left+px+ux*gap, ty=r.top-host.top+py+uy*gap;
    const o=labPos[p.k]||(labPos[p.k]=[tx,ty]); o[0]+=(tx-o[0])*0.18; o[1]+=(ty-o[1])*0.18;
    el.style.transform=`translate(${o[0].toFixed(1)}px,${o[1].toFixed(1)}px) translate(-50%,-50%)`;
  });
}
/* ================= 테마 미리보기 카드 ================= */
let themeChosen=false;
const TP=[...document.querySelectorAll('.tpick')].map(el=>{
  const gl=el.querySelector('.tc-gl'), sh=el.querySelector('.tc-sh');
  return { el, theme:el.dataset.theme, gl, sh, ctx:sh.getContext('2d'), r: el.dataset.theme==='metaball' ? E.makeMetaGL(gl) : E.makeDropGL(gl) };
});
TP.forEach(t=>t.el.querySelector('.tcard').style.background=E.BG_CSS);
const pview={rx:-0.1, ry:0.25};
function drawThemePreviews(now){
  const t=(now/1000)%600, q=[0,1,2,3,4].map(i=>45+Math.sin(t*0.3+i*1.7)*35);
  const pst=Object.assign({},st,{ q, off:[[0,0],[0,0],[0,0],[0,0],[0,0]], yaw:0.25, pitch:-0.1 });
  TP.forEach(tp=>{
    const card=tp.el.querySelector('.tcard'), w=card.clientWidth||300, dpr=Math.min(window.devicePixelRatio||1,2);
    const W=Math.round(w*dpr), H=Math.round(W*E.CARD.RATIO);
    for(const c of [tp.gl,tp.sh]) if(c.width!==W||c.height!==H){ c.width=W; c.height=H; }
    const parts=E.particles(pst,base,t,W);
    tp.ctx.clearRect(0,0,W,H);
    if(tp.theme==='metaball'){ if(tp.r) tp.r(parts); else E.drawMetaFallback(tp.ctx,parts); }
    else { E.drawDropShadows(tp.ctx,parts,t,pview,null); if(tp.r) tp.r(parts,t,pview,null); else E.drawShapesFlat(tp.ctx,parts); }
  });
}

/* ================= 그리기 루프 ================= */
function fitBox(el,stage){
  const w=Math.max(10,Math.min(stage.clientWidth,stage.clientHeight/E.CARD.RATIO));
  el.style.width=w+'px'; el.style.height=(w*E.CARD.RATIO)+'px';
  return w;
}
let prevNow=0;
function drawLive(S,B,now,withLabels){
  const t=(now/1000)%600, dt=Math.min(0.05,Math.max(0,(now-prevNow)/1000)); prevNow=now; lastT=t;
  const w=fitBox(viz,viz.parentElement), dpr=Math.min(window.devicePixelRatio||1,2);
  viz.style.setProperty('--cw',w+'px');
  const W=Math.round(w*dpr), H=Math.round(W*E.CARD.RATIO);
  for(const c of Object.values(cv)) if(c.width!==W||c.height!==H){ c.width=W; c.height=H; }
  lastScale=W/w;
  const parts=E.particles(S,B,t,W,k=>jigOf(k,now));
  lastParts=parts;
  ctxSh.clearRect(0,0,W,H);
  const meta=S.theme==='metaball';
  cv.meta.style.display=meta&&metaR?'block':'none';
  cv.drop.style.display=!meta&&dropR?'block':'none';
  if(meta){ if(metaR) metaR(parts); else E.drawMetaFallback(ctxSh,parts); }
  else {
    view.rx+=(S.pitch-view.rx)*0.12; view.ry+=(S.yaw-view.ry)*0.12;
    FX.forEach(f=>{ if(f){ f.hitT+=dt; f.sqT+=dt; } });
    E.drawDropShadows(ctxSh,parts,t,view,FX);
    if(dropR) dropR(parts,t,view,FX); else E.drawShapesFlat(ctxSh,parts);
  }
  ctxLab.clearRect(0,0,W,H);
  if(withLabels && current!=='ask' && current!=='time' && current!=='result') E.drawLabels(ctxLab,W,H,S,{ headline:false, who: whoPrefix(), placeholder: current==='time' ? '○○하는 시간' : '' });
}
function loop(now){
  if(current==='intro') {
    updateTilt(now);
    demo.q=[0,1,2,3,4].map(i=>50+Math.sin(now/1000*0.3+i*1.7)*48);
    drawLive(demo,demoBase,now,false);
  } else if(current==='theme'){
    drawThemePreviews(now); updateDate();
    if((now-lastInput)/1000>CONFIG.IDLE_SEC){ newSession(); show('intro'); }
  } else if(current==='ask'||current==='time'){
    drawLive(st,base,now,true);
    updateFlip();
    if(current==='ask'){ updateLabels(); updateDate(); }
    if(current==='time') updateDate();
    if((now-lastInput)/1000>CONFIG.IDLE_SEC){ newSession(); show('intro'); }
  } else if(current==='result'){
    drawLive(st,base,now,true); updateFlip(); updateDate();
    const left=Math.ceil(CONFIG.IDLE_RESULT_SEC-(now-lastInput)/1000);
    $('#idleNote').textContent=`${Math.max(0,left)}초 후 처음 화면으로 돌아가요`;
    if(left<=0){ newSession(); show('intro'); }
  }
  requestAnimationFrame(loop);
}

/* About 페이지로 갈 때: 자체 탭에서 열려 있으면 먼저 페이드아웃 */
document.querySelectorAll('.topnav a[href^="https://"]').forEach(a=>a.addEventListener('click',e=>{
  if(window.top!==window) return;
  e.preventDefault(); document.body.classList.add('leaving');
  setTimeout(()=>{ location.href=a.href; },480);
}));


/* ================= 첫 화면 카드: 위에서 내려와 자리 잡기 · 뒤집기 · 안내 ================= */
const tiltEl=document.getElementById('tilt'), glareEl=document.getElementById('glare'), backEl=document.getElementById('cardBack'), guideEl=document.getElementById('guide'), introEl=document.getElementById('intro');
const DROP_SEC=1.3;          // 내려오는 데 걸리는 시간
const EDGE='0 1px 0 #DCE5E5, 0 2px 0 #CFD9DE, 0 3px 0 #C4CFD8';
let introStart=-1, flipCur=0, flipTarget=0, flipDrag=null, guideDone=false;
function easeOutBack(p){ const c=1.15; return 1+(c+1)*Math.pow(p-1,3)+c*Math.pow(p-1,2); }
let pageSpin=-1, spinDone=0;
const PAGE_SPIN_SEC=1.1;   // 페이지 넘어갈 때 카드 한 바퀴 도는 시간(초)
function resetIntro(){ introStart=-1; flipCur=flipTarget=0; flipDrag=null; guideDone=false; guideEl.classList.remove('show'); }
/* 카드 뒤집기: 빈 곳(앞면) 또는 뒷면을 좌우로 끌기 */
function startFlip(e){ flipDrag={ id:e.pointerId, x0:e.clientX, y0:e.clientY, a0:flipTarget, lx:e.clientX, t:performance.now(), vx:0, viz:e.currentTarget===viz }; }
backEl.addEventListener('pointerdown',startFlip);
document.querySelectorAll('.card-back.fb').forEach(el=>{ el.innerHTML=backEl.innerHTML; el.addEventListener('pointerdown',startFlip); });
document.getElementById('resBack').addEventListener('pointerdown',startFlip);
/* 빛: 카드가 돌아간 각도에 따라 하이라이트가 카드 위를 가로질러 움직여요 (고정된 광원이 비치는 느낌) */
function applyLight(front, back, rotY, rotX, boost){
  const s=Math.sin(rotY*Math.PI/180), turn=Math.abs(s);
  const x=50-s*80, y=34-rotX*1.5;                 // 앞면 기준 하이라이트 위치
  const g=(x,a)=>`radial-gradient(ellipse 75% 60% at ${x.toFixed(1)}% ${y.toFixed(1)}%, rgba(255,255,255,${a}) 0%, rgba(255,255,255,0) 70%),`+
    `linear-gradient(${(100+s*25).toFixed(1)}deg, rgba(255,255,255,0) ${(x-30).toFixed(1)}%, rgba(255,255,255,${(a*.55).toFixed(2)}) ${x.toFixed(1)}%, rgba(255,255,255,0) ${(x+30).toFixed(1)}%)`;
  const op=Math.min(1, turn*1.7+boost).toFixed(2);
  if(front){ front.style.background=g(x,.75); front.style.opacity=op; }
  if(back){ back.style.background=g(100-x,.85); back.style.opacity=op; }   // 뒷면은 좌우가 뒤집혀 있어요
}
function updateFlip(){
  const scr=document.getElementById(current), f=scr && scr.querySelector('.flip3d'); if(!f) return;
  flipCur = flipDrag ? flipTarget : flipCur+(flipTarget-flipCur)*0.14;
  if(!flipDrag && Math.abs(flipTarget-flipCur)<0.02) flipCur=flipTarget;
  let pre='', ry0=0, rx0=0, rz0=0, boost=0;
  if(current!=='result' && pageSpin>0){   // 페이지 진입: 360° 한 바퀴 (천천히 시작해서 천천히 멈춤)
    const p=Math.min(1,(performance.now()-pageSpin)/(PAGE_SPIN_SEC*1000)), e=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
    ry0=360*e-360; if(p>=1){ pageSpin=-1; spinDone=performance.now(); }
  }
  if(current==='result'){   // 첫 화면처럼 위에서 떨어지며 한 바퀴 → 가운데 정착 → 왼쪽으로 이동
    const now=performance.now(); if(resStart<0) resStart=now;
    const t=(now-resStart)/1000, p=Math.min(1,t/DROP_SEC), k=1-easeOutBack(p);
    ry0=28*k-360+360*(1-Math.pow(1-p,3)); rx0=22*k; rz0=-16*k; boost=0.9*k*k;
    pre=`translateY(${(-115*k).toFixed(2)}vh) rotateX(${rx0.toFixed(2)}deg) `;
    scr.classList.toggle('landed',p>=1);
    if(t>DROP_SEC+2.1) scr.classList.add('split');
    if(t>DROP_SEC+3.2 && !resGuideDone) $('#resGuide').classList.add('show');
  }
  f.style.transform=`${pre}rotateY(${(ry0+flipCur).toFixed(2)}deg) rotateZ(${rz0.toFixed(2)}deg)`;
  const a=(((ry0+flipCur)%360)+360)%360; scr.classList.toggle('flipped',a>90&&a<270);
  const card = viz;
  const w=card.offsetWidth, h=card.offsetHeight, back=f.querySelector('.card-back'), gl=f.querySelector('.glare');
  back.style.width=w+'px'; back.style.height=h+'px'; back.style.setProperty('--cw',w+'px');
  if(gl.classList.contains('fit')){ gl.style.width=w+'px'; gl.style.height=h+'px'; }
  applyLight(gl, back.querySelector('.bglare'), ry0+flipCur, rx0, boost);
  if(current==='ask'){   // 도는 동안엔 라벨 없이 → 다 돈 뒤 0.4초 동안 나타나요
    const fadeIn = pageSpin>0 ? 0 : Math.min(1,(performance.now()-spinDone)/400);
    plabsEl.style.opacity=(fadeIn*Math.pow(Math.max(0,Math.cos(flipCur*Math.PI/180)),3)).toFixed(2);
  }
}
window.addEventListener('pointermove',e=>{
  if(!flipDrag || e.pointerId!==flipDrag.id) return;
  const now=performance.now();
  flipTarget=flipDrag.a0+(e.clientX-flipDrag.x0)*0.55;
  flipDrag.vx=(e.clientX-flipDrag.lx)/Math.max(1,now-flipDrag.t); flipDrag.lx=e.clientX; flipDrag.t=now;
});
function endFlip(e){
  if(!flipDrag || e.pointerId!==flipDrag.id) return;
  if(flipDrag.viz && Math.hypot(e.clientX-flipDrag.x0,e.clientY-flipDrag.y0)<6 && (current==='ask'||current==='time') && st.theme==='shape') pokeAll();
  let a=flipTarget; if(Math.abs(flipDrag.vx)>0.45) a+=Math.sign(flipDrag.vx)*90;   // 휙 넘기면 한 번 더 넘어가요
  flipTarget=Math.round(a/180)*180; flipDrag=null;
}
window.addEventListener('pointerup',endFlip); window.addEventListener('pointercancel',endFlip);
/* 안내는 화면을 한 번 누르면 사라져요 */
window.addEventListener('pointerdown',()=>{ if(current==='intro' && guideEl.classList.contains('show')){ guideDone=true; guideEl.classList.remove('show'); } },true);
let resGuideDone=false;
window.addEventListener('pointerdown',e=>{ if(current==='result' && e.target.closest && e.target.closest('.flip3d')){ resGuideDone=true; $('#resGuide').classList.remove('show'); } },true);
function updateDate(){
  const d=new Date(), DOW=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'], p2=n=>String(n).padStart(2,'0');
  const html=`${p2(d.getMonth()+1)}.${p2(d.getDate())}. ${DOW[d.getDay()]}<br>${p2(d.getHours())} : ${p2(d.getMinutes())}`;
  const el=document.getElementById('ifDate'); if(el.innerHTML!==html) el.innerHTML=html;
  document.querySelectorAll('[data-date]').forEach(d=>{ if(d.innerHTML!==html) d.innerHTML=html; });
  const ask=`${p2(d.getMonth()+1)}.${p2(d.getDate())}. ${DOW[d.getDay()]}<br>${p2(d.getHours())} : ${p2(d.getMinutes())}`;
  document.querySelectorAll('[data-date-ask]').forEach(d=>{ if(d.innerHTML!==ask) d.innerHTML=ask; });
}
function updateTilt(now){
  if(introStart<0) introStart=now;
  const t=(now-introStart)/1000, p=Math.min(1,t/DROP_SEC), e=easeOutBack(p), k=1-e;
  // 떨어지면서 살짝 비틀어 돌다가 반듯하게 내려앉아요
  const spin=360*(1-Math.pow(1-p,3));            // 내려오면서 카드가 한 바퀴 뒤집혀요
  const y=-115*k, rx=22*k, ry=28*k-360+spin, rz=-16*k;
  flipCur = flipDrag ? flipTarget : flipCur+(flipTarget-flipCur)*0.14;
  tiltEl.style.transform=`translateY(${y.toFixed(2)}vh) rotateX(${rx.toFixed(2)}deg) rotateY(${(ry+flipCur).toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg)`;
  const a=(((ry+flipCur)%360)+360)%360, back=a>90&&a<270;
  introEl.classList.toggle('flipped',back);
  backEl.style.width=viz.style.width; backEl.style.height=viz.style.height;
  backEl.style.setProperty('--cw',viz.style.width);
  applyLight(glareEl, backEl.querySelector('.bglare'), ry+flipCur, rx, 0.9*k*k);
  const landed=p>=1; introEl.classList.toggle('landed',landed);
  if(landed && !guideDone && t>DROP_SEC+0.25) guideEl.classList.add('show');
  const sh=Math.max(0,Math.min(1,p*1.4));
  viz.style.boxShadow='';
  updateDate();
}

/* ================= 시작 ================= */
buildUI(); newSession(); show('intro');
['pointerdown','input','keydown'].forEach(ev=>window.addEventListener(ev,()=>{ lastInput=performance.now(); },true));
window.addEventListener('contextmenu',e=>e.preventDefault());
E.fontsReady();
requestAnimationFrame(loop);
