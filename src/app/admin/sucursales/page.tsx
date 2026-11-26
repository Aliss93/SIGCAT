"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { SucursalJson } from "@/modules/sucursales/tipos-cliente";

export default function ListadoSucursales() {
  const [items, setItems] = useState<SucursalJson[]>([]);
  const [total, setTotal] = useState(0);
  const [nombre, setNombre] = useState("");
  const [cargando, setCargando] = useState(true);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const q = new URLSearchParams();
    if (nombre) q.set("nombre", nombre);
    const r = await api<{ items: SucursalJson[]; total: number }>(`/api/sucursales?${q}`);
    setCargando(false);
    if (r.ok && r.datos) {
      setItems(r.datos.items);
      setTotal(r.datos.total);
    } else {
      setMensaje({ tipo: "error", texto: r.error?.mensaje ?? "No se pudo cargar el listado" });
    }
  }, [nombre]);

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <>
      <h1>Listado de Sucursales</h1>
      <p className="sub">Consulta y administra las sucursales de la barbería.</p>
      {mensaje && <div className={`aviso ${mensaje.tipo}`}>{mensaje.texto}</div>}

      <div className="tarjeta">
        <div className="fila">
          <div className="campo">
            <label htmlFor="f-nombre">Buscar</label>
            <input
              id="f-nombre"
              placeholder="Escribe el nombre de la sucursal..."
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div>
            <button onClick={cargar}>Buscar</button>
          </div>
        </div>

        {cargando ? (
          <div className="vacio">Cargando...</div>
        ) : items.length === 0 ? (
          <div className="vacio">No hay sucursales para mostrar.</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Sucursal</th>
                <th>Dirección</th>
                <th>Ciudad</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {items.map((s) => (
                <tr key={s.id}>
                  <td>{s.nombre}</td>
                  <td>{s.direccion}</td>
                  <td>{s.ciudad}</td>
                  <td>
                    <span className={`etiqueta ${s.estado === "ACTIVA" ? "activa" : "inactiva"}`}>
                      {s.estado === "ACTIVA" ? "Activa" : "Inactiva"}
                    </span>
                  </td>
                  <td>
                    <Link className="boton sec" href={`/admin/sucursales/${s.id}`}>
                      Ver detalles
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {!cargando && items.length > 0 && (
          <p className="sub" style={{ marginTop: 12, marginBottom: 0 }}>
            Total de sucursales: {total}
          </p>
        )}

        <div className="acciones" style={{ marginTop: 20 }}>
          <Link className="boton" href="/admin/sucursales/nueva">
            + Registrar Sucursal
          </Link>
        </div>
      </div>
    </>
  );
}