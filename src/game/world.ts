import {
  Box3,
  BoxGeometry,
  Group,
  MathUtils,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Vector3,
} from 'three';
import { cloneModel } from './assets';
import { CELL_SIZE, EYE_HEIGHT, MAZE_COLS, MAZE_ROWS, TOTAL_PAGES, WORLD_CONFIG } from './config';
import { Maze } from './maze';
import type { LoadedAssets } from './types';

export interface WorldPage {
  id: number;
  root: Object3D;
  collected: boolean;
  position: Vector3;
}

export interface LightRig {
  mesh: Mesh;
  light: PointLight;
  baseIntensity: number;
  flickerRate: number;
  phase: number;
  broken: boolean;
}

export interface WorldBundle {
  root: Group;
  maze: Maze;
  colliders: Box3[];
  pages: WorldPage[];
  lights: LightRig[];
  playerSpawn: Vector3;
  hunterSpawn: Vector3;
}

export function buildWorld(assets: LoadedAssets) {
  const root = new Group();
  const maze = new Maze(MAZE_COLS, MAZE_ROWS, CELL_SIZE);
  const colliders: Box3[] = [];
  const pages: WorldPage[] = [];
  const lights: LightRig[] = [];

  const wallMaterial = new MeshStandardMaterial({
    map: assets.textures.wallpaper,
    normalMap: assets.textures.wallpaperNormal,
    roughnessMap: assets.textures.wallpaperRoughness,
    roughness: 0.96,
    metalness: 0.02,
  });
  wallMaterial.map?.repeat.set(2.8, 1.2);
  wallMaterial.normalMap?.repeat.set(2.8, 1.2);
  wallMaterial.roughnessMap?.repeat.set(2.8, 1.2);

  const floorMaterial = new MeshPhysicalMaterial({
    map: assets.textures.carpet,
    normalMap: assets.textures.carpetNormal,
    roughnessMap: assets.textures.carpetRoughness,
    roughness: 1,
    clearcoat: 0.02,
    sheen: 0.2,
    sheenColor: 0x9e8d42,
  });
  floorMaterial.map?.repeat.set(3, 3);
  floorMaterial.normalMap?.repeat.set(3, 3);
  floorMaterial.roughnessMap?.repeat.set(3, 3);

  const ceilingMaterial = new MeshStandardMaterial({
    map: assets.textures.ceiling,
    normalMap: assets.textures.ceilingNormal,
    roughnessMap: assets.textures.ceilingRoughness,
    roughness: 0.9,
    metalness: 0,
  });
  ceilingMaterial.map?.repeat.set(2.2, 2.2);

  const pageMaterial = new MeshStandardMaterial({
    map: assets.textures.pageSurface,
    roughness: 0.82,
    metalness: 0,
  });

  const floorGeometry = new PlaneGeometry(CELL_SIZE, CELL_SIZE, 1, 1);
  const wallEWGeometry = new BoxGeometry(
    WORLD_CONFIG.wallThickness,
    WORLD_CONFIG.wallHeight,
    CELL_SIZE + WORLD_CONFIG.wallThickness,
  );
  const wallNSGeometry = new BoxGeometry(
    CELL_SIZE + WORLD_CONFIG.wallThickness,
    WORLD_CONFIG.wallHeight,
    WORLD_CONFIG.wallThickness,
  );
  const ceilingGeometry = floorGeometry.clone();
  const fluorescentGeometry = new BoxGeometry(2.6, 0.12, 0.34);

  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const center = maze.toWorld(x, y);
      const cell = maze.getCell(x, y);
      if (!cell) {
        continue;
      }

      const floor = new Mesh(floorGeometry, floorMaterial);
      floor.rotation.x = -Math.PI / 2;
      floor.position.copy(center);
      floor.receiveShadow = true;
      root.add(floor);

      const ceiling = new Mesh(ceilingGeometry, ceilingMaterial);
      ceiling.rotation.x = Math.PI / 2;
      ceiling.position.set(center.x, WORLD_CONFIG.ceilingHeight, center.z);
      ceiling.receiveShadow = true;
      root.add(ceiling);

      if (x % WORLD_CONFIG.fluorescentSpacing === 0 && y % WORLD_CONFIG.fluorescentSpacing === 0) {
        const broken = Math.random() > 0.77;
        const fluorescent = new Mesh(
          fluorescentGeometry,
          new MeshStandardMaterial({
            color: broken ? 0x595441 : 0xf5f0c8,
            emissive: broken ? 0x3c361e : 0xffffcc,
            emissiveIntensity: broken ? 0.08 : 0.55,
            roughness: 0.45,
            metalness: 0.08,
          }),
        );
        fluorescent.position.set(center.x, WORLD_CONFIG.ceilingHeight - 0.16, center.z);
        root.add(fluorescent);

        const light = new PointLight(broken ? 0x665c22 : 0xfff0b2, broken ? 0.3 : 2.2, 17, 2);
        light.position.set(center.x, WORLD_CONFIG.ceilingHeight - 0.22, center.z);
        light.castShadow = !broken;
        light.shadow.bias = -0.0008;
        light.shadow.mapSize.set(1024, 1024);
        root.add(light);

        lights.push({
          mesh: fluorescent,
          light,
          baseIntensity: light.intensity,
          flickerRate: MathUtils.randFloat(8, 17),
          phase: Math.random() * Math.PI * 2,
          broken,
        });
      }

      if (cell.walls.n) {
        root.add(createWall(center.x, center.z - CELL_SIZE / 2, wallNSGeometry, wallMaterial, colliders));
      }
      if (cell.walls.w) {
        root.add(createWall(center.x - CELL_SIZE / 2, center.z, wallEWGeometry, wallMaterial, colliders));
      }
      if (x === maze.cols - 1 && cell.walls.e) {
        root.add(createWall(center.x + CELL_SIZE / 2, center.z, wallEWGeometry, wallMaterial, colliders));
      }
      if (y === maze.rows - 1 && cell.walls.s) {
        root.add(createWall(center.x, center.z + CELL_SIZE / 2, wallNSGeometry, wallMaterial, colliders));
      }
    }
  }

  const playerSpawn = maze.toWorld(0, 0, EYE_HEIGHT);
  const hunterSpawnCell = maze.getRandomCell(playerSpawn);
  const hunterSpawn = maze.toWorld(hunterSpawnCell.x, hunterSpawnCell.y, 0);

  for (let i = 0; i < TOTAL_PAGES; i += 1) {
    const cell = maze.getRandomCell(playerSpawn);
    const anchor = new Group();
    const position = maze.toWorld(cell.x, cell.y, 1.15);
    anchor.position.copy(position);

    if (assets.models.page.scene) {
      const pageModel = cloneModel(assets.models.page);
      pageModel.scene!.traverse((child) => {
        const mesh = child as Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });
      pageModel.scene!.scale.setScalar(1.1);
      pageModel.scene!.rotation.y = Math.random() * Math.PI * 2;
      anchor.add(pageModel.scene!);
    } else {
      const fallbackPage = new Mesh(new PlaneGeometry(0.6, 0.9), pageMaterial);
      fallbackPage.rotation.y = Math.random() * Math.PI * 2;
      fallbackPage.castShadow = true;
      fallbackPage.position.y = 0.2;
      anchor.add(fallbackPage);
    }

    const wallLean = Math.random() > 0.5 ? 1 : -1;
    anchor.position.x += wallLean * MathUtils.randFloat(1.5, 2.4);
    anchor.position.z += MathUtils.randFloat(-1.3, 1.3);
    anchor.rotation.y = MathUtils.randFloat(-0.22, 0.22);
    root.add(anchor);

    pages.push({
      id: i,
      root: anchor,
      collected: false,
      position: anchor.position.clone(),
    });
  }

  root.position.y = 0;

  return {
    root,
    maze,
    colliders,
    pages,
    lights,
    playerSpawn,
    hunterSpawn,
  } satisfies WorldBundle;
}

function createWall(
  x: number,
  z: number,
  geometry: BoxGeometry,
  material: MeshStandardMaterial,
  colliders: Box3[],
) {
  const wall = new Mesh(geometry, material);
  wall.position.set(x, WORLD_CONFIG.wallHeight / 2, z);
  wall.castShadow = true;
  wall.receiveShadow = true;
  const collider = new Box3().setFromCenterAndSize(
    wall.position.clone(),
    geometry.parameters.depth
      ? new Vector3(geometry.parameters.width, geometry.parameters.height, geometry.parameters.depth)
      : new Vector3(CELL_SIZE, WORLD_CONFIG.wallHeight, WORLD_CONFIG.wallThickness),
  );
  colliders.push(collider);
  return wall;
}
