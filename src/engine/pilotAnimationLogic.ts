export type PilotAnimState =
  | 'idle_drive'
  | 'turn_left'
  | 'turn_right'
  | 'boost_fist'
  | 'jump_trick'
  | 'item_throw'
  | 'hit_spin'
  | 'victory_cheer';

export type PilotAccessory =
  | 'bandana'
  | 'garras_scar'
  | 'tactical_helmet'
  | 'headband'
  | 'skull_mask'
  | 'patron_shades';

export interface PilotRacingStats {
  /** Multiplier for base top speed (0.96..1.06) */
  topSpeedMult: number;
  /** Multiplier for acceleration & torque (0.92..1.08) */
  accelMult: number;
  /** Mass/ramming multiplier for Burnout 3 Takedowns (0.90..1.25) */
  weightMult: number;
  /** Drift cornering & mini-turbo charge multiplier (0.94..1.12) */
  driftMult: number;
  /** UI 1..10 stat ratings for the selector */
  bars: {
    speed: number;
    accel: number;
    weight: number;
    drift: number;
  };
}

export interface PilotVisualSpec {
  id: string;
  name: string;
  shortName: string;
  nickname: string;
  emblemLetter: string;
  styleTag: string;
  bio: string;
  archetype: 'aggressor' | 'drifter' | 'saboteur' | 'drafter';
  kartPrimaryNum: number;
  kartAccentNum: number;
  capHex: string;
  capDarkHex: string;
  capNum: number;
  suitHex: string;
  suitDarkHex: string;
  suitNum: number;
  overallHex: string;
  overallNum: number;
  skinHex: string;
  skinShadeHex: string;
  skinNum: number;
  hairHex: string;
  hairNum: number;
  accentHex: string;
  accentNum: number;
  accessory: PilotAccessory;
  stats: PilotRacingStats;
}

export interface PilotAnimationSpec {
  id: PilotAnimState;
  label: string;
  shortLabel: string;
  frameCount: number;
  defaultFps: number;
  marioRef: string;
}

export const PILOT_ANIMATION_SPECS: readonly PilotAnimationSpec[] = [
  {
    id: 'idle_drive',
    label: 'Conduciendo',
    shortLabel: 'MANEJO',
    frameCount: 4,
    defaultFps: 8,
    marioRef: 'Tensión callejera + vibración de motor V8',
  },
  {
    id: 'turn_left',
    label: 'Giro / Derrape Izq',
    shortLabel: 'GIRO IZQ',
    frameCount: 4,
    defaultFps: 10,
    marioRef: 'Inclinación cruda al vértice + chispas de asfalto',
  },
  {
    id: 'turn_right',
    label: 'Giro / Derrape Der',
    shortLabel: 'GIRO DER',
    frameCount: 4,
    defaultFps: 10,
    marioRef: 'Contraviraje agresivo + quema de llanta',
  },
  {
    id: 'boost_fist',
    label: 'Nitro / Furia',
    shortLabel: 'NITRO',
    frameCount: 4,
    defaultFps: 12,
    marioRef: 'Puño en alto estilo fuga + llamas de escape',
  },
  {
    id: 'jump_trick',
    label: 'Salto de Bache',
    shortLabel: 'SALTO',
    frameCount: 4,
    defaultFps: 11,
    marioRef: 'Brinco sobre paso elevado + destello de suspensión',
  },
  {
    id: 'item_throw',
    label: 'Lanzar Arma',
    shortLabel: 'ARMA',
    frameCount: 4,
    defaultFps: 12,
    marioRef: 'Brazo al frente lanzando cadena / molotov',
  },
  {
    id: 'hit_spin',
    label: 'Choque / Trompo',
    shortLabel: 'IMPACTO',
    frameCount: 4,
    defaultFps: 12,
    marioRef: 'Trompo brutal tras derribo con chispas',
  },
  {
    id: 'victory_cheer',
    label: 'Derribo / Fuga',
    shortLabel: 'DERRIBO',
    frameCount: 4,
    defaultFps: 9,
    marioRef: 'Celebración cruda de fuga y derribo confirmado',
  },
] as const;

