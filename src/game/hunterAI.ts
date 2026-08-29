import {
  AnimationMixer,
  Box3,
  Group,
  MathUtils,
  Mesh,
  Object3D,
  Vector3,
} from 'three';
import { cloneModel } from './assets';
import { HUNTER_CONFIG } from './config';
import { Maze } from './maze';
import type { HunterState, LoadedModel } from './types';

export interface HunterUpdateContext {
  playerPosition: Vector3;
  playerForward: Vector3;
  playerSprinting: boolean;
  flashlightOn: boolean;
  flashlightBattery: number;
  onStep: (position: Vector3, distance: number) => void;
}

export class HunterAI {
  readonly root = new Group();
  readonly position = new Vector3();
  private readonly velocity = new Vector3();
  private state: HunterState = 'roam';
  private path: Vector3[] = [];
  private repathTimer = 0;
  private searchTimer = HUNTER_CONFIG.searchDuration;
  private targetCell = { x: 0, y: 0 };
  private suspicion = new Vector3();
  private mixer: AnimationMixer | null = null;
  private stepTimer = 0;

  constructor(
    private readonly maze: Maze,
    private readonly colliders: Box3[],
    model: LoadedModel,
  ) {
    this.root.position.y = 0;

    const visual = this.createVisual(model);
    this.root.add(visual);
  }

  setSpawn(position: Vector3) {
    this.position.copy(position);
    this.root.position.copy(position);
    this.path = [];
    this.velocity.set(0, 0, 0);
    this.state = 'roam';
    this.searchTimer = HUNTER_CONFIG.searchDuration;
  }

  getState() {
    return this.state;
  }

  update(dt: number, context: HunterUpdateContext) {
    this.mixer?.update(dt);

    const distanceToPlayer = this.position.distanceTo(context.playerPosition);
    const hasLineOfSight =
      distanceToPlayer <= HUNTER_CONFIG.visionRange &&
      this.maze.hasLineOfSight(this.position, context.playerPosition);
    const flashlightExposure =
      context.flashlightOn &&
      context.flashlightBattery > 0.05 &&
      distanceToPlayer <= HUNTER_CONFIG.flashlightAggroRange &&
      hasLineOfSight;
    const heardSprint =
      context.playerSprinting && distanceToPlayer <= HUNTER_CONFIG.hearingRange;

    if (hasLineOfSight || flashlightExposure) {
      this.state = 'hunt';
      this.suspicion.copy(context.playerPosition);
      this.searchTimer = HUNTER_CONFIG.searchDuration;
    } else if (heardSprint && this.state !== 'hunt') {
      this.state = 'investigate';
      this.suspicion.copy(context.playerPosition);
    }

    switch (this.state) {
      case 'roam':
        this.updateRoam(dt);
        break;
      case 'investigate':
        this.updateInvestigate(dt);
        break;
      case 'hunt':
        this.updateHunt(dt, context.playerPosition);
        break;
      case 'search':
        this.updateSearch(dt);
        break;
      default:
        break;
    }

    const currentSpeed = this.velocity.length();
    if (currentSpeed > 0.05) {
      this.stepTimer += dt;
      const stepInterval = this.state === 'hunt' ? 0.34 : 0.46;
      if (this.stepTimer >= stepInterval) {
        this.stepTimer = 0;
        context.onStep(this.position, distanceToPlayer);
      }
    }

    if (distanceToPlayer <= HUNTER_CONFIG.catchDistance) {
      return { caught: true, chaseLevel: 1 };
    }

    const chaseLevel = MathUtils.clamp(
      1 - distanceToPlayer / (HUNTER_CONFIG.visionRange + 6),
      0,
      this.state === 'hunt' ? 1 : 0.85,
    );

    return {
      caught: false,
      chaseLevel,
    };
  }

  private updateRoam(dt: number) {
    if (!this.path.length) {
      const cell = this.maze.getRandomCell(this.position);
      this.setPathToCell(cell.x, cell.y);
    }
    this.followPath(dt, HUNTER_CONFIG.roamSpeed);
  }

