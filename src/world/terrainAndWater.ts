import * as THREE from 'three';
import { getAsphaltTextures, getPlasterWallTextures, getWaterNormalMap } from '../core/textures';
import { SeasonConfig } from '../core/engine';

export const WATER_LEVEL = 0.0;
export const WORLD_SIZE = 520;
export const HIGHWAY_Z = 8;
export const HIGHWAY_HALF_WIDTH = 5.4;

export type WaterType = 'none' | 'river' | 'canal' | 'nala' | 'beel';

/**
 * Main river flows north-south with a natural Bengal meander near x=0..12
 */
export function getRiverCenterX(z: number): number {
  return Math.sin(z * 0.014) * 14 + Math.cos(z * 0.006) * 6;
}

export function getRiverHalfWidth(z: number): number {
  return 17 + Math.sin(z * 0.02 + 0.5) * 2.5;
}

/**
 * Canal branches east from the main river around z = -34
 */
export function getCanalCenterZ(x: number): number {
  return -36 + Math.sin(x * 0.025) * 5;
}

/**
 * Beel (wetland pond) sits in the northeast rural corner
 */
const BEEL_CENTER_X = 76;
const BEEL_CENTER_Z = -62;
const BEEL_RX = 28;
const BEEL_RZ = 22;

/**
 * Urban drainage channel (nala) runs near the western urban edge
 */
const NALA_X = -68;

export function getWaterType(x: number, z: number): WaterType {
  const rx = getRiverCenterX(z);
  const rw = getRiverHalfWidth(z);
  if (Math.abs(x - rx) < rw) return 'river';

  // Canal connecting river eastwards to beel
  if (x > rx + rw * 0.5 && x < 110) {
    const cz = getCanalCenterZ(x);
    if (Math.abs(z - cz) < 6.2) return 'canal';
  }

  // Beel wetland
  const bx = (x - BEEL_CENTER_X) / BEEL_RX;
  const bz = (z - BEEL_CENTER_Z) / BEEL_RZ;
  if (bx * bx + bz * bz < 1.0) return 'beel';

  // Nala drainage channel on western urban edge
  if (Math.abs(x - NALA_X) < 3.4 && z > -95 && z < 95) return 'nala';

  return 'none';
}

export function isWaterAt(x: number, z: number): boolean {
  return getWaterType(x, z) !== 'none';
}

export function isOnHighway(x: number, z: number): boolean {
  return Math.abs(z - HIGHWAY_Z) <= HIGHWAY_HALF_WIDTH && Math.abs(x) < 155;
}

/**
 * Bridge profile shared across vehicles, characters, and spawners
 */
export function getBridgeHeight(x: number, z: number): number | null {
  // 1. Main highway concrete arched bridge over the river
  const riverAtRoad = getRiverCenterX(HIGHWAY_Z);
  const halfSpan = 26;
  if (Math.abs(z - HIGHWAY_Z) <= HIGHWAY_HALF_WIDTH + 1.2 && Math.abs(x - riverAtRoad) <= halfSpan) {
    const t = (x - riverAtRoad) / halfSpan; // -1..1
    const arch = Math.cos(t * Math.PI * 0.5);
    return 1.5 + arch * 5.6;
  }

  // 2. Small rural arched footbridge/rickshaw bridge across the canal at x = 44
  const canalBridgeX = 44;
  const canalZ = getCanalCenterZ(canalBridgeX);
  if (Math.abs(x - canalBridgeX) <= 3.6 && Math.abs(z - canalZ) <= 10.5) {
    const t = (z - canalZ) / 10.5;
    const arch = Math.cos(t * Math.PI * 0.5);
    return 1.4 + arch * 2.8;
  }

  // 3. Urban culvert slab over the nala
  if (Math.abs(z - HIGHWAY_Z) <= HIGHWAY_HALF_WIDTH + 0.8 && Math.abs(x - NALA_X) <= 6) {
    return 1.52;
  }

  return null;
}

/**
 * Continuous heightmap for the entire open world
 */
