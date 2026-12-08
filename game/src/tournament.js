// Harbour Cup tournament: a group stage (two groups of four, three group
// matches each) followed by a semi-final and a final, then the trophy.
// Other group results are simulated so the table feels alive.
import { TEAMS, teamById } from './teams.js';

export const STAGES = ['Group stage', 'Semi-final', 'The Final'];

export function createTournament(playerTeamId, rng) {
  const others = TEAMS.filter((t) => t.id !== playerTeamId);
  // Shuffle the other seven teams, then split into the player's group of
  // four and the other group of four.
  const shuffled = [...others];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const groupA = [teamById(playerTeamId), shuffled[0], shuffled[1], shuffled[2]];
  const groupB = [shuffled[3], shuffled[4], shuffled[5], shuffled[6]];
  const table = {};
  for (const t of [...groupA, ...groupB]) {
    table[t.id] = { id: t.id, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, points: 0 };
  }
  return {
    playerTeamId,
    groupA: groupA.map((t) => t.id),
    groupB: groupB.map((t) => t.id),
    table,
    groupRound: 0, // 0..2 group matches played by the player
    stage: 'group', // group | semi | final | champion | out
    semiOpponent: null,
    finalOpponent: null,
    results: [], // { stage, home, away, homeGoals, awayGoals }
    champion: null,
    playerOut: false,
  };
}

export function playerGroupOpponents(t) {
  const group = t.groupA.includes(t.playerTeamId) ? t.groupA : t.groupB;
  return group.filter((id) => id !== t.playerTeamId);
}

export function nextGroupOpponent(t) {
  const opps = playerGroupOpponents(t);
  return opps[t.groupRound] || null;
}

export function currentStageLabel(t) {
  if (t.stage === 'group') return `Group stage — match ${t.groupRound + 1} of 3`;
  if (t.stage === 'semi') return 'Semi-final';
  if (t.stage === 'final') return 'The Final';
  if (t.stage === 'champion') return 'Champions';
  return 'Harbour Cup';
}

function record(table, homeId, awayId, homeGoals, awayGoals) {
  const h = table[homeId];
  const a = table[awayId];
  h.played++; a.played++;
  h.gf += homeGoals; h.ga += awayGoals;
  a.gf += awayGoals; a.ga += homeGoals;
  if (homeGoals > awayGoals) { h.won++; a.lost++; h.points += 3; }
  else if (homeGoals < awayGoals) { a.won++; h.lost++; a.points += 3; }
  else { h.drawn++; a.drawn++; h.points += 1; a.points += 1; }
}

function simulateScore(rng, attackA, attackB) {
  const goalsA = Math.max(0, Math.round(rng.range(0, 2.4) + (attackA - attackB) * 0.02));
  const goalsB = Math.max(0, Math.round(rng.range(0, 2.4) + (attackB - attackA) * 0.02));
  return [Math.min(goalsA, 5), Math.min(goalsB, 5)];
}

// Record the player's group result, simulate the other group games of this
// round, and move the tournament on (semi-final pairings or elimination).
export function recordGroupResult(t, playerGoals, oppGoals, rng) {
  const oppId = nextGroupOpponent(t);
  t.results.push({ stage: 'group', home: t.playerTeamId, away: oppId, homeGoals: playerGoals, awayGoals: oppGoals });
  record(t.table, t.playerTeamId, oppId, playerGoals, oppGoals);
  // Simulate the other two group games of this round in both groups.
  const groups = [t.groupA, t.groupB];
  for (const g of groups) {
    const pairings = [[g[0], g[1]], [g[2], g[3]]];
    for (const [h, a] of pairings) {
      if (h === t.playerTeamId || a === t.playerTeamId) continue;
      if (t.table[h].played > t.groupRound) continue;
      const [hg, ag] = simulateScore(rng, teamById(h).attack, teamById(a).attack);
      t.results.push({ stage: 'group', home: h, away: a, homeGoals: hg, awayGoals: ag });
      record(t.table, h, a, hg, ag);
    }
  }
  t.groupRound++;
  if (t.groupRound >= 3) {
    const standings = groupStandings(t, t.groupA.includes(t.playerTeamId) ? t.groupA : t.groupB);
    const qualified = standings[0].id === t.playerTeamId || standings[1].id === t.playerTeamId;
    if (!qualified) {
      t.stage = 'out';
      t.playerOut = true;
      return;
    }
    const otherGroup = t.groupA.includes(t.playerTeamId) ? t.groupB : t.groupA;
    const otherStandings = groupStandings(t, otherGroup);
    const playerRank = standings.findIndex((s) => s.id === t.playerTeamId);
    // Winner plays the other group's runner-up, runner-up plays its winner.
    t.semiOpponent = playerRank === 0 ? otherStandings[1].id : otherStandings[0].id;
    t.stage = 'semi';
  }
}

export function groupStandings(t, groupIds) {
  return groupIds
    .map((id) => t.table[id])
    .sort((a, b) => (b.points - a.points) || ((b.gf - b.ga) - (a.gf - a.ga)) || (b.gf - a.gf));
}

export function recordKnockoutResult(t, playerGoals, oppGoals, shootoutWon) {
  const oppId = t.stage === 'semi' ? t.semiOpponent : t.finalOpponent;
  t.results.push({ stage: t.stage, home: t.playerTeamId, away: oppId, homeGoals: playerGoals, awayGoals: oppGoals, shootoutWon: shootoutWon || false });
  const playerWon = playerGoals > oppGoals || (playerGoals === oppGoals && shootoutWon);
  if (!playerWon) {
    t.stage = 'out';
    t.playerOut = true;
    return;
  }
  if (t.stage === 'semi') {
    // The other semi-final is simulated to pick the final opponent.
    const otherGroup = t.groupA.includes(t.playerTeamId) ? t.groupB : t.groupA;
    const otherStandings = groupStandings(t, otherGroup);
    const semiLoser = t.semiOpponent;
    const candidates = otherStandings.filter((s) => s.id !== semiLoser);
    // Final opponent: the best remaining side from the other group.
    t.finalOpponent = candidates[0].id;
    t.stage = 'final';
  } else {
    t.stage = 'champion';
    t.champion = t.playerTeamId;
  }
}
