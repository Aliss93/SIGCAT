import { ZodError } from "zod";
import { exigirAdministrador } from "@/lib/auth";
import { ErrorNegocio } from "./errores";
import type { ServicioSucursales } from "./servicio";

type Contexto = { params: { id: string } };

/** Traduce errores a respuestas HTTP con un formato uniforme. */
async function responder(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof ZodError) {
      return Response.json(
        {
          error: "VALIDACION",
          mensaje: "Hay datos inválidos o incompletos",
          detalles: e.issues.map((i) => ({ campo: i.path.join("."), mensaje: i.message })),
        },
        { status: 400 },
      );
    }
    if (e instanceof ErrorNegocio) {
      return Response.json(
        { error: e.codigo, mensaje: e.message, detalles: e.detalles },
        { status: e.status },
      );
    }
    console.error(e);
    return Response.json(
      { error: "ERROR_INTERNO", mensaje: "Ocurrió un error inesperado" },
      { status: 500 },
    );
  }
}

async function leerJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ErrorNegocio(400, "JSON_INVALIDO", "El cuerpo de la petición no es un JSON válido");
  }
}

function leerId(ctx: Contexto): number {
  const id = Number(ctx.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new ErrorNegocio(404, "SUCURSAL_NO_ENCONTRADA", "La sucursal no existe");
  }
  return id;
}

/** Crea los manejadores de las rutas. Recibe el servicio para poder probarlos con datos falsos. */
export function crearHandlers(servicio: ServicioSucursales) {
  return {
    listar: (req: Request) =>
      responder(async () => {
        exigirAdministrador(req);
        const q = new URL(req.url).searchParams;
        const filtros = {
          nombre: q.get("nombre") || undefined,
          ciudad: q.get("ciudad") || undefined,
          estado: q.get("estado") || undefined,
        };
        return Response.json(await servicio.listar(filtros));
      }),

    registrar: (req: Request) =>
      responder(async () => {
        exigirAdministrador(req);
        const creada = await servicio.registrar(await leerJson(req));
        return Response.json(creada, { status: 201 });
      }),

    detalle: (req: Request, ctx: Contexto) =>
      responder(async () => {
        exigirAdministrador(req);
        return Response.json(await servicio.detalle(leerId(ctx)));
      }),

    actualizar: (req: Request, ctx: Contexto) =>
      responder(async () => {
        exigirAdministrador(req);
        return Response.json(await servicio.actualizar(leerId(ctx), await leerJson(req)));
      }),

    cambiarEstado: (req: Request, ctx: Contexto) =>
      responder(async () => {
        exigirAdministrador(req);
        return Response.json(await servicio.cambiarEstado(leerId(ctx), await leerJson(req)));
      }),

    obtenerHorario: (req: Request, ctx: Contexto) =>
      responder(async () => {
        exigirAdministrador(req);
        return Response.json(await servicio.obtenerHorario(leerId(ctx)));
      }),

    definirHorario: (req: Request, ctx: Contexto) =>
      responder(async () => {
        exigirAdministrador(req);
        return Response.json(await servicio.definirHorario(leerId(ctx), await leerJson(req)));
      }),
  };
}
