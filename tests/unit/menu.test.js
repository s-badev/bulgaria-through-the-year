import test from 'node:test';
import assert from 'node:assert/strict';
import { State } from '../../src/engine/state.js';
import { applyMoment, parseMoment } from '../../src/engine/url-params.js';
import { PhotoHold } from '../../src/render/photo-hold.js';

const sofia = { lat: 42.6977, lon: 23.3219 };

test('a complete address chooses the moment', () => {
  assert.deepEqual(parseMoment('?date=2026-07-15&h=18.5&w=rain&wind=.3&fog=.55'), { date: [2026, 6, 15], hour: 18.5, weather: 'rain', wind: .3, fog: .55 });
});

test('wrong address values are ignored, so the site stays live', () => {
  for (const search of ['', '?qa', '?date=2026-02-31', '?date=утре', '?h=25', '?h=', '?h=abc', '?w=hail', '?w=toString', '?wind=силен', '?fog=']) assert.deepEqual(parseMoment(search), {}, search);
  assert.deepEqual(parseMoment('?date=2026-13-01&h=7'), { hour: 7 });
  assert.deepEqual(parseMoment('?wind=9'), { wind: 1 });
});

test('fog from the address survives the weather from the address', () => {
  const state = new State(sofia);
  applyMoment(state, parseMoment('?date=2026-07-15&h=12&w=rain&fog=.5'));
  state.settle();
  assert.equal(state.effectiveWeather, 'rain');
  assert.equal(state.S.fogLvl, .5);
  assert.ok(state.V.fogAmt > 0 || state.S.fogAmt > 0);
});

test('the old frame is held until the photographs are here, and is then revealed once', () => {
  const hold = new PhotoHold(8000);
  assert.equal(hold.next([], 0), 'draw');
  assert.equal(hold.next(['winter-night'], 100), 'hold');
  assert.equal(hold.next(['winter-night'], 5000), 'hold');
  assert.equal(hold.next([], 5016), 'reveal');
  assert.equal(hold.next([], 5032), 'draw');
});

test('a dead connection cannot freeze the picture for more than the limit', () => {
  const hold = new PhotoHold(8000);
  assert.equal(hold.next(['a'], 0), 'hold');
  assert.equal(hold.next(['a'], 7999), 'hold');
  assert.equal(hold.next(['a'], 8000), 'reveal');
  assert.equal(hold.next(['a'], 20000), 'draw');
  assert.equal(hold.next(['a', 'b'], 21000), 'hold', 'a new choice gets its own time');
  assert.equal(hold.next(['a', 'b'], 29000), 'reveal');
});
