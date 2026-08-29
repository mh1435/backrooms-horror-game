import {
  CanvasTexture,
  LinearMipMapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  TextureLoader,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { modelManifest, textureManifest, type TextureSet } from './assetManifest';
import type { LoadedAssets, LoadedModel } from './types';

const textureLoader = new TextureLoader();
const gltfLoader = new GLTFLoader();

function loadTexture(url: string): Promise<Texture> {
  return new Promise((resolve, reject) => {
    textureLoader.load(url, resolve, undefined, reject);
  });
}

function loadModel(url: string): Promise<LoadedModel> {
  return new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => {
        resolve({
          scene: gltf.scene,
          animations: gltf.animations,
        });
      },
      undefined,
      reject,
    );
  });
}

async function tryLoadTextureSet(name: string, textureSet: TextureSet, warnings: string[]) {
  const color =
    (await tryUrls(textureSet.color, loadTexture)) ?? createProceduralTexture(name);
  color.wrapS = RepeatWrapping;
  color.wrapT = RepeatWrapping;
  color.colorSpace = SRGBColorSpace;
  color.minFilter = LinearMipMapLinearFilter;

  const normal =
    textureSet.normal && (await tryUrls(textureSet.normal, loadTexture));
  const roughness =
    textureSet.roughness && (await tryUrls(textureSet.roughness, loadTexture));

  if (!textureSet.color.length) {
    warnings.push(`No color texture configured for ${name}.`);
  }

  if (normal) {
    normal.wrapS = RepeatWrapping;
    normal.wrapT = RepeatWrapping;
  }

  if (roughness) {
    roughness.wrapS = RepeatWrapping;
    roughness.wrapT = RepeatWrapping;
  }

  return {
    color,
    normal,
    roughness,
  };
}

async function tryUrls<T>(
  urls: string[],
  loader: (url: string) => Promise<T>,
): Promise<T | null> {
  for (const url of urls) {
    try {
      return await loader(url);
    } catch {
      // Try the next candidate URL.
    }
  }

  return null;
}

function createProceduralTexture(name: string): Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    return new CanvasTexture(canvas);
  }

  const palettes: Record<string, [string, string, string]> = {
    wallpaper: ['#8e8144', '#a99d5e', '#6f6537'],
    carpet: ['#8d7e3d', '#7e6d25', '#a59347'],
    ceiling: ['#c4bf9d', '#e1dbc0', '#b4b08d'],
    pageSurface: ['#d8cba9', '#f0e0b7', '#5f4f35'],
  };

  const [base, noise, accent] = palettes[name] ?? ['#888888', '#666666', '#222222'];
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 32000; i += 1) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const size = Math.random() * 4 + 1;
    ctx.fillStyle = i % 3 === 0 ? noise : accent;
    ctx.globalAlpha = Math.random() * 0.14;
    ctx.fillRect(x, y, size, size);
  }

  if (name === 'wallpaper') {
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#372f15';
    for (let y = 0; y < canvas.height; y += 80) {
      ctx.fillRect(0, y, canvas.width, 4);
    }
  }

  if (name === 'pageSurface') {
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#3f2f16';
    ctx.font = '700 48px serif';
    ctx.fillText('DON\'T LOOK', 110, 220);
    ctx.fillText('BEHIND YOU', 150, 360);
    ctx.globalAlpha = 0.12;
    ctx.beginPath();
    ctx.moveTo(140, 520);
    ctx.lineTo(800, 610);
    ctx.lineTo(260, 710);
    ctx.strokeStyle = '#281d0e';
    ctx.lineWidth = 12;
    ctx.stroke();
  }

  ctx.globalAlpha = 1;
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function cloneModel(model: LoadedModel): LoadedModel {
  return {
    scene: model.scene ? clone(model.scene) : null,
    animations: model.animations,
  };
}

export async function loadAssets(): Promise<LoadedAssets> {
  const warnings: string[] = [];

  const [wallpaper, carpet, ceiling, pageSurface] = await Promise.all([
    tryLoadTextureSet('wallpaper', textureManifest.wallpaper, warnings),
    tryLoadTextureSet('carpet', textureManifest.carpet, warnings),
    tryLoadTextureSet('ceiling', textureManifest.ceiling, warnings),
    tryLoadTextureSet('pageSurface', textureManifest.pageSurface, warnings),
  ]);

  const [hunter, flashlight, page] = await Promise.all(
    (Object.keys(modelManifest) as Array<keyof typeof modelManifest>).map(async (key) => {
      const model = await tryUrls(modelManifest[key].urls, loadModel);
      if (!model) {
        warnings.push(
          `Missing ${key} GLTF/GLB model. Add one under /public/assets/models or update src/game/assetManifest.ts.`,
        );
        return { scene: null, animations: [] };
      }

      return model;
    }),
  );

  return {
    textures: {
      wallpaper: wallpaper.color,
      wallpaperNormal: wallpaper.normal ?? createProceduralTexture('wallpaper'),
      wallpaperRoughness: wallpaper.roughness ?? createProceduralTexture('wallpaper'),
      carpet: carpet.color,
      carpetNormal: carpet.normal ?? createProceduralTexture('carpet'),
      carpetRoughness: carpet.roughness ?? createProceduralTexture('carpet'),
      ceiling: ceiling.color,
      ceilingNormal: ceiling.normal ?? createProceduralTexture('ceiling'),
      ceilingRoughness: ceiling.roughness ?? createProceduralTexture('ceiling'),
      pageSurface: pageSurface.color,
    },
    models: {
      hunter,
      flashlight,
      page,
    },
    warnings,
  };
}