  private updateInvestigate(dt: number) {
    const cell = this.maze.worldToCell(this.suspicion);
    if (
      cell.x !== this.targetCell.x ||
      cell.y !== this.targetCell.y ||
      this.repathTimer <= 0 ||
      !this.path.length
    ) {
      this.setPathToCell(cell.x, cell.y);
    }

    this.followPath(dt, HUNTER_CONFIG.investigateSpeed);

    if (this.position.distanceTo(this.suspicion) < 1.8) {
      this.state = 'search';
      this.searchTimer = HUNTER_CONFIG.searchDuration;
    }
  }

  private updateHunt(dt: number, playerPosition: Vector3) {
    this.suspicion.copy(playerPosition);
    const cell = this.maze.worldToCell(playerPosition);
    if (
      cell.x !== this.targetCell.x ||
      cell.y !== this.targetCell.y ||
      this.repathTimer <= 0 ||
      !this.path.length
    ) {
      this.setPathToCell(cell.x, cell.y);
    }

    this.followPath(dt, HUNTER_CONFIG.huntSpeed);

    if (this.position.distanceTo(playerPosition) > HUNTER_CONFIG.visionRange * 1.3) {
      this.state = 'search';
      this.searchTimer = HUNTER_CONFIG.searchDuration;
    }
  }

  private updateSearch(dt: number) {
    this.searchTimer -= dt;
    if (this.searchTimer <= 0) {
      this.state = 'roam';
      this.path = [];
      return;
    }

    if (!this.path.length) {
      const center = this.maze.worldToCell(this.suspicion);
      const neighbor = this.maze.getAccessibleNeighbors(center.x, center.y);
      const pick = neighbor[Math.floor(Math.random() * neighbor.length)] ?? center;
      this.setPathToCell(pick.x, pick.y);
    }

    this.followPath(dt, HUNTER_CONFIG.investigateSpeed);
  }

  private followPath(dt: number, speed: number) {
    this.repathTimer = Math.max(0, this.repathTimer - dt);

    const waypoint = this.path[0];
    if (!waypoint) {
      this.velocity.set(0, 0, 0);
      return;
    }

    const toWaypoint = waypoint.clone().sub(this.position);
    toWaypoint.y = 0;
    if (toWaypoint.length() < 0.35) {
      this.path.shift();
      return;
    }

    toWaypoint.normalize();
    this.velocity.lerp(toWaypoint.multiplyScalar(speed), 1 - Math.exp(-dt * 5));
    this.position.addScaledVector(this.velocity, dt);
    resolveCollisions(this.position, 0.5, this.colliders);
    this.root.position.copy(this.position);
    this.root.lookAt(this.position.x + this.velocity.x, 1.35, this.position.z + this.velocity.z);
  }

  private setPathToCell(x: number, y: number) {
    this.targetCell = { x, y };
    const from = this.maze.worldToCell(this.position);
    const path = this.maze.findPath(from, this.targetCell);
    this.path = path.slice(1).map((node) => this.maze.toWorld(node.x, node.y, 0));
    this.repathTimer = HUNTER_CONFIG.repathInterval;
  }

  private createVisual(model: LoadedModel) {
    if (model.scene) {
      const cloned = cloneModel(model);
      const root = cloned.scene!;
      root.traverse((child) => {
        const mesh = child as Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
      });
      root.scale.setScalar(1.2);
      this.mixer = cloned.animations.length ? new AnimationMixer(root) : null;
      if (this.mixer && cloned.animations[0]) {
        this.mixer.clipAction(cloned.animations[0]).play();
      }
      return root;
    }

    const fallback = new Group();
    const slab = new Object3D();
    slab.position.y = 1.4;
    fallback.add(slab);
    return fallback;
  }
}

function resolveCollisions(position: Vector3, radius: number, colliders: Box3[]) {
  for (const box of colliders) {
    const closestX = Math.max(box.min.x, Math.min(position.x, box.max.x));
    const closestZ = Math.max(box.min.z, Math.min(position.z, box.max.z));
    const dx = position.x - closestX;
    const dz = position.z - closestZ;
    const distanceSq = dx * dx + dz * dz;

    if (distanceSq >= radius * radius) {
      continue;
    }

    const distance = Math.sqrt(distanceSq) || 0.0001;
    const overlap = radius - distance;
    position.x += (dx / distance) * overlap;
    position.z += (dz / distance) * overlap;
  }
}
