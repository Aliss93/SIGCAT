import { describe, expect, it } from "vitest";
import * as m from "@/modules/notificaciones/mensajes";
import { reserva } from "./memoria";

const inicio = new Date("2026-11-20T19:30:00Z"); // 15:30 en Bolivia
const r = reserva(1, inicio, new Date("2026-11-19T10:00:00Z"));

describe("Plantillas de mensajes", () => {
  it("muestra la hora en horario de Bolivia", () => {
    expect(m.formatearFechaHora(inicio)).toContain("15:30");
  });

  it("la confirmación incluye sucursal, barbero, servicio y hora", () => {
    const t = m.mensajeConfirmacion(r).mensaje;
    for (const dato of ["Sopocachi", "Carlos Mamani", "Corte clásico", "15:30", "Juan Pérez"]) expect(t).toContain(dato);
  });

  it("el recordatorio y los avisos tienen el tipo correcto", () => {
    expect(m.mensajeRecordatorio(r).tipo).toBe("RECORDATORIO");
    expect(m.mensajeNuevaReserva(r).tipo).toBe("NUEVA_RESERVA");
    expect(m.mensajeCancelada(r).tipo).toBe("RESERVA_CANCELADA");
    expect(m.mensajeReprogramada(r).tipo).toBe("RESERVA_REPROGRAMADA");
  });

  it("R-N11: los avisos al barbero no muestran teléfono ni correo del cliente", () => {
    const conDatos = reserva(1, inicio, inicio, {
      cliente: { id: 1, nombre: "Juan Pérez", email: "juan@test.com", telefono: "70012345" } as never,
    });
    for (const msg of [m.mensajeNuevaReserva(conDatos), m.mensajeCancelada(conDatos), m.mensajeReprogramada(conDatos)]) {
      expect(msg.mensaje).not.toContain("70012345");
      expect(msg.mensaje).not.toContain("juan@test.com");
      expect(msg.mensaje).toContain("Juan Pérez");
    }
  });
});
