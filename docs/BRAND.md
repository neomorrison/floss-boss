# Renaming the game

The game's public name and logo text live in one file: [`brand.json`](../brand.json) at the repository root.

```json
{
  "name": "Floss Boss",
  "wordmark": ["Floss", "Boss"],
  "subtitle": "dental hygienist simulator",
  "tagline": "Scrape tartar. Polish smiles. Build a dental empire.",
  "version": "1.0"
}
```

| Field | Where it shows |
| --- | --- |
| `name` | Page title, description and social tags in `index.html` (filled in by `vite.config.ts`), the logo's accessible label, the title screen footer, the settings footer, the text on the cover images made by `tools/portal-covers.mjs` |
| `wordmark` | The lettering of the logo, in one or two parts. The second part gets the accent colour. Use one entry for a one-word name |
| `subtitle` | After the name in the page title ("Name: subtitle") |
| `tagline` | The line under the logo on the title screen |
| `version` | The two footers |

To rename: edit `brand.json`, run `npm run build` and `npm run build:crazygames`, then rebuild the listing pack
with `node tools/portal-covers.mjs` (see `portal/crazygames/README.md`). The code reads the file through
`src/core/brand.ts`.

## What a rename does not touch, on purpose

These uses of the words are part of the story, not the product name. Change them by hand if the new name
makes them odd.

| Text | File | Why it stays |
| --- | --- | --- |
| "Floss Boss", the top career title | `src/sim/progress.ts`, `src/ui/endlogic.ts` | A rank the player earns (Staff Hygienist up to Floss Boss). Saved games store the title text |
| "Floss Boss", the achievement for owning five locations | `src/data/achievements.ts` | In-story reward name |
| "Floss Boss valuation" | `src/ui/panels/finance.ts`, `FLOSS_BOSS_VALUATION` in the sim | The valuation that unlocks the top rank |
| Dr. Canal's line for the top rank | `src/ui/endlogic.ts` | Dialogue |

These must not change, or existing players lose their saves:

| Text | File |
| --- | --- |
| Storage keys `flossboss.save`, `flossboss.save.2`, `flossboss.save.3`, `flossboss.slot`, `flossboss.settings`, `flossboss.legacy` | `src/core/save.ts`, `src/core/legacy.ts` |
| Cookie names `fb_s*`, `fb_meta`, `fb_legacy` (normal build only) | same files |
| Save export prefix `FLOSS1:` | `src/core/save.ts` |

Not covered by `brand.json` and left for you: the repository name and the GitHub Pages address in
`index.html` (canonical and social tags), `README.md`, `public/og.jpg` (the share image has the old name
painted in if you made it with the name on it), and the package name in `package.json`.
