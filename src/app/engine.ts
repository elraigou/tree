export type Task = {
  id: string;
  title: string;
  status: number;
  cat: number;
  parent: string;
};
export const demo: Task[] = [
  "Купить билеты",
  "Тренировка",
  "Собрать референсы",
  "Обновить портфолио",
  "Запустить проект",
  "Изучить TypeScript",
  "Дизайн лендинга",
  "Прочитать книгу",
  "Новая идея",
  "План на неделю",
].map((title, i) => ({
  title,
  id: "t" + i,
  parent: "",
  status: [1, 0, 0, 3, 2, 1, 0, 0, 3, 1][i],
  cat: [4, 3, 2, 0, 0, 0, 2, 3, 2, 3][i],
}));
export type P = [number, number];
export type Branch = {
  task: Task;
  path: P[];
  tip: P;
  side: number;
  seed: number;
};
const random = (s: number) => () =>
  (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const point = (p: P[], t: number): P =>
  p[Math.max(0, Math.min(p.length - 1, Math.round(t * (p.length - 1))))];
function curve(p: P[], n = 120): P[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const f = (i / n) * (p.length - 1),
      j = Math.floor(f),
      t = f - j;
    return [0, 1].map((k) => {
      const a = (p[j - 1] || p[j])[k],
        b = p[j][k],
        c = (p[j + 1] || p[j])[k],
        d = (p[j + 2] || p[j + 1] || p[j])[k];
      return (
        b +
        0.5 *
          t *
          (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
      );
    }) as P;
  });
}
const trunk: P[] = [
  [550, 658],
  [563, 605],
  [527, 514],
  [552, 430],
  [536, 349],
  [572, 266],
  [548, 188],
  [561, 138],
];
export function layout(tasks: Task[], stretch = 1) {
  const roots = tasks.filter((t) => !t.parent),
    extra = Math.max(0, Math.ceil(roots.length / 2) - 5),
    spine = trunk.slice();
  for (let i = 0; i < extra; i++)
    spine.push([550 + 25 * (i % 2 ? 1 : -1), 40 - i * 128]);
  const stem = curve(spine, 300 + extra * 60),
    branches: Branch[] = [];
  function add(task: Task, i: number, parent?: Branch) {
    const seed = Array.from(task.id).reduce(
        (v, c) => (Math.imul(31, v) + c.charCodeAt(0)) | 0,
        17,
      ),
      r = random(seed * 731),
      side = parent?.side || (i % 2 ? 1 : -1),
      row = Math.floor(i / 2);
    let x: number, y: number, start: P;
    if (parent) {
      start = point(parent.path, 0.48 + 0.1 * (i % 4));
      x = parent.tip[0] + side * (192 + Math.floor(i / 4) * 211);
      y = parent.tip[1] + [-66, 73, -177, 188][i % 4];
    } else {
      x = 550 + side * ([330, 406, 337, 216, 94][row] ?? 150 + r() * 210);
      y =
        ([552, 399, 273, 173, 74][row] ?? 72 - (row - 4) * 128) +
        (i % 2 ? 1 : -1) * [14, -10, 9, 8, 6][row % 5];
      const base =
        ([602, 496, 409, 320, 220][row] ?? y + 132) +
        side * (row % 2 ? 14 : -14);
      start = stem.reduce((a, b) =>
        Math.abs(b[1] - base) < Math.abs(a[1] - base) ? b : a,
      );
    }
    while (
      branches.some(
        (b) => Math.abs(b.tip[0] - x) < 165 && Math.abs(b.tip[1] - y) < 88,
      )
    )
      x += side * 185;
    const dx = x - start[0],
      dy = y - start[1],
      path = curve([
        start,
        [start[0] + dx * 0.2, start[1] + dy * 0.29 - 10 - r() * 25],
        [start[0] + dx * 0.44, start[1] + dy * 0.48 - 14 + r() * 30],
        [start[0] + dx * 0.76, start[1] + dy * 0.58 + 12 * r()],
        [x - side * 10, y + 26],
        [x, y],
      ]);
    const b = { task, path, tip: [x, y] as P, seed, side };
    branches.push(b);
  }
  roots.forEach((t, i) => add(t, i));
  for (const b of branches)
    tasks.filter((t) => t.parent === b.task.id).forEach((t, k) => add(t, k, b));
  if (stretch !== 1) {
    const adjust = (p: P) => {
      p[1] = 658 + (p[1] - 658) * stretch;
    };
    stem.forEach(adjust);
    for (const b of branches) {
      b.path.forEach(adjust);
      adjust(b.tip);
    }
  }
  return { stem, branches };
}
export type Tree = ReturnType<typeof layout>;
export function morph(a: P[], b: P[], t: number): P[] {
  return b.map(([x, y], i) => {
    const p = point(a, i / (b.length - 1));
    return [mix(p[0], x, t), mix(p[1], y, t)];
  });
}
export function paint(
  c: CanvasRenderingContext2D,
  tree: Tree,
  filter = -1,
  selected = "",
  growth: Record<string, number> = {},
  blooms: Record<string, number> = {},
  layer = false,
) {
  const { width: W, height: H } = c.canvas,
    { e, f } = c.getTransform(),
    im = c.createImageData(W, H),
    buf = new Uint32Array(im.data.buffer),
    colors: Record<string, number> = {};
  let dim = false;
  const flush = () => {
    const base = c.getImageData(0, 0, W, H),
      dst = new Uint32Array(base.data.buffer);
    for (let i = 0; i < buf.length; i++) if (buf[i]) dst[i] = buf[i];
    c.putImageData(base, 0, 0);
    buf.fill(0);
  };
  const box = (x: number, y: number, w: number, h: number, col: string) => {
    const color =
        colors[col] ??
        (colors[col] = parseInt(
          col.slice(5, 7) + col.slice(3, 5) + col.slice(1, 3),
          16,
        )),
      u = Math.round(x / 2 + e),
      v = Math.round(y / 2 + f),
      end = Math.min(W, u + Math.ceil(w / 2)),
      bottom = Math.min(H, v + Math.ceil(h / 2));
    for (let j = Math.max(0, v); j < bottom; j++)
      for (let i = Math.max(0, u); i < end; i++)
        buf[j * W + i] = color | (dim ? 0x30000000 : 0xff000000);
  };
  const glow = (x: number, y: number, R: number, col: string) => {
    const g = c.createRadialGradient(x, y, 0, x, y, R);
    g.addColorStop(0, col);
    g.addColorStop(1, "transparent");
    c.fillStyle = g;
    c.fillRect(x - R, y - R, R * 2, R * 2);
  };
  function wood(
    p: P[],
    width: number,
    end: number,
    seed: number,
    done = false,
    progress = 1,
  ) {
    const r = random(seed),
      w = (t: number) =>
        mix(width, end, Math.pow(t, 0.74)) *
        (1 + 0.07 * Math.sin(t * 23 + seed) + 0.045 * Math.cos(t * 49)),
      pal = done
        ? ["#081b2b", "#104249", "#197564", "#31aa77", "#97ee8e"]
        : ["#090e26", "#152044", "#253964", "#366190", "#47b3c2"];
    const coord = (t: number, h: number): P => {
      const [x, y] = point(p, t),
        [u, v] = point(p, t - 0.012),
        [a, b] = point(p, t + 0.012),
        l = Math.hypot(a - u, b - v) || 1;
      return [x + ((b - v) * w(t) * h) / l, y - ((a - u) * w(t) * h) / l];
    };
    for (let l = 0; l < 4; l++) {
      const h = [0, 0, 0.19, 0.35][l];
      for (let i = 0; i <= progress * (p.length - 1); i++) {
        const t = i / (p.length - 1),
          [x, y] = coord(t, h),
          d = w(t) * [1.13, 1, 0.55, 0.23][l];
        if (d < 8) box(x - d / 2, y - d / 2, d, d, pal[l]);
        else
          for (let h = -Math.floor(d / 4); h <= d / 4; h++) {
            const w = Math.sqrt((d * d) / 4 - h * h * 4);
            box(x - w, y + h * 2, 2 * w, 2, pal[l]);
          }
      }
    }
    for (let k = 0; k < width * 1.6; k++) {
      const f = r(),
        h = r() - 0.5,
        len = 0.04 + r() * 0.32,
        col =
          r() < 0.14
            ? r() < 0.4
              ? "#44ffeb"
              : "#149ca9"
            : pal[Math.floor(r() * 4)],
        d = r() * width * 0.065 + 1;
      for (
        let j = f;
        j < Math.min(progress, f + len);
        j += 1 / (p.length - 1)
      ) {
        const [x, y] = coord(
          j,
          h + 0.05 * Math.sin(j * 43 + k) + 0.04 * Math.cos(j * 19),
        );
        box(x, y, d * (1 - (j - f) / len), d, col);
      }
    }
    if (width > 15)
      for (let k = 0; k < (width > 60 ? 14 : 4); k++) {
        const h = r() * 0.66 - 0.33,
          j = r() * 0.88;
        for (let t = j; t < Math.min(progress, j + 0.12); t += 0.002) {
          const [x, y] = coord(t, h + 0.045 * Math.sin(t * 52));
          box(x, y, 3, 3, done ? "#5eee90" : "#0aa9b3");
          if (t - j < 0.052) box(x, y, 2, 2, done ? "#dcffa6" : "#66fff2");
        }
      }
  }
  function leaves(
    x: number,
    y: number,
    size: number,
    seed: number,
    done = false,
  ) {
    const r = random(seed),
      pal = done
        ? ["#08373b", "#086153", "#10a16c", "#49df83", "#aeff9d"]
        : ["#053047", "#075268", "#07848a", "#12c3ab", "#61ffdc"];
    glow(x, y, size * 1.8, "#02ffd525");
    for (let k = 0; k < 29; k++) {
      const a = r() * 6.28,
        l = Math.sqrt(r()),
        u = x + Math.cos(a) * size * l,
        v = y + size * 0.58 * Math.sin(a) * l,
        s = size * (0.14 + r() * 0.26);
      if (r() < 0.16) {
        const n = r() * size * 1.45;
        for (let j = 0; j < n; j += 2) {
          box(u, v + j, 2, 2, pal[1]);
          if (r() < 0.16) box(u - 2, v + j, 4, 5, pal[2]);
        }
        box(u, v + n, 2, 4, pal[4]);
      }
      for (let j = 0; j < 23; j++) {
        const b = r() * 6.28,
          m = Math.sqrt(r()),
          X = u + Math.cos(b) * s * m,
          Y = v + Math.sin(b) * s * m * 0.72;
        box(
          X,
          Y,
          3 + r() * 7,
          3 + r() * 5,
          pal[
            Math.max(
              0,
              Math.min(4, Math.floor(1.1 + r() * 2 - ((Y - y) / size) * 2.1)),
            )
          ],
        );
      }
    }
    for (let k = 0; k < size * 0.8; k++) {
      const a = r() * 6.28;
      box(
        x + size * Math.cos(a) * (1 + r() * 0.5),
        y + size * Math.sin(a) * (0.5 + r() * 0.45),
        2 + r() * 3,
        3 + r() * 3,
        pal[Math.floor(r() * 5)],
      );
    }
  }
  function flower(x: number, y: number, s: number) {
    glow(x, y, 52, "#ff339c99");
    const pattern = [
      "     pp     ",
      "    pwwp    ",
      " pp pwwp pp ",
      "pwwpllllpwwp",
      "pwlllpplllwp",
      " pllpYYpllp ",
      "  pplYYlpp  ",
      " plllpplllp ",
      " pwllpplllp ",
      "  ppp  ppp  ",
    ];
    pattern.forEach((row, j) =>
      Array.from(row).forEach((v, i) => {
        if (v != " ")
          box(
            x + (i * 4 - 24) * s,
            y + (j * 4 - 20) * s,
            4 * s,
            4 * s,
            (
              {
                p: "#ef3988",
                l: "#ff80c3",
                w: "#ffe3ee",
                Y: "#fff592",
              } as Record<string, string>
            )[v],
          );
      }),
    );
  }
  if (!layer) {
    glow(550, 673, 175, "#00eaff33");
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.strokeStyle = ["#147690", "#24f6e5", "#168da3", "#0f637c", "#1cebdd"][
        i
      ];
      c.lineWidth = 1.5;
      c.setLineDash(i === 2 ? [4, 6] : i === 4 ? [47, 88] : []);
      c.ellipse(550, 679, 116 + i * 30, 21 + i * 6, 0, 0, Math.PI * 2);
      c.stroke();
    }
    c.setLineDash([]);
    const r = random(497);
    for (const d of [-1, 1])
      for (let i = 0; i < 8; i++) {
        const x = 550 + d * (55 + r() * 159),
          y = 668 + r() * 37;
        wood(
          curve([
            [560, 607 + r() * 40],
            [550 + d * (21 + r() * 28), 654],
            [mix(550, x, 0.55), y - 15],
            [x, y],
            [x + d * 24, y + 4],
          ]),
          25 + r() * 23,
          1,
          Math.floor(r() * 9123),
        );
      }
    wood(tree.stem, 78, 3, 98);
    for (const d of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const end = 550 + d * (32 + 33 * k);
        wood(
          curve([
            [560, 602 + k * 7],
            [550 + d * 19, 662],
            [end, 682],
            [end + d * 30, 692 - k * 4],
          ]),
          24,
          1,
          31 + k,
        );
      }
  }
  for (const {
    task,
    path,
    tip: [x, y],
    seed,
    side,
  } of tree.branches) {
    const progress = growth[task.id] ?? 1,
      done = task.status === 1,
      r = random(seed * 129);
    c.save();
    dim = filter !== -1 && task.cat !== filter;
    if (dim) c.globalAlpha = 0.16;
    if (selected === task.id) {
      for (let j = 0; j < 1; j += 0.05)
        glow(...point(path, j), 46, "#06eaff38");
    }
    wood(path, task.parent ? 16 : 24 + r() * 12, 3, seed, done, progress);
    for (let j = 0; j < 9; j++) {
      const t = 0.22 + j * 0.086 + r() * 0.05;
      if (progress < t) continue;
      const p = point(path, t),
        dir = j % 3 === 1 ? 1 : -1,
        dx = side * (y < 110 && j % 2 === 0 ? -10 - r() * 32 : 20 + r() * 55),
        dy = dir * (22 + r() * (y < 110 ? 32 : 55)),
        end: P = [p[0] + dx, p[1] + dy],
        q = curve([
          p,
          [p[0] + dx * 0.53, p[1] + dy * 0.32],
          [end[0] - side * 9, end[1] + 12],
          end,
        ]),
        a = Math.min(1, (progress - t) * 10);
      wood(q, 5 + r() * 7, 1, seed + j, done, a);
      if (a === 1) {
        leaves(...end, (j % 3 === 1 ? 16 : 25) + r() * 21, seed * 91 + j, done);
        if (j % 2 === 0)
          leaves(end[0] - side * 27, end[1] + 9, 23, seed * 44 + j, done);
      }
    }
    if (progress > 0.95) {
      leaves(x, y + 16, 39, seed * 17, done);
      glow(x, y, 34, done ? "#75ff9780" : "#04ffed67");
      if (done) flower(x, y, blooms[task.id] ?? 1);
      else {
        box(x - 5, y - 5, 10, 10, "#0c7683");
        box(x - 3, y - 3, 6, 6, "#adfff7");
      }
    }
    c.restore();
  }
  flush();
}
