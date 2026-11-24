(async function(){
  const st=EeroCard.decode(location.hash);
  if(!st){ document.body.innerHTML='<p class="empty">카드 정보를 찾지 못했어요.<br>전시장의 QR을 다시 스캔해 주세요.</p>'; return; }
  const img=document.getElementById('cardImg'), save=document.getElementById('save'), hint=document.getElementById('hint');
  const tPng=document.getElementById('tPng'), tGif=document.getElementById('tGif');
  let pngURL=null, gifURL=null, making=false;
  const c=await EeroCard.renderCard(st,1080);
  c.toBlob(b=>{ pngURL=URL.createObjectURL(b); showPng(); },'image/png');
  function showPng(){
    tPng.classList.add('on'); tGif.classList.remove('on');
    if(pngURL){ img.src=pngURL; save.href=pngURL; }
    save.download='eero-time-ownership.png'; save.textContent='이미지 저장하기'; save.classList.remove('busy');
  }
  async function showGif(){
    tGif.classList.add('on'); tPng.classList.remove('on');
    save.download='eero-time-ownership.gif';
    if(gifURL){ img.src=gifURL; save.href=gifURL; save.textContent='GIF 저장하기'; save.classList.remove('busy'); return; }
    if(making) return; making=true;
    save.removeAttribute('href'); save.classList.add('busy'); save.textContent='GIF 만드는 중… 0%';
    try{
      const blob=await EeroCard.makeCardGif(st,p=>{ if(tGif.classList.contains('on')) save.textContent=`GIF 만드는 중… ${Math.round(p*100)}%`; });
      gifURL=URL.createObjectURL(blob);
    }catch(e){ console.error(e); save.textContent='GIF를 만들지 못했어요'; making=false; return; }
    making=false;
    if(tGif.classList.contains('on')) showGif();
  }
  tPng.addEventListener('click',showPng);
  tGif.addEventListener('click',showGif);
})();
