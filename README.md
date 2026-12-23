<p align="center"><img src="art/sxndmxn.webp" width="640" alt="A broken plate of red, blue and bone grains settles into the seal of the word sxndmxn"></p>

# seal

Type a word. Each letter plays a tone, and a vibrating plate shakes 160,000 grains into the seal of that word.

![Eight words and their seals: sxndmxn, blood, rabbit, ichor, sigil, wolf, saint and dog](art/words.jpg)

The same word always makes the same seal. Red and blue show the two sides of the wave. Bone shows the lines where the plate is still.

Each letter has its own sign, and the word repeats in that script on a spiral around the plate. In the middle, the letters become one mirrored stave. Then the picture breaks in vertical steps.

The design follows Vodou veves, the seals of the Goetia, Icelandic staves, Aramaic incantation bowls, John Dee's Sigillum Dei and photographs of cymatic plates.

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

[`main.blood`](main.blood) calculates the wave, moves the grains, draws the plate and breaks it, compiled to WebAssembly. [`page.html`](page.html) handles the keys, the sound and the window.
