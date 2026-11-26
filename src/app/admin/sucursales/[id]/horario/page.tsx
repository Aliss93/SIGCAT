"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { NOMBRES_DIA, type HorarioDiaJson, type HorarioJson } from "@/modules/sucursales/tipos-cliente";

// dcu08 · Definir horario de atención por día
export default function DefinirHorario({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [dias, setDias] = useState<HorarioDiaJson[] | null>(null);
  const [errores, setErrores] = useState<Record<number, string>>({});
  const [general, setGeneral] = useState("");
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api<HorarioJson>(`/api/sucursales/${params.id}/horario`).then((r) => {
      if (r.ok && r.datos) setDias(r.datos.dias);
      else setGeneral(r.error?.mensaje ?? "No se pudo cargar el horario");
    });
  }, [params.id]);

  const cambiar = (i: number, cambio: Partial<HorarioDiaJson>) =>
    setDias((prev) => prev!.map((d, k) => (k === i ? { ...d, ...cambio } : d)));

  // Flujo alterno 2 de dcu08: aplicar el horario del lunes a todos los días con atención.
  const copiarLunes = () =>
    setDias((prev) => prev!.map((d) => (d.diaSemana === 0 ? d : { ...d, apertura: prev![0].apertura, cierre: prev![0].cierre, sinAtencion: prev![0].sinAtencion })));

  async function guardar() {
    setGuardando(true);
    setErrores({});
    setGeneral("");
    const r = await api(`/api/sucursales/${params.id}/horario`, { method: "PUT", body: JSON.stringify({ dias }) });
    setGuardando(false);
    if (r.ok) {
      router.push(`/admin/sucursales/${params.id}`);
      return;
    }
    if (r.error?.error === "VALIDACION") {
      const e: Record<number, string> = {};
      r.error.detalles?.forEach((d) => {
        const m = /^dias\.(\d+)\./.exec(d.campo);
        if (m && !e[Number(m[1])]) e[Number(m[1])] = d.mensaje;
      });
      setErrores(e);
      setGeneral("Revise los horarios marcados.");
    } else setGeneral(r.error?.mensaje ?? "No se pudo guardar el horario");
  }

  if (!dias) return general ? <div className="aviso error">{general}</div> : <div className="vacio">Cargando...</div>;

  return (
    <>
      <h1>Definir horario de atención</h1>
      <p className="sub">Indica la apertura y el cierre de cada día, o marca los días sin atención.</p>
      <div className="tarjeta">
        {general && <div className="aviso error">{general}</div>}
        <table>
          <thead>
            <tr>
              <th>Día</th>
              <th>Apertura</th>
              <th>Cierre</th>
              <th>Sin atención</th>
            </tr>
          </thead>
          <tbody>
            {dias.map((d, i) => (
              <tr key={d.diaSemana}>
                <td>
                  {NOMBRES_DIA[d.diaSemana]}
                  {errores[i] && <div className="error-campo">{errores[i]}</div>}
                </td>
                <td>
                  <input type="time" disabled={d.sinAtencion} value={d.apertura ?? ""} onChange={(e) => cambiar(i, { apertura: e.target.value })} />
                </td>
                <td>
                  <input type="time" disabled={d.sinAtencion} value={d.cierre ?? ""} onChange={(e) => cambiar(i, { cierre: e.target.value })} />
                </td>
                <td>
                  <input
                    type="checkbox"
                    checked={d.sinAtencion}
                    onChange={(e) =>
                      cambiar(i, { sinAtencion: e.target.checked, apertura: d.apertura ?? "09:00", cierre: d.cierre ?? "20:00" })
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="acciones">
          <button onClick={guardar} disabled={guardando}>
            {guardando ? "Guardando..." : "Guardar horario"}
          </button>
          <button className="sec" onClick={copiarLunes}>
            Copiar el horario del lunes a todos los días
          </button>
          <Link className="boton sec" href={`/admin/sucursales/${params.id}`}>
            Cancelar
          </Link>
        </div>
      </div>
    </>
  );
}
