import * as THREE from 'three';
import { StudioEngine } from './engine';
import {
  AnimalType,
  BuildingType,
  CameraMode,
  CharacterArchetype,
  CharacterCustomization,
  EntityCategory,
  ParsedIntent,
  QualityPreset,
  SceneEntityRecord,
  ScenePresetData,
  SeasonId,
  StudioSnapshot,
  VehicleType,
} from './types';
import {
  HIGHWAY_Z,
  WATER_LEVEL,
  WorldHandles,
  buildTerrainAndWater,
  getGroundOnlyHeight,
  getRiverCenterX,
  getSurfaceHeight,
  isWaterAt,
} from '../world/terrainAndWater';
import { BuildingInstance, buildBuilding, createGhostPreview } from '../world/buildings';
import { VehicleInstance, buildVehicle } from '../entities/vehicles';
import { CharacterInstance, buildCharacter, defaultCharacterCustom } from '../entities/characters';
import { AnimalInstance, buildAnimal } from '../entities/animals';
import {
  createDefaultScenes,
  loadScenesFromStorage,
  saveScenesToStorage,
} from '../systems/timeline';

interface RuntimeEntity {
  record: SceneEntityRecord;
  root: THREE.Group;
  building?: BuildingInstance;
  vehicle?: VehicleInstance;
  character?: CharacterInstance;
  animal?: AnimalInstance;
  mixer?: THREE.AnimationMixer | null;
  routePhase: number;
  wanderTarget?: { x: number; z: number; wait: number };
}

export class StudioController {
  private engine: StudioEngine;
  private world: WorldHandles;
  private entitiesMap = new Map<string, RuntimeEntity>();
  private scenes: ScenePresetData[];
  private activeSceneId: string;
  private undoStack: SceneEntityRecord[][] = [];

  private selectedId: string | null = null;
  private selectionRing: THREE.Mesh;
  private placingType: BuildingType | null = null;
  private ghostGroup: THREE.Group | null = null;
  private ghostValid = true;
  private drivingId: string | null = null;
  private cameraMode: CameraMode = 'orbit';

