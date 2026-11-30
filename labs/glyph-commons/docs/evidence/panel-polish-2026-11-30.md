# Panel polish evidence

Date: 2026-11-30

This post-`usable/glyph-commons/v0.1.0` pass only changes the local test panel layout and refreshes screenshots. It does not move the usable tag.

## Change

- Made the panel grid responsive: nine columns fit the world card at the 1280px headless viewport and collapse to a single-column layout on narrow viewports.
- Replaced the player outline with an inset box shadow so adjacent cells do not cover the right edge.
- Wrapped long log lines and snapshot text instead of clipping them horizontally.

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
- Browser race evidence passed: one harvest ack, one `TREE_EMPTY`, total wood 1, both panels converged.
- Two-context AC-1 playthrough still ends at `rev=14`, `tree=stump`, `bridge=fixed`, `beacon=lit`.

## Refreshed screenshots

- `docs/screenshots/01-joined-panel-a.png`
- `docs/screenshots/02-joined-panel-b.png`
- `docs/screenshots/03-final-panel-a.png`
- `docs/screenshots/04-final-panel-b.png`
- `docs/screenshots/05-race-final-panel-a.png`
- `docs/screenshots/06-race-final-panel-b.png`
