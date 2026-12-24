<div align="center">

# Floss Boss

**A dental hygienist sim you play in a 3D mouth.**

Scrape tartar, floss out popcorn, polish stains to a shine. Then open your own practice, hire a team and make the whole city smile.<br>
Free in the browser, on desktop or iPad. No install, no account.

[**Play now →**](https://neomorrison.github.io/floss-boss/) &nbsp;·&nbsp; [How to play](#how-to-play) &nbsp;·&nbsp; [How it works](#how-it-works) &nbsp;·&nbsp; [Run locally](#run-locally)

[![Play](https://img.shields.io/badge/play-in%20browser-2ea44f?style=flat-square)](https://neomorrison.github.io/floss-boss/)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
![three.js](https://img.shields.io/badge/three.js-r186-000?style=flat-square&logo=threedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite&logoColor=white)
[![Stars](https://img.shields.io/github/stars/neomorrison/floss-boss?style=flat-square)](https://github.com/neomorrison/floss-boss/stargazers)

<br>

<a href="https://neomorrison.github.io/floss-boss/"><img src="docs/screenshot.jpg" alt="Floss Boss title screen: a cartoon hygienist holding a scaler next to a smiling tooth" width="100%"></a>

</div>

## Why

Most cleaning games are a progress bar with a sponge. Floss Boss makes the cleaning itself the toy: crusty tartar cracks in stages before it pops off, floss bows against a tooth until it snaps through the contact, and a stained smile only reveals its shine after you rinse the paste away. Around that sits a full career, from hygiene school to a chain of clinics, with an economy where every dollar has a line in the day report.

## Features

- **A real 3D mouth.** 28 teeth on a modelled arch, five camera views plus orbit and zoom, and a tooth mini-map that frames any tooth from its best angle.
- **Cases, not chores.** Every patient brings a case with its own checklist: Routine, Sugar Bug Attack, Whitening, Braces Check, Pirate Visit, Deep Cleaning and Grill Glow-Up.
- **Twists and bonuses.** Chatty, fidgety, sleepy and hiccuping patients, gag reflexes and sensitive gums, each with a fair counter.
- **Floss that behaves like floss.** Hook into a gap, build pressure, snap through, then saw. You can't drag it through a tooth.
- **Tool upgrades.** Five tool slots with tiers from a Sickle Scaler to a Piezo Pro and a Water Flosser, plus loupes, a headlamp and disclosing solution.
- **Run a practice.** Hire hygienists, set prices and marketing, take a loan, upgrade operatories and move up through office tiers while a 3D diorama of your clinic runs in real time.
- **An ending.** Raise Smile City's Smile Index to 100% across six districts, then win the Golden Molar Gala. Retire into New Game+ with Legacy perks, on Relaxed, Standard or Veteran.
- **Touch first.** Every control works with a finger on iPad. The tool works slightly above your fingertip so you can see what you're scraping.

## How to play

1. **School.** Two guided cleanings on Dennis the Dummy teach the tools.
2. **Employee.** Work shifts at Bright Smiles Dental. Clean patients by hand for pay and tips, buy better tools, level up skills.
3. **Owner.** At level 4 open your own practice. Staff your own chair or hand it to autopilot, hire a team, and grow into new locations.
4. **The city.** Every good clean raises your district's Smile Index. Reach 100% for the parade and the gala.

| Action | Mouse | Touch |
| --- | --- | --- |
| Use the tool | Left drag on a tooth | Drag on a tooth |
| Orbit the mouth | Right drag, or drag the lips | Two-finger drag |
| Zoom | Wheel | Pinch |
| Frame a tooth | Click it on the mini-map | Tap it on the mini-map |

Finish every clean with scrape, polish, rinse, suction. Progress saves automatically in your browser.

## How it works

**A pure, seeded simulation.** All game rules live in `src/sim`: no DOM, no three.js, no `Math.random()`. A seeded RNG is stored in the save, so a game is deterministic and the whole economy runs in Node. `npm run balance` plays the game headlessly with eight bot strategies (casual, median, expert, idle owner, greedy expander and more) over several seeds and reports when each one hits the pacing milestones, which is how the numbers in [docs/DESIGN.md](docs/DESIGN.md) were tuned.

**The clean scene.** A pointer ray hits a tooth and returns `(tooth, u, v)` on a cylindrical map of its surface. Plaque, stain, tartar and polish are stored per cell in a pure dirt model (`src/clean/dirt.ts`) that tools paint into. Dirt only spawns on cells a player can actually reach: a reachability table baked by a GPU audit that renders every camera view at desktop and touch resolutions and records which cells a pointer can pick. No pixel hunting on hidden sides.

**Floss physics.** Pointer motion is split into components along and across the gap's axis. Cross-axis motion is blocked, so the string bows and creaks instead of passing through the tooth. Pressure toward the gum builds until it snaps through the contact point, and direction reversals below the contact count as saw strokes.

**The clinic diorama.** The office is a low-poly three.js scene of Blender-built models. Patients walk in, wait, get cleaned by your hires, pay and leave, driven by sim events. The clean scene and the clinic share one WebGL renderer and take turns owning the canvas.

**Art and audio.** 105 GLB models are built by headless Blender scripts under `art/blender/`. Sound effects and music are files, with a small procedural Web Audio synth as a fallback, and every module survives missing art (a 404 model becomes a placeholder, a missing portrait becomes initials).

## Run locally

```bash
git clone https://github.com/neomorrison/floss-boss.git
cd floss-boss
npm install
npm run dev        # http://localhost:5181
```

```bash
npm test           # vitest
npm run build      # typecheck + static build in dist/
npm run balance    # headless economy run with bot strategies
```

Pushes to `main` run the tests, build and deploy to GitHub Pages.

There is also a separate build for the CrazyGames portal, with their SDK, cloud saves and ads. None of it is in the normal build.

```bash
npm run build:crazygames:basic   # dist-crazygames-basic/, no ads (for a Basic Launch)
npm run build:crazygames         # dist-crazygames/, with ads
```

See [docs/CRAZYGAMES.md](docs/CRAZYGAMES.md) for the rules checklist and [docs/BRAND.md](docs/BRAND.md) for renaming the game.

## Project structure

```
src/
  sim/        game rules, pure TypeScript (runs in Node)
  clean/      the hands-on 3D cleaning scene, dirt model, floss
  clinic/     the 3D office diorama, layouts, people
  ui/         app shell, screens, panels, modals
  audio/      Web Audio engine and synth fallback
  platform/   host interface (a no-op on the web), CrazyGames implementation
  core/       shared types, mouth geometry, RNG, save, renderer
  data/       catalogs: cases, tools, staff, offices, city
art/blender/  headless Blender model builds
tools/        balance bots, headless screenshot script
docs/         DESIGN.md, ARCHITECTURE.md, COPY.md, CRAZYGAMES.md, BRAND.md, NAMES.md
portal/       store listing text and cover images
```

## Contributing

Ideas and pull requests are welcome. Good first additions: a new case type in `src/data/cases.ts` with its objectives, a new patient archetype, a new twist, or a new tool tier. Run `npm test` and `npm run balance` before opening a PR so pacing stays on target. For anything big, open an issue first.

If Floss Boss gave you a satisfying crunch, a ⭐ helps other people find it.

## License

[MIT](LICENSE)
