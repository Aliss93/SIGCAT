import { beforeEach, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { ErrorNegocio } from "@/lib/errores";
import { crearServicioNotificaciones } from "@/modules/notificaciones/servicio";
import { EmisorFalso, FuenteMemoria, MensajeroFalso, RepositorioMemoria, barbero, cliente, reserva } from "./memoria";

const H = 3_600_000;
let ahora: Date;
let repo: RepositorioMemoria, fuente: FuenteMemoria, correo: MensajeroFalso, emisor: EmisorFalso;
let servicio: ReturnType<typeof crearServicioNotificaciones>;

beforeEach(() => {
  ahora = new Date("2026-11-20T12:00:00Z");
  repo = new RepositorioMemoria();
  fuente = new FuenteMemoria();
  correo = new MensajeroFalso();
  emisor = new EmisorFalso();
  servicio = crearServicioNotificaciones({ repo, fuente, mensajero: correo, emisor, ahora: () => ahora });
});

async function codigo(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    return e instanceof ErrorNegocio ? `${e.status}:${e.codigo}` : e;
  }
  return null;
}

describe("HU-02 · Confirmación al reservar (R-N3) y aviso al barbero (R-N1)", () => {
  beforeEach(() => {
    fuente.reservas.push(reserva(10, new Date(ahora.getTime() + 24 * H), ahora));
  });

  it("crea la confirmación para el cliente y el aviso para el barbero", async () => {
    const r = await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
    expect(r.creadas).toBe(2);
    expect((await repo.listarPorDestinatario(cliente.id, false))[0].tipo).toBe("CONFIRMACION");
    expect((await repo.listarPorDestinatario(barbero.id, false))[0].tipo).toBe("NUEVA_RESERVA");
  });

  it("envía correo a ambos y avisa en tiempo real a ambos (R-N6)", async () => {
    await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
    expect(correo.enviados.map((c) => c.para).sort()).toEqual(["carlos@test.com", "juan@test.com"]);
    expect(emisor.emitidos.map((e) => e.usuarioId).sort()).toEqual([1, 2]);
    expect(repo.filas.every((f) => f.estadoCorreo === "ENVIADO" && f.intentosCorreo === 1)).toBe(true);
  });

  it("R-N10: no duplica si el evento llega dos veces", async () => {
    await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
    const segunda = await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
    expect(segunda.creadas).toBe(0);
    expect(repo.filas).toHaveLength(2);
    expect(correo.enviados).toHaveLength(2);
  });

  it("si el correo falla, queda FALLIDO y la notificación sigue en la bandeja (R-N9)", async () => {
    correo.falla = true;
    await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
    expect(repo.filas.every((f) => f.estadoCorreo === "FALLIDO" && f.ultimoError === "SMTP no disponible")).toBe(true);
    expect((await servicio.listarMias(cliente.id)).items).toHaveLength(1);
  });

  it("si el tiempo real falla, igual guarda y envía el correo", async () => {
    emisor.falla = true;
    await expect(servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 })).resolves.toEqual({ creadas: 2 });
    expect(correo.enviados).toHaveLength(2);
  });

  it("sin correo registrado, solo queda la notificación interna", async () => {
    fuente.reservas[0] = reserva(10, new Date(ahora.getTime() + 24 * H), ahora, { cliente: { id: 1, nombre: "Juan Pérez", email: null } });
    await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
    const confirmacion = repo.filas.find((f) => f.tipo === "CONFIRMACION")!;
    expect(confirmacion.estadoCorreo).toBe("NO_APLICA");
    expect(correo.enviados.map((c) => c.para)).toEqual(["carlos@test.com"]);
  });

  it("rechaza eventos inválidos y reservas inexistentes", async () => {
    await expect(servicio.notificarEvento({ tipo: "OTRO", reservaId: 10 })).rejects.toBeInstanceOf(ZodError);
    expect(await codigo(servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 99 }))).toBe("404:RESERVA_NO_ENCONTRADA");
  });
});

