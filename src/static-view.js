import './static-view.css';
import { SPECIAL_BASE, specialScene } from './special/registry.js';
import { State } from './engine/state.js';
import { snowAllowed } from './engine/blend.js';
import { applyMoment, parseMoment } from './engine/url-params.js';
import { fetchNow } from './weather/now.js';
import { createMenu, createMirror, describeWeather, fitStage, press, trackVisibleViewport, SEASON_NAMES, WEATHER_NAMES } from './ui/menu.js';
import { solarMix } from './special/lighting.js';
import { plateWeights } from './special/plates.js';
import { SpecialMoon } from './special/moon.js';
import { reportSceneError } from './diagnostics.js';

const reasons = {
  lite: 'Избран е режимът ?lite=1.',
  'webgl-unavailable': 'Браузърът не предостави WebGL2 контекст.',
  'context-create': 'Възникна грешка при създаване на WebGL2 контекста.',
  'context-lost': 'Връзката с графичния процесор беше прекъсната.',
  'shader-compile': 'Графичният драйвер не успя да компилира шейдър.',
  'program-link': 'Графичният драйвер не успя да свърже шейдърите.',
  framebuffer: 'Графичният буфер не можа да се подготви.',
  'gpu-resource': 'Не можа да се подготви графичен ресурс.',
  'scene-resource': 'Липсва или не може да се прочете файл от сцената.',
  'module-load': 'Кодът за интерактивния изглед не можа да се зареди.',
  'initialization-error': 'Възникна грешка при стартиране на интерактивния изглед.',
  'runtime-error': 'Възникна грешка по време на интерактивното показване.',
};

const MASTER = '/scenes/ndk/photos/master.webp';
const SOFIA = { lat: 42.6977, lon: 23.3219, timeZone: 'Europe/Sofia' };
// Short names for the status line; the full sentence is behind "Причина".
const MODES = { lite: 'Фоторежим', 'webgl-unavailable': 'Без WebGL2', 'context-create': 'Без WebGL2', 'context-lost': 'Графиката прекъсна' };

