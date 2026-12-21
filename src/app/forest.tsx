"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Crosshair,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  Maximize,
} from "lucide-react";
import { layout, paint, morph, Task, Tree, P } from "./engine";
export const tones = ["#41ebf5", "#59f796", "#ff6277", "#ffd15a"];
export function Mark({ status: s }: { status: number }) {
  return (
    <span className={"mark m" + s} style={{ color: tones[s] }}>
      {["", "✓", "!", "?"][s]}
    </span>
  );
}
type Focus = { id: string };
const clamp = (v: number) => Math.max(0.08, Math.min(5, v));
function rotate(x: number, y: number, deg: number): P {
  const t = (deg * Math.PI) / 180;
  return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
}
const initial = { x: 550, y: 380, z: 1, a: 0 };
export default function Forest({
  tasks,
  filter,
  focus,
  onEdit,
  onSelect,
}: {
  tasks: Task[];
  filter: number;
  focus: Focus;
  onEdit: (t: Task) => void;
  onSelect: (id: string) => void;
}) {
  const world = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null),
    map = useRef<HTMLCanvasElement>(null),
    prev = useRef<Tree | null>(null),
    [size, setSize] = useState([0, 0]),
    [cam, setCam] = useState(initial),
    [drag, setDrag] = useState(false),
    [growing, grow] = useState(""),
    pointer = useRef<P | null>(null),
    moved = useRef(false);
  const [W, H] = size,
    compact = W < 760,
    stretch = compact && H > W ? 1.48 : 1,
    tree = useMemo(() => layout(tasks, stretch), [tasks, stretch]),
    fit = Math.min(
      (H - (compact ? 145 : 72)) / (760 * stretch),
      W / (compact ? 1020 : 1300),
    ),
    scale = Math.max(0.001, fit * cam.z),
    cy = H / 2 - (compact ? 2 : 32),
    tips = tree.branches.map((b) => b.tip),
    left = Math.min(0, ...tips.map((p) => p[0] - 128)),
    top = Math.min(-30, ...tips.map((p) => p[1] - 130)),
    width = Math.max(1100, ...tips.map((p) => p[0] + 128)) - left,
    height = Math.max(780, ...tips.map((p) => p[1] + 140)) - top;
  const bounds = [left, top, width, height].map((n) => Math.floor(n / 2) * 2),
    [L, T, w, h] = bounds;
  useEffect(() => {
    const el = world.current!;
    const obs = new ResizeObserver(() =>
      setSize([el.clientWidth, el.clientHeight]),
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    const b = tree.branches.find((b) => b.task.id === focus.id);
    if (b)
      setCam((v) => ({
        ...v,
        x: b.tip[0],
        y: b.tip[1],
        z: Math.max(v.z, compact ? 2 : 1.16),
      }));
    else if (focus.id === "" && W) {
      const extended = width > 1140 || height > 810 + 600 * (stretch - 1);
      setCam(
        extended
          ? {
              x: L + w / 2,
              y: T + h / 2,
              z: Math.min(W / w, (H - 100) / h) / fit,
              a: 0,
            }
          : { ...initial, y: 658 - 278 * stretch },
      );
    }
  }, [focus, compact, stretch, W, H]);
  useEffect(() => {
    const base = canvas.current!,
      layer = overlay.current!,
      mini = map.current!,
      old = prev.current;
    prev.current = tree;
    const init = (el: HTMLCanvasElement) => {
      el.width = w / 2;
      el.height = h / 2;
      const c = el.getContext("2d", { willReadFrequently: true })!;
      c.setTransform(0.5, 0, 0, 0.5, -L / 2, -T / 2);
      return c;
    };
    const c = init(base),
      o = init(layer),
      m = mini.getContext("2d")!;
    mini.width = w / 2;
    mini.height = h / 2;
    const last = new Map(old?.branches.map((b) => [b.task.id, b])),
      now = new Set(tasks.map((t) => t.id)),
      removed = old?.branches.filter((b) => !now.has(b.task.id)) ?? [],
      added = old ? tree.branches.find((b) => !last.has(b.task.id)) : null;
    const moving = tree.branches.filter((b) => {
      const a = last.get(b.task.id);
      return (
        old &&
        (!a ||
          a.tip.join() != b.tip.join() ||
          a.task.parent !== b.task.parent ||
          a.task.status !== b.task.status)
      );
    });
    const fixed = tree.branches.filter((b) => !moving.includes(b));
    paint(c, { ...tree, branches: fixed }, filter, focus.id);
    grow(added?.task.id || "");
    let raf = 0,
      start = 0;
    const frame = (time: number) => {
      if (!start) start = time;
      const t = Math.min(1, (time - start) / (added ? 1150 : 650)),
        ease = t * t * (3 - 2 * t),
        growth: Record<string, number> = {},
        blooms: Record<string, number> = {};
      o.clearRect(L, T, w, h);
      const branches = moving.map((b) => {
        const a = last.get(b.task.id);
        if (!a) growth[b.task.id] = ease;
        if (a?.task.status !== 1)
          blooms[b.task.id] =
            Math.min(1, t * 1.5) + 0.17 * Math.sin(t * Math.PI);
        if (!a) return b;
        const path = morph(a.path, b.path, ease);
        return { ...b, path, tip: path[path.length - 1] };
      });
      removed.forEach((b) => (growth[b.task.id] = 1 - ease));
      paint(
        o,
        { ...tree, branches: [...branches, ...(t < 1 ? removed : [])] },
        filter,
        focus.id,
        growth,
        blooms,
        true,
      );
      if (t < 1) raf = requestAnimationFrame(frame);
      else {
        grow("");
        m.drawImage(layer, 0, 0);
      }
    };
    m.drawImage(base, 0, 0);
    if (moving.length || removed.length) raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [tree, filter, focus.id, L, T, w, h, tasks]);
  function zoom(ratio: number, dx = 0, dy = 0) {
    setCam((v) => {
      const z = clamp(v.z * ratio),
        [x, y] = rotate(dx, dy, -v.a),
        d = (1 / v.z - 1 / z) / fit;
      return { ...v, z, x: v.x + x * d, y: v.y + y * d };
    });
  }
  function screen(x: number, y: number) {
    const [u, v] = rotate(x - cam.x, y - cam.y, cam.a);
    return [W / 2 + u * scale, cy + v * scale];
  }
  const miniScale = Math.min(164 / w, 97 / h),
    offset = screen(L, T),
    root = screen(550, 717);
  return (
    <>
      <div
        className={"world " + (drag ? "drag" : "")}
        ref={world}
        onWheel={(e) =>
          zoom(
            Math.exp(-e.deltaY * 0.0015),
            e.clientX - W / 2,
            e.clientY - world.current!.getBoundingClientRect().top - cy,
          )
        }
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("button")) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          pointer.current = [e.clientX, e.clientY];
          moved.current = false;
          setDrag(true);
        }}
        onPointerMove={(e) => {
          if (!pointer.current) return;
          const [dx, dy] = rotate(
            e.clientX - pointer.current[0],
            e.clientY - pointer.current[1],
            -cam.a,
          );
          if (Math.abs(dx) + Math.abs(dy) > 1) moved.current = true;
          pointer.current = [e.clientX, e.clientY];
          setCam((v) => ({ ...v, x: v.x - dx / scale, y: v.y - dy / scale }));
        }}
        onLostPointerCapture={() => {
          pointer.current = null;
          setDrag(false);
        }}
        onClick={(e) => {
          if (moved.current || (e.target as HTMLElement).closest("button"))
            return;
          const rect = world.current!.getBoundingClientRect();
          let d = 24,
            id = "";
          for (const b of tree.branches)
            for (const p of b.path) {
              const [x, y] = screen(...p),
                l = Math.hypot(e.clientX - x, e.clientY - rect.top - y);
              if (l < d) {
                d = l;
                id = b.task.id;
              }
            }
          if (id) onSelect(id);
        }}
      >
        <div
          className="scene"
          style={{
            width: w,
            height: h,
            transform: `translate(${offset[0]}px,${offset[1]}px) rotate(${cam.a}deg) scale(${scale})`,
          }}
        >
          <canvas ref={canvas} />
          <canvas ref={overlay} />
        </div>
        {tree.branches.map(({ task: t, tip, side }) => {
          const [x, y] = screen(...tip),
            s = t.status,
            labelScale = Math.min(1.2, Math.max(0.46, scale ** 0.65)),
            margin =
              ((Math.min(190, t.title.length * (compact ? 10.3 : 8.5)) + 56) *
                labelScale) /
                2 +
              5;
          let labelX = x + side * Math.min(57, scale * 49);
          if (cam.z <= 1.05 && cam.a === 0 && x > 0 && x < W) {
            labelX = Math.min(W - margin, Math.max(margin, labelX));
            if (!compact && y < (W > 1100 ? 355 : 306) && x < W / 2)
              labelX = Math.max(
                labelX,
                W * 0.025 + (W > 1100 ? 209 : 179) + margin,
              );
          }
          return (
            <button
              key={t.id}
              title={t.title}
              className={
                "tag " +
                (focus.id === t.id ? "chosen " : "") +
                (growing === t.id ? "growing" : "")
              }
              style={{
                left: labelX,
                top: y - (s === 1 ? 48 : 36) * Math.min(1.45, scale),
                opacity: filter !== -1 && filter !== t.cat ? 0.18 : 1,
                transform: `translate(-50%,-50%) scale(${labelScale})`,
                borderColor: tones[s] + "94",
                boxShadow: `0 0 14px ${tones[s]}21`,
              }}
              onClick={() => onEdit(t)}
            >
              <Mark status={s} />
              {scale > 0.29 && <span className="caption">{t.title}</span>}
            </button>
          );
        })}
        <button
          className="root"
          style={{ left: root[0], top: root[1] }}
          onClick={() => onSelect("")}
        >
          ROOT
        </button>
      </div>
      <div className="controls panel">
        <button title="Уменьшить" onClick={() => zoom(0.82)}>
          <Minus />
        </button>
        <button title="Масштаб 100%" onClick={() => setCam({ ...cam, z: 1 })}>
          {Math.round(cam.z * 100)}%
        </button>
        <button title="Увеличить" onClick={() => zoom(1.22)}>
          <Plus />
        </button>
        <i />
        <button
          title="Повернуть влево"
          onClick={() => setCam({ ...cam, a: cam.a - 15 })}
        >
          <RotateCcw />
        </button>
        <button
          title="Сбросить поворот"
          onClick={() => setCam({ ...cam, a: 0 })}
        >
          {cam.a % 360}°
        </button>
        <button
          title="Повернуть вправо"
          onClick={() => setCam({ ...cam, a: cam.a + 15 })}
        >
          <RotateCw />
        </button>
        <i />
        <button title="Центрировать" onClick={() => onSelect(focus.id)}>
          <Crosshair />
        </button>
        <button
          title="Показать всё дерево"
          onClick={() =>
            setCam({
              x: L + w / 2,
              y: T + h / 2,
              a: 0,
              z: Math.min(W / w, (H - 80) / h) / fit,
            })
          }
        >
          <Maximize />
        </button>
      </div>
      <div className="minimap panel">
        <div
          style={{ width: w * miniScale, height: h * miniScale }}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setCam({
              ...cam,
              x: L + ((e.clientX - r.left) * w) / r.width,
              y: T + ((e.clientY - r.top) * h) / r.height,
            });
          }}
        >
          <canvas ref={map} />
          <i
            style={{
              left: (cam.x - L) * miniScale,
              top: (cam.y - T) * miniScale,
              width: Math.min(w * 0.93, (W / scale) * 0.73) * miniScale,
              height: Math.min(h * 0.9, (H / scale) * 0.73) * miniScale,
              transform: `translate(-50%,-50%) rotate(${-cam.a}deg)`,
            }}
          />
        </div>
      </div>
    </>
  );
}
