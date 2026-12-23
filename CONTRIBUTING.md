# Helping the garden grow

Thank you for looking in. Small changes are as welcome as large ones, and you don't need to ask before starting on something small.
For anything big, open an issue first so we can agree on the idea before you spend your evening on it.

## Start

1. Fork the repository and clone your fork.
2. In its folder run `python3 -m http.server` and open http://localhost:8000. There is nothing to install.
3. Make a branch, change something, reload the page.
4. Open a pull request that says what changed and why. Add a screenshot if it can be seen.

## Before you send it

- Look at your change in **all three looks**, and in a narrow window as well as a wide one.
- Check that the browser's console is quiet, and that `for f in js/*.js; do node --check "$f"; done` prints nothing (if you have Node).
- If you touched controls, try them with the keyboard alone.
- If you touched movement, try it with reduced motion switched on in your system settings.
- Say in the pull request which browsers and devices you tried. "Only Firefox on my laptop" is a fine answer.

## What the garden cares about

- **Calm.** Nothing flashes, hurries or asks for attention.
- **No dependencies and no build step.** The files you edit are the files that run.
- **Phones count.** Everything is redrawn on every frame, so work that grows with the number of plants needs care.
- **Saved gardens keep working.** People's gardens are kept in their browser under `night-garden`; don't change what is stored
  without still reading the old form.
- Comments say why, in plain words. Match the style of the file you are in.

## Adding a flower

1. In `js/flowers.js`, add an entry to `SPECIES`: its name, petals and colours. Copying `poppy` or `tulip` is a good start.
2. Add its key to `LAND` in the same file, so that it appears among the seeds.
3. In `js/film.js`, add an entry with the same key to `WILD`. It says which pictures the realistic look uses. Until there are pictures
   of your flower, borrow a set that is there already, such as `peony`.

### Pictures for the realistic look

Each flower has two views, `<name>-a.webp` and `<name>-b.webp`: a sheet of frames from shut to open, on a transparent background.
`photos/photos.json` describes every sheet:

| Field | Meaning |
| --- | --- |
| `file`, `bytes` | the file's name and size (the size drives the loading bar) |
| `cols`, `rows`, `frames` | how the sheet is divided; frames run left to right, then down |
| `cw`, `ch` | one frame's width and height in pixels |
| `ax`, `ay` | where the stem joins, as a fraction of the frame |
| `r` | the open bloom's half width, as a fraction of the frame's width |

The present ones are renders of 3D scans in soft dusk light, with a warm glow from the left and the moon behind on the right.
Use only material you made or whose licence allows sharing and changing (CC0 or CC BY), and add its maker to `photos/CREDITS.md`
and to the credits in `index.html`.

## Ideas waiting for someone

- Try it on real phones and tablets, and report how smooth it is. This is the most useful thing you could do.
- More frames for the realistic blooms, so that they open more smoothly.
- New flowers, butterflies or fish.
- Other times of night: a crescent moon, mist before dawn, light rain.
- A way to share a garden with a friend.
- Translations of the few words on the page.

## Being here

Be kind, assume good faith, and talk about the work and not the person. Harassment of any sort isn't welcome, and comments or
contributions that cross that line will be removed.

By contributing you agree that your code is shared under the [MIT licence](LICENSE), and pictures under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
