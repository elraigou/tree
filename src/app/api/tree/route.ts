import { getDb } from "@/db";
import { demo, Task } from "../../engine";

const TREE_ID = "shared";
const DEFAULT_COLORS = [
  "#49b5ff",
  "#ffc36d",
  "#b493ff",
  "#ff88b6",
  "#61eca8",
];

export async function GET() {
  const db = await getDb();

  const record = await db
    .prepare("SELECT data FROM tree_data WHERE id = ?")
    .bind(TREE_ID)
    .first<{ data: string }>();

  if (!record) {
    return Response.json({
      tasks: demo,
      colors: DEFAULT_COLORS,
    });
  }

  return Response.json(JSON.parse(record.data));
}

export async function PUT(req: Request) {
  let data: { tasks: Task[]; colors: string[] };

  try {
    data = await req.json();
  } catch {
    return new Response(null, { status: 400 });
  }

  const { tasks, colors } = data;

  const bad = () => new Response(null, { status: 400 });

  if (
    !Array.isArray(tasks) ||
    !Array.isArray(colors) ||
    colors.length !== 5 ||
    colors.some((c) => typeof c !== "string" || !/^#[a-f0-9]{6}$/i.test(c))
  ) {
    return bad();
  }

  const ids = new Map(tasks.map((t) => [t.id, t]));

  if (ids.size !== tasks.length) return bad();

  for (const t of tasks) {
    if (
      !t ||
      typeof t.id !== "string" ||
      !/^[a-z0-9-]{1,50}$/.test(t.id) ||
      typeof t.title !== "string" ||
      !t.title.trim() ||
      t.title.length > 80 ||
      ![0, 1, 2, 3].includes(t.status) ||
      ![0, 1, 2, 3, 4].includes(t.cat)
    ) {
      return bad();
    }

    let p = t.parent;
    let n = 0;

    while (p) {
      if (!ids.has(p) || ++n > ids.size) return bad();
      p = ids.get(p)!.parent;
    }
  }

  const db = await getDb();

  await db
    .prepare(
      `INSERT INTO tree_data (id, data, updated_at)
       VALUES (?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(id) DO UPDATE SET
         data = excluded.data,
         updated_at = CURRENT_TIMESTAMP`,
    )
    .bind(TREE_ID, JSON.stringify({ tasks, colors }))
    .run();

  return Response.json({ ok: true });
}