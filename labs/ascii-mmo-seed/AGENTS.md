# ascii-mmo-seed agent notes

- Scope and acceptance live in [SUCCESS.md](SUCCESS.md) and [SDD.md](SDD.md).
- This lab is loopback/local-only. Do not add public deployment or non-loopback defaults without a new SDD/PR.
- Do not import OpenMMO/Zircon source or external non-commercial assets.
- Do not move or retag `usable/glyph-commons/v0.1.0`.
- Use Node.js 24 LTS for `node:sqlite` checks.

Verification:

```bash
npm install
npm run build
npm test
npm run evidence:browser
npm run evidence:recovery
```
