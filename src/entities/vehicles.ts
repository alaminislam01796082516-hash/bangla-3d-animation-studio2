import * as THREE from 'three';
import { createContactShadowPlane, getWoodPlankTextures } from '../core/textures';
import { VehicleType } from '../core/types';

export interface VehicleMeta {
  type: VehicleType;
  label: string;
  bnLabel: string;
  domain: 'land' | 'water' | 'air';
  defaultSpeed: number;
}

export const VEHICLE_PRESETS: VehicleMeta[] = [
  { type: 'rickshaw', label: 'Rickshaw', bnLabel: 'রিকশা', domain: 'land', defaultSpeed: 5.0 },
  { type: 'bus', label: 'City Bus', bnLabel: 'বাস', domain: 'land', defaultSpeed: 11.5 },
  { type: 'truck', label: 'Cargo Truck', bnLabel: 'ট্রাক', domain: 'land', defaultSpeed: 9.0 },
  { type: 'car', label: 'Private Car', bnLabel: 'প্রাইভেট কার', domain: 'land', defaultSpeed: 13.0 },
  { type: 'motorcycle', label: 'Motorcycle', bnLabel: 'মোটরসাইকেল', domain: 'land', defaultSpeed: 12.0 },
  { type: 'nouka', label: 'Wooden Boat', bnLabel: 'নৌকা', domain: 'water', defaultSpeed: 3.8 },
  { type: 'steamer', label: 'River Steamer', bnLabel: 'স্টিমার', domain: 'water', defaultSpeed: 5.5 },
  { type: 'airplane', label: 'Airplane', bnLabel: 'বিমান', domain: 'air', defaultSpeed: 24.0 },
  { type: 'helicopter', label: 'Helicopter', bnLabel: 'হেলিকপ্টার', domain: 'air', defaultSpeed: 15.0 },
];

export interface VehicleInstance {
  group: THREE.Group;
  type: VehicleType;
  domain: 'land' | 'water' | 'air';
  wheels: THREE.Object3D[];
  rotors: { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[];
  headlights: THREE.MeshStandardMaterial[];
  wakeMesh?: THREE.Mesh;
  updateVisuals: (time: number, dt: number, speed: number, nightFactor: number) => void;
}

function makeWheel(radius: number, width: number): THREE.Group {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, width, 16),
    new THREE.MeshStandardMaterial({ color: 0x1b1e23, roughness: 0.9, metalness: 0.05 })
  );
  tire.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  g.add(tire);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.03, 10),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 })
  );
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  return g;
}

