"use client";

import { useState } from "react";
import { api } from "@/lib/api";

export default function Simulador() {
  const [resultado, setResultado] = useState<unknown>(null);
  const [horaCita, setHoraCita] = useState("10:00");

  async function ejecutar(cuerpo: Record<string, unknown>) {
    const r = await api("/api/dev/simulador", { method: "POST", body: JSON.stringify(cuerpo) });
    setResultado(r.ok ? r.datos : r.error);
  }

  function calcularMinutosParaHora(horaStr: string) {
    const [hh, mm] = horaStr.split(":").map(Number);
    const ahora = new Date();
    const cita = new Date();
    cita.setHours(hh, mm, 0, 0);
    if (cita <= ahora) cita.setDate(cita.getDate() + 1);
    return Math.round((cita.getTime() - ahora.getTime()) / 60000);
  }

  return (
    <>
      <h1>Simulador de reservas</h1>
      <p className="sub">
        Generador de eventos
      </p>
      <div className="tarjeta">
        <h2 style={{ fontSize: 16, marginTop: 0 }}>
          Simular eventos
        </h2>
        <div className="fila" style={{ marginBottom: 10 }}>
          <div className="campo" style={{ maxWidth: 220 }}>
            <label htmlFor="hora-cita">Hora de la reserva</label>
            <select id="hora-cita" value={horaCita} onChange={(e) => setHoraCita(e.target.value)}>
              <option value="10:00">10:00 a. m.</option>
              <option value="11:00">11:00 a. m.</option>
              <option value="12:00">12:00 p. m.</option>
              <option value="13:00">01:00 p. m. (13:00)</option>
              <option value="14:00">02:00 p. m. (14:00)</option>
              <option value="15:00">03:00 p. m. (15:00)</option>
              <option value="16:00">04:00 p. m. (16:00)</option>
            </select>
          </div>
        </div>

        <div className="fila-sim">
          <button onClick={() => ejecutar({ accion: "reservar", inicioEnMinutos: calcularMinutosParaHora(horaCita) })}>
            Nueva reserva ({horaCita})
          </button>
          <button className="sec" onClick={() => ejecutar({ accion: "reprogramar" })}>
            Reprogramar última reserva
          </button>
          <button className="peligro" onClick={() => ejecutar({ accion: "cancelar" })}>
            Cancelar última reserva
          </button>
          <button className="sec" onClick={() => ejecutar({ accion: "recordatorios" })}>
            Procesar recordatorios
          </button>
        </div>

        {resultado !== null && <pre>{JSON.stringify(resultado, null, 2)}</pre>}
      </div>
    </>
  );
}