/* ================= 설정 ================= */
const CONFIG = {
  // QR이 가리킬 카드 페이지 주소. 비워두면 이 페이지 옆의 card.html을 써요.
  SHARE_URL: '',
  IDLE_RESULT_SEC: 60,
  IDLE_SEC: 120,
  START_LEVEL: 20,   // 처음 슬라이더 위치 (0 = 완전히 그래요 · 100 = 전혀 아니에요) → 카드에는 80%
};
// Step 2 예시 문구 ('지금 ○○은' 뒤에 붙어요)
const PHRASES = ['집중해서 일하는 시간', '여유롭게 티타임하는 시간', '친구를 만나는 시간', '혼자만의 휴식 시간'];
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
  document.querySelectorAll('#questions .q-text').forEach((el,i)=>el.textContent=QS[i].q.replace(/^지금 나는/,who));
}

function newSession(){
  st=E.newState(); st.q=st.q.map(()=>CONFIG.START_LEVEL); base=E.buildBase(st.seed);
  JIG={}; FX=[null,null,null,null,null]; view={rx:st.pitch, ry:st.yaw};
  document.querySelectorAll('#questions input').forEach((el,i)=>{ el.value=CONFIG.START_LEVEL; syncSlider(el,i); });
  document.querySelectorAll('#themeSeg button').forEach(b=>b.classList.toggle('on',b.dataset.theme==='metaball'));
  $('#nameInput').value=''; $('#startBtn').disabled=true;
  $('#timeText').value=''; syncText(); applyName(); updateHints();
}
function show(id){
  if(document.activeElement && document.activeElement.blur) document.activeElement.blur();
  document.querySelectorAll('.screen').forEach(s=>s.classList.toggle('on',s.id===id));
  const slot=document.querySelector(`#${id} [data-viz]`);
  if(slot && viz.parentElement!==slot) slot.appendChild(viz);
  current=id; lastInput=performance.now(); JIG={};
}
function syncSlider(el,i){ st.q[i]=+el.value; el.style.setProperty('--p',el.value+'%'); }
function syncText(){
  const v=$('#timeText').value;
  st.text = v.trim() ? `${whoPrefix()} ${v.trim()}` : '';
  $('#textCount').textContent=`${[...v].length} / 16`;
  $('#finishBtn').disabled=!v.trim();
  document.querySelectorAll('.time').forEach(b=>b.classList.toggle('on',b.textContent===v.trim()));
}
function updateHints(){
  const h = st && st.theme==='shape' ? '도형을 끌어서 옮기고 톡 눌러보세요 · 빈 곳을 드래그하면 돌아가요' : '입자를 끌어서 옮기거나 톡 눌러보세요';
  document.querySelectorAll('[data-hint]').forEach(el=>el.textContent=h);
}
function buildUI(){
  const dotBg=v=>v.hex;
  $('#questions').innerHTML=QS.map((v,i)=>`
    <div class="q">
      <div class="q-head"><i class="dot" style="background:${dotBg(v)}"></i><span class="q-text">${v.q}</span></div>
      <div class="q-row"><span>완전히 그래요</span><input type="range" min="0" max="100" step="1" value="${CONFIG.START_LEVEL}" data-i="${i}" style="--c:${v.ui}" aria-label="${v.q}"><span>전혀 아니에요</span></div>
    </div>`).join('');
  document.querySelectorAll('#questions input').forEach(el=>el.addEventListener('input',()=>syncSlider(el,+el.dataset.i)));
  $('#times').innerHTML=PHRASES.map(t=>`<button class="time">${t}</button>`).join('');
  document.querySelectorAll('.time').forEach(b=>b.addEventListener('click',()=>{ $('#timeText').value=b.textContent; syncText(); }));
  $('#timeText').addEventListener('input',syncText);
  $('#timeText').addEventListener('keydown',e=>{ if(e.key==='Enter' && !$('#finishBtn').disabled) showResult(); });
  // 이름
  const startOK=()=>!!$('#nameInput').value.trim();
  $('#nameInput').addEventListener('input',()=>{ $('#startBtn').disabled=!startOK(); });
  const start=()=>{ if(!startOK()) return; st.name=$('#nameInput').value.trim(); applyName(); syncText(); show('ask'); };
  $('#startBtn').addEventListener('click',start);
  $('#nameInput').addEventListener('keydown',e=>{ if(e.key==='Enter') start(); });
  document.querySelectorAll('#themeSeg button').forEach(b=>b.addEventListener('click',()=>{
    const was=st.theme; st.theme=b.dataset.theme; JIG={};
    document.querySelectorAll('#themeSeg button').forEach(x=>x.classList.toggle('on',x===b));
    updateHints();
    if(st.theme==='shape' && was!=='shape') setTimeout(pokeAll,350);
  }));
  document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>show(b.dataset.go)));
  $('#finishBtn').addEventListener('click',showResult);
  $('#restartBtn').addEventListener('click',()=>{ newSession(); show('intro'); });
}

