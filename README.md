# Whisker Trap

A cozy pixel-art puzzle game for tablets: push crates to box in the cats, then eat the cheese they turn into.

![Level 5, the kitchen: crates fill the middle of a pink-and-cream checked floor, with a fridge, a dresser, an armchair and three grey cats around the edges](.github/screenshot.png)

It's built for an iPad first, with big controls, an adjustable pace and no time pressure beyond the cats themselves. It installs to the home screen and plays offline.

## How to play

- You're the mouse. Walk into a crate to push it, and a whole line of crates moves with it unless something blocks the end.
- Cats chase you. Push crates around a cat until it has nowhere to go, and it curls up asleep.
- When every cat in a wave is asleep, they all turn into cheese. Each piece is worth 100 points, then the next wave arrives.
- Trap the last wave to clear the level and earn a 500-point bonus. Leftover cheese still counts.
- A cat that reaches you costs a life. You have three per level.
- Furniture never moves, and cats can't squeeze diagonally between two corners.

There are five levels: the Pantry, Cellar, Garden, Parlour and Kitchen.

## Controls

| | |
|---|---|
| Arrow buttons | Tap to step, hold to keep moving |
| Swipe | Swipe anywhere in a direction; swipe and hold to keep moving |
| Keyboard | Arrow keys or WASD to move, P or Escape to pause |

Settings, under pause, change the cats' speed (slow, normal or fast), turn the arrow buttons or swiping off, move the buttons to the left, and turn the sound off.

## Install on an iPad

Open the game in Safari, tap Share, then **Add to Home Screen**. It then opens full screen and works with no connection. New versions download in the background and switch in at the title screen, never in the middle of a level.

## Development

Needs Node 26 (see `.nvmrc`).

```sh
npm install
npm run dev     # http://localhost:5300, also on your local network for testing on a tablet
npm test        # game rules and sprite checks (Vitest)
npm run build   # type-check, then build to dist/ with the service worker
npm run icons   # redraw the app icons from the mouse sprite
```

With the dev server running, `/art.html` shows every sprite and piece of furniture at full size.

Plain TypeScript, Vite and a 2D canvas, with no framework. All art is 16-pixel sprites written as text in the code, and every sound is synthesised with Web Audio, so there are no image or audio files.

- `src/game/` holds the rules as pure functions, plus the level layouts and their tests.
- `src/render.ts`, `src/sprites.ts`, `src/explosion.ts` and `src/themes.ts` handle drawing.
- `src/input.ts` takes the buttons, swipes and keys; `src/sound.ts` makes the sounds.
- `src/main.ts` runs the screens and the game loop.

It's hosted on Netlify (`netlify.toml`).

## Credits

An original game inspired by the classic Rodent's Revenge, and by [Extreme Rodent's Revenge](https://littlebeardman.itch.io/extreme-rodents-revenge) by littlebeardman. Its name, art, levels and sounds are its own.

## License

[MIT](LICENSE)
