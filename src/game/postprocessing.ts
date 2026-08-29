import { Color, Vector2 } from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import type { WebGLRenderer, Scene, PerspectiveCamera } from 'three';

const VHSShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    resolution: { value: new Vector2(1, 1) },
    grainIntensity: { value: 0.08 },
    scanlineIntensity: { value: 0.075 },
    chromaticAberration: { value: 0.0016 },
    vignetteStrength: { value: 0.62 },
    fisheyeStrength: { value: 0.07 },
    tintColor: { value: new Color(0xfff0c2) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform vec2 resolution;
    uniform float grainIntensity;
    uniform float scanlineIntensity;
    uniform float chromaticAberration;
    uniform float vignetteStrength;
    uniform float fisheyeStrength;
    uniform vec3 tintColor;
    varying vec2 vUv;

    float rand(vec2 co){
      return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
    }

    vec2 barrelDistortion(vec2 uv, float amt) {
      vec2 cc = uv - 0.5;
      float dist = dot(cc, cc);
      return uv + cc * dist * amt;
    }

    void main() {
      vec2 uv = barrelDistortion(vUv, fisheyeStrength);
      vec2 offset = vec2(chromaticAberration, 0.0);

      float jitter = (rand(vec2(time * 35.0, uv.y * 19.0)) - 0.5) * 0.0025;
      uv.x += jitter;

      vec4 cr = texture2D(tDiffuse, uv + offset);
      vec4 cga = texture2D(tDiffuse, uv);
      vec4 cb = texture2D(tDiffuse, uv - offset);
      vec3 color = vec3(cr.r, cga.g, cb.b);

      float scan = sin((uv.y * resolution.y) * 1.4 + time * 6.0) * 0.5 + 0.5;
      color -= scan * scanlineIntensity;

      float grain = (rand(uv * vec2(resolution.x, resolution.y) + time) - 0.5) * grainIntensity;
      color += grain;

      float vig = smoothstep(0.88, 0.22, distance(vUv, vec2(0.5)));
      color *= mix(1.0, vig, vignetteStrength);
      color *= tintColor / vec3(1.0, 1.0, 1.0);

      gl_FragColor = vec4(color, 1.0);
    }
  `,
};

export class PostProcessingStack {
  readonly composer: EffectComposer;
  private readonly vhsPass: ShaderPass;

  constructor(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera) {
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.vhsPass = new ShaderPass(VHSShader);
    this.composer.addPass(this.vhsPass);
  }

  resize(width: number, height: number) {
    this.composer.setSize(width, height);
    this.vhsPass.uniforms.resolution.value.set(width, height);
  }

  render(delta: number, time: number) {
    this.vhsPass.uniforms.time.value = time;
    this.vhsPass.uniforms.grainIntensity.value = 0.07 + Math.sin(time * 0.4) * 0.01;
    this.vhsPass.uniforms.scanlineIntensity.value = 0.07 + Math.cos(time * 0.31) * 0.01;
    this.composer.render(delta);
  }
}