export const PILOT_ROSTER: readonly PilotVisualSpec[] = [
  {
    id: 'el_prisionero',
    name: 'El Prisionero',
    shortName: 'PRISIONERO',
    nickname: 'Reo #404 · Puente Grande',
    emblemLetter: 'P',
    styleTag: 'Fugitivo Balanceado · Overol Naranja',
    bio: 'Escapó del patio de Puente Grande en un chasis soldado con rejas. Equilibrio letal entre derrape y derribos.',
    archetype: 'drifter',
    kartPrimaryNum: 0xea580c,
    kartAccentNum: 0xfacc15,
    capHex: '#dc2626',
    capDarkHex: '#991b1b',
    capNum: 0xdc2626,
    suitHex: '#f97316',
    suitDarkHex: '#c2410c',
    suitNum: 0xf97316,
    overallHex: '#1e293b',
    overallNum: 0x1e293b,
    skinHex: '#e2a97c',
    skinShadeHex: '#b87d52',
    skinNum: 0xe2a97c,
    hairHex: '#1c1917',
    hairNum: 0x1c1917,
    accentHex: '#facc15',
    accentNum: 0xfacc15,
    accessory: 'bandana',
    stats: {
      topSpeedMult: 1.0,
      accelMult: 1.03,
      weightMult: 1.02,
      driftMult: 1.05,
      bars: { speed: 8, accel: 8, weight: 7, drift: 9 },
    },
  },
  {
    id: 'don_garras',
    name: 'Don Garras',
    shortName: 'DON GARRAS',
    nickname: 'Jefe del Penal · Ariete Pesado',
    emblemLetter: 'G',
    styleTag: 'Jefe Blindado · Rey del Derribo',
    bio: 'Controla Puente Grande con puño de hierro. Su máquina blindada destroza rivales contra los muros de concreto.',
    archetype: 'aggressor',
    kartPrimaryNum: 0x1f2937,
    kartAccentNum: 0xdc2626,
    capHex: '#18181b',
    capDarkHex: '#09090b',
    capNum: 0x18181b,
    suitHex: '#27272a',
    suitDarkHex: '#09090b',
    suitNum: 0x27272a,
    overallHex: '#991b1b',
    overallNum: 0x991b1b,
    skinHex: '#d49a6a',
    skinShadeHex: '#a36b3e',
    skinNum: 0xd49a6a,
    hairHex: '#3f3f46',
    hairNum: 0x3f3f46,
    accentHex: '#ef4444',
    accentNum: 0xef4444,
    accessory: 'garras_scar',
    stats: {
      topSpeedMult: 1.04,
      accelMult: 0.95,
      weightMult: 1.24,
      driftMult: 0.95,
      bars: { speed: 9, accel: 6, weight: 10, drift: 6 },
    },
  },
  {
    id: 'cochi_bombis',
    name: 'Cochi Bombis',
    shortName: 'COCHI BOMBIS',
    nickname: 'Demolición · Caos Urbano',
    emblemLetter: 'B',
    styleTag: 'Saboteador Explosivo · Chaleco Industrial',
    bio: 'Especialista en trampas de clavos y explosivos caseros. Sembrador de caos en Periférico Sur.',
    archetype: 'saboteur',
    kartPrimaryNum: 0xca8a04,
    kartAccentNum: 0x18181b,
    capHex: '#eab308',
    capDarkHex: '#a16207',
    capNum: 0xeab308,
    suitHex: '#3f3f46',
    suitDarkHex: '#18181b',
    suitNum: 0x3f3f46,
    overallHex: '#ca8a04',
    overallNum: 0xca8a04,
    skinHex: '#e8b38b',
    skinShadeHex: '#c2865a',
    skinNum: 0xe8b38b,
    hairHex: '#292524',
    hairNum: 0x292524,
    accentHex: '#f59e0b',
    accentNum: 0xf59e0b,
    accessory: 'tactical_helmet',
    stats: {
      topSpeedMult: 0.99,
      accelMult: 1.05,
      weightMult: 1.08,
      driftMult: 1.01,
      bars: { speed: 7, accel: 9, weight: 8, drift: 8 },
    },
  },
  {
    id: 'diego_cancha',
    name: 'Diego "La Cancha"',
    shortName: 'LA CANCHA',
    nickname: 'Barrio Tapatío · Drifter Puro',
    emblemLetter: 'D',
    styleTag: 'Ágil Callejero · Curvas Cerradas',
    bio: 'Conoce cada bache y vuelta cerrada de Calzada Olímpica. Carga Mini-Turbos más rápido que nadie.',
    archetype: 'drifter',
    kartPrimaryNum: 0x15803d,
    kartAccentNum: 0xf8fafc,
    capHex: '#16a34a',
    capDarkHex: '#14532d',
    capNum: 0x16a34a,
    suitHex: '#15803d',
    suitDarkHex: '#14532d',
    suitNum: 0x15803d,
    overallHex: '#0f172a',
    overallNum: 0x0f172a,
    skinHex: '#d99e70',
    skinShadeHex: '#ae7247',
    skinNum: 0xd99e70,
    hairHex: '#1c1917',
    hairNum: 0x1c1917,
    accentHex: '#4ade80',
    accentNum: 0x4ade80,
    accessory: 'headband',
    stats: {
      topSpeedMult: 0.98,
      accelMult: 1.07,
      weightMult: 0.92,
      driftMult: 1.12,
      bars: { speed: 7, accel: 10, weight: 5, drift: 10 },
    },
  },
  {
    id: 'calavera',
    name: 'Calavera',
    shortName: 'CALAVERA',
    nickname: 'Fantasma de Contramano',
    emblemLetter: 'C',
    styleTag: 'Velocista Nocturno · Máscara Ósea',
    bio: 'Corre en sentido contrario por López Mateos sin parpadear. Velocidad punta brutal y sangre fría.',
    archetype: 'drafter',
    kartPrimaryNum: 0x0f172a,
    kartAccentNum: 0x38bdf8,
    capHex: '#e2e8f0',
    capDarkHex: '#94a3b8',
    capNum: 0xe2e8f0,
    suitHex: '#0f172a',
    suitDarkHex: '#020617',
    suitNum: 0x0f172a,
    overallHex: '#0284c7',
    overallNum: 0x0284c7,
    skinHex: '#f1f5f9',
    skinShadeHex: '#94a3b8',
    skinNum: 0xf1f5f9,
    hairHex: '#020617',
    hairNum: 0x020617,
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
    accessory: 'skull_mask',
    stats: {
      topSpeedMult: 1.06,
      accelMult: 0.99,
      weightMult: 0.96,
      driftMult: 1.03,
      bars: { speed: 10, accel: 8, weight: 6, drift: 8 },
    },
  },
  {
    id: 'el_patron',
    name: 'El Patrón',
    shortName: 'EL PATRÓN',
    nickname: 'Capo Clandestino · Blindado Oro',
    emblemLetter: 'X',
    styleTag: 'Lujo Clandestino · Potencia V8',
    bio: 'Financia las carreras clandestinas de Guadalajara. Su interceptor negro y oro empuja con torque imparable.',
    archetype: 'aggressor',
    kartPrimaryNum: 0x7f1d1d,
    kartAccentNum: 0xf59e0b,
    capHex: '#27272a',
    capDarkHex: '#09090b',
    capNum: 0x27272a,
    suitHex: '#18181b',
    suitDarkHex: '#09090b',
    suitNum: 0x18181b,
    overallHex: '#b45309',
    overallNum: 0xb45309,
    skinHex: '#d79e72',
    skinShadeHex: '#aa7148',
    skinNum: 0xd79e72,
    hairHex: '#18181b',
    hairNum: 0x18181b,
    accentHex: '#fbbf24',
    accentNum: 0xfbbf24,
    accessory: 'patron_shades',
    stats: {
      topSpeedMult: 1.03,
      accelMult: 1.01,
      weightMult: 1.14,
      driftMult: 0.99,
      bars: { speed: 9, accel: 8, weight: 9, drift: 7 },
    },
  },
] as const;

