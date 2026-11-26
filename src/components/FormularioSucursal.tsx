"use client";

import { useState } from "react";

export interface DatosFormulario {
  nombre: string;
  direccion: string;
  ciudad: string;
  telefono: string;
  horaApertura: string;
  horaCierre: string;
}

export const CIUDADES = ["La Paz", "El Alto", "Cochabamba", "Santa Cruz", "Oruro", "Sucre", "Potosí", "Tarija"];

export const VACIO: DatosFormulario = {
  nombre: "",
  direccion: "",
  ciudad: "La Paz",
  telefono: "",
  horaApertura: "09:00",
  horaCierre: "20:00",
};

interface Props {
  inicial?: DatosFormulario;
  textoGuardar: string;
  /** Devuelve los errores por campo (o un mensaje general) si el servidor rechaza los datos. */
  onGuardar: (datos: DatosFormulario) => Promise<{ campos?: Record<string, string>; general?: string } | void>;
  onCancelar: () => void;
}

export default function FormularioSucursal({ inicial = VACIO, textoGuardar, onGuardar, onCancelar }: Props) {
  const [datos, setDatos] = useState<DatosFormulario>(inicial);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string>("");
  const [guardando, setGuardando] = useState(false);

  const cambiar = (campo: keyof DatosFormulario, valor: string) => setDatos((d) => ({ ...d, [campo]: valor }));

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    setErrores({});
    setGeneral("");
    const r = await onGuardar(datos);
    setGuardando(false);
    if (r?.campos) setErrores(r.campos);
    if (r?.general) setGeneral(r.general);
  }

  const campo = (nombre: keyof DatosFormulario, etiqueta: string, tipo = "text", ancho = false) => (
    <div className={`campo${ancho ? " ancho" : ""}`}>
      <label htmlFor={nombre}>{etiqueta}</label>
      <input
        id={nombre}
        type={tipo}
        value={datos[nombre]}
        className={errores[nombre] ? "invalido" : ""}
        onChange={(e) => cambiar(nombre, e.target.value)}
      />
      {errores[nombre] && <span className="error-campo">{errores[nombre]}</span>}
    </div>
  );

  return (
    <form onSubmit={enviar} noValidate className="tarjeta">
      {general && <div className="aviso error">{general}</div>}
      <div className="fila">
        {campo("nombre", "Nombre")}
        {campo("telefono", "Teléfono")}
      </div>
      <div className="fila">{campo("direccion", "Dirección", "text", true)}</div>
      <div className="fila">
        <div className="campo">
          <label htmlFor="ciudad">Ciudad</label>
          <select id="ciudad" value={datos.ciudad} onChange={(e) => cambiar("ciudad", e.target.value)}>
            {CIUDADES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        {campo("horaApertura", "Horario de apertura", "time")}
        {campo("horaCierre", "Horario de cierre", "time")}
      </div>
      <div className="acciones">
        <button type="submit" disabled={guardando}>
          {guardando ? "Guardando..." : textoGuardar}
        </button>
        <button type="button" className="sec" onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

/** Convierte la lista de errores de la API en un objeto campo → mensaje. */
export function erroresPorCampo(detalles?: { campo: string; mensaje: string }[]): Record<string, string> {
  const r: Record<string, string> = {};
  detalles?.forEach((d) => {
    if (d.campo && !r[d.campo]) r[d.campo] = d.mensaje;
  });
  return r;
}
