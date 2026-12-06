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
  if (!await adminUser()) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  try {
    const service = createServiceClient();
    const { data, error } = await service.from("platform_settings").select("maintenance_mode,maintenance_message,latest_version,minimum_supported_version,force_update,updated_at").eq("id", true).single();
    if (error) throw error;
    return NextResponse.json({ settings: data });
  } catch {
    return NextResponse.json({ error: "No se pudo consultar la configuración." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const user = await adminUser();
  if (!user) return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  try {
    const body = await request.json();
    const update: Record<string, unknown> = { updated_by: user.id, updated_at: new Date().toISOString() };
    if (typeof body.maintenanceMode === "boolean") update.maintenance_mode = body.maintenanceMode;
    if (typeof body.maintenanceMessage === "string") {
      const value = body.maintenanceMessage.trim();
      if (!value || value.length > 500) return NextResponse.json({ error: "El mensaje debe tener entre 1 y 500 caracteres." }, { status: 400 });
      update.maintenance_message = value;
    }
    for (const [key, column] of [["latestVersion", "latest_version"], ["minimumSupportedVersion", "minimum_supported_version"]] as const) {
      if (body[key] !== undefined) {
        const value = body[key] === null ? null : String(body[key]).trim();
        if (value !== null && value.length > 40) return NextResponse.json({ error: "Versión demasiado larga." }, { status: 400 });
        update[column] = value || null;
      }
    }
    if (typeof body.forceUpdate === "boolean") update.force_update = body.forceUpdate;
    const service = createServiceClient();
    const { data, error } = await service.from("platform_settings").update(update).eq("id", true)
      .select("maintenance_mode,maintenance_message,latest_version,minimum_supported_version,force_update,updated_at").single();
    if (error) throw error;
    await service.from("admin_audit_logs").insert({
      actor_id: user.id, action: "platform_settings_updated", target_type: "platform_settings",
      details: { fields: Object.keys(update).filter((key) => key !== "updated_by" && key !== "updated_at") },
    });
    return NextResponse.json({ success: true, settings: data });
  } catch {
    return NextResponse.json({ error: "No se pudo guardar la configuración." }, { status: 500 });
  }
}