describe("HU-13 · Cancelaciones y reprogramaciones al barbero (R-N4)", () => {
  beforeEach(() => {
    fuente.reservas.push(reserva(10, new Date(ahora.getTime() + 24 * H), ahora));
  });

  it("avisa al barbero (y solo a él) cuando se cancela", async () => {
    await servicio.notificarEvento({ tipo: "RESERVA_CANCELADA", reservaId: 10 });
    expect(repo.filas).toHaveLength(1);
    expect(repo.filas[0]).toMatchObject({ destinatarioId: barbero.id, tipo: "RESERVA_CANCELADA" });
  });

  it("avisa de cada reprogramación a nueva fecha, sin duplicar la misma", async () => {
    await servicio.notificarEvento({ tipo: "RESERVA_REPROGRAMADA", reservaId: 10 });
    await servicio.notificarEvento({ tipo: "RESERVA_REPROGRAMADA", reservaId: 10 });
    expect(repo.filas).toHaveLength(1);
    fuente.reservas[0] = reserva(10, new Date(ahora.getTime() + 48 * H), ahora); // otra reprogramación
    await servicio.notificarEvento({ tipo: "RESERVA_REPROGRAMADA", reservaId: 10 });
    expect(repo.filas).toHaveLength(2);
  });
});

describe("dcu10 · Recordatorios (R-N2) con anticipación configurable (R-N5)", () => {
  it("envía el recordatorio cuando la cita cae dentro de la anticipación", async () => {
    fuente.reservas.push(reserva(1, new Date(ahora.getTime() + 90 * 60_000), new Date(ahora.getTime() - 5 * H)));
    expect(await servicio.procesarRecordatorios()).toEqual({ enviados: 1 });
    expect(repo.filas[0]).toMatchObject({ destinatarioId: cliente.id, tipo: "RECORDATORIO" });
    expect(correo.enviados[0].para).toBe("juan@test.com");
  });

  it("no envía si la cita aún está lejos", async () => {
    fuente.reservas.push(reserva(1, new Date(ahora.getTime() + 5 * H), new Date(ahora.getTime() - 5 * H)));
    expect(await servicio.procesarRecordatorios()).toEqual({ enviados: 0 });
  });

  it("R-N10: ejecutar dos veces no duplica el recordatorio", async () => {
    fuente.reservas.push(reserva(1, new Date(ahora.getTime() + 60 * 60_000), new Date(ahora.getTime() - 5 * H)));
    await servicio.procesarRecordatorios();
    expect(await servicio.procesarRecordatorios()).toEqual({ enviados: 0 });
    expect(repo.filas).toHaveLength(1);
  });

  it("no envía recordatorio de reservas canceladas", async () => {
    fuente.reservas.push(reserva(1, new Date(ahora.getTime() + 60 * 60_000), new Date(ahora.getTime() - 5 * H), { estado: "CANCELADA" }));
    expect(await servicio.procesarRecordatorios()).toEqual({ enviados: 0 });
  });

  it("reserva creada con menos tiempo que la anticipación: sin recordatorio", async () => {
    fuente.reservas.push(reserva(1, new Date(ahora.getTime() + 60 * 60_000), new Date(ahora.getTime() - 10 * 60_000)));
    expect(await servicio.procesarRecordatorios()).toEqual({ enviados: 0 });
  });

  it("respeta la anticipación configurada (1 hora)", async () => {
    await servicio.actualizarConfiguracion({ anticipacionHoras: 1 });
    fuente.reservas.push(reserva(1, new Date(ahora.getTime() + 90 * 60_000), new Date(ahora.getTime() - 5 * H)));
    expect(await servicio.procesarRecordatorios()).toEqual({ enviados: 0 }); // 90 min > 1 h
    ahora = new Date(ahora.getTime() + 40 * 60_000); // ahora faltan 50 min
    expect(await servicio.procesarRecordatorios()).toEqual({ enviados: 1 });
  });

  it("si la cita se reprograma, recibe un recordatorio nuevo", async () => {
    fuente.reservas.push(reserva(1, new Date(ahora.getTime() + 60 * 60_000), new Date(ahora.getTime() - 5 * H)));
    await servicio.procesarRecordatorios();
    fuente.reservas[0] = reserva(1, new Date(ahora.getTime() + 100 * 60_000), new Date(ahora.getTime() - 5 * H));
    expect(await servicio.procesarRecordatorios()).toEqual({ enviados: 1 });
    expect(repo.filas).toHaveLength(2);
  });
});

