// Live commentary lines for Harbour Cup. The ticker picks a line for each
// match event and never repeats the same line twice in a row.
const LINES = {
  kickoff: [
    'And we are underway at the Harbour Arena!',
    'The whistle blows — Harbour Cup football is on!',
    'Both sides settle in as the cup tie begins.',
    'A huge night under the lights — kickoff!',
  ],
  goal: [
    'GOAL! The net ripples and the crowd erupts!',
    'GOAL! A finish of real class — the Harbour Arena shakes!',
    'GOAL! That one will be replayed all week!',
    'GOAL! Clinical, calm, and right in the corner!',
  ],
  save: [
    'What a save! The keeper flies across his line!',
    'Saved! The keeper parries it away at full stretch!',
    'The keeper reads it — a huge stop!',
    'Denied! The goalkeeper gets a strong hand to it!',
  ],
  corner: [
    'Corner coming up — the big men crowd the box.',
    'A corner now, and the crowd rises to its feet.',
    'Set piece time — can they make the delivery count?',
  ],
  freekick: [
    'Free kick in a dangerous spot — the wall lines up.',
    'A free kick now — everyone holds their breath.',
  ],
  penalty: [
    'Penalty! The taker places the ball on the spot...',
    'From twelve yards — this is cup-tie drama!',
  ],
  skill: [
    'A delightful skill move — the defender is left standing!',
    'Through-ball splits the defence wide open!',
    'A cheeky chip — audacious and nearly perfect!',
    'Sprint burst! He leaves his marker for dead!',
  ],
  halftime: [
    'Half time at the Harbour Arena — a breather for both sides.',
    'The whistle for half time — what a first half!',
  ],
  fulltime: [
    'Full time! The Harbour Arena applauds both teams.',
    'That is full time — cup football at its finest!',
  ],
  shootout: [
    'We go to penalties — the cruellest way to decide a cup tie!',
    'Shootout time — heroes are made from twelve yards.',
  ],
  trophy: [
    'Champions! The Harbour Cup is lifted into the night sky!',
    'The trophy is theirs — Harbour Cup champions!',
  ],
};

let lastLine = '';

export function commentaryLine(event, rng) {
  const pool = LINES[event] || LINES.kickoff;
  let line = pool[Math.floor(rng.next() * pool.length)];
  let guard = 0;
  while (line === lastLine && guard++ < 8) {
    line = pool[Math.floor(rng.next() * pool.length)];
  }
  lastLine = line;
  return line;
}

export function goalScorerLine(scorer, teamShort, rng) {
  const pool = [
    `${scorer} scores for ${teamShort}!`,
    `${scorer} finds the net for ${teamShort}!`,
    `A fine finish from ${scorer} — ${teamShort} celebrate!`,
  ];
  return pool[Math.floor(rng.next() * pool.length)];
}
