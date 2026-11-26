import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { crearHandlers } from "@/modules/notificaciones/handlers";
import { crearServicioNotificaciones } from "@/modules/notificaciones/servicio";
import { EmisorFalso, FuenteMemoria, MensajeroFalso, RepositorioMemoria, barbero, cliente, reserva } from "./memoria";

beforeAll(() => {
  process.env.PERMITIR_AUTH_DE_PRUEBA = "true";
});

let h: ReturnType<typeof crearHandlers>;
let servicio: ReturnType<typeof crearServicioNotificaciones>;

beforeEach(async () => {
  const fuente = new FuenteMemoria();
  const ahora = new Date("2026-11-20T12:00:00Z");
  fuente.reservas.push(reserva(10, new Date(ahora.getTime() + 86_400_000), ahora));
  servicio = crearServicioNotificaciones({
    repo: new RepositorioMemoria(), fuente, mensajero: new MensajeroFalso(), emisor: new EmisorFalso(), ahora: () => ahora,
  });
  h = crearHandlers(servicio);
  await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: 10 });
});

const url = "http://localhost/api/notificaciones";
const ctx = (id: number | string) => ({ params: { id: String(id) } });
function pedir(metodo: string, usuario: { id: number; rol: string } | null, cuerpo?: unknown, ruta = url) {
  return new Request(ruta, {
    method: metodo,
    headers: { "content-type": "application/json", ...(usuario ? { "x-usuario-id": String(usuario.id), "x-rol": usuario.rol } : {}) },
    body: cuerpo === undefined ? undefined : typeof cuerpo === "string" ? cuerpo : JSON.stringify(cuerpo),
  });
}
const BARBERO = { id: barbero.id, rol: "BARBERO" };
const CLIENTE = { id: cliente.id, rol: "CLIENTE" };
const ADMIN = { id: 9, rol: "ADMINISTRADOR" };

describe("Bandeja del usuario autenticado", () => {
  it("401 sin sesión", async () => {
    expect((await h.listarMias(pedir("GET", null))).status).toBe(401);
  });

  it("cada usuario recibe solo lo suyo, con el contador", async () => {
    const r = await (await h.listarMias(pedir("GET", BARBERO))).json();
    expect(r.items).toHaveLength(1);
    expect(r.items[0].tipo).toBe("NUEVA_RESERVA");
    expect(r.noLeidas).toBe(1);
    expect((await (await h.listarMias(pedir("GET", CLIENTE))).json()).items[0].tipo).toBe("CONFIRMACION");
  });

  it("el barbero no ve el teléfono ni el correo del cliente (R-N11)", async () => {
    const texto = JSON.stringify(await (await h.listarMias(pedir("GET", BARBERO))).json());
    expect(texto).not.toContain("juan@test.com");
  });

  it("marcar como leída: 200 en la propia, 403 en la ajena, 404 si no existe o el id es inválido", async () => {
    const { items } = await (await h.listarMias(pedir("GET", BARBERO))).json();
    expect((await h.marcarLeida(pedir("PATCH", CLIENTE), ctx(items[0].id))).status).toBe(403);
    expect((await h.marcarLeida(pedir("PATCH", BARBERO), ctx(items[0].id))).status).toBe(200);
    expect((await h.marcarLeida(pedir("PATCH", BARBERO), ctx(999))).status).toBe(404);
    expect((await h.marcarLeida(pedir("PATCH", BARBERO), ctx("abc"))).status).toBe(404);
    expect((await (await h.listarMias(pedir("GET", BARBERO))).json()).noLeidas).toBe(0);
  });

  it("marcar todas como leídas", async () => {
    const r = await h.marcarTodasLeidas(pedir("PATCH", CLIENTE));
    expect(r.status).toBe(200);
    expect((await (await h.listarMias(pedir("GET", CLIENTE))).json()).noLeidas).toBe(0);
  });
});

describe("Configuración (solo administrador)", () => {
  it("403 para barbero y cliente", async () => {
    expect((await h.obtenerConfiguracion(pedir("GET", BARBERO))).status).toBe(403);
    expect((await h.actualizarConfiguracion(pedir("PUT", CLIENTE, { anticipacionHoras: 1 }))).status).toBe(403);
  });

  it("el administrador consulta y cambia la anticipación", async () => {
    expect(await (await h.obtenerConfiguracion(pedir("GET", ADMIN))).json()).toEqual({ anticipacionHoras: 2 });
    const r = await h.actualizarConfiguracion(pedir("PUT", ADMIN, { anticipacionHoras: 1 }));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ anticipacionHoras: 1 });
  });

  it("400 con un valor fuera de lo permitido o JSON inválido", async () => {
    const r = await h.actualizarConfiguracion(pedir("PUT", ADMIN, { anticipacionHoras: 5 }));
    expect(r.status).toBe(400);
    expect((await r.json()).detalles[0].campo).toBe("anticipacionHoras");
    expect((await h.actualizarConfiguracion(pedir("PUT", ADMIN, "{roto"))).status).toBe(400);
  });
});

describe("Historial y procesamiento manual (solo administrador)", () => {
  it("403 para no administradores", async () => {
    expect((await h.historial(pedir("GET", BARBERO))).status).toBe(403);
    expect((await h.procesar(pedir("POST", CLIENTE))).status).toBe(403);
  });

  it("el administrador ve el historial con filtros", async () => {
    const r = await h.historial(pedir("GET", ADMIN, undefined, `${url}?estado=ENVIADO`));
    expect(r.status).toBe(200);
    expect((await r.json()).items).toHaveLength(2);
    expect((await h.historial(pedir("GET", ADMIN, undefined, `${url}?estado=XX`))).status).toBe(400);
  });

  it("el administrador puede ejecutar recordatorios manualmente", async () => {
    const r = await h.procesar(pedir("POST", ADMIN));
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ enviados: 0, reintentados: 0, exitosos: 0 });
  });
});