/** A photographic (non-WebGL) version of the site with the same menu. `snapshot` is the state of the interactive view it replaces. */
export function showStaticView({ volcano, special: requestedSpecial, reason = 'initialization-error', snapshot, live } = {}) {
  const app = document.querySelector('#app');
  if (!app || app.classList.contains('static-view')) return;
  const query = new URLSearchParams(location.search), moment = parseMoment(location.search);
  volcano ??= query.get('volcano') === '1';
  requestedSpecial ??= query.get('special');
  live ??= !query.has('qa') && !Object.keys(moment).length;
  document.body.classList.toggle('photo', !snapshot && query.get('ui') === '0');
  app.className = 'static-view';
  app.dataset.reason = reason;
  const view = document.createElement('div');
  view.id = 'stage';
  const photo = document.createElement('img');
  photo.id = 'still';
  photo.alt = 'НДК и Витоша';
  photo.decoding = 'async';
  view.append(photo);
  const moon = new SpecialMoon();
  let pan = 0.5, drag = null, frame = null, reflect = null;
  function drawMirror() {
    if (!reflect || !frame || !photo.complete || !photo.naturalWidth) return;
    const [left, top, width, height, w, h] = frame;
    reflect(w, h, ctx => ctx.drawImage(photo, left, top, width, height));
  }
  function position() {
    photo.style.objectPosition = `${pan * 100}% center`;
    const w = view.clientWidth, h = view.clientHeight, imageW = Math.max(w, h * 1672 / 941), imageH = imageW * 941 / 1672;
    const left = -(imageW - w) * pan, top = -(imageH - h) / 2;
    frame = [left, top, imageW, imageH, w, h];
    moon.layout(left, top, imageW, imageH);
    const art = view.querySelector('.static-volcano-art svg');
    if (art) Object.assign(art.style, { width: `${imageW}px`, height: `${imageH}px`, left: `${left}px`, top: `${top}px` });
    drawMirror();
  }
  view.addEventListener('pointerdown', event => {
    if (event.target !== photo || !event.isPrimary || event.button !== 0) return;
    event.preventDefault();
    drag = { id: event.pointerId, x: event.clientX };
    view.setPointerCapture(event.pointerId);
  });
  view.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const imageW = Math.max(view.clientWidth, view.clientHeight * 1672 / 941), range = imageW - view.clientWidth;
    if (range > 0) pan = Math.max(0, Math.min(1, pan - (event.clientX - drag.x) / range));
    drag.x = event.clientX;
    position();
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(type, event => { if (drag?.id === event.pointerId) drag = null; });
  if (volcano) {
    view.classList.add('static-volcano');
    const overlay = document.createElement('div');
    overlay.className = 'static-volcano-art';
    overlay.setAttribute('aria-hidden', 'true');
    overlay.innerHTML = `<svg viewBox="0 0 1672 941" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs><radialGradient id="craterGlow"><stop stop-color="#ff9e39" stop-opacity=".8"/><stop offset="1" stop-color="#e24b18" stop-opacity="0"/></radialGradient><radialGradient id="ash"><stop stop-color="#25222a" stop-opacity=".78"/><stop offset="1" stop-color="#25222a" stop-opacity="0"/></radialGradient></defs>
      <ellipse class="ash" cx="1017" cy="145" rx="85" ry="57" fill="url(#ash)"/>
      <ellipse cx="1017" cy="191" rx="55" ry="27" fill="url(#craterGlow)"/>
      <g fill="none" stroke-linecap="round" stroke-linejoin="round">
        <path d="M1017 191 Q977 222 915 246 T786 300 M1017 191 Q1052 211 1101 249 T1190 305" stroke="#d94c1b" stroke-opacity=".7" stroke-width="9"/>
        <path d="M1017 191 Q977 222 915 246 T786 300 M1017 191 Q1052 211 1101 249 T1190 305" stroke="#ffb049" stroke-opacity=".9" stroke-width="3"/>
      </g><circle cx="1017" cy="190" r="9" fill="#ffbd63"/>
    </svg>`;
    view.append(overlay);
  }

  // The photographic path must be useful even when a WebGL2 context or shader fails.
  // It shares real Sofia solar calculations and the registered world photographs.
  const timeState = new State({ lat: 42.6977, lon: 23.3219 });
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  timeState.setNow();
  applyMoment(timeState, moment);
  if (snapshot && !live) {
    timeState.setDate(snapshot.y, snapshot.m, snapshot.d);
    timeState.setHour(snapshot.hour);
    timeState.setWeather(snapshot.weather);
  }
  timeState.settle();

  app.replaceChildren(view);
  const menu = createMenu(app, {
    onEscape() {
      if (reasonText.hidden) return false;
      showReason(false); menu.focus($('#reason'));
      return true;
    },
  }), { $, $$ } = menu;
  // The renderer is what these need.
  $('.sliders').hidden = true; $('#more').hidden = true; $('.volw').hidden = true;
  for (const id of ['#sound', '#shot', '#demo']) { $(id).disabled = true; $(id).title = 'Няма го във фоторежим'; }
  const help = document.createElement('div');
  help.className = 'g help';
  help.innerHTML = '<button class="b" id="reason" type="button" aria-expanded="false" aria-controls="reasonText">Причина</button><button class="b" id="retry" type="button">Пусни анимацията</button>';
  const reasonText = document.createElement('p');
  reasonText.id = 'reasonText'; reasonText.hidden = true;
  reasonText.textContent = reasons[reason] ?? reasons['initialization-error'];
  menu.menu.append(reasonText);
  const showReason = on => { reasonText.hidden = !on; $('#reason').setAttribute('aria-expanded', String(on)); };
  let active = null, condition = null, playing = false, manifestData = null, info = null, weatherRequest = 0;
  let currentSrc = null, pendingSrc = null, imageRequest = 0, photoWorld = null;
  let manifestPromise, lastFrame, raf, note = '';
  const failedPhotos = new Set();

  function srcFor(asset, key) {
    const part = key === 'base' ? asset : asset.variants?.[key];
    if (!part) return null;
    const keyName = part.webp ? 'webp' : 'source';
    const name = part[keyName], hash = part.renderHash || part.hash || asset.hash || '';
    return SPECIAL_BASE + encodeURI(name) + (hash ? '?v=' + hash.slice(0, 12) : '');
  }
  function loadManifest() {
    if (!manifestPromise) manifestPromise = fetch(SPECIAL_BASE + 'manifest.json')
      .then(response => { if (!response.ok) throw new Error('manifest ' + response.status); return response.json(); })
      .then(data => {
        manifestData = data;
        menu.setWorlds(data);
        return data;
      }).catch(error => {
        reportSceneError(error, 'special-manifest', true, 'scene-resource');
        note = 'Снимките на другите светове не са достъпни.';
        sync();
        return { scenes: {} };
      });
    return manifestPromise;
  }
  function photoForCurrentState() {
    if (active && manifestData?.scenes?.[active]) {
      const scene = specialScene(active), asset = manifestData.scenes[active];
      const weights = plateWeights(scene, asset, timeState.sun, { condition, intensity: .65 });
      const key = [...weights.keys()].sort((a, b) => weights.get(b) - weights.get(a))[0];
      return srcFor(asset, key);
    }
    const mix = solarMix(timeState.sun), season = timeState.seasonName, w = timeState.effectiveWeather;
    let key;
    if (mix.night > .6) key = season === 'winter' ? 'winter-night' : ['rain', 'storm'].includes(w) ? 'rain-night' : 'night';
    else if (w === 'fog') key = 'fog';
    else if (season === 'winter' || w === 'snow') key = 'winter-snow';
    // The golden photograph is green and sunny: only for a clear sky outside winter.
    else if (mix.twilight > .65 && w === 'clear') key = 'dawn-golden';
    else if (season === 'autumn') key = 'autumn';
    else key = 'master';
    return '/scenes/ndk/photos/' + key + '.webp';
  }
  function swapPhotograph(nextSrc) {
    if (!nextSrc || nextSrc === pendingSrc) return;
    const token = ++imageRequest;
    pendingSrc = null;
    if (nextSrc === currentSrc || failedPhotos.has(nextSrc)) return;
    pendingSrc = nextSrc;
    const world = active;
    const next = new Image();
    next.onload = () => {
      if (token !== imageRequest) return;
      photo.src = nextSrc;
      currentSrc = nextSrc;
      photoWorld = world;
      pendingSrc = null;
      updateMoon();
      photo.decode().then(drawMirror, () => {});
    };
    next.onerror = () => {
      if (token !== imageRequest) return;
      pendingSrc = null;
      failedPhotos.add(nextSrc);
      reportSceneError(new Error(`Could not load ${new URL(nextSrc, location.href).pathname}`), 'static-photo', true, 'scene-resource');
      if (!currentSrc) swapPhotograph(MASTER);
    };
    next.src = nextSrc;
  }
  function updateMoon() {
    const id = photoWorld === active ? active : null;
    if (moon.mount(view, id, photo.nextSibling)) position();
    if (!id) return;
    const isDay = /-(day|overcast)\./.test(currentSrc);
    moon.update(timeState.sun, { condition, intensity: .65 }, timeState.S.hour, reduced.matches, isDay ? 0 : 1);
  }
  function statusText() {
    if (note) return note;
    const mode = MODES[reason] ?? 'Фоторежим';
    if (active) return `${mode}. Другата София: ${specialScene(active).name}`;
    if (!live) return `${mode}. Симулация: ${SEASON_NAMES[timeState.seasonName]}, ${WEATHER_NAMES[timeState.effectiveWeather]}`;
    return info?.ok ? `${mode}. В момента: ${describeWeather(info)}` : info ? 'Няма връзка с Open-Meteo. Часът е реален, времето не е.' : `${mode}. Проверявам времето в София`;
  }
  function sync() {
    timeState.settle();
    menu.drawMoment(timeState, live && !info?.ok ? null : timeState.effectiveWeather);
    menu.setCondition(condition);
    menu.setStatus(statusText());
    menu.setReal(live && !!info?.ok && !active && !note);
    press($('#now'), live && !active);
    swapPhotograph(photoForCurrentState());
    updateMoon();
  }
  async function refreshWeather() {
    if (!live) return;
    const request = ++weatherRequest, result = await fetchNow(SOFIA);
    if (!live || request !== weatherRequest) return;
    info = result;
    if (!playing) timeState.setNow();
    if (result.ok) timeState.setLive(result);
    sync();
  }
  const manual = () => { live = false; info = null; note = ''; weatherRequest++; };
  function setPlaying(on) {
    playing = on;
    timeState.set('playing', on);
    cancelAnimationFrame(raf);
    if (on) { lastFrame = performance.now(); raf = requestAnimationFrame(step); }
  }
  /** Sofia or, with an id, one of the other worlds. Help stays in the row that is visible. */
  function showWorld(id) {
    active = id;
    condition = id ? specialScene(id).defaultCondition : null;
    note = '';
    menu.setWorld(id, condition, value => { condition = value; sync(); });
    (id ? $('#rowConds') : $('.end')).append(help);
    sync();
  }
  function selectWorld(id) {
    if (specialScene(id) && manifestData?.scenes?.[id]) showWorld(id);
  }
  for (const button of $$('[data-s]')) button.addEventListener('click', () => {
    manual(); timeState.setSeason(button.dataset.s);
    if (timeState.S.weather === 'snow' && !snowAllowed(timeState.doy)) timeState.setWeather('rain');
    sync();
  });
  for (const button of $$('[data-w]')) button.addEventListener('click', () => { manual(); timeState.setWeather(button.dataset.w); sync(); });
  menu.onSnowDisabled = text => { note = text; sync(); note = ''; };
  $('#hour').addEventListener('input', event => { manual(); timeState.setHour(Math.min(+event.target.value, 23.999)); sync(); });
  $('#play').addEventListener('click', () => { manual(); setPlaying(!playing); sync(); });
  $('#now').addEventListener('click', async () => {
    setPlaying(false); live = true; info = null; note = '';
    timeState.setNow(); sync();
    $('#now').setAttribute('aria-busy', 'true');
    await refreshWeather();
    $('#now').removeAttribute('aria-busy');
  });
  $('#worlds').addEventListener('click', () => void loadManifest());
  for (const button of $$('[data-special]')) button.addEventListener('click', () => selectWorld(button.dataset.special));
  $('#back').addEventListener('click', () => { if (active) showWorld(null); else { menu.setRow('worlds', false); menu.focus($('#worlds')); } });
  help.querySelector('#reason').addEventListener('click', () => showReason(reasonText.hidden));
  help.querySelector('#retry').addEventListener('click', () => { const next = new URL(location.href); next.searchParams.delete('lite'); location.assign(next.href); });

  showWorld(null);
  trackVisibleViewport();
  fitStage(menu);
  reflect = createMirror(view);
  photo.addEventListener('load', drawMirror);
  position();
  const sizes = new ResizeObserver(position);
  sizes.observe(view); sizes.observe($('#mirror'));
  if (requestedSpecial) void loadManifest().then(() => selectWorld(requestedSpecial));
  void refreshWeather();
  const realTime = () => { if (document.hidden || !live) return; if (!playing) timeState.setNow(); sync(); void refreshWeather(); };
  document.addEventListener('visibilitychange', realTime);
  addEventListener('online', realTime);
  setInterval(() => { if (live && !playing && !document.hidden) { timeState.setNow(); sync(); } }, 1000);
  setInterval(realTime, 10 * 60 * 1000);
  function step(now) {
    if (!view.isConnected || !playing) return;
    const dt = Math.min((now - lastFrame) / 1000, .2);
    lastFrame = now;
    const previousHour = timeState.S.hour;
    timeState.setHour(previousHour + dt * 24 / 60);
    if (timeState.S.hour < previousHour) timeState.setDate(timeState.S.y, timeState.S.m, timeState.S.d + 1);
    sync();
    raf = requestAnimationFrame(step);
  }
}
