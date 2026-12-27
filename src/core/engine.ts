import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/examples/jsm/loaders/KTX2Loader.js';
import { setTextureMaxAnisotropy } from './textures';
import { QualityPreset, SeasonId } from './types';

export interface SeasonConfig {
  id: SeasonId;
  label: string;
  bnLabel: string;
  skyTop: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rain: number; // 0..1
  wetness: number; // 0..1
  waterTint: number;
  foliageTint: number;
}

export const SEASON_CONFIGS: Record<SeasonId, SeasonConfig> = {
  summer: {
    id: 'summer',
    label: 'Summer',
    bnLabel: 'গ্রীষ্ম',
    skyTop: 0x2c6eb5,
    skyHorizon: 0xcbe4f5,
    fogColor: 0xc8dfef,
    fogDensity: 0.0024,
    sunColor: 0xfff0cc,
    sunIntensity: 2.8,
    hemiSky: 0x99ccff,
    hemiGround: 0x6b5c42,
    hemiIntensity: 0.95,
    rain: 0,
    wetness: 0,
    waterTint: 0x22687a,
    foliageTint: 0x3b7a2c,
  },
  rainy: {
    id: 'rainy',
    label: 'Monsoon',
    bnLabel: 'বর্ষা',
    skyTop: 0x3a4959,
    skyHorizon: 0x7d8f9e,
    fogColor: 0x7a8a97,
    fogDensity: 0.0052,
    sunColor: 0xbccad6,
    sunIntensity: 1.05,
    hemiSky: 0x8094a8,
    hemiGround: 0x384239,
    hemiIntensity: 1.15,
    rain: 1,
    wetness: 1,
    waterTint: 0x2c5660,
    foliageTint: 0x226630,
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn',
    bnLabel: 'শরৎ',
    skyTop: 0x2867b2,
    skyHorizon: 0xdcebf7,
    fogColor: 0xd2e3f0,
    fogDensity: 0.0028,
    sunColor: 0xfff4dd,
    sunIntensity: 2.45,
    hemiSky: 0x9ec8f0,
    hemiGround: 0x6c6148,
    hemiIntensity: 0.95,
    rain: 0,
    wetness: 0.1,
    waterTint: 0x2a6d82,
    foliageTint: 0x458034,
  },
  late_autumn: {
    id: 'late_autumn',
    label: 'Late Autumn',
    bnLabel: 'হেমন্ত',
    skyTop: 0x3e628a,
    skyHorizon: 0xebd0b0,
    fogColor: 0xe3cbb0,
    fogDensity: 0.0038,
    sunColor: 0xffd296,
    sunIntensity: 2.25,
    hemiSky: 0xd1c2b2,
    hemiGround: 0x695439,
    hemiIntensity: 0.85,
    rain: 0,
    wetness: 0.05,
    waterTint: 0x2f6070,
    foliageTint: 0x6c7c2e,
  },
  winter: {
    id: 'winter',
    label: 'Winter',
    bnLabel: 'শীত',
    skyTop: 0x66809c,
    skyHorizon: 0xd9e1e6,
    fogColor: 0xd4dce0,
    fogDensity: 0.0068,
    sunColor: 0xffe8c8,
    sunIntensity: 1.75,
    hemiSky: 0xc2d0dc,
    hemiGround: 0x5c5b50,
    hemiIntensity: 0.9,
    rain: 0,
    wetness: 0.25,
    waterTint: 0x3c6370,
    foliageTint: 0x576b3a,
  },
  spring: {
    id: 'spring',
    label: 'Spring',
    bnLabel: 'বসন্ত',
    skyTop: 0x2c78bd,
    skyHorizon: 0xdcebf2,
    fogColor: 0xd4e6ee,
    fogDensity: 0.0025,
    sunColor: 0xfff0d1,
    sunIntensity: 2.6,
    hemiSky: 0xaad4f5,
    hemiGround: 0x5c6e44,
    hemiIntensity: 1.0,
    rain: 0,
    wetness: 0.05,
    waterTint: 0x1e7588,
    foliageTint: 0x43912f,
  },
};

