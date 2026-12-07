// Example crusher for the Format Lab (Crush Labs): the hydraulic press, written against the sandbox api.
// Everything except the machine (balls, crushing, multiplying, counter, look, explosion) comes from api.CrushSim.
export default function create(api: any) {
  const ease = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
  const easeIn = (k: number) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k);
  return class Press extends api.CrushSim {
    period = 0; pressing = false; slams = -1;
    constructor(spec: any, tuned?: any) {
      super(spec, { gravity: false, mult: 3, speed: 360, counter: 'balls', burstFill: 0.6 }, tuned);
      this.period = 2.3 / this.pace;
      this.update(0);
    }
    crushOn() { return this.pressing; }
    update(t: number) {
      const R = 17, gapOpen = 400, gapShut = this.r * 0.5, inner = 310;
      const k = ((t + this.period * 0.15) % this.period) / this.period;
      let slide: number, gap: number;
      if (k < 0.22) { slide = ease(k / 0.22); gap = gapOpen; }
      else if (k < 0.42) { slide = 1; gap = gapOpen + (gapShut - gapOpen) * easeIn((k - 0.22) / 0.2); }
      else if (k < 0.48) { slide = 1; gap = gapShut; }
      else if (k < 0.62) { slide = 1; gap = gapShut + (gapOpen - gapShut) * ease((k - 0.48) / 0.14); }
      else if (k < 0.82) { slide = 1 - ease((k - 0.62) / 0.2); gap = gapOpen; }
      else { slide = 0; gap = gapOpen; }
      this.pressing = k >= 0.22 && k < 0.5;
      const cycle = Math.floor((t + this.period * 0.15) / this.period);
      if (k >= 0.42 && this.slams !== cycle) { this.slams = cycle; this.emit('thunk', 1); }
      const out = api.AR + 60, cx = api.CX, cy = api.AY;
      const tipTop = cx + out - (out + inner) * slide; // top plate comes in from the right
      const tipBot = cx - out + (out + inner) * slide; // bottom plate from the left
      const yT = cy - gap / 2 - R, yB = cy + gap / 2 + R;
      this.caps = [
        { ax: tipTop, ay: yT, bx: tipTop + 620, by: yT, rad: R, body: 1 },
        { ax: tipBot - 620, ay: yB, bx: tipBot, by: yB, rad: R, body: 2 },
      ];
    }
    drawMachine(ctx: any) {
      const [a, b] = this.caps;
      api.rod(ctx, a.bx, a.ay, api.W, a.ay);
      api.rod(ctx, 0, b.ay, b.ax, b.ay);
      for (const c of this.caps) api.steelCap(ctx, c, this.pressing ? 0.35 : 0);
    }
  };
}
