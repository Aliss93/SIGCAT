import { z } from "zod";

// R-N5 · La anticipación del recordatorio puede ser de 30 min (0.5), 1 h, 1 h 30 min (1.5) o 2 horas.
export const configuracionSchema = z.object({
  anticipacionHoras: z
    .number({ invalid_type_error: "La anticipación debe ser un número" })
    .refine(
      (h) => h === 0.5 || h === 1 || h === 1.5 || h === 2,
      "La anticipación debe ser de 30 minutos, 1 hora, 1 hora y 30 minutos o 2 horas",
    ),
});

// Evento que el módulo de Reservas envía a este módulo.
export const eventoSchema = z.object({
  tipo: z.enum(["RESERVA_CREADA", "RESERVA_CANCELADA", "RESERVA_REPROGRAMADA"]),
  reservaId: z.number().int().positive(),
});
export type EventoReserva = z.infer<typeof eventoSchema>;

export const filtrosHistorialSchema = z.object({
  estado: z.enum(["NO_APLICA", "PENDIENTE", "ENVIADO", "FALLIDO"]).optional(),
  tipo: z
    .enum(["CONFIRMACION", "RECORDATORIO", "NUEVA_RESERVA", "RESERVA_CANCELADA", "RESERVA_REPROGRAMADA"])
    .optional(),
  limite: z.coerce.number().int().min(1).max(200).default(100),
});