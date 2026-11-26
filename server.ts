import { createServer } from "node:http";
import next from "next";
import { Server } from "socket.io";
import cron from "node-cron";
import { sesionDesdeHandshake } from "./src/lib/auth";
import { configurarSocketIO } from "./src/modules/notificaciones/tiempo-real";
import { servicioNotificaciones } from "./src/modules/notificaciones";

/**
 * Servidor del sistema: Next.js + Socket.IO (tiempo real) + tareas programadas.
 * Se usa un servidor propio porque Socket.IO y el temporizador necesitan un proceso siempre activo
 * (por eso en Railway se despliega como servicio web continuo, no como funciones sin servidor).
 */
const dev = process.env.NODE_ENV !== "production";
const puerto = Number(process.env.PORT ?? 3000);

async function main() {
  const app = next({ dev });
  const manejar = app.getRequestHandler();
  await app.prepare();

  const httpServer = createServer((req, res) => manejar(req, res));
  const io = new Server(httpServer);
  (globalThis as { __io?: Server }).__io = io; // lo usan las rutas de Next.js para emitir avisos
  configurarSocketIO(io, sesionDesdeHandshake);

  // dcu10 · Cada minuto revisa si hay recordatorios por enviar.
  let ocupado = false;
  cron.schedule("* * * * *", async () => {
    if (ocupado) return; // evita ejecuciones superpuestas
    ocupado = true;
    try {
      const r = await servicioNotificaciones.procesarRecordatorios();
      if (r.enviados > 0) console.log(`[recordatorios] enviados: ${r.enviados}`);
    } catch (e) {
      console.error("[recordatorios] error:", e);
    } finally {
      ocupado = false;
    }
  });

  // R-N9 · Cada 5 minutos reintenta los correos fallidos.
  cron.schedule("*/5 * * * *", async () => {
    try {
      const r = await servicioNotificaciones.reintentarFallidos();
      if (r.reintentados > 0) console.log(`[reintentos] ${r.exitosos}/${r.reintentados} correos enviados`);
    } catch (e) {
      console.error("[reintentos] error:", e);
    }
  });

  httpServer.listen(puerto, () => console.log(`> SIGCAT listo en http://localhost:${puerto}`));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
