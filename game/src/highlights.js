// Match highlights: the match engine logs every goal with its time and
// scorer, and the reel replays them after the final whistle — a short
// animated recap with a caption for each goal, then the trophy screen.
export class HighlightsReel {
  constructor(match) {
    this.goals = match.events.filter((e) => e.type === 'goal');
    this.index = 0;
    this.timer = 0;
    this.duration = 2.6; // seconds per goal
    this.done = this.goals.length === 0;
  }

  current() {
    return this.goals[this.index] || null;
  }

  update(dt) {
    if (this.done) return;
    this.timer += dt;
    if (this.timer >= this.duration) {
      this.timer = 0;
      this.index++;
      if (this.index >= this.goals.length) this.done = true;
    }
  }

  // Progress 0..1 through the current goal's replay.
  progress() {
    return Math.min(1, this.timer / this.duration);
  }

  caption() {
    const g = this.current();
    if (!g) return 'No goals in this match — a goalless classic.';
    const minute = Math.min(90, Math.floor((g.time / 120) * 90) + 1);
    return `${minute}' — ${g.text}`;
  }
}
