import * as THREE from 'three';
import {
  createContactShadowPlane,
  getBengaliSignTexture,
  getBrickWallTextures,
  getCorrugatedTinTextures,
  getPlasterWallTextures,
  getWindowGridTextures,
  getWoodPlankTextures,
} from '../core/textures';
import { BuildingType } from '../core/types';

export interface BuildingPresetMeta {
  type: BuildingType;
  label: string;
  bnLabel: string;
  category: 'Urban' | 'Shop' | 'Village' | 'Infrastructure';
  footprint: [number, number];
}

export const BUILDING_PRESETS: BuildingPresetMeta[] = [
  { type: 'tea_stall', label: 'Tea Stall (Tong)', bnLabel: 'চায়ের দোকান', category: 'Shop', footprint: [4.5, 3.6] },
  { type: 'mudikhana', label: 'Grocery (Mudikhana)', bnLabel: 'মুদিখানা', category: 'Shop', footprint: [6, 5] },
  { type: 'kacha_bazar', label: 'Wet Market (Bazar)', bnLabel: 'কাঁচা বাজার', category: 'Shop', footprint: [12, 7.5] },
  { type: 'salon', label: 'Barbershop / Salon', bnLabel: 'সেলুন', category: 'Shop', footprint: [5.5, 4.5] },
  { type: 'cosmetics', label: 'Cosmetics Shop', bnLabel: 'কসমেটিকস', category: 'Shop', footprint: [5.5, 4.5] },
  { type: 'hotel', label: 'Local Hotel', bnLabel: 'হোটেল', category: 'Urban', footprint: [11, 8.5] },
  { type: 'office', label: 'Office Tower', bnLabel: 'অফিস ভবন', category: 'Urban', footprint: [10, 9] },
  { type: 'courthouse', label: 'Courthouse (Adalat)', bnLabel: 'আদালত ভবন', category: 'Urban', footprint: [15, 10] },
  { type: 'mall', label: 'Shopping Mall', bnLabel: 'শপিং মল', category: 'Urban', footprint: [14, 10] },
  { type: 'village_house', label: 'Village House (Bari)', bnLabel: 'গ্রামের বাড়ি', category: 'Village', footprint: [7.5, 5.8] },
  { type: 'road_house', label: 'Roadside House', bnLabel: 'পাকা বাড়ি', category: 'Village', footprint: [8.5, 7] },
  { type: 'bridge', label: 'Arch Bridge', bnLabel: 'সেতু', category: 'Infrastructure', footprint: [16, 6] },
];

export interface BuildingInstance {
  group: THREE.Group;
  emissiveMaterials: THREE.MeshStandardMaterial[];
  updateNight: (nightFactor: number) => void;
}

function addSignboard(
  parent: THREE.Group,
  emissiveMats: THREE.MeshStandardMaterial[],
  bnText: string,
  enText: string,
  bg: string,
  fg: string,
  accent: string,
  w: number,
  h: number,
  x: number,
  y: number,
  z: number
): void {
  const tex = getBengaliSignTexture(bnText, enText, bg, fg, accent);
  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.25, h + 0.2, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x22272e, roughness: 0.5, metalness: 0.6 })
  );
  frame.position.set(x, y, z);
  frame.castShadow = true;
  parent.add(frame);

  const faceMat = new THREE.MeshStandardMaterial({
    map: tex.map,
    emissive: 0xffffff,
    emissiveMap: tex.emissiveMap,
    emissiveIntensity: 0.15,
    roughness: 0.35,
  });
  emissiveMats.push(faceMat);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
  face.position.set(x, y, z + 0.12);
  parent.add(face);
}

function addRooftopWaterTank(parent: THREE.Group, x: number, y: number, z: number): void {
  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.8, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x62676e, roughness: 0.88 })
  );
  stand.position.set(x, y + 0.4, z);
  parent.add(stand);

  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.65, 1.25, 12),
    new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.45, metalness: 0.1 })
  );
  tank.position.set(x, y + 1.4, z);
  tank.castShadow = true;
  parent.add(tank);
}

