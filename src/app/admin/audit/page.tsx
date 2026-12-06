"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Log={id:string;actor_id:string|null;action:string;target_type:string|null;target_id:string|null;details:Record<string,unknown>;created_at:string};
export default function AdminAuditPage(){
 const [logs,setLogs]=useState<Log[]>([]);const [error,setError]=useState("");const [loading,setLoading]=useState(true);
 useEffect(()=>{fetch("/api/admin/audit").then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.error);setLogs(d.logs??[])}).catch(e=>setError(e.message||"No se pudo cargar la auditoría.")).finally(()=>setLoading(false))},[]);
 return <main className="admin-system-page"><header className="admin-system-topbar"><Link href="/admin" className="admin-system-back">← Volver al administrador</Link><span className="admin-system-secure">● Registro protegido</span></header><div className="admin-system-content"><div className="eyebrow">CENTRO DE CONTROL · SEGURIDAD</div><h1>Registro de <span>auditoría</span></h1><p className="subtitle">Historial de acciones administrativas registradas por el servidor.</p><section className="admin-system-detail"><h2>Últimas 100 acciones</h2>{loading?<p>Cargando registros…</p>:error?<p className="admin-system-error">{error}</p>:logs.length===0?<p>No hay acciones registradas todavía. Los cambios de configuración quedarán registrados aquí.</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Acción</th><th>Objetivo</th><th>Fecha</th></tr></thead><tbody>{logs.map(l=><tr key={l.id}><td>{l.action}</td><td>{l.target_type??"—"} {l.target_id??""}</td><td>{new Date(l.created_at).toLocaleString("es-HN")}</td></tr>)}</tbody></table></div>}</section><footer className="admin-footer">MASTER IPTV PLAYER <span>•</span> AUDITORÍA</footer></div></main>
}