export const DEFAULT_PILOT_ID = 'el_prisionero';

const LEGACY_PILOT_MAP: Record<string, string> = {
  player: 'el_prisionero',
  'rival-1': 'don_garras',
  'rival-2': 'calavera',
  'rival-3': 'cochi_bombis',
  'rival-4': 'diego_cancha',
  'rival-5': 'el_patron',
};

export function getPilotSpec(pilotOrKartId: string): PilotVisualSpec {
  const mapped = LEGACY_PILOT_MAP[pilotOrKartId] ?? pilotOrKartId;
  return PILOT_ROSTER.find((p) => p.id === mapped) ?? PILOT_ROSTER[0];
}

export function getPilotAnimationSpec(state: PilotAnimState): PilotAnimationSpec {
  return PILOT_ANIMATION_SPECS.find((a) => a.id === state) ?? PILOT_ANIMATION_SPECS[0];
}

export interface PilotAnimInput {
  wreckTimer: number;
  finished: boolean;
  rank: number;
  celebrateTimer: number;
  hopHeight: number;
  itemThrowTimer: number;
  isBoosting: boolean;
  miniTurboTimer: number;
  overdriveTimer: number;
  steerSmoothed: number;
  driftDir: -1 | 0 | 1;
}

/**
 * Deterministic Mario-Bros / Mario-Kart priority state machine for pilot animation frames.
 */
export function resolvePilotAnimState(input: PilotAnimInput): PilotAnimState {
  if (input.wreckTimer > 0) {
    return 'hit_spin';
  }
  if ((input.finished && input.rank <= 3) || input.celebrateTimer > 0) {
    return 'victory_cheer';
  }
  if (input.hopHeight > 0.08) {
    return 'jump_trick';
  }
  if (input.itemThrowTimer > 0) {
    return 'item_throw';
  }
  if (input.isBoosting || input.miniTurboTimer > 0 || input.overdriveTimer > 0) {
    return 'boost_fist';
  }
  if (input.driftDir === -1 || input.steerSmoothed < -0.22) {
    return 'turn_left';
  }
  if (input.driftDir === 1 || input.steerSmoothed > 0.22) {
    return 'turn_right';
  }
  return 'idle_drive';
}

/**
 * Computes the active frame index [0..frameCount-1] from elapsed animation time and FPS.
 */
export function computePilotFrameIndex(
  elapsedSeconds: number,
  fps: number,
  frameCount: number,
): number {
  const safeCount = Math.max(1, Math.floor(frameCount));
  const safeFps = Math.max(1, fps);
  const raw = Math.floor(Math.max(0, elapsedSeconds) * safeFps);
  return raw % safeCount;
}
