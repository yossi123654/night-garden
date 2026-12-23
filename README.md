# Night garden

A moonlit pond where flowers grow to meet your finger. Touch above the grass and a flower rises to that point, opens,
and is mirrored in the water. Butterflies land on it, koi drift past, and the wind is yours to stir.

It runs in any modern browser, on a phone or a computer, and is plain HTML, CSS and JavaScript: no dependencies, no build step.

**[Try the live demo](https://night-garden-five.vercel.app)**

![The realistic night garden: scanned flowers in real grass beside a pond, under a dusk sky with a full moon](screenshots/realistic.jpg)

## Three looks

Switch at the top right. Your garden stays the same; only the way it is seen changes.

| Animated | Painting |
| --- | --- |
| ![The garden drawn by the page, with glowing flowers and drifting cloud](screenshots/animated.jpg) | ![The same garden in oil brush strokes](screenshots/painting.jpg) |

- **Realistic** (above): flowers, grass, koi and butterflies made from 3D scans and models of real ones, under a photographed sky and
  a real moon map.
- **Animated**: everything drawn by the page itself.
- **Painting**: the animated garden repainted in oil brush strokes, every frame.

![The three looks on a phone](screenshots/phones.webp)

## Try it

```sh
git clone https://github.com/yossi123654/night-garden.git
cd night-garden
python3 -m http.server
```

Then open http://localhost:8000. Any small web server will do. Opening `index.html` straight from disk works too, but browsers
won't hand photographs to a page opened that way, so you get the animated look instead of the realistic one.

| Do this | And |
| --- | --- |
| Touch above the grass | a flower grows up to that point |
| Hold | it blooms bigger |
| Touch the water | a lily opens |
| Touch high in the sky | a star lights |
| Drag across | the wind stirs, and dandelions let go of their seeds |
| Touch a bloom | it chimes (turn the sound on first) |
| Touch the water and wait | the koi come to look |

With a keyboard, the arrow keys move a light and Enter plants. The garden is remembered in your browser, and it holds still
if your device asks for reduced motion.

## Join in

Everyone is welcome, whether you write code, draw, know your flowers, or just found something odd on your phone.
[CONTRIBUTING.md](CONTRIBUTING.md) explains how to start, how to add a flower, and has a list of ideas waiting for someone.

## Buy me a beer

Night garden is free. If it made your evening a little nicer, you can buy me a beer.

[![Buy me a beer](https://img.shields.io/badge/Buy_me_a_beer-%F0%9F%8D%BA-FFDD00?style=for-the-badge)](https://buymeacoffee.com/yossipardo)

## Where things are

| File | What it does |
| --- | --- |
| `js/garden.js` | planting, growth, wind, touch, saving |
| `js/flowers.js` | the shape and colours of each drawn flower |
| `js/scenery.js` | the lie of the land, the willow, and what the painting is made from |
| `js/land.js` | trees, meadow, grass and reeds for the animated look |
| `js/life.js` | butterflies, koi and shooting stars |
| `js/paint.js` | the painter: brush strokes from broad to fine |
| `js/water.js` | the animated sky, the glow, the reflection and the ripples (WebGL; without it, a plain 2D animated look) |
| `js/film.js` | the realistic plants and creatures: loading their pictures, bending stems, opening blooms |
| `js/dusk.js` | the realistic sky, water and wind in the grass, as programs for the graphics card |
| `js/sound.js` | pad, wind and bells, all made in the browser |
| `photos/` | the pictures the realistic look uses |

## Licence

The code is under the [MIT licence](LICENSE). The pictures in `photos/` are made from other people's scans and models and are shared under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): if you reuse them, keep the names in [photos/CREDITS.md](photos/CREDITS.md).
