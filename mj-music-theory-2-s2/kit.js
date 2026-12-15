/* M/J Music Theory 2 spring sparkle (from the Music of the World pilot): shared lesson kit (tabs, autosave, checks, sound, read-aloud, PDF) */
const LID = document.body.dataset.lesson;
const tabs = [...document.querySelectorAll('section.tab')];
const nav = document.querySelector('nav.path');
tabs.forEach((t, i) => {
  const b = document.createElement('button');
  b.textContent = (i + 1) + '. ' + t.dataset.title;
  b.onclick = () => show(i);
  nav.appendChild(b);
});
function show(i) {
  tabs.forEach((t, j) => t.classList.toggle('on', j === i));
  [...nav.children].forEach((b, j) => b.classList.toggle('on', j === i));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  speechSynthesis && speechSynthesis.cancel();
  document.dispatchEvent(new CustomEvent('tabshow', { detail: i }));
}
/* ---------- step progress: a step is done when every activity on it has been tried and every box filled ---------- */
/* opening or leaving a step never counts; right or wrong does not matter (only math grades right/wrong) */
const STEPS = tabs.map((t, i) => ({ i, el: t, acts: [...t.querySelectorAll('.act')] })).filter(s => s.acts.length);
const touched = JSON.parse(localStorage.getItem(LID + ':touched') || '{}');
function actKey(a) { return tabs.indexOf(a.closest('section.tab')) + ':' + [...a.closest('section.tab').querySelectorAll('.act')].indexOf(a); }
/* a box also counts as filled when the student wrote in it by hand or added a photo (obl-pad.js) */
function inked(x) { try { return !!(window.OBL && OBL.pad && x.tagName === 'TEXTAREA' && OBL.pad.has('w-' + OBL.boxKey(x))); } catch (e) { return false; } }
function actDone(a) {
  if (a.dataset.done && window[a.dataset.done]) return !!window[a.dataset.done]();
  const rc = [...a.querySelectorAll('.rec:not([data-optional])')];
  if (rc.length && !rc.every(r => localStorage.getItem(LID + ':rec:' + r.dataset.rec))) return false;
  const ch = [...a.querySelectorAll('.choice[data-q]')], tx = [...a.querySelectorAll('textarea, input[type="text"]')];
  if (!ch.length && !tx.length) return rc.length ? true : !!touched[actKey(a)];
  return ch.every(c => localStorage.getItem(LID + ':q:' + c.dataset.q)) && tx.every(x => x.hasAttribute('data-optional') || x.value.trim() || inked(x));
}
function stepDone(s) { return s.acts.every(actDone); }
function stepLabel(s) { return 'Step ' + (s.i + 1) + ' · ' + s.el.dataset.title; }
STEPS.forEach(s => s.el.setAttribute('data-obl-skip', ''));   /* the light counts steps, not each box inside them */
function paint() {
  const done = STEPS.filter(stepDone);
  [...nav.children].forEach((b, j) => { const s = STEPS.find(x => x.i === j); b.classList.toggle('done', !!s && stepDone(s)); });
  document.querySelector('.progress .fill').style.width = (STEPS.length ? 100 * done.length / STEPS.length : 0) + '%';
  if (window.OBL) done.forEach(s => OBL.tracker.mark('step' + s.i));
}
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('.act');
  if (a && e.target.closest('button')) { touched[actKey(a)] = 1; localStorage.setItem(LID + ':touched', JSON.stringify(touched)); }
  const j = e.target.closest && e.target.closest('.obl-jump');
  if (j) { const m = j.textContent.match(/Step (\d+)/); if (m) { e.stopPropagation(); document.querySelector('.obl-light-p').hidden = true; show(+m[1] - 1); } }
  setTimeout(paint, 0);
}, true);
document.addEventListener('input', () => setTimeout(paint, 0));
document.addEventListener('obl:pad', () => setTimeout(paint, 0));
window.OBL_WORDS = { count: '<b>{done} of {n}</b> steps done', partsRow: 'Steps done', notDone: 'Steps to finish' };
window.addEventListener('DOMContentLoaded', () => { if (window.OBL) { STEPS.forEach(s => OBL.tracker.unit('step' + s.i, stepLabel(s), s.el)); paint(); } });
/* optional handwriting on every writing box (obl-pad.js): the steps carry data-obl-skip for the tracker, so lift it only while the pad attaches */
window.addEventListener('DOMContentLoaded', () => { if (!(window.OBL && OBL.pad && OBL.pad.scan)) return;
  STEPS.forEach(s => s.el.removeAttribute('data-obl-skip')); try { OBL.pad.scan(); } finally { STEPS.forEach(s => s.el.setAttribute('data-obl-skip', '')); }
  document.addEventListener('tabshow', () => window.dispatchEvent(new Event('resize'))); });
