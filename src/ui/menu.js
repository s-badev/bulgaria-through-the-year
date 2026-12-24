// The menu under the photograph (Bulgarian). Nothing lies on top of the picture.
// Shared by the interactive site (ui.js) and by photo mode (static-view.js), so it must not import the renderer.
import './menu.css';
import { formatClock } from '../engine/sun.js';
import { snowAllowed } from '../engine/blend.js';
import { VISIBLE_SPECIAL_SCENES, specialScene } from '../special/registry.js';

const MONTHS = ['януари', 'февруари', 'март', 'април', 'май', 'юни', 'юли', 'август', 'септември', 'октомври', 'ноември', 'декември'];
const SEASONS = [['spring', 'Пролет'], ['summer', 'Лято'], ['autumn', 'Есен'], ['winter', 'Зима']];
const WEATHERS = [['clear', 'Ясно'], ['cloudy', 'Облачно'], ['fog', 'Мъгла'], ['rain', 'Дъжд'], ['storm', 'Буря'], ['snow', 'Сняг']];
export const SEASON_NAMES = { spring: 'пролет', summer: 'лято', autumn: 'есен', winter: 'зима' };
export const WEATHER_NAMES = { clear: 'ясно', cloudy: 'облачно', fog: 'мъгла', rain: 'дъжд', storm: 'буря', snow: 'сняг' };
export const SNOW_NOTE = 'Сняг има само от ноември до април';
const icon = paths => `<svg viewBox="0 0 24 24" aria-hidden="true">${paths}</svg>`;
const buttons = (items, key) => items.map(([value, name]) => `<button class="b" type="button" data-${key}="${value}" aria-pressed="false">${name}</button>`).join('');
const slider = (id, name, cls = '', input = '') => `<label class="sl ${cls}">${name}<input class="${input}" id="${id}" type="range" min="0" max="1" step="0.01"></label>`;
const OPEN_METEO = 'href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer"';

