// The game's public name and logo text. Everything a player reads as the product name comes from
// brand.json at the repository root: the wordmark, the title screen, the settings footer, the page title
// and meta tags (through vite.config.ts) and the portal listing tools. To rename the game, edit that file.
// See docs/BRAND.md for what is deliberately not covered (in-story uses of the words, save keys).
import data from '../../brand.json';

export interface Brand {
  /** The full name, as one string. */
  name: string;
  /** The logo lettering, in one or two parts (the second part gets the accent colour). */
  wordmark: string[];
  /** Short descriptor used after the name in the page title. */
  subtitle: string;
  /** The line under the logo on the title screen. */
  tagline: string;
  version: string;
}

export const BRAND: Brand = data;
