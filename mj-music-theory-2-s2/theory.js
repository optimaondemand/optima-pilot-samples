/* M/J Music Theory 2 sparkle: shared sound and notation helpers. Requires kit.js (ac()).
   Everything is synthesized in the browser (Web Audio); no recordings are used here.

   T.note('C4', when, seconds, volume)            one piano-like note ('C4', 'F#4', 'Bb3', 'Eb5'); when = ac().currentTime + x
   T.chord(['C4','E4','G4'], when, seconds)       notes together
   T.click(when, accent)  /  T.clap(when)         metronome click / hand clap
   T.play(seq, {bpm, voice, count, onnote, onend}) plays a sequence in time; returns {dur, stop()}
        seq = [[what, beats], ...]   what = 'C4' | ['C4','E4','G4'] | 'x' (clap) | 'X' (accented clap) | null (rest)
        voice: 'piano' (default) | 'organ' (sustained) | 'voice' (sung-like)    count: clicks of count-in before it starts
        onnote(i) fires as item i sounds (use it to light up notation); onend() fires after the last item
   T.staff(el, items, {clef, labels, bars, click, stems}) draws a staff as SVG inside el; returns {svg, hi(i), clear(), play(opts)}
        items = 'C4' | ['C4','E4','G4'] | {n:'C4' or [...], label:'do', color:'#c8462b', beats:1}
        clef 'treble' (default) or 'bass'; labels = array of text under each item; bars = [index after which a barline goes]
        click (default true): clicking a note plays it.  play({bpm}) plays the items in order and lights each one.
   T.keyboard(el, {from:'C4', to:'C5', labels:true, flats:false, onkey}) clickable piano; returns {hi(names, cls), clear(), el}
        hi(['C4','E4','G4']) lights keys; cls 'a' (red, default) or 'b' (navy)
   T.freq('A4') -> 440 ; T.midi('C4') -> 60 ; T.name(61, flats) -> 'C#4' or 'Db4'
*/
const T = (() => {
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, LET = 'CDEFGAB';
  const SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  function parse(n) {
    const m = /^([A-G])(##|bb|#|b|n)?(-?\d)$/.exec(n); if (!m) throw new Error('theory.js: bad note name ' + n);
    const acc = m[2] || '', a = { '#': 1, '##': 2, 'b': -1, 'bb': -2, 'n': 0, '': 0 }[acc], o = +m[3];
    return { L: m[1], acc, oct: o, midi: 12 * (o + 1) + SEMI[m[1]] + a, step: o * 7 + LET.indexOf(m[1]) };
  }
  const midi = n => typeof n === 'number' ? n : parse(n).midi;
  const freq = n => 440 * Math.pow(2, (midi(n) - 69) / 12);
  const name = (m, flats) => (flats ? FL : SH)[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
  function note(n, t, dur = .6, v = .2, dest, voice = 'piano') {
    const c = ac(), f = freq(n), g = c.createGain(), lp = c.createBiquadFilter(); t = t || c.currentTime;
    lp.type = 'lowpass'; lp.frequency.value = voice === 'piano' ? Math.min(6000, f * 6) : 2600; lp.connect(g); g.connect(dest || c.destination);
    const parts = voice === 'organ' ? [['sine', 1, 1], ['sine', 2, .35], ['sine', 3, .18]] : voice === 'voice' ? [['sawtooth', 1, .7], ['sine', 1, .6]] : [['triangle', 1, 1], ['sine', 2, .3], ['sine', 3, .1]];
    parts.forEach(([type, mult, lvl]) => { const o = c.createOscillator(), og = c.createGain(); o.type = type; o.frequency.value = f * mult; og.gain.value = lvl;
      if (voice === 'voice') { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5; lg.gain.value = f * .006; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur + .1); }
      o.connect(og); og.connect(lp); o.start(t); o.stop(t + dur + .15); });
    g.gain.setValueAtTime(0, t);
    if (voice === 'piano') { g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(v * .35, t + Math.min(dur, .5)); g.gain.exponentialRampToValueAtTime(.0008, t + dur + .1); }
    else { g.gain.linearRampToValueAtTime(v * .8, t + .04); g.gain.setValueAtTime(v * .8, t + Math.max(.05, dur - .06)); g.gain.linearRampToValueAtTime(0, t + dur + .05); }
    return g;
  }
  function chord(ns, t, dur = 1.2, v = .2, dest, voice) { const each = v / Math.sqrt(ns.length) * 1.15; return ns.map(n => note(n, t, dur, each, dest, voice)); }
  function click(t, acc, dest) { const c = ac(), o = c.createOscillator(), g = c.createGain(); t = t || c.currentTime; o.type = 'square'; o.frequency.value = acc ? 1500 : 1000;
    g.gain.setValueAtTime(acc ? .16 : .1, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); o.connect(g); g.connect(dest || c.destination); o.start(t); o.stop(t + .06); }
  let NB;
  function clap(t, v = .5, dest) { const c = ac(); t = t || c.currentTime; if (!NB) { NB = c.createBuffer(1, c.sampleRate * .3, c.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    [0, .011, .024].forEach((off, k) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = NB; f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 1.1;
      g.gain.setValueAtTime(v * (k === 2 ? 1 : .6), t + off); g.gain.exponentialRampToValueAtTime(.001, t + off + (k === 2 ? .13 : .03)); s.connect(f); f.connect(g); g.connect(dest || c.destination); s.start(t + off); s.stop(t + off + .16); }); }
  let CURRENT = null;
  function play(seq, o = {}) {
    if (CURRENT) CURRENT.stop();
    const c = ac(), beat = 60 / (o.bpm || 90), master = c.createGain(), timers = []; master.connect(c.destination);
    let t = c.currentTime + .08; const t0 = c.currentTime;
    for (let k = 0; k < (o.count || 0); k++) { click(t, k === 0, master); t += beat; }
    seq.forEach(([what, beats], i) => { const d = (beats || 1) * beat;
      if (what === 'x' || what === 'X') clap(t, what === 'X' ? .8 : .5, master);
      else if (Array.isArray(what)) chord(what, t, d * .95, o.vol || .22, master, o.voice);
      else if (what != null) note(what, t, d * .95, o.vol || .22, master, o.voice);
      if (o.onnote) timers.push(setTimeout(() => o.onnote(i), (t - t0) * 1000));
      t += d; });
    const dur = t - t0;
    const h = { dur, stop() { timers.forEach(clearTimeout); try { master.gain.setValueAtTime(0, ac().currentTime); } catch (e) { } if (CURRENT === h) CURRENT = null; } };
    timers.push(setTimeout(() => { if (CURRENT === h) CURRENT = null; o.onend && o.onend(); }, dur * 1000 + 60));
    return CURRENT = h;
  }
  /* ---------- notation ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function S(tag, at, txt) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (txt != null) e.textContent = txt; return e; }
  function staff(el, items, o = {}) {
    if (typeof el === 'string') el = document.querySelector(el);
    const clef = o.clef || 'treble', ref = clef === 'bass' ? 18 : 30, G = 12, X0 = 64, DX = o.dx || 54, ink = '#1d1f24';
    const its = items.map((it, i) => { const ob = (typeof it === 'string' || Array.isArray(it)) ? { n: it } : Object.assign({}, it); ob.ns = (Array.isArray(ob.n) ? ob.n : [ob.n]).map(parse).sort((a, b) => a.step - b.step); if (ob.label == null && o.labels) ob.label = o.labels[i]; return ob; });
    const rels = its.flatMap(it => it.ns.map(p => p.step - ref)), lo = Math.min(0, ...rels), hiR = Math.max(8, ...rels);
    const hasLab = its.some(it => it.label != null && it.label !== '');
    const top = 22 + Math.max(0, hiR - 8) * G / 2 + 26, bot = top + 4 * G, yOf = r => bot - r * G / 2;
    const H = bot + Math.max(0, -lo) * G / 2 + 22 + (hasLab ? 30 : 0), W = X0 + its.length * DX + 18;
    const svg = S('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: 't-staff', role: 'img', 'aria-label': o.alt || ('Staff, ' + clef + ' clef: ' + its.map(it => it.ns.map(p => p.L + p.acc + p.oct).join(' ')).join(', ')) });
    for (let l = 0; l < 5; l++) svg.appendChild(S('line', { x1: 4, x2: W - 4, y1: top + l * G, y2: top + l * G, stroke: ink, 'stroke-width': 1.2 }));
    svg.appendChild(S('line', { x1: W - 4, x2: W - 4, y1: top, y2: bot, stroke: ink, 'stroke-width': 2.4 }));
    svg.appendChild(S('text', clef === 'bass' ? { x: 8, y: top + G * 3.05, 'font-size': G * 3.5, class: 't-clef' } : { x: 6, y: top + G * 4.05, 'font-size': G * 4.7, class: 't-clef' }, clef === 'bass' ? '\u{1D122}' : '\u{1D11E}'));
    const groups = [];
    its.forEach((it, i) => { const x = X0 + i * DX + DX / 2, g = S('g', { class: 't-n' }), col = it.color || ink; g.style.cursor = o.click === false ? '' : 'pointer';
      const ys = it.ns.map(p => yOf(p.step - ref)), minR = it.ns[0].step - ref, maxR = it.ns[it.ns.length - 1].step - ref;
      for (let r = -2; r >= minR; r -= 2) g.appendChild(S('line', { x1: x - 13, x2: x + 13, y1: yOf(r), y2: yOf(r), stroke: ink, 'stroke-width': 1.2 }));
      for (let r = 10; r <= maxR; r += 2) g.appendChild(S('line', { x1: x - 13, x2: x + 13, y1: yOf(r), y2: yOf(r), stroke: ink, 'stroke-width': 1.2 }));
      const sh = []; it.ns.forEach((p, k) => { sh[k] = k > 0 && p.step - it.ns[k - 1].step === 1 && !sh[k - 1]; });   /* a note a step above its neighbour is drawn beside it */
      it.ns.forEach((p, k) => { const y = ys[k], hx = x + (sh[k] ? 15 : 0);
        g.appendChild(S('ellipse', { cx: hx, cy: y, rx: 7.6, ry: 5.4, transform: `rotate(-20 ${hx} ${y})`, fill: it.open ? '#fff' : col, stroke: col, 'stroke-width': 1.6, class: 't-head' }));
        if (p.acc) g.appendChild(S('text', { x: x - 13 - (sh[k] && it.ns[k - 1].acc ? 15 : 0), y: y + 7, 'font-size': 23, 'text-anchor': 'end', fill: col, class: 't-acc' }, { '#': '♯', 'b': '♭', 'n': '♮', '##': '𝄪', 'bb': '♭♭' }[p.acc])); });
      if (o.stems !== false && !it.whole) { const up = (minR + maxR) / 2 < 4;
        g.appendChild(up ? S('line', { x1: x + 7, x2: x + 7, y1: ys[0] - 1, y2: ys[ys.length - 1] - 3 * G, stroke: col, 'stroke-width': 1.6, class: 't-stem' }) : S('line', { x1: x - 7, x2: x - 7, y1: ys[ys.length - 1] + 1, y2: ys[0] + 3 * G, stroke: col, 'stroke-width': 1.6, class: 't-stem' })); }
      if (it.label != null && it.label !== '') g.appendChild(S('text', { x, y: H - 8, 'font-size': 16, 'text-anchor': 'middle', fill: it.color || '#14284b', 'font-weight': 600, class: 't-lab' }, it.label));
      g.appendChild(S('rect', { x: x - DX / 2, y: 0, width: DX, height: H, fill: 'transparent' }));
      if (o.click !== false) g.addEventListener('click', () => { chord(it.ns.map(p => p.midi), 0, .9); api.clear(); api.hi(i); });
      svg.appendChild(g); groups.push(g);
      if (o.bars && o.bars.includes(i)) svg.appendChild(S('line', { x1: X0 + (i + 1) * DX, x2: X0 + (i + 1) * DX, y1: top, y2: bot, stroke: ink, 'stroke-width': 1.2 })); });
    el.innerHTML = ''; const wrap = document.createElement('div'); wrap.className = 't-staffwrap'; wrap.appendChild(svg); el.appendChild(wrap);
    const api = { svg, hi(i) { groups[i] && groups[i].classList.add('on'); }, clear() { groups.forEach(g => g.classList.remove('on')); },
      play(po = {}) { return play(its.map(it => [it.rest ? null : it.ns.map(p => p.midi), it.beats || 1]), Object.assign({}, po, { onnote: i => { api.clear(); api.hi(i); po.onnote && po.onnote(i); }, onend: () => { api.clear(); po.onend && po.onend(); } })); } };
    return api;
  }
  function keyboard(el, o = {}) {
    if (typeof el === 'string') el = document.querySelector(el);
    const a = midi(o.from || 'C4'), b = midi(o.to || 'C5'), box = document.createElement('div'); box.className = 't-kb'; const keys = {};
    let whites = 0; for (let m = a; m <= b; m++) if (!SH[m % 12].includes('#')) whites++;
    box.style.setProperty('--n', whites); let w = 0;
    for (let m = a; m <= b; m++) { const black = SH[m % 12].includes('#'), k = document.createElement('button'); k.type = 'button'; k.className = 't-key ' + (black ? 'bk' : 'wh'); k.dataset.midi = m;
      const nm = name(m, o.flats); k.setAttribute('aria-label', nm.replace('#', ' sharp ').replace(/b(\d)/, ' flat $1'));
      if (o.labels !== false) k.innerHTML = '<span>' + nm.replace(/-?\d$/, '').replace('#', '♯').replace(/^([A-G])b$/, '$1♭') + '</span>';
      if (black) k.style.left = 'calc(' + w + ' * 100% / var(--n) - 100% / var(--n) * .3)'; else { k.style.left = 'calc(' + w + ' * 100% / var(--n))'; w++; }
      k.addEventListener('click', () => { note(m, 0, .9, .25); o.onkey && o.onkey(name(m, o.flats), m, k); });
      keys[m] = k; box.appendChild(k); }
    el.innerHTML = ''; el.appendChild(box);
    return { el: box, hi(ns, cls) { [].concat(ns).forEach(n => { const k = keys[midi(n)]; k && k.classList.add('on-' + (cls || 'a')); }); }, clear() { Object.values(keys).forEach(k => k.classList.remove('on-a', 'on-b')); } };
  }
  const css = document.createElement('style');
  css.textContent = `.t-staffwrap{overflow-x:auto;background:#fff;border:1px solid var(--line,#ddd5c4);border-radius:12px;padding:8px 10px;margin:10px 0;box-shadow:0 2px 10px rgba(20,40,75,.06)}
.t-staff{display:block;max-width:none}.t-clef{font-family:"Segoe UI Symbol","Noto Music","Noto Sans Symbols 2","Apple Symbols","Bravura",serif;fill:#1d1f24}.t-acc{font-family:"Segoe UI Symbol","Noto Sans Symbols 2","Apple Symbols","Arial Unicode MS",sans-serif}
.t-n.on .t-head{fill:var(--red,#c8462b);stroke:var(--red,#c8462b)}.t-n.on .t-stem{stroke:var(--red,#c8462b)}.t-n:hover .t-head{stroke:var(--red,#c8462b)}
.t-kb{position:relative;height:170px;max-width:760px;margin:12px 0;user-select:none}
.t-key{position:absolute;top:0;margin:0;padding:0;border:1px solid #2a2d35;cursor:pointer;font:600 16px/1 "Segoe UI",system-ui,sans-serif;display:flex;align-items:flex-end;justify-content:center}
.t-key.wh{width:calc(100% / var(--n));height:100%;background:linear-gradient(#fff,#f1ece2);border-radius:0 0 8px 8px;color:#14284b;padding-bottom:10px;z-index:1}
.t-key.bk{width:calc(100% / var(--n) * .6);height:62%;background:linear-gradient(#3a3f4b,#14161b);border-radius:0 0 6px 6px;color:#fff;padding-bottom:8px;z-index:2;font-size:16px}
.t-key.wh:active,.t-key.wh.on-a{background:linear-gradient(#fbd9cf,#f0a43a)}.t-key.bk:active,.t-key.bk.on-a{background:linear-gradient(#e8743b,#c8462b)}
.t-key.wh.on-b{background:linear-gradient(#dfe7f6,#9fb4dd)}.t-key.bk.on-b{background:linear-gradient(#3b5fa8,#1f3f7a)}
@media(max-width:520px){.t-kb{height:130px}.t-key span{font-size:16px}}`;
  document.head.appendChild(css);
  return { parse, midi, freq, name, note, chord, click, clap, play, staff, keyboard };
})();
