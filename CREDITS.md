# Just a Dog

An original game and short film by [nearbycoder](https://github.com/nearbycoder). The story, characters, interaction design, program, direction and edit were developed for this project with OpenAI Codex. Cerberus is the dog of Greek myth. This particular family lives behind a rather hungry iron gate.

## Artwork

The [twelve illustration plates](docs/art-direction.md) were generated for this production with OpenAI ImageGen. They establish the cast, hand-lettered title, paint texture, worktop, scenery, family photograph and glove poses. The narrow stage has its own paintings. The project distributes the selected WebP plates, including transparency where needed.

The sculpture is drawn at runtime with Canvas 2D. Its shape, highlights, shadows, eyes, mouth shapes, spirals, movement and pressure cues react to the simulation. The shop window and downloadable postcard use the player’s own winning dog. The icons, grain, decorative SVGs, candle, gate and dominoes are original project graphics. The [cover](site/media/cover.jpg) and [social card](site/media/social.jpg) combine the original booth poster and lettering.

## Music, voices and effects

OpenAI Sound generated the original score, voice performances and sound effects for the game and trailer. The voices were cast as fictional characters. No real person was used as a voice model or imitation target. The production uses no stock recordings or third-party songs.

- [After hours](site/audio/after-hours.mp3) is the loop at the booth. [Parade](site/audio/parade.mp3) is the trailer score.
- The clown tells the story and reacts to the player. The [edited voice reel](site/audio/voices.mp3) has [24 timed, captioned clips](site/audio/voices.js). [“Which head is making that noise?”](site/audio/which-head.mp3) is an isolated preview.
- The [effects reel](site/audio/effects.mp3) has [18 cues](site/audio/effects.js), including elastic creaks and squeaks, the foot pump, the last pop, loose paper eyes, a collar jingle and the family dog.
- The [trailer narration](site/audio/read.mp3) features a younger storyteller and the clown. The [seven edited excerpts](site/audio/read.json) and selected music and effects supply the [mix](scripts/mix.mjs). The [English WebVTT](site/media/trailer.vtt) includes sound descriptions. A [transcript](docs/trailer.md) describes the action.

The released audio files are the production edits. They can be used directly to rebuild the game and film. The game mixes and ducks the tracks in Web Audio. The trailer uses a separate stereo mix.

## Licenses

- The game, site, scripts and tests are [MIT licensed](LICENSE). Portions of the compiled Blood runtime are copyright 2026 Anomaly, [also MIT](site/licenses/blood.txt).
- Original media, including the selected illustrations, audio, rendered stills and film, is offered under [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/) to the extent nearbycoder holds rights in it. See the [media notice](site/licenses/media.txt). Use “Just a Dog” by nearbycoder as the credit, link to this project and the license, and indicate changes. No exclusive rights are asserted over generated material.
- Unmodified Latin WOFF2 fonts from Fontsource use the SIL Open Font License 1.1. Each comes with its own full notice.

| Font       | Authors                          | Package                           | Notice                                   |
| ---------- | -------------------------------- | --------------------------------- | ---------------------------------------- |
| Lilita One | Juan Montoreano, 2011            | @fontsource/lilita-one 6.0.0      | [OFL](site/fonts/lilita-one-LICENSE.txt) |
| Nunito     | The Nunito Project Authors, 2014 | @fontsource-variable/nunito 6.0.1 | [OFL](site/fonts/nunito-LICENSE.txt)     |
| Caveat     | The Caveat Project Authors, 2014 | @fontsource-variable/caveat 6.0.1 | [OFL](site/fonts/caveat-LICENSE.txt)     |

## Development tools

[Blood](https://blood-lang.org/) 0.0.28 compiles the game. Playwright and axe-core exercise the shipping pages. Prettier formats the sources. FFmpeg with libx264 produces the portable film. These development tools are separate from the browser package. The [dependency lockfile](package-lock.json) pins the Node.js tools.
