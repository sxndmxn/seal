# seal

[![Written in Blood](https://img.shields.io/badge/written_in-Blood-b3202a.svg)](https://github.com/anomalyco/blood)
[![License: PolyForm Noncommercial](https://img.shields.io/badge/license-PolyForm_Noncommercial-3b302b.svg)](LICENSE.md)

**Type a word. A vibrating plate shakes 160,000 grains into the seal of that word.**

```bash
just open rabbit
```

![A broken plate of red, blue and bone grains settles into the seal of the word sxndmxn](art/sxndmxn.webp)

Each letter sings a chord. The same word always makes the same seal.

![Eight words and their seals: sxndmxn, blood, rabbit, ichor, sigil, wolf, saint and dog](art/words.jpg)

## Install

Install these tools first:

- [Blood](https://github.com/anomalyco/blood) 0.0.25
- Clang with `wasm-ld`
- Node and `just`
- Chromium

Then build seal and open it with a word:

```bash
git clone https://github.com/sxndmxn/seal.git
cd seal
just open rabbit
```

`just build` only makes `seal.html`, one file that works offline.

## Use

| Key | Action |
|---|---|
| Letters, digits, space | Change the word |
| Drag | Push the grains |
| Enter | Sing the word, one chord for each letter |
| Ctrl S | Save a wallpaper at your screen size |
| Ctrl M | Turn the sound on or off |

The sliders at the top right change the choir. Double-click a slider to reset it.

| Slider | Effect |
|---|---|
| Tempo | Speed of the word, from one endless chord to all letters at once |
| Choir | From struck tones to voices |
| Vowel | oo, oh, ah, eh, ee |
| Space | Reverb |
| Echo | Repeats |
| Drift | Voices move apart in pitch |
| Break | Cuts the voices in steps and throws some up or down an octave |

## How to read a seal

- Red and blue show the two sides of the wave. Bone shows the lines where the plate is still.
- Each letter has its own sign. The word repeats in that script on a spiral around the plate.
- In the middle, the letters become one mirrored stave. Then the picture breaks in vertical steps.

The design follows Vodou veves, the seals of the Goetia, Icelandic staves, Aramaic incantation bowls, John Dee's Sigillum Dei and photographs of cymatic plates.

## How it works

[`main.blood`](main.blood) compiles to WebAssembly. It calculates the wave, spreads the grains, places the breaks and picks the chords.
[`page.html`](page.html) handles the keys, the sound and the window.

[`gpu.js`](gpu.js) moves the grains and draws each frame with WebGL 2. The graphics card keeps the grains and their trails between frames.
WebAssembly draws the frames when the browser lacks graphics support. It also draws the PNG files from `just frames`.
Small rounding differences can move individual grains by a pixel or more between renderers.

`just test` checks the Blood package. On a computer with graphics acceleration, `just test-gpu` compares both renderers and checks that the same input repeats exactly.

## License

[PolyForm Noncommercial 1.0.0](LICENSE.md). You can use, change and share seal for any noncommercial purpose. Ask me before you use it commercially.

Versions before 23 December 2026 use the MIT License.
