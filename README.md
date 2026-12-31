# Just a Dog

[![Just a Dog. A clown holding up a scarlet three-headed balloon puppy at the last booth in the Underworld.](site/media/cover.jpg)](https://nearbycoder.github.io/just-a-dog/)

**[Play in your browser](https://nearbycoder.github.io/just-a-dog/play/) · [Watch the 46-second trailer](https://nearbycoder.github.io/just-a-dog/media/trailer.mp4) · [Visit the booth](https://nearbycoder.github.io/just-a-dog/)**

It’s closing time. The last kid in line wants a balloon version of the family dog. You ask for a picture.

It keeps unfolding.

A single-player game about making Cerberus with two gloves, one long balloon and three heads that share the same air. A loose twist can spring back into a sausage. A bad pump stroke costs the entire sculpture. Get him to stand on his own for three beats and find out why the birthday girl needs your help.

## The first pair

Aim at the gold ring, pinch and roll once. Keep holding. Twist the next ring with the other glove. Move the new spiral onto the first one, then turn in the direction shown. The pair will stay put when you let go.

| Action            | Mouse and keyboard                        | Click or touch only          | Standard controller    |
| ----------------- | ----------------------------------------- | ---------------------------- | ---------------------- |
| Aim               | Pointer or arrows, Shift for the mark     | Tap the rubber               | Left stick or D-pad up |
| Pinch             | Hold A or D                               | Tap to latch each glove      | X or A to latch        |
| Roll right / left | W / S or wheel up / down                  | Roll buttons or wheel        | RB / LB                |
| Fold              | Move onto the first spiral or press Shift | Drag or tap the first spiral | Left stick or D-pad up |
| Pump              | Space                                     | Pump button                  | Y                      |
| Release both      | R or let go                               | Release button               | B                      |
| Aim at last seam  | U                                         | Tap the seam                 | D-pad down             |
| Pause             | Esc                                       | Pause icon                   | Start                  |

The in-game manual includes the pressure rules. The [clown’s guide](docs/playbook.md) covers recovering a collapse, trimming long legs, collecting all six ears and finishing without the pump. The window keeps a copy of your last dog and unlocks a faster night shift. Choose **Save photo** to download a postcard of your sculpture with the birthday girl’s note and your run stats.

Local saves work when browser storage is available. Captions are on by default. The settings also include separate music, effects and voice levels, mute, reduced motion, latched keyboard controls and a longer timing window. Controller labels use the standard Xbox layout. Browser autoplay policies can require a tap or keypress before audio starts.

## Run locally

Download the [ready-to-serve web archive](https://github.com/nearbycoder/just-a-dog/releases/tag/v1.0.1) or use the complete build in [site](site). It needs an HTTP server to load the ES modules and WebAssembly. A recent Node.js installation is enough to serve the checked-in release.

```sh
npm run serve
```

Open [the local booth](http://127.0.0.1:4189/) or [go straight to the game](http://127.0.0.1:4189/play/). Set the PORT environment variable to change the port.

## Build and test

The [Blood](https://blood-lang.org/) 0.0.28 compiler builds the simulation in [game/dog.blood](game/dog.blood). The browser uses the resulting standalone WebAssembly module on every input and simulation tick. The host handles graphics, device events, audio and storage.

Use Node.js 22.12 or later, Bash, Blood 0.0.28, Clang and wasm-ld. The build looks in `~/.blood/toolchains/v0.0.28/blood` by default. Set `BLOOD` to the absolute path of another copy of that exact compiler. It uses a project-specific cache.

```sh
npm ci
npm run check
npx playwright install chromium
npm run qa
```

The first check runs the native Blood tests, type checker and linter, rebuilds WebAssembly and the local fonts, then runs the engine tests. Full QA adds real browser playthroughs, responsive and accessibility checks, trailer seeking, audio decoding and a byte comparison of the site. See [development notes](docs/development.md) for other browsers, release verification and rebuilding the film.

## Credits and reuse

[Code under MIT](LICENSE). [Original art, sound and trailer under CC BY 4.0 where rights apply](site/licenses/media.txt). Fonts use the SIL Open Font License. See [credits](CREDITS.md) for tools, provenance and exceptions, including ImageGen and Sound.

The booth streams the [720p trailer](https://nearbycoder.github.io/just-a-dog/media/trailer-720.mp4) by default. The [900p original](https://nearbycoder.github.io/just-a-dog/media/trailer.mp4) is available under the player. Both use the same [English captions](site/media/trailer.vtt) and [transcript](docs/trailer.md). All media loads from this project.
