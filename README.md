# Ophelia's Pansies

Ophelia's Pansies is a quiet check-in for thoughts and feelings. Pansies, that's for thoughts: a morning note, an evening note, and a likeness for the day.

It is a sister to [Ophelia's Rosemaries](https://github.com/freddie-freeloader/hedwig), the letter desk. This repository stays named `mental-weather`. Check-ins still live in the browser under `mental-weather:` keys, and backups still use `"app": "mental-weather"`.

- No backend. Check-ins need no network
- Data stays in the browser (`localStorage`), one entry per check-in per day
- Letters to future you are the exception: sealing and opening ask the public [drand quicknet](https://drand.love) network (`https://api.drand.sh`) for a time beacon. The words are not sent. They stay in this browser, timelocked, so they cannot be read before the chosen day, including by looking in storage. If drand cannot be reached, the letter waits. The page's content security policy allows that one connection and nothing else.
- Elm 0.19 draws the top bar. React, Vite, TypeScript, and Material UI still draw the screens

## Structure

- `src/Main.elm`: top bar, brand, and section navigation, through ports in `src/bridge.ts`
- `vendor/ophelias-flowers`: git submodule for shared Elm. `Flowers.name` comes from there
- `src/Flowers/` and `src/flowers.css`: shared views and the shared sheet, waiting to move into that submodule
- `src/App.tsx`: welcome, greeting, and the screens
- `src/theme.ts`: sage, wax, and paper palette shared with Rosemaries
- `src/components/`: morning / evening check-in forms, animal archetype display, shared fields
- `src/storage.ts`: `localStorage` persistence
- `src/letters/`: a letter to future you, sealed with drand quicknet (`tlock-js`) and stored at `mental-weather:letters`
- Letters tab: write, pick an opening time, seal, and keep opened letters. A dismissible note appears on the morning or evening screen when one is ready
- Backups include an optional `letters` field. Older backups, without that field, still import
- Customize tab: rename, hide, reorder, add or delete questions (stored in `localStorage`, included in backups)
- History tab: export/import all data as a JSON backup (git-friendly)
- `docs/`: project description and form reference

## Development

```bash
git clone --recurse-submodules <repo>
# or, after a normal clone: git submodule update --init
npm install
npm run dev      # dev server
npm run build    # static build in dist/
npm run preview  # serve the build
npm test         # unit tests (vitest)
npm run test:e2e # Playwright (first: npx playwright install chromium)
npm run lint
```

`dist/` is static and can be hosted anywhere.

## GitHub Pages

- Workflow: `.github/workflows/deploy.yml` builds and deploys `dist/` on push to `main`.
- Enable once: repo Settings → Pages → Source: **GitHub Actions**.
- `vite.config.ts` uses `base: './'`, so it works under any repo path.
