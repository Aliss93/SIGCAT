import type { ReservaInfo, TipoNotificacion } from "./tipos";

export interface Mensaje {
  tipo: TipoNotificacion;
  titulo: string;
  mensaje: string;
}

const formato = new Intl.DateTimeFormat("es-BO", {
  timeZone: "America/La_Paz",
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Fecha y hora en horario de Bolivia, por ejemplo "jueves, 19 de noviembre, 15:30". */
export function formatearFechaHora(fecha: Date): string {
  return formato.format(fecha);
}

/*
 * R-N11 · Privacidad: ninguno de estos mensajes incluye teléfono ni correo del
 * cliente. Al barbero solo se le muestra el nombre del cliente.
 */

/** R-N3 · Confirmación al cliente al reservar. */
export function mensajeConfirmacion(r: ReservaInfo): Mensaje {
  return {
    tipo: "CONFIRMACION",
    titulo: "Reserva confirmada",
    mensaje:
      `Hola ${r.cliente.nombre}, tu reserva quedó confirmada: ${r.servicio} con ${r.barbero.nombre} ` +
      `en la sucursal ${r.sucursal}, el ${formatearFechaHora(r.inicio)}. ¡Te esperamos en El Catrín!`,
  };
}

/** R-N2 · Recordatorio al cliente antes del turno. */
export function mensajeRecordatorio(r: ReservaInfo): Mensaje {
  return {
    tipo: "RECORDATORIO",
    titulo: "Recordatorio de tu cita",
    mensaje:
      `Hola ${r.cliente.nombre}, te recordamos tu cita de ${r.servicio} con ${r.barbero.nombre} ` +
      `en la sucursal ${r.sucursal}, el ${formatearFechaHora(r.inicio)}.`,
  };
}

/** R-N1 · Aviso al barbero de una reserva nueva. */
export function mensajeNuevaReserva(r: ReservaInfo): Mensaje {
  return {
    tipo: "NUEVA_RESERVA",
    titulo: "Nueva reserva",
    mensaje: `${r.cliente.nombre} reservó ${r.servicio} en ${r.sucursal} para el ${formatearFechaHora(r.inicio)}.`,
  };
}

/** R-N4 · Aviso al barbero de una cancelación. */
export function mensajeCancelada(r: ReservaInfo): Mensaje {
  return {
    tipo: "RESERVA_CANCELADA",
    titulo: "Reserva cancelada",
    mensaje: `${r.cliente.nombre} canceló ${r.servicio} programado para el ${formatearFechaHora(r.inicio)}.`,
  };
}

/** R-N4 · Aviso al barbero de una reprogramación. */
export function mensajeReprogramada(r: ReservaInfo): Mensaje {
  return {
    tipo: "RESERVA_REPROGRAMADA",
    titulo: "Reserva reprogramada",
    mensaje: `${r.cliente.nombre} reprogramó ${r.servicio}. Nueva fecha: ${formatearFechaHora(r.inicio)}.`,
  };
}
