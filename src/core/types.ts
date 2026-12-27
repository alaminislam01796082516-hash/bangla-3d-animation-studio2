export type SeasonId =
  | 'summer'
  | 'rainy'
  | 'autumn'
  | 'late_autumn'
  | 'winter'
  | 'spring';

export type QualityPreset = 'mobile' | 'balanced' | 'ultra';

export type CameraMode = 'orbit' | 'drone' | 'follow' | 'dialogue';

export type BuildingType =
  | 'office'
  | 'courthouse'
  | 'salon'
  | 'mudikhana'
  | 'kacha_bazar'
  | 'tea_stall'
  | 'cosmetics'
  | 'hotel'
  | 'mall'
  | 'village_house'
  | 'road_house'
  | 'bridge';

export type VehicleType =
  | 'rickshaw'
  | 'bus'
  | 'truck'
  | 'car'
  | 'motorcycle'
  | 'nouka'
  | 'steamer'
  | 'airplane'
  | 'helicopter';

export type CharacterArchetype = 'man' | 'woman' | 'child' | 'elder';

export type HairStyle = 'short' | 'long' | 'bun' | 'bald';

export type CharacterProp = 'none' | 'folder' | 'money' | 'toy_gun';

export type CharacterEmotion = 'neutral' | 'happy' | 'angry' | 'surprised' | 'tired';

export type CharacterAction =
  | 'idle'
  | 'talk'
  | 'walk'
  | 'sit'
  | 'type'
  | 'wave'
  | 'dance'
  | 'laugh'
  | 'angry'
  | 'aim_toy_gun';

export type AnimalType = 'cow' | 'goat' | 'duck' | 'chicken';

export type EntityCategory = 'building' | 'vehicle' | 'character' | 'animal' | 'custom_glb';

export interface CharacterCustomization {
  panjabi: boolean;
  topi: boolean;
  beard: boolean;
  hairStyle: HairStyle;
  prop: CharacterProp;
  outfitColor: string;
  secondaryColor: string;
  skinColor: string;
  emotion: CharacterEmotion;
  action: CharacterAction;
}

export interface SceneEntityRecord {
  id: string;
  name: string;
  category: EntityCategory;
  subtype: string;
  position: [number, number, number];
  rotationY: number;
  scale: number;
  color?: string;
  character?: CharacterCustomization;
  autoMove?: boolean;
  speed?: number;
  routeId?: string;
  dialogueLine?: string;
}

export interface ScenePresetData {
  id: string;
  label: string;
  season: SeasonId;
  sunElevation: number;
  sunAzimuth: number;
  exposure: number;
  entities: SceneEntityRecord[];
}

export interface ParsedIntent {
  raw: string;
  category: EntityCategory | null;
  subtype: string | null;
  locationKey: string | null;
  locationLabel: string;
  position: [number, number, number];
  color?: string;
  colorLabel?: string;
  emotion?: CharacterEmotion;
  action?: CharacterAction;
  panjabi?: boolean;
  topi?: boolean;
  beard?: boolean;
  prop?: CharacterProp;
  confidence: number;
}

export interface StudioSnapshot {
  season: SeasonId;
  sunElevation: number;
  exposure: number;
  quality: QualityPreset;
  cameraMode: CameraMode;
  activeSceneId: string;
  selectedId: string | null;
  entities: SceneEntityRecord[];
  placingType: BuildingType | null;
  drivingId: string | null;
  micActive: boolean;
  dialogueSpeakerName: string | null;
  dialogueSpeakerLine: string | null;
  canUndo: boolean;
  contextLost: boolean;
  fpsEstimate: number;
  isFileProtocol: boolean;
}
