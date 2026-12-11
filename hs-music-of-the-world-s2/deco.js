/* header waveform + equalizer (decoration only) */
(function(){ const h=document.querySelector('header.top'); if(!h||h.querySelector('.wave')) return;
  function path(amp,f,ph){ let d='M0 35'; for(let x=0;x<=2400;x+=10){ d+=' L'+x+' '+(35+amp*Math.sin(x/f+ph)*Math.sin(x/(f*5.3))).toFixed(1); } return d; }
  h.insertAdjacentHTML('beforeend','<svg class="wave" viewBox="0 0 2400 70" preserveAspectRatio="none" aria-hidden="true"><g><path class="w1" d="'+path(16,38,0)+'"/></g><g class="b"><path class="w2" d="'+path(22,52,1.3)+'"/></g></svg><div class="eq" aria-hidden="true">'+Array.from({length:14},(_, i)=>'<i style="animation-delay:-'+(i*0.17%1.1).toFixed(2)+'s;animation-duration:'+(0.7+((i*37)%50)/100).toFixed(2)+'s"></i>').join('')+'</div>'); })();
/* hero photo, scroll reveal, floating notes */
(function(){ const b=document.body, h=document.querySelector('header.top');
  if(h&&b.dataset.hero){ h.style.setProperty('--hero','url("'+b.dataset.hero+'")'); if(b.dataset.heroCredit) h.insertAdjacentHTML('beforeend','<span class="herocredit">'+b.dataset.heroCredit+'</span>'); }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const n=document.createElement('div'); n.className='notes'; n.setAttribute('aria-hidden','true');
  for(let i=0;i<12;i++){ const e=document.createElement('i'); e.textContent=['♪','♫','♩','♬'][i%4]; e.style.left=(Math.random()*100)+'%'; e.style.fontSize=(16+Math.random()*22)+'px'; e.style.animationDuration=(18+Math.random()*16)+'s'; e.style.animationDelay=(-Math.random()*30)+'s'; n.appendChild(e); } b.prepend(n);
  const els=document.querySelectorAll('.act,.fig,.goals,.tutor,.key,.card,.listen,.track'); els.forEach(e=>e.classList.add('rv'));
  const io=new IntersectionObserver(es=>es.forEach(x=>{ if(x.isIntersecting){ x.target.classList.add('in'); io.unobserve(x.target);} }),{threshold:.08});
  els.forEach(e=>io.observe(e));
  document.addEventListener('tabshow',()=>setTimeout(()=>els.forEach(e=>{ const r=e.getBoundingClientRect(); if(r.top<innerHeight) e.classList.add('in'); }),30));
})();
