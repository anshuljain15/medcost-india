# Design handoff: "MedCost India Redesign"

Source: the Claude Design canvas at https://claude.ai/artifact/Ptb2FZbAqkrPHZ9Lt55XKp (version `1796558941-c9ae`). Saved on 2026-12-06.

This folder is the **reference**. It is not served and not built. The shipped site implements it in `components/home/*`, `components/ProcedureDetailView.tsx` and the tokens in `app/globals.css`.

| File | What it is |
|---|---|
| `Main.dc.html` | Homepage artboard (1440 wide, fluid page) |
| `KneeReplacement.dc.html` | Procedure price page artboard (knee replacement, Bangalore) |
| `canvas.json` | The canvas index (artboard frames and titles) |
| `illustrations/*.svg` | The design's illustrations, byte for byte (sha256 matches the canvas assets) |

## Illustrations

| File | Canvas asset id | Used for |
|---|---|---|
| `knee.svg` | `263655898050dee5be1448773ad39295` | knee-replacement-surgery |
| `eye.svg` | `c9d8077091c3db90c1034d74d2506006` | cataract-surgery |
| `heart.svg` | `c37f9b03dacef3483e25102a5dc4feb6` | angioplasty |
| `gallbladder.svg` | `b68cc535c9ff25357ca6ddd316c40189` | laparoscopic-cholecystectomy |
| `brain-mri.svg` | `a7b2122d2e7b1874bc2b0fb5e9b04ae0` | mri-brain |
| `ct-head.svg` | `2ed68c81f14ee3635b037038db5a9216` | ct-head |
| `blood.svg` | `3a2d4b4a5ac0488b77316e0948e883cc` | cbc |
| `thyroid.svg` | `865084fc347da976112d3f73c11029cf` | thyroid-profile |
| `savings-story.svg` | `86eb183d89b13afc21133c06ea5167a6` | home "Walk in with a number" |

The site serves identical copies from `public/illustrations/`. Each one carries its own pastel disc, so it reads as a sticker on both light and dark pages.

## What the build changed from the artboards

- All numbers come from live data in `data/generated/*`. Nothing in the components is typed in by hand.
- Uppercase letter-spaced eyebrows became sentence-case semibold text. Uppercase reads badly in Hindi, and `scripts/check-design.cjs` bans `uppercase` and `tracking-`.
- The logo is the ₹ rupee mark, recoloured teal, instead of the plus mark.
- Motion is calmer:
  - Mouse parallax, the sticker wiggle and the scrolling marquee were dropped.
  - Everything else stops under reduced motion.
- IBM Plex Mono is not loaded. Prices use Inter with tabular figures.