export function getTerrainHeight(x: number, z: number): number {
  const rx = getRiverCenterX(z);
  const rw = getRiverHalfWidth(z);
  const distRiver = Math.abs(x - rx);

  // Base gently rolling Bengal delta plain
  let h =
    1.5 +
    Math.sin(x * 0.025) * 0.35 +
    Math.cos(z * 0.028) * 0.3 +
    Math.sin((x + z) * 0.012) * 0.25;

  // Flatten urban district (west) and bazaar/highway corridor for clean building placement
  const roadDist = Math.abs(z - HIGHWAY_Z);
  if (roadDist < 12) {
    const blend = Math.max(0, 1 - roadDist / 12);
    h = THREE.MathUtils.lerp(h, 1.45, blend);
  }
  if (x > -60 && x < -20 && z > -50 && z < 48) {
    h = THREE.MathUtils.lerp(h, 1.55, 0.8);
  }
  if (x > 24 && x < 85 && z > -18 && z < 46) {
    h = THREE.MathUtils.lerp(h, 1.48, 0.72);
  }

  // Carve main river bed with smooth embankments
  const bankWidth = 8.5;
  if (distRiver < rw + bankWidth) {
    const t = THREE.MathUtils.clamp((distRiver - (rw - 2)) / (bankWidth + 2), 0, 1);
    const smooth = t * t * (3 - 2 * t);
    h = THREE.MathUtils.lerp(-2.6, h, smooth);
  }

  // Carve canal east of river
  if (x > rx + rw * 0.45 && x < 114) {
    const cz = getCanalCenterZ(x);
    const dCanal = Math.abs(z - cz);
    if (dCanal < 10.5) {
      const t = THREE.MathUtils.clamp((dCanal - 4.2) / 6.3, 0, 1);
      const smooth = t * t * (3 - 2 * t);
      h = Math.min(h, THREE.MathUtils.lerp(-1.5, h, smooth));
    }
  }

  // Carve beel wetland
  const bx = (x - BEEL_CENTER_X) / BEEL_RX;
  const bz = (z - BEEL_CENTER_Z) / BEEL_RZ;
  const bDist = Math.sqrt(bx * bx + bz * bz);
  if (bDist < 1.25) {
    const t = THREE.MathUtils.clamp((bDist - 0.7) / 0.55, 0, 1);
    const smooth = t * t * (3 - 2 * t);
    h = Math.min(h, THREE.MathUtils.lerp(-1.2, h, smooth));
  }

  // Carve urban nala drainage channel
  if (z > -98 && z < 98) {
    const dNala = Math.abs(x - NALA_X);
    if (dNala < 6.0) {
      const t = THREE.MathUtils.clamp((dNala - 2.2) / 3.8, 0, 1);
      const smooth = t * t * (3 - 2 * t);
      h = Math.min(h, THREE.MathUtils.lerp(-1.3, h, smooth));
    }
  }

  // Gentle distant mounds near map perimeter so horizon feels naturally enclosed
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  if (edgeDist > 160) {
    const rise = (edgeDist - 160) / 100;
    h += rise * rise * (4.5 + Math.sin(x * 0.08 + z * 0.06) * 2.5);
  }

  return h;
}

/**
 * Returns the highest walkable/drivable surface height (bridge deck takes priority over terrain/water)
 */
export function getSurfaceHeight(x: number, z: number): number {
  const bh = getBridgeHeight(x, z);
  if (bh !== null) return bh;
  const th = getTerrainHeight(x, z);
  return Math.max(th, WATER_LEVEL - 0.05);
}

export function getGroundOnlyHeight(x: number, z: number): number {
  const bh = getBridgeHeight(x, z);
  if (bh !== null) return bh;
  return getTerrainHeight(x, z);
}

export function getRoadWaypoints(laneOffset: number): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let x = -112; x <= 112; x += 8) {
    const z = HIGHWAY_Z + laneOffset;
    pts.push(new THREE.Vector3(x, getSurfaceHeight(x, z) + 0.04, z));
  }
  return pts;
}

export function getRiverWaypoints(offsetX = 0): THREE.Vector3[] {
  const pts: THREE.Vector3[] = [];
  for (let z = -100; z <= 100; z += 10) {
    pts.push(new THREE.Vector3(getRiverCenterX(z) + offsetX, WATER_LEVEL + 0.05, z));
  }
  return pts;
}