  // Pointer & Raycasting
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1.5);
  private _hitVec = new THREE.Vector3();
  private _camTargetPos = new THREE.Vector3();
  private _camTargetLook = new THREE.Vector3();

  // Keyboard & virtual joystick driving input
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;

  // Mic lip-sync
  private micActive = false;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private micStream: MediaStream | null = null;
  private micData = new Uint8Array(64);
  private micLevel = 0;

  // Dialogue speaker cuts
  private dialogueTimer = 0;
  private dialogueIdx = 0;
  private dialogueSpeakerName: string | null = null;
  private dialogueSpeakerLine: string | null = null;

  // Loop & lifecycle
  private frameId = 0;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsEstimate = 60;
  private contextLost = false;
  private disposed = false;

  private listeners = new Set<(snap: StudioSnapshot) => void>();
  private isFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';

  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerDownBound: (e: PointerEvent) => void;
  private onKeyDownBound: (e: KeyboardEvent) => void;
  private onKeyUpBound: (e: KeyboardEvent) => void;
  private onControlStartBound: () => void;

  constructor(container: HTMLElement) {
    this.engine = new StudioEngine(container, (lost) => {
      this.contextLost = lost;
      this.emit();
    });
    this.world = buildTerrainAndWater();
    this.engine.scene.add(this.world.group);

    // Selection ground indicator ring
    const ringGeo = new THREE.RingGeometry(1.1, 1.32, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.selectionRing = new THREE.Mesh(ringGeo, ringMat);
    this.selectionRing.visible = false;
    this.engine.scene.add(this.selectionRing);

    const saved = loadScenesFromStorage();
    this.scenes = saved && saved.length === 3 ? saved : createDefaultScenes();
    this.activeSceneId = this.scenes[0].id;
    this.loadSceneById(this.activeSceneId);

    this.onPointerMoveBound = (e) => this.handlePointerMove(e);
    this.onPointerDownBound = (e) => this.handlePointerDown(e);
    this.onKeyDownBound = (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.keys.add(e.key.toLowerCase());
      if (e.key === 'Escape' && this.placingType) {
        this.cancelPlacement();
      }
    };
    this.onKeyUpBound = (e) => {
      this.keys.delete(e.key.toLowerCase());
    };
    this.onControlStartBound = () => {
      if (this.cameraMode === 'dialogue') {
        this.cameraMode = 'orbit';
        this.dialogueSpeakerName = null;
        this.dialogueSpeakerLine = null;
        this.emit();
      }
    };

    const dom = this.engine.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMoveBound);
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.engine.controls.addEventListener('start', this.onControlStartBound);

    if (!this.engine.isSoftwareGl) {
      this.engine.renderer.compile(this.engine.scene, this.engine.camera);
    }

    this.startLoop();
    this.emit();
  }

  subscribe(fn: (snap: StudioSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => this.listeners.delete(fn);
  }

  getSnapshot(): StudioSnapshot {
    const entities = Array.from(this.entitiesMap.values()).map((e) => ({
      ...e.record,
      position: [...e.record.position] as [number, number, number],
      character: e.record.character ? { ...e.record.character } : undefined,
    }));
    return {
      season: this.engine.getCurrentSeason(),
      sunElevation: this.engine.getSunElevation(),
      exposure: this.engine.getExposure(),
      quality: this.getQualityState(),
      cameraMode: this.cameraMode,
      activeSceneId: this.activeSceneId,
      selectedId: this.selectedId,
      entities,
      placingType: this.placingType,
      drivingId: this.drivingId,
      micActive: this.micActive,
      dialogueSpeakerName: this.dialogueSpeakerName,
      dialogueSpeakerLine: this.dialogueSpeakerLine,
      canUndo: this.undoStack.length > 0,
      contextLost: this.contextLost,
      fpsEstimate: this.fpsEstimate,
      isFileProtocol: this.isFileProtocol,
    };
  }

  private qualityState: QualityPreset = 'balanced';
  private getQualityState(): QualityPreset {
    return this.qualityState;
  }

  getScenes(): ScenePresetData[] {
    return this.scenes;
  }

  getActiveScene(): ScenePresetData {
    return this.scenes.find((s) => s.id === this.activeSceneId) || this.scenes[0];
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  private pushUndo(): void {
    const copy = Array.from(this.entitiesMap.values()).map((e) =>
      JSON.parse(JSON.stringify(e.record)) as SceneEntityRecord
    );
    this.undoStack.push(copy);
    if (this.undoStack.length > 25) this.undoStack.shift();
  }

  private persistActiveScene(): void {
    const active = this.getActiveScene();
    active.season = this.engine.getCurrentSeason();
    active.sunElevation = this.engine.getSunElevation();
    active.exposure = this.engine.getExposure();
    active.entities = Array.from(this.entitiesMap.values()).map((e) =>
      JSON.parse(JSON.stringify(e.record)) as SceneEntityRecord
    );
    saveScenesToStorage(this.scenes);
  }

  loadSceneById(sceneId: string): void {
    const sceneData = this.scenes.find((s) => s.id === sceneId);
    if (!sceneData) return;

    this.activeSceneId = sceneData.id;
    this.clearEntities();
    this.selectedId = null;
    this.drivingId = null;
    this.dialogueSpeakerName = null;
    this.dialogueSpeakerLine = null;

    this.engine.setSeason(sceneData.season);
    this.engine.setSunElevation(sceneData.sunElevation);
    this.engine.setSunAzimuth(sceneData.sunAzimuth);
    this.engine.setExposure(sceneData.exposure);

    for (const rec of sceneData.entities) {
      this.instantiateEntity(JSON.parse(JSON.stringify(rec)));
    }

    // Frame establishing hero view over bridge, river, bazaar & tea stall
    this.cameraMode = 'orbit';
    if (sceneId === 'scene-2') {
      this.engine.camera.position.set(-16, 17, 26);
      this.engine.controls.target.set(-34, 4, 2);
    } else if (sceneId === 'scene-3') {
      this.engine.camera.position.set(16, 18, 48);
      this.engine.controls.target.set(22, 6, 14);
    } else {
      this.engine.camera.position.set(52, 24, 58);
      this.engine.controls.target.set(10, 4, 10);
    }
    this.engine.controls.update();
    this.emit();
  }

  resetScenes(): void {
    this.scenes = createDefaultScenes();
    saveScenesToStorage(this.scenes);
    this.undoStack = [];
    this.loadSceneById(this.activeSceneId);
  }

  importSceneJSON(jsonText: string): boolean {
    try {
      const parsed = JSON.parse(jsonText) as ScenePresetData;
      if (!parsed || !Array.isArray(parsed.entities)) return false;
      this.pushUndo();
      this.clearEntities();
      this.engine.setSeason(parsed.season || 'summer');
      this.engine.setSunElevation(typeof parsed.sunElevation === 'number' ? parsed.sunElevation : 34);
      this.engine.setExposure(typeof parsed.exposure === 'number' ? parsed.exposure : 1.08);
      for (const rec of parsed.entities) {
        this.instantiateEntity(rec);
      }
      this.persistActiveScene();
      this.emit();
      return true;
    } catch {
      return false;
    }
  }

  private clearEntities(): void {
    this.entitiesMap.forEach((ent) => {
      this.engine.scene.remove(ent.root);
    });
    this.entitiesMap.clear();
  }

  private instantiateEntity(record: SceneEntityRecord): RuntimeEntity {
    const root = new THREE.Group();
    root.userData.entityId = record.id;
    let building: BuildingInstance | undefined;
    let vehicle: VehicleInstance | undefined;
    let character: CharacterInstance | undefined;
    let animal: AnimalInstance | undefined;

    if (record.category === 'building') {
      building = buildBuilding(record.subtype as BuildingType, record.color);
      root.add(building.group);
    } else if (record.category === 'vehicle') {
      vehicle = buildVehicle(record.subtype as VehicleType, record.color);
      root.add(vehicle.group);
    } else if (record.category === 'character') {
      character = buildCharacter(record.subtype as CharacterArchetype, record.character);
      root.add(character.group);
    } else if (record.category === 'animal') {
      animal = buildAnimal(record.subtype as AnimalType, record.color);
      root.add(animal.group);
    }

    root.position.set(record.position[0], record.position[1], record.position[2]);
    root.rotation.y = record.rotationY;
    root.scale.setScalar(record.scale);
    root.traverse((c) => {
      c.userData.entityId = record.id;
    });

    this.engine.scene.add(root);
    const runtime: RuntimeEntity = {
      record,
      root,
      building,
      vehicle,
      character,
      animal,
      routePhase: Math.random() * Math.PI * 2,
      wanderTarget: { x: record.position[0], z: record.position[2], wait: 1 + Math.random() * 2 },
    };
    this.entitiesMap.set(record.id, runtime);
    return runtime;
  }

  spawnFromIntent(intent: ParsedIntent): string | null {
    if (!intent.category || !intent.subtype) return null;
    this.pushUndo();

    const id = `${intent.subtype}-${Date.now().toString(36)}`;
    const [x, y, z] = intent.position;
    let finalY = y;
    if (intent.category === 'vehicle' && (intent.subtype === 'steamer' || intent.subtype === 'nouka')) {
      finalY = WATER_LEVEL;
    } else if (intent.category === 'vehicle' && (intent.subtype === 'airplane' || intent.subtype === 'helicopter')) {
      finalY = Math.max(y, 28);
    } else if (intent.category !== 'custom_glb') {
      finalY = getSurfaceHeight(x, z);
    }

    const record: SceneEntityRecord = {
      id,
      name: `${intent.subtype.replace(/_/g, ' ')}`.replace(/\b\w/g, (l) => l.toUpperCase()),
      category: intent.category,
      subtype: intent.subtype,
      position: [x, finalY, z],
      rotationY: 0,
      scale: 1,
      color: intent.color,
      autoMove: intent.category === 'vehicle' || intent.category === 'animal',
      speed: intent.category === 'vehicle' ? 9 : undefined,
      routeId:
        intent.subtype === 'steamer' || intent.subtype === 'nouka'
          ? 'river_south'
          : intent.subtype === 'airplane' || intent.subtype === 'helicopter'
          ? 'sky_orbit'
          : 'highway_east',
    };

    if (intent.category === 'character') {
      const base = defaultCharacterCustom(intent.subtype as CharacterArchetype);
      record.character = {
        ...base,
        outfitColor: intent.color || base.outfitColor,
        emotion: intent.emotion || base.emotion,
        action: intent.action || base.action,
        panjabi: intent.panjabi ?? base.panjabi,
        topi: intent.topi ?? base.topi,
        beard: intent.beard ?? base.beard,
        prop: intent.prop ?? base.prop,
      };
      record.dialogueLine = 'নমস্কার ও সালাম! দৃশ্যটা কেমন হচ্ছে?';
    }

    this.instantiateEntity(record);
    this.selectEntity(id);
    this.focusOnEntity(id);
    this.persistActiveScene();
    this.emit();
    return id;
  }

  quickSpawn(category: EntityCategory, subtype: string): string {
    const target = this.engine.controls.target;
    let x = target.x + (Math.random() - 0.5) * 8;
    let z = target.z + (Math.random() - 0.5) * 8;
    let y = getSurfaceHeight(x, z);
    let routeId = 'highway_east';

    if (subtype === 'steamer' || subtype === 'nouka') {
      z = -24 + Math.random() * 48;
      x = getRiverCenterX(z);
      y = WATER_LEVEL;
      routeId = 'river_south';
    } else if (subtype === 'airplane' || subtype === 'helicopter') {
      y = 32;
      routeId = 'sky_orbit';
    } else if (category === 'vehicle') {
      z = HIGHWAY_Z + 2.3;
      y = getSurfaceHeight(x, z);
      routeId = 'highway_east';
    } else if (subtype === 'duck') {
      x = 74 + (Math.random() - 0.5) * 14;
      z = -60 + (Math.random() - 0.5) * 12;
      y = WATER_LEVEL + 0.04;
    }

    const intent: ParsedIntent = {
      raw: subtype,
      category,
      subtype,
      locationKey: 'center',
      locationLabel: 'Scene',
      position: [x, y, z],
      confidence: 1,
    };
    const id = this.spawnFromIntent(intent);
    if (id) {
      const ent = this.entitiesMap.get(id);
      if (ent) ent.record.routeId = routeId;
    }
    return id || '';
  }

  async uploadGLBOverride(file: File): Promise<boolean> {
    try {
      const { group, mixer } = await this.engine.loadGLBModel(file, 4.8);
      const t = this.engine.controls.target;
      const y = getSurfaceHeight(t.x, t.z);
      this.pushUndo();
      const id = `glb-${Date.now().toString(36)}`;
      const record: SceneEntityRecord = {
        id,
        name: file.name.replace(/\.(glb|gltf)$/i, ''),
        category: 'custom_glb',
        subtype: 'glb',
        position: [t.x, y, t.z],
        rotationY: 0,
        scale: 1,
      };
      group.position.set(t.x, y, t.z);
      group.traverse((c) => {
        c.userData.entityId = id;
      });
      this.engine.scene.add(group);
      this.entitiesMap.set(id, {
        record,
        root: group,
        mixer,
        routePhase: 0,
      });
      this.selectEntity(id);
      this.persistActiveScene();
      this.emit();
      return true;
    } catch (err) {
      console.error('GLB upload failed:', err);
      return false;
    }
  }

  startPlacement(type: BuildingType): void {
    this.cancelPlacement();
    this.placingType = type;
    this.ghostGroup = createGhostPreview(type);
    this.engine.scene.add(this.ghostGroup);
    this.emit();
  }

  cancelPlacement(): void {
    if (this.ghostGroup) {
      this.engine.scene.remove(this.ghostGroup);
      this.ghostGroup = null;
    }
    this.placingType = null;
    this.emit();
  }

  selectEntity(id: string | null): void {
    this.selectedId = id;
    this.emit();
  }

  updateSelectedTransform(patch: { x?: number; y?: number; z?: number; rotationY?: number; scale?: number }): void {
    if (!this.selectedId) return;
    const ent = this.entitiesMap.get(this.selectedId);
    if (!ent) return;
    if (patch.x !== undefined) ent.record.position[0] = patch.x;
    if (patch.y !== undefined) ent.record.position[1] = patch.y;
    if (patch.z !== undefined) ent.record.position[2] = patch.z;
    if (patch.rotationY !== undefined) ent.record.rotationY = patch.rotationY;
    if (patch.scale !== undefined) ent.record.scale = THREE.MathUtils.clamp(patch.scale, 0.35, 3.0);

    ent.root.position.set(...ent.record.position);
    ent.root.rotation.y = ent.record.rotationY;
    ent.root.scale.setScalar(ent.record.scale);
    this.persistActiveScene();
    this.emit();
  }

  updateSelectedCharacter(patch: Partial<CharacterCustomization>): void {
    if (!this.selectedId) return;
    const ent = this.entitiesMap.get(this.selectedId);
    if (!ent || !ent.character || !ent.record.character) return;
    const next = { ...ent.record.character, ...patch };
    ent.record.character = next;
    ent.character.applyCustomization(next);
    if (patch.action === 'aim_toy_gun') {
      ent.character.triggerToyShot();
    }
    this.persistActiveScene();
    this.emit();
  }

  updateSelectedColor(hex: string): void {
    if (!this.selectedId) return;
    const ent = this.entitiesMap.get(this.selectedId);
    if (!ent) return;
    ent.record.color = hex;
    if (ent.character && ent.record.character) {
      this.updateSelectedCharacter({ outfitColor: hex });
      return;
    }
    // Rebuild vehicle or building cleanly to reflect new PBR swatch
    const idxPos = [...ent.record.position] as [number, number, number];
    this.engine.scene.remove(ent.root);
    this.entitiesMap.delete(ent.record.id);
    ent.record.position = idxPos;
    this.instantiateEntity(ent.record);
    this.persistActiveScene();
    this.emit();
  }

  deleteSelected(): void {
    if (!this.selectedId) return;
    const ent = this.entitiesMap.get(this.selectedId);
    if (!ent) return;
    this.pushUndo();
    this.engine.scene.remove(ent.root);
    this.entitiesMap.delete(this.selectedId);
    if (this.drivingId === this.selectedId) this.drivingId = null;
    this.selectedId = null;
    this.persistActiveScene();
    this.emit();
  }

  undo(): void {
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.clearEntities();
    for (const rec of prev) {
      this.instantiateEntity(rec);
    }
    this.selectedId = null;
    this.persistActiveScene();
    this.emit();
  }

  setSeason(season: SeasonId): void {
    this.engine.setSeason(season);
    this.persistActiveScene();
    this.emit();
  }

  setSunElevation(deg: number): void {
    this.engine.setSunElevation(deg);
    this.persistActiveScene();
    this.emit();
  }

  setExposure(val: number): void {
    this.engine.setExposure(val);
    this.persistActiveScene();
    this.emit();
  }

  setQuality(preset: QualityPreset): void {
    this.qualityState = preset;
    this.engine.setQuality(preset);
    this.emit();
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode !== 'dialogue') {
      this.dialogueSpeakerName = null;
      this.dialogueSpeakerLine = null;
    } else {
      this.dialogueTimer = 0.01;
    }
    this.emit();
  }

  toggleDriveSelected(): void {
    if (!this.selectedId) return;
    const ent = this.entitiesMap.get(this.selectedId);
    if (!ent || ent.record.category !== 'vehicle') return;
    if (this.drivingId === this.selectedId) {
      this.drivingId = null;
      ent.record.autoMove = true;
      this.cameraMode = 'orbit';
    } else {
      this.drivingId = this.selectedId;
      ent.record.autoMove = false;
      this.cameraMode = 'follow';
    }
    this.emit();
  }

  setJoystickInput(x: number, y: number): void {
    this.joyX = x;
    this.joyY = y;
  }

  focusOnEntity(id: string): void {
    const ent = this.entitiesMap.get(id);
    if (!ent) return;
    const [x, y, z] = ent.record.position;
    this.engine.controls.target.set(x, y + 1.8, z);
    const dist = ent.record.category === 'building' ? 22 : 9.5;
    this.engine.camera.position.set(x + dist * 0.85, y + dist * 0.55, z + dist);
    this.engine.controls.update();
  }

  async toggleMicrophoneLipSync(): Promise<void> {
    if (this.micActive) {
      this.micStream?.getTracks().forEach((t) => t.stop());
      this.micStream = null;
      this.audioCtx?.close().catch(() => {});
      this.audioCtx = null;
      this.analyser = null;
      this.micActive = false;
      this.micLevel = 0;
      this.emit();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new AudioContext();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      this.micStream = stream;
      this.audioCtx = ctx;
      this.analyser = analyser;
      this.micActive = true;
      this.emit();
    } catch {
      this.micActive = false;
      this.emit();
    }
  }

  private getPointerWorldHit(e: PointerEvent): THREE.Vector3 | null {
    const rect = this.engine.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.engine.camera);
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, this._hitVec);
    return hit ? hit : null;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.placingType || !this.ghostGroup) return;
    const hit = this.getPointerWorldHit(e);
    if (!hit) return;
    const y = getSurfaceHeight(hit.x, hit.z);
    this.ghostGroup.position.set(hit.x, y, hit.z);
    const onWater = isWaterAt(hit.x, hit.z);
    this.ghostValid = this.placingType === 'bridge' ? onWater : !onWater;
    const gMat = this.ghostGroup.userData.ghostMaterial as THREE.MeshBasicMaterial | undefined;
    if (gMat) gMat.color.setHex(this.ghostValid ? 0x22c55e : 0xef4444);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;

    if (this.placingType && this.ghostGroup) {
      if (this.ghostValid) {
        this.pushUndo();
        const pos: [number, number, number] = [
          this.ghostGroup.position.x,
          this.ghostGroup.position.y,
          this.ghostGroup.position.z,
        ];
        const id = `${this.placingType}-${Date.now().toString(36)}`;
        this.instantiateEntity({
          id,
          name: this.placingType.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()),
          category: 'building',
          subtype: this.placingType,
          position: pos,
          rotationY: 0,
          scale: 1,
        });
        this.selectEntity(id);
        this.persistActiveScene();
      }
      this.cancelPlacement();
      return;
    }

    const rect = this.engine.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.engine.camera);

    const roots: THREE.Object3D[] = [];
    this.entitiesMap.forEach((ent) => roots.push(ent.root));
    const hits = this.raycaster.intersectObjects(roots, true);
    if (hits.length > 0) {
      const entityId = hits[0].object.userData.entityId as string | undefined;
      if (entityId && this.entitiesMap.has(entityId)) {
        this.selectEntity(entityId);
        return;
      }
    }
    this.selectEntity(null);
  }

  private updateSimulation(time: number, dt: number): void {
    const night = this.engine.getNightFactor();
    const seasonCfg = this.engine.getSeasonConfig();

    // Mic amplitude sampling
    if (this.micActive && this.analyser) {
      this.analyser.getByteFrequencyData(this.micData);
      let sum = 0;
      for (let i = 0; i < this.micData.length; i++) sum += this.micData[i];
      this.micLevel = Math.min(1, (sum / this.micData.length) / 72);
    } else {
      this.micLevel = 0;
    }

    // Update terrain, water, streetlamps, rain
    this.world.update(time, dt, night, seasonCfg);
    const focus = this.engine.controls.target;
    this.engine.updateShadowTracking(focus.x, focus.z);
    this.engine.updateRain(dt, focus.x, focus.z, getGroundOnlyHeight);

    // Update all scene entities
    this.entitiesMap.forEach((ent) => {
      const rec = ent.record;

      if (ent.building) {
        ent.building.updateNight(night);
      }

      if (ent.mixer) {
        ent.mixer.update(dt);
      }

      if (ent.vehicle) {
        const isDriven = this.drivingId === rec.id;
        let speed = rec.speed ?? 6;

        if (isDriven) {
          const throttle = (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) -
            (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0) -
            this.joyY;
          const steer = (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0) -
            (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) -
            this.joyX;

          const maxSpd = ent.vehicle.domain === 'air' ? 18 : ent.vehicle.domain === 'water' ? 9 : 16;
          speed = throttle * maxSpd;
          rec.rotationY += steer * 1.65 * dt;
          rec.position[0] += Math.cos(rec.rotationY) * speed * dt;
          rec.position[2] -= Math.sin(rec.rotationY) * speed * dt;
          if (ent.vehicle.domain === 'land') {
            rec.position[1] = getSurfaceHeight(rec.position[0], rec.position[2]);
          } else if (ent.vehicle.domain === 'water') {
            rec.position[1] = WATER_LEVEL;
          }
          ent.root.position.set(...rec.position);
          ent.root.rotation.y = rec.rotationY;
        } else if (rec.autoMove) {
          if (ent.vehicle.domain === 'air') {
            ent.routePhase += dt * (rec.subtype === 'airplane' ? 0.22 : 0.18);
            const rx = rec.subtype === 'airplane' ? 76 : 46;
            const rz = rec.subtype === 'airplane' ? 52 : 34;
            const nx = Math.cos(ent.routePhase) * rx;
            const nz = Math.sin(ent.routePhase) * rz;
            const tx = -Math.sin(ent.routePhase) * rx;
            const tz = Math.cos(ent.routePhase) * rz;
            rec.position[0] = nx;
            rec.position[2] = nz;
            rec.rotationY = Math.atan2(-tz, tx);
            ent.root.position.set(nx, rec.position[1] + Math.sin(time * 1.3) * 0.6, nz);
            ent.root.rotation.y = rec.rotationY;
          } else if (ent.vehicle.domain === 'water') {
            const dir = rec.routeId === 'river_north' ? -1 : 1;
            rec.position[2] += dir * speed * dt;
            if (rec.position[2] > 98) rec.position[2] = -98;
            if (rec.position[2] < -98) rec.position[2] = 98;
            const targetX = getRiverCenterX(rec.position[2]) + (rec.routeId === 'river_north' ? 5 : -4);
            const nextX = getRiverCenterX(rec.position[2] + dir * 2) + (rec.routeId === 'river_north' ? 5 : -4);
            rec.position[0] = targetX;
            rec.position[1] = WATER_LEVEL;
            rec.rotationY = Math.atan2(-dir * 2, nextX - targetX);
            ent.root.position.set(...rec.position);
            ent.root.rotation.y = rec.rotationY;
          } else {
            // Land vehicles follow highway lanes and climb the arched bridge smoothly
            const dir = rec.routeId === 'highway_west' ? -1 : 1;
            rec.position[0] += dir * speed * dt;
            if (rec.position[0] > 110) rec.position[0] = -110;
            if (rec.position[0] < -110) rec.position[0] = 110;
            rec.position[2] = HIGHWAY_Z + (dir === 1 ? 2.35 : -2.35);
            const yNow = getSurfaceHeight(rec.position[0], rec.position[2]);
            const yAhead = getSurfaceHeight(rec.position[0] + dir * 2.5, rec.position[2]);
            rec.position[1] = yNow;
            rec.rotationY = dir === 1 ? 0 : Math.PI;
            ent.root.position.set(...rec.position);
            ent.root.rotation.y = rec.rotationY;
            // Pitch body cleanly with bridge slope
            const slope = Math.atan2(yAhead - yNow, 2.5);
            ent.vehicle.group.rotation.z = slope * dir;
          }
        }
        ent.vehicle.updateVisuals(time, dt, rec.autoMove || isDriven ? speed : 0, night);
      }

      if (ent.character) {
        ent.character.updateAnimation(time, dt, this.micLevel);
      }

      if (ent.animal) {
        let moving = false;
        if (rec.autoMove && ent.wanderTarget) {
          if (ent.wanderTarget.wait > 0) {
            ent.wanderTarget.wait -= dt;
          } else {
            const dx = ent.wanderTarget.x - rec.position[0];
            const dz = ent.wanderTarget.z - rec.position[2];
            const dist = Math.sqrt(dx * dx + dz * dz);
            if (dist < 0.6) {
              ent.wanderTarget.wait = 2 + Math.random() * 3;
              const rx = rec.position[0] + (Math.random() - 0.5) * 9;
              const rz = rec.position[2] + (Math.random() - 0.5) * 9;
              const validDuck = rec.subtype === 'duck' && isWaterAt(rx, rz);
              const validLand = rec.subtype !== 'duck' && !isWaterAt(rx, rz) && Math.abs(rz - HIGHWAY_Z) > 8;
              if (validDuck || validLand) {
                ent.wanderTarget.x = rx;
                ent.wanderTarget.z = rz;
              }
            } else {
              moving = true;
              const spd = rec.subtype === 'cow' ? 0.9 : 1.15;
              rec.position[0] += (dx / dist) * spd * dt;
              rec.position[2] += (dz / dist) * spd * dt;
              rec.position[1] =
                rec.subtype === 'duck'
                  ? WATER_LEVEL + 0.04
                  : getSurfaceHeight(rec.position[0], rec.position[2]);
              rec.rotationY = Math.atan2(-dz, dx);
              ent.root.position.set(...rec.position);
              ent.root.rotation.y = rec.rotationY;
            }
          }
        }
        ent.animal.updateAnimation(time, dt, moving);
      }
    });

    // Update selection ring
    if (this.selectedId && this.entitiesMap.has(this.selectedId)) {
      const sel = this.entitiesMap.get(this.selectedId)!;
      this.selectionRing.visible = true;
      this.selectionRing.position.set(
        sel.record.position[0],
        sel.record.position[1] + 0.14,
        sel.record.position[2]
      );
      const rScale = sel.record.category === 'building' ? 3.8 : sel.record.category === 'vehicle' ? 2.2 : 1.0;
      this.selectionRing.scale.setScalar(rScale * sel.record.scale);
    } else {
      this.selectionRing.visible = false;
    }

    // Camera choreography modes
    if (this.cameraMode === 'drone') {
      const angle = time * 0.14;
      this._camTargetPos.set(Math.cos(angle) * 68, 28 + Math.sin(time * 0.4) * 5, Math.sin(angle) * 68);
      this.engine.camera.position.lerp(this._camTargetPos, Math.min(1, dt * 1.8));
      this._camTargetLook.set(0, 4, 4);
      this.engine.controls.target.lerp(this._camTargetLook, Math.min(1, dt * 2.0));
    } else if (this.cameraMode === 'follow' && (this.drivingId || this.selectedId)) {
      const fid = this.drivingId || this.selectedId!;
      const ent = this.entitiesMap.get(fid);
      if (ent) {
        const [x, y, z] = ent.record.position;
        const yaw = ent.record.rotationY;
        const dist = ent.record.subtype === 'steamer' ? 26 : 13;
        this._camTargetPos.set(
          x - Math.cos(yaw) * dist,
          y + (ent.record.subtype === 'airplane' ? 9 : 6.2),
          z + Math.sin(yaw) * dist
        );
        this.engine.camera.position.lerp(this._camTargetPos, Math.min(1, dt * 3.8));
        this._camTargetLook.set(x, y + 2.0, z);
        this.engine.controls.target.lerp(this._camTargetLook, Math.min(1, dt * 5.0));
      }
    } else if (this.cameraMode === 'dialogue') {
      const speakers = Array.from(this.entitiesMap.values()).filter((e) => e.record.category === 'character');
      if (speakers.length > 0) {
        this.dialogueTimer -= dt;
        if (this.dialogueTimer <= 0) {
          this.dialogueTimer = 4.2;
          this.dialogueIdx = (this.dialogueIdx + 1) % speakers.length;
          const sp = speakers[this.dialogueIdx];
          this.dialogueSpeakerName = sp.record.name;
          this.dialogueSpeakerLine = sp.record.dialogueLine || '...';
          this.emit();
        }
        const sp = speakers[this.dialogueIdx % speakers.length];
        const [x, y, z] = sp.record.position;
        const yaw = sp.record.rotationY;
        this._camTargetPos.set(
          x + Math.sin(yaw) * 3.6 + 1.2,
          y + 2.1,
          z + Math.cos(yaw) * 3.6 + 1.2
        );
        this.engine.camera.position.lerp(this._camTargetPos, Math.min(1, dt * 2.2));
        this._camTargetLook.set(x, y + 1.45, z);
        this.engine.controls.target.lerp(this._camTargetLook, Math.min(1, dt * 3.0));
      }
    }

    this.engine.controls.update();
  }

  private scheduleNextFrame(fn: () => void): void {
    if (this.disposed) return;
    if (this.engine.isSoftwareGl) {
      const gl = this.engine.renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter?.(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync?.(sync);
          this.frameId = window.setTimeout(fn, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = requestAnimationFrame(fn);
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      try {
        const dt = Math.min(this.clock.getDelta(), 0.08);
        this.elapsed += dt;
        this.fpsAccum += dt;
        this.fpsFrames++;
        if (this.fpsAccum >= 1.2) {
          this.fpsEstimate = Math.round(this.fpsFrames / this.fpsAccum);
          this.fpsAccum = 0;
          this.fpsFrames = 0;
        }

        if (!this.contextLost) {
          this.updateSimulation(this.elapsed, dt);
          this.engine.renderer.render(this.engine.scene, this.engine.camera);
        }
      } catch (err) {
        // Error boundary keeps animation loop alive without permanent black screen
        console.error('Animation loop guarded error:', err);
      }
      this.scheduleNextFrame(tick);
    };
    this.frameId = requestAnimationFrame(tick);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    const dom = this.engine.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMoveBound);
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.engine.controls.removeEventListener('start', this.onControlStartBound);
    this.micStream?.getTracks().forEach((t) => t.stop());
    this.audioCtx?.close().catch(() => {});
    this.world.dispose();
    this.engine.dispose();
  }
}
