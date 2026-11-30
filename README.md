# 🏔️ Bulgaria through the Year — A Living Photograph of Sofia

<p>
  <a href="https://bulgaria-through-the-year.vercel.app/">
    <img src="https://img.shields.io/badge/Live%20Demo-Open%20Living%20Photo-000000?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Demo" />
  </a>
</p>

[![WebGL2](https://img.shields.io/badge/WebGL2-Real--time%20Compositor-990000?logo=webgl&logoColor=white)](#-how-the-scene-is-built)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Web Audio](https://img.shields.io/badge/Web%20Audio-Synthesised%20Sound-FF6F00)](#-sound)
[![NOAA Sun](https://img.shields.io/badge/NOAA-Real%20Sun%20for%20Sofia-0B3D91)](#-real-sun-and-real-time)
[![Open-Meteo](https://img.shields.io/badge/Open--Meteo-Live%20Weather-2C7BE5)](https://open-meteo.com)
[![Depth Anything V2](https://img.shields.io/badge/Depth%20Anything%20V2-Depth%20Maps-7C3AED)](https://github.com/DepthAnything/Depth-Anything-V2)
[![Playwright](https://img.shields.io/badge/Playwright-Visual%20QA-2EAD33?logo=playwright&logoColor=white)](#-tests-and-qa)
[![Tests](https://img.shields.io/badge/Unit%20Tests-36%20passing-339933?logo=node.js&logoColor=white)](#-tests-and-qa)
[![Vercel](https://img.shields.io/badge/Vercel-Static%20Hosting-000000?logo=vercel&logoColor=white)](#-deployment)
[![License](https://img.shields.io/badge/Code-MIT%20%C2%B7%20Photos%20All%20Rights%20Reserved-lightgrey)](#-licence)

> **България през годината · Жива снимка на София: НДК и Витоша.** Една истинска снимка, която се променя непрекъснато според часа на деня, сезона, времето и вятъра. Слънцето е изчислено реално за София, колите карат само по асфалта от снимката, фонтаните, лампите, птиците и листата живеят, а звукът е синтезиран в браузъра. При отваряне сайтът показва реалните дата, час и време в София. В „Другата София“ има шест фантастични свята. Статичен сайт, без сървър, без ключове, без разходи.

**Bulgaria through the Year** is a *living photograph* of Sofia: the National Palace of Culture (NDK) with Vitosha mountain behind it. It is one real photograph that changes continuously with the time of day, the season, the weather and the wind, rendered in the browser with **WebGL2**.

The sun is computed for Sofia with the **NOAA** algorithm, the live weather comes from **Open-Meteo**, traffic is cut out of the photograph itself and drives only on its asphalt, and every sound is synthesised with **Web Audio**. Everything is static: no backend, no API key, no running cost.

The interface is Bulgarian; the code and this documentation are English-friendly for technical review.

---

## 🌐 Live Demo

| Page                    | URL                                                                 |
| ----------------------- | ------------------------------------------------------------------- |
| Living photograph       | https://bulgaria-through-the-year.vercel.app/                       |
| Summer evening with rain | https://bulgaria-through-the-year.vercel.app/?date=2026-07-15&h=20.4&w=rain |
| Photo mode (no UI)      | https://bulgaria-through-the-year.vercel.app/?ui=0                  |
| Lite mode (no WebGL)    | https://bulgaria-through-the-year.vercel.app/?lite=1                |

On first load the site starts at the **real date, time and weather in Sofia**. „Сега“ returns to the real state after manual changes.

---

## 🖼️ Screenshots

| | |
|---|---|
| ![Summer noon](docs/screenshots/01-summer-noon.jpg) | ![Golden evening](docs/screenshots/02-golden-evening.jpg) |
| **Summer noon** | **Golden evening** |
| ![Summer night with traffic](docs/screenshots/03-summer-night-traffic.jpg) | ![Autumn fog](docs/screenshots/04-autumn-fog.jpg) |
| **Summer night with live traffic** | **Autumn fog below Vitosha** |
| ![Winter snow](docs/screenshots/05-winter-snow.jpg) | ![Controls](docs/screenshots/06-controls.jpg) |
| **Winter snow** | **Controls: date, time, weather, wind, fog** |

### 🌌 „Другата София“ — Other Sofia worlds

| | | |
|---|---|---|
| ![Planet over Sofia](docs/screenshots/impossible-sofia/planet-desktop.jpg) | ![Sofia 2150](docs/screenshots/impossible-sofia/cyberpunk-desktop.jpg) | ![Sandstorm](docs/screenshots/impossible-sofia/sandstorm-desktop.jpg) |
| **Планета над София** | **София 2150** | **Пясъчна буря** |
| ![Ice age Sofia](docs/screenshots/impossible-sofia/ice-age-desktop.jpg) | ![Sofia after 100 years without people](docs/screenshots/impossible-sofia/abandoned-desktop.jpg) | ![The great flood](docs/screenshots/phase-g/flood-21h.jpg) |
| **Ледникова София** | **София след 100 години без хора** | **Големият потоп** |

<p align="center">
  <img src="docs/screenshots/mobile-v2/390x844-closed.jpg" alt="Mobile view 390 x 844" width="240" /><br />
  <sub><b>Mobile</b> — 390 × 844, horizontal pan over the panorama, bottom sheet controls</sub>
</p>

---

## ✨ Highlights

* 📸 **One real photograph, alive**: NDK and Vitosha change with time of day, season, weather and wind.
* ☀️ **Real sun for Sofia**: NOAA solar position, Europe/Sofia daylight saving, sunrise and sunset by numerical search, within 1.33 minutes of Open-Meteo.
* 🕒 **Starts at “now”**: real date, time and live weather in Sofia on load; „Сега“ restores it.
* 🍂 **Four seasons** blended continuously; spring is computed from the summer photograph.
* 🌧️ **Weather**: clear, cloudy, fog, rain, thunderstorm with lightning, snow, plus wind and fog sliders. Fog has height, so Vitosha rises above it; snow settles and melts.
* 🚗 **Traffic from the photograph**: cars cut out of the photo, driving in metres along lanes inside a strict asphalt mask, lit by the same light as the photograph.
* 🐦 **Life**: planes with contrails, birds, fireflies, autumn leaves, fountains, lamps and windows that switch on at dusk.
* 🌕 **Photographic moon** with real phases, behind clouds and fog.
* 🔊 **Synthesised sound**: rain, wind, thunder delayed by distance, city hum, fountains, crickets, birds, a distant plane — off until you turn it on.
* 🌌 **„Другата София“**: six fantasy worlds, each with day, dusk, night and its own weather.
* 📱 **Mobile-first controls**: bottom sheet, horizontal pan over the panorama, compact clock.
* 🛟 **Never a black screen**: diagnostics and a photo fallback when WebGL fails, plus `?lite=1` without WebGL.
* ♿ **Accessible**: reduced motion, a „Без проблясвания“ (no flashes) toggle within WCAG 2.3.1, full keyboard control.
* 📷 **Photo mode** (`H`) and **save frame as PNG**.

---

## 🧭 Application Flow

```mermaid
flowchart TD
  A[Visitor opens the site] --> B{WebGL2 available?}
  B -- No / ?lite=1 --> C[Photo fallback with real time and weather]
  B -- Yes --> D[Load scene: photos, masks, depth, traffic]
  D --> E[Real date and time in Sofia]
  E --> F[Live weather from Open-Meteo]
  F --> G[Living photograph]
  G --> H[Change date, time, season]
  G --> I[Change weather, wind, fog]
  G --> J[Sound on / off]
  G --> K[Photo mode or save PNG]
  G --> L[„Другата София“ worlds]
  L --> M[Day, dusk, night, world weather]
  M --> N[„Обратно към София“]
  N --> G
  H --> O[„Сега“ returns to real state]
  I --> O
  O --> G
```

---

## 📋 Project Description

**Bulgaria through the Year** started with one question: *what if a photograph of Sofia could keep living?*

The answer is one summer photograph of the NDK and Vitosha plus AI-made variants of the *same composition* (autumn, winter, night, rain night, fog, dawn). Each variant is aligned to the master photograph with sub-pixel accuracy, then the browser blends them in linear light and relights the day photograph for the real sun, sky, clouds and weather. Depth maps give 3D positions, shadows, parallax and the height of the fog. Live elements — cars, planes, birds, leaves, rain, snow and the moon — are drawn inside the photograph’s own light, haze and grain, so they never look pasted on.

On top of the real Sofia, **„Другата София“** opens six photographic worlds: a planet in the sky, Sofia in 2150, a sandstorm, an ice age, the city after 100 years without people and the great flood. Each world has its own day, dusk and night photographs, weather conditions, effects and sound profile.

---

## 🖥️ Implemented Views

* Living photograph (desktop)
* Controls panel: date, time, play/pause, weather, wind, fog, sound, „Сега“
* Mobile bottom sheet and compact clock
* Mobile horizontal pan with hint
* „Другата София“ world picker
* Six special worlds with day / dusk / night and weather
* Photo mode (`H`, `?ui=0`)
* Photo fallback and lite mode (`?lite=1`)
* „Информация и права“ dialog with credits and licences
* Dev-only debug overlay (`D`: traffic mask, lanes, spawn points, signals)

---

## 🚀 Key Features

### ☀️ Real Sun and Real Time

* NOAA solar position (Meeus) for 42.6977 N, 23.3219 E.
* Europe/Sofia with daylight saving; sunrise and sunset found by numerical search.
* Checked against Open-Meteo on five dates, including both DST switch days: at most 1.33 minutes apart.
* The camera looks south: morning light comes from the left, evening light from the right.
* Dawn, morning, noon, afternoon, golden hour, blue hour and night.

### 🌦️ Weather

* Clear, cloudy, fog, rain, thunderstorm with lightning and snow.
* Wind and fog sliders; fog is a height layer below the ridge of Vitosha.
* Snow settles over time and melts; ground gets wet and reflective in rain.
* „Сега“ loads live weather from Open-Meteo; if the request fails, the time is still set and the page says so.

### 🚗 Traffic from the Photograph

* Carriageways traced from the photograph; baked cars detected, cut out as sprites and inpainted into an empty road plate.
* Live cars drive in metres along lanes with a car-following model, signal queues and spawning only at declared ends.
* Cars are composited **before** relighting, so they share the photograph’s light, haze and grain.
* The build fails if any lane leaves the asphalt mask.
* Headlights and taillights follow the ambient light.
* Details: [docs/TRAFFIC.md](docs/TRAFFIC.md).

### 🌕 Sky and Life

* Photographic moon from the Lunar Reconnaissance Orbiter mosaic, with phases and cloud occlusion.
* Planes with contrails by day and navigation lights at night.
* Birds (none in winter), fireflies and midges in warm months, autumn leaves.
* Fountains (off in winter), street lamps and windows that switch on at dusk.

### 🔊 Sound

* Fully synthesised with Web Audio: rain, wind, thunder (delayed 2.9 s per km), city hum, fountains, crickets, birds, a distant plane.
* **Off** until the visitor presses the sound button.
* Each „Другата София“ world has its own audio profile.

### 🌌 „Другата София“

| World                           | Category | Conditions                                   |
| ------------------------------- | -------- | -------------------------------------------- |
| Планета над София               | Cosmos   | clear, partly cloudy, cloudy, storm          |
| София след 100 години без хора  | Future   | clear, cloudy, fog, rain                     |
| Пясъчна буря                    | Climate  | light dust, strong storm, extreme storm      |
| София 2150                      | Future   | clear, cloudy, rain, fog                     |
| Големият потоп                  | Climate  | cloudy, rain, heavy rain, storm              |
| Ледникова София                 | Climate  | light snow, cloudy, snowstorm, blizzard      |

* Day, dusk and night photographs per world, with smooth transitions that follow the simulation clock.
* A cinematic full moon over Vitosha in three worlds, with reflected light on roofs, snow and water.
* „Обратно към София“ restores the saved simulation state.

### 📱 Mobile

* Bottom sheet controls and a compact clock with play control.
* Horizontal pan over the full panorama with touch, with a pan hint.
* Checked at 360×500, 360×640, 390×700, 390×844, 412×915 and 844×390.

### 🛟 Resilience

* Startup diagnostics for shader compile errors, framebuffer failure, missing WebGL2, failed assets and lost context.
* On failure the site switches to a photo view that keeps date, time and weather; interactive mode can be retried.
* `?lite=1` skips WebGL and the main bundle entirely.
* Adaptive quality lowers the cost on weaker GPUs.

### ♿ Accessibility

* `prefers-reduced-motion` is respected.
* „Без проблясвания“ removes lightning flashes (at most one pulse, at least 1.4 s apart, within WCAG 2.3.1).
* Every control is keyboard-operable with a visible focus.
* `H` hides the interface; the camera button saves the current frame as PNG.

---

## 🔧 URL Parameters

| Parameter   | Example              | Effect                                           |
| ----------- | -------------------- | ------------------------------------------------ |
| `date`      | `?date=2026-07-15`   | Set the date                                     |
| `h`         | `&h=20.4`            | Set the hour (decimal)                           |
| `w`         | `&w=rain`            | Weather: `clear`, `cloudy`, `fog`, `rain`, `storm`, `snow` |
| `wind`      | `&wind=0.6`          | Wind strength 0–1                                |
| `fog`       | `&fog=0.8`           | Fog level 0–1                                    |
| `ui`        | `&ui=0`              | Hide the interface                               |
| `still`     | `&still=1`           | No parallax or zoom (exact framing)              |
| `lite`      | `?lite=1`            | Photo mode without WebGL                         |
| `scene`     | `?scene=ndk`         | Load another scene folder                        |

---

## 🎬 How the Scene Is Built

```mermaid
flowchart LR
  A[Master photograph] --> B[AI variants of the same composition]
  B --> C[Alignment: phase correlation + 6 anchors]
  A --> D[Depth Anything V2 depth]
  D --> E[Normals, 3D positions, shadows, fog height]
  A --> F[Masks: sky, mountain, vegetation, water, roads, glass]
  A --> G[Traffic: lanes, car sprites, empty road plate]
  C --> H[Web assets: AVIF + WebP]
  E --> H
  F --> H
  G --> H
  H --> I[WebGL2 compositor in the browser]
```

1. **Photographs.** One summer-day photograph plus AI-made variants of the same composition (autumn, winter day, summer night, rain night, fog, dawn blue hour, dawn golden hour, winter night). Every variant is checked against the master with phase correlation and six anchor points (sub-pixel to 0.9 px).
2. **Depth and normals.** Depth Anything V2 Small, calibrated against the ground plane so depth is linear in image rows: 3D positions, surface normals, cast shadows, parallax and fog height.
3. **Masks.** Sky, mountain, vegetation, water, paved ground, buildings, roads and glass. Vitosha keeps the original’s texture and takes only colour and snow cover from a variant, so the mountain never looks painted.
4. **WebGL2 compositor** in three passes: shadow ray-march through the depth map; a base pass that blends the variants in linear light and relights the day photograph; a composite pass with parallax, wind, water, wet ground, cloud layers, fog, grade and grain.
5. **Traffic** traced from the photograph, with an empty road plate and lane geometry checked at build time.

A *scene* is a folder: `scene.json` + photographs + masks + depth + geometry. The engine knows nothing about the NDK; a new scene is a new folder under `public/scenes/`.

---

## 🏗️ Architecture

```text
bulgaria-through-the-year/
|-- index.html
|-- src/
|   |-- entry.js           # Startup, lite mode switch
|   |-- main.js            # App wiring, URL parameters, fallback
|   |-- static-view.js     # Photo fallback without WebGL
|   |-- diagnostics.js     # WebGL startup diagnostics
|   |-- engine/            # Sun (NOAA), state, blending, scene loading, clock, adaptive quality
|   |-- render/            # WebGL2 compositor, shaders, sprites, traffic layer, sky effects, moon
|   |-- weather/           # Rain, snow, lightning, Open-Meteo "now"
|   |-- life/              # Traffic, lamps, fountains, planes, birds, insects, leaves
|   |-- audio/             # Synthesised sound
|   |-- special/           # „Другата София“ worlds: registry, plates, lighting, moon, effects, audio
|   `-- ui/                # Bulgarian UI, mobile sheet, clock and pan, demo loop, debug overlay
|-- public/
|   `-- scenes/ndk/        # Processed photos (AVIF + WebP), masks, depth, traffic, special worlds
|-- tools/                 # Asset preparation (Node + sharp; depth in Python), not run in production
|-- tests/
|   |-- unit/              # node --test
|   `-- qa/                # Playwright visual and behaviour checks
|-- docs/                  # Architecture, traffic, QA, alignment, phases, screenshots
|-- vercel.json            # Static host cache and security headers
|-- vite.config.js
`-- package.json
```

More detail: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/TRAFFIC.md](docs/TRAFFIC.md) · [docs/QA.md](docs/QA.md) · [docs/IMPOSSIBLE-SOFIA.md](docs/IMPOSSIBLE-SOFIA.md) · [docs/MOON-RENDERING.md](docs/MOON-RENDERING.md) · [docs/WEBGL-STARTUP.md](docs/WEBGL-STARTUP.md)

---

## 🧰 Technology Stack

| Layer              | Technology                                                    |
| ------------------ | ------------------------------------------------------------- |
| Rendering          | WebGL2, GLSL shaders, Canvas2D overlays                       |
| Logic              | Vanilla JavaScript, ES modules                                |
| Build              | Vite 8                                                        |
| Sound              | Web Audio API (fully synthesised)                             |
| Sun                | NOAA solar equations (Meeus)                                  |
| Live weather       | Open-Meteo API (no key)                                       |
| Depth maps         | Depth Anything V2 Small (asset preparation only)              |
| Image processing   | sharp, Python (asset preparation only)                        |
| Images             | AVIF + WebP                                                   |
| Typography         | Manrope (self-hosted)                                         |
| Tests              | Node.js test runner, Playwright                               |
| Hosting            | Vercel (static)                                               |
| Development        | AI-assisted (Claude, OpenAI Codex) with AI-made photo variants |

---

## 💻 Local Development Setup

Node 20.19 or newer.

```bash
npm install
npm run dev          # http://localhost:8080
npm run build        # static site in dist/
npm run preview      # serves dist/ on http://localhost:8080
```

The build needs nothing but this repository: the processed web assets are committed in `public/scenes/ndk/`. The original photographs and the data-preparation inputs are **not** part of the repository. Preparing assets from the originals is described in [docs/README.md](docs/README.md).

---

## 🧪 Tests and QA

```bash
npm test             # 36 unit tests
npm run qa           # state grid + behaviour + sun accuracy (needs preview on 8080)
```

| Check                         | What it covers                                                                 |
| ----------------------------- | ------------------------------------------------------------------------------ |
| Unit tests (`tests/unit`)     | Sun and DST, blending, Open-Meteo, traffic lanes and spawn rules, sky effects, special worlds |
| State grid                    | 4 seasons × 4 times × 5 weathers = 80 states at 4 sizes = 320 screenshots, 0 console errors |
| Behaviour                     | No summer snow, no winter birds, fountains off in winter, lamps on at night, light from the correct side |
| Sun accuracy                  | Sunrise and sunset vs Open-Meteo on five dates                                 |
| Traffic                       | 9 states at 4× zoom plus a 5-minute audit                                      |
| WebGL fallback                | Shader errors, missing WebGL2, failed assets, lost context, `?lite=1`          |
| Mobile                        | Bottom sheet, clock and pan at six phone sizes                                 |
| Special worlds                | Picker, transitions, moon, Vitosha terrain                                     |

---

## 🌍 Deployment

| Setting               | Value                                         |
| --------------------- | --------------------------------------------- |
| Platform              | Vercel                                        |
| Live URL              | https://bulgaria-through-the-year.vercel.app/ |
| Framework preset      | Vite                                          |
| Install command       | `npm ci`                                      |
| Build command         | `npm run build`                               |
| Output directory      | `dist`                                        |
| Environment variables | none (optional `SITE_URL` for Open Graph)     |
| Backend               | none                                          |

`vercel.json` sets immutable caching for `/assets/*` and `/scenes/*`, revalidation for `index.html`, and `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy`. Full guide: [docs/DEPLOY.md](docs/DEPLOY.md).

---

## 🧪 Quick Test Guide

1. Open the live site and check that it starts at the current time and weather in Sofia.
2. Drag the time slider from dawn to night: the light should come from the left in the morning and from the right in the evening.
3. Switch weather to fog, then rain, then storm; turn on „Без проблясвания“.
4. Change the date to January and to October to see winter and autumn.
5. Turn on the sound.
6. Open „Другата София“, try two worlds, then press „Обратно към София“.
7. Press `H` for photo mode and save a frame as PNG.
8. Open `?lite=1` to see the fallback without WebGL.
9. On a phone, pan the panorama horizontally and open the controls sheet.

---

## ✅ Project Status

| Item                                       | Status      |
| ------------------------------------------ | ----------- |
| WebGL2 living photograph                   | Done        |
| Real sun for Sofia (NOAA, DST)             | Done        |
| Real time and live weather on load         | Done        |
| Seasons and weather blending               | Done        |
| Traffic from the photograph                | Done        |
| Planes, birds, insects, leaves, fountains, lamps | Done  |
| Photographic moon with phases              | Done        |
| Synthesised sound                          | Done        |
| „Другата София“ — six worlds               | Done        |
| Mobile sheet, clock and pan                | Done        |
| WebGL diagnostics, fallback and lite mode  | Done        |
| Unit tests and Playwright QA               | Done        |
| Vercel static deployment                   | Done        |
| Right-avenue traffic                       | Planned     |
| Evening golden / blue hour and spring photographs | Planned |
| Testing on Safari, Firefox and real phones | Planned     |

---

## ⚠️ Known Limits

* **WebGL2 is required** for the interactive mode. Tested in Chromium on Windows with a real GPU (60 fps at 1080p). Not yet tested in Safari or Firefox, on a real phone or on integrated GPUs.
* The sound has been checked mechanically, not listened to by a person.
* Live traffic runs on the left avenue only. During sunrise and on winter days the carriageways are closed to new cars, because those AI variants redrew the road.
* The seasonal and time-of-day photographs are AI-made variants, so tiny details differ between states; spring and evening are computed.
* Shadows come from monocular depth and are approximate.
* Open-Meteo’s free API is for non-commercial use.
* It is a simulation, not a forecast.

---

## 🙏 Credits

* **Photograph** of the NDK and Vitosha: the author of this project.
* **[Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2)** (Small model, Apache-2.0), Lihe Yang et al., NeurIPS 2024: depth maps used while preparing the images.
* **Weather data by [Open-Meteo.com](https://open-meteo.com)**, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
* **Solar position**: NOAA Solar Calculator equations, after Jean Meeus, *Astronomical Algorithms*.
* **Moon texture**: LROC WAC nearside mosaic, NASA/Goddard Space Flight Center/Arizona State University (Public Domain).
* **[Manrope](https://github.com/sharanda/manrope)** font by The Manrope Project Authors, SIL Open Font License 1.1 (text in [public/THIRD-PARTY-LICENSES.txt](public/THIRD-PARTY-LICENSES.txt)).
* Build and test tooling, not shipped to visitors: [Vite](https://vite.dev) (MIT), [Playwright](https://playwright.dev) (Apache-2.0), [sharp](https://sharp.pixelplumbing.com) (Apache-2.0, libvips LGPL-3.0).

The app footer has an „Информация и права“ button that shows the same credits.

---

## 📜 Licence

* **Source code: MIT.**
* **Photographs and every image derived from them: all rights reserved** — `public/scenes/**` (variants, masks, depth, normals, car sprites, geometry, special worlds), the social card, the icons and the screenshots in `docs/`. You may view the site and read or run the code; you may not reuse the pictures.

The full text is in [LICENSE](LICENSE).

---

## 🧾 Project Information

| Field       | Value                                                           |
| ----------- | --------------------------------------------------------------- |
| Project     | Bulgaria through the Year · България през годината              |
| Type        | WebGL2 living photograph of Sofia (static web app)              |
| Author      | Stefan Badev                                                    |
| Email       | [stefan.badev@yahoo.com](mailto:stefan.badev@yahoo.com)         |
| GitHub Repo | https://github.com/s-badev/bulgaria-through-the-year            |
| Live URL    | https://bulgaria-through-the-year.vercel.app/                   |
| Deployment  | Vercel                                                          |

---

## 🎯 Conclusion

Bulgaria through the Year turns one photograph of Sofia into a living scene: a real sun, real time and weather, four seasons, traffic that belongs to the photograph, synthesised sound, a photographic moon and six fantasy worlds, all running in the browser without a server.

The project demonstrates real-time WebGL2 compositing, image alignment and depth-based relighting, astronomical calculation, procedural audio, API integration with graceful fallback, mobile interaction, accessibility and automated visual QA, built with AI-assisted development and AI-made photo variants.

Built by **Stefan Badev** as a portfolio “wow” project in AI-assisted web development.
