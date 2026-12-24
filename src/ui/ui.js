// Interface of the interactive site: connects the menu to the state, the demo, the sound and the other worlds.
import { createMenu, describeWeather, fillTrack, press, SEASON_NAMES, WEATHER_NAMES } from './menu.js';
import { snowAllowed } from '../engine/blend.js';
import { specialScene } from '../special/registry.js';

const INTRO = `<div class="intro gone" id="intro" role="dialog" aria-labelledby="introTitle" aria-describedby="introText">
  <h2 id="introTitle">Жива снимка на София</h2>
  <p id="introText">НДК, Южният парк и Витоша през денонощието, сезоните и времето. Можеш да пуснеш демото от бутона „Демо“. Плъзни часа, смени сезона, пусни мъгла, буря или сняг, или натисни „Сега“ за реалното време в София.</p>
  <div class="g"><button class="b" id="introSound" type="button">Демо със звук</button><button class="b" id="introKeep" type="button">Гледай демото</button><button class="b" id="introExplore" type="button">Разгледай сам</button></div></div>`;

export function buildUI({ state, scene, version, actions, signal, host }) {
  const S = state.S;
  // `weather` of the live mode: 'load' while asking Open-Meteo, 'ok' with `info`, 'off' when it cannot be reached
  let live = false, weather = 'load', info = null, demoOn = false, note = '', noteTimer = 0;
  const introOpen = () => !$('#intro').classList.contains('gone');
  const menu = createMenu(host, {
    title: scene.cfg.title.replace(' · ', ', '), signal,
    onEscape() {
      if (introOpen()) { actions.demo(false); ui.hideIntro(); return true; }
      if (demoOn) { actions.demo(false); return true; }
      return false;
    },
  });
  const { $, $$ } = menu;
  host.insertAdjacentHTML('beforeend', `${INTRO}<span id="version" hidden aria-hidden="true">${version}</span>`);

  // ---- status line: the only place for messages ----
  function statusText() {
    if (note) return note;
    if (demoOn) return 'Демо: един ден и една година';
    if (menu.world) return `Другата София: ${specialScene(menu.world).name}`;
    if (!live) return `Симулация: ${SEASON_NAMES[state.seasonName]}, ${WEATHER_NAMES[state.effectiveWeather]}${S.fogAmt > 0 && S.weather !== 'fog' ? ' и мъгла' : ''}`;
    if (weather === 'ok') return `В момента: ${describeWeather(info)}`;
    return weather === 'load' ? 'Проверявам времето в София' : 'Няма връзка с Open-Meteo. Часът е реален, времето не е.';
  }
  function drawStatus() {
    menu.setStatus(statusText());
    menu.setReal(live && weather === 'ok' && !menu.world && !note && !demoOn);
    press($('#now'), live && !menu.world);
  }
  function say(text, ms = 5000) {
    note = text; clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note = ''; drawStatus(); }, ms);
    drawStatus();
  }
  const foggy = () => S.fogAmt != null ? S.fogAmt > 0 : S.live ? S.live.fog > .3 : S.weather === 'fog';
  function drawSliders() {
    for (const [ids, value] of [[['wind', 'wind2'], S.wind], [['fog', 'fog2'], foggy() ? S.fogLvl : 0], [['vol', 'vol2', 'vol3'], S.vol]])
      for (const id of ids) { const input = $('#' + id); input.value = value; fillTrack(input); }
  }
  function draw() {
    menu.drawMoment(state, live && weather !== 'ok' ? null : state.effectiveWeather);
    drawSliders();
    drawStatus();
  }

  const ui = {
    menu, say,
    toast: say,
    caption(text) { say(text, 3400); },
    /** The real clock of Sofia is on; its weather arrives with setWeather(). */
    markRealNow() { live = true; if (!info) weather = 'load'; note = ''; draw(); },
    markSimulated() { if (!live && !note) return; live = false; info = null; note = ''; draw(); },
    setWeather(result) { info = result.ok ? result : null; weather = result.ok ? 'ok' : 'off'; draw(); },
    syncTime() { menu.drawTime(state); },
    syncDate: draw, syncWeather: draw, syncPlay: draw,
    syncSpecial(id) { menu.setWorld(id, actions.specialSetting()?.condition, actions.specialCondition); draw(); },
    syncSpecialSetting(setting) { if (setting) menu.setCondition(setting.condition); },
    setSpecialManifest(manifest) { menu.setWorlds(manifest); },
    setDemo(on) { demoOn = on; if (!on) note = ''; press($('#demo'), on); draw(); },
    leavingWorld(on) { on ? $('#back').setAttribute('aria-busy', 'true') : $('#back').removeAttribute('aria-busy'); },
    showIntro(reduced) {
      if (reduced) { $('#introText').textContent += ' Включено е намалено движение, затова демото не тръгва само.'; $('#introKeep').hidden = true; $('#introSound').textContent = 'Включи звука'; }
      $('#intro').classList.remove('gone'); menu.focus($('#introExplore'));
    },
    hideIntro() { $('#intro').classList.add('gone'); },
  };

  // ---- events ----
  const on = (selector, type, listener) => $(selector).addEventListener(type, listener);
  menu.onSnowDisabled = say;
  on('#hour', 'input', event => { actions.user(); state.setHour(Math.min(+event.target.value, 23.999)); draw(); });
  on('#play', 'click', () => { const playing = !S.playing; actions.user(); state.set('playing', playing); draw(); });
  for (const button of $$('[data-s]')) button.addEventListener('click', () => {
    actions.user(); state.setSeason(button.dataset.s);
    if (S.weather === 'snow' && !snowAllowed(state.doy)) { state.setWeather('rain'); say('Снегът стана дъжд: сняг има само от ноември до април.'); }
    draw();
  });
  for (const button of $$('[data-w]')) button.addEventListener('click', () => { actions.user(); state.setWeather(button.dataset.w); draw(); });
  for (const id of ['#wind', '#wind2']) on(id, 'input', event => { actions.user(); state.set('wind', +event.target.value); draw(); });
  for (const id of ['#fog', '#fog2']) on(id, 'input', event => {
    // Fog starts at .02. One arrow key from zero gives .01, which must not fall back to zero.
    const typed = +event.target.value, value = typed > 0 && typed < .02 && !foggy() ? .02 : typed;
    actions.user();
    if (value < .02 && S.weather === 'fog') state.setWeather('clear'); else state.setFog(value);
    draw();
  });
  // one volume, shown where there is room for it: main row, „Още“ on narrow screens, the atmosphere row in the other worlds
  for (const input of $$('.vol')) input.addEventListener('input', () => { state.set('vol', +input.value); actions.volume(S.vol); drawSliders(); });
  on('#sound', 'click', () => { actions.sound(!S.sound); say(S.sound ? 'Звукът е включен' : 'Звукът е изключен', 1800); });
  on('#shot', 'click', () => actions.saveFrame());
  on('#demo', 'click', () => actions.demo(!demoOn));
  on('#now', 'click', async () => { const button = $('#now'); button.setAttribute('aria-busy', 'true'); try { await actions.now(); } finally { button.removeAttribute('aria-busy'); draw(); } });
  for (const button of $$('[data-special]')) button.addEventListener('click', async () => {
    actions.demo(false);
    button.setAttribute('aria-busy', 'true');
    try { await actions.selectSpecial(button.dataset.special); } catch (error) { say(error.message); } finally { button.removeAttribute('aria-busy'); }
  });
  on('#back', 'click', () => { if (menu.world) actions.exitSpecial(); else { menu.setRow('worlds', false); menu.focus($('#worlds')); } });
  on('#introSound', 'click', () => { actions.sound(true); ui.hideIntro(); if (!S.reducedMotion) actions.demo(true); });
  on('#introKeep', 'click', () => ui.hideIntro());
  on('#introExplore', 'click', () => { actions.demo(false); ui.hideIntro(); });

  // The state can also change on its own: the clock, the playback, the demo.
  let shownTick = 0;
  state.on(what => {
    if (what === 'hour') menu.drawTime(state);
    else if (what === 'tick') { const now = performance.now(); if (now - shownTick > 100) { shownTick = now; menu.drawTime(state); } }
    else if (what === 'sound') press($('#sound'), S.sound);
    else if (what === 'date' || what === 'playing') draw();
  });
  signal.addEventListener('abort', () => clearTimeout(noteTimer), { once: true });
  draw();
  return ui;
}
