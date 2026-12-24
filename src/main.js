// Bootstrap: load the scene, then one clock drives state -> compositor -> life -> sound -> interface.
import { createGL } from './render/gl.js';
import { Compositor } from './render/compositor.js';
import { loadScene, loadPhoto } from './engine/scene.js';
import { State } from './engine/state.js';
import { Clock } from './engine/clock.js';
import { Quality } from './engine/quality.js';
import { Life } from './life/index.js';
import { Sound } from './audio/audio.js';
import { fetchNow } from './weather/now.js';
import { PhotoHold } from './render/photo-hold.js';
import { parseMoment, applyMoment } from './engine/url-params.js';
import { buildUI } from './ui/ui.js';
import { createMirror, fitStage, trackVisibleViewport } from './ui/menu.js';
import { Demo } from './ui/demo.js';
import { installMobilePan, rescueTapAfterDrag } from './ui/mobile-pan.js';
import { showStaticView } from './static-view.js';
import { SpecialScenes } from './special/scenes.js';
import { SceneError, reportSceneError } from './diagnostics.js';

const params = new URLSearchParams(location.search);
const QA = params.has('qa'), STILL = params.get('still') === '1', app = document.querySelector('#app');
// Explicit scene URLs and deterministic QA keep their chosen state; ordinary visits (and mistyped values) start live.
const moment = parseMoment(location.search), startLive = !QA && !Object.keys(moment).length;
const PHOTO_WAIT_MS = 8000;
const version = `версия ${__APP_COMMIT__} · ${__APP_BUILD_TIME__.slice(0, 16).replace('T', ' ')} UTC`;

const stage = document.createElement('div');
stage.id = 'stage';
const canvas = document.createElement('canvas');
canvas.id = 'gl'; canvas.setAttribute('role', 'img');
canvas.setAttribute('aria-label', 'Снимка на НДК и Южния парк с Витоша отзад, която се променя според часа, сезона и времето');
// Until the photographs of a newly chosen moment are ready the old frame stays; then it fades out from here.
const fade = document.createElement('canvas');
fade.id = 'fade'; fade.setAttribute('aria-hidden', 'true');
stage.append(canvas, fade);
const loading = document.createElement('div');
loading.className = 'loading'; loading.innerHTML = '<div>Зареждам снимката<span class="bar"><i></i></span></div>';
app.append(stage, loading);
let failed = false, bootStage = 'context', activeGL, activeClock, activeSound, activeState, activeSpecial, liveMode = startLive;
const lifetime = new AbortController();
const { signal } = lifetime;
const timers = [];
function showFallback(error, stage = bootStage, defaultReason = 'initialization-error') {
  if (failed) return;
  failed = true;
  const reason = reportSceneError(error, stage, false, defaultReason);
  const world = activeSpecial?.id || params.get('special');
  lifetime.abort();
  activeClock?.stop();
  try { activeSpecial?.destroy(); } catch (cleanupError) { reportSceneError(cleanupError, 'special-cleanup', true); }
  try { if (activeSound) { activeSound.disable(); activeSound.suspend(true); } }
  catch (cleanupError) { reportSceneError(cleanupError, 'audio-cleanup', true); }
  for (const timer of timers) clearInterval(timer);
  delete window.__app;
  showStaticView({ volcano: activeState?.S.volcano, special: world, reason, snapshot: activeState?.S, live: liveMode });
  if (activeGL && !activeGL.isContextLost()) activeGL.getExtension('WEBGL_lose_context')?.loseContext();
}
canvas.addEventListener('webglcontextlost', event => {
  showFallback(new SceneError('context-lost', 'context', event.statusMessage || 'WebGL context lost'));
}, { signal });

