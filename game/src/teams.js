// Harbour Cup team book: eight original harbour-city clubs, their squads,
// ratings, formations and tactics. No real club or player names anywhere.
export const TEAMS = [
  { id: 'har', name: 'Harbour Athletic', short: 'HAR', colour: '#ffd23e', trim: '#0a2e5c',
    players: ['Maro Kett', 'Ivo Sandal', 'Rook Venn', 'Tomas Brine', 'Kip Halloway', 'Dario Fenn', 'Luka Salt', 'Ben Okafor', 'Jem Cole', 'Ash Pier', 'Nils Anchor'] },
  { id: 'dck', name: 'Dockside Rovers', short: 'DCK', colour: '#ff5c5c', trim: '#ffffff',
    players: ['Pete Crane', 'Milo Hook', 'Sam Tiller', 'Rex Bollard', 'Finn Quay', 'Ollie Mast', 'Gus Rope', 'Theo Buoy', 'Max Ferry', 'Leo Chain', 'Dan Sail'] },
  { id: 'lan', name: 'Lantern FC', short: 'LAN', colour: '#7a5cff', trim: '#ffd23e',
    players: ['Ari Glow', 'Noor Wick', 'Ezra Flame', 'Kai Ember', 'Sol Beam', 'Rae Lumen', 'Iris Spark', 'Jonah Torch', 'Mia Candle', 'Eli Prism', 'Zoe Halo'] },
  { id: 'tid', name: 'Tidepool United', short: 'TID', colour: '#2fd4c4', trim: '#08233f',
    players: ['Cole Reef', 'Drew Coral', 'Sam Shell', 'Jay Kelp', 'Rob Wave', 'Tim Foam', 'Al Bay', 'Ken Surf', 'Lou Pearl', 'Pat Drift', 'Ray Shore'] },
  { id: 'gul', name: 'Gullwing City', short: 'GUL', colour: '#ffffff', trim: '#e0245e',
    players: ['Hugo Wing', 'Faye Soar', 'Otto Glide', 'Nina Crest', 'Paul Feather', 'Sara Beak', 'Tom Talon', 'Eva Plum', 'Ian Swift', 'Amy Gale', 'Bob Storm'] },
  { id: 'fis', name: 'Fishmarket Town', short: 'FIS', colour: '#ff9f1c', trim: '#123a5e',
    players: ['Hal Net', 'Sue Catch', 'Vic Scale', 'Amy Trout', 'Joe Bass', 'Kim Pike', 'Lee Carp', 'May Cod', 'Ron Eel', 'Dee Ray', 'Al Tuna'] },
  { id: 'fog', name: 'Foghorn Albion', short: 'FOG', colour: '#9aa5b1', trim: '#ffd23e',
    players: ['Bert Horn', 'Sid Mist', 'Al Dew', 'Gus Haze', 'Ted Damp', 'Roy Grey', 'Sam Dusk', 'Kit Murk', 'Lou Smog', 'Pat Cloud', 'Eli Fog'] },
  { id: 'bea', name: 'Beacon Rangers', short: 'BEA', colour: '#2fae5f', trim: '#ffffff',
    players: ['Will Light', 'Jack Signal', 'Fred Tower', 'Hank Beam', 'Carl Lens', 'Dave Ray', 'Earl Flash', 'Moe Shine', 'Stu Lamp', 'Vic Glow', 'Art Spark'] },
];

export const FORMATIONS = {
  '4-4-2': { gk: [0.06, 0.50], df: [[0.24, 0.16], [0.24, 0.38], [0.24, 0.62], [0.24, 0.84]], mf: [[0.45, 0.14], [0.45, 0.38], [0.45, 0.62], [0.45, 0.86]], fw: [[0.62, 0.35], [0.62, 0.65]] },
  '4-3-3': { gk: [0.06, 0.50], df: [[0.24, 0.16], [0.24, 0.38], [0.24, 0.62], [0.24, 0.84]], mf: [[0.44, 0.28], [0.42, 0.50], [0.44, 0.72]], fw: [[0.64, 0.16], [0.66, 0.50], [0.64, 0.84]] },
  '3-5-2': { gk: [0.06, 0.50], df: [[0.22, 0.22], [0.22, 0.50], [0.22, 0.78]], mf: [[0.42, 0.10], [0.42, 0.30], [0.42, 0.50], [0.42, 0.70], [0.42, 0.90]], fw: [[0.62, 0.35], [0.62, 0.65]] },
};

export const MENTALITIES = {
  'Park the Bus': { push: 0.55, press: 0.35, risk: 0.25, label: 'Deep block, counter when the moment comes.' },
  'Balanced': { push: 1.0, press: 0.65, risk: 0.5, label: 'Shape first, then strike.' },
  'All-Out Attack': { push: 1.45, press: 0.95, risk: 0.85, label: 'Everyone forward. Harbour roars.' },
};

// Build a squad of 11 (or 5) players with ratings, stamina and a role.
export function buildSquad(team, count, rng) {
  const names = [...team.players];
  const squad = [];
  const roles = count === 5 ? ['GK', 'DF', 'DF', 'FW', 'FW'] : ['GK', 'DF', 'DF', 'DF', 'DF', 'MF', 'MF', 'MF', 'MF', 'FW', 'FW'];
  for (let i = 0; i < count; i++) {
    const pace = 62 + Math.floor(rng() * 30);
    const shot = 58 + Math.floor(rng() * 36);
    const pass = 60 + Math.floor(rng() * 34);
    squad.push({
      name: names[i % names.length], number: i + 1, role: roles[i],
      pace, shot, pass, stamina: 100, x: 0, y: 0, vx: 0, vy: 0,
      homeX: 0, homeY: 0, hasBall: false, tired: false, sub: false,
    });
  }
  return squad;
}

// League table helpers for Season mode.
export function emptyTable() {
  return TEAMS.map((t, i) => ({ idx: i, id: t.id, name: t.name, short: t.short, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
}
export function applyResult(table, homeIdx, awayIdx, hg, ag) {
  for (const row of table) {
    if (row.idx === homeIdx) { row.p++; row.gf += hg; row.ga += ag; if (hg > ag) { row.w++; row.pts += 3; } else if (hg === ag) { row.d++; row.pts++; } else row.l++; }
    if (row.idx === awayIdx) { row.p++; row.gf += ag; row.ga += hg; if (ag > hg) { row.w++; row.pts += 3; } else if (ag === hg) { row.d++; row.pts++; } else row.l++; }
  }
  table.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}
