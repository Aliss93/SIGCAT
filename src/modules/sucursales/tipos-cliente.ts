/** Forma de los datos tal como llegan por JSON a las pantallas. */
export interface SucursalJson {
  id: number;
  nombre: string;
  direccion: string;
  ciudad: string;
  telefono: string;
  horaApertura: string;
  horaCierre: string;
  estado: "ACTIVA" | "INACTIVA";
}

export interface HorarioDiaJson {
  diaSemana: number;
  sinAtencion: boolean;
  apertura: string | null;
  cierre: string | null;
}

export interface HorarioJson {
  origen: "GENERAL" | "POR_DIA";
  dias: HorarioDiaJson[];
}

export type DetalleJson = SucursalJson & { horario: HorarioJson };

export const NOMBRES_DIA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
