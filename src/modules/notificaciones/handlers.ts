import { exigirAdministrador, exigirSesion } from "@/lib/auth";
import { leerId, leerJson, responder } from "@/lib/http";
import type { ServicioNotificaciones } from "./servicio";

type Contexto = { params: { id: string } };

/** Crea los manejadores de las rutas. Recibe el servicio para poder probarlos con datos falsos. */
export function crearHandlers(servicio: ServicioNotificaciones) {
  return {
    // dcu12 · Consultar mis notificaciones
    listarMias: (req: Request) =>
      responder(async () => {
        const s = exigirSesion(req);
        const soloNoLeidas = new URL(req.url).searchParams.get("soloNoLeidas") === "true";
        return Response.json(await servicio.listarMias(s.usuarioId, soloNoLeidas));
      }),

    marcarLeida: (req: Request, ctx: Contexto) =>
      responder(async () => {
        const s = exigirSesion(req);
        return Response.json(await servicio.marcarLeida(s.usuarioId, leerId(ctx.params.id)));
      }),

    marcarTodasLeidas: (req: Request) =>
      responder(async () => {
        const s = exigirSesion(req);
        return Response.json(await servicio.marcarTodasLeidas(s.usuarioId));
      }),

    // dcu13 · Configurar anticipación del recordatorio (acceso para sesión activa / cliente)
    obtenerConfiguracion: (req: Request) =>
      responder(async () => {
        exigirSesion(req);
        return Response.json(await servicio.obtenerConfiguracion());
      }),

    actualizarConfiguracion: (req: Request) =>
      responder(async () => {
        const s = exigirSesion(req);
        if (s.rol !== "CLIENTE") {
          throw Object.assign(new Error("Solo el cliente puede configurar la anticipación de su recordatorio."), { status: 403 });
        }
        return Response.json(await servicio.actualizarConfiguracion(await leerJson(req)));
      }),

    // R-N8 · Historial con el estado de cada envío (solo administrador)
    historial: (req: Request) =>
      responder(async () => {
        exigirAdministrador(req);
        const q = new URL(req.url).searchParams;
        return Response.json(
          await servicio.historial({
            estado: q.get("estado") || undefined,
            tipo: q.get("tipo") || undefined,
            limite: q.get("limite") || undefined,
          }),
        );
      }),

    // Ejecución manual de recordatorios y reintentos
    procesar: (req: Request) =>
      responder(async () => {
        exigirAdministrador(req);
        const recordatorios = await servicio.procesarRecordatorios();
        const reintentos = await servicio.reintentarFallidos();
        return Response.json({ ...recordatorios, ...reintentos });
      }),
  };
}