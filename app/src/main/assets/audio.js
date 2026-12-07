// ================== Ton: Effekte, Musik, Motor, Wellen, Möwen ==================
let AC = null, echoIn, master, sfxBus, musicBus, ambBus, engOsc, engOsc2, engGain, waveGain, noiseBuf;
const opts = { sound: true, music: true, voice: true };
let musicTimer = null, nextNote = 0, step = 0, chordIx = 0, gullT = 8;

export function setOpts(o) {
  Object.assign(opts, o);
  if (!AC) return;
  sfxBus.gain.value = opts.sound ? 1 : 0;
  ambBus.gain.value = opts.sound ? 1 : 0;
  musicBus.gain.value = opts.music ? .55 : 0;
}

export function initAudio() {
  if (!AC) {
    try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = AC.createGain(); master.gain.value = .9; master.connect(AC.destination);
    sfxBus = AC.createGain(); sfxBus.connect(master);
    musicBus = AC.createGain(); musicBus.connect(master);
    echoIn = AC.createDelay(); echoIn.delayTime.value = .36; const fb = AC.createGain(); fb.gain.value = .35; echoIn.connect(fb); fb.connect(echoIn); fb.connect(musicBus);
    ambBus = AC.createGain(); ambBus.connect(master);
    noiseBuf = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Motor: zwei tiefe, leicht verstimmte Sägezähne durch Tiefpass
    const lp = AC.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 260;
    engGain = AC.createGain(); engGain.gain.value = 0; lp.connect(engGain); engGain.connect(ambBus);
    engOsc = AC.createOscillator(); engOsc.type = "sawtooth"; engOsc.frequency.value = 48; engOsc.connect(lp); engOsc.start();
    engOsc2 = AC.createOscillator(); engOsc2.type = "sawtooth"; engOsc2.frequency.value = 49.5; engOsc2.connect(lp); engOsc2.start();
    // Meeresrauschen
    const ws = AC.createBufferSource(); ws.buffer = noiseBuf; ws.loop = true;
    const wf = AC.createBiquadFilter(); wf.type = "lowpass"; wf.frequency.value = 420;
    waveGain = AC.createGain(); waveGain.gain.value = .05; ws.connect(wf); wf.connect(waveGain); waveGain.connect(ambBus); ws.start();
    setOpts({});
    musicTimer = setInterval(musicTick, 120);
  }
  if (AC.state === "suspended") AC.resume();
}

// pro Bild aufgerufen: Motor folgt dem Tempo, Wellen schwellen an und ab, Möwen bei Tag
export function updateAmbient(dt, speed01, turbo, daylight, t) {
  if (!AC) return;
  const now = AC.currentTime;
  engGain.gain.setTargetAtTime(speed01 < 0 ? 0 : .025 + speed01 * .07 + (turbo ? .05 : 0), now, .1);
  engOsc.frequency.setTargetAtTime(44 + speed01 * 30 + (turbo ? 25 : 0), now, .15);
  engOsc2.frequency.setTargetAtTime(45.5 + speed01 * 31 + (turbo ? 26 : 0), now, .15);
  waveGain.gain.setTargetAtTime(.04 + Math.sin(t * .4) * .02, now, .5);
  gullT -= dt;
  if (gullT <= 0) { gullT = 7 + Math.random() * 14; if (daylight > .5 && opts.sound) gull(); }
}

function gull() {
  // Vogelgezwitscher im Wald
  const n = 3 + Math.floor(Math.random() * 5), t0 = AC.currentTime, base = 2600 + Math.random() * 1600, pan = AC.createStereoPanner ? AC.createStereoPanner() : null;
  if (pan) { pan.pan.value = Math.random() * 1.6 - .8; pan.connect(ambBus); }
  for (let i = 0; i < n; i++) {
    const t = t0 + i * (.09 + Math.random() * .08), o = AC.createOscillator(), g = AC.createGain();
    o.type = "sine"; o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (1.2 + Math.random() * .5), t + .05); o.frequency.exponentialRampToValueAtTime(base * .8, t + .09);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.04, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .1);
    o.connect(g); g.connect(pan || ambBus); o.start(t); o.stop(t + .12);
  }
}

