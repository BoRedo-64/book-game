// Background music + sound effects on one Web Audio context.
// Browsers keep audio locked until the first tap, so everything waits for that.
const DEFAULT_HOME = 'assets/audio/home.mp3';
const SRC = {
  home: readStr('pl-bgm') || DEFAULT_HOME, // the song picked in the shop; remembered here so it can preload before sign-in
  battle: 'assets/audio/battle.mp3',
  evolve: 'assets/audio/evolve.mp3',
  level: 'assets/audio/level-up.mp3',
};
const MUSIC_VOL = 0.35, SFX_VOL = 0.9, PREVIEW_VOL = 0.5, FADE = 0.6;

function readStr(k) { try { const v = localStorage.getItem(k); return v?.startsWith('assets/audio/') ? v : null; } catch { return null; } }
const read = (k) => { try { return localStorage.getItem(k) !== 'off'; } catch { return true; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
export const prefs = { music: read('pl-music'), sfx: read('pl-sfx') };

// iOS: mix with the reader's own podcasts/audiobooks instead of stopping them.
try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* unsupported */ }

const Ctx = window.AudioContext || window.webkitAudioContext;
const ctx = Ctx ? new Ctx() : null;
const musicBus = ctx?.createGain(), sfxBus = ctx?.createGain(), previewBus = ctx?.createGain();
if (ctx) {
  musicBus.gain.value = prefs.music ? MUSIC_VOL : 0; musicBus.connect(ctx.destination);
  sfxBus.gain.value = SFX_VOL; sfxBus.connect(ctx.destination);
  previewBus.gain.value = PREVIEW_VOL; previewBus.connect(ctx.destination);
}

// Decoded audio, by URL. A name from SRC or a plain URL both work.
const buffers = {};
function load(name) {
  const url = SRC[name] || name;
  return (buffers[url] ||= fetch(url).then((r) => r.arrayBuffer())
    .then((data) => new Promise((ok, bad) => ctx.decodeAudioData(data, ok, bad)))
    .catch((e) => { delete buffers[url]; throw e; }));
}
// A decoded 3-minute song takes ~60 MB, so drop songs that are no longer home, battle or playing.
function forget(url) {
  if (url && playing?.url !== url && !Object.values(SRC).includes(url)) delete buffers[url];
}

let want = null, playing = null; // want = 'home' | 'battle' | null; playing = { url, src, gain }
let unlocked = false;

async function sync() {
  if (!ctx || !unlocked || !prefs.music) return;
  const url = want && SRC[want];
  if (playing?.url === url) return;
  if (playing) { // fade the old track out
    const old = playing; playing = null;
    old.gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 3);
    setTimeout(() => { old.src.stop(); forget(old.url); }, FADE * 1000 + 200);
  }
  if (!url) return;
  let buf;
  try { buf = await load(url); } catch { return; }
  if ((want && SRC[want]) !== url || playing || !prefs.music) return sync(); // changed while loading
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  src.buffer = buf; src.loop = true;
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.setTargetAtTime(1, ctx.currentTime, FADE / 3);
  src.connect(gain).connect(musicBus);
  src.start();
  playing = { url, src, gain };
}

/** Which music should be playing: 'home', 'battle' or null. Safe to call on every render. */
export function music(name) {
  if (want === name) return;
  want = name;
  sync();
}

/** The song to play as 'home' music (a URL). Crossfades if it's playing now. Safe to call on every render. */
export function setHome(url) {
  if (!url || SRC.home === url) return;
  const old = SRC.home;
  SRC.home = url; write('pl-bgm', url);
  forget(old);
  sync();
}

/** Play a one-shot effect ('evolve', 'level'). Ducks the music while it plays. */
export async function sfx(name) {
  if (!ctx || !prefs.sfx || !SRC[name]) return;
  let buf;
  try { buf = await load(name); } catch { return; }
  if (ctx.state !== 'running') return;
  const src = ctx.createBufferSource();
  src.buffer = buf; src.connect(sfxBus);
  const t = ctx.currentTime, g = musicBus.gain;
  if (prefs.music) {
    g.cancelScheduledValues(t); g.setTargetAtTime(MUSIC_VOL * 0.15, t, 0.05);
    g.setTargetAtTime(MUSIC_VOL, t + buf.duration, 0.4);
  }
  src.start();
}

