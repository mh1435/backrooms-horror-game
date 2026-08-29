import {
  AmbientLight,
  Clock,
  Color,
  Fog,
  Group,
  HemisphereLight,
  MathUtils,
  PerspectiveCamera,
  SRGBColorSpace,
  Scene,
  SpotLight,
  Vector3,
  WebGLRenderer,
} from 'three';
import { loadAssets, cloneModel } from './assets';
import { AudioManager } from './audioManager';
import {
  EYE_HEIGHT,
  FLASHLIGHT_CONFIG,
  PLAYER_CONFIG,
  TOTAL_PAGES,
  WORLD_CONFIG,
} from './config';
import { HunterAI } from './hunterAI';
import { PlayerController } from './playerController';
import { PostProcessingStack } from './postprocessing';
import type { HudSnapshot, LoadedAssets } from './types';
import { buildWorld, type WorldBundle } from './world';

export class BackroomsGame {
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(72, 1, 0.1, 250);
  private readonly renderer: WebGLRenderer;
  private readonly audio = new AudioManager();
  private readonly player = new PlayerController(this.camera);
  private readonly clock = new Clock();
  private readonly flashlightRig = new Group();
  private readonly flashlightSpot = new SpotLight(0xf7f2d3, 4.8, FLASHLIGHT_CONFIG.distance, FLASHLIGHT_CONFIG.coneAngle, 0.28, 1.4);

  private composer: PostProcessingStack | null = null;
  private assets: LoadedAssets | null = null;
  private world: WorldBundle | null = null;
  private hunter: HunterAI | null = null;
  private animationFrame = 0;
  private ready = false;
  private started = false;
  private pointerLocked = false;
  private flashlightOn = true;
  private flashlightBattery = FLASHLIGHT_CONFIG.maxBattery;
  private gameOver = false;
  private victory = false;
  private pagesCollected = 0;
  private chaseLevel = 0;
  private jumpScareTimer = 0;
  private hint = 'Click Begin Descent to enter the level.';
  private warnings: string[] = [];

  constructor(
    private readonly mount: HTMLElement,
    private readonly onHudChange: (snapshot: HudSnapshot) => void,
  ) {
    this.renderer = new WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = true;
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.domElement.className = 'game-canvas';
    this.mount.appendChild(this.renderer.domElement);

    this.scene.background = new Color(0x0d0b06);
    this.scene.fog = new Fog(0x322a14, WORLD_CONFIG.fogNear, WORLD_CONFIG.fogFar);
    this.scene.add(this.camera);
    this.camera.position.set(0, EYE_HEIGHT, 0);

    this.flashlightRig.position.set(0.35, -0.34, -0.68);
    this.flashlightSpot.position.set(0, 0, 0);
    this.flashlightSpot.target.position.set(0, 0, -10);
    this.flashlightSpot.castShadow = true;
    this.flashlightSpot.shadow.bias = -0.0004;
    this.flashlightSpot.shadow.mapSize.set(1024, 1024);
    this.flashlightRig.add(this.flashlightSpot);
    this.flashlightRig.add(this.flashlightSpot.target);
    this.camera.add(this.flashlightRig);

    const hemi = new HemisphereLight(0x5f613d, 0x0a0904, 0.18);
    const ambient = new AmbientLight(0x30240f, 0.22);
    this.scene.add(hemi, ambient);

    this.bindEvents();
    this.resize();
    this.bootstrap();
    this.animate();
  }

  async bootstrap() {
    this.assets = await loadAssets();
    this.warnings = [...this.assets.warnings];
    this.rebuildRun();

    if (this.assets.models.flashlight.scene) {
      const flashlightModel = cloneModel(this.assets.models.flashlight);
      flashlightModel.scene!.scale.setScalar(0.7);
      flashlightModel.scene!.rotation.set(0, Math.PI, 0.3);
      flashlightModel.scene!.position.set(0.12, -0.14, -0.35);
      this.flashlightRig.add(flashlightModel.scene!);
    }

    this.ready = true;
    this.hint = 'Pointer-lock the camera, gather all 8 pages, and do not let it get close.';
    this.emitHud();
  }

