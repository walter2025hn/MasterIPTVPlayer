import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type Check = { label: string; description: string; count: number | null; ok: boolean; error?: string };

function formatDate(value: string) {
  return new Date(value).toLocaleString("es-HN", { dateStyle: "medium", timeStyle: "short" });
}

export default async function AdminSystemPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!["admin", "superadmin"].includes(String(user.app_metadata?.role ?? ""))) redirect("/");

  const definitions = [
    { table: "profiles", label: "Perfiles de clientes", description: "Cuentas registradas" },
    { table: "customer_plans", label: "Planes", description: "Planes y límites asignados" },
    { table: "devices", label: "Dispositivos", description: "Equipos vinculados" },
    { table: "iptv_sources", label: "Listas IPTV", description: "Fuentes guardadas por clientes" },
    { table: "activation_events", label: "Actividad", description: "Eventos recientes de activación" },
    { table: "support_tickets", label: "Soporte", description: "Solicitudes de clientes" },
    { table: "customer_notifications", label: "Notificaciones", description: "Avisos enviados o globales" },
  ] as const;

  const results = await Promise.all(definitions.map(async (item) => {
    const { count, error } = await supabase.from(item.table).select("*", { count: "exact", head: true });
    return {
      label: item.label,
      description: item.description,
      count: error ? null : count ?? 0,
      ok: !error,
      error: error?.message,
    } satisfies Check;
  }));

  const healthy = results.every((item) => item.ok);
  const now = new Date().toISOString();

  return (
    <main className="admin-system-page">
      <header className="admin-system-topbar">
        <Link href="/admin" className="admin-system-back">← Volver al administrador</Link>
        <span className="admin-system-secure">● Sesión administrativa verificada</span>
      </header>
      <div className="admin-system-content">
        <div className="eyebrow">CENTRO DE CONTROL · DIAGNÓSTICO</div>
        <h1>Estado del <span>sistema</span></h1>
        <p className="subtitle">Comprobación real de acceso a los módulos principales de la base de datos.</p>

        <section className={healthy ? "admin-system-summary is-ok" : "admin-system-summary has-errors"}>
          <div>
            <strong>{healthy ? "Conexión de datos operativa" : "Se detectaron problemas de conexión"}</strong>
            <p>{healthy ? "Las consultas de comprobación respondieron correctamente." : "Uno o más módulos no pudieron consultarse. Revisa los detalles."}</p>
          </div>
          <span className="admin-system-status">{healthy ? "OPERATIVO" : "REVISAR"}</span>
        </section>

        <section className="admin-system-grid">
          {results.map((item) => (
            <article className="admin-system-card" key={item.label}>
              <div className="admin-system-card-head">
                <span className={item.ok ? "admin-system-indicator good" : "admin-system-indicator bad"} />
                <span>{item.ok ? "Conectado" : "Error"}</span>
              </div>
              <strong>{item.label}</strong>
              <p>{item.description}</p>
              <div className="admin-system-count">{item.count === null ? "—" : item.count.toLocaleString("es-HN")}</div>
              {item.error && <small className="admin-system-error">{item.error}</small>}
            </article>
          ))}
        </section>

        <section className="admin-system-detail">
          <h2>Última comprobación</h2>
          <p>{formatDate(now)}</p>
          <small>Este diagnóstico comprueba la conexión y los permisos de lectura de los módulos. No representa una prueba de reproducción IPTV, pagos ni disponibilidad de servicios externos.</small>
        </section>
        <footer className="admin-footer">MASTER IPTV PLAYER <span>•</span> MONITOR DEL SISTEMA</footer>
      </div>
    </main>
  );
}
