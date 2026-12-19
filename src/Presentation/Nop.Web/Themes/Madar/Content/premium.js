(() => {
 const ar=document.documentElement.lang.startsWith('ar'), video=document.getElementById('madar-hero-video'), control=document.getElementById('madar-motion-toggle');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 document.documentElement.classList.add('madar-motion-ready');
 if(video&&control){
  const sync=()=>{const playing=!video.paused;control.textContent=ar?(playing?'إيقاف الحركة':'تشغيل الحركة'):(playing?'Pause motion':'Play motion');control.setAttribute('aria-label',ar?(playing?'إيقاف حركة الهيرو':'تشغيل حركة الهيرو'):(playing?'Pause hero motion':'Play hero motion'));control.setAttribute('aria-pressed',String(playing))};
  const play=async()=>{if(!video.querySelector('source').src){video.querySelector('source').src=video.querySelector('source').dataset.src;video.load()}try{await video.play()}catch{}sync()};
  control.addEventListener('click',()=>{if(video.paused)play();else{video.pause();sync()}});video.addEventListener('pause',sync);video.addEventListener('play',sync);
  if(!reduced.matches&&!navigator.connection?.saveData)play();
  reduced.addEventListener('change',()=>{if(reduced.matches){video.pause();sync()}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){video.pause();sync()}});
 }
 document.querySelectorAll('.madar-copy-code').forEach(button=>button.addEventListener('click',async()=>{
  const label=button.lastElementChild,original=ar?'نسخ الكود':'Copy code';
  try{await Promise.race([navigator.clipboard.writeText(button.dataset.code),new Promise((_,reject)=>setTimeout(()=>reject(new Error('clipboard unavailable')),1500))]);label.textContent=ar?'تم النسخ':'Copied';document.getElementById('madar-copy-status').textContent=(ar?'تم نسخ الكود ':'Code copied: ')+button.dataset.code;setTimeout(()=>label.textContent=original,2200)}catch{label.textContent=(ar?'الكود: ':'Code: ')+button.dataset.code;document.getElementById('madar-copy-status').textContent=label.textContent}
 }));
 const footer=document.querySelector('.madar-footer-v2'),footerMotion=document.getElementById('madar-footer-motion');
 if(footer&&footerMotion){
  const syncFooter=()=>{const paused=footer.dataset.motion==='paused';footerMotion.textContent=ar?(paused?'تشغيل حركة المسار':'إيقاف حركة المسار'):(paused?'Play route motion':'Pause route motion');footerMotion.setAttribute('aria-pressed',String(paused))};
  if(reduced.matches)footer.dataset.motion='paused';syncFooter();
  footerMotion.addEventListener('click',()=>{footer.dataset.motion=footer.dataset.motion==='paused'?'playing':'paused';syncFooter()});
  reduced.addEventListener('change',()=>{if(reduced.matches){footer.dataset.motion='paused';syncFooter()}});
 }
})();
