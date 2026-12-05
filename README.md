# Ancient Canyon Glider Expedition

A **full‑screen 2D canvas** adventure where you pilot a wooden ornithopter through a sun‑lit sandstone canyon at golden hour.  
Ride thermals, dodge falling rocks and golden eagles, collect Sunstone shards, and upgrade your glider to reach the floating sky‑temples.

## 🎮 Gameplay Highlights

- **Realistic flight physics** – lift, drag, stall, and dive momentum.
- **Thermal ribbons** visualized as swirling wind streams.
- **Wind‑chime rings** that boost speed and refill durability.
- **Sunstone shards** for permanent upgrades (wingspan, agility, radar).
- **Procedural audio** – wind‑chime tones and rushing‑air effects via Web Audio.
- **Parallax canyon layers** with drifting cumulus clouds, hanging vines, and ancient aqueducts.

## Controls

| Action                | Keyboard | Mouse (optional) |
|-----------------------|----------|------------------|
| Pitch up / down       | `W` / `S` or `↑` / `↓` | Move mouse vertically |
| Yaw left / right      | `A` / `D` or `←` / `→` | Move mouse horizontally |
| Throttle (increase)   | `Shift`  | — |
| Wind‑chime boost      | `Space`  | — |
| Reset after crash     | `R`      | — |

## 🚀 Getting Started (Local)

1. Clone the repository  
   ```bash
   git clone https://github.com/your‑username/ancient-canyon-glider.git
   cd ancient-canyon-glider
   ```

2. Install a simple static server (e.g., `serve` or `http-server`)  
   ```bash
   npm i -g serve
   serve .
   ```

3. Open `http://localhost:5000` (or the port shown) in a modern browser.

## 📦 Deployment (Vercel)

The project is Vercel‑ready out of the box:

```bash
vercel login
vercel
```

Vercel will read `vercel.json` (clean URLs enabled) and deploy the static site.  
After deployment you’ll receive a live URL like `https://ancient-canyon-glider.vercel.app`.

## 📂 Project Structure

```
/ (root)
├─ index.html      # Canvas, HUD, overlays, script loader
├─ style.css       # Atmospheric styling, glassmorphic HUD, overlays
├─ app.js          # Game logic (not included in this scaffold)
├─ README.md
└─ vercel.json     # Vercel configuration
```

## 🎨 Visual Theme

- **Palette:** Warm golds, amber, deep sandstone reds, and lush vine greens.
- **Lighting:** Golden‑hour sunbeams filter through canyon walls.
- **Effects:** Glass‑like HUD panels, subtle blur on overlays, parallax depth.

## 🛠️ Next Steps

- Implement `app.js` with physics, rendering, input handling, and audio.
- Add asset pipelines for sprites, particle effects, and sound synthesis.
- Expand level design with multiple sky‑temples and progressive difficulty.

Enjoy soaring! 🌅🪁

---

*Built by **M.A.R.C.U.S.**, Lead UI Architect & Game Visual Designer.*