# portal/crazygames

Everything for the CrazyGames submission form except the game build itself.

- `listing.md`: title, descriptions, controls, tags and the other form fields
- `cover-*.png`: the three cover images CrazyGames requires
- `captures/`: the gameplay stills behind the covers

The rules these follow, with links, are in `docs/CRAZYGAMES.md`.

## Rebuilding the covers

The covers are made from a real cleaning in the CrazyGames build with the HUD hidden. The only text on
them is the game's logo, drawn by the game's own title screen code from `brand.json`.

```bash
npm run build:crazygames
```

```bash
node tools/portal-covers.mjs
```

After a rename you do not need new gameplay stills, only new lettering:

```bash
node tools/portal-covers.mjs --compose-only
```

One cover at a time: add `landscape`, `portrait` or `square`. The tool needs Chrome or Chromium (set
`CHROME_PATH` if it is not found). Patients are random, so every capture run gives a different mouth.
To move or resize the logo on a cover, edit the `COVERS` table at the top of `tools/portal-covers.mjs`.

## Not in this folder

- **Preview videos.** CrazyGames asks for two, 15 to 20 seconds each, under 50 MB: landscape 1080p (16:9)
  and portrait 1080p (2:3). No black screens, no logo transitions, no black bars, no default mouse cursor,
  no "Play now" text. Record them on a real machine: a cleaning from dirty to sparkling, then a few seconds
  of the busy clinic.
- **The build to upload.** Zip the contents of `dist-crazygames-basic/` for the first submission, or
  `dist-crazygames/` once ads are allowed. `index.html` must be at the top level of the zip.
