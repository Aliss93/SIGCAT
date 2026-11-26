import { ErrorNegocio } from "@/lib/errores";
import { configuracionSchema, eventoSchema, filtrosHistorialSchema } from "./schemas";
import {
  mensajeCancelada,
  mensajeConfirmacion,
  mensajeNuevaReserva,
  mensajeRecordatorio,
  mensajeReprogramada,
  type Mensaje,
} from "./mensajes";
import type {
  EmisorTiempoReal,
  FuenteReservas,
  Mensajero,
  Notificacion,
  NotificacionDto,
  Persona,
  RepositorioNotificaciones,
  ReservaInfo,
} from "./tipos";

const HORA_MS = 3_600_000;

export function aDto(n: Notificacion): NotificacionDto {
  return {
    id: n.id,
    tipo: n.tipo,
    titulo: n.titulo,
    mensaje: n.mensaje,
    reservaId: n.reservaId,
    leida: n.leida,
    creadaEn: n.creadaEn,
  };
}

export interface Dependencias {
  repo: RepositorioNotificaciones;
  fuente: FuenteReservas;
  mensajero: Mensajero;
  emisor: EmisorTiempoReal;
  /** Reloj inyectable (permite probar los recordatorios sin esperar). */
  ahora?: () => Date;
  /** Máximo de intentos de envío de correo (R-N9). */
  maxIntentos?: number;
}

