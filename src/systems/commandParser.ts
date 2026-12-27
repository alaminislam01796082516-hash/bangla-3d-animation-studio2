import {
  CharacterAction,
  CharacterEmotion,
  CharacterProp,
  EntityCategory,
  ParsedIntent,
} from '../core/types';
import { getLocationCoords } from '../world/terrainAndWater';

interface EntityPattern {
  category: EntityCategory;
  subtype: string;
  defaultLocation: string;
  keywords: string[];
}

const ENTITY_PATTERNS: EntityPattern[] = [
  // Buildings & Shops
  { category: 'building', subtype: 'tea_stall', defaultLocation: 'bridge', keywords: ['tea stall', 'tea shop', 'tong', 'cha', 'চা', 'চায়ের দোকান', 'টং'] },
  { category: 'building', subtype: 'mudikhana', defaultLocation: 'market', keywords: ['mudikhana', 'grocery', 'mudi', 'মুদি', 'মুদিখানা', 'দোকান'] },
  { category: 'building', subtype: 'kacha_bazar', defaultLocation: 'market', keywords: ['kacha bazar', 'wet market', 'bazar', 'market', 'কাঁচা বাজার', 'বাজার'] },
  { category: 'building', subtype: 'salon', defaultLocation: 'urban', keywords: ['salon', 'barbershop', 'barber', 'haircut', 'সেলুন', 'নাপিত'] },
  { category: 'building', subtype: 'cosmetics', defaultLocation: 'urban', keywords: ['cosmetics', 'cosmetic', 'beauty shop', 'কসমেটিকস', 'প্রসাধনী'] },
  { category: 'building', subtype: 'hotel', defaultLocation: 'urban', keywords: ['hotel', 'inn', 'হোটেল'] },
  { category: 'building', subtype: 'office', defaultLocation: 'urban', keywords: ['office', 'tower', 'অফিস'] },
  { category: 'building', subtype: 'courthouse', defaultLocation: 'court', keywords: ['courthouse', 'court', 'adalat', 'আদালত', 'কোর্ট'] },
  { category: 'building', subtype: 'mall', defaultLocation: 'urban', keywords: ['shopping mall', 'mall', 'শপিং মল', 'মল'] },
  { category: 'building', subtype: 'village_house', defaultLocation: 'village', keywords: ['village house', 'bari', 'hut', 'ঘর', 'গ্রামের বাড়ি', 'বাড়ি'] },
  { category: 'building', subtype: 'road_house', defaultLocation: 'village', keywords: ['road house', 'roadside house', 'paka bari', 'পাকা বাড়ি'] },
  { category: 'building', subtype: 'bridge', defaultLocation: 'river', keywords: ['bridge', 'setu', 'সেতু', 'ব্রিজ'] },

  // Vehicles
  { category: 'vehicle', subtype: 'steamer', defaultLocation: 'river', keywords: ['steamer', 'launch', 'ship', 'স্টিমার', 'লঞ্চ', 'জাহাজ'] },
  { category: 'vehicle', subtype: 'nouka', defaultLocation: 'river', keywords: ['nouka', 'boat', 'wooden boat', 'নৌকা', 'তরী'] },
  { category: 'vehicle', subtype: 'helicopter', defaultLocation: 'sky', keywords: ['helicopter', 'heli', 'chopper', 'হেলিকপ্টার'] },
  { category: 'vehicle', subtype: 'airplane', defaultLocation: 'sky', keywords: ['airplane', 'plane', 'aircraft', 'biman', 'বিমান', 'প্লেন'] },
  { category: 'vehicle', subtype: 'rickshaw', defaultLocation: 'highway', keywords: ['rickshaw', 'riksa', 'রিকশা'] },
  { category: 'vehicle', subtype: 'bus', defaultLocation: 'highway', keywords: ['bus', 'বাস'] },
  { category: 'vehicle', subtype: 'truck', defaultLocation: 'highway', keywords: ['truck', 'ট্রাক'] },
  { category: 'vehicle', subtype: 'motorcycle', defaultLocation: 'highway', keywords: ['motorcycle', 'motorbike', 'bike', 'মোটরসাইকেল', 'বাইক'] },
  { category: 'vehicle', subtype: 'car', defaultLocation: 'highway', keywords: ['private car', 'car', 'sedan', 'gari', 'কার', 'গাড়ি'] },

  // Humans (order elder/woman/child before generic man)
  { category: 'character', subtype: 'elder', defaultLocation: 'hotel', keywords: ['old man', 'elder', 'elderly', 'briddho', 'dadu', 'বৃদ্ধ', 'বয়স্ক', 'দাদু', 'মুরুব্বি'] },
  { category: 'character', subtype: 'woman', defaultLocation: 'market', keywords: ['woman', 'lady', 'girl', 'mahila', 'meye', 'মহিলা', 'নারী', 'মেয়ে'] },
  { category: 'character', subtype: 'child', defaultLocation: 'village', keywords: ['child', 'kid', 'boy', 'baccha', 'chele', 'শিশু', 'বাচ্চা', 'ছেলে'] },
  { category: 'character', subtype: 'man', defaultLocation: 'tea_stall', keywords: ['man', 'person', 'guy', 'lok', 'purush', 'মানুষ', 'লোক', 'পুরুষ'] },

  // Animals
  { category: 'animal', subtype: 'cow', defaultLocation: 'village', keywords: ['cow', 'goru', 'গরু'] },
  { category: 'animal', subtype: 'goat', defaultLocation: 'village', keywords: ['goat', 'chagol', 'ছাগল'] },
  { category: 'animal', subtype: 'duck', defaultLocation: 'beel', keywords: ['duck', 'hash', 'হাঁস'] },
  { category: 'animal', subtype: 'chicken', defaultLocation: 'village', keywords: ['chicken', 'hen', 'murgi', 'মুরগি'] },
];

