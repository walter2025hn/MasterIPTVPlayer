import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

async function adminUser() {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user || !["admin", "superadmin"].includes(String(user.app_metadata?.role ?? ""))) return null;
  return user;
}

export async function GET() {
  const user = await adminUser();
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  try {
    const service = createServiceClient();
    const { data, error } = await service.from("admin_audit_logs")
      .select("id,actor_id,action,target_type,target_id,details,created_at")
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return NextResponse.json({ logs: data ?? [] });
  } catch {
    return NextResponse.json({ error: "No se pudo consultar la auditoría." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const user = await adminUser();
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  try {
    const body = await request.json();
    const action = String(body.action ?? "").trim();
    if (!action || action.length > 100) return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
    const service = createServiceClient();
    const { error } = await service.from("admin_audit_logs").insert({
      actor_id: user.id,
      action,
      target_type: body.targetType ? String(body.targetType).slice(0, 80) : null,
      target_id: body.targetId ? String(body.targetId).slice(0, 120) : null,
      details: body.details && typeof body.details === "object" ? body.details : {},
    });
    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: "No se pudo guardar el registro de auditoría." }, { status: 500 });
  }
}
