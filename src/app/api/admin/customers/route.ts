import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user || user.app_metadata?.role !== "admin") {
    return NextResponse.json({ error: "No autorizado." }, { status: 403 });
  }

  let body: { email?: unknown; password?: unknown; displayName?: unknown; planType?: unknown; monthlyLimit?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Solicitud no válida." }, { status: 400 }); }

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const displayName = String(body.displayName ?? "").trim();
  const planType = body.planType === "premium" ? "premium" : "free";
  const monthlyLimit = Math.min(1000, Math.max(0, Number(body.monthlyLimit ?? 3)));

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Escribe un correo válido." }, { status: 400 });
  if (password.length < 8 || password.length > 72) return NextResponse.json({ error: "La contraseña debe tener entre 8 y 72 caracteres." }, { status: 400 });
  if (!displayName || displayName.length > 80) return NextResponse.json({ error: "El nombre debe tener entre 1 y 80 caracteres." }, { status: 400 });
  if (!Number.isFinite(monthlyLimit)) return NextResponse.json({ error: "El límite mensual no es válido." }, { status: 400 });

  const service = createServiceClient();
  const { data: created, error: createError } = await service.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { display_name: displayName },
  });
  if (createError || !created.user) {
    return NextResponse.json({ error: createError?.message ?? "No se pudo crear el usuario." }, { status: 400 });
  }

  const userId = created.user.id;
  const { error: profileError } = await service.from("profiles").upsert({
    id: userId, email, display_name: displayName, account_status: "active",
  });
  if (profileError) {
    await service.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: "No se pudo crear el perfil: " + profileError.message }, { status: 500 });
  }

  const now = new Date();
  const counterMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const { error: planError } = await service.from("customer_plans").upsert({
    user_id: userId,
    plan_type: planType,
    monthly_activation_limit: planType === "premium" ? 0 : monthlyLimit,
    monthly_activation_count: 0,
    counter_month: counterMonth,
    expires_at: null,
  });
  if (planError) {
    await service.auth.admin.deleteUser(userId);
    return NextResponse.json({ error: "No se pudo asignar el plan: " + planError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, customer: { id: userId, email, display_name: displayName, account_status: "active" } }, { status: 201 });
}