tabs.forEach((t, i) => {
  const n = t.querySelector('.next button');
  if (n) n.onclick = () => show(Math.min(i + 1, tabs.length - 1));
});
show(0); paint();

/* autosave typed answers */
document.querySelectorAll('[data-save]').forEach(el => {
  const k = LID + ':' + el.dataset.save;
  el.value = localStorage.getItem(k) || '';
  const s = document.createElement('div'); s.className = 'saved'; el.after(s);
  el.addEventListener('input', () => { localStorage.setItem(k, el.value); s.textContent = '● saved'; });
});

/* select checks: <div class="choice" data-q="id" data-ans="text" data-ok=".." data-no=".."> */
document.querySelectorAll('.choice[data-ans]').forEach(box => {
  const fb = document.createElement('div'); fb.className = 'fb'; box.after(fb);
  const k = LID + ':q:' + box.dataset.q;
  box.querySelectorAll('button').forEach(b => b.onclick = () => {
    const right = b.textContent.trim() === box.dataset.ans;
    box.querySelectorAll('button').forEach(x => x.classList.remove('right', 'wrong'));
    b.classList.add(right ? 'right' : 'wrong');
    fb.className = 'fb ' + (right ? 'ok' : 'no');
    fb.textContent = right ? (box.dataset.ok || 'Yes! Nice listening.') : (box.dataset.no || 'Not yet. Try another one.');
    const prev = JSON.parse(localStorage.getItem(k) || '{}');
    if (!prev.first) prev.first = right ? 'right first try' : 'needed another try';
    if (right) prev.got = b.textContent.trim();
    localStorage.setItem(k, JSON.stringify(prev));
    if (right) chime();
  });
});

/* ---------- sound (synthesized in the browser) ---------- */
let AC;
function ac() { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); return AC; }
function bow(freq, dur = 1.6, vol = .22) {
  const c = ac(), t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  o.type = 'sawtooth'; o2.type = 'sawtooth'; o.frequency.value = freq; o2.frequency.value = freq * 1.003;
  lfo.frequency.value = 5.5; lg.gain.value = freq * .006; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
  f.type = 'lowpass'; f.frequency.value = Math.min(4000, freq * 6); f.Q.value = 1.2;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .25); g.gain.setValueAtTime(vol, t + dur - .3); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(f); o2.connect(f); f.connect(g); g.connect(c.destination);
  [o, o2, lfo].forEach(x => { x.start(t); x.stop(t + dur + .05); });
}
function pluck(freq, vol = .5) { /* Karplus-Strong */
  const c = ac(), sr = c.sampleRate, len = Math.round(sr * 1.6), buf = c.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const N = Math.round(sr / freq); const ring = new Float32Array(N).map(() => Math.random() * 2 - 1);
  for (let i = 0; i < len; i++) { const j = i % N; const v = ring[j]; d[i] = v * vol; ring[j] = .996 * .5 * (v + ring[(j + 1) % N]); }
  const s = c.createBufferSource(); s.buffer = buf; s.connect(c.destination); s.start();
}
function click(acc) {
  const c = ac(), t = c.currentTime, o = c.createOscillator(), g = c.createGain();
  o.frequency.value = acc ? 1500 : 1000; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .08);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .1);
}
function chime() { try { [784, 988, 1175].forEach((f, i) => setTimeout(() => { const c = ac(), t = c.currentTime, o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(.12, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .5); }, i * 90)); } catch (e) { } }
const NOTE = { E2: 82.41, G2: 98, A2: 110, C3: 130.81, D3: 146.83, G3: 196, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46 };

