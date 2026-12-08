// The eight original Harbour Cup clubs. All names, colours and nicknames are
// invented for this game; no real club is used anywhere.
export const TEAMS = [
  { id: 'rovers', name: 'Harbour Rovers', short: 'HAR', home: '#e63946', away: '#f4f1de', attack: 78, defence: 76, keeper: 80, motto: 'The red tide rolls in' },
  { id: 'dockside', name: 'Dockside United', short: 'DOC', home: '#1d3557', away: '#a8dadc', attack: 74, defence: 80, keeper: 78, motto: 'Built on the docks' },
  { id: 'lighthouse', name: 'Lighthouse FC', short: 'LIG', home: '#f4d35e', away: '#2b2d42', attack: 82, defence: 70, keeper: 74, motto: 'Guiding light, sharp strike' },
  { id: 'ferry', name: 'Ferry Town Athletic', short: 'FER', home: '#2a9d8f', away: '#e9c46a', attack: 76, defence: 74, keeper: 76, motto: 'Never late to the ball' },
  { id: 'anchor', name: 'Anchor City', short: 'ANC', home: '#6d6875', away: '#ffb4a2', attack: 70, defence: 84, keeper: 82, motto: 'Impossible to move' },
  { id: 'gullwing', name: 'Gullwing FC', short: 'GUL', home: '#ffffff', away: '#4361ee', attack: 84, defence: 72, keeper: 72, motto: 'Fast wings, faster feet' },
  { id: 'tidepool', name: 'Tidepool Rovers', short: 'TID', home: '#06d6a0', away: '#073b4c', attack: 72, defence: 78, keeper: 79, motto: 'Rising with every tide' },
  { id: 'breakwater', name: 'Breakwater SC', short: 'BRK', home: '#ff8500', away: '#14213d', attack: 80, defence: 78, keeper: 75, motto: 'The wall that attacks' },
];

export function teamById(id) {
  return TEAMS.find((t) => t.id === id) || TEAMS[0];
}

// Outfield shirt numbers for a 5-a-side side.
export const SHIRT_NUMBERS = [1, 4, 7, 9, 11];

// Player first names and surnames, invented, used to build squad lists.
const FIRST = ['Milo', 'Jasper', 'Theo', 'Ravi', 'Noor', 'Elif', 'Kofi', 'Sana', 'Dario', 'Ines', 'Piotr', 'Lena', 'Omar', 'Yuki', 'Felix', 'Mara'];
const LAST = ['Harbour', 'Quay', 'Marlin', 'Sail', 'Coral', 'Beacon', 'Drift', 'Anchor', 'Tide', 'Storm', 'Pier', 'Lagoon', 'Reef', 'Current', 'Breeze', 'Harbor'];

export function makeSquad(team, rng) {
  const used = new Set();
  const squad = [];
  for (let i = 0; i < 5; i++) {
    let name = '';
    do {
      name = `${rng.pick(FIRST)} ${rng.pick(LAST)}`;
    } while (used.has(name));
    used.add(name);
    squad.push({
      name,
      number: SHIRT_NUMBERS[i],
      role: i === 0 ? 'GK' : i === 1 ? 'DEF' : i === 2 ? 'MID' : i === 3 ? 'MID' : 'FWD',
      pace: rng.int(62, 94),
      stamina: rng.int(60, 96),
    });
  }
  return squad;
}
