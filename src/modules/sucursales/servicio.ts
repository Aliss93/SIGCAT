import {
  estadoSchema,
  filtrosSchema,
  horarioSchema,
  sucursalSchema,
} from "./schemas";
import { ErrorNegocio } from "./errores";
import type {
  HorarioDia,
  HorarioEfectivo,
  RepositorioSucursales,
  Sucursal,
} from "./tipos";

export type SucursalDetalle = Sucursal & { horario: HorarioEfectivo };

/** Lógica de negocio del módulo. No depende de Prisma ni de Next.js. */
export function crearServicioSucursales(repo: RepositorioSucursales) {
  async function obtenerExistente(id: number): Promise<Sucursal> {
    const sucursal = await repo.buscarPorId(id);
    if (!sucursal) {
      throw new ErrorNegocio(404, "SUCURSAL_NO_ENCONTRADA", "La sucursal no existe");
    }
    return sucursal;
  }

  async function calcularHorario(sucursal: Sucursal): Promise<HorarioEfectivo> {
    const filas = await repo.obtenerHorarios(sucursal.id);
    if (filas.length === 0) {
      // Flujo alterno 3 de dcu08: sin horario por día, se usa el general.
      const dias: HorarioDia[] = Array.from({ length: 7 }, (_, d) => ({
        diaSemana: d,
        sinAtencion: false,
        apertura: sucursal.horaApertura,
        cierre: sucursal.horaCierre,
      }));
      return { origen: "GENERAL", dias };
    }
    return { origen: "POR_DIA", dias: [...filas].sort((a, b) => a.diaSemana - b.diaSemana) };
  }

  async function verificarDuplicado(nombre: string, excluirId?: number) {
    const existente = await repo.buscarPorNombre(nombre);
    if (existente && existente.id !== excluirId) {
      throw new ErrorNegocio(
        409,
        "SUCURSAL_DUPLICADA",
        "Ya existe una sucursal con ese nombre. Verifique la información.",
      );
    }
  }

  return {
    /** dcu03 · Registrar sucursal (incluye ciudad, teléfono y horario general). */
    async registrar(entrada: unknown): Promise<Sucursal> {
      const datos = sucursalSchema.parse(entrada);
      await verificarDuplicado(datos.nombre);
      return repo.crear(datos);
    },

    /** dcu04 · Actualizar datos de la sucursal. */
    async actualizar(id: number, entrada: unknown): Promise<Sucursal> {
      await obtenerExistente(id);
      const datos = sucursalSchema.parse(entrada);
      await verificarDuplicado(datos.nombre, id);
      return repo.actualizar(id, datos);
    },

    /** dcu05 · Listado de sucursales con filtros por nombre, ciudad y estado. */
    async listar(entrada: unknown = {}): Promise<{ items: Sucursal[]; total: number }> {
      const filtros = filtrosSchema.parse(entrada);
      const items = await repo.listar(filtros);
      return { items, total: items.length };
    },

    /** dcu07 · Ver detalle de la sucursal con su horario. */
    async detalle(id: number): Promise<SucursalDetalle> {
      const sucursal = await obtenerExistente(id);
      return { ...sucursal, horario: await calcularHorario(sucursal) };
    },

    /** dcu06 · Activar o inactivar (las sucursales nunca se eliminan). */
    async cambiarEstado(id: number, entrada: unknown): Promise<Sucursal> {
      const { estado } = estadoSchema.parse(entrada);
      const sucursal = await obtenerExistente(id);
      if (sucursal.estado === estado) {
        throw new ErrorNegocio(
          409,
          "MISMO_ESTADO",
          `La sucursal ya está ${estado === "ACTIVA" ? "activa" : "inactiva"}`,
        );
      }
      return repo.cambiarEstado(id, estado);
    },

    /** dcu08 · Consultar el horario vigente. */
    async obtenerHorario(id: number): Promise<HorarioEfectivo> {
      return calcularHorario(await obtenerExistente(id));
    },

    /** dcu08 · Definir el horario de atención por día de la semana. */
    async definirHorario(id: number, entrada: unknown): Promise<HorarioEfectivo> {
      const sucursal = await obtenerExistente(id);
      const { dias } = horarioSchema.parse(entrada);
      await repo.reemplazarHorarios(
        id,
        dias.map((d) => ({
          diaSemana: d.diaSemana,
          sinAtencion: d.sinAtencion,
          apertura: d.sinAtencion ? null : d.apertura ?? null,
          cierre: d.sinAtencion ? null : d.cierre ?? null,
        })),
      );
      return calcularHorario(sucursal);
    },
  };
}

export type ServicioSucursales = ReturnType<typeof crearServicioSucursales>;
