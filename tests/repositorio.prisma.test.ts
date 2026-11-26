import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

/**
 * Prueba de integración con PostgreSQL REAL.
 * Solo se ejecuta si defines TEST_DATABASE_URL (una base de pruebas con las tablas
 * creadas con `npx prisma db push`). Ver el README, paso 8.
 * ¡Borra los datos de notificaciones, reservas y usuarios! No uses tu base real.
 */
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("Repositorio y fuente con Prisma (base de datos real)", () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let prisma: any, repo: any, fuente: any;

  beforeAll(async () => {
    const { PrismaClient } = await import("@prisma/client");
    const { RepositorioPrisma } = await import("@/modules/notificaciones/repositorio.prisma");
    const { FuenteReservasPrisma } = await import("@/modules/notificaciones/fuente-reservas.prisma");
    prisma = new PrismaClient({ datasourceUrl: url });
    repo = new RepositorioPrisma(prisma);
    fuente = new FuenteReservasPrisma(prisma);
  });

  beforeEach(async () => {
    await prisma.notificacion.deleteMany();
    await prisma.configuracionNotificaciones.deleteMany();
    await prisma.reserva.deleteMany();
    await prisma.usuario.deleteMany();
  });

  afterAll(async () => {
    await prisma?.$disconnect();
  });

  const nueva = (clave: string, destinatarioId = 1) => ({
    destinatarioId, tipo: "CONFIRMACION", titulo: "t", mensaje: "m", reservaId: null, clave, estadoCorreo: "PENDIENTE",
  });

  it("crearSiNoExiste devuelve null con una clave repetida (R-N10)", async () => {
    expect(await repo.crearSiNoExiste(nueva("a"))).not.toBeNull();
    expect(await repo.crearSiNoExiste(nueva("a"))).toBeNull();
    expect(await prisma.notificacion.count()).toBe(1);
  });

  it("bandeja: orden, contador y marcar como leída", async () => {
    const a = await repo.crearSiNoExiste(nueva("a"));
    await repo.crearSiNoExiste(nueva("b"));
    await repo.crearSiNoExiste(nueva("c", 2));
    expect((await repo.listarPorDestinatario(1, false)).map((n: { clave: string }) => n.clave)).toEqual(["b", "a"]);
    expect(await repo.contarNoLeidas(1)).toBe(2);
    await repo.marcarLeida(a.id);
    expect(await repo.contarNoLeidas(1)).toBe(1);
    expect(await repo.marcarTodasLeidas(1)).toBe(1);
  });

  it("reintentos: solo fallidos con menos intentos que el máximo", async () => {
    const n = await repo.crearSiNoExiste(nueva("a"));
    await repo.actualizarCorreo(n.id, { estadoCorreo: "FALLIDO", intentosCorreo: 2, ultimoError: "x" });
    expect(await repo.listarFallidosReintentables(3)).toHaveLength(1);
    await repo.actualizarCorreo(n.id, { estadoCorreo: "FALLIDO", intentosCorreo: 3, ultimoError: "x" });
    expect(await repo.listarFallidosReintentables(3)).toHaveLength(0);
  });

  it("configuración: 2 horas por defecto y se puede guardar", async () => {
    expect(await repo.obtenerAnticipacionHoras()).toBe(2);
    expect(await repo.guardarAnticipacionHoras(1)).toBe(1);
    expect(await repo.obtenerAnticipacionHoras()).toBe(1);
  });

  it("la fuente devuelve reservas confirmadas en la ventana y NO expone el teléfono", async () => {
    const c = await prisma.usuario.create({ data: { nombre: "Juan", email: "j@t.com", telefono: "70012345", rol: "CLIENTE" } });
    const b = await prisma.usuario.create({ data: { nombre: "Carlos", email: "c@t.com", rol: "BARBERO" } });
    const ahora = Date.now();
    const base = { clienteId: c.id, barberoId: b.id, servicio: "Corte", sucursal: "Sopocachi" };
    await prisma.reserva.create({ data: { ...base, inicio: new Date(ahora + 3_600_000) } });
    await prisma.reserva.create({ data: { ...base, inicio: new Date(ahora + 10 * 3_600_000) } });
    await prisma.reserva.create({ data: { ...base, inicio: new Date(ahora + 3_600_000), estado: "CANCELADA" } });
    const r = await fuente.reservasConfirmadasEntre(new Date(ahora), new Date(ahora + 2 * 3_600_000));
    expect(r).toHaveLength(1);
    expect(r[0].cliente.nombre).toBe("Juan");
    expect(JSON.stringify(r[0])).not.toContain("70012345");
  });
});
