// Example of an invented format, written the way the Format Lab must write them.
// "Drain": balls bounce in a circle whose floor has a hole that slowly widens.
// Fall through = out. Last one inside wins.
export default function create(api: any) {
  const { Sim, CX, CY, R, TAU, flagBall } = api;
  return class Drain extends Sim {
    gap = 0.18; // half-width of the hole, radians
    out: { c: any; t: number; x: number; y: number }[] = [];
    constructor(spec: any) {
      super(spec);
      const n = this.comps.length;
      this.comps.forEach((c: any, i: number) => {
        const a = (i / n) * TAU;
        this.balls.push(this.makeBall(i, CX + Math.cos(a) * R * 0.5, CY + Math.sin(a) * R * 0.5, 34));
      });
      if (this.gy === 0) this.gy = 900;
    }
    physics(dt: number) {
      this.gap = Math.min(0.9, this.gap + dt * (Number(this.spec.custom?.widen ?? 0.02)));
      const rr = R * this.arenaScale();
      for (const b of this.balls) {
        if (!b.alive) continue;
        b.vy += this.gy * dt; b.vx += this.gx * dt;
        b.x += b.vx * dt; b.y += b.vy * dt;
        const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy);
        if (d > rr - b.r) {
          const ang = Math.atan2(dy, dx); // PI/2 = straight down
          const inHole = Math.abs(ang - Math.PI / 2) < this.gap;
          if (inHole) {
            if (d > rr + b.r) { b.alive = false; this.out.push({ c: this.comps[b.team], t: this.t, x: b.x, y: b.y }); this.burst(b.x, b.y, this.comps[b.team].color, 24); this.emit('death', 0.9); }
            continue;
          }
          const nx = dx / d, ny = dy / d, dot = b.vx * nx + b.vy * ny;
          b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny;
          b.x = CX + nx * (rr - b.r); b.y = CY + ny * (rr - b.r);
          const sp = Math.hypot(b.vx, b.vy); if (sp < this.baseSpeed) { b.vx *= this.baseSpeed / sp; b.vy *= this.baseSpeed / sp; }
          this.emit('bounce', 0.5);
        }
      }
      this.collideBalls(() => this.emit('flip', 0.3));
      const alive = this.balls.filter((b: any) => b.alive);
      if (alive.length === 1) this.finish(this.comps[alive[0].team], '');
      if (alive.length === 0) this.finish(this.out.at(-1)?.c ?? null, '');
    }
    drawWorld(ctx: any) {
      const rr = R * this.arenaScale();
      ctx.lineWidth = 14; ctx.strokeStyle = this.spec.palette.accent; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(CX, CY, rr, Math.PI / 2 + this.gap, Math.PI / 2 - this.gap + TAU); ctx.stroke();
      for (const b of this.balls) if (b.alive) flagBall(ctx, b.x, b.y, b.r, this.comps[b.team]);
    }
    scoreboard() { return this.comps.map((_: any, i: number) => ({ value: '', rank: this.balls[i]?.alive ? 1 : 0 })); }
    drawScoreboard() {}
  };
}