  start() {
    if (!this.ready) {
      return;
    }

    this.started = true;
    void this.audio.resume();
    void this.renderer.domElement.requestPointerLock();
    this.hint = 'Stay in the light. Sprint only when you have to.';
    this.emitHud();
  }

  restart() {
    this.started = false;
    this.pointerLocked = false;
    document.exitPointerLock?.();
    this.flashlightBattery = FLASHLIGHT_CONFIG.maxBattery;
    this.flashlightOn = true;
    this.gameOver = false;
    this.victory = false;
    this.pagesCollected = 0;
    this.chaseLevel = 0;
    this.jumpScareTimer = 0;
    this.hint = 'The maze has shifted. Find the pages again.';
    this.rebuildRun();
    this.emitHud();
  }

  destroy() {
    cancelAnimationFrame(this.animationFrame);
    this.renderer.dispose();
    this.unbindEvents();
    this.mount.removeChild(this.renderer.domElement);
  }

  private rebuildRun() {
    if (!this.assets) {
      return;
    }

    if (this.world) {
      this.scene.remove(this.world.root);
    }
    if (this.hunter) {
      this.scene.remove(this.hunter.root);
    }

    this.world = buildWorld(this.assets);
    this.scene.add(this.world.root);

    this.player.setSpawn(this.world.playerSpawn.clone());

    this.hunter = new HunterAI(this.world.maze, this.world.colliders, this.assets.models.hunter);
    this.hunter.setSpawn(this.world.hunterSpawn.clone());
    this.scene.add(this.hunter.root);

    if (!this.composer) {
      this.composer = new PostProcessingStack(this.renderer, this.scene, this.camera);
      this.resize();
    }
  }

  private animate = () => {
    this.animationFrame = requestAnimationFrame(this.animate);
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.world && this.hunter && this.started && !this.victory) {
      if (!this.gameOver && this.pointerLocked) {
        const playerState = this.player.update(dt, this.world.colliders);
        if (playerState.stepped) {
          this.audio.playPlayerFootstep(playerState.sprinting);
        }

        if (this.player.consumeFlashlightToggle()) {
          this.flashlightOn = !this.flashlightOn;
        }

        this.updateFlashlight(dt, elapsed);
        this.updatePages(dt, elapsed);
        this.updateLights(elapsed);

        const hunterResult = this.hunter.update(dt, {
          playerPosition: this.camera.position,
          playerForward: playerState.forward,
          playerSprinting: playerState.sprinting,
          flashlightOn: this.flashlightOn,
          flashlightBattery: this.flashlightBattery,
          onStep: (position, distance) => {
            const relativeAngle = this.audio.getRelativeAngle(
              this.camera.position,
              playerState.forward,
              position,
            );
            this.audio.playHunterFootstep(relativeAngle, distance);
          },
        });

        this.chaseLevel = MathUtils.damp(this.chaseLevel, hunterResult.chaseLevel, 3.2, dt);
        this.audio.setChaseLevel(this.chaseLevel);

        if (hunterResult.caught) {
          this.triggerGameOver();
        }
      } else if (this.gameOver) {
        this.jumpScareTimer = Math.max(0, this.jumpScareTimer - dt);
        this.camera.rotation.z = Math.sin(elapsed * 18) * this.jumpScareTimer * 0.3;
      }
    }

