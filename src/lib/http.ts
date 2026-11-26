import { ZodError } from "zod";
import { ErrorNegocio } from "./errores";

/** Traduce errores a respuestas HTTP con un formato uniforme. */
export async function responder(fn: () => Promise<Response>): Promise<Response> {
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
      return Response.json({ error: e.codigo, mensaje: e.message, detalles: e.detalles }, { status: e.status });
    }
    console.error(e);
    return Response.json({ error: "ERROR_INTERNO", mensaje: "Ocurrió un error inesperado" }, { status: 500 });
  }
}

export async function leerJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    throw new ErrorNegocio(400, "JSON_INVALIDO", "El cuerpo de la petición no es un JSON válido");
  }
}

export function leerId(valor: string, codigo = "NOTIFICACION_NO_ENCONTRADA"): number {
  const id = Number(valor);
  if (!Number.isInteger(id) || id <= 0) throw new ErrorNegocio(404, codigo, "El recurso no existe");
  return id;
}