export function getLocationCoords(key: string): { pos: [number, number, number]; label: string } {
  const riverAtBridge = getRiverCenterX(HIGHWAY_Z);
  switch (key) {
    case 'bridge':
      return { pos: [riverAtBridge + 28, getSurfaceHeight(riverAtBridge + 28, HIGHWAY_Z + 9), HIGHWAY_Z + 9], label: 'Near Bridge' };
    case 'river':
      return { pos: [getRiverCenterX(-26), WATER_LEVEL, -26], label: 'On River' };
    case 'canal':
      return { pos: [52, WATER_LEVEL, getCanalCenterZ(52)], label: 'On Canal' };
    case 'beel':
      return { pos: [BEEL_CENTER_X - 4, WATER_LEVEL, BEEL_CENTER_Z + 2], label: 'In Beel Wetland' };
    case 'hotel':
      return { pos: [-34, getSurfaceHeight(-34, 24), 24], label: 'At Hotel' };
    case 'court':
      return { pos: [-40, getSurfaceHeight(-40, -14), -14], label: 'At Courthouse' };
    case 'market':
      return { pos: [44, getSurfaceHeight(44, 24), 24], label: 'At Bazaar' };
    case 'tea_stall':
      return { pos: [33, getSurfaceHeight(33, 18), 18], label: 'At Tea Stall' };
    case 'highway':
      return { pos: [-16, getSurfaceHeight(-16, HIGHWAY_Z - 2.3), HIGHWAY_Z - 2.3], label: 'On Highway' };
    case 'village':
      return { pos: [64, getSurfaceHeight(64, 34), 34], label: 'In Village' };
    case 'sky':
      return { pos: [12, 34, -12], label: 'In Sky' };
    case 'urban':
      return { pos: [-48, getSurfaceHeight(-48, 22), 22], label: 'Urban District' };
    default:
      return { pos: [34, getSurfaceHeight(34, 22), 22], label: 'Scene Center' };
  }
}

export interface WorldHandles {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
  waterNormal: THREE.CanvasTexture;
  terrainMat: THREE.MeshStandardMaterial;
  roadMat: THREE.MeshStandardMaterial;
  streetLampBulbs: THREE.InstancedMesh;
  lampBulbMat: THREE.MeshStandardMaterial;
  foliageMeshes: THREE.InstancedMesh[];
  update: (time: number, dt: number, nightFactor: number, seasonCfg: SeasonConfig) => void;
  dispose: () => void;
}

