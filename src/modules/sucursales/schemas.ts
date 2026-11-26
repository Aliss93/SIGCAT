import { z } from "zod";

// ---------- Utilidades ----------
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Convierte "HH:MM" a minutos para poder comparar horas. */
export function aMinutos(hora: string): number {
  const [h, m] = hora.split(":").map(Number);
  return h * 60 + m;
}

const hora = z.string().regex(HORA, "Use el formato HH:MM (por ejemplo 09:00)");

// ---------- R-S1 / R-S2: datos de la sucursal (dcu03 y dcu04) ----------
export const sucursalSchema = z
  .object({
    nombre: z
      .string({ required_error: "El nombre es obligatorio" })
      .trim()
      .min(3, "El nombre debe tener al menos 3 caracteres")
      .max(80, "El nombre no puede superar 80 caracteres"),
    direccion: z
      .string({ required_error: "La dirección es obligatoria" })
      .trim()
      .min(5, "La dirección debe tener al menos 5 caracteres")
      .max(200, "La dirección no puede superar 200 caracteres"),
    ciudad: z
      .string({ required_error: "La ciudad es obligatoria" })
      .trim()
      .min(2, "La ciudad es obligatoria")
      .max(60),
    telefono: z
      .string({ required_error: "El teléfono es obligatorio" })
      .trim()
      .min(1, "El teléfono es obligatorio")
      .regex(/^[0-9+\-\s]+$/, "El teléfono solo puede contener números, +, - y espacios")
      .refine((t) => {
        const digitos = t.replace(/\D/g, "").length;
        return digitos >= 7 && digitos <= 15;
      }, "El teléfono debe tener entre 7 y 15 dígitos"),
    horaApertura: hora,
    horaCierre: hora,
  })
  .refine((d) => aMinutos(d.horaCierre) > aMinutos(d.horaApertura), {
    message: "El horario de cierre debe ser posterior al de apertura",
    path: ["horaCierre"],
  });

export type DatosSucursal = z.infer<typeof sucursalSchema>;

// ---------- R-S5 (cambiar estado, dcu06) ----------
export const estadoSchema = z.object({
  estado: z.enum(["ACTIVA", "INACTIVA"], {
    errorMap: () => ({ message: "El estado debe ser ACTIVA o INACTIVA" }),
  }),
});

// ---------- Listado y filtros (dcu05) ----------
export const filtrosSchema = z.object({
  nombre: z.string().trim().optional(),
  ciudad: z.string().trim().optional(),
  estado: z.enum(["ACTIVA", "INACTIVA"]).optional(),
});
export type FiltrosSucursal = z.infer<typeof filtrosSchema>;

// ---------- Definir horario por día (dcu08) ----------
const diaSchema = z
  .object({
    diaSemana: z.number().int().min(0).max(6),
    sinAtencion: z.boolean(),
    apertura: hora.nullish(),
    cierre: hora.nullish(),
  })
  .superRefine((d, ctx) => {
    if (d.sinAtencion) return;
    if (!d.apertura || !d.cierre) {
      ctx.addIssue({
        code: "custom",
        message: "Indique apertura y cierre, o marque el día como sin atención",
        path: ["apertura"],
      });
      return;
    }
    if (aMinutos(d.cierre) <= aMinutos(d.apertura)) {
      ctx.addIssue({
        code: "custom",
        message: "El cierre debe ser posterior a la apertura",
        path: ["cierre"],
      });
    }
  });

export const horarioSchema = z.object({
  dias: z
    .array(diaSchema)
    .length(7, "Debe enviar los 7 días de la semana")
    .refine((dias) => new Set(dias.map((d) => d.diaSemana)).size === 7, {
      message: "Los días no deben repetirse (0 = lunes ... 6 = domingo)",
    }),
});
export type DatosHorario = z.infer<typeof horarioSchema>;
export type DiaHorario = DatosHorario["dias"][number];

export const NOMBRES_DIA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
