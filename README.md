# AI Girls Silicon Valley HQ · 硅谷双层 AI 总部

> **在线试玩 / Live Demo**: https://fanhhh1103.github.io/ai-girls-silicon-valley-hq/
>
> Inspired by [`@Cayden970207`](https://x.com/Cayden970207/status/2131231812773101913)'s Nano Banana 3 2D isometric pixel game workflow.
> Built with **Nano Banana 3 (2K)**, **Gemini 4 Neon**, zero-dependency **HTML5 Canvas**, **1F↔2F A\* Pathfinding**, and **Web Audio**.

![Preview](./preview.png)

## Highlights / 核心亮点

- **2K 2-Story Apple × Google Silicon Valley HQ**：1F open engineering floor, glass waterfall & reflecting pool, liquid-cooled H100 GPU showroom, white reception hall + 2F glass mezzanine, conference room, espresso micro-kitchen, lounge sofas, Grand Oak Amphitheater Stairs, and an interactive brushed-silver curved Google Slide.
- **5 Playable AI Girls + 7 Silicon Valley Programmer NPCs**：Control DeepSeek（大肥鱼）、Claude（大橘）、Gemini（哈基米）、ChatGPT（白龙）、Grok（Grok 娘）alongside 3 desk-seated coders and 4 roaming engineers across 1F & 2F.
- **Zero-Clipping Cross-Floor Engine (`~0.25 ms/frame`)**：
  - 12 pre-baked tight-cropped GPU waterfall & pool animation bitmaps (zero runtime `putImageData`).
  - 19 surgical tight-cropped RGBA occluders with **true semi-transparent architectural glass railings** (`alpha = 96`) and diagonal topological Y-Sort (`Kahn`).
  - Unified capsule-eroded 1F↔2F zero-GC A\* navigation grid + elliptical actor separation.
  - Pre-baked GPU dusk lightmap for one-click **3:00 AM Late-Night Launch Crunch** mode.
- **Interactive Extras**：Ride the curved silver Google Slide into the 1F pool (`G`), toggle Late-Night Crunch (`N`), inspect X-Ray layers & A\* collision mesh (`V`), or trigger the **1F Glass-Bridge PR-Review Duel** (`Space`) and blast your rival straight over the glass railing into the reflecting pool!

## Controls / 操作指南

| Key / Input | Action |
| --- | --- |
| `WASD` / Arrow Keys / Click anywhere on 1F or 2F | Move & cross-floor A\* pathfinding |
| `1` – `5` | Switch active AI Girl |
| `Z` / Mouse Wheel | Toggle Panorama / Follow-Cam Zoom |
| `G` / Click Silver Slide | Ride the 2F→1F Google Atrium Slide |
| `N` | Toggle California Daylight / 3:00 AM Launch Crunch |
| `Space` / Click another AI Girl | Start 1F Glass-Bridge PR-Review Duel |
| `V` | Cycle X-Ray Technical Breakdown Layers |
| `H` | Hide / Show HUD |

## Local Run / 本地运行

No build step or dependencies required — serve the root directory with any static HTTP server:

```bash
python3 -m http.server 8750
# Open http://127.0.0.1:8750/
```

## License

MIT License © 2026 Evan ([@evanpunk2077](https://x.com/evanpunk2077))