/* ---------- read aloud (browser voice) ---------- */
function readTab() {
  const t = document.querySelector('section.tab.on');
  const txt = [...t.querySelectorAll('h2,h3,p,.bubble,li')].map(e => e.innerText).join('. ');
  speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(txt); u.rate = .92; speechSynthesis.speak(u);
}
document.getElementById('fs-btn').onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();

/* ---------- Ask the tutor: a letter-and-notes message tool on the left edge (scripted answers, never voiced) ---------- */
(function(){
  const QS = [...document.querySelectorAll('.ask .qs button[data-a]')].map(b => ({ q: b.textContent.trim(), a: b.dataset.a }));
  if (!QS.length) return;
  document.querySelectorAll('details.ask').forEach(d => d.hidden = true);
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c]));
  const tab = document.createElement('button');
  tab.className = 'mm-tab'; tab.type = 'button'; tab.setAttribute('aria-haspopup', 'dialog'); tab.setAttribute('data-ra-skip', '');
  tab.innerHTML = '<span class="mm-face" aria-hidden="true"></span><span class="mm-tl">Ask Dr.&nbsp;Cadence</span><span class="mm-ai">AI</span>';
  const box = document.createElement('section');
  box.className = 'mm-box'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Ask Dr. Cadence'); box.setAttribute('data-ra-skip', '');
  box.innerHTML = '<div class="mm-head"><span class="mm-face big" aria-hidden="true"></span><div><b>Dr. Cadence <span class="ai-badge">AI tutor</span></b><span>Pick a question.</span></div>' +
    '<button type="button" class="mm-x" aria-label="Close">&times;</button></div>' +
    '<div class="mm-thread" aria-live="polite"><div class="mm-msg her"><span class="mm-face sm" aria-hidden="true"></span><p>What are you wondering about?</p></div></div>' +
    '<div class="mm-ainote">Dr. Cadence is an AI tutor. His picture was made with AI, and the answers were written ahead of time for this lesson.</div>' +
    '<div class="mm-notes"><button type="button" class="mm-toggle" aria-expanded="true" aria-controls="mm-list"><span class="mm-lab">Your question notes</span><span class="mm-tw">Hide</span></button><div class="mm-list" id="mm-list">' + QS.map((x, i) => '<button type="button" class="mm-note" data-i="' + i + '" style="--r:' + ((i % 3) - 1) * 2 + 'deg">' + esc(x.q) + '</button>').join('') + '</div></div>';
  document.body.append(tab, box);
  const thread = box.querySelector('.mm-thread'), tog = box.querySelector('.mm-toggle'), list = box.querySelector('.mm-list');
  /* the question list folds away so it never covers the chat; it closes itself when a question is picked */
  function notes(o){ list.hidden = !o; tog.setAttribute('aria-expanded', o); tog.querySelector('.mm-tw').textContent = o ? 'Hide' : 'Show'; thread.scrollTop = thread.scrollHeight; }
  tog.onclick = () => notes(list.hidden);
  function open(o){ box.hidden = !o; tab.classList.toggle('on', o); tab.setAttribute('aria-expanded', o); if (o) ((!list.hidden && box.querySelector('.mm-note:not(.used)')) || tog).focus(); else tab.focus(); }
  tab.onclick = () => open(box.hidden);
  box.querySelector('.mm-x').onclick = () => open(false);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) open(false); });
  box.querySelectorAll('.mm-note').forEach(n => n.onclick = () => {
    const x = QS[+n.dataset.i]; n.classList.add('used'); n.disabled = true; notes(false); tog.focus();
    thread.insertAdjacentHTML('beforeend', '<div class="mm-msg me"><p>' + esc(x.q) + '</p></div>');
    const w = document.createElement('div'); w.className = 'mm-msg her typing'; w.innerHTML = '<span class="mm-face sm" aria-hidden="true"></span><p><i>&#9834;</i><i>&#9835;</i><i>&#9834;</i></p>';
    thread.append(w); thread.scrollTop = thread.scrollHeight;
    setTimeout(() => { w.classList.remove('typing'); w.querySelector('p').textContent = x.a; thread.scrollTop = thread.scrollHeight;
      if (![...box.querySelectorAll('.mm-note')].some(b => !b.disabled)) box.querySelector('.mm-lab').textContent = 'You asked every question.'; }, RM ? 0 : 1100);
  });
})();


