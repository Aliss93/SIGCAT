"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatearFecha, useSesion } from "@/components/useNotificaciones";

interface Fila {
  id: number;
  destinatario: string;
  tipo: string;
  titulo: string;
  estadoCorreo: string;
  intentosCorreo: number;
  ultimoError: string | null;
  leida: boolean;
  creadaEn: string;
}

export default function Historial() {
  const sesion = useSesion();
  const [filas, setFilas] = useState<Fila[]>([]);
  const [filtro, setFiltro] = useState("");
  const [mensaje, setMensaje] = useState("");

  const cargar = useCallback(async () => {
    if (!sesion || sesion.rol !== "ADMINISTRADOR") return;
    const esEstado = filtro === "ENVIADO" || filtro === "PENDIENTE" || filtro === "FALLIDO";
    const q = esEstado ? `?estado=${filtro}` : "";
    const r = await api<{ items: Fila[] }>(`/api/admin/notificaciones${q}`);
    if (r.ok && r.datos) setFilas(r.datos.items);
    else setMensaje(r.error?.mensaje ?? "No se pudo cargar el historial");
  }, [sesion, filtro]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (!sesion) return <div className="aviso error">Selecciona un usuario de prueba en la parte superior.</div>;
  if (sesion.rol !== "ADMINISTRADOR") {
    return <div className="aviso error">Acceso restringido: solo el Administrador puede consultar el historial general.</div>;
  }

  const filasFiltradas = filas.filter((f) => {
    if (filtro === "REPROGRAMADA") return f.tipo === "RESERVA_REPROGRAMADA";
    if (filtro === "CANCELADA") return f.tipo === "RESERVA_CANCELADA";
    return true;
  });

  function etiquetaEstado(estado: string) {
    if (estado === "ENVIADO") return <span className="etiqueta activa">Enviada</span>;
    if (estado === "PENDIENTE") return <span className="etiqueta" style={{ background: "#fef9c3", color: "#854d0e" }}>Falta enviar</span>;
    if (estado === "FALLIDO") return <span className="etiqueta inactiva">Fallida</span>;
    return <span className="etiqueta" style={{ background: "#e5e7eb", color: "#374151" }}>En sistema</span>;
  }

  return (
    <>
      <h1>Historial de notificaciones</h1>
      <p className="sub">Consulta de notificaciones enviadas, pendientes por enviar, reprogramadas y canceladas.</p>
      {mensaje && <div className="aviso error">{mensaje}</div>}

      <div className="tarjeta">
        <div className="fila" style={{ marginBottom: 8 }}>
          <div className="campo" style={{ maxWidth: 320 }}>
            <label htmlFor="filtro-hist">Filtrar historial</label>
            <select id="filtro-hist" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
              <option value="">Todas las notificaciones</option>
              <option value="ENVIADO">Enviadas</option>
              <option value="PENDIENTE">Faltan por enviar (Pendientes)</option>
              <option value="REPROGRAMADA">Reservas reprogramadas</option>
              <option value="CANCELADA">Reservas canceladas</option>
            </select>
          </div>
        </div>

        {filasFiltradas.length === 0 ? (
          <div className="vacio">No hay notificaciones registradas con este filtro.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Destinatario</th>
                <th>Evento / Título</th>
                <th>Estado de envío</th>
                <th>Leída</th>
              </tr>
            </thead>
            <tbody>
              {filasFiltradas.map((f) => (
                <tr key={f.id}>
                  <td>{formatearFecha(f.creadaEn)}</td>
                  <td>{f.destinatario}</td>
                  <td>
                    <strong>{f.titulo}</strong>
                    <div style={{ fontSize: 12, color: "#57534e" }}>{f.tipo.replace("_", " ")}</div>
                  </td>
                  <td>
                    {etiquetaEstado(f.estadoCorreo)}
                    {f.ultimoError && <div className="error-campo">{f.ultimoError}</div>}
                  </td>
                  <td>{f.leida ? "Sí" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}