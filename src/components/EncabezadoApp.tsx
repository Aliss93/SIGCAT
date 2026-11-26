"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { guardarSesionPrueba } from "@/lib/api";
import { formatearFecha, useNotificaciones } from "./useNotificaciones";

export default function EncabezadoApp() {
  const router = useRouter();
  const { sesion, items, noLeidas, aviso, cerrarAviso, marcarLeida, marcarTodasLeidas } = useNotificaciones();
  const [abierto, setAbierto] = useState(false);

  function cerrarSesion() {
    guardarSesionPrueba(null);
    setAbierto(false);
    router.push("/login");
  }

  return (
    <header className="barra">
      <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap" }}>
        <Link href="/" style={{ color: "inherit", textDecoration: "none" }}>
          SIGCAT · Barbería <span>“El Catrín”</span>
        </Link>

        {sesion?.rol === "ADMINISTRADOR" && (
          <nav style={{ display: "flex", gap: 14, fontSize: 14 }}>
            <Link href="/admin/sucursales" style={{ color: "#fff", textDecoration: "none" }}>
              Sucursales
            </Link>
            <Link href="/admin/notificaciones/historial" style={{ color: "#fff", textDecoration: "none" }}>
              Historial Notificaciones
            </Link>
            <Link href="/dev/simulador" style={{ color: "var(--dorado)", textDecoration: "none" }}>
              Simulador
            </Link>
          </nav>
        )}

        {sesion?.rol === "BARBERO" && (
          <nav style={{ display: "flex", gap: 14, fontSize: 14 }}>
            <Link href="/notificaciones" style={{ color: "#fff", textDecoration: "none" }}>
              Mis Notificaciones
            </Link>
          </nav>
        )}

        {sesion?.rol === "CLIENTE" && (
          <nav style={{ display: "flex", gap: 14, fontSize: 14 }}>
            <Link href="/notificaciones" style={{ color: "#fff", textDecoration: "none" }}>
              Mis Notificaciones
            </Link>
            <Link href="/admin/notificaciones/configuracion" style={{ color: "#fff", textDecoration: "none" }}>
              Recordatorios
            </Link>
          </nav>
        )}
      </div>

      <div className="barra-derecha">
        {!sesion ? (
          <Link href="/login" className="boton">
            Iniciar sesión
          </Link>
        ) : (
          <>
            <span style={{ color: "#e5e7eb" }}>
              {sesion.nombre} · <strong style={{ color: "var(--dorado)" }}>{sesion.rol}</strong>
            </span>

            {sesion.rol !== "ADMINISTRADOR" && (
              <div className="campana">
                <button className="campana-boton" onClick={() => setAbierto((a) => !a)} aria-label="Notificaciones">
                  🔔{noLeidas > 0 && <span className="contador">{noLeidas}</span>}
                </button>
                {abierto && (
                  <div className="panel">
                    <div className="panel-cab">
                      <strong>Notificaciones</strong>
                      <button className="enlace" onClick={marcarTodasLeidas} disabled={noLeidas === 0}>
                        Marcar todas como leídas
                      </button>
                    </div>
                    {items.length === 0 ? (
                      <div className="vacio">No tienes notificaciones.</div>
                    ) : (
                      items.slice(0, 8).map((n) => (
                        <div key={n.id} className={`item${n.leida ? "" : " nueva"}`} onClick={() => marcarLeida(n.id)}>
                          <strong>{n.titulo}</strong>
                          <div>{n.mensaje}</div>
                          <small>{formatearFecha(n.creadaEn)}</small>
                        </div>
                      ))
                    )}
                    <Link className="enlace" href="/notificaciones" onClick={() => setAbierto(false)}>
                      Ver todas
                    </Link>
                  </div>
                )}
              </div>
            )}

            <button className="sec" style={{ padding: "5px 10px", fontSize: 12 }} onClick={cerrarSesion}>
              Salir
            </button>
          </>
        )}
      </div>

      {aviso && (
        <div className="toast" onClick={cerrarAviso} role="status">
          <strong>{aviso.titulo}</strong>
          <div>{aviso.mensaje}</div>
        </div>
      )}
    </header>
  );
}