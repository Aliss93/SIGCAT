"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useSesion } from "@/components/useNotificaciones";

export default function Configuracion() {
  const sesion = useSesion();
  const [anticipacion, setAnticipacion] = useState<number>(1);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  useEffect(() => {
    if (!sesion || sesion.rol !== "CLIENTE") return;
    api<{ anticipacionHoras: number }>("/api/configuracion/notificaciones").then((r) => {
      if (r.ok && r.datos) setAnticipacion(r.datos.anticipacionHoras);
    });
  }, [sesion]);

  async function guardar() {
    const r = await api("/api/configuracion/notificaciones", {
      method: "PUT",
      body: JSON.stringify({ anticipacionHoras: anticipacion }),
    });
    setMensaje(
      r.ok
        ? { tipo: "ok", texto: "Preferencia guardada. Recibirás tus recordatorios con la anticipación elegida." }
        : { tipo: "error", texto: r.error?.detalles?.[0]?.mensaje ?? r.error?.mensaje ?? "No se pudo guardar" },
    );
  }

  if (!sesion) return <div className="aviso error">Selecciona un usuario de prueba en la parte superior.</div>;
  if (sesion.rol !== "CLIENTE") {
    return <div className="aviso error">Acceso restringido: esta configuración es exclusiva para el rol Cliente.</div>;
  }

  return (
    <>
      <h1>Preferencia de recordatorios</h1>
      <p className="sub">Elige con cuánta anticipación deseas recibir el recordatorio antes de tu cita.</p>
      {mensaje && <div className={`aviso ${mensaje.tipo}`}>{mensaje.texto}</div>}
      <div className="tarjeta">
        <div className="campo" style={{ maxWidth: 280 }}>
          <label htmlFor="horas">Anticipación del recordatorio</label>
          <select id="horas" value={anticipacion} onChange={(e) => setAnticipacion(Number(e.target.value))}>
            <option value={0.5}>30 minutos</option>
            <option value={1}>1 hora</option>
            <option value={1.5}>1 hora y 30 minutos</option>
            <option value={2}>2 horas</option>
          </select>
        </div>
        <div className="acciones">
          <button onClick={guardar}>Guardar preferencia</button>
        </div>
      </div>
    </>
  );
}