async function boot() {
  let gl;
  try { gl = activeGL = createGL(canvas); }
  catch (error) { throw new SceneError('context-create', 'context', error.message); }
  if (!gl) throw new SceneError('webgl-unavailable', 'context', 'Browser did not provide a WebGL2 context');
  if (failed) return;
  bootStage = 'scene';
  const scene = await loadScene(gl, params.get('scene') || 'ndk', { signal, onProgress: p => { loading.querySelector('i').style.width = Math.round(p * 100) + '%'; } });
  if (failed) return;
  if (scene.photos.master?.state !== 'ready') throw scene.photos.master?.error ?? new SceneError('scene-resource', 'scene', 'Missing master photograph');
  const state = new State(scene.cfg.location);
  activeState = state;
  if (params.get('volcano') === '1') state.S.volcano = true;
  let weatherRequest = 0;
  if (liveMode) state.setNow();
  bootStage = 'renderer';
  const comp = new Compositor(gl, scene);
  if (STILL) comp.view.zoom = 1;
  const mobile = matchMedia('(max-width: 820px), (max-height: 500px)');
  const sound = new Sound();
  activeSound = sound;
  const life = new Life(gl, scene, { hooks: { onPlane: d => sound.plane(d), onBolt: km => sound.thunder(km) } });
  comp.trafficLayer = life.trafficLayer;
  const clock = new Clock();
  activeClock = clock;
  const quality = new Quality({ mobile: matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700, fixed: QA });
  const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
  const applyReduced = () => { state.S.reducedMotion = reduceMq.matches || params.get('reduce') === '1'; };
  applyReduced(); reduceMq.addEventListener('change', applyReduced, { signal });
  installMobilePan(canvas, comp, () => state.S.reducedMotion);

  const resize = () => {
    if (failed) return;
    const dpr = Math.min(window.devicePixelRatio || 1, quality.dprCap) * quality.scale;
    const width = Math.max(2, Math.round(canvas.clientWidth * dpr)), height = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    comp.panEnabled = mobile.matches || canvas.clientWidth / canvas.clientHeight < 1.4; // the sides of the photograph are cut off
    comp.layout(width, height);
  };
  const canvasSize = new ResizeObserver(resize);
  canvasSize.observe(canvas);
  signal.addEventListener('abort', () => canvasSize.disconnect(), { once: true });
  quality.onChange = () => { comp.shadowSteps = quality.shadowSteps; comp.maxPhotos = quality.maxPhotos; resize(); }; quality.onChange();

  let demo, ui, special, wantFrame = false, leaving = 0;
  const photosReady = ids => Promise.race([Promise.all(ids.map(id => loadPhoto(gl, scene, id))), new Promise(resolve => setTimeout(resolve, PHOTO_WAIT_MS))]);
  const actions = {
    user() { liveMode = false; weatherRequest++; demo && demo.stop(); ui?.markSimulated(); },
    sound(on) { state.set('sound', on); if (on) { sound.enable(); sound.setVolume(state.S.vol); sound.suspend(document.hidden); } else sound.disable(); },
    volume(v) { sound.setVolume(v); },
    demo(start) {
      if (!start) { demo.stop(); return; }
      if (state.S.reducedMotion) { ui.say('Включено е намалено движение, затова демото не тръгва.'); return; }
      actions.user();
      void actions.exitSpecial();
      ui.hideIntro(); demo.start();
    },
    async now() {
      demo && demo.stop();
      liveMode = true;
      state.set('playing', false);
      syncLiveClock();
      ui.markRealNow();
      void actions.exitSpecial();
      return refreshLiveWeather();
    },
    saveFrame() { wantFrame = true; },
    specialManifest() { return special.loadManifest(); },
    selectSpecial(id) { return special.select(id); },
    /** Back to Sofia. The world stays on screen until Sofia's photographs for this moment are here. */
    async exitSpecial() {
      if (!special.active) return false;
      const id = special.id, request = ++leaving, missing = QA ? [] : comp.missing(state);
      if (missing.length) {
        ui.leavingWorld(true);
        await photosReady(missing);
        ui.leavingWorld(false);
        if (failed || request !== leaving || special.id !== id || !special.active) return false;
      }
      return special.exit();
    },
    specialSetting() { return special.setting(); },
    specialCondition(condition) { return special.setCondition(condition); },
    specialIntensity(value) { return special.setIntensity(value); },
  };
  bootStage = 'interface';
  ui = buildUI({ state, scene, version, actions, signal, host: app });
  trackVisibleViewport(signal);
  fitStage(ui.menu, signal);
  rescueTapAfterDrag(canvas, app, signal);
  const reflect = createMirror(stage);
  special = new SpecialScenes(stage, comp, state, id => { ui.syncSpecial(id); sound.setSpecialScene(id); sound.suspend(document.hidden); }, signal);
  special.onSetting = setting => ui.syncSpecialSetting(setting);
  activeSpecial = special;
  void special.loadManifest().then(manifest => { if (!failed) ui.setSpecialManifest(manifest); }).catch(error => reportSceneError(error, 'special-interface', true));
  if (liveMode) ui.markRealNow();
  demo = new Demo(state, ui, life);

  function syncLiveClock() {
    if (liveMode && !state.S.playing && !demo.on) state.setNow(); // the interface listens to the state
  }
  async function refreshLiveWeather() {
    if (!liveMode) return { ok: false, error: 'manual scene' };
    const requestId = ++weatherRequest;
    const r = await fetchNow(scene.cfg.location);
    // A slow response must never undo a user's later selection.
    if (failed || requestId !== weatherRequest || !liveMode) return r;
    syncLiveClock();
    if (r.ok) state.setLive(r);
    ui.setWeather(r);
    return r;
  }

  // parallax: pointer on desktop, gyroscope on phones; never in reduced motion
  const par = { tx: 0, ty: 0, x: 0, y: 0 };
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    stage.addEventListener('pointermove', e => { const r = stage.getBoundingClientRect(); par.tx = ((e.clientX - r.left) / r.width - 0.5) * 2; par.ty = ((e.clientY - r.top) / r.height - 0.5) * 2; }, { signal });
    stage.addEventListener('pointerleave', () => { par.tx = par.ty = 0; }, { signal });
  } else if ('DeviceOrientationEvent' in window) {
    addEventListener('deviceorientation', e => { if (e.gamma == null) return; par.tx = Math.max(-1, Math.min(1, e.gamma / 18)); par.ty = Math.max(-1, Math.min(1, ((e.beta ?? 45) - 45) / 18)); }, { passive: true, signal });
  }
  document.addEventListener('visibilitychange', () => {
    if (failed) return;
    sound.suspend(document.hidden);
    if (!document.hidden) { syncLiveClock(); if (liveMode) void refreshLiveWeather(); }
  }, { signal });

  addEventListener('online', () => { if (!failed && liveMode) { syncLiveClock(); void refreshLiveWeather(); } }, { signal });

  // URL state (also drives the QA grid): ?date=2026-07-15&h=18.5&w=rain&wind=.3&fog=.55&ui=0
  applyMoment(state, moment);
  if (params.get('flash') === '0') state.S.flashes = false;
  if (params.get('ui') === '0') document.body.classList.add('photo');
  state.settle(); ui.syncDate();
  // Keep the live wall clock exact without enabling accelerated time playback.
  timers.push(setInterval(() => { if (!document.hidden) syncLiveClock(); }, 1000));
  timers.push(setInterval(() => { if (!document.hidden && liveMode) void refreshLiveWeather(); }, 10 * 60 * 1000));

  let lifeEnabled = true, audioEnabled = true, mirrorEnabled = true, mirroredAt = 0;
  const downloadFrame = b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `sofia-ndk-${state.S.y}-${String(state.S.m + 1).padStart(2, '0')}-${String(state.S.d).padStart(2, '0')}-${String(Math.floor(state.S.hour)).padStart(2, '0')}${String(Math.floor(state.S.hour % 1 * 60)).padStart(2, '0')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); ui.say('Кадърът е запазен като PNG.', 2600); };
  const drawSofia = (dt, t) => {
    const reduced = state.S.reducedMotion;
    const blend = comp.render(state.snapshot(), t, { flash: lifeEnabled ? life.lightning.level : 0, boltX: life.lightning.boltX, fountainColor: life.ctx.fountainColor, reducedMotion: reduced, grain: quality.grain, effectDetail: quality.particles });
    if (lifeEnabled) {
      try { const ctx = life.context(state, blend, t, quality.particles); life.update(dt, ctx); life.draw(ctx, comp.view); }
      catch (error) {
        reportSceneError(error, 'life-effects', true);
        lifeEnabled = false;
        gl.disable(gl.SCISSOR_TEST); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        comp.trafficLayer = null; comp.prevKey = '';
        life.destroy();
      }
    }
    return blend;
  };
  // The old frame, once more, on top of the finished new one.
  const crossFade = t => {
    drawSofia(0, t);
    fade.width = canvas.width; fade.height = canvas.height;
    fade.getContext('2d').drawImage(canvas, 0, 0);
    fade.style.transition = 'none'; fade.style.opacity = 1; void fade.offsetWidth;
    fade.style.transition = ''; fade.style.opacity = 0;
  };
  const drawMirror = sofia => {
    if (!mirrorEnabled) return;
    // A world is drawn from several layers; under the menu a few frames per second are enough.
    const now = performance.now();
    if (!sofia && now - mirroredAt < 80) return;
    mirroredAt = now;
    try { reflect(canvas.width, canvas.height, ctx => { if (sofia) ctx.drawImage(canvas, 0, 0); else special.paint(ctx); }); }
    catch (error) { mirrorEnabled = false; reportSceneError(error, 'reflection', true); }
  };
  const hold = new PhotoHold(PHOTO_WAIT_MS);
  clock.add((dt, t) => {
    if (failed) return;
    try {
    if (!special.active) demo.update(dt);
    // QA chooses states directly and waits for the photographs itself.
    const step = hold.next(QA || special.active ? [] : comp.missing(state), performance.now());
    if (step === 'reveal' && !special.active) { crossFade(t); state.settle(); }
    if (step !== 'hold') state.update(dt);
    const reduced = state.S.reducedMotion, k = 1 - Math.exp(-dt / 0.5);
    par.x += ((reduced ? 0 : par.tx) - par.x) * k; par.y += ((reduced ? 0 : par.ty) - par.y) * k;
    comp.view.par = STILL ? [0, 0] : [comp.panEnabled ? 0 : par.x, par.y]; if (!special.active) comp.view.zoom = STILL ? 1 : reduced ? 1.03 : 1.035 + 0.012 * Math.sin(t * 0.05); // ?still=1: pixel-exact framing for QA
    comp.applyPan();
    let specialLight;
    try { special.layout(); specialLight = special.update(dt, state, quality.particles); }
    catch (error) { reportSceneError(error, 'special-effects', true); special.exit(); }
    let blend = { alt: state.sun.elevation };
    // Sofia keeps moving under a world until the world has covered it.
    const sofia = special.renderNormal || performance.now() < special.revealAt;
    if (sofia) {
      blend = drawSofia(dt, t);
      special.normalFrameReady();
    }
    if (audioEnabled) try {
      const setting = special.active && special.setting();
      if (setting) {
        sound.update(dt, { time: t, special: { id: special.id, condition: setting.condition, intensity: setting.intensity, light: specialLight } });
        if (specialLight?.flash) sound.thunder(.35 + (1 - setting.intensity) * .65, special.id === 'flood' ? .65 : 1);
      } else sound.update(dt, { env: state.V, season: state.season, alt: blend.alt, activity: state.activity, time: t });
    } catch (error) { audioEnabled = false; reportSceneError(error, 'audio', true); sound.disable(); }
    quality.update(clock.dtAvg, dt);
    drawMirror(sofia);
    if (wantFrame) { wantFrame = false; if (special.active) void special.capture().then(downloadFrame).catch(error => reportSceneError(error, 'capture', true)); else canvas.toBlob(downloadFrame, 'image/png'); }
    } catch (error) { showFallback(error, 'frame', 'runtime-error'); }
  });
  // The first frame must already be the right one: no green summer park on a winter night.
  if (!QA) await photosReady(comp.missing(state));
  if (failed) return;
  clock.start();
  loading.classList.add('gone'); setTimeout(() => loading.remove(), 900);

  const initialSpecial = params.get('special') ? special.select(params.get('special')).catch(error => ui.say(error.message, 8000)) : Promise.resolve();

  // stream the rest of the photographs in the background, nearest states first
  const rest = ['night', 'dawn-golden', 'dawn-bluehour', 'autumn', 'winter-snow', 'winter-night', 'fog', 'rain-night', 'evening-golden', 'evening-bluehour', 'spring'].filter(id => scene.photos[id]);
  (async () => { await initialSpecial; for (const id of rest.slice(0, quality.maxPhotos - 1)) { await special.whenInactive(); if (failed) break; await loadPhoto(gl, scene, id); await new Promise(r => setTimeout(r, 60)); } })();

  // Starting at the real current time takes priority over the former automatic demo.
  // The demo stays available through its explicit button, and intro via ?intro=1.
  if (!QA && params.get('ui') !== '0' && !mobile.matches && params.get('intro') === '1') ui.showIntro(state.S.reducedMotion);
  window.__app = { state, comp, clock, scene, gl, life, sound, ui, demo, quality, special, actions, version };
  if (liveMode) void refreshLiveWeather();
  if (import.meta.env.DEV) import('./ui/debug-overlay.js').then(d => { window.__app.debug = d.install({ scene, comp, life, clock }); }); // key D; stripped from production builds
}
void boot().catch(showFallback);