// ---------- echte Aufnahmen (CC0) ----------
const BUF = {}; let loops = null, sampleMusic = false;
const SMAP = { chop: ["chop1", "chop2"], fall: ["fall1", "fall2"], crunch: ["stone1", "stone2"], hammer: ["hammer1", "hammer2"], coin: ["coin1", "coin2"], buy: ["buy", "wood"], break: ["door"], swing: ["swing1", "swing2", "swing3"], sword: ["sword"], click: ["click"], anvil: ["anvil"], drop: ["drop"], step: ["step0", "step2", "step4", "step6", "step8"] };
export async function loadSamples() {
  if (!AC) return; let list = []; try { list = await (await fetch("snd/liste.json")).json(); } catch (e) { return; }
  await Promise.all(list.map(async n => { try { BUF[n] = await AC.decodeAudioData(await (await fetch("snd/" + n + ".ogg")).arrayBuffer()); } catch (e) {} }));
  const loop = (n, bus) => { if (!BUF[n]) return null; const s = AC.createBufferSource(); s.buffer = BUF[n]; s.loop = true; const g = AC.createGain(); g.gain.value = 0; s.connect(g); g.connect(bus); s.start(); return g; };
  loops = { tag: loop("amb_tag", ambBus), wind: loop("amb_wind", ambBus), nacht: loop("amb_nacht", ambBus), mTag: loop("musik_tag", musicBus), mAbend: loop("musik_abend", musicBus) };
  sampleMusic = !!(loops.mTag || loops.mAbend); if (waveGain) waveGain.gain.value = 0;
}
export function ambience(daylight, rain) {
  if (!loops || !AC) return; const now = AC.currentTime, d = Math.max(0, Math.min(1, daylight));
  const set = (g, v) => g && g.gain.setTargetAtTime(v, now, 1.5);
  set(loops.tag, .55 * d); set(loops.wind, .25 + (rain ? .35 : 0)); set(loops.nacht, .35 * (1 - d)); set(loops.mTag, .5 * d); set(loops.mAbend, .45 * (1 - d));
}
function playSample(type) { const l = SMAP[type]; if (!l) return false; const n = l[Math.floor(Math.random() * l.length)]; if (!BUF[n]) return false; const s = AC.createBufferSource(); s.buffer = BUF[n]; s.playbackRate.value = .9 + Math.random() * .2; const g = AC.createGain(); g.gain.value = type === "step" ? .25 : .8; s.connect(g); g.connect(sfxBus); s.start(); return true; }
const last = {};
export function snd(type) {
  if (!AC || !opts.sound) return;
  const now = AC.currentTime;
  if (last[type] && now - last[type] < ({ crunch: .09, chop: .28, saw: .12, step: .15, swing: .2 }[type] || .04)) return; last[type] = now;
  if (playSample(type)) return;
  const o = AC.createGain(); o.connect(sfxBus);
  if (type === "chop") {   // Axtschlag ins Holz
    const b = AC.createOscillator(), bg = AC.createGain(); b.frequency.setValueAtTime(220, now); b.frequency.exponentialRampToValueAtTime(90, now + .08); bg.gain.setValueAtTime(.3, now); bg.gain.exponentialRampToValueAtTime(.001, now + .12); b.connect(bg); bg.connect(sfxBus); b.start(now); b.stop(now + .13);
    const s2 = AC.createBufferSource(); s2.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1400; o.gain.setValueAtTime(.25, now); o.gain.exponentialRampToValueAtTime(.001, now + .07); s2.connect(f); f.connect(o); s2.start(now, Math.random()); s2.stop(now + .08); return;
  }
  if (type === "saw") {    // Kettensäge
    const b = AC.createOscillator(), b2 = AC.createOscillator(), f = AC.createBiquadFilter(); b.type = "sawtooth"; b2.type = "square"; b.frequency.value = 118 + Math.random() * 10; b2.frequency.value = 236; f.type = "lowpass"; f.frequency.value = 1800;
    o.gain.setValueAtTime(.06, now); o.gain.setValueAtTime(.06, now + .1); o.gain.linearRampToValueAtTime(0, now + .14); b.connect(f); b2.connect(f); f.connect(o); b.start(now); b2.start(now); b.stop(now + .15); b2.stop(now + .15); return;
  }
  if (type === "fall") {   // Baum kracht zu Boden
    const s2 = AC.createBufferSource(); s2.buffer = noiseBuf; const f = AC.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(1200, now); f.frequency.exponentialRampToValueAtTime(200, now + .8);
    o.gain.setValueAtTime(.001, now); o.gain.linearRampToValueAtTime(.5, now + .05); o.gain.exponentialRampToValueAtTime(.001, now + 1); s2.connect(f); f.connect(o); s2.start(now); s2.stop(now + 1.05);
    const b = AC.createOscillator(), bg = AC.createGain(); b.frequency.setValueAtTime(70, now); b.frequency.exponentialRampToValueAtTime(30, now + .6); bg.gain.setValueAtTime(.35, now); bg.gain.exponentialRampToValueAtTime(.001, now + .7); b.connect(bg); bg.connect(sfxBus); b.start(now); b.stop(now + .72); return;
  }
  if (type === "crunch" || type === "break" || type === "turbo") {
    const len = type === "crunch" ? .09 : type === "break" ? .4 : .7;
    const s = AC.createBufferSource(); s.buffer = noiseBuf;
    const f = AC.createBiquadFilter(); f.type = "bandpass"; f.Q.value = type === "turbo" ? 1.5 : .8;
    f.frequency.setValueAtTime(type === "break" ? 1800 : type === "turbo" ? 400 : 2600, now);
    if (type === "turbo") f.frequency.exponentialRampToValueAtTime(3000, now + .5);
    o.gain.setValueAtTime(type === "break" ? .45 : type === "turbo" ? .3 : .14, now); o.gain.exponentialRampToValueAtTime(.001, now + len);
    s.connect(f); f.connect(o); s.start(now, Math.random()); s.stop(now + len);
    if (type === "break") { const b = AC.createOscillator(), bg = AC.createGain(); b.frequency.setValueAtTime(140, now); b.frequency.exponentialRampToValueAtTime(40, now + .3); bg.gain.setValueAtTime(.25, now); bg.gain.exponentialRampToValueAtTime(.001, now + .3); b.connect(bg); bg.connect(sfxBus); b.start(now); b.stop(now + .32); }
  } else {
    const osc = AC.createOscillator(); osc.type = type === "coin" ? "triangle" : "sine";
    const f0 = { pick: 880, coin: 1320, buy: 520, star: 990, quest: 660 }[type] || 600;
    osc.frequency.setValueAtTime(f0, now); osc.frequency.exponentialRampToValueAtTime(f0 * (type === "buy" || type === "quest" ? 2 : 1.5), now + .12);
    o.gain.setValueAtTime(.12, now); o.gain.exponentialRampToValueAtTime(.001, now + .22); osc.connect(o); osc.start(now); osc.stop(now + .24);
    if (type === "star" || type === "quest") { const o2 = AC.createOscillator(), g2 = AC.createGain(); o2.frequency.value = f0 * 1.5; g2.gain.setValueAtTime(.0001, now + .1); g2.gain.linearRampToValueAtTime(.09, now + .12); g2.gain.exponentialRampToValueAtTime(.001, now + .45); o2.connect(g2); g2.connect(sfxBus); o2.start(now + .1); o2.stop(now + .5); }
  }
}