export function buildTerrainAndWater(): WorldHandles {
  const group = new THREE.Group();
  group.name = 'WorldTerrainAndWater';

  // 1. Displaced Vertex-Colored PBR Terrain
  const segs = 148;
  const terrainGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const col = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const h = getTerrainHeight(x, z);
    posAttr.setY(i, h);

    const wType = getWaterType(x, z);
    if (h < -0.25) {
      // Riverbed / muddy silt
      col.setHex(0x4b4232);
    } else if (h < 0.72 || wType !== 'none') {
      // Damp sandy riverbank
      col.setHex(0x8c7b5c);
    } else if (x < -18 && Math.abs(z) < 58) {
      // Urban compacted ground/concrete plaza tint
      col.setHex(0x6e7366);
    } else if (x > 26 && x < 76 && z > 6 && z < 44) {
      // Rural bazaar dusty courtyard earth
      col.setHex(0x8c7a58);
    } else {
      // Lush Bengal monsoon grass with natural patchiness
      const patch = Math.sin(x * 0.09) * Math.cos(z * 0.07) * 0.5 + 0.5;
      col.setHex(patch > 0.5 ? 0x4b6e32 : 0x3f612b);
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });

  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);

  // 2. Animated Normal-Mapped Water Plane with Fresnel-style reflectance
  const waterNormal = getWaterNormalMap();
  waterNormal.repeat.set(16, 16);

  const waterGeo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, 1, 1);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x22687a,
    roughness: 0.14,
    metalness: 0.18,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    reflectivity: 0.92,
    transparent: true,
    opacity: 0.88,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = WATER_LEVEL;
  waterMesh.receiveShadow = true;
  group.add(waterMesh);

  // Subtle Shoreline Foam Strips along main river banks
  const foamMat = new THREE.MeshBasicMaterial({
    color: 0xdcebf0,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });
  const buildBankFoam = (side: -1 | 1) => {
    const pts: THREE.Vector3[] = [];
    for (let z = -130; z <= 130; z += 6) {
      const rx = getRiverCenterX(z);
      const rw = getRiverHalfWidth(z) - 0.6;
      pts.push(new THREE.Vector3(rx + side * rw, WATER_LEVEL + 0.03, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.55, 4, false);
    tubeGeo.scale(1, 0.08, 1);
    const mesh = new THREE.Mesh(tubeGeo, foamMat);
    group.add(mesh);
  };
  buildBankFoam(-1);
  buildBankFoam(1);

  // 3. Highway Asphalt Road Following Terrain + Main Concrete Arch Bridge
  const asphaltTex = getAsphaltTextures(1, 1);
  const roadMat = new THREE.MeshStandardMaterial({
    map: asphaltTex.map,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.04,
    roughnessMap: asphaltTex.roughnessMap,
    roughness: 0.82,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  // Build segmented highway ribbon following bridge height seamlessly
  const roadWidth = HIGHWAY_HALF_WIDTH * 2;
  const xMin = -152;
  const xMax = 152;
  const roadSegs = 96;
  const roadGeo = new THREE.BufferGeometry();
  const rPos: number[] = [];
  const rUv: number[] = [];
  const rIdx: number[] = [];

  for (let i = 0; i <= roadSegs; i++) {
    const t = i / roadSegs;
    const x = THREE.MathUtils.lerp(xMin, xMax, t);
    const yLeft = getSurfaceHeight(x, HIGHWAY_Z - HIGHWAY_HALF_WIDTH) + 0.07;
    const yRight = getSurfaceHeight(x, HIGHWAY_Z + HIGHWAY_HALF_WIDTH) + 0.07;
    const yMid = getSurfaceHeight(x, HIGHWAY_Z) + 0.07;
    const y = Math.max(yLeft, yRight, yMid);
    // U runs across road width so asphalt markings match lane edges cleanly
    rPos.push(x, y, HIGHWAY_Z - roadWidth / 2);
    rUv.push(0, t * 18);
    rPos.push(x, y, HIGHWAY_Z + roadWidth / 2);
    rUv.push(1, t * 18);
    if (i < roadSegs) {
      const a = i * 2;
      rIdx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  roadGeo.setIndex(rIdx);
  roadGeo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Urban north-south feeder street near hotel/courthouse
  const urbanRoadGeo = new THREE.PlaneGeometry(7.2, 86);
  urbanRoadGeo.rotateX(-Math.PI / 2);
  const urbanRoadMat = roadMat.clone();
  const urbanTex = getAsphaltTextures(1, 7);
  urbanRoadMat.map = urbanTex.map;
  urbanRoadMat.bumpMap = urbanTex.bumpMap ?? null;
  urbanRoadMat.roughnessMap = urbanTex.roughnessMap ?? null;
  const urbanRoad = new THREE.Mesh(urbanRoadGeo, urbanRoadMat);
  urbanRoad.position.set(-46, 1.56, 8);
  urbanRoad.receiveShadow = true;
  group.add(urbanRoad);

  // Rural market footpath / brick lane (easterly)
  const bazaarLane = new THREE.Mesh(
    new THREE.PlaneGeometry(54, 4.6),
    new THREE.MeshStandardMaterial({ color: 0x9b7a5e, roughness: 0.96, metalness: 0.0 })
  );
  bazaarLane.rotation.x = -Math.PI / 2;
  bazaarLane.position.set(52, 1.52, 24);
  bazaarLane.receiveShadow = true;
  group.add(bazaarLane);

  // 4. Built-in Main Concrete Arch Bridge over River
  const concreteTex = getPlasterWallTextures('#c8c4b9', true, 4, 1);
  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex.map,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.05,
    roughness: 0.85,
    metalness: 0.05,
  });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.42, metalness: 0.65 });
  const riverAtRoad = getRiverCenterX(HIGHWAY_Z);
  const bridgeGroup = new THREE.Group();
  const halfSpan = 26;
  const deckSegs = 20;
  for (let i = 0; i < deckSegs; i++) {
    const x0 = riverAtRoad - halfSpan + (i / deckSegs) * halfSpan * 2;
    const x1 = riverAtRoad - halfSpan + ((i + 1) / deckSegs) * halfSpan * 2;
    const xm = (x0 + x1) * 0.5;
    const y0 = getBridgeHeight(x0, HIGHWAY_Z) ?? 1.5;
    const y1 = getBridgeHeight(x1, HIGHWAY_Z) ?? 1.5;
    const ym = (y0 + y1) * 0.5;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.sqrt(dx * dx + dy * dy);
    const angle = Math.atan2(dy, dx);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(len + 0.15, 0.85, roadWidth + 2.4), concreteMat);
    slab.position.set(xm, ym - 0.36, HIGHWAY_Z);
    slab.rotation.z = angle;
    slab.castShadow = true;
    slab.receiveShadow = true;
    bridgeGroup.add(slab);

    // Side concrete curbs + steel railings
    for (const side of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.48, 0.55), concreteMat);
      curb.position.set(xm, ym + 0.2, HIGHWAY_Z + side * (roadWidth / 2 + 0.85));
      curb.rotation.z = angle;
      curb.castShadow = true;
      bridgeGroup.add(curb);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.12, 0.12), railMat);
      rail.position.set(xm, ym + 1.05, HIGHWAY_Z + side * (roadWidth / 2 + 0.85));
      rail.rotation.z = angle;
      bridgeGroup.add(rail);

      const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.88, 0.18), railMat);
      post.position.set(xm, ym + 0.62, HIGHWAY_Z + side * (roadWidth / 2 + 0.85));
      bridgeGroup.add(post);
    }
  }

  // Bridge piers anchored firmly into riverbed
  for (const px of [-14, 0, 14]) {
    const pierX = riverAtRoad + px;
    const topY = (getBridgeHeight(pierX, HIGHWAY_Z) ?? 3) - 0.4;
    const pierH = topY + 3.5;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.9, pierH, roadWidth + 1.2), concreteMat);
    pier.position.set(pierX, topY - pierH / 2, HIGHWAY_Z);
    pier.castShadow = true;
    pier.receiveShadow = true;
    bridgeGroup.add(pier);

    // Decorative concrete arch rib beneath deck
    const archCap = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.7, roadWidth + 2.1), concreteMat);
    archCap.position.set(pierX, topY - 0.2, HIGHWAY_Z);
    bridgeGroup.add(archCap);
  }
  group.add(bridgeGroup);

  // 5. Small Canal Footbridge / Rickshaw Bridge at x = 44
  const canalBridgeX = 44;
  const canalZ = getCanalCenterZ(canalBridgeX);
  const cBridge = new THREE.Group();
  for (let i = 0; i < 10; i++) {
    const z0 = canalZ - 10.5 + (i / 10) * 21;
    const z1 = canalZ - 10.5 + ((i + 1) / 10) * 21;
    const zm = (z0 + z1) * 0.5;
    const y0 = getBridgeHeight(canalBridgeX, z0) ?? 1.5;
    const y1 = getBridgeHeight(canalBridgeX, z1) ?? 1.5;
    const ym = (y0 + y1) * 0.5;
    const dz = z1 - z0;
    const dy = y1 - y0;
    const len = Math.sqrt(dz * dz + dy * dy);
    const angle = Math.atan2(dy, dz);

    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.45, len + 0.1), concreteMat);
    plank.position.set(canalBridgeX, ym - 0.2, zm);
    plank.rotation.x = -angle;
    plank.castShadow = true;
    plank.receiveShadow = true;
    cBridge.add(plank);

    for (const side of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, len + 0.1), railMat);
      rail.position.set(canalBridgeX + side * 2.1, ym + 0.85, zm);
      rail.rotation.x = -angle;
      cBridge.add(rail);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.82, 0.14), railMat);
      post.position.set(canalBridgeX + side * 2.1, ym + 0.45, zm);
      cBridge.add(post);
    }
  }
  group.add(cBridge);

  // 6. InstancedMesh Bengal Trees (Mango/Banyan Canopy + Coconut Palms)
  const treeCoords: { x: number; z: number; scale: number; rot: number; palm: boolean }[] = [];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 240; i++) {
    const x = (rand() - 0.5) * 260;
    const z = (rand() - 0.5) * 220;
    if (isWaterAt(x, z)) continue;
    if (Math.abs(z - HIGHWAY_Z) < 12) continue;
    if (Math.abs(x - (-46)) < 8 && Math.abs(z) < 55) continue;
    // Keep hero plazas open for buildings & characters
    if (x > -44 && x < -22 && z > -24 && z < 36) continue;
    if (x > 22 && x < 64 && z > 12 && z < 38) continue;
    const h = getTerrainHeight(x, z);
    if (h < 0.75) continue;

    const nearRiver = Math.abs(x - getRiverCenterX(z)) < getRiverHalfWidth(z) + 12;
    treeCoords.push({
      x,
      z,
      scale: 0.75 + rand() * 0.65,
      rot: rand() * Math.PI * 2,
      palm: nearRiver && rand() > 0.32,
    });
  }

  const canopyTrees = treeCoords.filter((t) => !t.palm);
  const palmTrees = treeCoords.filter((t) => t.palm);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4028, roughness: 0.94, metalness: 0.0 });
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0x3b7a2c, roughness: 0.85, metalness: 0.0 });
  const foliageMeshes: THREE.InstancedMesh[] = [];

  if (canopyTrees.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.48, 3.8, 7);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, canopyTrees.length);
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;

    const crownGeo = new THREE.DodecahedronGeometry(2.6, 1);
    const crownInst = new THREE.InstancedMesh(crownGeo, canopyMat, canopyTrees.length);
    crownInst.castShadow = true;
    crownInst.receiveShadow = true;

    canopyTrees.forEach((t, i) => {
      const y = getTerrainHeight(t.x, t.z);
      dummy.position.set(t.x, y + 1.8 * t.scale, t.z);
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(t.x, y + 4.4 * t.scale, t.z);
      dummy.scale.set(t.scale * 1.15, t.scale * 0.85, t.scale * 1.1);
      dummy.updateMatrix();
      crownInst.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.27 + (rand() - 0.5) * 0.06, 0.45 + rand() * 0.15, 0.32 + rand() * 0.14);
      crownInst.setColorAt(i, tint);
    });
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    group.add(trunkInst, crownInst);
    foliageMeshes.push(crownInst);
  }

  if (palmTrees.length > 0) {
    const pTrunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 7.6, 6);
    const pTrunkInst = new THREE.InstancedMesh(pTrunkGeo, trunkMat, palmTrees.length);
    pTrunkInst.castShadow = true;

    const frondGeo = new THREE.ConeGeometry(2.9, 1.4, 7);
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x3b8034, roughness: 0.82, metalness: 0.0 });
    const frondInst = new THREE.InstancedMesh(frondGeo, frondMat, palmTrees.length);
    frondInst.castShadow = true;

    palmTrees.forEach((t, i) => {
      const y = getTerrainHeight(t.x, t.z);
      dummy.position.set(t.x, y + 3.6 * t.scale, t.z);
      dummy.rotation.set(0.08 * Math.sin(t.rot), t.rot, 0.08 * Math.cos(t.rot));
      dummy.scale.setScalar(t.scale);
      dummy.updateMatrix();
      pTrunkInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(
        t.x + Math.cos(t.rot) * 0.45 * t.scale,
        y + 7.4 * t.scale,
        t.z + Math.sin(t.rot) * 0.45 * t.scale
      );
      dummy.rotation.set(0, t.rot, 0);
      dummy.scale.set(t.scale, t.scale * 0.8, t.scale);
      dummy.updateMatrix();
      frondInst.setMatrixAt(i, dummy.matrix);

      tint.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.48, 0.35 + rand() * 0.12);
      frondInst.setColorAt(i, tint);
    });
    pTrunkInst.computeBoundingSphere();
    frondInst.computeBoundingSphere();
    group.add(pTrunkInst, frondInst);
    foliageMeshes.push(frondInst);
  }

  // 7. Instanced Lotus Pads in the Beel Wetland
  const lotusGeo = new THREE.CircleGeometry(0.9, 10);
  lotusGeo.rotateX(-Math.PI / 2);
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0x2f6e34, roughness: 0.72, side: THREE.DoubleSide });
  const lotusCount = 38;
  const lotusInst = new THREE.InstancedMesh(lotusGeo, lotusMat, lotusCount);
  for (let i = 0; i < lotusCount; i++) {
    const a = rand() * Math.PI * 2;
    const r = Math.sqrt(rand()) * 0.72;
    const lx = BEEL_CENTER_X + Math.cos(a) * BEEL_RX * r;
    const lz = BEEL_CENTER_Z + Math.sin(a) * BEEL_RZ * r;
    dummy.position.set(lx, WATER_LEVEL + 0.04, lz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.setScalar(0.55 + rand() * 0.8);
    dummy.updateMatrix();
    lotusInst.setMatrixAt(i, dummy.matrix);
  }
  lotusInst.computeBoundingSphere();
  group.add(lotusInst);

  // 8. Instanced Highway & Bridge Streetlamps (emissive at dusk/night)
  const lampPositions: [number, number, number][] = [];
  for (let x = -84; x <= 84; x += 24) {
    const zSide = HIGHWAY_Z - HIGHWAY_HALF_WIDTH - 1.05;
    lampPositions.push([x, getSurfaceHeight(x, zSide), zSide]);
    if (Math.abs(x - riverAtRoad) < 30) {
      const zOther = HIGHWAY_Z + HIGHWAY_HALF_WIDTH + 1.05;
      lampPositions.push([x, getSurfaceHeight(x, zOther), zOther]);
    }
  }
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x39414a, roughness: 0.5, metalness: 0.72 });
  const polesInst = new THREE.InstancedMesh(poleGeo, poleMat, lampPositions.length);
  polesInst.castShadow = true;

  const bulbGeo = new THREE.SphereGeometry(0.32, 8, 8);
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffb347,
    emissiveIntensity: 0.15,
    roughness: 0.2,
  });
  const streetLampBulbs = new THREE.InstancedMesh(bulbGeo, lampBulbMat, lampPositions.length);

  lampPositions.forEach(([lx, ly, lz], i) => {
    dummy.position.set(lx, ly + 3.1, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    polesInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx, ly + 6.2, lz + (lz < HIGHWAY_Z ? 0.45 : -0.45));
    dummy.updateMatrix();
    streetLampBulbs.setMatrixAt(i, dummy.matrix);
  });
  polesInst.computeBoundingSphere();
  streetLampBulbs.computeBoundingSphere();
  group.add(polesInst, streetLampBulbs);

  const update = (time: number, dt: number, nightFactor: number, seasonCfg: SeasonConfig) => {
    // Animate water normal scrolling for realistic river current
    waterNormal.offset.x = (time * 0.04) % 1;
    waterNormal.offset.y = (time * 0.075) % 1;
    waterMat.color.setHex(seasonCfg.waterTint);
    waterMat.normalScale.set(
      0.45 + seasonCfg.rain * 0.45,
      0.45 + seasonCfg.rain * 0.45
    );

    // Wet-surface PBR roughness shift during Monsoon rain
    const targetRoadRough = THREE.MathUtils.lerp(0.82, 0.22, seasonCfg.wetness);
    roadMat.roughness = THREE.MathUtils.damp(roadMat.roughness, targetRoadRough, 3.0, dt);
    roadMat.metalness = THREE.MathUtils.damp(roadMat.metalness, seasonCfg.wetness * 0.28, 3.0, dt);
    urbanRoadMat.roughness = roadMat.roughness;
    urbanRoadMat.metalness = roadMat.metalness;

    terrainMat.roughness = THREE.MathUtils.damp(
      terrainMat.roughness,
      THREE.MathUtils.lerp(0.92, 0.56, seasonCfg.wetness),
      2.5,
      dt
    );

    // Streetlamps glow warmly at dusk/night
    lampBulbMat.emissiveIntensity = 0.1 + nightFactor * 2.6;
  };

  const dispose = () => {
    group.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
        else m.material?.dispose();
      }
    });
  };

  return {
    group,
    waterMesh,
    waterNormal,
    terrainMat,
    roadMat,
    streetLampBulbs,
    lampBulbMat,
    foliageMeshes,
    update,
    dispose,
  };
}