export function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class StudioEngine {
  readonly container: HTMLElement;
  readonly isSoftwareGl: boolean;
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;

  readonly sunLight: THREE.DirectionalLight;
  readonly fillLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly skyDome: THREE.Mesh;
  readonly skyUniforms: {
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uSunColor: { value: THREE.Color };
    uNight: { value: number };
  };

  readonly sunDisc: THREE.Mesh;
  readonly moonDisc: THREE.Mesh;
  readonly rainLines: THREE.LineSegments;
  readonly rainPositions: Float32Array;
  readonly rainSplashMesh: THREE.InstancedMesh;
  readonly maxRainCount = 1600;
  readonly maxSplashCount = 140;

  private gltfLoader: GLTFLoader | null = null;
  private pmremGenerator: THREE.PMREMGenerator;
  private currentSeason: SeasonId = 'summer';
  private sunElevation = 36;
  private sunAzimuth = 42;
  private exposure = 1.08;
  private quality: QualityPreset = 'balanced';
  private activeRainCount = 0;
  private splashData: { x: number; z: number; phase: number; speed: number }[] = [];
  private _dummy = new THREE.Object3D();
  private _vecA = new THREE.Vector3();
  private _topColor = new THREE.Color();
  private _horizonColor = new THREE.Color();
  private _fogColor = new THREE.Color();
  private _sunColor = new THREE.Color();

  private onContextLostCb?: (lost: boolean) => void;
  private resizeHandler: () => void;
  private contextLostHandler: (e: Event) => void;
  private contextRestoredHandler: () => void;

  constructor(container: HTMLElement, onContextLost?: (lost: boolean) => void) {
    this.container = container;
    this.onContextLostCb = onContextLost;
    this.isSoftwareGl = detectSoftwareWebGL();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    setTextureMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc8dfef, 0.0024);

    // Procedural PBR Studio Environment Reflection via RoomEnvironment
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, width / height, 0.5, 900);
    this.camera.position.set(46, 28, 66);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minDistance = 6;
    this.controls.maxDistance = 240;
    this.controls.target.set(0, 3, 2);
    this.controls.update();

    // Warm/Cool 3-Point Outdoor Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x99ccff, 0x6b5c42, 0.95);
    this.hemiLight.position.set(0, 120, 0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 2.8);
    this.sunLight.position.set(80, 90, 60);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 88;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight(0x8bb8e8, 0.55);
    this.fillLight.position.set(-70, 35, -60);
    this.scene.add(this.fillLight);

    // Gradient Sky Dome Shader
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x2c6eb5) },
      uHorizonColor: { value: new THREE.Color(0xcbe4f5) },
      uSunDir: { value: new THREE.Vector3(0.6, 0.55, 0.4).normalize() },
      uSunColor: { value: new THREE.Color(0xfff2cc) },
      uNight: { value: 0 },
    };

    const skyGeo = new THREE.SphereGeometry(520, 32, 20);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uNight;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uTopColor, pow(h, 0.58));
          float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          float halo = pow(sunDot, 16.0) * 0.35 * (1.0 - uNight * 0.8);
          float core = pow(sunDot, 220.0) * 0.9 * (1.0 - uNight * 0.7);
          col += uSunColor * (halo + core);
          // Subtle soft cloud bands
          float cloudBand = smoothstep(0.08, 0.55, vWorldDir.y) * smoothstep(0.95, 0.35, vWorldDir.y);
          float wave = sin(vWorldDir.x * 6.5 + vWorldDir.z * 3.1) * cos(vWorldDir.z * 5.2 - vWorldDir.x * 2.4);
          col = mix(col, mix(uHorizonColor, vec3(1.0), 0.55) * (1.0 - uNight * 0.65), max(wave, 0.0) * 0.12 * cloudBand);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    // Sun & Moon Discs
    this.sunDisc = new THREE.Mesh(
      new THREE.SphereGeometry(9, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false })
    );
    this.scene.add(this.sunDisc);

    this.moonDisc = new THREE.Mesh(
      new THREE.SphereGeometry(6.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xdce8f8, fog: false })
    );
    this.scene.add(this.moonDisc);

    // Rain streak system
    this.rainPositions = new Float32Array(this.maxRainCount * 2 * 3);
    for (let i = 0; i < this.maxRainCount; i++) {
      const rx = (Math.random() - 0.5) * 140;
      const ry = Math.random() * 55;
      const rz = (Math.random() - 0.5) * 140;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx - 0.25;
      this.rainPositions[idx + 4] = ry - 2.4;
      this.rainPositions[idx + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe0f2,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // Ground splash rings during Monsoon rain
    const splashGeo = new THREE.RingGeometry(0.12, 0.28, 12);
    splashGeo.rotateX(-Math.PI / 2);
    const splashMat = new THREE.MeshBasicMaterial({
      color: 0xddecf7,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.rainSplashMesh = new THREE.InstancedMesh(splashGeo, splashMat, this.maxSplashCount);
    this.rainSplashMesh.visible = false;
    this.rainSplashMesh.frustumCulled = false;
    for (let i = 0; i < this.maxSplashCount; i++) {
      this.splashData.push({
        x: (Math.random() - 0.5) * 90,
        z: (Math.random() - 0.5) * 90,
        phase: Math.random(),
        speed: 1.4 + Math.random() * 1.2,
      });
    }
    this.scene.add(this.rainSplashMesh);

    this.resizeHandler = () => this.handleResize();
    window.addEventListener('resize', this.resizeHandler);

    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
      this.onContextLostCb?.(true);
    };
    this.contextRestoredHandler = () => {
      this.onContextLostCb?.(false);
    };
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.contextRestoredHandler, false);

    this.applyAtmosphere();
  }

  setSeason(season: SeasonId): void {
    this.currentSeason = season;
    this.applyAtmosphere();
  }

  setSunElevation(deg: number): void {
    this.sunElevation = THREE.MathUtils.clamp(deg, -18, 82);
    this.applyAtmosphere();
  }

  setSunAzimuth(deg: number): void {
    this.sunAzimuth = deg;
    this.applyAtmosphere();
  }

  setExposure(value: number): void {
    this.exposure = THREE.MathUtils.clamp(value, 0.4, 2.2);
    this.renderer.toneMappingExposure = this.exposure;
  }

  setQuality(preset: QualityPreset): void {
    this.quality = preset;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.applyAtmosphere();
      return;
    }

    if (preset === 'mobile') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.0));
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (preset === 'balanced') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.0));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(2048, 2048);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.applyAtmosphere();
  }

  getNightFactor(): number {
    if (this.sunElevation >= 14) return 0;
    if (this.sunElevation <= -6) return 1;
    return 1 - (this.sunElevation + 6) / 20;
  }

  getDuskFactor(): number {
    const dist = Math.abs(this.sunElevation - 7);
    if (dist > 14) return 0;
    return 1 - dist / 14;
  }

  getSeasonConfig(): SeasonConfig {
    return SEASON_CONFIGS[this.currentSeason];
  }

  getCurrentSeason(): SeasonId {
    return this.currentSeason;
  }

  getSunElevation(): number {
    return this.sunElevation;
  }

  getExposure(): number {
    return this.exposure;
  }

  applyAtmosphere(): void {
    const cfg = SEASON_CONFIGS[this.currentSeason];
    const elevRad = THREE.MathUtils.degToRad(this.sunElevation);
    const azimRad = THREE.MathUtils.degToRad(this.sunAzimuth);
    const night = this.getNightFactor();
    const dusk = this.getDuskFactor();

    const sx = Math.cos(elevRad) * Math.sin(azimRad);
    const sy = Math.sin(elevRad);
    const sz = Math.cos(elevRad) * Math.cos(azimRad);

    this.sunDisc.position.set(sx * 360, sy * 360, sz * 360);
    this.sunDisc.visible = this.sunElevation > -4;
    this.moonDisc.position.set(-sx * 340, Math.max(40, -sy * 320 + 60), -sz * 340);
    this.moonDisc.visible = night > 0.35;

    this._topColor.setHex(cfg.skyTop);
    this._horizonColor.setHex(cfg.skyHorizon);
    this._fogColor.setHex(cfg.fogColor);
    this._sunColor.setHex(cfg.sunColor);

    if (dusk > 0) {
      this._horizonColor.lerp(new THREE.Color(0xf09252), dusk * 0.65);
      this._fogColor.lerp(new THREE.Color(0xdc9970), dusk * 0.45);
      this._sunColor.lerp(new THREE.Color(0xff9c4a), dusk * 0.7);
    }
    if (night > 0) {
      this._topColor.lerp(new THREE.Color(0x091322), night * 0.94);
      this._horizonColor.lerp(new THREE.Color(0x18263b), night * 0.92);
      this._fogColor.lerp(new THREE.Color(0x121d2d), night * 0.94);
      this._sunColor.lerp(new THREE.Color(0x88aadd), night);
    }

    this.skyUniforms.uTopColor.value.copy(this._topColor);
    this.skyUniforms.uHorizonColor.value.copy(this._horizonColor);
    this.skyUniforms.uSunDir.value.set(sx, sy, sz).normalize();
    this.skyUniforms.uSunColor.value.copy(this._sunColor);
    this.skyUniforms.uNight.value = night;

    this.scene.background = this._fogColor.clone();
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(this._fogColor);
      this.scene.fog.density = cfg.fogDensity * (1 + night * 0.35);
    }

    this.sunLight.color.copy(this._sunColor);
    const dayScale = Math.max(0.28, 1 - night * 0.78);
    this.sunLight.intensity = cfg.sunIntensity * dayScale;

    this.hemiLight.color.setHex(cfg.hemiSky).lerp(new THREE.Color(0x283c59), night * 0.75);
    this.hemiLight.groundColor.setHex(cfg.hemiGround).lerp(new THREE.Color(0x11161c), night * 0.8);
    this.hemiLight.intensity = cfg.hemiIntensity * (1 - night * 0.58);

    this.fillLight.intensity = 0.55 * (1 - night * 0.6);

    const rainBudget =
      this.quality === 'mobile' ? 420 : this.quality === 'balanced' ? 950 : this.maxRainCount;
    this.activeRainCount = Math.round(cfg.rain * rainBudget);
    this.rainLines.visible = this.activeRainCount > 0;
    this.rainSplashMesh.visible = this.activeRainCount > 0 && this.quality !== 'mobile';
    this.rainLines.geometry.setDrawRange(0, this.activeRainCount * 2);
  }

  updateShadowTracking(focusX: number, focusZ: number): void {
    const elevRad = THREE.MathUtils.degToRad(Math.max(12, this.sunElevation));
    const azimRad = THREE.MathUtils.degToRad(this.sunAzimuth);
    const dist = 135;
    this.sunLight.target.position.set(focusX, 0, focusZ);
    this.sunLight.position.set(
      focusX + Math.cos(elevRad) * Math.sin(azimRad) * dist,
      Math.sin(elevRad) * dist,
      focusZ + Math.cos(elevRad) * Math.cos(azimRad) * dist
    );
  }

  updateRain(dt: number, focusX: number, focusZ: number, getGroundHeight: (x: number, z: number) => number): void {
    if (this.activeRainCount <= 0) return;

    const fallSpeed = 48 * dt;
    const wind = 5.5 * dt;
    const pos = this.rainPositions;
    for (let i = 0; i < this.activeRainCount; i++) {
      const idx = i * 6;
      pos[idx] -= wind;
      pos[idx + 1] -= fallSpeed;
      if (pos[idx + 1] < -2) {
        pos[idx] = focusX + (Math.random() - 0.5) * 120;
        pos[idx + 1] = 44 + Math.random() * 18;
        pos[idx + 2] = focusZ + (Math.random() - 0.5) * 120;
      }
      pos[idx + 3] = pos[idx] - 0.28;
      pos[idx + 4] = pos[idx + 1] - 2.6;
      pos[idx + 5] = pos[idx + 2];
    }
    (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    if (this.rainSplashMesh.visible) {
      for (let i = 0; i < this.maxSplashCount; i++) {
        const s = this.splashData[i];
        s.phase += dt * s.speed;
        if (s.phase >= 1) {
          s.phase -= 1;
          s.x = focusX + (Math.random() - 0.5) * 80;
          s.z = focusZ + (Math.random() - 0.5) * 80;
        }
        const scale = 0.4 + s.phase * 2.1;
        const gy = getGroundHeight(s.x, s.z) + 0.08;
        this._dummy.position.set(s.x, gy, s.z);
        this._dummy.scale.set(scale, 1, scale);
        this._dummy.rotation.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.rainSplashMesh.setMatrixAt(i, this._dummy.matrix);
      }
      this.rainSplashMesh.instanceMatrix.needsUpdate = true;
    }
  }

  /**
   * Hybrid Asset Pipeline: loads local/uploaded GLB or glTF with DRACO & KTX2 support,
   * auto-scales bounding box, grounds pivot at y=0, and exposes AnimationMixer.
   */
  async loadGLBModel(
    file: File,
    targetSize = 4
  ): Promise<{ group: THREE.Group; mixer: THREE.AnimationMixer | null }> {
    if (!this.gltfLoader) {
      this.gltfLoader = new GLTFLoader();
      try {
        const draco = new DRACOLoader();
        draco.setDecoderPath('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');
        this.gltfLoader.setDRACOLoader(draco);
      } catch {
        // Optional decoder fallback
      }
      try {
        const ktx2 = new KTX2Loader();
        ktx2.setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/basis/');
        ktx2.detectSupport(this.renderer);
        this.gltfLoader.setKTX2Loader(ktx2);
      } catch {
        // Optional KTX2 fallback
      }
    }

    const buffer = await file.arrayBuffer();
    const gltf = await new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>(
      (resolve, reject) => {
        this.gltfLoader!.parse(
          buffer,
          '',
          (res) => resolve(res),
          (err) => reject(err)
        );
      }
    );

    const wrapper = new THREE.Group();
    const model = gltf.scene;
    model.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(this._vecA);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const s = targetSize / maxDim;
    model.scale.setScalar(s);
    model.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = scaledBox.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= scaledBox.min.y;
    wrapper.add(model);

    let mixer: THREE.AnimationMixer | null = null;
    if (gltf.animations && gltf.animations.length > 0) {
      mixer = new THREE.AnimationMixer(model);
      mixer.clipAction(gltf.animations[0]).play();
    }
    return { group: wrapper, mixer };
  }

  handleResize(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  dispose(): void {
    window.removeEventListener('resize', this.resizeHandler);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.contextRestoredHandler);
    this.controls.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
  }
}