/** Lógica de negocio del módulo. No depende de Prisma, Next.js ni Socket.IO. */
export function crearServicioNotificaciones(deps: Dependencias) {
  const { repo, fuente, mensajero, emisor } = deps;
  const ahora = deps.ahora ?? (() => new Date());
  const maxIntentos = deps.maxIntentos ?? 3;

  /** Envía por correo y actualiza el estado. Nunca lanza error. */
  async function enviarCorreo(n: Notificacion, destinatario: Persona): Promise<void> {
    if (!destinatario.email) {
      await repo.actualizarCorreo(n.id, { estadoCorreo: "NO_APLICA", intentosCorreo: n.intentosCorreo, ultimoError: null });
      return;
    }
    try {
      await mensajero.enviar({ para: destinatario.email, asunto: n.titulo, texto: n.mensaje });
      await repo.actualizarCorreo(n.id, { estadoCorreo: "ENVIADO", intentosCorreo: n.intentosCorreo + 1, ultimoError: null });
    } catch (e) {
      // R-N9 · Se registra el fallo para poder reintentar después.
      await repo.actualizarCorreo(n.id, {
        estadoCorreo: "FALLIDO",
        intentosCorreo: n.intentosCorreo + 1,
        ultimoError: e instanceof Error ? e.message.slice(0, 500) : "Error desconocido",
      });
    }
  }

  /** R-N6 · Canal interno (tiempo real + bandeja) y correo electrónico. */
  async function entregar(n: Notificacion, destinatario: Persona): Promise<void> {
    try {
      emisor.emitirA(destinatario.id, aDto(n));
    } catch {
      // Si el tiempo real falla, la notificación igual queda en la bandeja.
    }
    if (n.estadoCorreo === "PENDIENTE") await enviarCorreo(n, destinatario);
  }

  async function crearYEntregar(
    destinatario: Persona,
    mensaje: Mensaje,
    clave: string,
    reservaId: number,
  ): Promise<Notificacion | null> {
    const creada = await repo.crearSiNoExiste({
      destinatarioId: destinatario.id,
      tipo: mensaje.tipo,
      titulo: mensaje.titulo,
      mensaje: mensaje.mensaje,
      reservaId,
      clave,
      estadoCorreo: destinatario.email ? "PENDIENTE" : "NO_APLICA",
    });
    if (!creada) return null; // R-N10 · ya existía: no se duplica
    await entregar(creada, destinatario);
    return creada;
  }

  async function obtenerReservaOError(id: number): Promise<ReservaInfo> {
    const r = await fuente.obtenerReserva(id);
    if (!r) throw new ErrorNegocio(404, "RESERVA_NO_ENCONTRADA", "La reserva no existe");
    return r;
  }

  return {
    /**
     * Punto de entrada para el módulo de Reservas (dcu09 confirmación y dcu11 aviso al barbero).
     * Llámalo SIN await para no retrasar la respuesta de la reserva:
     *   void servicioNotificaciones.notificarEvento({ tipo: "RESERVA_CREADA", reservaId }).catch(console.error)
     */
    async notificarEvento(entrada: unknown): Promise<{ creadas: number }> {
      const evento = eventoSchema.parse(entrada);
      const r = await obtenerReservaOError(evento.reservaId);
      const inicioIso = r.inicio.toISOString();
      const resultados: (Notificacion | null)[] = [];

      switch (evento.tipo) {
        case "RESERVA_CREADA":
          resultados.push(await crearYEntregar(r.cliente, mensajeConfirmacion(r), `confirmacion:${r.id}`, r.id)); // R-N3
          resultados.push(await crearYEntregar(r.barbero, mensajeNuevaReserva(r), `nueva:${r.id}`, r.id)); // R-N1
          break;
        case "RESERVA_CANCELADA":
          resultados.push(await crearYEntregar(r.barbero, mensajeCancelada(r), `cancelada:${r.id}`, r.id)); // R-N4
          break;
        case "RESERVA_REPROGRAMADA":
          resultados.push(
            await crearYEntregar(r.barbero, mensajeReprogramada(r), `reprogramada:${r.id}:${inicioIso}`, r.id), // R-N4
          );
          break;
      }
      return { creadas: resultados.filter(Boolean).length };
    },

    /**
     * dcu10 · R-N2 · Envía los recordatorios que correspondan. Lo ejecuta el temporizador cada minuto.
     * Solo recuerda reservas confirmadas que empiezan dentro de la anticipación configurada
     * y que no fueron creadas dentro de esa misma ventana (solo reciben la confirmación).
     */
    async procesarRecordatorios(): Promise<{ enviados: number }> {
      const horas = await repo.obtenerAnticipacionHoras();
      const desde = ahora();
      const hasta = new Date(desde.getTime() + horas * HORA_MS);
      const reservas = await fuente.reservasConfirmadasEntre(desde, hasta);
      let enviados = 0;
      for (const r of reservas) {
        if (r.estado !== "CONFIRMADA") continue;
        const limiteCreacion = r.inicio.getTime() - horas * HORA_MS;
        if (r.creadaEn.getTime() > limiteCreacion) continue; // creada con poco tiempo: sin recordatorio
        const clave = `recordatorio:${r.id}:${r.inicio.toISOString()}`; // si se reprograma, recibe uno nuevo
        const creada = await crearYEntregar(r.cliente, mensajeRecordatorio(r), clave, r.id);
        if (creada) enviados++;
      }
      return { enviados };
    },

    /** R-N9 · Reintenta los correos fallidos (hasta el máximo de intentos). */
    async reintentarFallidos(): Promise<{ reintentados: number; exitosos: number }> {
      const pendientes = await repo.listarFallidosReintentables(maxIntentos);
      let exitosos = 0;
      for (const n of pendientes) {
        const persona = await fuente.obtenerPersona(n.destinatarioId);
        if (!persona) continue;
        await enviarCorreo(n, persona);
        const actual = await repo.buscarPorId(n.id);
        if (actual?.estadoCorreo === "ENVIADO") exitosos++;
      }
      return { reintentados: pendientes.length, exitosos };
    },

    /** dcu12 · Bandeja de notificaciones del usuario (R-N7). */
    async listarMias(usuarioId: number, soloNoLeidas = false) {
      const items = await repo.listarPorDestinatario(usuarioId, soloNoLeidas);
      return { items: items.map(aDto), noLeidas: await repo.contarNoLeidas(usuarioId) };
    },

    /** Marca una notificación como leída. Un usuario solo puede tocar las suyas. */
    async marcarLeida(usuarioId: number, id: number): Promise<NotificacionDto> {
      const n = await repo.buscarPorId(id);
      if (!n) throw new ErrorNegocio(404, "NOTIFICACION_NO_ENCONTRADA", "La notificación no existe");
      if (n.destinatarioId !== usuarioId) {
        throw new ErrorNegocio(403, "ACCESO_DENEGADO", "No puede acceder a notificaciones de otro usuario");
      }
      return aDto(n.leida ? n : await repo.marcarLeida(id));
    },

    async marcarTodasLeidas(usuarioId: number): Promise<{ actualizadas: number }> {
      return { actualizadas: await repo.marcarTodasLeidas(usuarioId) };
    },

    /** dcu13 · Configurar la anticipación del recordatorio (R-N5). */
    async obtenerConfiguracion(): Promise<{ anticipacionHoras: number }> {
      return { anticipacionHoras: await repo.obtenerAnticipacionHoras() };
    },

    async actualizarConfiguracion(entrada: unknown): Promise<{ anticipacionHoras: number }> {
      const { anticipacionHoras } = configuracionSchema.parse(entrada);
      return { anticipacionHoras: await repo.guardarAnticipacionHoras(anticipacionHoras) };
    },

    /** R-N8 · Historial para el administrador, con el estado de envío de cada correo. */
    async historial(entrada: unknown = {}) {
      const filtros = filtrosHistorialSchema.parse(entrada);
      const filas = await repo.historial(filtros);
      const nombres = new Map<number, string>();
      for (const f of filas) {
        if (!nombres.has(f.destinatarioId)) {
          nombres.set(f.destinatarioId, (await fuente.obtenerPersona(f.destinatarioId))?.nombre ?? `Usuario ${f.destinatarioId}`);
        }
      }
      return {
        items: filas.map((f) => ({
          id: f.id,
          destinatario: nombres.get(f.destinatarioId),
          tipo: f.tipo,
          titulo: f.titulo,
          estadoCorreo: f.estadoCorreo,
          intentosCorreo: f.intentosCorreo,
          ultimoError: f.ultimoError,
          leida: f.leida,
          creadaEn: f.creadaEn,
        })),
      };
    },
  };
}

export type ServicioNotificaciones = ReturnType<typeof crearServicioNotificaciones>;
