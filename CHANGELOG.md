# Changelog

All notable changes to **Web NetEase Cloud Music-Linux** will be documented in this file.

## [1.0.0] - 2026-12-24

Initial open-source release of **Web NetEase Cloud Music-Linux**.

### Added
- **Refined Dark/Light Acrylic Frontend (`frontend/`)**: Brand-new Vue 3 + Vite + TypeScript + Pinia + `lucide-vue-next` web player featuring a floating 72px ultra-narrow rounded icon rail, minimal top capsule bar, floating capsule playbar, and fully transparent content canvas driven by semantic `:root` CSS tokens.
- **12 Dual-Mode Acrylic Themes (`themes/`)**: 6 dark presets (`Catppuccin Mocha Lavender`, `Aurora Midnight Glass`, `Rosé Pine Glass`, `Tokyo Night Storm`, `Nord Frost Dark`, `Pure OLED Frosted`) and 6 glare-free layered Morandi light presets (`Catppuccin Latte Lavender`, `Sonoma Frost Daylight`, `Rosé Pine Dawn`, `Sakura Mist Glass`, `Matcha Porcelain Glass`, `Nord Snow Storm`).
- **Appearance Studio (`plugins/glass-theme/` v3.0.0)**: 4-tab frosted control center toggled via the native top-right Palette button or `Ctrl + Shift + M`, with 2-column mini glass preset previews, 4-layer frosted glass with 3 perf tiers, master + 6 independent region opacity sliders, radius/motion/icon controls, nested extension slots (`registerStudioSection`), custom CSS editor, and in-app community plugin store.
- **Nested Custom Backdrop Plugin (`plugins/custom-backdrop/` v1.0.0)**: Theme-preserving wallpaper layer nested inside Studio Tab 1, supporting local image upload (`data/backgrounds/`), remote URLs, 3-column 16:10 gallery, track-change rotation, 9 independent backdrop sliders, and foreground glass quick-patch controls.
- **Japanese Furigana Lyric Stage (`LyricStage.vue`, `plugins/jp-furigana/` v2.0.0, `services/furigana-api/`)**: FastAPI + `fugashi` (`unidic-lite`) + `jaconv` + SQLite cache service with okurigana stripping, Chinese credit-line guard, live `PUT /overrides` dictionary hot updates, native `<ruby>` rendering, translation alignment, soft-focus blur toggle, and `-0.5s/+0.5s` lyric timing offset.
- **Community Plugin Registry & CI (`registry/`, `.github/`)**: Draft 2020-12 JSON Schema enforcing immutable tags/40-char commit SHAs, plugin starter template (`plugins/_template/`), submission docs, PR/Issue templates, automated `validate-plugin-pr.yml` security/syntax scan, and `build-registry.yml` index aggregation.
- **Auth & Playback Reliability**: Official `crypto=weapi` song URL resolution, single-user local Cookie persistence (`0o600`), QR login, and liked playlist synchronization (`specialType === 5`). Optional `/api/unblock` endpoint is **disabled by default** (`ENABLE_UNBLOCK=0`).
- **Porting & Deployment**: Production `Dockerfile.gateway`, `Dockerfile.furigana`, `docker-compose.yml`, `.env.example`, `.gitignore`, one-click Linux scripts (`scripts/setup.sh`, `scripts/dev.sh`), MIT `LICENSE`, `THIRD_PARTY_NOTICES.md`, `README.md`, and `docs/USAGE_AND_PORTING.md`.