export function buildBuilding(type: BuildingType, accentHex?: string): BuildingInstance {
  const group = new THREE.Group();
  const emissiveMaterials: THREE.MeshStandardMaterial[] = [];

  const registerEmissive = (mat: THREE.MeshStandardMaterial) => {
    emissiveMaterials.push(mat);
    return mat;
  };

  if (type === 'tea_stall') {
    const wood = getWoodPlankTextures('#70482b', 2, 1);
    const tin = getCorrugatedTinTextures(accentHex || '#6e808a', true, 3, 2);
    const woodMat = new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bumpMap, bumpScale: 0.04, roughness: 0.88 });
    const tinMat = new THREE.MeshStandardMaterial({ map: tin.map, bumpMap: tin.bumpMap, bumpScale: 0.06, roughnessMap: tin.roughnessMap, roughness: 0.6, metalness: 0.45 });

    // Raised wooden plinth
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.25, 3.4), new THREE.MeshStandardMaterial({ color: 0x6f685a, roughness: 0.94 }));
    plinth.position.y = 0.125;
    plinth.receiveShadow = true;
    group.add(plinth);

    // Back & half side walls
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.5, 0.18), woodMat);
    backWall.position.set(0, 1.5, -1.45);
    backWall.castShadow = true;
    group.add(backWall);

    for (const side of [-1, 1]) {
      const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 2.8), woodMat);
      sWall.position.set(side * 2.0, 1.5, -0.1);
      sWall.castShadow = true;
      group.add(sWall);
    }

    // Sloped corrugated tin roof
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.14, 4.3), tinMat);
    roof.position.set(0, 2.88, 0.18);
    roof.rotation.x = 0.14;
    roof.castShadow = true;
    group.add(roof);

    // Serving counter + stove + tea kettle
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.95, 0.8), woodMat);
    counter.position.set(0, 0.72, 0.85);
    counter.castShadow = true;
    group.add(counter);

    const kettle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: 0xc2c8cf, roughness: 0.28, metalness: 0.86 })
    );
    kettle.position.set(-0.9, 1.38, 0.82);
    group.add(kettle);

    // Glass biscuit jars on counter
    for (let j = 0; j < 3; j++) {
      const jar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.28, 8),
        new THREE.MeshStandardMaterial({ color: j === 1 ? 0xd97706 : 0xe5e7eb, roughness: 0.2, transparent: true, opacity: 0.82 })
      );
      jar.position.set(0.35 + j * 0.36, 1.34, 0.82);
      group.add(jar);
    }

    // Wooden customer benches outside
    for (const bx of [-1.2, 1.2]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.45), woodMat);
      bench.position.set(bx, 0.46, 2.15);
      bench.castShadow = true;
      group.add(bench);
      const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.45, 0.38), woodMat);
      legL.position.set(bx - 0.65, 0.22, 2.15);
      const legR = legL.clone();
      legR.position.x = bx + 0.65;
      group.add(legL, legR);
    }

    // Warm hanging bulb
    const bulbMat = registerEmissive(
      new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffb347, emissiveIntensity: 0.65, roughness: 0.15 })
    );
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), bulbMat);
    bulb.position.set(0, 2.38, 0.9);
    group.add(bulb);

    addSignboard(group, emissiveMaterials, 'মামা চা স্টল', 'Tea Stall', '#0f4c3a', '#fef3c7', '#f59e0b', 3.4, 0.85, 0, 3.42, 1.55);
    group.add(createContactShadowPlane(2.8, 2.4, 0.42));
  } else if (type === 'mudikhana') {
    const wall = getPlasterWallTextures(accentHex || '#e0d5b8', true, 2, 1);
    const tin = getCorrugatedTinTextures('#4a6e7c', false, 3, 2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wall.map, bumpMap: wall.bumpMap, roughnessMap: wall.roughnessMap, bumpScale: 0.04, roughness: 0.85 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.3, 5.2), new THREE.MeshStandardMaterial({ color: 0x76746c, roughness: 0.92 }));
    plinth.position.y = 0.15;
    plinth.receiveShadow = true;
    group.add(plinth);

    const body = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.4, 4.4), wallMat);
    body.position.set(0, 2.0, -0.2);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(6.0, 0.14, 1.8),
      new THREE.MeshStandardMaterial({ map: tin.map, bumpMap: tin.bumpMap, roughnessMap: tin.roughnessMap, roughness: 0.55, metalness: 0.42 })
    );
    awning.position.set(0, 3.05, 2.7);
    awning.rotation.x = 0.24;
    awning.castShadow = true;
    group.add(awning);

    // Rice & pulse sacks outside entrance
    const sackColors = [0xc2a87d, 0xb09369, 0xd1ba92];
    for (let i = 0; i < 4; i++) {
      const sack = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.34, 0.68, 8),
        new THREE.MeshStandardMaterial({ color: sackColors[i % 3], roughness: 0.95 })
      );
      sack.position.set(-2.0 + i * 0.68, 0.62, 2.25);
      sack.castShadow = true;
      group.add(sack);
    }

    // Shop interior lit opening
    const shopFront = registerEmissive(
      new THREE.MeshStandardMaterial({ color: 0x3b2f23, emissive: 0xd99b43, emissiveIntensity: 0.22, roughness: 0.5 })
    );
    const opening = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.35, 0.12), shopFront);
    opening.position.set(0, 1.48, 2.02);
    group.add(opening);

    const counter = new THREE.Mesh(
      new THREE.BoxGeometry(4.2, 0.95, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x6b452a, roughness: 0.85 })
    );
    counter.position.set(0, 0.78, 2.22);
    group.add(counter);

    addSignboard(group, emissiveMaterials, 'বিসমিল্লাহ মুদিখানা', 'Grocery Store', '#1e3a8a', '#ffffff', '#facc15', 4.8, 1.05, 0, 4.1, 2.1);
    group.add(createContactShadowPlane(3.6, 3.2, 0.45));
  } else if (type === 'kacha_bazar') {
    const tin = getCorrugatedTinTextures(accentHex || '#5f7480', true, 6, 3);
    const tinMat = new THREE.MeshStandardMaterial({ map: tin.map, bumpMap: tin.bumpMap, roughnessMap: tin.roughnessMap, roughness: 0.58, metalness: 0.48 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x454f59, roughness: 0.42, metalness: 0.7 });

    const floor = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.3, 7.6), new THREE.MeshStandardMaterial({ color: 0x7c7a72, roughness: 0.9 }));
    floor.position.y = 0.15;
    floor.receiveShadow = true;
    group.add(floor);

    for (const px of [-5.2, 0, 5.2]) {
      for (const pz of [-3.1, 3.1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 4.2, 6), steelMat);
        post.position.set(px, 2.2, pz);
        post.castShadow = true;
        group.add(post);
      }
    }

    // Gable tin roof
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(13.0, 0.16, 4.6), tinMat);
      slope.position.set(0, 4.75, side * 1.9);
      slope.rotation.x = side * 0.28;
      slope.castShadow = true;
      group.add(slope);
    }

    // Produce crates (vivid green, red, orange vegetables)
    const crateColors = [0x3d8c40, 0xc83e2b, 0xe08e26, 0x8f429c, 0xd4b92a];
    for (let i = 0; i < 6; i++) {
      const table = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.85, 1.3),
        new THREE.MeshStandardMaterial({ color: 0x6c4c2f, roughness: 0.9 })
      );
      table.position.set(-4.3 + i * 1.72, 0.72, 1.2);
      table.castShadow = true;
      group.add(table);

      const produce = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.34, 0.95),
        new THREE.MeshStandardMaterial({ color: crateColors[i % crateColors.length], roughness: 0.78 })
      );
      produce.position.set(-4.3 + i * 1.72, 1.32, 1.2);
      group.add(produce);
    }

    addSignboard(group, emissiveMaterials, 'কাঁচা বাজার', 'Fresh Wet Market', '#14532d', '#fef9c3', '#22c55e', 5.8, 1.15, 0, 5.2, 3.6);
    group.add(createContactShadowPlane(6.8, 4.4, 0.45));
  } else if (type === 'salon') {
    const wall = getPlasterWallTextures(accentHex || '#eceef2', false, 2, 1);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 3.6, 4.2),
      new THREE.MeshStandardMaterial({ map: wall.map, roughness: 0.78 })
    );
    body.position.y = 1.8;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const glassMat = registerEmissive(
      new THREE.MeshPhysicalMaterial({ color: 0x8ec5fc, emissive: 0x99f6e4, emissiveIntensity: 0.22, roughness: 0.08, metalness: 0.15, clearcoat: 1 })
    );
    const glass = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.3, 0.12), glassMat);
    glass.position.set(0, 1.45, 2.12);
    group.add(glass);

    // Classic spinning-style barber pole accent
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 1.1, 10),
      new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.25, metalness: 0.35 })
    );
    pole.position.set(2.3, 1.85, 2.24);
    group.add(pole);

    addSignboard(group, emissiveMaterials, 'জেন্টস সেলুন', 'Salon & Care', '#0e7490', '#ffffff', '#67e8f9', 4.4, 0.95, 0, 4.05, 2.15);
    group.add(createContactShadowPlane(3.2, 2.8, 0.4));
  } else if (type === 'cosmetics') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 3.8, 4.2),
      new THREE.MeshStandardMaterial({ color: accentHex || '#f5dce6', roughness: 0.72 })
    );
    body.position.y = 1.9;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const showcaseMat = registerEmissive(
      new THREE.MeshPhysicalMaterial({ color: 0xf9a8d4, emissive: 0xf472b6, emissiveIntensity: 0.3, roughness: 0.12, clearcoat: 1 })
    );
    const showcase = new THREE.Mesh(new THREE.BoxGeometry(4.1, 2.4, 0.14), showcaseMat);
    showcase.position.set(0, 1.45, 2.12);
    group.add(showcase);

    addSignboard(group, emissiveMaterials, 'রূপকথা কসমেটিকস', 'Cosmetics Store', '#831843', '#fdf2f8', '#f9a8d4', 4.6, 0.98, 0, 4.15, 2.15);
    group.add(createContactShadowPlane(3.2, 2.8, 0.4));
  } else if (type === 'hotel') {
    const plaster = getPlasterWallTextures(accentHex || '#d9c5a3', true, 3, 2);
    const wins = getWindowGridTextures(5, 4, 0.78);
    const bodyMat = new THREE.MeshStandardMaterial({ map: plaster.map, bumpMap: plaster.bumpMap, roughnessMap: plaster.roughnessMap, bumpScale: 0.04, roughness: 0.85 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(10.6, 11.2, 8.2), bodyMat);
    body.position.y = 5.6;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const winMat = registerEmissive(
      new THREE.MeshStandardMaterial({
        map: wins.map,
        emissive: 0xffffff,
        emissiveMap: wins.emissiveMap,
        emissiveIntensity: 0.15,
        roughnessMap: wins.roughnessMap,
        roughness: 0.5,
      })
    );
    const winFront = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 7.8), winMat);
    winFront.position.set(0, 6.8, 4.13);
    group.add(winFront);
    const winBack = winFront.clone();
    winBack.position.z = -4.13;
    winBack.rotation.y = Math.PI;
    group.add(winBack);

    // Grand entrance canopy & steps
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.45, 2.6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.5 })
    );
    canopy.position.set(0, 3.1, 5.1);
    canopy.castShadow = true;
    group.add(canopy);

    const parapet = new THREE.Mesh(
      new THREE.BoxGeometry(11.0, 0.85, 8.6),
      new THREE.MeshStandardMaterial({ color: 0xbda786, roughness: 0.88 })
    );
    parapet.position.y = 11.6;
    group.add(parapet);

    addRooftopWaterTank(group, 2.6, 11.2, -1.6);
    addSignboard(group, emissiveMaterials, 'পদ্মা আবাসিক হোটেল', 'Padma Hotel', '#7c2d12', '#fef3c7', '#fbbf24', 6.8, 1.35, 0, 12.1, 4.28);
    group.add(createContactShadowPlane(6.6, 5.4, 0.48));
  } else if (type === 'office') {
    const wins = getWindowGridTextures(5, 6, 0.65);
    const concrete = getPlasterWallTextures(accentHex || '#cbd5e1', false, 2, 3);
    const frameMat = new THREE.MeshStandardMaterial({ map: concrete.map, roughness: 0.72, metalness: 0.12 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(9.6, 15.6, 8.4), frameMat);
    body.position.y = 7.8;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const glassWallMat = registerEmissive(
      new THREE.MeshPhysicalMaterial({
        map: wins.map,
        emissive: 0xffffff,
        emissiveMap: wins.emissiveMap,
        emissiveIntensity: 0.2,
        roughness: 0.18,
        metalness: 0.35,
        clearcoat: 0.8,
      })
    );
    for (const faceZ of [-4.22, 4.22]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 13.8), glassWallMat);
      f.position.set(0, 8.1, faceZ);
      if (faceZ < 0) f.rotation.y = Math.PI;
      group.add(f);
    }

    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(10.2, 0.9, 9.0),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.5 })
    );
    crown.position.y = 16.0;
    group.add(crown);

    addRooftopWaterTank(group, -2.4, 15.6, -1.6);
    addSignboard(group, emissiveMaterials, 'বাণিজ্যিক অফিস', 'Office Complex', '#0f172a', '#f8fafc', '#38bdf8', 6.4, 1.25, 0, 16.6, 4.4);
    group.add(createContactShadowPlane(6.0, 5.2, 0.5));
  } else if (type === 'courthouse') {
    const brick = getBrickWallTextures('#a65440', '#dfd2be', 3, 2);
    const plaster = getPlasterWallTextures('#e8e0cf', false, 2, 1);
    const brickMat = new THREE.MeshStandardMaterial({ map: brick.map, bumpMap: brick.bumpMap, roughnessMap: brick.roughnessMap, bumpScale: 0.05, roughness: 0.86 });
    const whiteMat = new THREE.MeshStandardMaterial({ map: plaster.map, roughness: 0.78 });

    // Grand stepped base
    const base = new THREE.Mesh(new THREE.BoxGeometry(15.2, 1.0, 10.6), whiteMat);
    base.position.y = 0.5;
    base.receiveShadow = true;
    base.castShadow = true;
    group.add(base);

    const body = new THREE.Mesh(new THREE.BoxGeometry(13.6, 7.2, 8.4), brickMat);
    body.position.set(0, 4.6, -0.4);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    // Classical court columns
    for (let i = -3; i <= 3; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.4, 10), whiteMat);
      col.position.set(i * 1.9, 4.2, 4.2);
      col.castShadow = true;
      group.add(col);
    }

    // Triangular pediment roof front
    const portico = new THREE.Mesh(new THREE.BoxGeometry(14.0, 0.9, 2.2), whiteMat);
    portico.position.set(0, 7.8, 3.8);
    group.add(portico);

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
      whiteMat
    );
    dome.position.set(0, 8.2, -0.4);
    dome.castShadow = true;
    group.add(dome);

    // Flagpole with Bangladesh flag
    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.08, 5.2, 6),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 })
    );
    flagPole.position.set(0, 12.6, -0.4);
    group.add(flagPole);

    const flagGreen = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 1.15, 0.05),
      new THREE.MeshStandardMaterial({ color: 0x006a4e, roughness: 0.85 })
    );
    flagGreen.position.set(0.95, 14.5, -0.4);
    group.add(flagGreen);
    const flagRed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.35, 0.07, 16),
      new THREE.MeshStandardMaterial({ color: 0xf42a41, roughness: 0.85 })
    );
    flagRed.rotation.x = Math.PI / 2;
    flagRed.position.set(0.88, 14.5, -0.4);
    group.add(flagRed);

    addSignboard(group, emissiveMaterials, 'জেলা জজ আদালত', 'District Courthouse', '#7f1d1d', '#fef3c7', '#fbbf24', 7.2, 1.25, 0, 8.5, 4.78);
    group.add(createContactShadowPlane(8.6, 6.2, 0.5));
  } else if (type === 'mall') {
    const facade = getPlasterWallTextures(accentHex || '#e2e8f0', false, 2, 2);
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(13.6, 9.2, 9.6),
      new THREE.MeshStandardMaterial({ map: facade.map, roughness: 0.65, metalness: 0.1 })
    );
    body.position.y = 4.6;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const atriumMat = registerEmissive(
      new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.28, roughness: 0.08, metalness: 0.4, clearcoat: 1 })
    );
    const atrium = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.8, 0.35), atriumMat);
    atrium.position.set(0, 3.8, 4.85);
    group.add(atrium);

    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.32, metalness: 0.62 });
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(14.1, 0.65, 10.1), trimMat);
    topBand.position.y = 9.35;
    group.add(topBand);

    addSignboard(group, emissiveMaterials, 'যমুনা শপিং মল', 'Shopping Mall', '#1e1b4b', '#fef3c7', '#f59e0b', 7.8, 1.45, 0, 10.1, 4.92);
    group.add(createContactShadowPlane(8.0, 5.8, 0.48));
  } else if (type === 'village_house') {
    const wall = getPlasterWallTextures(accentHex || '#d9c9ab', true, 2, 1);
    const tin = getCorrugatedTinTextures('#6c7f8c', true, 4, 2);
    const wallMat = new THREE.MeshStandardMaterial({ map: wall.map, bumpMap: wall.bumpMap, roughness: 0.9 });
    const tinMat = new THREE.MeshStandardMaterial({ map: tin.map, bumpMap: tin.bumpMap, roughnessMap: tin.roughnessMap, roughness: 0.56, metalness: 0.45 });

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.55, 5.8), new THREE.MeshStandardMaterial({ color: 0x8b765b, roughness: 0.95 }));
    plinth.position.y = 0.275;
    plinth.receiveShadow = true;
    group.add(plinth);

    const room = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.8, 3.8), wallMat);
    room.position.set(0, 1.95, -0.5);
    room.castShadow = true;
    room.receiveShadow = true;
    group.add(room);

    // Classic Bengal dochala / pitched tin roof
    for (const side of [-1, 1]) {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.14, 3.1), tinMat);
      slope.position.set(0, 3.72, side * 1.15 - 0.1);
      slope.rotation.x = side * 0.42;
      slope.castShadow = true;
      group.add(slope);
    }

    // Bamboo verandah posts
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x8f7748, roughness: 0.88 });
    for (const vx of [-2.8, -0.9, 0.9, 2.8]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.65, 6), bambooMat);
      post.position.set(vx, 1.85, 2.25);
      post.castShadow = true;
      group.add(post);
    }

    // Wooden door
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.14), new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.85 }));
    door.position.set(0, 1.55, 1.44);
    group.add(door);

    const winMat = registerEmissive(
      new THREE.MeshStandardMaterial({ color: 0x3b4852, emissive: 0xffc970, emissiveIntensity: 0.25, roughness: 0.35 })
    );
    for (const wx of [-1.85, 1.85]) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.85, 0.12), winMat);
      w.position.set(wx, 2.1, 1.44);
      group.add(w);
    }

    group.add(createContactShadowPlane(4.4, 3.6, 0.44));
  } else if (type === 'road_house') {
    const brick = getBrickWallTextures(accentHex || '#b0644a', '#d8cec0', 3, 2);
    const wins = getWindowGridTextures(3, 2, 0.7);
    const wallMat = new THREE.MeshStandardMaterial({ map: brick.map, bumpMap: brick.bumpMap, roughness: 0.86 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(8.2, 6.4, 6.8), wallMat);
    body.position.y = 3.2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const winMat = registerEmissive(
      new THREE.MeshStandardMaterial({ map: wins.map, emissive: 0xffffff, emissiveMap: wins.emissiveMap, emissiveIntensity: 0.2, roughness: 0.4 })
    );
    const winFace = new THREE.Mesh(new THREE.PlaneGeometry(7.0, 4.8), winMat);
    winFace.position.set(0, 3.3, 3.43);
    group.add(winFace);

    const slab = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.4, 7.2), new THREE.MeshStandardMaterial({ color: 0xbdb9b0, roughness: 0.85 }));
    slab.position.y = 6.5;
    group.add(slab);

    const balcony = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.8, 1.1), new THREE.MeshStandardMaterial({ color: 0xd0c9bc, roughness: 0.82 }));
    balcony.position.set(0, 3.65, 3.9);
    group.add(balcony);

    addRooftopWaterTank(group, 1.8, 6.4, -1.2);
    group.add(createContactShadowPlane(4.8, 4.0, 0.46));
  } else {
    // Placeable Arch Bridge preset
    const cMat = new THREE.MeshStandardMaterial({ color: 0xc2beb3, roughness: 0.86 });
    const rMat = new THREE.MeshStandardMaterial({ color: 0x3b4450, roughness: 0.45, metalness: 0.65 });
    for (let i = 0; i < 8; i++) {
      const t0 = -1 + (i / 8) * 2;
      const t1 = -1 + ((i + 1) / 8) * 2;
      const tm = (t0 + t1) * 0.5;
      const x = tm * 7.5;
      const y = Math.cos(tm * Math.PI * 0.5) * 2.4 + 0.35;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.5, 5.2), cMat);
      slab.position.set(x, y, 0);
      slab.rotation.z = -Math.sin(tm * Math.PI * 0.5) * 0.35;
      slab.castShadow = true;
      slab.receiveShadow = true;
      group.add(slab);
      for (const s of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.12), rMat);
        rail.position.set(x, y + 0.9, s * 2.4);
        rail.rotation.z = slab.rotation.z;
        group.add(rail);
      }
    }
  }

  return {
    group,
    emissiveMaterials,
    updateNight: (nightFactor: number) => {
      for (const mat of emissiveMaterials) {
        mat.emissiveIntensity = 0.12 + nightFactor * 1.45;
      }
    },
  };
}

export function createGhostPreview(type: BuildingType): THREE.Group {
  const built = buildBuilding(type);
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  built.group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.material = ghostMat;
      m.castShadow = false;
      m.receiveShadow = false;
    }
  });
  built.group.userData.ghostMaterial = ghostMat;
  return built.group;
}
