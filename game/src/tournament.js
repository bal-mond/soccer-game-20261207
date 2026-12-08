// The Harbour Cup tournament: two groups of four, then semi-finals and a
// final under the lights. The player is always Harbour Rovers; the other
// group's results are simulated from team ratings with the seeded rng.
// A win moves the bracket on; the bracket screen shows it live.
import { TEAMS, teamById } from './teams.js';
import { shuffle } from './rng.js';

export function makeTournament(rng) {
  const others = shuffle(rng, TEAMS.filter((t) => t.id !== 'rovers'));
  const groupA = [teamById('rovers'), others[0], others[1], others[2]];
  const groupB = [others[3], others[4], others[5], others[6]];
  const table = (group) => group.map((t) => ({ team: t, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
  return {
    groups: [table(groupA), table(groupB)],
    fixtures: [], // {group, home, away, played, hs, as}
    semis: [null, null], // {home, away, hs, as, played}
    final: null,
    champion: null,
    stage: 'group', // group | semi | final | done
    playerRound: 0,
    buildFixtures(rng2) {
      for (let g = 0; g < 2; g++) {
        const ids = this.groups[g].map((r) => r.team.id);
        const pairs = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
        for (const [a, b] of pairs) {
          this.fixtures.push({ group: g, home: ids[a], away: ids[b], played: false, hs: 0, as: 0 });
        }
      }
    },
  };
}

// Simulate a match between two teams from their ratings (3-4 goals a game
// on average for a 5-a-side cup tie).
export function simulateResult(home, away, rng) {
  const diff = (home.rating - away.rating) / 14;
  const hs = Math.max(0, Math.round(1.6 + diff + rng() * 2.2));
  const as = Math.max(0, Math.round(1.6 - diff + rng() * 2.2));
  return { hs, as };
}

function applyResult(tournament, group, homeId, awayId, hs, as) {
  const rows = tournament.groups[group];
  const h = rows.find((r) => r.team.id === homeId);
  const a = rows.find((r) => r.team.id === awayId);
  h.p++; a.p++; h.gf += hs; h.ga += as; a.gf += as; a.ga += hs;
  if (hs > as) { h.w++; a.l++; h.pts += 3; }
  else if (as > hs) { a.w++; h.l++; a.pts += 3; }
  else { h.d++; a.d++; h.pts++; a.pts++; }
}

// Record a played fixture. Non-player fixtures in the same round are
// simulated so the table stays honest.
export function recordFixture(tournament, fixture, hs, as, rng) {
  fixture.played = true; fixture.hs = hs; fixture.as = as;
  applyResult(tournament, fixture.group, fixture.home, fixture.away, hs, as);
  // Simulate the other fixture of this round (same group, same round).
  const round = Math.floor(tournament.fixtures.indexOf(fixture) / 2);
  for (const f of tournament.fixtures) {
    if (f.played || f.group !== fixture.group) continue;
    if (Math.floor(tournament.fixtures.indexOf(f) / 2) !== round) continue;
    const r = simulateResult(teamById(f.home), teamById(f.away), rng);
    f.played = true; f.hs = r.hs; f.as = r.as;
    applyResult(tournament, f.group, f.home, f.away, r.hs, r.as);
  }
  tournament.playerRound++;
}

// Standings sorted by points, then goal difference, then goals scored.
export function standings(rows) {
  return rows.slice().sort((a, b) =>
    (b.pts - a.pts) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf));
}

export function groupDone(tournament, g) {
  return tournament.fixtures.filter((f) => f.group === g).every((f) => f.played);
}

export function nextPlayerFixture(tournament) {
  return tournament.fixtures.find((f) => !f.played && (f.home === 'rovers' || f.away === 'rovers'));
}

// After the groups, seed the semi-finals: group winners play the other
// group's runners-up.
export function seedKnockout(tournament) {
  const a = standings(tournament.groups[0]);
  const b = standings(tournament.groups[1]);
  tournament.semis = [
    { home: a[0].team.id, away: b[1].team.id, hs: 0, as: 0, played: false },
    { home: b[0].team.id, away: a[1].team.id, hs: 0, as: 0, played: false },
  ];
  tournament.stage = 'semi';
}

// Simulate a semi the player is not in; the player's semi is played live.
export function simulateOtherSemi(tournament, index, rng) {
  const s = tournament.semis[index];
  if (s.played) return;
  let r = simulateResult(teamById(s.home), teamById(s.away), rng);
  let guard = 0;
  while (r.hs === r.as && guard++ < 20) r = simulateResult(teamById(s.home), teamById(s.away), rng);
  s.hs = r.hs; s.as = r.as; s.played = true;
}

export function semiWinners(tournament) {
  return tournament.semis.map((s) => (s.hs > s.as ? s.home : s.away));
}
