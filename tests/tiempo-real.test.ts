import { createServer, type Server as HttpServer } from "node:http";
import type { AddressInfo } from "node:net";
import { Server } from "socket.io";
import { io as conectar, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sesionDesdeHandshake } from "@/lib/auth";
import { EVENTO_NUEVA, configurarSocketIO, crearEmisorSocketIO } from "@/modules/notificaciones/tiempo-real";
import type { NotificacionDto } from "@/modules/notificaciones/tipos";

let http: HttpServer;
let io: Server;
let url: string;
const abiertos: Socket[] = [];

beforeAll(async () => {
  process.env.PERMITIR_AUTH_DE_PRUEBA = "true";
  http = createServer();
  io = new Server(http);
  configurarSocketIO(io, sesionDesdeHandshake);
  await new Promise<void>((ok) => http.listen(0, ok));
  url = `http://localhost:${(http.address() as AddressInfo).port}`;
});

afterAll(async () => {
  abiertos.forEach((s) => s.close());
  await io.close();
});

function cliente(auth: Record<string, unknown>) {
  const s = conectar(url, { auth, transports: ["websocket"], reconnection: false });
  abiertos.push(s);
  return s;
}
const esperar = <T>(s: Socket, evento: string) => new Promise<T>((ok) => s.once(evento, ok));
const conectado = (s: Socket) => new Promise<void>((ok) => s.once("connect", () => ok()));

const dto: NotificacionDto = { id: 1, tipo: "NUEVA_RESERVA", titulo: "Nueva reserva", mensaje: "Juan reservó", reservaId: 5, leida: false, creadaEn: new Date() };

describe("Tiempo real con Socket.IO (R-N1, RNF-N1)", () => {
  it("rechaza conexiones sin sesión", async () => {
    const s = cliente({});
    const error = await new Promise<Error>((ok) => s.once("connect_error", ok));
    expect(error.message).toBe("NO_AUTENTICADO");
  });

  it("el aviso llega solo a la sala del destinatario", async () => {
    const barbero = cliente({ usuarioId: 2, rol: "BARBERO" });
    const otro = cliente({ usuarioId: 3, rol: "BARBERO" });
    await Promise.all([conectado(barbero), conectado(otro)]);
    await new Promise((r) => setTimeout(r, 50)); // deja que ambos entren a su sala

    let recibioOtro = false;
    otro.on(EVENTO_NUEVA, () => (recibioOtro = true));
    const recibido = esperar<NotificacionDto>(barbero, EVENTO_NUEVA);

    crearEmisorSocketIO(() => io).emitirA(2, dto);

    expect((await recibido).titulo).toBe("Nueva reserva");
    await new Promise((r) => setTimeout(r, 100));
    expect(recibioOtro).toBe(false);
  });

  it("sin servidor de tiempo real el emisor no falla", () => {
    expect(() => crearEmisorSocketIO(() => undefined).emitirA(1, dto)).not.toThrow();
  });
});
