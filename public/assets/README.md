# Assets Folder

Drop your production 3D models and textures here. The runtime is wired around
`GLTFLoader`, so the creature, flashlight, and page collectible all prefer
real `.glb` / `.gltf` assets over placeholder visuals.

## Models (GLTF / GLB)

- `models/hunter.glb` — Your terrifying hunter entity.
- `models/flashlight.glb` — First-person flashlight mesh.
- `models/page.glb` — Collectible page or dossier prop.

The asset manifest lives in `src/game/assetManifest.ts`. Each entry supports
multiple candidate URLs, so you can use local files first and public fallback
URLs second.

## Textures (JPG / PNG)

- `textures/wallpaper_color.jpg` — Yellow mono-yellow wallpaper (1024x1024)
- `textures/wallpaper_normal.jpg`
- `textures/wallpaper_roughness.jpg`
- `textures/carpet_color.jpg` — Damp yellow carpet (1024x1024)
- `textures/carpet_normal.jpg`
- `textures/carpet_roughness.jpg`
- `textures/ceiling_color.jpg` — Acoustic ceiling tile (1024x1024)
- `textures/ceiling_normal.jpg`
- `textures/ceiling_roughness.jpg`
- `textures/page_color.jpg` — Aged paper with scribbles (512x512)

## How it works

The loader tries each configured URL in order. World materials will fall back
to generated textures if a texture is missing, but the character/prop pipeline
is intentionally model-first so you can keep replacing placeholders with
higher-fidelity art without touching gameplay code.

## Tips

- For PBR textures, also provide `_normal.jpg` and `_roughness.jpg` variants
  alongside the color map for best visual quality.
- Keep texture sizes at 1024x1024 for a good balance of quality and performance.
- The hunter should be roughly 2.1 meters tall.
- The flashlight should point toward local `-Z` when held.
- The page prop should fit inside a roughly 0.6m x 0.9m footprint.
