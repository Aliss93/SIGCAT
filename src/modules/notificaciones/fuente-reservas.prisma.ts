import type { PrismaClient } from "@prisma/client";
import type { FuenteReservas, Persona, ReservaInfo } from "./tipos";

/**
 * ÚNICO archivo que conoce los modelos Reserva y Usuario del resto del sistema.
 * Si el esquema del equipo usa otros nombres, solo hay que adaptar esta clase.
 */
const incluir = { cliente: true, barbero: true } as const;

type FilaReserva = {
  id: number;
  inicio: Date;
  creadaEn: Date;
  estado: ReservaInfo["estado"];
  servicio: string;
  sucursal: string;
  cliente: { id: number; nombre: string; email: string | null };
  barbero: { id: number; nombre: string; email: string | null };
};

const persona = (u: { id: number; nombre: string; email: string | null }): Persona => ({
  id: u.id,
  nombre: u.nombre,
  email: u.email,
});

// OJO: no se copia el teléfono del cliente: este módulo nunca lo necesita (R-N11).
function aReservaInfo(r: FilaReserva): ReservaInfo {
  return {
    id: r.id,
    inicio: r.inicio,
    creadaEn: r.creadaEn,
    estado: r.estado,
    servicio: r.servicio,
    sucursal: r.sucursal,
    cliente: persona(r.cliente),
    barbero: persona(r.barbero),
  };
}

export class FuenteReservasPrisma implements FuenteReservas {
  constructor(private readonly prisma: PrismaClient) {}

  async obtenerReserva(id: number): Promise<ReservaInfo | null> {
    const r = await this.prisma.reserva.findUnique({ where: { id }, include: incluir });
    return r ? aReservaInfo(r) : null;
  }

  async reservasConfirmadasEntre(desde: Date, hasta: Date): Promise<ReservaInfo[]> {
    const filas = await this.prisma.reserva.findMany({
      where: { estado: "CONFIRMADA", inicio: { gte: desde, lte: hasta } },
      include: incluir,
      orderBy: { inicio: "asc" },
    });
    return filas.map((f: FilaReserva) => aReservaInfo(f));
  }

  async obtenerPersona(id: number): Promise<Persona | null> {
    const u = await this.prisma.usuario.findUnique({ where: { id } });
    return u ? persona(u) : null;
  }
}
