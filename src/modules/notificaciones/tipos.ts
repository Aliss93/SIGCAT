export type TipoNotificacion =
  | "CONFIRMACION"
  | "RECORDATORIO"
  | "NUEVA_RESERVA"
  | "RESERVA_CANCELADA"
  | "RESERVA_REPROGRAMADA";

export type EstadoCorreo = "NO_APLICA" | "PENDIENTE" | "ENVIADO" | "FALLIDO";

export interface Notificacion {
  id: number;
  destinatarioId: number;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  reservaId: number | null;
  clave: string;
  leida: boolean;
  leidaEn: Date | null;
  estadoCorreo: EstadoCorreo;
  intentosCorreo: number;
  ultimoError: string | null;
  creadaEn: Date;
}

export type NuevaNotificacion = Pick<
  Notificacion,
  "destinatarioId" | "tipo" | "titulo" | "mensaje" | "reservaId" | "clave" | "estadoCorreo"
>;

/** Lo que ve el usuario en su bandeja (sin datos internos). */
export interface NotificacionDto {
  id: number;
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
  reservaId: number | null;
  leida: boolean;
  creadaEn: Date;
}

export interface Persona {
  id: number;
  nombre: string;
  email: string | null;
}

export type EstadoReserva = "CONFIRMADA" | "CANCELADA" | "REPROGRAMADA" | "ATENDIDA" | "NO_ASISTIO";

/** Datos mínimos de una reserva que necesita este módulo. */
export interface ReservaInfo {
  id: number;
  inicio: Date;
  creadaEn: Date;
  estado: EstadoReserva;
  servicio: string;
  sucursal: string;
  cliente: Persona;
  barbero: Persona;
}

export interface FiltrosHistorial {
  estado?: EstadoCorreo;
  tipo?: TipoNotificacion;
  limite: number;
}

// ---------- Puertos: contratos que implementan las capas externas ----------

export interface RepositorioNotificaciones {
  /** Crea la notificación; devuelve null si ya existía otra con la misma clave (R-N10). */
  crearSiNoExiste(datos: NuevaNotificacion): Promise<Notificacion | null>;
  buscarPorId(id: number): Promise<Notificacion | null>;
  listarPorDestinatario(usuarioId: number, soloNoLeidas: boolean): Promise<Notificacion[]>;
  contarNoLeidas(usuarioId: number): Promise<number>;
  marcarLeida(id: number): Promise<Notificacion>;
  marcarTodasLeidas(usuarioId: number): Promise<number>;
  actualizarCorreo(
    id: number,
    datos: { estadoCorreo: EstadoCorreo; intentosCorreo: number; ultimoError: string | null },
  ): Promise<void>;
  listarFallidosReintentables(maxIntentos: number): Promise<Notificacion[]>;
  historial(filtros: FiltrosHistorial): Promise<Notificacion[]>;
  obtenerAnticipacionHoras(): Promise<number>;
  guardarAnticipacionHoras(horas: number): Promise<number>;
}

/** Acceso de solo lectura a los datos de otros módulos (Reservas y Usuarios). */
export interface FuenteReservas {
  obtenerReserva(id: number): Promise<ReservaInfo | null>;
  reservasConfirmadasEntre(desde: Date, hasta: Date): Promise<ReservaInfo[]>;
  obtenerPersona(id: number): Promise<Persona | null>;
}

export interface Mensajero {
  enviar(mensaje: { para: string; asunto: string; texto: string }): Promise<void>;
}

export interface EmisorTiempoReal {
  emitirA(usuarioId: number, notificacion: NotificacionDto): void;
}