export function buildVehicle(type: VehicleType, customColor?: string): VehicleInstance {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const rotors: { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; speed: number }[] = [];
  const headlights: THREE.MeshStandardMaterial[] = [];
  let wakeMesh: THREE.Mesh | undefined;
  let domain: 'land' | 'water' | 'air' = 'land';

  const makeLightMat = () => {
    const m = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffd166,
      emissiveIntensity: 0.35,
      roughness: 0.12,
    });
    headlights.push(m);
    return m;
  };

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b637c,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.72,
  });

  if (type === 'rickshaw') {
    const hoodColor = customColor || '#d9264f';
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.42, metalness: 0.55 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: hoodColor, roughness: 0.55, metalness: 0.15 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.85 });

    // Passenger deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 1.3), frameMat);
    deck.position.set(-0.35, 0.48, 0);
    deck.castShadow = true;
    group.add(deck);

    // Seat bench
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 1.1), seatMat);
    seat.position.set(-0.62, 0.72, 0);
    group.add(seat);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.58, 1.1), seatMat);
    backrest.position.set(-0.92, 1.05, 0);
    group.add(backrest);

    // Curved iconic Dhaka rickshaw canopy hood
    const hood = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 1.18, 10, 1, false, 0, Math.PI),
      hoodMat
    );
    hood.rotation.x = Math.PI / 2;
    hood.rotation.z = Math.PI / 2;
    hood.position.set(-0.55, 1.38, 0);
    hood.castShadow = true;
    group.add(hood);

    // Yellow trim bar
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.1, 1.24),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 })
    );
    trim.position.set(-0.55, 2.02, 0);
    group.add(trim);

    // Front cycle fork & handlebar
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), frameMat);
    stem.position.set(0.85, 0.85, 0);
    stem.rotation.z = 0.25;
    group.add(stem);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.72), new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.25 }));
    bar.position.set(0.75, 1.25, 0);
    group.add(bar);

    const riderSeat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.2), seatMat);
    riderSeat.position.set(0.26, 0.98, 0);
    group.add(riderSeat);

    const wF = makeWheel(0.42, 0.08);
    wF.position.set(0.95, 0.42, 0);
    const wBL = makeWheel(0.45, 0.08);
    wBL.position.set(-0.62, 0.45, 0.62);
    const wBR = makeWheel(0.45, 0.08);
    wBR.position.set(-0.62, 0.45, -0.62);
    wheels.push(wF, wBL, wBR);
    group.add(wF, wBL, wBR);
    group.add(createContactShadowPlane(1.45, 0.95, 0.4));
  } else if (type === 'bus') {
    const bodyColor = customColor || '#15803d';
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: bodyColor, roughness: 0.35, metalness: 0.22, clearcoat: 0.7 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.38 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(8.6, 2.3, 2.55), bodyMat);
    chassis.position.set(0, 1.75, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(8.68, 0.36, 2.6), stripeMat);
    stripe.position.set(0, 1.25, 0);
    group.add(stripe);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(8.3, 0.24, 2.42), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55 }));
    roof.position.set(0, 2.98, 0);
    group.add(roof);

    // Side & front windows
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.95, 2.6), glassMat);
    sideGlass.position.set(0.15, 2.15, 0);
    group.add(sideGlass);

    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 2.25), glassMat);
    frontGlass.position.set(4.32, 2.05, 0);
    group.add(frontGlass);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 2.6), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.4 }));
    bumper.position.set(4.36, 0.72, 0);
    group.add(bumper);

    const lightMat = makeLightMat();
    for (const lz of [-0.88, 0.88]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.38), lightMat);
      hl.position.set(4.32, 0.98, lz);
      group.add(hl);
    }

    for (const wx of [-2.85, 2.55]) {
      for (const wz of [-1.24, 1.24]) {
        const w = makeWheel(0.56, 0.34);
        w.position.set(wx, 0.56, wz);
        wheels.push(w);
        group.add(w);
      }
    }
    group.add(createContactShadowPlane(4.8, 1.75, 0.5));
  } else if (type === 'truck') {
    const cabMat = new THREE.MeshPhysicalMaterial({ color: customColor || '#dc2626', roughness: 0.35, metalness: 0.28, clearcoat: 0.65 });
    const bedMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.68 });
    const tarpMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.86 });

    const frame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.36, 2.3), new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6, metalness: 0.6 }));
    frame.position.set(0, 0.86, 0);
    group.add(frame);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.15, 2.32), cabMat);
    cab.position.set(2.45, 2.08, 0);
    cab.castShadow = true;
    group.add(cab);

    const windShield = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.95, 2.0), glassMat);
    windShield.position.set(3.52, 2.35, 0);
    group.add(windShield);

    const cargo = new THREE.Mesh(new THREE.BoxGeometry(4.7, 1.35, 2.42), bedMat);
    cargo.position.set(-1.15, 1.72, 0);
    cargo.castShadow = true;
    group.add(cargo);

    const tarp = new THREE.Mesh(new THREE.BoxGeometry(4.62, 1.1, 2.32), tarpMat);
    tarp.position.set(-1.15, 2.85, 0);
    tarp.castShadow = true;
    group.add(tarp);

    const lightMat = makeLightMat();
    for (const lz of [-0.78, 0.78]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.32), lightMat);
      hl.position.set(3.54, 1.28, lz);
      group.add(hl);
    }

    for (const wx of [-2.45, -1.05, 2.45]) {
      for (const wz of [-1.14, 1.14]) {
        const w = makeWheel(0.54, 0.32);
        w.position.set(wx, 0.54, wz);
        wheels.push(w);
        group.add(w);
      }
    }
    group.add(createContactShadowPlane(4.1, 1.65, 0.48));
  } else if (type === 'car') {
    const paint = new THREE.MeshPhysicalMaterial({
      color: customColor || '#e2e8f0',
      roughness: 0.22,
      metalness: 0.58,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const lower = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.74, 1.92), paint);
    lower.position.set(0, 0.76, 0);
    lower.castShadow = true;
    group.add(lower);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.68, 1.72), paint);
    cabin.position.set(-0.22, 1.42, 0);
    cabin.castShadow = true;
    group.add(cabin);

    const windows = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.5, 1.78), glassMat);
    windows.position.set(-0.22, 1.4, 0);
    group.add(windows);

    const lightMat = makeLightMat();
    for (const lz of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.34), lightMat);
      hl.position.set(2.22, 0.84, lz);
      group.add(hl);
    }

    for (const wx of [-1.38, 1.38]) {
      for (const wz of [-0.95, 0.95]) {
        const w = makeWheel(0.38, 0.24);
        w.position.set(wx, 0.38, wz);
        wheels.push(w);
        group.add(w);
      }
    }
    group.add(createContactShadowPlane(2.6, 1.3, 0.44));
  } else if (type === 'motorcycle') {
    const paint = new THREE.MeshPhysicalMaterial({ color: customColor || '#ea580c', roughness: 0.26, metalness: 0.55, clearcoat: 0.8 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.65, metalness: 0.5 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 0.36), paint);
    body.position.set(0, 0.78, 0);
    body.castShadow = true;
    group.add(body);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.32), new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }));
    seat.position.set(-0.32, 0.98, 0);
    group.add(seat);

    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 6), dark);
    fork.position.set(0.68, 0.82, 0);
    fork.rotation.z = 0.28;
    group.add(fork);

    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.76), dark);
    bar.position.set(0.55, 1.2, 0);
    group.add(bar);

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), makeLightMat());
    hl.position.set(0.84, 1.0, 0);
    group.add(hl);

    const wF = makeWheel(0.36, 0.14);
    wF.position.set(0.76, 0.36, 0);
    const wR = makeWheel(0.36, 0.16);
    wR.position.set(-0.74, 0.36, 0);
    wheels.push(wF, wR);
    group.add(wF, wR);
    group.add(createContactShadowPlane(1.3, 0.65, 0.38));
  } else if (type === 'nouka') {
    domain = 'water';
    const wood = getWoodPlankTextures(customColor || '#5e3a20', 2, 1);
    const hullMat = new THREE.MeshStandardMaterial({ map: wood.map, bumpMap: wood.bumpMap, bumpScale: 0.05, roughness: 0.86 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0xa6895b, roughness: 0.95 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.62, 1.55), hullMat);
    hull.position.y = 0.22;
    hull.castShadow = true;
    group.add(hull);

    // Pointed upturned bow & stern
    for (const dir of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.8, 4), hullMat);
      tip.rotation.z = dir * -Math.PI * 0.44;
      tip.scale.set(0.55, 1, 1.1);
      tip.position.set(dir * 3.25, 0.56, 0);
      tip.castShadow = true;
      group.add(tip);
    }

    // Bamboo chhoi (arched canopy)
    const chhoi = new THREE.Mesh(
      new THREE.CylinderGeometry(0.82, 0.82, 2.35, 10, 1, false, 0, Math.PI),
      canopyMat
    );
    chhoi.rotation.x = Math.PI / 2;
    chhoi.rotation.z = Math.PI / 2;
    chhoi.position.set(-0.2, 0.58, 0);
    chhoi.castShadow = true;
    group.add(chhoi);

    wakeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 2.4),
      new THREE.MeshBasicMaterial({ color: 0xe6f4f8, transparent: true, opacity: 0.25, depthWrite: false })
    );
    wakeMesh.rotation.x = -Math.PI / 2;
    wakeMesh.position.set(-3.4, 0.08, 0);
    group.add(wakeMesh);
  } else if (type === 'steamer') {
    domain = 'water';
    const whiteMat = new THREE.MeshStandardMaterial({ color: customColor || '#f1f5f9', roughness: 0.48, metalness: 0.08 });
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.58, metalness: 0.28 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });

    const hull = new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.8, 4.4), hullMat);
    hull.position.y = 0.65;
    hull.castShadow = true;
    group.add(hull);

    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.2, 4), hullMat);
    bow.rotation.z = -Math.PI / 2;
    bow.scale.set(0.7, 1, 1.15);
    bow.position.set(9.4, 0.68, 0);
    group.add(bow);

    const deck1 = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.2, 3.8), whiteMat);
    deck1.position.set(-0.6, 2.55, 0);
    deck1.castShadow = true;
    group.add(deck1);

    const deck2 = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.9, 3.3), whiteMat);
    deck2.position.set(-0.4, 4.55, 0);
    deck2.castShadow = true;
    group.add(deck2);

    const wheelhouse = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.6, 2.6), whiteMat);
    wheelhouse.position.set(2.8, 6.2, 0);
    group.add(wheelhouse);

    const band = new THREE.Mesh(new THREE.BoxGeometry(12.4, 0.35, 3.92), trimMat);
    band.position.set(-0.6, 3.65, 0);
    group.add(band);

    // Classic smokestack
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 2.6, 12), trimMat);
    stack.position.set(-2.4, 6.75, 0);
    stack.castShadow = true;
    group.add(stack);

    // Side cabin glowing lights
    const winStripMat = makeLightMat();
    for (const s of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.55, 0.12), winStripMat);
      strip.position.set(-0.5, 2.65, s * 1.92);
      group.add(strip);
    }

    wakeMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11.0, 5.4),
      new THREE.MeshBasicMaterial({ color: 0xe6f4f8, transparent: true, opacity: 0.32, depthWrite: false })
    );
    wakeMesh.rotation.x = -Math.PI / 2;
    wakeMesh.position.set(-11.2, 0.1, 0);
    group.add(wakeMesh);
  } else if (type === 'airplane') {
    domain = 'air';
    const whiteMat = new THREE.MeshPhysicalMaterial({ color: customColor || '#f8fafc', roughness: 0.25, metalness: 0.45, clearcoat: 0.85 });
    const tailMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.35, metalness: 0.3 });

    const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.68, 9.6, 14), whiteMat);
    fuselage.rotation.z = Math.PI / 2;
    fuselage.castShadow = true;
    group.add(fuselage);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 12), whiteMat);
    nose.scale.set(1.5, 1, 1);
    nose.position.x = 4.8;
    group.add(nose);

    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 11.4), whiteMat);
    wings.position.set(0.3, -0.1, 0);
    wings.castShadow = true;
    group.add(wings);

    const hTail = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.14, 4.0), whiteMat);
    hTail.position.set(-4.1, 0.18, 0);
    group.add(hTail);

    const vTail = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.18), tailMat);
    vTail.position.set(-4.1, 1.25, 0);
    group.add(vTail);

    // Wing-mounted props
    const propMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
    for (const side of [-2.8, 2.8]) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.5, 10), tailMat);
      pod.rotation.z = Math.PI / 2;
      pod.position.set(1.0, -0.32, side);
      group.add(pod);

      const prop = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.5, 0.16), propMat);
      prop.position.set(1.82, -0.32, side);
      rotors.push({ obj: prop, axis: 'x', speed: 28 });
      group.add(prop);
    }
    makeLightMat();
  } else {
    // Helicopter
    domain = 'air';
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: customColor || '#1d4ed8', roughness: 0.28, metalness: 0.4, clearcoat: 0.9 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.65 });

    const pod = new THREE.Mesh(new THREE.SphereGeometry(1.35, 14, 12), bodyMat);
    pod.scale.set(1.45, 0.92, 0.95);
    pod.position.set(0.3, 1.35, 0);
    pod.castShadow = true;
    group.add(pod);

    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 10), glassMat);
    cockpit.scale.set(1.15, 0.78, 0.88);
    cockpit.position.set(1.1, 1.48, 0);
    group.add(cockpit);

    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.44, 4.6, 8), bodyMat);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(-2.9, 1.48, 0);
    boom.castShadow = true;
    group.add(boom);

    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.25, 0.16), bodyMat);
    tailFin.position.set(-5.0, 1.95, 0);
    group.add(tailFin);

    // Landing skids
    for (const sz of [-0.95, 0.95]) {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.14), darkMat);
      skid.position.set(0.2, 0.14, sz);
      group.add(skid);
      const strutF = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), darkMat);
      strutF.position.set(1.0, 0.56, sz * 0.82);
      const strutR = strutF.clone();
      strutR.position.x = -0.6;
      group.add(strutF, strutR);
    }

    // Main spinning rotor
    const mainRotor = new THREE.Group();
    mainRotor.position.set(0.2, 2.82, 0);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.06, 0.34), darkMat);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.06, 7.6), darkMat);
    mainRotor.add(blade1, blade2);
    rotors.push({ obj: mainRotor, axis: 'y', speed: 24 });
    group.add(mainRotor);

    // Tail rotor
    const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.55, 0.14), darkMat);
    tailRotor.position.set(-5.15, 2.05, 0.28);
    rotors.push({ obj: tailRotor, axis: 'z', speed: 30 });
    group.add(tailRotor);

    const searchlight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), makeLightMat());
    searchlight.position.set(2.05, 0.72, 0);
    group.add(searchlight);
  }

  return {
    group,
    type,
    domain,
    wheels,
    rotors,
    headlights,
    wakeMesh,
    updateVisuals: (time: number, dt: number, speed: number, nightFactor: number) => {
      for (const w of wheels) {
        w.rotation.z -= speed * dt * 1.15;
      }
      for (const r of rotors) {
        r.obj.rotation[r.axis] += r.speed * dt;
      }
      for (const h of headlights) {
        h.emissiveIntensity = 0.18 + nightFactor * 2.2;
      }
      if (domain === 'water') {
        group.rotation.z = Math.sin(time * 2.2) * 0.032;
        group.rotation.x = Math.cos(time * 1.7) * 0.025;
        if (wakeMesh) {
          const mat = wakeMesh.material as THREE.MeshBasicMaterial;
          mat.opacity = Math.min(0.45, 0.12 + Math.abs(speed) * 0.05);
          wakeMesh.scale.x = 0.8 + Math.min(0.6, Math.abs(speed) * 0.08) + Math.sin(time * 5) * 0.08;
        }
      }
      if (type === 'helicopter') {
        group.rotation.x = Math.sin(time * 2.1) * 0.025;
      }
    },
  };
}