const LOCATION_PATTERNS: { key: string; keywords: string[] }[] = [
  { key: 'bridge', keywords: ['near the bridge', 'near bridge', 'by bridge', 'setu', 'bridge', 'সেতুর কাছে', 'ব্রিজের কাছে', 'সেতু', 'ব্রিজ'] },
  { key: 'river', keywords: ['on the river', 'in river', 'river', 'nodi', 'নদীতে', 'নদী'] },
  { key: 'canal', keywords: ['on canal', 'canal', 'khal', 'খালে', 'খাল'] },
  { key: 'beel', keywords: ['in beel', 'on beel', 'beel', 'wetland', 'pond', 'বিল', 'বিলে', 'পুকুর'] },
  { key: 'hotel', keywords: ['at the hotel', 'at hotel', 'near hotel', 'hotel', 'হোটেলের সামনে', 'হোটেল', 'হোটেলে'] },
  { key: 'court', keywords: ['at court', 'courthouse', 'adalat', 'আদালতে', 'আদালত', 'কোর্ট'] },
  { key: 'tea_stall', keywords: ['at tea stall', 'tea stall', 'tong', 'চায়ের দোকানে', 'দোকানের সামনে'] },
  { key: 'market', keywords: ['at market', 'bazar', 'বাজারে', 'বাজার'] },
  { key: 'highway', keywords: ['on highway', 'on road', 'road', 'highway', 'রাস্তায়', 'মহাসড়কে', 'সড়ক'] },
  { key: 'sky', keywords: ['in the sky', 'in sky', 'sky', 'air', 'overhead', 'আকাশে', 'আকাশ'] },
  { key: 'village', keywords: ['in village', 'village', 'gram', 'গ্রামে', 'গ্রাম'] },
  { key: 'urban', keywords: ['urban', 'city', 'town', 'শহরে', 'শহর'] },
];

const COLOR_PATTERNS: { hex: string; label: string; keywords: string[] }[] = [
  { hex: '#dc2626', label: 'Red', keywords: ['red', 'lal', 'লাল'] },
  { hex: '#15803d', label: 'Green', keywords: ['green', 'sobuj', 'সবুজ'] },
  { hex: '#2563eb', label: 'Blue', keywords: ['blue', 'nil', 'নীল'] },
  { hex: '#eab308', label: 'Yellow', keywords: ['yellow', 'holud', 'হলুদ'] },
  { hex: '#f8fafc', label: 'White', keywords: ['white', 'sada', 'সাদা'] },
  { hex: '#1e293b', label: 'Dark', keywords: ['black', 'kalo', 'কালো'] },
  { hex: '#ea580c', label: 'Orange', keywords: ['orange', 'komola', 'কমলা'] },
  { hex: '#be185d', label: 'Pink', keywords: ['pink', 'golapi', 'গোলাপি'] },
];

const EMOTION_PATTERNS: { value: CharacterEmotion; keywords: string[] }[] = [
  { value: 'angry', keywords: ['angry', 'mad', 'ragi', 'raggito', 'রাগী', 'রাগান্বিত', 'রেগে'] },
  { value: 'happy', keywords: ['happy', 'smiling', 'khushi', 'খুশি', 'আনন্দিত'] },
  { value: 'surprised', keywords: ['surprised', 'shocked', 'obak', 'অবাক'] },
  { value: 'tired', keywords: ['tired', 'sleepy', 'klanto', 'ক্লান্ত'] },
];

