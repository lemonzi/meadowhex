# MeadowHex

A cozy, offline-first mobile hex-tile landscape builder inspired by *Dorfromantik* and *Monument Valley*.

- **Play online / Install as PWA:** https://lemonzi.github.io/meadowhex/
- **100% Offline-First:** Zero external CDNs, custom SVG sprites, Web Audio acoustic soundscape, and cache-first Service Worker (`sw.js`) so reloading without internet works seamlessly.
- **5 Game Modes:** Classic, Daily Seed, Quick, Hardcore, and Creative.
- **Storybook Craft:** Deterministic pastoral world names, Realm Chapters, 6 unlockable Landmarks, 5 seasonal biome themes, strategic preview telegraphing, and `1080x1350` offline Storybook Postcard PNG export.

## Local Development & Tests

```bash
npm test
node scripts/build-standalone.mjs
```