/* ---------- recorded clips (ElevenLabs) ---------- */
let CUR=null,CURT=null;
function clip(name,max){ if(CUR){CUR.pause();clearTimeout(CURT);} const a=new Audio('audio/'+name+'.mp3'); CUR=a; a.play();
  if(max){ CURT=setTimeout(()=>{ let v=1; const f=setInterval(()=>{ v-=.1; if(v<=0){a.pause();clearInterval(f);} else a.volume=v; },30); },max*1000); } return a; }
function clipSeq(list,gap){ list.forEach(([n,m],i)=>setTimeout(()=>{ const a=new Audio('audio/'+n+'.mp3'); a.play(); setTimeout(()=>{let v=1;const f=setInterval(()=>{v-=.1;if(v<=0){a.pause();clearInterval(f);}else a.volume=v;},30);},m*1000); },i*gap)); }
document.querySelectorAll('.bubble[data-voice]').forEach(b=>{ const btn=document.createElement('button'); btn.className='btn ghost'; btn.style.cssText='font-size:14px;padding:4px 12px;margin-top:8px'; btn.textContent='▶ Hear Ms. Melody';
  btn.onclick=()=>{ if(CUR&&!CUR.paused&&CUR.dataset.v===b.dataset.voice){CUR.pause();btn.textContent='▶ Hear Ms. Melody';return;} const a=clip(b.dataset.voice); a.dataset.v=b.dataset.voice; btn.textContent='❚❚ Pause'; a.onended=()=>btn.textContent='▶ Hear Ms. Melody'; };
  b.appendChild(btn); });

/* ---------- PDF ---------- */
/* Grade out of 10: graded checks (half, or none if the lesson has no checks) + lesson work finished */
function gradeNow() {
  const boxes = [...document.querySelectorAll('.choice[data-ans]')]; let first = 0, later = 0;
  boxes.forEach(b => { const r = JSON.parse(localStorage.getItem(LID + ':q:' + b.dataset.q) || '{}'); if (r.got) { if (r.first === 'right first try') first++; else later++; } });
  const n = boxes.length, quizMax = n ? 5 : 0, workMax = 10 - quizMax;
  const quizRaw = n ? quizMax * (first + later * 0.5) / n : 0;
  const stepsDone = STEPS.filter(stepDone).length, workRaw = STEPS.length ? workMax * stepsDone / STEPS.length : workMax;
  const r1 = x => Math.round(x * 10) / 10;
  return { n, first, later, missed: n - first - later, quiz: r1(quizRaw), quizMax, work: r1(workRaw), workMax, steps: STEPS.length, stepsDone, total: Math.round(quizRaw + workRaw) };
}
document.querySelectorAll('.choice[data-ans]').forEach(box => { const g = document.createElement('div'); g.className = 'graded-tag'; g.textContent = '★ Graded check'; g.title = 'This question counts toward your lesson grade. Your first answer counts the most.'; box.before(g); });
(function(){ const pb = document.getElementById('pdfBtn'); if (!pb) return; const s = document.createElement('div'); s.className = 'grade-live'; s.setAttribute('aria-live','polite'); pb.before(s);
  const up = () => { const G = gradeNow(); s.innerHTML = 'My grade so far: <b>' + G.total + ' / 10</b>' + (G.n ? ' <span>(' + (G.first + G.later) + ' of ' + G.n + ' graded checks right, ' + G.stepsDone + ' of ' + G.steps + ' steps done)</span>' : ''); };
  up(); document.addEventListener('click', () => setTimeout(up, 60)); document.addEventListener('input', () => setTimeout(up, 60)); })();
