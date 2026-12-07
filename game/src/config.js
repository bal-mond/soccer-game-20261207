// Harbor Gulls vs Ember Foxes — match configuration and team data.
// One clear job: every tunable number and the two original clubs live here.

export const PITCH = {
  width: 1040,
  height: 660,
  margin: 46,
  goalWidth: 190,
  goalDepth: 34,
  centerRadius: 82,
  penaltyWidth: 300,
  penaltyDepth: 120,
  cornerRadius: 18,
};

export const MATCH = {
  halfSeconds: 90,
  halves: 2,
  goalCelebrationSeconds: 3.0,
  halftimeSeconds: 4.0,
  kickoffCountdownSeconds: 1.2,
};

export const PHYSICS = {
  ballFriction: 0.42,
  ballMaxSpeed: 780,
  ballRadius: 8,
  playerRadius: 13,
  playerAccel: 1500,
  playerMaxSpeed: 235,
  sprintMultiplier: 1.45,
  sprintDrain: 26,
  staminaRegen: 15,
  tackleRange: 26,
  dribbleDistance: 22,
  shotPower: 640,
  passPower: 420,
  goalkeeperDiveSpeed: 520,
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Harbor Gulls',
    short: 'GUL',
    kit: '#17b6a4',
    kitTrim: '#f4f1e6',
    shorts: '#0d5c55',
    numberColor: '#ffffff',
    attackDir: 1,
  },
  away: {
    key: 'away',
    name: 'Ember Foxes',
    short: 'FOX',
    kit: '#e8632c',
    kitTrim: '#2b2118',
    shorts: '#26221f',
    numberColor: '#ffffff',
    attackDir: -1,
  },
};

// Formation slots (x, y) as fractions of pitch width/height, from the team's
// own left-to-right perspective (attacking to the right). 5v5: keeper + 2 + 2.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.5 },
  { role: 'DF', x: 0.26, y: 0.28 },
  { role: 'DF', x: 0.26, y: 0.72 },
  { role: 'FW', x: 0.52, y: 0.32 },
  { role: 'FW', x: 0.52, y: 0.68 },
];

export const PLAYER_NAMES = {
  home: ['Marlow', 'Kestrel', 'Brine', 'Tallow', 'Pip'],
  away: ['Ash', 'Rowan', 'Cinder', 'Flint', 'Sable'],
};

export const DIFFICULTY = {
  easy: { aiSpeed: 0.82, aiPress: 0.55, aiShotError: 0.22, label: 'Harbour League (Easy)' },
  normal: { aiSpeed: 1.0, aiPress: 0.8, aiShotError: 0.13, label: 'Coastal Cup (Normal)' },
  hard: { aiSpeed: 1.14, aiPress: 1.0, aiShotError: 0.07, label: 'Storm Final (Hard)' },
};

export const COLORS = {
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.92)',
  standA: '#2c4a6e',
  standB: '#38597f',
  crowdDots: ['#f2c14e', '#e4572e', '#f6f1e7', '#4ecdc4', '#ff8fa3', '#9b7ede'],
  nightSky: '#0b1e33',
  floodlight: 'rgba(255,244,200,0.16)',
};
