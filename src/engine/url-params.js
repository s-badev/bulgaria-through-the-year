// Address parameters that choose a moment: ?date=2026-07-15&h=18.5&w=rain&wind=.3&fog=.55
// A wrong value is ignored, so a mistyped link still opens Sofia as it is right now.
import { WEATHER, clamp } from './blend.js';

export function parseMoment(search) {
  const params = new URLSearchParams(search), out = {};
  const number = key => { const v = (params.get(key) ?? '').trim(); return v !== '' && Number.isFinite(+v) ? +v : null; };
  const date = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(params.get('date') ?? '');
  if (date) {
    const [y, m, d] = [+date[1], +date[2] - 1, +date[3]], check = new Date(Date.UTC(y, m, d));
    if (check.getUTCMonth() === m && check.getUTCDate() === d) out.date = [y, m, d];
  }
  const hour = number('h');
  if (hour !== null && hour >= 0 && hour <= 24) out.hour = hour;
  if (Object.hasOwn(WEATHER, params.get('w') ?? '')) out.weather = params.get('w');
  for (const key of ['wind', 'fog']) { const v = number(key); if (v !== null) out[key] = clamp(v); }
  return out;
}

/** Applies a parsed moment. Fog comes after the weather, because choosing a weather resets the fog. */
export function applyMoment(state, moment) {
  if (moment.date) state.setDate(...moment.date);
  if (moment.hour !== undefined) state.setHour(moment.hour);
  if (moment.weather) state.setWeather(moment.weather);
  if (moment.wind !== undefined) state.set('wind', moment.wind);
  if (moment.fog !== undefined) state.setFog(moment.fog);
}
