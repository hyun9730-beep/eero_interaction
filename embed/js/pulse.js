(function(){
  var E=window.EeroCard, viz=document.getElementById('viz'), sh=document.getElementById('sh'), meta=document.getElementById('meta');
  var REC=location.hash==='#rec', SP=location.hash==='#slow'?0.45:1, T0=performance.now();
  var R=E.CARD.RATIO, GEO={ox:0,oy:0,Wc:1};
  var ctx=sh.getContext('2d'), metaR=E.makeMetaGL(meta), demo=E.newState(4242), base=E.buildBase(demo.seed);
  if(!metaR) meta.style.display='none';
  // hand interaction (same as Feel your Time): drag a blob to move it, tap it to make it wobble
  var JIG={}, PARTS=[], dpr0=1, drag=null;
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function jig(k,now){var j=JIG[k];if(!j)return 0;var tt=(now-j.t)/1000;if(tt>4){delete JIG[k];return 0;}if(tt<0)return 0;return j.a*0.3*E.CARD.SQUISH*Math.exp(-tt*3)*Math.sin(tt*15);}
  function poke(hit,now){var reach=Math.max(hit.r*5,90*dpr0);PARTS.forEach(function(o){var d=Math.hypot(o.x-hit.x,o.y-hit.y);if(d>reach)return;JIG[o.k]={t:now+(o===hit?0:d/dpr0*1.4),a:o===hit?1:0.55*(1-d/reach)};});}
  function XY(e){var r=viz.getBoundingClientRect();return[(e.clientX-r.left)*(meta.width/r.width),(e.clientY-r.top)*(meta.height/r.height)];}
  function hitAt(x,y){var h=null,b=1e9;PARTS.forEach(function(p){var d=Math.hypot(x-p.x,y-p.y)/p.r;if(d<1.05&&d<b){b=d;h=p;}});return h;}
  if(!REC){
    viz.classList.add('touch');
    viz.addEventListener('pointerdown',function(e){var xy=XY(e),h=hitAt(xy[0],xy[1]);drag={id:e.pointerId,lx:e.clientX,ly:e.clientY,hit:h,moved:0,grab:h?[xy[0]-h.x,xy[1]-h.y]:null};try{viz.setPointerCapture(e.pointerId)}catch(_){}});
    viz.addEventListener('pointermove',function(e){
      if(!drag||e.pointerId!==drag.id)return;
      drag.moved+=Math.abs(e.clientX-drag.lx)+Math.abs(e.clientY-drag.ly);drag.lx=e.clientX;drag.ly=e.clientY;
      if(drag.moved>6&&drag.hit){viz.classList.add('grabbing');var xy=XY(e),k=drag.hit.k,home=E.homeOf(demo,base[k],k,(performance.now()/1000)%600);
        demo.off[k]=[clamp((xy[0]-drag.grab[0]-GEO.ox)/GEO.Wc-home[0],-0.6,0.6),clamp((xy[1]-drag.grab[1]-GEO.oy)/GEO.Wc-home[1],-0.6,0.6)];}
    });
    var end=function(e){if(!drag||e.pointerId!==drag.id)return;if(drag.moved<=6&&drag.hit)poke(drag.hit,performance.now());drag=null;viz.classList.remove('grabbing');try{viz.releasePointerCapture(e.pointerId)}catch(_){}};
    viz.addEventListener('pointerup',end);viz.addEventListener('pointercancel',end);
  }
  function loop(now){
    // canvas fills the whole frame so a dragged blob is never cut off; the graphic keeps its card size in the middle
    var dpr=Math.min(window.devicePixelRatio||1,2), W=Math.round(viz.clientWidth*dpr), H=Math.round(viz.clientHeight*dpr);
    var Wc=Math.min(H*0.96/R,W), ox=(W-Wc)/2, oy=(H-Wc*R)/2; GEO.ox=ox; GEO.oy=oy; GEO.Wc=Wc;
    [sh,meta].forEach(function(c){ if(c.width!==W||c.height!==H){c.width=W;c.height=H;} });
    if(REC){ // recovery page: all equal, then the blue (생산성 압박 자유) particle swells
      var tt=(now-T0)/1000, g=Math.min(1,Math.max(0,(tt-1.2)/1.6)); g=g<.5?4*g*g*g:1-Math.pow(-2*g+2,3)/2;
      demo.q=[30,30,30,30+62*g,30];
    } else demo.q=[0,1,2,3,4].map(function(i){return 50+Math.sin(now/1000*0.3*SP+i*1.7)*48;});
    dpr0=dpr;var parts=E.particles(demo,base,(now/1000*SP)%600,Wc,function(k){return jig(k,now);});parts.forEach(function(q){q.x+=ox;q.y+=oy;});PARTS=parts;
    ctx.clearRect(0,0,W,H);
    if(metaR) metaR(parts); else E.drawMetaFallback(ctx,parts);
    requestAnimationFrame(loop);
  }
  E.fontsReady&&E.fontsReady();
  requestAnimationFrame(loop);
  ['pointerdown','pointermove'].forEach(function(t){addEventListener(t,function(){try{parent.postMessage({eeroAct:1},'*')}catch(_){}},{passive:true})});
  addEventListener('wheel',function(e){try{parent.postMessage({eeroWheel:Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY},'*')}catch(_){}},{passive:true});
})();