    this.composer?.render(dt, elapsed);
    this.emitHud();
  };

  private updatePages(dt: number, elapsed: number) {
    if (!this.world) {
      return;
    }

    for (const page of this.world.pages) {
      if (page.collected) {
        continue;
      }

      page.root.position.y = page.position.y + Math.sin(elapsed * 2.2 + page.id) * 0.06;
      page.root.rotation.y += dt * 0.3;

      const distance = page.root.position.distanceTo(this.camera.position);
      if (distance <= 1.55) {
        page.collected = true;
        page.root.visible = false;
        this.pagesCollected += 1;
        this.audio.playPickupSting();
        this.hint =
          this.pagesCollected === TOTAL_PAGES
            ? 'You have every page. Keep breathing. The maze knows.'
            : `${TOTAL_PAGES - this.pagesCollected} pages remain.`;
      }
    }

    if (this.pagesCollected >= TOTAL_PAGES && !this.victory) {
      this.victory = true;
      this.pointerLocked = false;
      document.exitPointerLock?.();
      this.hint = 'Collection complete. You made it out with the evidence.';
    }
  }

  private updateLights(elapsed: number) {
    if (!this.world) {
      return;
    }

    for (const rig of this.world.lights) {
      const glitch = Math.sin(elapsed * rig.flickerRate + rig.phase);
      const stutter = Math.sin(elapsed * rig.flickerRate * 0.27 + rig.phase * 1.9);
      const failure = rig.broken ? 0.24 + Math.max(0, glitch) * 0.15 : 0.85 + glitch * 0.2 + stutter * 0.08;
      rig.light.intensity = rig.baseIntensity * Math.max(0.08, failure);
      ((rig.mesh.material as { emissiveIntensity?: number }).emissiveIntensity ??= 0);
      if ('emissiveIntensity' in rig.mesh.material) {
        rig.mesh.material.emissiveIntensity = 0.2 + rig.light.intensity * 0.18;
      }
    }
  }

  private updateFlashlight(dt: number, elapsed: number) {
    if (this.flashlightOn && this.flashlightBattery > 0) {
      this.flashlightBattery = Math.max(
        0,
        this.flashlightBattery - FLASHLIGHT_CONFIG.drainPerSecond * dt,
      );
    } else {
      this.flashlightBattery = Math.min(
        FLASHLIGHT_CONFIG.maxBattery,
        this.flashlightBattery + FLASHLIGHT_CONFIG.rechargePerSecond * dt,
      );
    }

    if (this.flashlightBattery <= 0.01) {
      this.flashlightOn = false;
    }

    const lowBattery = this.flashlightBattery < FLASHLIGHT_CONFIG.lowBatteryThreshold;
    const flickerChance = lowBattery ? 0.18 : 0.04;
    const flicker = Math.random() < flickerChance * dt * 10;
    const pulse = 0.85 + Math.sin(elapsed * 34) * 0.08;
    const intensity = this.flashlightOn && !flicker ? 4.6 * pulse * this.flashlightBattery + 0.4 : 0;
    this.flashlightSpot.intensity = intensity;
    this.flashlightSpot.distance = FLASHLIGHT_CONFIG.distance * (0.5 + this.flashlightBattery * 0.5);
  }

  private triggerGameOver() {
    this.gameOver = true;
    this.pointerLocked = false;
    this.jumpScareTimer = 1;
    this.audio.playJumpscare();
    document.exitPointerLock?.();
    this.hint = 'The Hunter reached you.';
  }

  private resize = () => {
    const width = this.mount.clientWidth || window.innerWidth;
    const height = this.mount.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer?.resize(width, height);
  };

  private bindEvents() {
    window.addEventListener('resize', this.resize);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('keydown', this.handleKeyDown);
    document.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  private unbindEvents() {
    window.removeEventListener('resize', this.resize);
    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('keydown', this.handleKeyDown);
    document.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
  }

  private handleMouseMove = (event: MouseEvent) => {
    this.player.handleMouseMove(event);
  };

  private handleKeyDown = (event: KeyboardEvent) => {
    this.player.handleKeyChange(event.code, true);
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    this.player.handleKeyChange(event.code, false);
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.player.setPointerLocked(this.pointerLocked);

    if (this.started && !this.pointerLocked && !this.gameOver && !this.victory) {
      this.hint = 'Pointer lock released. Click Resume Dive to continue.';
    }
  };

  private emitHud() {
    this.onHudChange({
      ready: this.ready,
      started: this.started,
      pointerLocked: this.pointerLocked,
      stamina: this.player.getStamina() * 100,
      battery: this.flashlightBattery * 100,
      pagesCollected: this.pagesCollected,
      totalPages: TOTAL_PAGES,
      hunterState: this.hunter?.getState() ?? 'roam',
      chaseLevel: this.chaseLevel,
      objective:
        this.pagesCollected >= TOTAL_PAGES
          ? 'Escape the memory of this place.'
          : 'Collect every page without being caught.',
      hint: this.hint,
      gameOver: this.gameOver,
      victory: this.victory,
      warnings: this.warnings,
    });
  }
}
