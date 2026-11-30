# Game-like panel redesign evidence

Date: 2026-11-30

This post-`usable/glyph-commons/v0.1.0` pass improves only the local browser test panel. It does not change protocol, world rules, persistence, tests, tag, or public scope.

## Design references distilled from Grok web/X pass

Useful low-scope patterns from small grid/co-op/browser prototypes:

- Make the board tell the rule: tree, river, bridge gap, construction site and tower should be visual shapes, not coordinate text.
- Show inventory on the player token: a carried wood badge is faster to read than JSON.
- Use player color as identity: p1/p2 need distinct meeple colors; the local player gets an extra ring.
- Show progress as a compact objective row: wood → carry → bridge → beacon.
- Keep debug JSON and logs for acceptance evidence, but make them secondary.

No external art files were imported. The panel uses CSS, Unicode symbols and existing snapshot data only.

## Changes

- `renderGrid` now renders terrain classes and player tokens instead of plain `x,y tree river` text.
- Added objective chips above the board: 採木、帶木、修橋、點燈.
- Added colored tokens for p1–p4, local-player outline and wood badge.
- Added action enable/disable hints for Harvest, Build and Give.
- Kept coordinates in cell `title` and a faint corner label for debugging.

## Verification

Node v24.22.3 LTS:

```bash
cd labs/glyph-commons
npm run build
npm test
npm run evidence:browser-race
node /tmp/glyph-headless.mjs
```

Results:

- `npm test`: 13 tests passed.
- Browser concurrent harvest evidence still passed.
- Two-context AC-1 playthrough still ends at `rev=14`, `tree=stump`, `bridge=fixed`, `beacon=lit`.

## Refreshed screenshots

- `docs/screenshots/01-joined-panel-a.png`
- `docs/screenshots/02-joined-panel-b.png`
- `docs/screenshots/03-final-panel-a.png`
- `docs/screenshots/04-final-panel-b.png`
- `docs/screenshots/05-race-final-panel-a.png`
- `docs/screenshots/06-race-final-panel-b.png`
