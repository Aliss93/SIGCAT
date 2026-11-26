import type { Server } from "socket.io";
import type { EmisorTiempoReal } from "./tipos";

export const EVENTO_NUEVA = "notificacion:nueva";

/** Cada usuario conectado entra a su propia sala; así solo recibe lo suyo. */
export const salaDe = (usuarioId: number) => `usuario:${usuarioId}`;

/**
 * Configura Socket.IO: valida quién se conecta y lo mete en su sala.
 * `autenticar` recibe lo que envía el cliente en `auth` y devuelve el usuario (o null).
 */
export function configurarSocketIO(
  io: Server,
  autenticar: (auth: Record<string, unknown>) => { usuarioId: number } | null,
) {
  io.use((socket, next) => {
    const sesion = autenticar(socket.handshake.auth ?? {});
    if (!sesion) return next(new Error("NO_AUTENTICADO"));
    socket.data.usuarioId = sesion.usuarioId;
    next();
  });
  io.on("connection", (socket) => {
    socket.join(salaDe(socket.data.usuarioId as number));
  });
}

/**
 * Emisor que usan los servicios. El servidor (server.ts) guarda la instancia de
 * Socket.IO en globalThis.__io para que las rutas de Next.js puedan usarla.
 * Si no hay servidor de tiempo real (por ejemplo en pruebas), no hace nada.
 */
export function crearEmisorSocketIO(obtenerIo: () => Server | undefined = () => (globalThis as { __io?: Server }).__io): EmisorTiempoReal {
  return {
    emitirA(usuarioId, notificacion) {
      obtenerIo()?.to(salaDe(usuarioId)).emit(EVENTO_NUEVA, notificacion);
    },
  };
}
