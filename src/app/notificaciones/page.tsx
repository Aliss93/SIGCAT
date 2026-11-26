"use client";

import { useState } from "react";
import { formatearFecha, useNotificaciones } from "@/components/useNotificaciones";

export default function MisNotificaciones() {
  const { sesion, items, noLeidas, cargando, marcarLeida, marcarTodasLeidas } = useNotificaciones();
  const [soloNoLeidas, setSoloNoLeidas] = useState(false);

  if (!sesion) return <div className="aviso error">Debes iniciar sesión para ver tus notificaciones.</div>;
  if (sesion.rol === "ADMINISTRADOR") {
    return <div className="aviso error">Acceso restringido: esta bandeja es exclusiva para Clientes y Barberos.</div>;
  }

  const visibles = soloNoLeidas ? items.filter((n) => !n.leida) : items;

  return (
    <>
      <h1>Mis notificaciones</h1>
      <p className="sub">
        {sesion.nombre} · {noLeidas} sin leer
      </p>
      <div className="tarjeta">
        <div className="acciones" style={{ marginTop: 0 }}>
          <button onClick={marcarTodasLeidas} disabled={noLeidas === 0}>
            Marcar todas como leídas
          </button>
          <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={soloNoLeidas} onChange={(e) => setSoloNoLeidas(e.target.checked)} />
            Solo no leídas
          </label>
        </div>
        {cargando ? (
          <div className="vacio">Cargando...</div>
        ) : visibles.length === 0 ? (
          <div className="vacio">No tienes notificaciones.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Notificación</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((n) => (
                <tr key={n.id} style={{ background: n.leida ? undefined : "#fef9c3", cursor: "pointer" }} onClick={() => marcarLeida(n.id)}>
                  <td>{formatearFecha(n.creadaEn)}</td>
                  <td>
                    <strong>{n.titulo}</strong>
                    <div>{n.mensaje}</div>
                  </td>
                  <td>{n.leida ? "Leída" : "Nueva"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}