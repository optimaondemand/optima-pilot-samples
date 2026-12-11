/* Music of the World W19: a small drum machine and "record" built in the browser (Web Audio).
   Everything here is synthesized; no recordings are copied. Used by the rec-room scene, the two-turntable deck,
   the scratch pad, the sample stack and the flow lab. Requires kit.js (ac()). */
const BPM = 98, STEP = 60 / BPM / 4;            /* sixteenth-note length in seconds */
const BAR = STEP * 16;
const PAT = {                                   /* a one-bar funk break, 16 steps */
  kick:  [1,0,0,0, 0,0,0,1, 0,0,1,0, 0,0,0,0],
  snare: [0,0,0,0, 1,0,0,0, 0,0,0,0, 1,0,0,1],
  ghost: [0,0,0,0, 0,0,0,0, 0,1,0,0, 0,0,0,0],
  hat:   [1,0,1,0, 1,0,1,0, 1,0,1,0, 1,0,1,1]
};
/* recorded one-shots (ElevenLabs sound effects). Loaded over the web; if they cannot load (for example a page opened from disk), the synthesized sound plays instead. */
const SAMP = {}, SAMP_INFO = { kick: { on: 0, len: .35 }, snare: { on: .02, len: .3 }, scratch: { on: .25, len: .55 }, backspin: { on: .14, len: 1.9 }, horn: { on: 0, len: .3 }, siren: { on: 0, len: 2.48 } };
let SAMP_TRY = false;
function loadSamples() { if (SAMP_TRY) return; SAMP_TRY = true; const c = ac();
  Object.keys(SAMP_INFO).forEach(n => fetch('audio/' + n + '.mp3').then(r => r.arrayBuffer()).then(b => c.decodeAudioData(b)).then(buf => {
    const d = buf.getChannelData(0); let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
    let rev = null; if (n === 'scratch') { rev = c.createBuffer(buf.numberOfChannels, buf.length, buf.sampleRate); for (let ch = 0; ch < buf.numberOfChannels; ch++) rev.getChannelData(ch).set(buf.getChannelData(ch).slice().reverse()); }
    SAMP[n] = { buf, rev, gain: pk ? .8 / pk : 1 }; }).catch(() => { })); }
function samp(n, t, v = 1, dest, reverse) { const s = SAMP[n]; if (!s) return false; const c = ac(), src = c.createBufferSource(), g = c.createGain(), I = SAMP_INFO[n];
  src.buffer = reverse && s.rev ? s.rev : s.buf; g.gain.value = s.gain * v; src.connect(g); g.connect(out(c, dest));
  const off = reverse && s.rev ? s.buf.duration - I.on - I.len : I.on; src.start(t, Math.max(0, off), I.len); return true; }
let NOISE;
function noiseBuf() { if (NOISE) return NOISE; const c = ac(), b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return NOISE = b; }
function out(c, dest) { return dest || c.destination; }
function kick(t, v = .9, dest) { if (samp('kick', t, v, dest)) return; const c = ac(), o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .35); o.connect(g); g.connect(out(c, dest)); o.start(t); o.stop(t + .4); }
function snare(t, v = .55, dest) { if (samp('snare', t, v * 1.4, dest)) return; const c = ac(), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = c.createOscillator(), og = c.createGain();
  n.buffer = noiseBuf(); f.type = 'highpass'; f.frequency.value = 1400; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .18);
  n.connect(f); f.connect(g); g.connect(out(c, dest)); n.start(t); n.stop(t + .2);
  o.frequency.setValueAtTime(220, t); og.gain.setValueAtTime(v * .5, t); og.gain.exponentialRampToValueAtTime(.001, t + .08); o.connect(og); og.connect(out(c, dest)); o.start(t); o.stop(t + .1); }
