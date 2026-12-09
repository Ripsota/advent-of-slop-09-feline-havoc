# Feline Havoc — Cat-Cam Christmas Chaos

Built for Day 9 ("Feline havoc") of [Advent of AI Slop](https://advent-of-slop.quesma.com).

**Live page:** https://ripsota.github.io/advent-of-slop-09-feline-havoc/

## What was built

A first-person cat-perspective holiday destruction game styled like 90s MTV animation:

1. **First-Person Front-Paw POV:** You see only the cat's two striped front legs and claws reaching into the room, tracking your cursor and lunging out to swat, bat, and shred decorations (`Click`/`Tap` to swat, `Space`/Right-Click for double-paw shred).
2. **4 Jumpable Perches:**
   - **Floor (`0`):** Prowl the crooked living room, rip presents under the tree, or click directly on the Tree, Window, or Furniture to pounce!
   - **Christmas Tree (`1`):** Perched in swaying pine boughs—smash glass baubles, shred tinsel, short out fairy lights, and topple the smug star topper.
   - **Decorated Window (`2`):** Perched on the frosty windowsill—zap and sag the dangling neon string lights, shred velvet curtains, bat hanging ornaments, and leave dirty paw smudges on the glass.
   - **Furniture (`3`):** Perched on the mantel & sideboard—teeter and shove a snow globe, creepy nutcracker, spiked eggnog bowl, gingerbread house, porcelain Santa, candle, and stockings off the edge.
3. **90s MTV Cartoon Style & Unfiltered Cat Quips:** Bold ink outlines, halftone dots, 9fps line-boil jitter, CRT scanlines, comic action bursts (`SMASH!`, `BZZZT!`, `RIPPED!`, `TIMBER!`), and a `CAT POV // UNFILTERED` speech bubble packed with irreverent cat jokes.

## Sources

- **Typography:** [Google Fonts](https://fonts.google.com/) (`Bangers` and `Space Grotesk`)
- **Sound Effects & 90s Alt-Rock Soundtrack:** Browser [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) (synthesized distorted power-chord guitars, overdriven bass, rock drums, lead guitar hook, paw swipes, glass shatters, electrical zaps, shreds, and meows; no external audio assets)
- **Visuals & Copy:** Custom HTML5 Canvas 2D cartoon renderer (`src/renderer.ts`) and original cat commentary (`src/jokes.ts`)
- **Starter Template:** [QuesmaOrg/advent-of-slop-template](https://github.com/QuesmaOrg/advent-of-slop-template)

## How it was made

- **Model:** Gemini 4 Hydrogen (High)
- **Agent:** Antigravity
- **Tokens used:** Not exposed inside the agent session

## Commands

```sh
pnpm install
pnpm dev      # http://localhost:5173/
pnpm build    # typecheck and build to dist/
```
