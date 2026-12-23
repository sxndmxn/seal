<p align="center"><img src="art/sxndmxn.webp" width="640" alt="Red, blue and bone grains shake into the seal of the word sxndmxn"></p>

# seal

Type a word. Each letter plays a tone, and a vibrating plate shakes 160,000 grains into the seal of that word.

![Eight words and their seals: sxndmxn, blood, rabbit, ichor, sigil, wolf, saint and dog](art/words.jpg)

The same word always makes the same seal. Red and blue show the two sides of the wave. Bone shows the lines where the plate is still.

## Run it

You need [Blood](https://github.com/anomalyco/blood) 0.0.19, Clang, `wasm-ld`, Node, `just` and Chromium.

```sh
just open rabbit
```

`just build` makes `seal.html`, one file that works offline.

| Key | Action |
|---|---|
| Letters, digits, space | Change the word |
| Drag | Push the grains |
| Enter | Shake the plate |
| Ctrl S | Save a wallpaper at your screen size |
| Ctrl M | Turn the sound on or off |

## How it works

[`main.blood`](main.blood) calculates the wave, moves the grains and draws every pixel, compiled to WebAssembly. [`page.html`](page.html) handles the keys, the sound and the window.
