// The eight Harbour Cup clubs: original names, kits, ratings and squads.
// Every player has a rating (pace / shooting / stamina base) and a shirt
// number. Ratings drive speed, shot power and how fast stamina drains;
// tired players slow down and fresh substitutes change a game.
export const TEAMS = [
  {
    id: 'rovers', name: 'Harbour Rovers', short: 'ROV', city: 'Old Quay',
    home: '#1d6fd1', away: '#f4f6f8', trim: '#ffd23f', rating: 84,
    players: [
      { name: 'Mara Voss', num: 1, role: 'GK', pace: 62, shot: 30, stamina: 88 },
      { name: 'Tomas Rill', num: 4, role: 'DF', pace: 74, shot: 55, stamina: 86 },
      { name: 'Ida Marlowe', num: 6, role: 'MF', pace: 79, shot: 72, stamina: 90 },
      { name: 'Kito Anan', num: 8, role: 'MF', pace: 83, shot: 76, stamina: 84 },
      { name: 'Sana Bekele', num: 9, role: 'FW', pace: 88, shot: 89, stamina: 82 },
    ],
    subs: [
      { name: 'Pip Okafor', num: 14, role: 'MF', pace: 86, shot: 70, stamina: 95 },
      { name: 'Rune Halvors', num: 17, role: 'FW', pace: 90, shot: 84, stamina: 93 },
    ],
  },
  {
    id: 'gulls', name: 'Dockside Gulls', short: 'GUL', city: 'Pier End',
    home: '#e8e8e8', away: '#1c2733', trim: '#e4572e', rating: 79,
    players: [
      { name: 'Finn Callow', num: 1, role: 'GK', pace: 60, shot: 28, stamina: 85 },
      { name: 'Bea Lindt', num: 3, role: 'DF', pace: 71, shot: 52, stamina: 84 },
      { name: 'Oskar Venn', num: 7, role: 'MF', pace: 77, shot: 70, stamina: 87 },
      { name: 'Lena Pryce', num: 10, role: 'MF', pace: 81, shot: 78, stamina: 83 },
      { name: 'Dario Fontaine', num: 11, role: 'FW', pace: 85, shot: 84, stamina: 80 },
    ],
    subs: [
      { name: 'Noor Haddad', num: 15, role: 'DF', pace: 76, shot: 58, stamina: 92 },
      { name: 'Ezra Mbeki', num: 19, role: 'FW', pace: 87, shot: 81, stamina: 90 },
    ],
  },
  {
    id: 'lanterns', name: 'Lantern Athletic', short: 'LAN', city: 'Beacon Row',
    home: '#f2b705', away: '#20242a', trim: '#20242a', rating: 82,
    players: [
      { name: 'Yusuf Adeyemi', num: 1, role: 'GK', pace: 63, shot: 32, stamina: 87 },
      { name: 'Greta Sloane', num: 2, role: 'DF', pace: 73, shot: 54, stamina: 85 },
      { name: 'Marco Tiller', num: 5, role: 'MF', pace: 78, shot: 71, stamina: 88 },
      { name: 'Anya Petrova', num: 8, role: 'MF', pace: 82, shot: 75, stamina: 86 },
      { name: 'Jules Moreau', num: 10, role: 'FW', pace: 87, shot: 88, stamina: 81 },
    ],
    subs: [
      { name: 'Hana Sato', num: 13, role: 'MF', pace: 84, shot: 73, stamina: 94 },
      { name: 'Theo Brandt', num: 18, role: 'FW', pace: 89, shot: 82, stamina: 91 },
    ],
  },
  {
    id: 'tide', name: 'Tidepool United', short: 'TID', city: 'Salt Marsh',
    home: '#0e9594', away: '#f4f6f8', trim: '#ffffff', rating: 77,
    players: [
      { name: 'Omar Farouk', num: 1, role: 'GK', pace: 61, shot: 29, stamina: 84 },
      { name: 'Cleo Barnes', num: 4, role: 'DF', pace: 70, shot: 50, stamina: 83 },
      { name: 'Ravi Menon', num: 6, role: 'MF', pace: 76, shot: 68, stamina: 86 },
      { name: 'Sofia Almeida', num: 9, role: 'MF', pace: 80, shot: 74, stamina: 84 },
      { name: 'Kai Nakamura', num: 12, role: 'FW', pace: 84, shot: 83, stamina: 79 },
    ],
    subs: [
      { name: 'Milo Dray', num: 16, role: 'DF', pace: 75, shot: 55, stamina: 93 },
      { name: 'Iris Fontaine', num: 20, role: 'FW', pace: 86, shot: 80, stamina: 92 },
    ],
  },
  {
    id: 'ferrymen', name: 'Ferrymen FC', short: 'FER', city: 'Crossing',
    home: '#7b2d8b', away: '#f4f6f8', trim: '#ffd23f', rating: 80,
    players: [
      { name: 'Anders Holt', num: 1, role: 'GK', pace: 62, shot: 31, stamina: 86 },
      { name: 'Nia Osei', num: 3, role: 'DF', pace: 72, shot: 53, stamina: 85 },
      { name: 'Pavel Novak', num: 7, role: 'MF', pace: 78, shot: 72, stamina: 87 },
      { name: 'Mia Kowalski', num: 11, role: 'MF', pace: 81, shot: 77, stamina: 85 },
      { name: 'Leo Martins', num: 9, role: 'FW', pace: 86, shot: 86, stamina: 80 },
    ],
    subs: [
      { name: 'Zara Iqbal', num: 14, role: 'MF', pace: 85, shot: 71, stamina: 94 },
      { name: 'Felix Grant', num: 21, role: 'FW', pace: 88, shot: 83, stamina: 91 },
    ],
  },
  {
    id: 'cranes', name: 'Crane Yard SC', short: 'CRA', city: 'Iron Wharf',
    home: '#c1272d', away: '#20242a', trim: '#ffffff', rating: 78,
    players: [
      { name: 'Boris Kane', num: 1, role: 'GK', pace: 60, shot: 27, stamina: 83 },
      { name: 'Elif Demir', num: 5, role: 'DF', pace: 71, shot: 51, stamina: 84 },
      { name: 'Sam Osei', num: 6, role: 'MF', pace: 75, shot: 69, stamina: 85 },
      { name: 'Nadia Rahal', num: 8, role: 'MF', pace: 79, shot: 73, stamina: 83 },
      { name: 'Tom Beckett', num: 10, role: 'FW', pace: 85, shot: 85, stamina: 79 },
    ],
    subs: [
      { name: 'Liv Aasen', num: 15, role: 'DF', pace: 74, shot: 56, stamina: 92 },
      { name: 'Owen Price', num: 22, role: 'FW', pace: 87, shot: 82, stamina: 90 },
    ],
  },
  {
    id: 'sails', name: 'North Sails', short: 'NOR', city: 'Windward',
    home: '#12355b', away: '#f4f6f8', trim: '#7fc8f8', rating: 81,
    players: [
      { name: 'Henrik Lund', num: 1, role: 'GK', pace: 63, shot: 30, stamina: 87 },
      { name: 'Aisha Bello', num: 2, role: 'DF', pace: 74, shot: 55, stamina: 86 },
      { name: 'Diego Fuentes', num: 5, role: 'MF', pace: 79, shot: 73, stamina: 88 },
      { name: 'Emma Walsh', num: 7, role: 'MF', pace: 82, shot: 76, stamina: 85 },
      { name: 'Ruben Costa', num: 9, role: 'FW', pace: 88, shot: 87, stamina: 81 },
    ],
    subs: [
      { name: 'Tara Quinn', num: 12, role: 'MF', pace: 83, shot: 72, stamina: 93 },
      { name: 'Jonas Berg', num: 18, role: 'FW', pace: 89, shot: 84, stamina: 92 },
    ],
  },
  {
    id: 'buoys', name: 'Buoy Boys', short: 'BUO', city: 'Float Town',
    home: '#f4841e', away: '#20242a', trim: '#20242a', rating: 76,
    players: [
      { name: 'Karl Jansen', num: 1, role: 'GK', pace: 59, shot: 26, stamina: 82 },
      { name: 'Rosa Vidal', num: 4, role: 'DF', pace: 69, shot: 49, stamina: 82 },
      { name: 'Ali Hassan', num: 6, role: 'MF', pace: 74, shot: 67, stamina: 84 },
      { name: 'June Park', num: 10, role: 'MF', pace: 78, shot: 72, stamina: 82 },
      { name: 'Max Berger', num: 11, role: 'FW', pace: 83, shot: 82, stamina: 78 },
    ],
    subs: [
      { name: 'Sara Lind', num: 13, role: 'DF', pace: 73, shot: 54, stamina: 91 },
      { name: 'Ben Okafor', num: 17, role: 'FW', pace: 85, shot: 79, stamina: 89 },
    ],
  },
];

export function teamById(id) {
  return TEAMS.find((t) => t.id === id) || TEAMS[0];
}

// A starting eleven (five-a-side) plus bench, as live player objects.
export function buildSquad(team, side) {
  const squad = team.players.map((p, i) => ({
    ...p, team: team.id, side, index: i,
    x: 0, y: 0, vx: 0, vy: 0, homeX: 0, homeY: 0,
    stamina: 100, sprinting: false, hasBall: false,
    skillTimer: 0, diveX: 0, diveY: 0, diving: 0,
  }));
  const bench = team.subs.map((p, i) => ({
    ...p, team: team.id, side, index: 5 + i,
    x: 0, y: 0, vx: 0, vy: 0, homeX: 0, homeY: 0,
    stamina: 100, sprinting: false, hasBall: false,
    skillTimer: 0, diveX: 0, diveY: 0, diving: 0, onBench: true,
  }));
  return { squad, bench };
}
