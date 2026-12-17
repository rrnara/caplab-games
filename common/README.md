# common

Code and assets shared by the game apps (`capital/`, `captain/`, `captive/`, `capture/`) and by `functions/`.

- `core/` — pure TypeScript only (no React Native, Expo or Firebase imports). Rules, seeded RNG and the bot engine live here, so the same code runs on-device (offline) and in Cloud Functions (online).
- `assets/` — shared images, fonts and sounds.

Each app links this folder as `src/common` through a symlink, the same way CapLab does.