function buildPDF() {
  const name = (localStorage.getItem(LID + ':name') || '').trim() || '(name)';
  const title = document.querySelector('header.top h1').textContent;
  let rows = '';
  document.querySelectorAll('[data-save]').forEach(el => {
    if (el.dataset.save === 'name') return;
    rows += `<h3>${el.dataset.label || el.dataset.save}</h3><p>${(localStorage.getItem(LID + ':' + el.dataset.save) || '').replace(/</g, '&lt;').replace(/\n/g, '<br>') || (inked(el) ? '' : '<i>(left blank)</i>')}</p>` + (inked(el) ? OBL.pad.html('w-' + OBL.boxKey(el)) : '');
  });
  let checks = '';
  document.querySelectorAll('.choice[data-ans]').forEach(box => {
    const r = JSON.parse(localStorage.getItem(LID + ':q:' + box.dataset.q) || '{}');
    checks += `<li>${box.dataset.label || box.dataset.q}: ${r.got ? '✓ ' + r.got + ' (' + r.first + ')' : 'not tried'}</li>`;
  });
  const extra = (window.pdfExtra ? window.pdfExtra() : '') + (window.REC ? REC.pdf() : '');
  const G = gradeNow();
  const gradeBox = `<div class="grade"><div class="gt">Grade to enter: <b>${G.total} / 10</b></div><div class="gd">Graded checks: ${G.quiz} of ${G.quizMax} points (${G.first} right on the first try, ${G.later} right after another try, ${G.missed} not answered correctly, out of ${G.n}). Lesson work finished: ${G.work} of ${G.workMax} points (${G.stepsDone} of ${G.steps} steps).</div></div>`;
  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html><head><title>${title} - ${name}</title><style>body{font-family:Segoe UI,sans-serif;font-size:16px;max-width:720px;margin:30px auto;color:#1d2330}h1{color:#14284b;font-size:24px;border-bottom:4px solid #c8462b;padding-bottom:6px}h3{color:#c8462b;margin:18px 0 4px}li{margin:4px 0}.small{color:#666;font-size:13px}.grade{border:3px solid #14284b;border-radius:12px;padding:12px 16px;margin:14px 0;background:#fbf8f1}.gt{font-size:22px;color:#14284b}.gd{font-size:14px;color:#444;margin-top:4px}</style></head><body><h1>${title}</h1><p><b>Name:</b> ${name} &nbsp; <b>Teacher:</b> ________________</p>${gradeBox}${rows}<h3>My checks</h3><ul>${checks}</ul>${extra}<p class="small">M/J Music Theory 2 · Optima Academy Online · Academic Design and Curriculum</p><script>window.onload=()=>window.print()<\/script></body></html>`);
  w.document.close();
}
const pdfB = document.getElementById('pdfBtn'); if (pdfB) pdfB.onclick = () => { buildPDF(); };


/* AI tutor badge beside the tutor's name in every bubble */
document.querySelectorAll('.bubble b.name').forEach(n=>{ if(n.querySelector('.ai-badge'))return; const s=document.createElement('span'); s.className='ai-badge'; s.textContent='AI tutor'; s.title="Dr. Cadence is an AI tutor. His picture was made with AI, and the answers were written ahead of time for this lesson."; n.appendChild(s); });

/* Magnifying glass for look-closely images: <img data-zoom> (optional data-zoom="3") */
document.querySelectorAll('img[data-zoom]').forEach(img=>{
  const wrap=document.createElement('span'); wrap.className='zoomwrap'; img.parentNode.insertBefore(wrap,img); wrap.appendChild(img);
  const lens=document.createElement('span'); lens.className='zoomlens'; lens.setAttribute('aria-hidden','true'); wrap.appendChild(lens);
  const hint=document.createElement('span'); hint.className='zoomhint'; hint.textContent='🔍 Move the magnifying glass over the picture'; wrap.after(hint);
  const Z=parseFloat(img.dataset.zoom)||2.6;
  function move(e){ const r=img.getBoundingClientRect(); const x=e.clientX-r.left, y=e.clientY-r.top;
    if(x<0||y<0||x>r.width||y>r.height){lens.style.display='none';return;}
    const L=lens.offsetWidth||180; lens.style.display='block';
    lens.style.left=(img.offsetLeft+x-L/2)+'px'; lens.style.top=(img.offsetTop+y-L/2)+'px';
    lens.style.backgroundImage='url("'+img.currentSrc+'")'; lens.style.backgroundSize=(r.width*Z)+'px '+(r.height*Z)+'px';
    lens.style.backgroundPosition=(-(x*Z-L/2))+'px '+(-(y*Z-L/2))+'px'; }
  img.addEventListener('pointermove',move); img.addEventListener('pointerdown',move);
  img.addEventListener('pointerleave',()=>lens.style.display='none');
  img.style.touchAction='none';
});


/* ---------- Teacher listening link (so a teacher can hear a piece the student turned in on the PDF) ----------
   On a composing page:
     pdfExtra adds  LISTEN.link(state)            -> HTML for the PDF: a link that reopens this lesson with the piece inside the link
     on load        const s = LISTEN.state();     -> the piece from the link, or null
                    if (s) LISTEN.panel('Week 34 blues', describeHtml(s), () => playPiece(s), () => stopPiece());
   Nothing is saved: the piece lives only in the link, and the listener's own work on the page is not touched. */
window.LISTEN = (function () {
  const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = s => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/')))));
  function state() { const m = location.hash.match(/listen=([A-Za-z0-9_-]+)/); if (!m) return null; try { return dec(m[1]); } catch (e) { return null; } }
  function link(st, label) {
    const url = location.href.split('#')[0] + '#listen=' + enc(st);
    return '<div style="border:2px solid #14284b;border-radius:10px;padding:10px 14px;margin:12px 0;background:#f3f6fb"><b>For the teacher: hear this piece.</b> <a href="' + url + '">' + (label || 'Open the listening page') + '</a><div class="small">The link opens the lesson with this student\'s piece loaded and a Play button. If the link does not open from the PDF, copy it into a browser.</div><div class="small" style="word-break:break-all;font-size:9px;color:#777">' + url + '</div></div>';
  }
  function panel(title, bodyHtml, play, stop) {
    const d = document.createElement('div'); d.id = 'listenPanel';
    d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(13,27,58,.72);display:grid;place-items:center;padding:16px';
    d.innerHTML = '<div style="background:#fff;color:#1d2330;border-radius:16px;max-width:760px;width:100%;max-height:92vh;overflow:auto;padding:22px 24px;box-shadow:0 20px 60px rgba(0,0,0,.4)"><div style="font-size:13px;letter-spacing:.12em;text-transform:uppercase;color:#c8462b;font-weight:700">Teacher listening page</div><h2 style="margin:4px 0 10px;color:#14284b"></h2><div class="lp-body"></div><p style="margin-top:14px"><button class="btn" id="lpPlay">▶ Play the piece</button> <button class="btn ghost" id="lpStop">■ Stop</button> <button class="btn ghost" id="lpClose">Close and see the lesson</button></p></div>';
    d.querySelector('h2').textContent = title; d.querySelector('.lp-body').innerHTML = bodyHtml || '';
    document.body.appendChild(d);
    d.querySelector('#lpPlay').onclick = () => play && play();
    d.querySelector('#lpStop').onclick = () => stop && stop();
    d.querySelector('#lpClose').onclick = () => { stop && stop(); d.remove(); history.replaceState(null, '', location.href.split('#')[0]); };
    return d;
  }
  return { state, link, panel };
})();


/* ---------- Recorder: the student records on the page, saves the file, and uploads it with the PDF ----------
   Markup: <div class="rec" data-rec="key" data-label="What is recorded" [data-optional]></div> inside an .act
   The recording is kept in this browser (IndexedDB) until the student saves it as a file. */
window.REC = (function () {
  const DB = 'optima-rec'; let dbp = null;
  const db = () => dbp || (dbp = new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore('r'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
  const put = (k, v) => db().then(d => new Promise(res => { const t = d.transaction('r', 'readwrite'); t.objectStore('r').put(v, k); t.oncomplete = res; }));
  const get = k => db().then(d => new Promise(res => { const q = d.transaction('r').objectStore('r').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); }));
  const mime = () => { const c = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg']; for (const m of c) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m; return ''; };
  const ext = t => /mp4/.test(t) ? 'm4a' : /ogg/.test(t) ? 'ogg' : 'webm';
  const fmt = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  const short = (LID || 'lesson').replace(/^mt2-/, '');
  function init(box) {
    const key = box.dataset.rec, id = LID + ':rec:' + key;
    box.innerHTML = '<div class="rec-ui" style="border:2px solid #14284b;border-radius:14px;padding:14px 16px;background:#f6f8fc"><div class="btnrow"><button class="btn" data-r="go">● Record</button> <button class="btn ghost" data-r="stop" disabled>■ Stop</button> <span class="rec-t" style="font-weight:700;margin-left:8px"></span></div><audio controls style="width:100%;margin-top:10px;display:none"></audio><div class="btnrow" style="margin-top:8px"><button class="btn green" data-r="save" disabled>⬇ Save my recording</button></div><p class="small rec-msg" aria-live="polite" style="margin:8px 0 0"></p><p class="small" style="margin:6px 0 0">Upload the saved file to this lesson\'s assignment together with your PDF. You may instead record straight into the assignment in Canvas, or upload a recording from a phone voice-memo app.</p></div>';
    const $b = n => box.querySelector('[data-r="' + n + '"]'), au = box.querySelector('audio'), t = box.querySelector('.rec-t'), msg = box.querySelector('.rec-msg');
    let rec = null, chunks = [], t0 = 0, tick = null, blob = null, secs = 0;
    const show = (b, s) => { blob = b; secs = s; au.src = URL.createObjectURL(b); au.style.display = 'block'; $b('save').disabled = false; t.textContent = 'Recorded ' + fmt(s); };
    get(id).then(v => { if (v && v.blob) { show(v.blob, v.secs || 0); if (localStorage.getItem(id)) msg.textContent = 'Saved as a file. Remember to upload it.'; } });
    $b('go').onclick = async () => {
      if (!navigator.mediaDevices || !window.MediaRecorder) { msg.textContent = 'This browser cannot record here. Record on a phone voice-memo app and upload that file to the assignment.'; return; }
      let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (e) { msg.textContent = 'The microphone is blocked or missing. Allow the microphone and try again, or record on a phone and upload that file.'; return; }
      const m = mime(); rec = new MediaRecorder(st, m ? { mimeType: m } : undefined); chunks = [];
      rec.ondataavailable = e => e.data.size && chunks.push(e.data);
      rec.onstop = () => { st.getTracks().forEach(x => x.stop()); clearInterval(tick); const b = new Blob(chunks, { type: rec.mimeType || m || 'audio/webm' }); const s = (Date.now() - t0) / 1000; show(b, s); localStorage.removeItem(id); put(id, { blob: b, secs: s }); msg.textContent = 'Listen back. Record again if you want, then save it.'; $b('go').disabled = false; $b('stop').disabled = true; $b('go').textContent = '● Record again'; };
      rec.start(); t0 = Date.now(); $b('go').disabled = true; $b('stop').disabled = false; msg.textContent = 'Recording...'; tick = setInterval(() => t.textContent = '● ' + fmt((Date.now() - t0) / 1000), 250);
    };
    $b('stop').onclick = () => rec && rec.state !== 'inactive' && rec.stop();
    $b('save').onclick = () => { if (!blob) return; const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = short + '-' + key + '.' + ext(blob.type); document.body.appendChild(a); a.click(); a.remove(); localStorage.setItem(id, JSON.stringify({ file: a.download, secs: Math.round(secs) })); msg.textContent = 'Saved as ' + a.download + '. Upload it to the assignment with your PDF.'; document.dispatchEvent(new Event('input')); };
  }
  function pdf() {
    const boxes = [...document.querySelectorAll('.rec')]; if (!boxes.length) return '';
    return '<h3>My recordings</h3><ul>' + boxes.map(b => { const v = JSON.parse(localStorage.getItem(LID + ':rec:' + b.dataset.rec) || 'null'); return '<li>' + (b.dataset.label || b.dataset.rec) + ': ' + (v ? 'saved as <b>' + v.file + '</b> (' + fmt(v.secs) + '), uploaded with this PDF' : (b.hasAttribute('data-optional') ? 'not recorded (optional)' : 'not recorded')) + '</li>'; }).join('') + '</ul><p class="small">Teacher: the recording is a separate file in this submission. Open it in SpeedGrader to listen.</p>';
  }
  document.querySelectorAll('.rec[data-rec]').forEach(init);
  return { pdf };
})();
