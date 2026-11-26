import { Prisma, type PrismaClient } from "@prisma/client";
import { ErrorNegocio } from "./errores";
import type { DatosSucursal, FiltrosSucursal } from "./schemas";
import type { Estado, HorarioDia, RepositorioSucursales, Sucursal } from "./tipos";

/** Implementación del repositorio con Prisma + PostgreSQL. */
export class RepositorioPrisma implements RepositorioSucursales {
  constructor(private readonly prisma: PrismaClient) {}

  buscarPorId(id: number): Promise<Sucursal | null> {
    return this.prisma.sucursal.findUnique({ where: { id } });
  }

  buscarPorNombre(nombre: string): Promise<Sucursal | null> {
    return this.prisma.sucursal.findFirst({
      where: { nombre: { equals: nombre, mode: "insensitive" } },
    });
  }

  async crear(datos: DatosSucursal): Promise<Sucursal> {
    try {
      return await this.prisma.sucursal.create({ data: datos });
    } catch (e) {
      throw traducir(e);
    }
  }

  async actualizar(id: number, datos: DatosSucursal): Promise<Sucursal> {
    try {
      return await this.prisma.sucursal.update({ where: { id }, data: datos });
    } catch (e) {
      throw traducir(e);
    }
  }

  cambiarEstado(id: number, estado: Estado): Promise<Sucursal> {
    return this.prisma.sucursal.update({ where: { id }, data: { estado } });
  }

  listar(filtros: FiltrosSucursal): Promise<Sucursal[]> {
    return this.prisma.sucursal.findMany({
      where: {
        ...(filtros.nombre ? { nombre: { contains: filtros.nombre, mode: "insensitive" } } : {}),
        ...(filtros.ciudad ? { ciudad: { equals: filtros.ciudad, mode: "insensitive" } } : {}),
        ...(filtros.estado ? { estado: filtros.estado } : {}),
      },
      orderBy: { nombre: "asc" },
    });
  }

  async obtenerHorarios(id: number): Promise<HorarioDia[]> {
    const filas = await this.prisma.horarioSucursal.findMany({
      where: { sucursalId: id },
      orderBy: { diaSemana: "asc" },
    });
    return filas.map((f: HorarioDia) => ({
      diaSemana: f.diaSemana,
      sinAtencion: f.sinAtencion,
      apertura: f.apertura,
      cierre: f.cierre,
    }));
  }

  async reemplazarHorarios(id: number, dias: HorarioDia[]): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.horarioSucursal.deleteMany({ where: { sucursalId: id } }),
      this.prisma.horarioSucursal.createMany({
        data: dias.map((d) => ({ sucursalId: id, ...d })),
      }),
    ]);
  }
}

/** Si dos peticiones simultáneas crean el mismo nombre, la restricción única de la BD lo detecta. */
function traducir(e: unknown): unknown {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    return new ErrorNegocio(
      409,
      "SUCURSAL_DUPLICADA",
      "Ya existe una sucursal con ese nombre. Verifique la información.",
    );
  }
  return e;
}
