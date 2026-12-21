// Example Crush Labs CONCEPT for the Format Lab: "Stamp line", written against the sandbox api.
// A belt carries balls under a steel stamp that slams on a fixed beat; whatever is under it is crushed.
// The house look, ball physics, squeeze test, counter and ending glow all come from api.CrushScene.
export default function create(api: any) {
  return class StampLine extends api.CrushScene {
    made = 0; nextT = 0.3; safe = 0; slam = -1; total = 40;
    constructor(spec: any, tuned?: any) {
      super(spec, tuned);
      this.wallL = -200; this.wallR = 1400; // no walls: balls ride in from the left and out to the right
      this.total = Math.max(20, Math.min(60, Number(spec.custom?.balls ?? 40)));
      this.build(0);
    }
    paces() { return [1, 1.2, 0.85, 1.5]; } // tuned so the run ends near durationSec
    dullness() { return this.safe === 0 || this.safe === this.total ? 10 : 0; }
    counter() { return { value: this.safe, label: this.finished ? 'survived' : 'safe' }; }
    build(t: number) {
      const P = 1.7 / this.pace, k = (t % P) / P;
      const down = k < 0.5 ? 0 : k < 0.62 ? ((k - 0.5) / 0.12) ** 2 : k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const y = 560 + down * 350, press = k >= 0.5 && k < 0.7;
      if (k >= 0.62 && this.slam !== Math.floor(t / P)) { this.slam = Math.floor(t / P); this.emit('thunk', 1); }
      this.caps = [
        { ax: -200, ay: 1040, bx: 1300, by: 1040, rad: 30, body: 1 }, // the belt
        { ax: 470, ay: y, bx: 610, by: y, rad: 70, body: 2, press },  // the stamp: press = it can crush right now
      ];
    }
    physics(dt: number) {
      this.build(this.t);
      if (this.made < this.total && this.t >= this.nextT) {
        this.addOrb(-60, 960, 34, this.houseColor(this.made++), 0, 0);
        this.nextT = this.t + this.rng.range(0.35, 0.8) / this.pace;
      }
      for (const b of this.orbs) if (b.alive && b.y > 900) b.vx += (480 * this.pace - b.vx) * Math.min(1, dt * 8);
      this.moveOrbs(dt, 0.2); // squeezed between the stamp and the belt = crushed (onCrush pops it)
      for (const b of this.orbs) if (b.alive && b.x > 1140) { b.alive = false; this.safe++; this.emit('bounce', 0.5); }
      if (this.made >= this.total && this.alive() === 0) this.end();
    }
    drawScene(ctx: any) {
      const s = this.caps[1];
      api.rod(ctx, 500, -20, 500, s.ay); api.rod(ctx, 580, -20, 580, s.ay);
      this.drawCaps(ctx);
      for (let i = 0; i < 9; i++) api.gear(ctx, ((i * 140 + this.t * 60) % 1260) - 90, 1130, 48, 14, this.t * 3);
      this.drawOrbs(ctx);
    }
  };
}
