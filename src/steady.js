// Picks the drawing resolution that keeps 60 frames a second.
// It only sees when frames arrive, so it counts late ones: fewer pixels as soon as they pile up,
// more again after a long clean spell, and a level that failed is left alone for a while.
const LATE = 19.5, WINDOW = 45, STEPS = [0.6, 0.7, 0.8, 0.9, 1, 1.12, 1.25, 1.37, 1.5, 1.75, 2];

export class Steady {
  constructor(max) { this.levels = STEPS.filter((s) => s < max - 0.01).concat(max); this.i = this.levels.length - 1; this.bad = this.levels.map(() => ({ until: 0, wait: 45000 })); this.clear(); this.settle = 0; this.trial = null; this.cap = 0; }
  get ratio() { return this.levels[this.i]; }
  clear() { this.n = this.late = this.sum = this.clean = 0; }
  go(i, now) { this.i = Math.max(0, Math.min(this.levels.length - 1, i)); this.clear(); this.settle = now + 350; }
  // Call once a frame with its length; true means the resolution has changed.
  frame(ms, now) {
    if (ms > 250) { this.clear(); this.settle = now + 500; return false; } // tab was hidden or a window moved
    if (now < this.settle) return false;
    this.n++; this.sum += ms; if (ms > LATE) this.late++; this.clean += ms;
    if (this.n < WINDOW) return false;
    const share = this.late / this.n, avg = this.sum / this.n, from = this.i; this.n = this.late = this.sum = 0;
    if (share > 0.12) {
      this.clean = 0; if (now < this.cap) return false;
      // Two drops with nothing gained: something else is holding the frame rate, so take the pixels back.
      if (this.trial && avg > this.trial.avg * 0.93) { if (++this.trial.fails >= 2) { const back = this.trial.from; this.trial = null; this.cap = now + 30000; this.go(back, now); return this.i !== from; } } else this.trial = { avg, from, fails: 0 };
      const b = this.bad[from]; b.until = now + b.wait; b.wait = Math.min(b.wait * 2, 240000);
      this.go(from - (avg > 25 ? 3 : avg > 20.5 ? 2 : 1), now);
    } else {
      this.trial = null;
      // Under 12 ms the display is faster than 60 Hz and there is visible room to spare.
      if (this.clean > (avg < 12 ? 1500 : 6000) && from < this.levels.length - 1 && now > this.bad[from + 1].until) this.go(from + 1, now);
    }
    return this.i !== from;
  }
}
