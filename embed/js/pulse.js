(function(){
  var E=window.EeroCard, viz=document.getElementById('viz'), sh=document.getElementById('sh'), meta=document.getElementById('meta');
  var R=E.CARD.RATIO; viz.style.width=(96/R)+'vh';
  var ctx=sh.getContext('2d'), metaR=E.makeMetaGL(meta), demo=E.newState(4242), base=E.buildBase(demo.seed);
  if(!metaR) meta.style.display='none';
  function loop(now){
    var dpr=Math.min(window.devicePixelRatio||1,2), W=Math.round(viz.clientWidth*dpr), H=Math.round(W*R);
    [sh,meta].forEach(function(c){ if(c.width!==W||c.height!==H){c.width=W;c.height=H;} });
    demo.q=[0,1,2,3,4].map(function(i){return 50+Math.sin(now/1000*0.3+i*1.7)*48;});
    var parts=E.particles(demo,base,(now/1000)%600,W,function(){return 0;});
    ctx.clearRect(0,0,W,H);
    if(metaR) metaR(parts); else E.drawMetaFallback(ctx,parts);
    requestAnimationFrame(loop);
  }
  E.fontsReady&&E.fontsReady();
  requestAnimationFrame(loop);
  addEventListener('wheel',function(e){try{parent.postMessage({eeroWheel:Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY},'*')}catch(_){}},{passive:true});
})();
