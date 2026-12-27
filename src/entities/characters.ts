import * as THREE from 'three';
import {
  createContactShadowPlane,
  getCurrencyBundleTexture,
  getFabricWeaveTexture,
} from '../core/textures';
import {
  CharacterArchetype,
  CharacterCustomization,
  CharacterEmotion,
} from '../core/types';

export interface CharacterInstance {
  group: THREE.Group;
  archetype: CharacterArchetype;
  custom: CharacterCustomization;
  applyCustomization: (next: CharacterCustomization) => void;
  updateAnimation: (time: number, dt: number, micLevel: number) => void;
  triggerToyShot: () => void;
}

const ARCHETYPE_SCALE: Record<CharacterArchetype, { h: number; shoulder: number; posture: number }> = {
  man: { h: 1.0, shoulder: 1.0, posture: 0 },
  woman: { h: 0.94, shoulder: 0.86, posture: 0 },
  child: { h: 0.64, shoulder: 0.8, posture: 0 },
  elder: { h: 0.94, shoulder: 0.92, posture: 0.18 },
};

export function defaultCharacterCustom(archetype: CharacterArchetype): CharacterCustomization {
  switch (archetype) {
    case 'woman':
      return {
        panjabi: false,
        topi: false,
        beard: false,
        hairStyle: 'bun',
        prop: 'none',
        outfitColor: '#be185d',
        secondaryColor: '#f59e0b',
        skinColor: '#c68d65',
        emotion: 'happy',
        action: 'talk',
      };
    case 'child':
      return {
        panjabi: false,
        topi: false,
        beard: false,
        hairStyle: 'short',
        prop: 'toy_gun',
        outfitColor: '#2563eb',
        secondaryColor: '#334155',
        skinColor: '#cf9870',
        emotion: 'happy',
        action: 'wave',
      };
    case 'elder':
      return {
        panjabi: true,
        topi: true,
        beard: true,
        hairStyle: 'bald',
        prop: 'money',
        outfitColor: '#e7e5e4',
        secondaryColor: '#1e3a5f',
        skinColor: '#b9825c',
        emotion: 'neutral',
        action: 'talk',
      };
    default:
      return {
        panjabi: true,
        topi: false,
        beard: true,
        hairStyle: 'short',
        prop: 'folder',
        outfitColor: '#0f766e',
        secondaryColor: '#374151',
        skinColor: '#c28a62',
        emotion: 'neutral',
        action: 'talk',
      };
  }
}

