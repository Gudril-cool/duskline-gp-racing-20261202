// DUSKLINE GP — every number that tunes the game in one place.
// One track, one deep handling model: drift charges boost, slipstream pays off,
// corners reward braking early. All speeds are m/s in code; the HUD shows km/h.
export const GAME_NAME = 'DUSKLINE GP';
export const GAME_TITLE = 'DUSKLINE GP';
export const GAME_SUBTITLE = 'Sunset Mountain-Pass Grand Prix';

// --- Race rules ---
export const LAPS = 3;
export const CAR_COUNT = 6;
export const ROAD_HALF_WIDTH = 7; // metres, drivable asphalt half-width
export const GRID_SPACING = 9; // metres between grid rows
export const COUNTDOWN_MS = 3000; // 3-2-1-GO

// --- Player handling (the deep core: grip, drift, boost, slipstream) ---
export const PLAYER = {
  topSpeed: 58, // ~209 km/h
  accel: 15,
  brake: 34,
  reverseTop: 12,
  steerRate: 2.4, // rad/s of heading at low speed, eased off as speed rises
  grip: 8.0, // how fast lateral velocity is killed (high = planted)
  driftGrip: 2.2, // lateral grip while drifting (low = tail slides)
  driftMinSpeed: 18, // m/s before a hard steer can break the rear loose
  boostAccel: 16, // extra acceleration while boosting
  boostDrain: 0.55, // meter per second while boosting
  boostChargeDrift: 0.22, // meter per second gained while drifting
  boostChargeSlip: 0.10, // meter per second gained in a slipstream
  offTrackDrag: 0.55, // extra drag multiplier off the asphalt
  wallLimit: 21, // metres from centreline: soft wall
};

// --- Track: one memorable mountain-pass loop ---
// [x, z, y] control points of the closed centreline. East hairpin, northern
// S-curves, western sweeper, southern straight home. y is elevation.
export const TRACK_POINTS = [
  [0, 0, 0],
  [120, 0, 2],
  [220, 10, 6],
  [290, 60, 10],
  [300, 140, 12], // hairpin apex (tight 180, rewards early braking)
  [250, 200, 14],
  [160, 210, 10], // S-curves
  [90, 170, 6],
  [30, 200, 8],
  [-60, 230, 12], // far northern sweeper
  [-160, 200, 10],
  [-230, 120, 6],
  [-240, 30, 2], // western sweeper
  [-180, -60, 0],
  [-90, -70, 0], // southern straight home
  [-40, -30, 0],
];
export const TRACK_SAMPLE_STEP = 2; // metres between precomputed centreline samples
export const TRACK_SEGMENTS = 420; // ribbon segments for the road mesh

// --- The field: six cars, six silhouettes, six liveries ---
// bodyLen/bodyW/spoiler/cabinShift change each silhouette; skill sets the AI pace.
export const LIVERIES = [
  { name: 'YOU', color: 0xf5f0e6, accent: 0xff6a00, number: '07', bodyLen: 4.4, bodyW: 2.0, spoiler: true, cabinShift: -0.2, skill: 1.0, player: true },
  { name: 'KAI', color: 0x2563eb, accent: 0x93c5fd, number: '12', bodyLen: 4.6, bodyW: 2.0, spoiler: true, cabinShift: -0.3, skill: 0.985 },
  { name: 'MIRA', color: 0xdb2777, accent: 0xfbcfe8, number: '23', bodyLen: 4.2, bodyW: 1.9, spoiler: false, cabinShift: 0.1, skill: 0.975 },
  { name: 'LEO', color: 0x059669, accent: 0xa7f3d0, number: '34', bodyLen: 4.5, bodyW: 2.1, spoiler: true, cabinShift: 0.0, skill: 0.965 },
  { name: 'RYU', color: 0xeab308, accent: 0xfef08a, number: '45', bodyLen: 4.3, bodyW: 1.9, spoiler: true, cabinShift: -0.1, skill: 0.955 },
  { name: 'NOVA', color: 0x7c3aed, accent: 0xddd6fe, number: '56', bodyLen: 4.7, bodyW: 2.0, spoiler: false, cabinShift: -0.25, skill: 0.945 },
];

// --- Presentation ---
export const SKY_TOP = 0x2b1b4d; // dusk purple overhead
export const SKY_HORIZON = 0xff7a3c; // sunset orange at the horizon
export const FOG_COLOR = 0xe8703f;
export const SUN_COLOR = 0xffd9a0;
export const CAMERA_FOV = 62;
export const CAMERA_FOV_FAST = 70;

export const BEST_KEY = 'duskline-gp-best-ms';
