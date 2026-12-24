# Third-Party Notices & Open-Source Attributions

`Web NetEase Cloud Music-Linux` builds upon and draws design inspiration from the following open-source projects and libraries. All rights belong to their respective authors and copyright holders.

---

## 1. Runtime & Development Dependencies

### Frontend (`frontend/package.json`)

| Package | Version Range | License | Repository |
| --- | --- | --- | --- |
| `vue` | `^3.5.13` | MIT | https://github.com/vuejs/core |
| `pinia` | `^2.3.0` | MIT | https://github.com/vuejs/pinia |
| `vue-router` | `^4.5.0` | MIT | https://github.com/vuejs/router |
| `lucide-vue-next` | `^0.469.0` | ISC | https://github.com/lucide-icons/lucide |
| `qrcode` | `^1.5.4` | MIT | https://github.com/soldair/node-qrcode |
| `vite` | `^6.0.7` | MIT | https://github.com/vitejs/vite |
| `@vitejs/plugin-vue` | `^5.2.1` | MIT | https://github.com/vitejs/vite-plugin-vue |
| `typescript` | `^5.7.2` | Apache-2.0 | https://github.com/microsoft/TypeScript |
| `vue-tsc` | `^2.2.0` | MIT | https://github.com/vuejs/language-tools |
| `@types/qrcode` | `^1.5.6` | MIT | https://github.com/DefinitelyTyped/DefinitelyTyped |

### Gateway Service (`services/gateway/package.json`)

| Package | Version Range | License | Repository | Notes |
| --- | --- | --- | --- | --- |
| `express` | `^4.21.2` | MIT | https://github.com/expressjs/express | HTTP server & static hosting |
| `cors` | `^2.8.5` | MIT | https://github.com/expressjs/cors | CORS middleware |
| `http-proxy-middleware` | `^3.0.3` | MIT | https://github.com/chimurai/http-proxy-middleware | `/api/ncm` reverse proxy |
| `netease-cloud-music-api-alger` | `^4.32.0` | MIT | https://github.com/algerkong/NeteaseCloudMusicApi | Embedded local NCM API server |
| `@unblockneteasemusic/server` | `^0.27.10` | **LGPL-3.0-only** | https://github.com/UnblockNeteaseMusic/server | **Optional; disabled by default** (`ENABLE_UNBLOCK=0`). Loaded dynamically via `require()` only when explicitly opted in by the user (`ENABLE_UNBLOCK=1`). |

> **LGPL-3.0 Notice (`@unblockneteasemusic/server`):** This project does **not** modify or statically bundle `@unblockneteasemusic/server`. It is installed as a separate npm package, remains disabled by default, and may be removed or replaced by the end user at any time.

### Japanese Furigana Microservice (`services/furigana-api/requirements.txt`)

| Package | Version Range | License | Repository |
| --- | --- | --- | --- |
| `fastapi` | `>=0.115.0` | MIT | https://github.com/fastapi/fastapi |
| `uvicorn[standard]` | `>=0.30.0` | BSD-3-Clause | https://github.com/encode/uvicorn |
| `fugashi[unidic-lite]` | `>=1.3.0` | MIT (fugashi) / MIT, BSD & UniDic license (unidic-lite) | https://github.com/polm/fugashi |
| `jaconv` | `>=0.4.0` | MIT | https://github.com/ikegami-yukino/jaconv |
| `pydantic` | `>=2.8.0` | MIT | https://github.com/pydantic/pydantic |

---

## 2. Design Inspiration & Reference Projects

These projects inspired the architecture, theme system, lyric presentation, plugin ecosystem, and Japanese morphological annotation workflow of `Web NetEase Cloud Music-Linux`:

| Project | Author / Org | License / Reference | Inspiration Area |
| --- | --- | --- | --- |
| [NeteaseCloudMusicApi](https://github.com/Binaryify/NeteaseCloudMusicApi) | Binaryify | MIT | NetEase Cloud Music API protocol & design foundation |
| [AlgerMusicPlayer](https://github.com/algerkong/AlgerMusicPlayer) | algerkong | GPL-3.0 (reference only) | Early exploration of Linux Web playback workflows (no code shipped in this release) |
| [UnblockNeteaseMusic/server](https://github.com/UnblockNeteaseMusic/server) | UnblockNeteaseMusic | LGPL-3.0-only | Optional opt-in fallback module (disabled by default) |
| [BetterNCM](https://github.com/std-microblock/BetterNCM) | std-microblock / MicroCBer | AGPL-3.0 (concept) | Plugin lifecycle & community ecosystem inspiration |
| [betterncm-md3e-glass-theme](https://github.com/nicochanyo/betterncm-md3e-glass-theme) | nicochanyo | Open Source | Expressive frosted-glass UI, rounded geometry & translucent hierarchy |
| [refined-now-playing-netease](https://github.com/solstice23/refined-now-playing-netease) | solstice23 | Open Source | Two-column full-screen lyric stage & breathing typography |
| [material-you-theme-netease](https://github.com/solstice23/material-you-theme-netease) | solstice23 | Open Source | Dynamic cover palette extraction & adaptive color harmony |
| [spicetify/cli](https://github.com/spicetify/cli) | spicetify | LGPL-2.1 (concept) | Modular theming & custom CSS injection workflows |
| [Catppuccin](https://github.com/catppuccin/catppuccin) | Catppuccin | MIT | Mocha / Latte Lavender color palettes |
| [Rosé Pine](https://github.com/rose-pine/rose-pine-theme) | Rosé Pine | MIT | Main / Dawn atmospheric color palettes |
| [fugashi](https://github.com/polm/fugashi) | Paul McCann (polm) | MIT | Cython wrapper around MeCab + UniDic-lite for Japanese tokenization |
| [Furigana-api-fixed](https://github.com/Hxjjxg/Furigana-api-fixed) | Hxjjxg | Open Source | FastAPI Japanese furigana microservice reference |
| [Furigana](https://github.com/MuttonString/Furigana) | MuttonString | Open Source | Lyric `<ruby>` okurigana stripping & display inspiration |
