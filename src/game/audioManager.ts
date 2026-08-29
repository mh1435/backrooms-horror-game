import { MathUtils, Vector3 } from 'three';

export class AudioManager {
  private context: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private hunterDroneGain: GainNode | null = null;

  async resume() {
    if (!this.context) {
      this.context = new AudioContext();
      this.noiseBuffer = this.createNoiseBuffer(this.context);
      this.createBeds();
    }

    if (this.context.state !== 'running') {
      await this.context.resume();
    }
  }

  setChaseLevel(level: number) {
    if (!this.context || !this.hunterDroneGain) {
      return;
    }

    const time = this.context.currentTime;
    this.hunterDroneGain.gain.cancelScheduledValues(time);
    this.hunterDroneGain.gain.linearRampToValueAtTime(0.02 + level * 0.1, time + 0.2);
  }

  playPlayerFootstep(sprinting: boolean) {
    if (!this.context || !this.noiseBuffer) {
      return;
    }

    const time = this.context.currentTime;
    const noiseSource = this.context.createBufferSource();
    noiseSource.buffer = this.noiseBuffer;

    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = sprinting ? 420 : 280;
    filter.Q.value = 1.4;

    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(sprinting ? 0.06 : 0.035, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);

    noiseSource.connect(filter).connect(gain).connect(this.context.destination);
    noiseSource.start(time);
    noiseSource.stop(time + 0.13);
  }

  playHunterFootstep(relativeAngle: number, distance: number) {
    if (!this.context || !this.noiseBuffer) {
      return;
    }

    const time = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noiseBuffer;

    const gain = this.context.createGain();
    const panner = this.context.createStereoPanner();
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    panner.pan.value = MathUtils.clamp(Math.sin(relativeAngle), -0.9, 0.9);

    const attenuation = MathUtils.clamp(1 - distance / 32, 0.02, 1);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.09 * attenuation, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.18);

    source.connect(filter).connect(panner).connect(gain).connect(this.context.destination);
    source.start(time);
    source.stop(time + 0.18);
  }

  playPickupSting() {
    if (!this.context) {
      return;
    }

    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const time = this.context.currentTime;

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, time);
    osc.frequency.exponentialRampToValueAtTime(880, time + 0.18);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.08, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);

    osc.connect(gain).connect(this.context.destination);
    osc.start(time);
    osc.stop(time + 0.25);
  }

  playJumpscare() {
    if (!this.context || !this.noiseBuffer) {
      return;
    }

    const time = this.context.currentTime;
    const noise = this.context.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.context.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1300;
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.32, time + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.55);

    const osc = this.context.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(70, time);
    osc.frequency.exponentialRampToValueAtTime(30, time + 0.5);
    const oscGain = this.context.createGain();
    oscGain.gain.setValueAtTime(0.16, time);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.5);

    noise.connect(filter).connect(gain).connect(this.context.destination);
    osc.connect(oscGain).connect(this.context.destination);
    noise.start(time);
    noise.stop(time + 0.55);
    osc.start(time);
    osc.stop(time + 0.55);
  }

  private createBeds() {
    if (!this.context) {
      return;
    }

    const ambientOsc = this.context.createOscillator();
    ambientOsc.type = 'triangle';
    ambientOsc.frequency.value = 58;
    const ambientLfo = this.context.createOscillator();
    ambientLfo.type = 'sine';
    ambientLfo.frequency.value = 0.11;
    const ambientLfoGain = this.context.createGain();
    ambientLfoGain.gain.value = 12;
    ambientLfo.connect(ambientLfoGain);
    ambientLfoGain.connect(ambientOsc.frequency);

    this.ambientGain = this.context.createGain();
    this.ambientGain.gain.value = 0.018;
    ambientOsc.connect(this.ambientGain).connect(this.context.destination);
    ambientOsc.start();
    ambientLfo.start();

    const hunterDrone = this.context.createOscillator();
    hunterDrone.type = 'sawtooth';
    hunterDrone.frequency.value = 33;
    this.hunterDroneGain = this.context.createGain();
    this.hunterDroneGain.gain.value = 0.02;
    hunterDrone.connect(this.hunterDroneGain).connect(this.context.destination);
    hunterDrone.start();
  }

  private createNoiseBuffer(context: AudioContext) {
    const length = context.sampleRate * 1.2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  getRelativeAngle(listenerPosition: Vector3, forward: Vector3, sourcePosition: Vector3) {
    const toSource = sourcePosition.clone().sub(listenerPosition).normalize();
    const forwardFlat = forward.clone().setY(0).normalize();
    const cross = forwardFlat.x * toSource.z - forwardFlat.z * toSource.x;
    const dot = MathUtils.clamp(forwardFlat.dot(toSource), -1, 1);
    return Math.atan2(cross, dot);
  }
}
