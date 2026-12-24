// The compositor: shadow pass (on sun change) -> base pass (on state change) -> composite pass (every frame).
import { createProgram, drawFullscreen, createTarget, bindTarget, createTexture } from './gl.js';
import { SHADOW_FS, BASE_FS, COMPOSITE_FS } from './shaders.js';
import { blendState, sunDirection, skyColors, mix3, clamp, sstep, lerp, SEASONS } from '../engine/blend.js';
import { loadPhoto, disposePhoto, photoReady, loadBitmap } from '../engine/scene.js';
import { sunPosition, sofiaToUtc } from '../engine/sun.js';
import { moonLighting, moonParameters } from './sky-effects.js';
import { reportSceneError } from '../diagnostics.js';

const SEASON_PHOTO = { spring: 'spring', summer: 'master', autumn: 'autumn', winter: 'winter-snow' };
const moonImage = new URL('./moon-nearside.webp', import.meta.url);

export class Compositor {
  constructor(gl, scene) {
    this.gl = gl; this.scene = scene;
    const [W, H] = scene.size; this.W = W; this.H = H;
    this.pShadow = createProgram(gl, SHADOW_FS, { target: true, name: 'shadow' });
    this.pBase = createProgram(gl, BASE_FS, { target: true, name: 'base' });
    this.pComp = createProgram(gl, COMPOSITE_FS, { name: 'composite' });
    this.base = createTarget(gl, W, H, { name: 'base' });
    this.shadow = createTarget(gl, Math.round(W / 2), Math.round(H / 2), { name: 'shadow' });
    this.prevKey = ''; this.prevSunKey = ''; this.baseRenders = 0; this.shadowRenders = 0;
    this.shadowSteps = 30; this.maxPhotos = 12;
    this.view = { cov: [0, 0, 1, 1], zoom: 1.03, par: [0, 0] };
    this.panEnabled = false; this.panX = null; this.panned = false; this.coverWidth = 1; this.focusX = 0.5;
    this.blend = null; this.trafficLayer = null; this.trafficRenders = 0;
    this.moonTexture = null;
    this.moonRequested = false; this.needed = new Set();
  }
  loadMoon() {
    this.moonRequested = true;
    void loadBitmap(moonImage, this.scene.signal).then(bitmap => {
      try {
        if (!this.scene.signal?.aborted && !this.gl.isContextLost()) this.moonTexture = createTexture(this.gl, bitmap);
      } finally { bitmap.close(); }
    }).catch(error => { if (!this.scene.signal?.aborted) reportSceneError(error, 'moon-texture', true); });
  }
  /** Which photographs the current state needs; streams them in and reports what is ready. */
  requestPhotos(season, tod) {
    const s = this.scene, want = new Set(['master']);
    for (const k of SEASONS) if (season[k] > 0.001 && s.photos[SEASON_PHOTO[k]]) want.add(SEASON_PHOTO[k]);
    if (tod.cover > 0.001) want.add('winter-snow');
    if (tod.nightish) { want.add('night'); if (tod.cover > 0.001) want.add('winter-night'); if (tod.wetAutumn) want.add('rain-night'); }
    if (tod.dawnish) { want.add('dawn-golden'); want.add('dawn-bluehour'); }
    if (tod.duskish) { want.add('evening-golden'); want.add('evening-bluehour'); }
    if (tod.foggyAutumn) want.add('fog');
    const now = performance.now();
    for (const id of want) { const p = s.photos[id]; if (!p) continue; p.lastUsed = now; if (p.state === 'idle') loadPhoto(this.gl, s, id); }
    // keep GPU memory bounded: drop the least recently used photos beyond the budget
    const ready = Object.values(s.photos).filter(p => p.state === 'ready');
    if (ready.length > this.maxPhotos) { ready.sort((a, b) => a.lastUsed - b.lastUsed); for (const p of ready.slice(0, ready.length - this.maxPhotos)) if (!want.has(p.id) && !this.needed.has(p.id)) disposePhoto(this.gl, s, p.id); }
    const has = {}; for (const id of Object.keys(s.photos)) has[id] = photoReady(s, id);
    for (const id of ['night', 'winter-night', 'rain-night', 'fog', 'dawn-golden', 'dawn-bluehour', 'evening-golden', 'evening-bluehour', 'spring']) if (!(id in has)) has[id] = false;
    return has;
  }
  /** Photos the target state will show that are not on the GPU yet (starts loading them). A failed photo never blocks. */
  missing(state) {
    const s = this.scene, S = state.S, season = state.seasonTarget, env = state.targets(), loc = state.loc;
    const sun = sunPosition(sofiaToUtc(S.y, S.m, S.d, S.hour), loc.lat, loc.lon), alt = sun.elevation;
    const want = new Set(['master']), snowy = season.winter > 0.05 || env.snow > 0.4;
    for (const k of SEASONS) if (season[k] > 0.05) want.add(SEASON_PHOTO[k]);
    if (snowy) want.add('winter-snow');
    if (alt < -5) want.add(snowy ? 'winter-night' : 'night');
    else if (alt < 14 && env.cloud < 0.7) { const d = sun.hourAngle < 0 ? 'dawn' : 'evening'; if (alt < 12) want.add(d + '-golden'); if (alt < 1) want.add(d + '-bluehour'); }
    if (alt < -5 && season.autumn > 0.5 && env.rain > 0.3) want.add('rain-night');
    if (alt > -3 && season.autumn > 0.5 && env.fog > 0.5) want.add('fog');
    this.needed = want; // the budget must not drop what the next frame is waiting for
    const out = [];
    for (const id of want) {
      const p = s.photos[id]; if (!p) continue;
      p.lastUsed = performance.now();
      if (p.state === 'idle') loadPhoto(this.gl, s, id);
      if (p.state !== 'ready' && p.state !== 'error') out.push(id);
    }
    return out;
  }
  photo(id, fallback) { const p = this.scene.photos[id]; return p && p.state === 'ready' ? p.tex : fallback; }