function hat(t, v = .16, dest) { const c = ac(), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = noiseBuf(); f.type = 'highpass'; f.frequency.value = 7500; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .05); n.connect(f); f.connect(g); g.connect(out(c, dest)); n.start(t, Math.random() * .5); n.stop(t + .06); }
function tone(t, freq, dur, type = 'sawtooth', v = .12, cut = 1800, dest) { const c = ac(), o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = type; o.frequency.value = freq; f.type = 'lowpass'; f.frequency.value = cut; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.setValueAtTime(v, t + dur * .7); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(f); f.connect(g); g.connect(out(c, dest)); o.start(t); o.stop(t + dur + .02); }
/* one bar of drums */
function drumBar(t0, dest, lvl = 1) { loadSamples(); for (let i = 0; i < 16; i++) { const t = t0 + i * STEP; if (PAT.kick[i]) kick(t, .9 * lvl, dest); if (PAT.snare[i]) snare(t, .55 * lvl, dest); if (PAT.ghost[i]) snare(t, .15 * lvl, dest); if (PAT.hat[i]) hat(t, .16 * lvl, dest); } }
/* the band: bass + chord stabs + a sung-sounding lead (the "vocal") */
const BASS = [[0, 82.41], [3, 82.41], [6, 98], [8, 110], [11, 98], [14, 73.42]];
function bassBar(t0, dest) { BASS.forEach(([s, f]) => tone(t0 + s * STEP, f, STEP * 2.5, 'square', .14, 600, dest)); }
function chordBar(t0, dest) { [2, 10].forEach(s => [329.63, 392, 493.88].forEach(f => tone(t0 + s * STEP, f, STEP * 1.6, 'sawtooth', .05, 2200, dest))); }
function vocalBar(t0, n, dest) { const mel = n % 2 ? [[0, 659.25, 4], [4, 587.33, 2], [6, 523.25, 6], [12, 493.88, 4]] : [[0, 523.25, 2], [2, 587.33, 2], [4, 659.25, 6], [10, 783.99, 6]];
  mel.forEach(([s, f, l]) => { const c = ac(), t = t0 + s * STEP, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), f1 = c.createBiquadFilter(), g = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = f; lfo.frequency.value = 5.5; lg.gain.value = 6; lfo.connect(lg); lg.connect(o.frequency);
    f1.type = 'bandpass'; f1.frequency.value = 900; f1.Q.value = 2; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.18, t + .05); g.gain.setValueAtTime(.18, t + l * STEP * .8); g.gain.linearRampToValueAtTime(0, t + l * STEP);
    o.connect(f1); f1.connect(g); g.connect(out(c, dest)); [o, lfo].forEach(x => { x.start(t); x.stop(t + l * STEP + .05); }); }); }
/* The record: 8 bars. Bars 1-4 and 7-8 = full band with the singer; bars 5-6 = THE BREAK (drums alone). */
const RECORD = ['song', 'song', 'song', 'song', 'break', 'break', 'song', 'song'];
function playBar(kind, t0, n, dest, lvl = 1) { drumBar(t0, dest, lvl); if (kind === 'song') { bassBar(t0, dest); chordBar(t0, dest); vocalBar(t0, n, dest); } }

/* sound-alike layers for the sample stack */
function scratchAt(t, dir = 1, dest) { if (samp('scratch', t, .9, dest, dir < 0)) return; const c = ac(), n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); n.buffer = noiseBuf(); f.type = 'bandpass'; f.Q.value = 6;
  f.frequency.setValueAtTime(dir > 0 ? 500 : 2200, t); f.frequency.exponentialRampToValueAtTime(dir > 0 ? 2400 : 450, t + .12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .14);
  n.connect(f); f.connect(g); g.connect(out(c, dest)); n.start(t, Math.random() * .5); n.stop(t + .16); }
function hornStab(t, dest) { if (samp('horn', t, .55, dest)) return; [233.08, 293.66, 349.23].forEach(f => tone(t, f, STEP * 1.5, 'sawtooth', .07, 3000, dest)); }
function siren(t, dest) { if (samp('siren', t, .35, dest)) return; const c = ac(), o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(700, t); o.frequency.linearRampToValueAtTime(1300, t + BAR / 2); o.frequency.linearRampToValueAtTime(700, t + BAR); g.gain.setValueAtTime(.05, t); g.gain.setValueAtTime(.05, t + BAR - .05); g.gain.linearRampToValueAtTime(0, t + BAR); o.connect(g); g.connect(out(c, dest)); o.start(t); o.stop(t + BAR); }
function padBar(t0, dest) { [164.81, 196, 246.94].forEach(f => tone(t0, f, BAR * .95, 'sine', .05, 1200, dest)); }

/* a simple bar loop: calls fn(t0, barIndex) for every bar while running */
function backspinFx(t) { if (!samp('backspin', t, .8)) scratchAt(t, -1); }
function Looper(fn) { let on = false, next = 0, n = 0, timer = null;
  function tick() { const c = ac(); while (next < c.currentTime + .25) { fn(next, n++); next += BAR; } }
  return { start() { if (on) return; loadSamples(); on = true; n = 0; next = ac().currentTime + .08; tick(); timer = setInterval(tick, 60); }, stop() { on = false; clearInterval(timer); }, get on() { return on; } }; }
