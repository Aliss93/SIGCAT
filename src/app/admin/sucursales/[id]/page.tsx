"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { NOMBRES_DIA, type DetalleJson } from "@/modules/sucursales/tipos-cliente";

export default function DetalleSucursal({ params }: { params: { id: string } }) {
  const [s, setS] = useState<DetalleJson | null>(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(() => {
    api<DetalleJson>(`/api/sucursales/${params.id}`).then((r) => {
      if (r.ok && r.datos) setS(r.datos);
      else setError(r.error?.mensaje ?? "No se pudo cargar la sucursal");
    });
  }, [params.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  async function cambiarEstado() {
    if (!s) return;
    const nuevo = s.estado === "ACTIVA" ? "INACTIVA" : "ACTIVA";
    const verbo = nuevo === "INACTIVA" ? "inactivar" : "activar";
    if (!window.confirm(`¿Desea ${verbo} la sucursal “${s.nombre}”?`)) return;

    const r = await api(`/api/sucursales/${s.id}/estado`, {
      method: "PATCH",
      body: JSON.stringify({ estado: nuevo }),
    });

    if (r.ok) {
      setMensaje({
        tipo: "ok",
        texto: `La sucursal “${s.nombre}” ahora está ${nuevo === "ACTIVA" ? "activa" : "inactiva"}.`,
      });
      cargar();
    } else {
      setMensaje({ tipo: "error", texto: r.error?.mensaje ?? "No se pudo cambiar el estado" });
    }
  }

  if (error)
    return (
      <>
        <div className="aviso error">{error}</div>
        <Link className="boton sec" href="/admin/sucursales">
          Volver
        </Link>
      </>
    );
  if (!s) return <div className="vacio">Cargando...</div>;

  return (
    <>
      <h1>{s.nombre}</h1>
      <p className="sub">Detalle de la sucursal</p>
      {mensaje && <div className={`aviso ${mensaje.tipo}`}>{mensaje.texto}</div>}

      <div className="tarjeta">
        <dl>
          <dt>Dirección</dt>
          <dd>{s.direccion}</dd>
          <dt>Ciudad</dt>
          <dd>{s.ciudad}</dd>
          <dt>Teléfono</dt>
          <dd>{s.telefono}</dd>
          <dt>Estado</dt>
          <dd>
            <span className={`etiqueta ${s.estado === "ACTIVA" ? "activa" : "inactiva"}`}>
              {s.estado === "ACTIVA" ? "Activa" : "Inactiva"}
            </span>
          </dd>
          <dt>Horario general</dt>
          <dd>
            {s.horaApertura} – {s.horaCierre}
          </dd>
        </dl>

        <h2 style={{ fontSize: 16, marginTop: 18 }}>
          Horario de atención {s.horario.origen === "GENERAL" ? "(se usa el horario general)" : "(definido por día)"}
        </h2>
        <table>
          <thead>
            <tr>
              <th>Día</th>
              <th>Horario</th>
            </tr>
          </thead>
          <tbody>
            {s.horario.dias.map((d) => (
              <tr key={d.diaSemana}>
                <td>{NOMBRES_DIA[d.diaSemana]}</td>
                <td>{d.sinAtencion ? "Sin atención" : `${d.apertura} – ${d.cierre}`}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="acciones">
          <Link className="boton sec" href="/admin/sucursales">
            Volver
          </Link>
          <Link className="boton" href={`/admin/sucursales/${s.id}/editar`}>
            Actualizar datos
          </Link>
          <button className={s.estado === "ACTIVA" ? "peligro" : "sec"} onClick={cambiarEstado}>
            {s.estado === "ACTIVA" ? "Inactivar" : "Activar"}
          </button>
        </div>
      </div>
    </>
  );
}