// „Информация и права“ (#info и #infoText) е скрита по желание, но работи. За да се върне: махни hidden от бутона #info.
// На екрани над 1330px редът „Още“ го няма, затова за тях премести бутона и в .g.end до „Другата София“.
const markup = title => `<section id="menu" aria-label="Меню">
  <div class="row" id="top">
    <div class="head"><h1>${title}</h1><p id="status" role="status"></p><a id="credit" ${OPEN_METEO} hidden>Open-Meteo</a></div>
    <button class="b i" id="play" type="button">${icon('<path class="p1" d="M8 5v14l11-7z"/><path class="p2" d="M9 5v14M15 5v14"/>')}</button>
    <div class="when"><span id="clock">00:00</span><span id="date"></span></div>
    <div class="day"><input id="hour" type="range" min="0" max="24" step="0.01" aria-label="Час на деня"><span id="rise"></span><span id="set"></span></div>
    <div class="g icons">
      <button class="b i" id="sound" type="button" aria-pressed="false" aria-label="Звук" title="Звук">${icon('<path d="M4 9h4l5-4v14l-5-4H4zM17 9a4.5 4.5 0 0 1 0 6"/>')}</button>
      <button class="b i" id="shot" type="button" aria-label="Запази кадъра" title="Запази кадъра">${icon('<path d="M3 7h4l2-3h6l2 3h4v12H3z"/><circle cx="12" cy="13" r="3.6"/>')}</button>
      <button class="b i" id="more" type="button" aria-expanded="false" aria-controls="rowMore" aria-label="Още" title="Още">${icon('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/>')}</button>
      <button class="b i" id="hide" type="button" aria-label="Скрий менюто" title="Скрий менюто (H)">${icon('<path d="M6 9l6 6 6-6"/>')}</button>
    </div>
  </div>
  <div class="row only-sofia" id="main">
    <div class="g seg4" id="seasons" role="group" aria-label="Сезон">${buttons(SEASONS, 's')}</div>
    <div class="g seg6" id="weather" role="group" aria-label="Време">${buttons(WEATHERS, 'w')}</div>
    <span class="sr" id="snowNote" hidden>${SNOW_NOTE}</span>
    <div class="g sliders">${slider('wind', 'Вятър')}${slider('fog', 'Мъгла')}${slider('vol', 'Звук', '', 'vol')}</div>
    <div class="g end sp"><button class="b" id="demo" type="button" aria-pressed="false">Демо</button><button class="b" id="now" type="button" aria-pressed="false" title="Реалният час и време в София">Сега</button><button class="b" id="worlds" type="button" aria-expanded="false" aria-controls="rowWorlds">Другата София</button></div>
  </div>
  <div class="row" id="rowWorlds" hidden><div class="g" id="worldList" role="group" aria-label="Избери свят">${VISIBLE_SPECIAL_SCENES.map(scene => `<button class="b" type="button" data-special="${scene.id}" aria-pressed="false" disabled>${scene.id === 'abandoned' ? 'След 100 години без хора' : scene.name}</button>`).join('')}</div><button class="b sp" id="back" type="button">Обратно към София</button></div>
  <div class="row only-world" id="rowConds"><span class="lab">Атмосфера</span><div class="g" id="conds" role="group" aria-label="Атмосфера"></div>${slider('vol3', 'Звук', 'volw sp', 'vol')}</div>
  <div class="row" id="rowMore" hidden>${slider('wind2', 'Вятър')}${slider('fog2', 'Мъгла')}${slider('vol2', 'Звук', 'keep', 'vol')}
    <button class="b" id="info" type="button" aria-expanded="false" aria-controls="infoText" hidden>Информация и права</button></div>
  <div id="infoText" hidden>
    <p>Кадрите за сезоните, часа и времето са направени с изкуствен интелект върху една снимка, а маските, дълбочината и движението са изчислени. Всички изображения: <b>всички права запазени</b>. Изходният код: MIT (виж <a href="https://bulgaria-through-the-year.vercel.app/THIRD-PARTY-LICENSES.txt" target="_blank" rel="noopener">пълните лицензи</a>).</p>
    <ul>
      <li><b>Дълбочина:</b> Depth Anything V2 Small (Apache-2.0), Yang и др., 2024.</li>
      <li><b>Времето:</b> данни от <a ${OPEN_METEO}>Open-Meteo.com</a> (CC BY 4.0), при отваряне на сайта, докато е на живо, и при натискане на „Сега“.</li>
      <li><b>Слънцето:</b> алгоритъм на NOAA Solar Calculator (Jean Meeus), изчислено за София; изгрев и залез са намерени чрез търсене.</li>
      <li><b>Шрифт:</b> Manrope, © The Manrope Project Authors (SIL Open Font License 1.1).</li>
    </ul>
    <p>Симулация, не прогноза. Звукът е синтезиран в браузъра. Приложението не събира данни и не ползва бисквитки.</p>
  </div>
</section>`;

const node = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const press = (button, on) => button.setAttribute('aria-pressed', String(!!on));
export const fillTrack = input => input.style.setProperty('--v', (input.value - input.min) / (input.max - input.min) * 100 + '%');
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };

/** "дъжд и мъгла, 6°, вятър 6 км/ч": what Open-Meteo reports for Sofia right now. */
export function describeWeather({ label, temperature, windKmh }) {
  const parts = [label];
  if (Number.isFinite(temperature)) parts.push(`${Math.round(temperature)}°`);
  if (Number.isFinite(windKmh)) parts.push(`вятър\u00a0${Math.round(windKmh)}\u00a0км\u2060/\u2060ч`);
  return parts.join(', ');
}

/**
 * @param host   the #app element
 * @param title  heading of the scene
 * @param onEscape  returns true when it used the key (demo, introduction)
 */