describe("R-N9 · Reintentos de correos fallidos", () => {
  it("reintenta y marca ENVIADO cuando el correo vuelve a funcionar", async () => {
    fuente.reservas.push(reserva(10, new Date(ahora.getTime() + 24 * H), ahora));
    correo.falla = true;
    await servicio.notificarEvento({ tipo: "RESERVA_CANCELADA", reservaId: 10 });
    correo.falla = false;
    expect(await servicio.reintentarFallidos()).toEqual({ reintentados: 1, exitosos: 1 });
    expect(repo.filas[0]).toMatchObject({ estadoCorreo: "ENVIADO", intentosCorreo: 2, ultimoError: null });
  });

  it("deja de reintentar al llegar al máximo de intentos", async () => {
    fuente.reservas.push(reserva(10, new Date(ahora.getTime() + 24 * H), ahora));
    correo.falla = true;
    await servicio.notificarEvento({ tipo: "RESERVA_CANCELADA", reservaId: 10 });
    await servicio.reintentarFallidos();
    await servicio.reintentarFallidos();
    expect(repo.filas[0].intentosCorreo).toBe(3);
    expect(await servicio.reintentarFallidos()).toEqual({ reintentados: 0, exitosos: 0 });
  });
});

describe("dcu12 · Bandeja de notificaciones (R-N7)", () => {
  beforeEach(async () => {
    fuente.reservas.push(reserva(10, new Date(ahora.getTime() + 24 * H), ahora));
    await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
    await servicio.notificarEvento({ tipo: "RESERVA_CANCELADA", reservaId: 10 });
  });

  it("cada usuario ve solo las suyas, la más reciente primero, con el contador", async () => {
    const b = await servicio.listarMias(barbero.id);
    expect(b.items.map((i) => i.tipo)).toEqual(["RESERVA_CANCELADA", "NUEVA_RESERVA"]);
    expect(b.noLeidas).toBe(2);
    expect((await servicio.listarMias(cliente.id)).items).toHaveLength(1);
  });

  it("no expone datos internos (clave, errores)", async () => {
    const [primera] = (await servicio.listarMias(barbero.id)).items;
    expect(Object.keys(primera).sort()).toEqual(["creadaEn", "id", "leida", "mensaje", "reservaId", "tipo", "titulo"]);
  });

  it("abrir una la marca como leída y baja el contador", async () => {
    const [n] = (await servicio.listarMias(barbero.id)).items;
    expect((await servicio.marcarLeida(barbero.id, n.id)).leida).toBe(true);
    expect((await servicio.listarMias(barbero.id)).noLeidas).toBe(1);
    expect((await servicio.listarMias(barbero.id, true)).items).toHaveLength(1);
  });

  it("marcar todas como leídas deja el contador en cero", async () => {
    expect(await servicio.marcarTodasLeidas(barbero.id)).toEqual({ actualizadas: 2 });
    expect((await servicio.listarMias(barbero.id)).noLeidas).toBe(0);
  });

  it("un usuario no puede marcar las de otro (403) ni las inexistentes (404)", async () => {
    const [n] = (await servicio.listarMias(barbero.id)).items;
    expect(await codigo(servicio.marcarLeida(cliente.id, n.id))).toBe("403:ACCESO_DENEGADO");
    expect(await codigo(servicio.marcarLeida(barbero.id, 999))).toBe("404:NOTIFICACION_NO_ENCONTRADA");
  });
});

describe("dcu13 · Configuración y R-N8 · Historial", () => {
  it("la anticipación por defecto es 2 horas y solo acepta 1 o 2", async () => {
    expect(await servicio.obtenerConfiguracion()).toEqual({ anticipacionHoras: 2 });
    expect(await servicio.actualizarConfiguracion({ anticipacionHoras: 1 })).toEqual({ anticipacionHoras: 1 });
    await expect(servicio.actualizarConfiguracion({ anticipacionHoras: 5 })).rejects.toBeInstanceOf(ZodError);
    await expect(servicio.actualizarConfiguracion({ anticipacionHoras: "2" })).rejects.toBeInstanceOf(ZodError);
    expect(await servicio.obtenerConfiguracion()).toEqual({ anticipacionHoras: 1 });
  });

  it("el historial muestra destinatario y estado, y filtra los fallidos", async () => {
    fuente.reservas.push(reserva(10, new Date(ahora.getTime() + 24 * H), ahora));
    await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
    correo.falla = true;
    await servicio.notificarEvento({ tipo: "RESERVA_CANCELADA", reservaId: 10 });
    const todos = await servicio.historial({});
    expect(todos.items).toHaveLength(3);
    const fallidos = await servicio.historial({ estado: "FALLIDO" });
    expect(fallidos.items).toHaveLength(1);
    expect(fallidos.items[0]).toMatchObject({ destinatario: "Carlos Mamani", estadoCorreo: "FALLIDO" });
  });
});