// ---------- shop previews ----------
// One short sample at a time. The background music fades out while it plays and back in after.
// Previews play even with music turned off in Settings: the player asked for them.
let prev = null; // { id, onChange, t0, src, gain }

function duck(on) {
  if (!ctx) return;
  const t = ctx.currentTime, g = musicBus.gain;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(on ? 0 : prefs.music ? MUSIC_VOL : 0, t, on ? 0.12 : 0.35);
}

/** The preview playing now: { id, elapsed } (elapsed in seconds, null while it loads), or null. */
export const previewing = () => (prev ? { id: prev.id, elapsed: prev.t0 == null ? null : ctx.currentTime - prev.t0 } : null);

/** Play (or stop, if it's already playing) the sample `url` for shop item `id`. onChange runs when it starts and ends. */
export async function preview(id, url, onChange) {
  if (!ctx) return;
  const again = prev?.id === id;
  stopPreview();
  if (again) return;
  const me = (prev = { id, onChange, t0: null });
  onChange?.();
  let buf;
  try {
    buf = await load(url);
    if (ctx.state !== 'running') await ctx.resume();
  } catch { /* fall through: nothing to play */ }
  if (prev !== me) return; // stopped or replaced while loading
  if (!buf || ctx.state !== 'running') { prev = null; onChange?.(); return; }
  const src = ctx.createBufferSource(), gain = ctx.createGain();
  src.buffer = buf; src.connect(gain).connect(previewBus);
  src.onended = () => { if (prev === me) { prev = null; duck(false); onChange?.(); } };
  duck(true);
  src.start();
  Object.assign(me, { src, gain, t0: ctx.currentTime });
  onChange?.();
}

/** Stop the shop preview, if one is playing. */
export function stopPreview() {
  const p = prev;
  if (!p) return;
  prev = null;
  if (p.src) {
    p.src.onended = null;
    p.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    setTimeout(() => { try { p.src.stop(); } catch { /* already stopped */ } }, 200);
    duck(false);
  }
  p.onChange?.();
}

export function setPref(kind, on) {
  prefs[kind] = on; write(kind === 'music' ? 'pl-music' : 'pl-sfx', on ? 'on' : 'off');
  if (kind === 'music' && ctx) {
    musicBus.gain.cancelScheduledValues(ctx.currentTime);
    musicBus.gain.setTargetAtTime(on ? MUSIC_VOL : 0, ctx.currentTime, 0.15);
    if (on) sync();
    else if (playing) { const p = playing; playing = null; setTimeout(() => p.src.stop(), 800); }
  }
}

// Download + decode the home music (the song last picked on this device) and jingles
// straight away (decoding works before the unlock), so the first tap can start the
// music instantly instead of after a 1-3 MB download. The battle theme follows once
// the app is unlocked.
export const ready = ctx ? Promise.allSettled(['home', 'evolve', 'level'].map(load)) : Promise.resolve();

/** True while the browser still needs a tap before music can play. */
export const needsTap = () => !!ctx && ctx.state !== 'running' && prefs.music;

// Unlock on the first user gesture, then preload the rest quietly.
function unlock() {
  if (!ctx) return;
  // iOS only unlocks if a sound starts inside the tap itself: play one silent sample.
  try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch { /* ignore */ }
  ctx.resume().then(() => {
    if (ctx.state !== 'running') return;
    unlocked = true;
    ['pointerdown', 'touchend', 'click', 'keydown'].forEach((t) => document.removeEventListener(t, unlock, true));
    sync();
    Object.keys(SRC).forEach((n) => load(n).catch(() => {}));
  }).catch(() => {});
}
['pointerdown', 'touchend', 'click', 'keydown'].forEach((t) => document.addEventListener(t, unlock, true));

// Go quiet when the app is in the background.
document.addEventListener('visibilitychange', () => {
  if (!ctx || !unlocked) return;
  if (document.hidden) ctx.suspend(); else ctx.resume();
});
// iOS can 'interrupt' the audio (calls, Siri, lock screen); pick it back up on the next tap.
ctx?.addEventListener?.('statechange', () => {
  if (unlocked && ctx.state !== 'running' && !document.hidden) {
    unlocked = false;
    ['pointerdown', 'touchend', 'click', 'keydown'].forEach((t) => document.addEventListener(t, unlock, true));
  }
});
