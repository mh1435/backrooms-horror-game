# The Backrooms — Endless Reality

A modular Three.js + React horror prototype built around a full maze-exploration
loop: collect 8 hidden pages, manage stamina and flashlight battery, and survive
an adaptive hunter roaming the level.

## Implemented Systems

- First-person camera with smooth movement, collision, stamina drain/regeneration,
  head-bob, and synthesized footstep audio
- Handheld flashlight with real shadow casting, battery drain, low-power flicker,
  and GLTF attachment support
- Backrooms maze generation with damp carpet, mono-yellow wallpaper, ceiling tiles,
  fluorescent flicker, dark corners, and distance fog
- Hunter AI state machine with roaming, investigation, chase behavior, line-of-sight,
  sprint hearing, and pathfinding over the maze graph
- Found-footage style post stack using `EffectComposer` and a custom shader pass for
  grain, scanlines, chromatic aberration, vignette, and fisheye distortion
- Asset manifest pipeline using `GLTFLoader` for the hunter, flashlight, and page props

## Project Structure

- `src/App.tsx` — HUD, overlays, and game shell
- `src/game/Game.ts` — Main runtime and gameplay loop
- `src/game/world.ts` — Maze assembly, lights, colliders, and page placement
- `src/game/hunterAI.ts` — Enemy state machine and navigation
- `src/game/playerController.ts` — Input, camera, stamina, and movement
- `src/game/assets.ts` — Texture/model loading and clone helpers
- `src/game/assetManifest.ts` — Swap-friendly local/public asset URL manifest

## Controls

- `WASD` — Move
- `Mouse` — Look
- `Shift` — Sprint
- `F` — Toggle flashlight

## Custom Assets

Populate `public/assets/models/` and `public/assets/textures/` with your production
art. See `public/assets/README.md` for naming conventions and PBR guidance.

## Run

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```
