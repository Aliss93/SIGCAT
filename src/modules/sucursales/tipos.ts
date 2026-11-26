import type { DatosSucursal, FiltrosSucursal } from "./schemas";

export type Estado = "ACTIVA" | "INACTIVA";

export interface Sucursal {
  id: number;
  nombre: string;
  direccion: string;
  ciudad: string;
  telefono: string;
  horaApertura: string;
  horaCierre: string;
  estado: Estado;
  creadaEn: Date;
  actualizadaEn: Date;
}

export interface HorarioDia {
  diaSemana: number; // 0 = lunes ... 6 = domingo
  sinAtencion: boolean;
  apertura: string | null;
  cierre: string | null;
}

export interface HorarioEfectivo {
  /** GENERAL: se usa el horario del registro. POR_DIA: el administrador definió cada día. */
  origen: "GENERAL" | "POR_DIA";
  dias: HorarioDia[];
}

/** Contrato de acceso a datos. El servicio solo conoce esta interfaz. */
export interface RepositorioSucursales {
  buscarPorId(id: number): Promise<Sucursal | null>;
  buscarPorNombre(nombre: string): Promise<Sucursal | null>; // sin distinguir mayúsculas
  crear(datos: DatosSucursal): Promise<Sucursal>;
  actualizar(id: number, datos: DatosSucursal): Promise<Sucursal>;
  cambiarEstado(id: number, estado: Estado): Promise<Sucursal>;
  listar(filtros: FiltrosSucursal): Promise<Sucursal[]>;
  obtenerHorarios(id: number): Promise<HorarioDia[]>;
  reemplazarHorarios(id: number, dias: HorarioDia[]): Promise<void>;
}