  /** state: { sun:{elevation, azimuth}, morning, season, env }, time in seconds. Renders to the canvas. */
  render(state, time, opts = {}) {
    const gl = this.gl, s = this.scene, cam = s.cfg.camera, { W, H } = this;
    const { sun, morning, season, env } = state, alt = sun.elevation;
    const has = this.requestPhotos(season, {
      cover: Math.max(season.winter, env.cover), nightish: alt < 4 || true, dawnish: morning && alt < 20 && alt > -16, duskish: !morning && alt < 20 && alt > -16,
      wetAutumn: season.autumn > 0.01 && env.wet > 0.05, foggyAutumn: season.autumn > 0.01 && env.fog > 0.02,
    });
    const b = this.blend = blendState({ sun, morning, season, env, has, refSun: s.cfg.referenceSun });
    const master = this.photo('master', s.black);
    const sunW = sunDirection(sun.azimuth, Math.max(alt, 1.5)), refW = sunDirection(s.cfg.referenceSun.azimuth, s.cfg.referenceSun.altitude);
    const castStrength = clamp(b.sunVis * b.relight) * 0.8 * sstep(-0.5, 3, alt);

    // ---- 1. cast shadows (only when the sun moved) ----
    const sunKey = castStrength > 0.01 ? sunW.map(v => v.toFixed(3)).join() + this.shadowSteps : 'off';
    if (sunKey !== this.prevSunKey && sunKey !== 'off') {
      const ct = Math.cos(cam.pitchRad), st = Math.sin(cam.pitchRad);
      const sc = [sunW[0], -sunW[1] * ct + sunW[2] * st, -sunW[1] * st - sunW[2] * ct];
      bindTarget(gl, this.shadow);
      this.pShadow.use().tex('tGeo', s.tex.geo).set('uSunCam', sc).set('uCam', [cam.focalPx, W / 2, H / 2, cam.z0]).set('uSize', [W, H]).set('uInvScale', cam.invDepthScale).set('uSteps', this.shadowSteps);
      drawFullscreen(gl); this.shadowRenders++;
    }
    if (sunKey !== 'off') this.prevSunKey = sunKey;

    // ---- 2. base (only when the photographic state changed) ----
    const sIdx = n => SEASONS.indexOf(n);
    const ref = skyColors(40), sunY = (cam.horizonY - alt * cam.focalPx * Math.PI / 180) / H;
    const glowX = clamp(b.sunX, -0.22, 1.22); // the sun may be outside the frame; its glow still enters from that side
    const discVis = b.sunVis * sstep(-1, 1.5, alt) * (b.sunX > -0.05 && b.sunX < 1.05 ? 1 : 0);
    const U = {
      uTod: [b.wDay, b.wGold, b.wBlue, b.wNight], uSeason: [sIdx(b.sA), sIdx(b.sB), b.sT, b.cover],
      uSpecial: [b.wFogPhoto, b.wRainNight, b.lightsOn, b.winter], uRelight: [b.relight, castStrength, b.alpenglow, b.anchoredSide ? 1 : 0],
      uSunCol: b.sunCol, uAmb: b.amb, uSunDir: sunW, uRefDir: refW,
      uZen: b.sky.zen, uHor: b.sky.hor, uSunHor: b.sky.sun, uRefZen: ref.zen, uRefHor: ref.hor, uSkyP: [glowX, b.sky.glow * (1 - b.overcast * 0.8), sunY, discVis],
    };
    const key = JSON.stringify(U, (k, v) => typeof v === 'number' ? +v.toFixed(4) : v) + s.version + this.prevSunKey + (morning ? 'm' : 'e');
    const tl = this.trafficLayer, full = key !== this.prevKey;
    if (full || (tl && tl.dirty)) {   // state changed: whole image; only the cars moved: just the road rectangles
      this.prevKey = key;
      bindTarget(gl, this.base);
      const p = this.pBase.use();
      const blue = morning ? 'dawn-bluehour' : 'evening-bluehour', gold = morning ? 'dawn-golden' : 'evening-golden';
      p.tex('tDay', master).tex('tAutumn', this.photo('autumn', master)).tex('tWinter', this.photo('winter-snow', master)).tex('tSpring', this.photo('spring', master))
        .tex('tNight', this.photo('night', s.black)).tex('tWinterNight', this.photo('winter-night', this.photo('night', s.black))).tex('tRainNight', this.photo('rain-night', this.photo('night', s.black)))
        .tex('tFog', this.photo('fog', master)).tex('tBlue', this.photo(blue, master)).tex('tGold', this.photo(gold, master))
        .tex('tMaskA', s.tex.a).tex('tMaskC', s.tex.c).tex('tMaskD', s.tex.d).tex('tGeo', s.tex.geo).tex('tShadow', this.shadow.tex).tex('tTraffic', tl ? tl.tex : s.clear)
        .set('uSize', [W, H]).set('uHasSpring', has.spring ? 1 : 0);
      for (const k of Object.keys(U)) p.set(k, U[k]);
      if (full) { drawFullscreen(gl); this.baseRenders++; }
      else { gl.enable(gl.SCISSOR_TEST); for (const [x, y, w, h] of tl.rects) { gl.scissor(x, y, w, h); drawFullscreen(gl); } gl.disable(gl.SCISSOR_TEST); this.trafficRenders++; }
      if (tl) tl.dirty = false;
    }

    // ---- 3. composite to the canvas ----
    const dayL = sstep(-7, 12, alt);
    const cloudLitDay = mix3([0.93, 0.94, 0.96], [0.60, 0.63, 0.68], sstep(0.5, 1, env.cloud));
    let lit = mix3([0.022, 0.024, 0.034], cloudLitDay, dayL);
    lit = mix3(lit, [0.95, 0.52, 0.34].map(v => v * (0.25 + 0.75 * dayL)), b.golden * 0.55 + b.alpenglow * (1 - b.overcast) * 0.25);
    lit = mix3(lit, lit.map(v => v * 0.30), env.storm * 0.85);
    lit = lit.map((v, i) => v + [0.016, 0.012, 0.010][i] * b.lightsOn * (0.4 + 0.6 * env.cloud)); // city glow under the clouds at night
    // twilight: clouds take their colour from the blue-hour sky instead of turning into brown blotches
    const tw = sstep(-13, -5.5, alt) * sstep(5, -1, alt);
    const skyMid = mix3(b.sky.zen, b.sky.hor, 0.55), lum = skyMid[0] * 0.21 + skyMid[1] * 0.72 + skyMid[2] * 0.07;
    const grey = mix3(skyMid, [lum, lum * 1.06, lum * 1.3], 0.5 + 0.35 * b.overcast);
    const slate = grey.map((v, i) => (v * 1.15 + [0.075, 0.072, 0.085][i] * (0.4 + b.overcast)) * (1 - 0.48 * env.storm) * (1 - 0.1 * env.rain));
    lit = mix3(lit, slate, tw * 0.9);
    lit = lit.map((v, i) => v + [0.012, 0.016, 0.026][i] * b.overcast * (1 - dayL)); // an overcast night sky is never pure black over a city
    const dark = lit.map((v, i) => v * lerp([0.40, 0.43, 0.50][i], [0.70, 0.73, 0.80][i], tw));
    let fogCol = mix3([0.045, 0.046, 0.058], [0.76, 0.78, 0.81], sstep(-7, 10, alt));
    fogCol = mix3(fogCol, [0.95, 0.66, 0.46].map(v => v * (0.3 + 0.5 * dayL)), b.golden * 0.4);
    fogCol = fogCol.map((v, i) => v + [0.125, 0.122, 0.120][i] * b.lightsOn * (1 - 0.5 * dayL)); // lamps make night fog glow
    // at dusk the fog is blue-grey like the sky around it, not a muddy band
    fogCol = mix3(fogCol, mix3(b.sky.hor, [0.29, 0.31, 0.39], 0.68).map((v, i) => v + [0.03, 0.028, 0.026][i] * b.lightsOn), tw * 0.85);
    const haze = mix3(b.sky.hor, lit.map((v, i) => v * [0.80, 0.83, 0.90][i]), clamp(b.overcast * 1.1));
    const reduce = !!opts.reducedMotion;
    const darkness = 1 - sstep(-12, 5, alt);
    const moon = state.date ? moonParameters(state.date, darkness, env) : [0, 0, 0, 0];
    if (moon[3] > .003 && !this.moonRequested) this.loadMoon();
    if (!this.moonTexture) moon[3] = 0;
    const volcano = env.volcano || 0;
    const detail = opts.effectDetail ?? 1;
    bindTarget(gl, null);
    const v = this.view;
    this.pComp.use().tex('tBase', this.base.tex).tex('tMaskA', s.tex.a).tex('tMaskB', s.tex.b).tex('tGeo', s.tex.geo).tex('tDeck', s.tex.deck).tex('tCumulus', s.tex.cumulus)
      .set('uCov', v.cov).set('uPar', v.par).set('uSize', [W, H]).set('uZoom', v.zoom).set('uTime', reduce ? 0 : time).set('uInvScale', cam.invDepthScale)
      .set('uEnvA', [env.cloud, env.fog, lerp(0.62, 0.28, env.fogLvl), 0.06 + env.rain * 0.2 + env.snow * 0.2 + env.cloud * 0.04])
      .set('uEnvB', [env.wet, reduce ? 0 : env.wind, env.water, env.storm])
      .set('uEnvC', [opts.flash || 0, b.stars, clamp(env.cloud * 0.85 + env.fog * 0.3), env.snow])
      .set('uMisc', [opts.grain ?? 0.022, 0.22, b.wRainNight, b.wFogPhoto])
      .set('uFogCol', fogCol).set('uHazeCol', haze).set('uCloudLit', lit).set('uCloudDark', dark).set('uSunHor', b.sky.sun)
      .set('uCam', [cam.focalPx, W / 2, H / 2, cam.z0]).set('uFogP', [Math.cos(cam.pitchRad), Math.sin(cam.pitchRad), fogTop(env.fogLvl)])
      .set('uFountCol', opts.fountainColor || [0.2, 0.5, 1]).set('uSkyP', [glowX, b.sky.glow * (1 - b.overcast), b.lightsOn, opts.boltX ?? 0.5]);
    // Half a render pixel in lunar-radius units, accounting for the view crop and zoom.
    // Use an explicit mip level for the texture lookup inside the small lunar region.
    const halfPixel = v.cov[3] / (2 * gl.drawingBufferHeight * v.zoom * .024);
    const moonLod = Math.max(0, Math.log2(256 * halfPixel));
    this.pComp.tex('tMoon', this.moonTexture ?? s.grey).set('uMoon', moon).set('uMoonLight', [darkness, halfPixel, moonLod])
      .set('uMoonPhase', moonLighting(moon[2], darkness))
      .set('uVolcano', [volcano, detail, reduce ? 0 : time, reduce ? 1 : 0]);
    drawFullscreen(gl);
    return b;
  }
  /** Fit the image to the canvas like CSS object-fit: cover, keeping the focus column in view. */
  layout(cw, ch) {
    const as = cw / ch, ai = this.W / this.H, fx = this.scene.cfg.camera.focusX ?? 0.5;
    this.focusX = fx;
    if (as > ai) { const k = ai / as; this.view.cov = [0, (1 - k) * 0.4, 1, k]; }
    else { const k = as / ai; this.view.cov = [clamp(fx - k / 2, 0, 1 - k), 0, k, 1]; }
    this.coverWidth = this.view.cov[2];
    if (this.panEnabled) this.applyPan();
  }
  panBounds() {
    const zoom = this.view.zoom, k = this.coverWidth;
    return [(1 - zoom) / 2, (1 + zoom) / 2 - k];
  }
  centerPan() {
    const [min, max] = this.panBounds();
    const center = clamp(this.focusX - this.coverWidth / 2, 0, 1 - this.coverWidth);
    return max > min ? clamp((center - min) / (max - min)) : 0.5;
  }
  applyPan() {
    if (!this.panEnabled) return;
    if (!this.panned) this.panX = this.centerPan(); // the NDK stays in the middle while the menu changes height
    const [min, max] = this.panBounds();
    this.view.cov[0] = min + this.panX * Math.max(0, max - min);
  }
  setPan(x) {
    this.panned = true;
    this.panX = clamp(x);
    this.applyPan();
  }
  recenter() {
    this.panned = false;
    this.applyPan();
  }
  panByPixels(dx, width) {
    if (!this.panEnabled || !width) return;
    const [min, max] = this.panBounds();
    if (max <= min) return;
    const x = clamp(this.view.cov[0] - dx / width * this.coverWidth, min, max);
    this.setPan((x - min) / (max - min));
  }
}
const luma = c => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
/** Fog top in camera heights for the fog slider (low = shallow ground fog, high = only the peaks stay out). */
export const fogTop = lvl => lerp(0.22, 2.4, lvl);
/** Fog over a ground-level point at image row y (same law as the shader), for fading sprites. */
export function groundFog(env, y, H = 941, horizonY = 318) { const inv = Math.max(0, (y - horizonY) / (H - horizonY)); return clamp(env.fog * (0.25 + 0.75 * clamp(0.18 / (inv + 0.07)))); }
