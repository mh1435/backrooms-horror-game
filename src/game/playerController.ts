import { Box3, Euler, MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { EYE_HEIGHT, PLAYER_CONFIG, PLAYER_RADIUS } from './config';

const lookEuler = new Euler(0, 0, 0, 'YXZ');

export class PlayerController {
  readonly position = new Vector3();
  readonly velocity = new Vector3();

  private readonly keys = new Set<string>();
  private pointerLocked = false;
  private yaw = 0;
  private pitch = 0;
  private bobTime = 0;
  private bobOffset = 0;
  private stamina = PLAYER_CONFIG.maxStamina;
  private lastStepTime = 0;
  private flashlightToggleQueued = false;

  constructor(private readonly camera: PerspectiveCamera) {
    this.position.set(0, EYE_HEIGHT, 0);
  }

  setSpawn(position: Vector3) {
    this.position.copy(position);
    this.velocity.set(0, 0, 0);
    this.stamina = PLAYER_CONFIG.maxStamina;
  }

  setPointerLocked(locked: boolean) {
    this.pointerLocked = locked;
  }

  getStamina() {
    return this.stamina;
  }

  handleMouseMove(event: MouseEvent) {
    if (!this.pointerLocked) {
      return;
    }

    const sensitivity = 0.0018;
    this.yaw -= event.movementX * sensitivity;
    this.pitch -= event.movementY * sensitivity;
    this.pitch = MathUtils.clamp(this.pitch, -1.3, 1.3);
  }

  handleKeyChange(code: string, pressed: boolean) {
    if (pressed) {
      this.keys.add(code);
      if (code === 'KeyF') {
        this.flashlightToggleQueued = true;
      }
      return;
    }

    this.keys.delete(code);
  }

  consumeFlashlightToggle() {
    const queued = this.flashlightToggleQueued;
    this.flashlightToggleQueued = false;
    return queued;
  }

  update(dt: number, colliders: Box3[]) {
    const input = new Vector3(
      Number(this.keys.has('KeyD')) - Number(this.keys.has('KeyA')),
      0,
      Number(this.keys.has('KeyS')) - Number(this.keys.has('KeyW')),
    );

    const isMoving = input.lengthSq() > 0;
    if (isMoving) {
      input.normalize();
    }

    const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const sprinting = wantsSprint && this.stamina > 0.08 && isMoving;
    const targetSpeed = sprinting ? PLAYER_CONFIG.sprintSpeed : PLAYER_CONFIG.walkSpeed;

    if (sprinting) {
      this.stamina = Math.max(0, this.stamina - PLAYER_CONFIG.staminaDrain * dt);
    } else {
      this.stamina = Math.min(
        PLAYER_CONFIG.maxStamina,
        this.stamina + PLAYER_CONFIG.staminaRegen * dt,
      );
    }

    const direction = new Vector3();
    const forward = new Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new Vector3(forward.z, 0, -forward.x);
    direction.addScaledVector(right, input.x);
    direction.addScaledVector(forward, input.z);
    if (direction.lengthSq() > 0) {
      direction.normalize();
    }

    const desiredVelocity = direction.multiplyScalar(targetSpeed);
    this.velocity.x = MathUtils.damp(
      this.velocity.x,
      desiredVelocity.x,
      PLAYER_CONFIG.acceleration,
      dt,
    );
    this.velocity.z = MathUtils.damp(
      this.velocity.z,
      desiredVelocity.z,
      PLAYER_CONFIG.acceleration,
      dt,
    );

    if (!isMoving) {
      this.velocity.x = MathUtils.damp(this.velocity.x, 0, PLAYER_CONFIG.damping, dt);
      this.velocity.z = MathUtils.damp(this.velocity.z, 0, PLAYER_CONFIG.damping, dt);
    }

    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    resolveCollisions(this.position, PLAYER_RADIUS, colliders);

    const speed = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z);
    if (speed > 0.4) {
      this.bobTime += dt * (sprinting ? 11 : 7.5);
      this.bobOffset =
        Math.sin(this.bobTime) *
        (sprinting ? PLAYER_CONFIG.headBobSprintAmount : PLAYER_CONFIG.headBobAmount);
    } else {
      this.bobOffset = MathUtils.damp(this.bobOffset, 0, 8, dt);
    }

    this.position.y = EYE_HEIGHT + this.bobOffset;
    lookEuler.set(this.pitch, this.yaw, 0);
    this.camera.quaternion.setFromEuler(lookEuler);
    this.camera.position.copy(this.position);

    const stepInterval = sprinting ? 0.37 : 0.52;
    const stepped = speed > 0.45 && this.lastStepTime >= stepInterval;
    this.lastStepTime = stepped ? 0 : this.lastStepTime + dt;

    return {
      sprinting,
      moving: speed > 0.2,
      speed,
      stepped,
      forward,
    };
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