export function buildCharacter(
  archetype: CharacterArchetype,
  initialCustom?: Partial<CharacterCustomization>
): CharacterInstance {
  const custom: CharacterCustomization = {
    ...defaultCharacterCustom(archetype),
    ...initialCustom,
  };
  const cfg = ARCHETYPE_SCALE[archetype];
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(cfg.h);
  group.add(bodyRoot);

  const skinMat = new THREE.MeshStandardMaterial({ color: custom.skinColor, roughness: 0.68, metalness: 0.0 });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: custom.outfitColor,
    map: getFabricWeaveTexture('#f3f4f6'),
    roughness: 0.86,
  });
  const lowerMat = new THREE.MeshStandardMaterial({
    color: custom.secondaryColor,
    roughness: 0.88,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: archetype === 'elder' ? 0xd1d5db : 0x1e1b18,
    roughness: 0.9,
  });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.72 });

  // Hierarchy
  const hips = new THREE.Group();
  hips.position.y = 0.92;
  bodyRoot.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);

  const chest = new THREE.Mesh(
    new THREE.BoxGeometry(0.42 * cfg.shoulder, 0.54, 0.25),
    shirtMat
  );
  chest.position.y = 0.3;
  chest.castShadow = true;
  torso.add(chest);

  // Optional Panjabi long tunic skirt
  const panjabiSkirt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22 * cfg.shoulder, 0.27 * cfg.shoulder, 0.48, 10),
    shirtMat
  );
  panjabiSkirt.position.y = -0.14;
  panjabiSkirt.castShadow = true;
  torso.add(panjabiSkirt);

  // Neck + Head
  const headPivot = new THREE.Group();
  headPivot.position.y = 0.64;
  torso.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.12, 8), skinMat);
  neck.position.y = 0.04;
  headPivot.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), skinMat);
  head.scale.set(0.92, 1.08, 0.95);
  head.position.y = 0.22;
  head.castShadow = true;
  headPivot.add(head);

  // Eyes & Eyelids for natural blink cadence
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.2 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
  const leftEye = new THREE.Group();
  leftEye.position.set(-0.055, 0.24, 0.142);
  const rightEye = new THREE.Group();
  rightEye.position.set(0.055, 0.24, 0.142);
  for (const eye of [leftEye, rightEye]) {
    const scl = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), whiteMat);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eyeMat);
    pupil.position.z = 0.018;
    eye.add(scl, pupil);
    headPivot.add(eye);
  }

  // Eyebrows driven by emotions
  const browMat = new THREE.MeshStandardMaterial({ color: archetype === 'elder' ? 0xd1d5db : 0x1c1917, roughness: 0.9 });
  const leftBrow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.018), browMat);
  leftBrow.position.set(-0.055, 0.285, 0.152);
  const rightBrow = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.014, 0.018), browMat);
  rightBrow.position.set(0.055, 0.285, 0.152);
  headPivot.add(leftBrow, rightBrow);

  // Procedural lip-sync mouth/jaw
  const mouth = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.018, 0.022),
    new THREE.MeshStandardMaterial({ color: 0x5c1f24, roughness: 0.65 })
  );
  mouth.position.set(0, 0.145, 0.148);
  headPivot.add(mouth);

  // Hair variations
  const shortHair = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
    hairMat
  );
  shortHair.scale.set(0.95, 1.05, 0.98);
  shortHair.position.y = 0.235;
  headPivot.add(shortHair);

  const longHair = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.18), hairMat);
  longHair.position.set(0, 0.17, -0.09);
  headPivot.add(longHair);

  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), hairMat);
  hairBun.position.set(0, 0.22, -0.17);
  headPivot.add(hairBun);

  // Topi (Bangla white prayer cap)
  const topiMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.158, 0.11, 14),
    new THREE.MeshStandardMaterial({ color: 0xfafaf9, roughness: 0.88 })
  );
  topiMesh.position.y = 0.36;
  headPivot.add(topiMesh);

  // Beard
  const beardMesh = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.16, 10),
    hairMat
  );
  beardMesh.rotation.x = Math.PI;
  beardMesh.position.set(0, 0.085, 0.09);
  headPivot.add(beardMesh);

  // Arms
  const makeArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.255 * cfg.shoulder, 0.52, 0);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.05, 0.3, 8), shirtMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.28;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.042, 0.28, 8), skinMat);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), skinMat);
    hand.position.y = -0.28;
    elbow.add(hand);

    shoulder.add(elbow);
    torso.add(shoulder);
    return { shoulder, elbow, hand };
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Modular Prop Kit inside Right Hand
  const propFolder = new THREE.Group();
  const folderBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.3, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 })
  );
  const folderPaper = new THREE.Mesh(
    new THREE.BoxGeometry(0.21, 0.27, 0.045),
    new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.9 })
  );
  propFolder.add(folderBody, folderPaper);
  propFolder.position.set(0.03, -0.34, 0.09);
  propFolder.rotation.x = 0.2;
  rightArm.elbow.add(propFolder);

  const propMoney = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.09, 0.08),
    new THREE.MeshStandardMaterial({ map: getCurrencyBundleTexture(), roughness: 0.8 })
  );
  propMoney.position.set(0.02, -0.32, 0.09);
  rightArm.elbow.add(propMoney);

  const propToyGun = new THREE.Group();
  const gunBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.1, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35 })
  );
  const gunGrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.12, 0.06),
    new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.45 })
  );
  gunGrip.position.set(0, -0.09, -0.06);
  gunGrip.rotation.x = -0.25;
  const orangeTip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.07, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.25, roughness: 0.3 })
  );
  orangeTip.rotation.x = Math.PI / 2;
  orangeTip.position.set(0, 0.02, 0.15);
  propToyGun.add(gunBody, gunGrip, orangeTip);
  propToyGun.position.set(0, -0.32, 0.12);
  propToyGun.rotation.x = -Math.PI * 0.45;
  rightArm.elbow.add(propToyGun);

  // Foam dart / sparkle burst for toy gun
  const dartBurst = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.85 })
  );
  dartBurst.visible = false;
  rightArm.elbow.add(dartBurst);
  let shotTimer = 0;

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.064, 0.46, 8), lowerMat);
    thigh.position.y = -0.23;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.46;
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.052, 0.42, 8), lowerMat);
    calf.position.y = -0.21;
    calf.castShadow = true;
    knee.add(calf);

    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.22), shoeMat);
    foot.position.set(0, -0.42, 0.05);
    foot.castShadow = true;
    knee.add(foot);

    hip.add(knee);
    hips.add(hip);
    return { hip, knee };
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  group.add(createContactShadowPlane(0.45 * cfg.h, 0.45 * cfg.h, 0.42));

  const applyCustomization = (next: CharacterCustomization) => {
    Object.assign(custom, next);
    skinMat.color.set(custom.skinColor);
    shirtMat.color.set(custom.outfitColor);
    lowerMat.color.set(custom.secondaryColor);

    panjabiSkirt.visible = custom.panjabi;
    topiMesh.visible = custom.topi;
    beardMesh.visible = custom.beard;

    shortHair.visible = custom.hairStyle === 'short' || custom.hairStyle === 'bun' || custom.hairStyle === 'long';
    longHair.visible = custom.hairStyle === 'long';
    hairBun.visible = custom.hairStyle === 'bun';
    if (custom.topi) {
      shortHair.visible = false;
    }

    propFolder.visible = custom.prop === 'folder';
    propMoney.visible = custom.prop === 'money';
    propToyGun.visible = custom.prop === 'toy_gun';
  };

  applyCustomization(custom);

  let blinkTimer = 1.5 + Math.random() * 2.5;
  let blinking = 0;

  const updateEmotionFace = (emotion: CharacterEmotion, talkAmp: number) => {
    mouth.scale.y = 1 + talkAmp * 3.8;
    if (emotion === 'happy') {
      leftBrow.rotation.z = -0.14;
      rightBrow.rotation.z = 0.14;
      leftBrow.position.y = 0.292;
      rightBrow.position.y = 0.292;
      mouth.scale.x = 1.32;
    } else if (emotion === 'angry') {
      leftBrow.rotation.z = 0.34;
      rightBrow.rotation.z = -0.34;
      leftBrow.position.y = 0.274;
      rightBrow.position.y = 0.274;
      mouth.scale.x = 1.05;
    } else if (emotion === 'surprised') {
      leftBrow.rotation.z = -0.06;
      rightBrow.rotation.z = 0.06;
      leftBrow.position.y = 0.305;
      rightBrow.position.y = 0.305;
      mouth.scale.x = 0.72;
      mouth.scale.y = Math.max(2.6, mouth.scale.y);
    } else if (emotion === 'tired') {
      leftBrow.rotation.z = -0.22;
      rightBrow.rotation.z = 0.22;
      leftBrow.position.y = 0.275;
      rightBrow.position.y = 0.275;
      mouth.scale.x = 0.85;
    } else {
      leftBrow.rotation.z = 0;
      rightBrow.rotation.z = 0;
      leftBrow.position.y = 0.285;
      rightBrow.position.y = 0.285;
      mouth.scale.x = 1.0;
    }
  };

  const updateAnimation = (time: number, dt: number, micLevel: number) => {
    const act = custom.action;

    // Blink cadence
    blinkTimer -= dt;
    if (blinkTimer <= 0) {
      blinking = 0.14;
      blinkTimer = 2.4 + Math.random() * 2.8;
    }
    if (blinking > 0) blinking -= dt;
    const eyeScaleY = blinking > 0 ? 0.12 : 1.0;
    leftEye.scale.y = eyeScaleY;
    rightEye.scale.y = eyeScaleY;

    // Smooth reset baseline
    hips.position.y = 0.92;
    torso.rotation.set(cfg.posture, 0, 0);
    headPivot.rotation.set(0, 0, 0);
    leftArm.shoulder.rotation.set(0, 0, 0.08);
    leftArm.elbow.rotation.set(-0.1, 0, 0);
    rightArm.shoulder.rotation.set(0, 0, -0.08);
    rightArm.elbow.rotation.set(-0.1, 0, 0);
    leftLeg.hip.rotation.set(0, 0, 0);
    leftLeg.knee.rotation.set(0, 0, 0);
    rightLeg.hip.rotation.set(0, 0, 0);
    rightLeg.knee.rotation.set(0, 0, 0);

    let talkAmp = micLevel;

    if (act === 'talk') {
      talkAmp = Math.max(micLevel, Math.abs(Math.sin(time * 9.5) * Math.cos(time * 3.1)));
      headPivot.rotation.x = Math.sin(time * 4.2) * 0.12;
      headPivot.rotation.y = Math.sin(time * 2.1) * 0.18;
      rightArm.shoulder.rotation.x = -0.55 + Math.sin(time * 5.2) * 0.25;
      rightArm.elbow.rotation.x = -0.65 + Math.cos(time * 5.2) * 0.2;
      leftArm.shoulder.rotation.x = -0.25 + Math.cos(time * 4.0) * 0.16;
    } else if (act === 'walk') {
      const s = Math.sin(time * 5.8);
      hips.position.y = 0.92 + Math.abs(s) * 0.045;
      leftLeg.hip.rotation.x = s * 0.55;
      rightLeg.hip.rotation.x = -s * 0.55;
      leftLeg.knee.rotation.x = Math.max(0, -s) * 0.45;
      rightLeg.knee.rotation.x = Math.max(0, s) * 0.45;
      leftArm.shoulder.rotation.x = -s * 0.42;
      rightArm.shoulder.rotation.x = s * 0.42;
      torso.rotation.y = s * 0.06;
    } else if (act === 'sit') {
      hips.position.y = 0.52;
      leftLeg.hip.rotation.x = -1.35;
      rightLeg.hip.rotation.x = -1.35;
      leftLeg.knee.rotation.x = 1.35;
      rightLeg.knee.rotation.x = 1.35;
      leftArm.shoulder.rotation.x = -0.45;
      rightArm.shoulder.rotation.x = -0.45;
    } else if (act === 'type') {
      hips.position.y = 0.56;
      leftLeg.hip.rotation.x = -1.3;
      rightLeg.hip.rotation.x = -1.3;
      leftLeg.knee.rotation.x = 1.3;
      rightLeg.knee.rotation.x = 1.3;
      leftArm.shoulder.rotation.x = -0.95;
      rightArm.shoulder.rotation.x = -0.95;
      leftArm.elbow.rotation.x = -0.55 + Math.sin(time * 18) * 0.12;
      rightArm.elbow.rotation.x = -0.55 + Math.cos(time * 20) * 0.12;
    } else if (act === 'wave') {
      rightArm.shoulder.rotation.z = -2.45;
      rightArm.elbow.rotation.z = Math.sin(time * 9.0) * 0.45;
      headPivot.rotation.z = Math.sin(time * 3.0) * 0.08;
      talkAmp = Math.max(micLevel, Math.abs(Math.sin(time * 6)) * 0.45);
    } else if (act === 'dance') {
      hips.position.y = 0.92 + Math.abs(Math.sin(time * 7.2)) * 0.12;
      torso.rotation.z = Math.sin(time * 3.6) * 0.18;
      torso.rotation.y = Math.sin(time * 3.6) * 0.25;
      leftArm.shoulder.rotation.z = 1.8 + Math.sin(time * 7.2) * 0.45;
      rightArm.shoulder.rotation.z = -1.8 + Math.cos(time * 7.2) * 0.45;
      leftLeg.hip.rotation.x = Math.sin(time * 7.2) * 0.3;
      rightLeg.hip.rotation.x = -Math.sin(time * 7.2) * 0.3;
    } else if (act === 'laugh') {
      torso.rotation.x = -0.14 + Math.sin(time * 14) * 0.08;
      headPivot.rotation.x = -0.18 + Math.sin(time * 14) * 0.1;
      leftArm.shoulder.rotation.x = -0.5;
      rightArm.shoulder.rotation.x = -0.5;
      talkAmp = Math.max(0.75, micLevel);
    } else if (act === 'angry') {
      torso.rotation.x = 0.22;
      rightArm.shoulder.rotation.x = -1.2 + Math.sin(time * 10) * 0.3;
      leftArm.shoulder.rotation.x = -0.4;
      headPivot.rotation.y = Math.sin(time * 11) * 0.2;
      talkAmp = Math.max(micLevel, Math.abs(Math.sin(time * 12)) * 0.9);
      updateEmotionFace('angry', talkAmp);
      return;
    } else if (act === 'aim_toy_gun') {
      rightArm.shoulder.rotation.x = -1.5;
      rightArm.elbow.rotation.x = -0.05;
      leftArm.shoulder.rotation.x = -0.4;
      if (Math.sin(time * 2.5) > 0.94 && shotTimer <= 0) {
        shotTimer = 0.35;
      }
    } else {
      // Gentle breathing idle
      torso.position.y = Math.sin(time * 1.8) * 0.012;
      headPivot.rotation.y = Math.sin(time * 0.8) * 0.08;
    }

    if (shotTimer > 0) {
      shotTimer -= dt;
      dartBurst.visible = true;
      const p = 1 - shotTimer / 0.35;
      dartBurst.position.set(0, -0.32, 0.28 + p * 2.8);
      dartBurst.scale.setScalar(0.6 + p * 1.4);
    } else {
      dartBurst.visible = false;
    }

    updateEmotionFace(custom.emotion, talkAmp);
  };

  return {
    group,
    archetype,
    custom,
    applyCustomization,
    updateAnimation,
    triggerToyShot: () => {
      shotTimer = 0.35;
    },
  };
}
