import { db } from "@/db";
import { prototypes } from "@/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { demo, Task } from "../../engine";
async function key() {
  const jar = await cookies();
  let id = jar.get("prototype")?.value;
  if (!id || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) {
    id = crypto.randomUUID();
    jar.set("prototype", id, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 31536000,
      path: "/",
    });
  }
  return id;
}
export async function GET() {
  const id = await key();
  const [record] = await db
    .select()
    .from(prototypes)
    .where(eq(prototypes.id, id));
  return Response.json(
    record?.data ?? {
      tasks: demo,
      colors: ["#49b5ff", "#ffc36d", "#b493ff", "#ff88b6", "#61eca8"],
    },
  );
}
export async function PUT(req: Request) {
  const id = await key(),
    data: { tasks: Task[]; colors: string[] } = await req.json();
  const { tasks, colors } = data;
  const bad = () => new Response(null, { status: 400 });
  if (
    !Array.isArray(tasks) ||
    !Array.isArray(colors) ||
    colors.length !== 5 ||
    colors.some((c) => !/^#[a-f0-9]{6}$/i.test(c))
  )
    return bad();
  const ids = new Map(tasks.map((t) => [t.id, t]));
  if (ids.size !== tasks.length) return bad();
  for (const t of tasks) {
    if (
      !/^[a-z0-9-]{1,50}$/.test(t.id) ||
      typeof t.title !== "string" ||
      !t.title.trim() ||
      t.title.length > 80 ||
      ![0, 1, 2, 3].includes(t.status) ||
      ![0, 1, 2, 3, 4].includes(t.cat)
    )
      return bad();
    let p = t.parent,
      n = 0;
    while (p) {
      if (!ids.has(p) || ++n > ids.size) return bad();
      p = ids.get(p)!.parent;
    }
  }
  await db
    .insert(prototypes)
    .values({ id, data })
    .onConflictDoUpdate({ target: prototypes.id, set: { data } });
  return Response.json({ ok: true });
}
