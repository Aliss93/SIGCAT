import { Prisma, type PrismaClient } from "@prisma/client";
import type {
  EstadoCorreo,
  FiltrosHistorial,
  Notificacion,
  NuevaNotificacion,
  RepositorioNotificaciones,
} from "./tipos";

const ID_CONFIG = 1;

/** Implementación del repositorio con Prisma + PostgreSQL. */
export class RepositorioPrisma implements RepositorioNotificaciones {
  constructor(private readonly prisma: PrismaClient) {}

  async crearSiNoExiste(datos: NuevaNotificacion): Promise<Notificacion | null> {
    try {
      return await this.prisma.notificacion.create({ data: datos });
    } catch (e) {
      // P2002 = la clave única ya existe: es un duplicado (R-N10), no un error.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return null;
      throw e;
    }
  }

  buscarPorId(id: number): Promise<Notificacion | null> {
    return this.prisma.notificacion.findUnique({ where: { id } });
  }

  listarPorDestinatario(usuarioId: number, soloNoLeidas: boolean): Promise<Notificacion[]> {
    return this.prisma.notificacion.findMany({
      where: { destinatarioId: usuarioId, ...(soloNoLeidas ? { leida: false } : {}) },
      orderBy: [{ creadaEn: "desc" }, { id: "desc" }],
      take: 100,
    });
  }

  contarNoLeidas(usuarioId: number): Promise<number> {
    return this.prisma.notificacion.count({ where: { destinatarioId: usuarioId, leida: false } });
  }

  marcarLeida(id: number): Promise<Notificacion> {
    return this.prisma.notificacion.update({ where: { id }, data: { leida: true, leidaEn: new Date() } });
  }

  async marcarTodasLeidas(usuarioId: number): Promise<number> {
    const r = await this.prisma.notificacion.updateMany({
      where: { destinatarioId: usuarioId, leida: false },
      data: { leida: true, leidaEn: new Date() },
    });
    return r.count;
  }

  async actualizarCorreo(
    id: number,
    datos: { estadoCorreo: EstadoCorreo; intentosCorreo: number; ultimoError: string | null },
  ): Promise<void> {
    await this.prisma.notificacion.update({ where: { id }, data: datos });
  }

  listarFallidosReintentables(maxIntentos: number): Promise<Notificacion[]> {
    return this.prisma.notificacion.findMany({
      where: { estadoCorreo: "FALLIDO", intentosCorreo: { lt: maxIntentos } },
      orderBy: { id: "asc" },
      take: 100,
    });
  }

  historial(filtros: FiltrosHistorial): Promise<Notificacion[]> {
    return this.prisma.notificacion.findMany({
      where: {
        ...(filtros.estado ? { estadoCorreo: filtros.estado } : {}),
        ...(filtros.tipo ? { tipo: filtros.tipo } : {}),
      },
      orderBy: [{ creadaEn: "desc" }, { id: "desc" }],
      take: filtros.limite,
    });
  }

  async obtenerAnticipacionHoras(): Promise<number> {
    const c = await this.prisma.configuracionNotificaciones.findUnique({ where: { id: ID_CONFIG } });
    return c?.anticipacionHoras ?? 2; // valor por defecto: 2 horas
  }

  async guardarAnticipacionHoras(horas: number): Promise<number> {
    const c = await this.prisma.configuracionNotificaciones.upsert({
      where: { id: ID_CONFIG },
      update: { anticipacionHoras: horas },
      create: { id: ID_CONFIG, anticipacionHoras: horas },
    });
    return c.anticipacionHoras;
  }
}
