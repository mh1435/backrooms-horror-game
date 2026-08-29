export interface AssetSource {
  urls: string[];
}

export interface TextureSet {
  color: string[];
  normal?: string[];
  roughness?: string[];
}

export const modelManifest: Record<'hunter' | 'flashlight' | 'page', AssetSource> = {
  hunter: {
    urls: [
      '/assets/models/hunter.glb',
      'https://threejs.org/examples/models/gltf/RobotExpressive/RobotExpressive.glb',
    ],
  },
  flashlight: {
    urls: [
      '/assets/models/flashlight.glb',
      'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Lantern/glTF-Binary/Lantern.glb',
    ],
  },
  page: {
    urls: ['/assets/models/page.glb'],
  },
};

export const textureManifest: Record<
  'wallpaper' | 'carpet' | 'ceiling' | 'pageSurface',
  TextureSet
> = {
  wallpaper: {
    color: ['/assets/textures/wallpaper_color.jpg'],
    normal: ['/assets/textures/wallpaper_normal.jpg'],
    roughness: ['/assets/textures/wallpaper_roughness.jpg'],
  },
  carpet: {
    color: ['/assets/textures/carpet_color.jpg'],
    normal: ['/assets/textures/carpet_normal.jpg'],
    roughness: ['/assets/textures/carpet_roughness.jpg'],
  },
  ceiling: {
    color: ['/assets/textures/ceiling_color.jpg'],
    normal: ['/assets/textures/ceiling_normal.jpg'],
    roughness: ['/assets/textures/ceiling_roughness.jpg'],
  },
  pageSurface: {
    color: ['/assets/textures/page_color.jpg'],
  },
};
