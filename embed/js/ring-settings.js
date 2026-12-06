(function(){
  function setIn(id,v){var i=document.getElementById(id);if(!i)return;i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}));i.dispatchEvent(new Event('change',{bubbles:true}));}
  function init(){setIn('bgHex','#EEF5FC');[['merge',10],['soft',0],['size',34],['thick',30],['dens',45],['tilt',15],['contrast',75],['v0',38],['v1',38],['v2',38],['v3',38],['v4',38]].forEach(function(p){setIn(p[0],p[1])});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
  setTimeout(init,60);
  // redraw the axis once Articulat has loaded
  if(document.fonts){var rz=function(){dispatchEvent(new Event('resize'))};document.fonts.ready.then(rz);Promise.all(['500 11px articulat-cf','500 12px articulat-cf','500 10px articulat-cf','500 11px "Instrument Sans"'].map(function(f){return document.fonts.load(f).catch(function(){})})).then(rz);}
  setTimeout(function(){dispatchEvent(new Event('resize'))},1500);
  addEventListener('wheel',function(e){try{parent.postMessage({eeroWheel:Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY},'*')}catch(_){}},{passive:true});
  ['pointerdown','pointermove'].forEach(function(t){addEventListener(t,function(){try{parent.postMessage({eeroAct:1},'*')}catch(_){}},{passive:true})});
  addEventListener('keydown',function(e){try{parent.postMessage({eeroKey:e.key},'*')}catch(_){}});
})();
