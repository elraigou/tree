import { getDb } from "@/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    await db.prepare("SELECT 1").first();

    return Response.json({ ok: true });
  } catch (error) {
    console.error("D1 health check failed:", error);

    return Response.json({ ok: false }, { status: 500 });
  }
}