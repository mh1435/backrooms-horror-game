export type HunterState = 'roam' | 'investigate' | 'hunt' | 'search';

export interface HudSnapshot {
  ready: boolean;
  started: boolean;
  pointerLocked: boolean;
  stamina: number;
  battery: number;
  pagesCollected: number;
  totalPages: number;
  hunterState: HunterState;
  chaseLevel: number;
  objective: string;
  hint: string;
  gameOver: boolean;
  victory: boolean;
  warnings: string[];
}

export interface PageInstance {
  id: number;
  collected: boolean;
  position: { x: number; y: number; z: number };
}

export interface AssetWarning {
  key: string;
  message: string;
}

export interface LoadedModel {
  scene: import('three').Object3D | null;
  animations: import('three').AnimationClip[];
}

export interface LoadedAssets {
  textures: Record<string, import('three').Texture>;
  models: {
    hunter: LoadedModel;
    flashlight: LoadedModel;
    page: LoadedModel;
  };
  warnings: string[];
}