/* ================= 결과 + QR ================= */
function shareURL(){
  const baseURL = CONFIG.SHARE_URL || new URL('card.html', location.href.split('#')[0]).href;
  return baseURL + '#' + E.encode(st);
}
async function showResult(){
  syncText(); st.t=lastT%600;
  show('result');
  const img=$('#resultImg'); img.classList.remove('show');
  const c=await E.renderCard(st,1080);
  img.src=c.toDataURL('image/png');
  fitBox(img,img.parentElement);
  requestAnimationFrame(()=>img.classList.add('show'));
  const url=shareURL(), box=$('#qr'); box.innerHTML='';
  if(window.QRCode){
    new QRCode(box,{ text:url, width:320, height:320, colorDark:'#23262E', colorLight:'#ffffff', correctLevel:QRCode.CorrectLevel.L });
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
      S.off[k]=[ clamp((x-drag.grab[0])/W-home[0],-0.6,0.6), clamp((y-drag.grab[1])/W-home[1],-0.6,0.6) ];
    }
  }
  drag.lx=e.clientX; drag.ly=e.clientY;
});
function endDrag(e){
  if(!drag || e.pointerId!==drag.id) return;
  const [S]=activeState();
  if(drag.moved<=6){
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
  if(withLabels) E.drawLabels(ctxLab,W,H,S,{ headline:false, who: whoPrefix(), placeholder: current==='time' ? '○○하는 시간' : '' });
}
function loop(now){
  if(current==='intro') {
    demo.q=[0,1,2,3,4].map(i=>50+Math.sin(now/1000*0.3+i*1.7)*48);
    drawLive(demo,demoBase,now,false);
  } else if(current==='ask'||current==='time'){
    drawLive(st,base,now,true);
    if((now-lastInput)/1000>CONFIG.IDLE_SEC){ newSession(); show('intro'); }
  } else if(current==='result'){
    const img=$('#resultImg'); fitBox(img,img.parentElement);
    const left=Math.ceil(CONFIG.IDLE_RESULT_SEC-(now-lastInput)/1000);
    $('#idleNote').textContent=`${Math.max(0,left)}초 후 처음 화면으로 돌아가요`;
    if(left<=0){ newSession(); show('intro'); }
  }
  requestAnimationFrame(loop);
}

/* About 페이지로 갈 때: 자체 탭에서 열려 있으면 먼저 페이드아웃 */
document.querySelectorAll('.topnav a[href^="index.html"]').forEach(a=>a.addEventListener('click',e=>{
  if(window.top!==window) return;
  e.preventDefault(); document.body.classList.add('leaving');
  setTimeout(()=>{ location.href=a.href; },480);
}));

/* ================= 시작 ================= */
buildUI(); newSession(); show('intro');
['pointerdown','input','keydown'].forEach(ev=>window.addEventListener(ev,()=>{ lastInput=performance.now(); },true));
window.addEventListener('contextmenu',e=>e.preventDefault());
E.fontsReady();
requestAnimationFrame(loop);
