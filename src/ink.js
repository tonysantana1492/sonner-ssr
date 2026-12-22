class Ink {
  flights = [];
  constructor(el, world) {
    this.el = el;
    this.world = world;
  }
  stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.flights = [];
  }
  rim(r, top, turn, fan) {
    const R = Math.min(22, r.h / 2),
      a = r.w - 2 * R,
      b = r.h - 2 * R,
      q = (Math.PI * R) / 2,
      all = 2 * (a + b) + 4 * q,
      out = [];
    const at = (s) => {
      s = ((s % all) + all) % all;
      const arc = (cx, cy, from, d) => [cx + R * Math.cos(from + d / R), cy + R * Math.sin(from + d / R)];
      if (s < a) return [r.x + R + s, r.y];
      s -= a;
      if (s < q) return arc(r.x + r.w - R, r.y + R, -Math.PI / 2, s);
      s -= q;
      if (s < b) return [r.x + r.w, r.y + R + s];
      s -= b;
      if (s < q) return arc(r.x + r.w - R, r.y + r.h - R, 0, s);
      s -= q;
      if (s < a) return [r.x + r.w - R - s, r.y + r.h];
      s -= a;
      if (s < q) return arc(r.x + R, r.y + r.h - R, Math.PI / 2, s);
      s -= q;
      if (s < b) return [r.x, r.y + r.h - R - s];
      return arc(r.x + R, r.y + R, Math.PI, s - b);
    };
    const start =
      top === "bottom"
        ? 1.5 * a + b + 2 * q - fan * a * 0.8
        : top
          ? a / 2 + fan * a * 0.8
          : all - q - b / 2 - fan * b * 0.9;
    for (let s = 0; s <= all * 0.54; s += 5) out.push(at(start + turn * s));
    return out;
  }
  curve(p) {
    const out = [];
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] ?? p[i],
        b = p[i],
        c = p[i + 1],
        d = p[i + 2] ?? c,
        n = Math.max(6, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 5));
      for (let j = 0; j < n; j++) {
        const t = j / n,
          f = (i) =>
            0.5 *
            (2 * b[i] +
              (c[i] - a[i]) * t +
              (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
              (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t);
        out.push([f(0), f(1)]);
      }
    }
    out.push(p[p.length - 1]);
    return out;
  }
  even(pts) {
    const out = [pts[0]];
    let left = 5,
      i = 1,
      [x, y] = pts[0];
    while (i < pts.length) {
      const [X, Y] = pts[i],
        d = Math.hypot(X - x, Y - y);
      if (d >= left) {
        x += ((X - x) * left) / d;
        y += ((Y - y) * left) / d;
        out.push([x, y]);
        left = 5;
      } else {
        left -= d;
        x = X;
        y = Y;
        i++;
      }
    }
    return out;
  }
  launch({ starts, route, card, top, hue, count, time, wide, letters, reveal, done, dark }) {
    const rnd = (i, k) => {
        const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
        return v - Math.floor(v);
      },
      strands = [];
    for (let i = 0; i < count; i++) {
      const v = count > 1 ? i / (count - 1) : 0.5,
        side = (v - 0.5) * 2,
        edge = card ? this.rim(card, top, i % 2 ? 1 : -1, v - 0.5) : null,
        road = this.even(this.curve([starts[i % starts.length], ...(edge ? [...route.slice(0, -1), edge[0]] : route)])),
        n = road.length,
        swing = wide * (side * 0.8 + (rnd(i, 1) - 0.5) * 0.7),
        phase = rnd(i, 2) * 6.28;
      const bent = road.map((p, j) => {
        const t = j / (n - 1),
          q = road[Math.min(n - 1, j + 1)],
          o = road[Math.max(0, j - 1)],
          d = Math.hypot(q[0] - o[0], q[1] - o[1]) || 1,
          w = Math.sin(Math.PI * t) ** 1.2 * swing * (0.75 + 0.45 * Math.sin(phase + t * 5));
        return [p[0] - ((q[1] - o[1]) / d) * w, p[1] + ((q[0] - o[0]) / d) * w];
      });
      let path = bent;
      if (edge) {
        const all = this.even([...bent, ...edge]),
          at = bent.length;
        path = all.map((p, j) => {
          const w = Math.round(7 * Math.max(0, 1 - Math.abs(j - at) / 11));
          if (!w) return p;
          let x = 0,
            y = 0;
          for (let q = j - w; q <= j + w; q++) {
            const o = all[Math.max(0, Math.min(all.length - 1, q))];
            x += o[0];
            y += o[1];
          }
          return [x / (2 * w + 1), y / (2 * w + 1)];
        });
      }
      const a = hue[i % 2 ? 1 : 0],
        b = hue[i % 3 === 0 ? 2 : 1],
        m = rnd(i, 3);
      strands.push({
        path,
        road: n,
        lag: rnd(i, 4) * 0.2,
        tail: 46 + rnd(i, 5) * 60,
        thick: 0.8 + rnd(i, 6) * 1.5,
        color: a.map((c, k) => Math.round(c + (b[k] - c) * m)),
      });
    }
    const from = starts.reduce((m, p) => [m[0] + p[0] / starts.length, m[1] + p[1] / starts.length], [0, 0]);
    this.flights.push({
      strands,
      spine: this.even(this.curve([from, ...route])),
      t0: performance.now(),
      time,
      card,
      hue,
      letters: letters ?? [],
      dark: dark ?? (() => false),
      reveal: reveal ?? 0.8,
      done,
    });
    if (!this.frame) this.frame = requestAnimationFrame(this.paint);
  }
  paint = (now) => {
    const el = this.el,
      world = this.world();
    this.frame = 0;
    if (!el || !world) {
      this.flights = [];
      return;
    }
    const W = world.offsetWidth,
      H = world.offsetHeight,
      k = Math.min(2.2, (world.getBoundingClientRect().width / W) * devicePixelRatio),
      g = el.getContext("2d");
    if (el.width !== Math.round(W * k)) {
      el.width = Math.round(W * k);
      el.height = Math.round(H * k);
    }
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, W, H);
    g.lineCap = "round";
    g.lineJoin = "round";
    const ease = (u) => u * u * (3 - 2 * u) * 0.55 + (1 - (1 - u) ** 2.2) * 0.45,
      clamp = (x) => Math.max(0, Math.min(1, x));
    for (const f of this.flights) {
      const t = (now - f.t0) / f.time;
      if (!f.told && t >= f.reveal) {
        f.told = true;
        f.done?.();
      }
      for (const s of f.strands) {
        const u = clamp((t - s.lag) / 0.8);
        if (!u || u >= 1) continue;
        const head = ease(u) * (s.path.length - 1 + s.tail),
          long = s.tail * (0.4 + 0.6 * Math.sin(Math.PI * Math.min(1, u * 1.15))),
          N = 12,
          p = (d) => s.path[Math.max(0, Math.min(s.path.length - 1, Math.round(d)))];
        const inn = Math.min(1, u * 7),
          [r, gr, b] = s.color;
        let from = head - long;
        for (let j = 1; j <= N; j++) {
          const to = head - long * (1 - j / N);
          if (from < s.path.length - 1 && to > 0) {
            const a = (j / N) ** 1.7 * inn;
            g.beginPath();
            const i0 = Math.max(0, Math.round(from)),
              i1 = Math.min(s.path.length - 1, Math.round(to));
            g.moveTo(...p(i0));
            for (let i = i0 + 1; i <= i1; i++) g.lineTo(...s.path[i]);
            if (j > 7) {
              g.strokeStyle = "rgba(" + r + "," + gr + "," + b + "," + a * 0.1 + ")";
              g.lineWidth = s.thick * 6;
              g.stroke();
            }
            g.strokeStyle = "rgba(" + r + "," + gr + "," + b + "," + a * 0.85 + ")";
            g.lineWidth = s.thick * (0.45 + (0.75 * j) / N);
            g.stroke();
          }
          from = to;
        }
        if (head < s.path.length - 1) {
          const [x, y] = p(head);
          g.fillStyle = "rgba(" + r + "," + gr + "," + b + "," + 0.95 * inn + ")";
          g.beginPath();
          g.arc(x, y, s.thick * 1.15, 0, 6.3);
          g.fill();
        }
      }
      if (f.letters.length && t < 0.95) {
        const L = f.letters.length,
          line = f.spine,
          last = line.length - 1,
          gap = 8.6 / 5,
          run = ease(clamp((t - 0.03) / 0.8)) * (last + L * gap);
        g.font = "600 13.5px 'JetBrains Mono', monospace";
        g.textAlign = "center";
        g.textBaseline = "middle";
        f.letters.forEach((c, i) => {
          const d = run - (L - 1 - i) * gap;
          if (d <= 0 || d >= last) return;
          const k0 = Math.floor(d),
            z = d - k0,
            p = line[k0],
            q = line[Math.min(last, k0 + 1)],
            o = line[Math.max(0, k0 - 4)],
            w = line[Math.min(last, k0 + 5)],
            a = Math.min(1, d / 26) * Math.min(1, (last - d) / 16);
          g.save();
          g.translate(p[0] + (q[0] - p[0]) * z, p[1] + (q[1] - p[1]) * z);
          g.rotate(Math.atan2(w[1] - o[1], w[0] - o[0]));
          g.globalAlpha = a;
          g.lineWidth = 4;
          g.strokeStyle = "rgba(255,255,255,0.8)";
          const night = f.dark(p);
          if (!night) g.strokeText(c, 0, 0);
          g.fillStyle = !night ? "rgb(" + f.hue[0].map((x) => Math.round(x * 0.72)) + ")" : "#fff";
          g.fillText(c, 0, 0);
          g.restore();
        });
      }
      if (f.card && t > 0.6) {
        const c = f.card,
          up = clamp((t - 0.6) / 0.25),
          down = clamp((t - 0.88) / 0.62),
          a = up * (1 - down) ** 1.6;
        if (a > 0.004) {
          g.save();
          g.beginPath();
          g.roundRect(c.x, c.y, c.w, c.h, Math.min(22, c.h / 2));
          const l = g.createLinearGradient(c.x, c.y, c.x + c.w, c.y + c.h);
          f.hue.forEach((h, i) => l.addColorStop(i / 2, "rgb(" + h + ")"));
          g.strokeStyle = l;
          [
            [26, 0.035],
            [15, 0.06],
            [7, 0.12],
            [1.8, 0.9],
          ].forEach(([w, o]) => {
            g.globalAlpha = a * o;
            g.lineWidth = w + down * w * 0.5;
            g.stroke();
          });
          g.restore();
        }
      }
    }
    this.flights = this.flights.filter((f) => now - f.t0 < f.time * 1.55);
    if (this.flights.length) this.frame = requestAnimationFrame(this.paint);
    else g.clearRect(0, 0, W, H);
  };
}
export { Ink };