export function createMenu(host, { title = 'София, НДК и Витоша', signal, onEscape = () => false }) {
  const menu = node(markup(title)), show = node('<button class="b" id="show" type="button" hidden>Покажи менюто</button>');
  host.append(menu, show);
  host.dataset.mode = 'sofia';
  const $ = selector => host.querySelector(selector), $$ = selector => [...host.querySelectorAll(selector)];
  const focus = el => el.focus({ preventScroll: true });
  const ROWS = { info: ['#info', '#infoText'], more: ['#more', '#rowMore'], worlds: ['#worlds', '#rowWorlds'] };
  let world = null;

  const isOpen = name => !$(ROWS[name][1]).hidden;
  function setRow(name, on) {
    const [button, row] = ROWS[name];
    $(row).hidden = !on;
    $(button).setAttribute('aria-expanded', String(on));
    if (name === 'more' && !on) setRow('info', false);
  }
  /** Escape closes the last thing opened. Inside a world its row stays: it holds the way back. */
  function closeLastRow() {
    const visible = name => isOpen(name) && $(ROWS[name][1]).getClientRects().length > 0;
    const name = ['info', 'more', 'worlds'].find(key => visible(key) && !(key === 'worlds' && world));
    if (!name) return false;
    setRow(name, false);
    focus($(ROWS[name][0]));
    return true;
  }
  for (const name of ['info', 'more', 'worlds']) $(ROWS[name][0]).addEventListener('click', () => setRow(name, !isOpen(name)));

  const isHidden = () => host.classList.contains('only') || document.body.classList.contains('photo');
  function setHidden(on) {
    document.body.classList.remove('photo'); // ?ui=0 starts without a menu; H brings it back
    host.classList.toggle('only', on);
    menu.inert = on;
    show.hidden = !on;
    focus(on ? show : $('#hide'));
  }
  $('#hide').addEventListener('click', () => setHidden(true));
  show.addEventListener('click', () => setHidden(false));
  addEventListener('keydown', event => {
    if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^[hхHХ]$/.test(event.key)) { setHidden(!isHidden()); event.preventDefault(); }
    else if (event.key === 'Escape') {
      if (host.classList.contains('only')) setHidden(false);
      else if (!onEscape() && !closeLastRow()) return;
      event.preventDefault();
    }
  }, { signal });
  // A disabled button gets no click and a finger sees no tooltip, so the reason goes to the status line.
  $('#weather').addEventListener('pointerdown', event => { if (event.target.closest?.('[data-w=snow]:disabled')) api.onSnowDisabled?.(SNOW_NOTE + '.'); });

  const api = {
    host, menu, show, $, $$, focus, setRow, isOpen, setHidden, isHidden,
    get world() { return world; },
    drawTime(state) {
      const { S } = state, hour = $('#hour'), text = formatClock(S.hour), play = $('#play'), label = S.playing ? 'Спри деня' : 'Пусни деня';
      hour.value = S.hour; fillTrack(hour); hour.setAttribute('aria-valuetext', text);
      setText($('#clock'), text);
      if (play.title !== label) { play.title = label; play.setAttribute('aria-label', label); play.dataset.on = String(S.playing); }
    },
    /** Date, sunrise and sunset, season, weather. `weather` is null while the real weather is not known. */
    drawMoment(state, weather = state.effectiveWeather) {
      const { S, times } = state, date = $('#date'), html = `${S.d} ${MONTHS[S.m]}<i> ${S.y} г.</i>`;
      if (date.dataset.html !== html) { date.dataset.html = html; date.innerHTML = html; }
      for (const [id, name] of [['rise', 'изгрев'], ['set', 'залез']]) {
        const mark = $('#' + id);
        mark.hidden = times[id] === null;
        if (!mark.hidden) { mark.style.left = times[id] / 24 * 100 + '%'; setText(mark, `${name} ${formatClock(times[id])}`); }
      }
      for (const button of $$('[data-s]')) press(button, button.dataset.s === state.seasonName);
      for (const button of $$('[data-w]')) press(button, button.dataset.w === weather);
      const snow = $('[data-w=snow]'), allowed = snowAllowed(state.doy);
      snow.disabled = !allowed; snow.title = allowed ? '' : SNOW_NOTE;
      if (allowed) snow.removeAttribute('aria-describedby'); else snow.setAttribute('aria-describedby', 'snowNote');
      this.drawTime(state);
    },
    setStatus(text) { setText($('#status'), text); },
    /** The green dot and the credit belong to the real data and appear only with it (CC BY 4.0). */
    setReal(on) { host.dataset.live = String(!!on); $('#credit').hidden = !on; },
    setWorlds(manifest) { for (const button of $$('[data-special]')) button.disabled = !manifest?.scenes?.[button.dataset.special]; },
    /** Switches the menu between Sofia and one of the other worlds. */
    setWorld(id, condition, onCondition) {
      const left = world && !id, hadFocus = menu.contains(document.activeElement);
      world = id;
      host.dataset.mode = id ? 'world' : 'sofia';
      setRow('worlds', !!id);
      for (const button of $$('[data-special]')) press(button, button.dataset.special === id);
      $('#conds').replaceChildren(...(id ? specialScene(id).conditions : []).map(([value, name]) => {
        const button = node(`<button class="b" type="button" data-condition="${value}">${name}</button>`);
        button.addEventListener('click', () => onCondition(value));
        return button;
      }));
      this.setCondition(condition);
      if (left && hadFocus) focus($('#worlds')); // "Обратно" has just disappeared
    },
    setCondition(condition) { for (const button of $$('[data-condition]')) press(button, button.dataset.condition === condition); },
  };
  return api;
}