// Musik: ruhige, arktische Klangflächen mit Glockentönen (pentatonisch, endlos)
// Musik-Stimmungen: je nach Zone, Tageszeit und Gefahr
const MOODS = {
  hell:     { ch: [[57, 64, 69, 72], [53, 60, 65, 69], [55, 62, 67, 71], [52, 59, 64, 67]], sc: [69, 72, 74, 76, 79, 81, 84, 86], beat: .42, p: [.7, .28] },
  nacht:    { ch: [[57, 60, 64, 69], [53, 57, 60, 65], [50, 57, 62, 65], [52, 55, 59, 64]], sc: [69, 71, 72, 76, 77, 81], beat: .6, p: [.55, .15] },
  vulkan:   { ch: [[52, 55, 59, 64], [53, 57, 60, 65], [52, 55, 59, 62], [50, 53, 57, 62]], sc: [64, 65, 67, 71, 72, 76], beat: .5, p: [.6, .25] },
  atlantis: { ch: [[60, 64, 67, 71], [62, 66, 69, 72], [57, 61, 64, 69], [59, 62, 66, 71]], sc: [72, 74, 76, 78, 79, 83, 86], beat: .34, p: [.8, .4] },
  gefahr:   { ch: [[57, 60, 63, 69], [56, 59, 62, 68], [57, 60, 63, 69], [58, 61, 64, 70]], sc: [69, 70, 72, 75, 76], beat: .3, p: [.9, .5] }
};
let mood = MOODS.hell;
export function setMood(name) { if (MOODS[name] && MOODS[name] !== mood) { mood = MOODS[name]; step = 0; } }
// Sprache: Android-Sprachausgabe (App) oder Browser-Sprachausgabe
export function speak(text) {
  if (!opts.voice) return;
  try { if (typeof Android !== "undefined" && Android.speak) { Android.speak(text); return; } } catch (e) {}
  try { const u = new SpeechSynthesisUtterance(text); u.lang = "de-DE"; u.rate = 1.05; u.pitch = .8; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {}
}
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
function musicTick() {
  if (!AC || !opts.music || AC.state !== "running" || sampleMusic) return;
  const now = AC.currentTime;
  if (nextNote < now) nextNote = now + .05;
  while (nextNote < now + .3) {
    const beat = mood.beat;
    if (step % 16 === 0) { pad(mood.ch[chordIx % mood.ch.length], nextNote, beat * 16); chordIx++; }
    if (Math.random() < (step % 4 === 0 ? mood.p[0] : mood.p[1])) bell(mood.sc[Math.floor(Math.random() * mood.sc.length)] - (Math.random() < .3 ? 12 : 0), nextNote);
    if (mood === MOODS.gefahr && step % 2 === 0) drum(nextNote, step % 8 === 0);
    nextNote += beat; step++;
  }
}
function drum(t, accent) {
  const o = AC.createOscillator(), g = AC.createGain(); o.frequency.setValueAtTime(accent ? 110 : 80, t); o.frequency.exponentialRampToValueAtTime(40, t + .25);
  g.gain.setValueAtTime(accent ? .18 : .1, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + .32);
}
function pad(notes, t, dur) {
  for (const n of notes) {
    const o = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
    o.type = "triangle"; o.frequency.value = mtof(n - 12); o.detune.value = Math.random() * 10 - 5;
    f.type = "lowpass"; f.frequency.value = 900;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + 2); g.gain.setValueAtTime(.035, t + dur - 2); g.gain.linearRampToValueAtTime(0, t + dur + .5);
    o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + .6);
  }
}
function bell(n, t) {
  const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain();
  o.type = "sine"; o2.type = "sine"; o.frequency.value = mtof(n); o2.frequency.value = mtof(n) * 2.76;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + 2.2);
  const g2 = AC.createGain(); g2.gain.value = .25; o2.connect(g2); g2.connect(g);
  o.connect(g); g.connect(musicBus);
  g.connect(echoIn);
  o.start(t); o2.start(t); o.stop(t + 2.3); o2.stop(t + 2.3);
}
