import * as THREE from 'three';
import { createContactShadowPlane } from '../core/textures';
import { AnimalType } from '../core/types';

export interface AnimalPresetMeta {
  type: AnimalType;
  label: string;
  bnLabel: string;
}

export const ANIMAL_PRESETS: AnimalPresetMeta[] = [
  { type: 'cow', label: 'Cow', bnLabel: 'গরু' },
  { type: 'goat', label: 'Goat', bnLabel: 'ছাগল' },
  { type: 'duck', label: 'Duck', bnLabel: 'হাঁস' },
  { type: 'chicken', label: 'Chicken', bnLabel: 'মুরগি' },
];

export interface AnimalInstance {
  group: THREE.Group;
  type: AnimalType;
  updateAnimation: (time: number, dt: number, moving: boolean) => void;
}

export function buildAnimal(type: AnimalType, customColor?: string): AnimalInstance {
  const group = new THREE.Group();
  const legs: THREE.Object3D[] = [];
  let headPivot: THREE.Group | null = null;
  let tail: THREE.Object3D | null = null;

  if (type === 'cow') {
    const coat = new THREE.MeshStandardMaterial({ color: customColor || '#d6c3a5', roughness: 0.88 });
    const spot = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.9 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.55 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.78, 0.76), coat);
    body.position.set(0, 1.02, 0);
    body.castShadow = true;
    group.add(body);

    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.79), spot);
    patch.position.set(-0.2, 1.08, 0);
    group.add(patch);

    headPivot = new THREE.Group();
    headPivot.position.set(0.9, 1.18, 0);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.36), coat);
    neck.position.set(0.14, 0.08, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.38), coat);
    head.position.set(0.42, 0.16, 0);
    head.castShadow = true;
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.32), new THREE.MeshStandardMaterial({ color: 0xf1b6a4, roughness: 0.8 }));
    snout.position.set(0.68, 0.08, 0);
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 6), hornMat);
      horn.position.set(0.42, 0.4, side * 0.16);
      horn.rotation.x = side * 0.35;
      headPivot.add(horn);
    }
    headPivot.add(neck, head, snout);
    group.add(headPivot);

    tail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.58, 6), spot);
    tail.position.set(-0.92, 0.92, 0);
    tail.rotation.z = -0.22;
    group.add(tail);

    for (const lx of [-0.62, 0.62]) {
      for (const lz of [-0.26, 0.26]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.72, 7), coat);
        leg.position.set(lx, 0.36, lz);
        leg.castShadow = true;
        legs.push(leg);
        group.add(leg);
      }
    }
    group.add(createContactShadowPlane(1.1, 0.65, 0.4));
  } else if (type === 'goat') {
    const coat = new THREE.MeshStandardMaterial({ color: customColor || '#e5e7eb', roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.8 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.44, 0.42), coat);
    body.position.y = 0.62;
    body.castShadow = true;
    group.add(body);

    headPivot = new THREE.Group();
    headPivot.position.set(0.48, 0.76, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.34, 7), coat);
    neck.rotation.z = -0.45;
    neck.position.set(0.1, 0.14, 0);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.22), coat);
    head.position.set(0.24, 0.28, 0);
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.16, 6), dark);
      horn.position.set(0.2, 0.42, s * 0.07);
      horn.rotation.z = 0.45;
      headPivot.add(horn);
    }
    headPivot.add(neck, head);
    group.add(headPivot);

    for (const lx of [-0.34, 0.34]) {
      for (const lz of [-0.14, 0.14]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.036, 0.46, 6), coat);
        leg.position.set(lx, 0.23, lz);
        leg.castShadow = true;
        legs.push(leg);
        group.add(leg);
      }
    }
    group.add(createContactShadowPlane(0.65, 0.4, 0.35));
  } else if (type === 'duck') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: customColor || '#f8fafc', roughness: 0.78 });
    const billMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), bodyMat);
    body.scale.set(1.45, 0.85, 0.92);
    body.position.y = 0.22;
    body.castShadow = true;
    group.add(body);

    headPivot = new THREE.Group();
    headPivot.position.set(0.22, 0.34, 0);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.22, 7), bodyMat);
    neck.position.set(0.02, 0.08, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), bodyMat);
    head.position.set(0.05, 0.2, 0);
    const bill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.1), billMat);
    bill.position.set(0.16, 0.18, 0);
    headPivot.add(neck, head, bill);
    group.add(headPivot);
  } else {
    // Chicken
    const feather = new THREE.MeshStandardMaterial({ color: customColor || '#b45309', roughness: 0.88 });
    const combMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
    const beakMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), feather);
    body.scale.set(1.25, 0.95, 0.88);
    body.position.y = 0.28;
    body.castShadow = true;
    group.add(body);

    headPivot = new THREE.Group();
    headPivot.position.set(0.18, 0.42, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), feather);
    const comb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.03), combMat);
    comb.position.set(0, 0.09, 0);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.1, 5), beakMat);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.1, 0, 0);
    headPivot.add(head, comb, beak);
    group.add(headPivot);

    for (const lz of [-0.06, 0.06]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 5), beakMat);
      leg.position.set(0, 0.09, lz);
      legs.push(leg);
      group.add(leg);
    }
  }

  return {
    group,
    type,
    updateAnimation: (time: number, _dt: number, moving: boolean) => {
      if (moving && legs.length > 0) {
        legs.forEach((leg, i) => {
          leg.rotation.z = Math.sin(time * 6.5 + i * Math.PI * 0.5) * 0.36;
        });
      } else {
        legs.forEach((leg) => {
          leg.rotation.z = 0;
        });
      }
      if (headPivot) {
        if (type === 'chicken') {
          headPivot.rotation.z = moving ? Math.sin(time * 10) * 0.25 : -0.65 + Math.sin(time * 5) * 0.3;
        } else if (type === 'duck') {
          headPivot.rotation.z = Math.sin(time * 2.5) * 0.12;
        } else {
          headPivot.rotation.z = moving ? Math.sin(time * 3) * 0.08 : -0.35 + Math.sin(time * 1.6) * 0.12;
        }
      }
      if (tail) {
        tail.rotation.x = Math.sin(time * 3.8) * 0.22;
      }
      if (type === 'duck') {
        group.rotation.z = Math.sin(time * 2.2) * 0.05;
      }
    },
  };
}