/** In-app browsers with their own bars can report a taller page than what is visible. Pinch zoom must not count as that. */
export function trackVisibleViewport(signal) {
  const update = () => {
    const viewport = window.visualViewport, style = document.documentElement.style;
    if (!viewport || viewport.scale > 1.01) return;
    if (viewport.height >= innerHeight - 1) { style.removeProperty('--visible-height'); style.removeProperty('--visible-top'); return; }
    style.setProperty('--visible-height', `${viewport.height}px`);
    style.setProperty('--visible-top', `${viewport.offsetTop}px`);
  };
  update();
  addEventListener('resize', update, { signal });
  window.visualViewport?.addEventListener('resize', update, { signal });
  window.visualViewport?.addEventListener('scroll', update, { signal });
}

/**
 * Phone: the photograph runs a little under the see-through menu, and its reflection fills the rest.
 * Opening more rows covers the picture; it must not resize it.
 */
export function fitStage({ host, menu, show, isOpen, $ }, signal) {
  const heights = new Map(); // menu height without the extra rows, per window size
  const fit = () => {
    const key = `${host.clientWidth}x${host.clientHeight}`, open = menu.offsetHeight;
    const extra = isOpen('worlds') || isOpen('more') || host.dataset.mode === 'world' || $('#reasonText')?.hidden === false;
    // The tallest plain menu counts: a status line that wraps and unwraps must not make the picture jump.
    if (open && (!heights.has(key) || !extra && open > heights.get(key))) heights.set(key, open);
    const free = host.clientHeight - (open ? heights.get(key) : show.offsetHeight);
    host.style.setProperty('--stageH', Math.min(host.clientHeight, Math.round(free * 1.22)) + 'px');
  };
  const observer = new ResizeObserver(fit);
  observer.observe(menu); observer.observe(host);
  signal?.addEventListener('abort', () => observer.disconnect(), { once: true });
  fit();
}

/** Reflection under the photograph, drawn on a canvas so that it works in every browser. */
export function createMirror(stage) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
  canvas.id = 'mirror'; canvas.setAttribute('aria-hidden', 'true');
  stage.after(canvas);
  /** paint(ctx) draws the picture as it looks in the stage, width x height pixels. */
  return (width, height, paint) => {
    const shown = canvas.clientHeight;
    if (!shown || !stage.clientHeight || !ctx) return;
    const scale = .5; // it lies under the menu: half the pixels look the same
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(shown * height / stage.clientHeight * scale));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    // only the park strip under the NDK is mirrored (stretched to fit), so no upside-down building shows
    const strip = Math.min(h, Math.round(height * scale * .26)), stretch = h / strip;
    ctx.setTransform(scale, 0, 0, -stretch * scale, 0, height * scale * stretch);
    paint(ctx);
  };
}