const ACTION_PATTERNS: { value: CharacterAction; keywords: string[] }[] = [
  { value: 'dance', keywords: ['dancing', 'dance', 'nach', 'নাচছে', 'নাচ'] },
  { value: 'wave', keywords: ['waving', 'wave', 'হাত নাড়ছে'] },
  { value: 'walk', keywords: ['walking', 'walk', 'হাঁটছে'] },
  { value: 'sit', keywords: ['sitting', 'sit', 'বসে আছে', 'বসা'] },
  { value: 'type', keywords: ['typing', 'type', 'টাইপ করছে'] },
  { value: 'laugh', keywords: ['laughing', 'laugh', 'হাসছে'] },
  { value: 'angry', keywords: ['shouting', 'angry', 'বকছে', 'রাগ'] },
  { value: 'aim_toy_gun', keywords: ['toy gun', 'aiming', 'খেলনা বন্দুক'] },
  { value: 'talk', keywords: ['talking', 'talk', 'speaking', 'কথা বলছে'] },
];

export function parseCommand(raw: string): ParsedIntent {
  const clean = raw.trim();
  const lower = clean.toLowerCase();

  let matchedEntity: EntityPattern | null = null;
  for (const pat of ENTITY_PATTERNS) {
    if (pat.keywords.some((k) => lower.includes(k))) {
      matchedEntity = pat;
      break;
    }
  }

  // Avoid accidentally picking "bridge" as location if the user explicitly wants to place a bridge itself
  let matchedLoc: string | null = null;
  for (const loc of LOCATION_PATTERNS) {
    if (matchedEntity?.subtype === loc.key) continue;
    if (loc.keywords.some((k) => lower.includes(k))) {
      matchedLoc = loc.key;
      break;
    }
  }

  const finalLocKey = matchedLoc || matchedEntity?.defaultLocation || 'center';
  const loc = getLocationCoords(finalLocKey);

  // Small deterministic jitter so repeated spawns don't stack identically
  const jitter = ((clean.length * 17) % 5) - 2;
  const pos: [number, number, number] = [loc.pos[0] + jitter, loc.pos[1], loc.pos[2] + (jitter % 3)];

  let color: string | undefined;
  let colorLabel: string | undefined;
  for (const c of COLOR_PATTERNS) {
    if (c.keywords.some((k) => lower.includes(k))) {
      color = c.hex;
      colorLabel = c.label;
      break;
    }
  }

  let emotion: CharacterEmotion | undefined;
  for (const e of EMOTION_PATTERNS) {
    if (e.keywords.some((k) => lower.includes(k))) {
      emotion = e.value;
      break;
    }
  }

  let action: CharacterAction | undefined;
  for (const a of ACTION_PATTERNS) {
    if (a.keywords.some((k) => lower.includes(k))) {
      action = a.value;
      break;
    }
  }
  if (!action && emotion === 'angry') action = 'angry';

  let prop: CharacterProp | undefined;
  if (lower.includes('money') || lower.includes('taka') || lower.includes('টাকা')) prop = 'money';
  else if (lower.includes('folder') || lower.includes('file') || lower.includes('ফাইল')) prop = 'folder';
  else if (lower.includes('toy gun') || lower.includes('খেলনা বন্দুক')) prop = 'toy_gun';

  const panjabi = lower.includes('panjabi') || lower.includes('পাঞ্জাবি') ? true : undefined;
  const topi = lower.includes('topi') || lower.includes('cap') || lower.includes('টুপি') ? true : undefined;
  const beard = lower.includes('beard') || lower.includes('dari') || lower.includes('দাড়ি') ? true : undefined;

  return {
    raw: clean,
    category: matchedEntity?.category || null,
    subtype: matchedEntity?.subtype || null,
    locationKey: finalLocKey,
    locationLabel: loc.label,
    position: pos,
    color,
    colorLabel,
    emotion,
    action,
    panjabi,
    topi,
    beard,
    prop,
    confidence: matchedEntity ? 0.92 : 0.25,
  };
}

export const COMMAND_EXAMPLES = [
  'place a tea stall near the bridge',
  'add a steamer on the river',
  'put an angry old man at the hotel',
  'helicopter in the sky',
  'লাল বাস রাস্তায় রাখো',
  'নদীতে নৌকা দাও',
];
