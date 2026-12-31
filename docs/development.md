# Working on Just a Dog

The release has two entry points. Serve the contents of [site](../site) from any path ending in a slash. Its root is the illustrated booth and its `play/` subdirectory is the whole game. No service, sign-in, analytics, CDN or API key is required. Both entry points use the included fonts and media.

## Build from source

Install [Blood](https://blood-lang.org/) 0.0.28, Clang, wasm-ld, Bash and Node.js 22.12 or newer. The development environment used Node.js 26.11.1 and LLVM 23.1.3 on Linux. The [Blood wrapper](../scripts/blood.sh) accepts an absolute `BLOOD` path and checks its version. The default is the versioned binary in `~/.blood/toolchains/v0.0.28/`. Compilation gets a database and cache keyed to the checkout path under the user's cache directory. It leaves the default toolchain selection alone.

```sh
npm ci
npm run build
npm test
npm run serve
```

The server binds only to loopback. The default port is 4189. For a second instance use, for example, `PORT=4190 npm run serve`. The site tree in the repository is ready to serve even without installing development dependencies. Opening the HTML directly from disk can block module and WebAssembly loads.

### What runs where

- [dog.blood](../game/dog.blood) contains the fixed 60 Hz simulation, authored lengths and tolerances, contact tests, twists, unravelling, locks, air flow, pump, recovery, tail length, standing test and both shifts. The native tests share the same entry points as the web build.
- Blood builds `kennel` for `wasm32-unknown-unknown` as a standalone cdylib. [abi.mjs](../scripts/abi.mjs) reads the C-layout state and constants from Blood, emits the field reader, checks the byte count against the compiled code and rejects modules with imports.
- [engine.js](../site/play/engine.js) allocates a 65-word state and forwards gestures and ticks to the loaded module. Renderer snapshots are copies. A local save is a validated array of signed integers with no embedded pointers. There is no JavaScript simulation fallback.
- [controls.js](../site/play/controls.js) translates device events to the same gestures. [direction.js](../site/play/direction.js) describes the current goal. The player can aim freely or use the aim assist. A mark still has to be pinched, twisted, folded, guarded or caught.
- [mat.js](../site/play/mat.js) maps the working strand and the whole dog onto two related coordinate systems. This keeps the short joins playable in a narrow portrait view. [paint.js](../site/play/paint.js) draws individual pieces of rubber, texture, faces and highlights. [postcard.js](../site/play/postcard.js) prints the finished dog locally when requested.
- [main.js](../site/play/main.js) runs the clock, story, menus and persistence. [sound.js](../site/play/sound.js) schedules the music, narration, captions and effects. The three audio controls are independent. Captions continue to work with all audio muted.

The simulation stops on pause and focus loss. The longer-window option advances the same state at 58% speed. A backed-up browser frame advances at most 100 milliseconds, so a large rendering stall cannot spend an entire catch window. The run timer shows simulation time. The game remembers settings, an unfinished run, records and the shop window in the browser under `just-a-dog:v1:`. If storage is blocked the current session still works. No photo or save is uploaded.

## Checks

```sh
npm run check
npx playwright install chromium
npm run qa
```

The larger suite includes the first check. Install the browser’s system libraries as appropriate for your OS. All browser suites start temporary servers under test control unless given a `BASE_URL` that ends in a slash. Screenshots can be requested with `FRAMES=1` and stay in the ignored `.local/checks/` directory.

| Command                    | Scope                                                                                                                                                                |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`            | Native Blood tests, check, lint, rebuild of the module, ABI and fonts, then Node.js tests of the built module                                                        |
| `npm run verify`           | HTTP status, file hashes, build identity, no imported rules, two complete wins on the fetched module, frame headers, media types, CORS, MP4 byte ranges and captions |
| `npm run test:browser`     | Keyboard, mouse, combined input, touch in two orientations, gamepad and a second-origin embedded player with storage disabled                                        |
| `npm run test:interaction` | Mid-fold reload, pause, settings, catches, slips, retries, overpressure, story, shop window, postcard and night shift                                                |
| `npm run test:input`       | Touch drags, safe area insets, manual aim, glove handoff and return to a saved game                                                                                  |
| `npm run test:layout`      | Repeated live resizes and hit checks, from 320 × 568 to 1920 × 800                                                                                                   |
| `npm run test:site`        | Play links, screenshot gallery, booth interactions, trailer decoding, seeking, English captions and a cross-origin voice preview                                     |
| `npm run test:access`      | Automated axe checks on the site, dialogs and game states                                                                                                            |

The browser driver meters animation time. It sends ordinary user input and reads visible progress, network requests, WebAssembly exports and audio decodes. Gamepad tests supply a standard mapping through the browser API. Touch events, viewports and insets are emulated. These checks complement real-device testing and accessibility review. They do not establish either hardware compatibility or full accessibility conformance.

For additional engines, install Playwright Firefox and WebKit with media codecs available on the system. `BROWSER_PATH` optionally selects a compatible executable for these three suites.

```sh
npx playwright install firefox webkit
for browser in firefox webkit
do
  BROWSER=$browser npm run test:browser
  BROWSER=$browser npm run test:interaction
  BROWSER=$browser npm run test:site
done
```

## Web trailer

The booth plays [trailer-720.mp4](../site/media/trailer-720.mp4) on request. It leaves the [900p original](../site/media/trailer.mp4) available as a direct link and download. The [same WebVTT](../site/media/trailer.vtt) supplies the single English track for both versions. See [player controls and transcript](trailer.md).

If you tap before the artwork finishes loading, the player starts fetching the film immediately and shows a loading message. Playback begins when it has 1.5 seconds of video buffered or the page finishes loading. A timeout covers browsers that limit preloading. The native play button takes over at any time, and closing the dialog cancels a pending start.

To build only the web edition, use Bash, Node.js and FFmpeg with libx264 and ffprobe. The release used FFmpeg 9.0.2 with one x264 worker for reproducible rate control. To test streaming, also install the Playwright dependencies and Chromium as above.

```sh
npm run trailer:web
npm run test:media
npm run test:stream
```

[The recipe](../scripts/stream.sh) reads the checked-in master, scales to 1280 × 720 with Lanczos and preserves all 1,380 frames at 30 fps. It uses two full passes of H.264 High, level 3.1, progressive 4:2:0, a 2,170 kbps target and a 60-frame keyframe limit. The 2,200 kbps VBV rate and 860 kbit buffer allow brief bursts at hard cuts. The release averages 2.102 Mbps of video and peaks at 2.818 Mbps across sliding one-second windows. It copies the original 48 kHz stereo AAC, leaves subtitles external and puts the MP4 index before the media data for fast startup.

[Media verification](../tests/media.mjs) checks timestamps, every AAC packet hash, seek intervals and actual one-second video peaks in presentation and decode order. It also runs before the recipe replaces the web file. [The stream test](../tests/stream.mjs) opens the real player in a fresh Chromium session with the cache disabled, 512 KiB/s throughput and 90 ms latency. It checks for audible samples, all 18 cues without overlap, dropped frames and any buffering after playback starts. Run this real-time check separately from heavy encoding jobs. Both commands are independent of the faster game suite.

## Rebuild the full film

Install FFmpeg with the libx264 and AAC encoders. The original edit used FFmpeg 9.0.2. Allow several minutes and about 2 GB of scratch space. The selected illustration and audio masters are already present. No model calls or private generation data are needed.

```sh
npm run cards
npm run shoot
npm run edit
npm run trailer:web
```

`npm run trailer` runs all four steps. The first makes the cover, social card and closing title. [capture.mjs](../scripts/capture.mjs) drives the production game with mouse and keyboard, paces its animation frames and records 1,167 source frames at 1920 × 1080. It turns off the built-in captions through the game menu for a separate English track. A dropped fold, recovery, collar balance, tail loop and a fatal wrong catch all happen during that run. The capture checks the real game phases and records sound cues for the edit.

[mix.mjs](../scripts/mix.mjs) mixes the edited public narration, score and effect clips in stereo at 48 kHz. [edit.mjs](../scripts/edit.mjs) makes five gameplay stills and the 46-second 1600 × 900, 30 fps H.264 film. It uses cuts, a quicker stretch during the leak, camera crops, the final title, fades, AAC and a front-loaded movie index for streaming. Keep the [WebVTT](../site/media/trailer.vtt) and [transcript](trailer.md) in sync with any edits. Rendering and encoding can differ across browsers, font stacks and FFmpeg versions. The supplied film is the reference master.

## Hosting and release verification

GitHub Pages serves the contents of `site/` from the root of the `gh-pages` branch. Preserve the relative paths and the `.nojekyll` marker. Other hosts should serve WebAssembly as `application/wasm`, VTT as `text/vtt`, allow byte-range requests on both MP4s, and allow anonymous cross-origin access for the film, captions and preview audio. Update the canonical and social URLs if publishing a fork.

A direct play link works on its own. An optional iframe can use `allow="gamepad; autoplay; fullscreen"`. In an embed, focus the player before using the keyboard. Some browser policies require a tap or keypress for sound and may restrict downloads. Storage in an embedded frame may be partitioned or unavailable.

From a matching checkout, compare the deployed tree and run the public browser checks without credentials.

```sh
export BASE_URL=https://nearbycoder.github.io/just-a-dog/
npm run verify
npm run test:browser
npm run test:interaction
npm run test:site
npm run test:stream
```
