import { ErrorNegocio } from "./errores";

export type Rol = "ADMINISTRADOR" | "BARBERO" | "CLIENTE";
export interface Sesion {
  usuarioId: number;
  rol: Rol;
}
const ROLES: Rol[] = ["ADMINISTRADOR", "BARBERO", "CLIENTE"];

function pruebaActiva() {
  return process.env.PERMITIR_AUTH_DE_PRUEBA === "true";
}

function armar(usuarioId: unknown, rol: unknown): Sesion | null {
  const id = Number(usuarioId);
  const r = ROLES.find((x) => x === String(rol ?? "").toUpperCase());
  return Number.isInteger(id) && id > 0 && r ? { usuarioId: id, rol: r } : null;
}

/**
 * ============================================================
 *  AUTENTICACIÓN TEMPORAL (solo para desarrollar este módulo)
 * ============================================================
 * El login real (JWT) lo desarrolla el módulo de Autenticación y Roles.
 * Con PERMITIR_AUTH_DE_PRUEBA="true" la sesión se toma de las cabeceras
 * x-usuario-id y x-rol. Esto NO es seguro: es solo para desarrollar.
 *
 * CUANDO EXISTA EL LOGIN REAL: reemplaza SOLO el cuerpo de
 * obtenerSesion() y de sesionDesdeHandshake() para leer y verificar el JWT
 * y devolver { usuarioId, rol }. El resto del módulo no cambia.
 */
export function obtenerSesion(req: Request): Sesion | null {
  if (!pruebaActiva()) return null;
  return armar(req.headers.get("x-usuario-id"), req.headers.get("x-rol"));
}

/** Sesión para conexiones de Socket.IO (el cliente envía auth: { usuarioId, rol }). */
export function sesionDesdeHandshake(auth: Record<string, unknown>): Sesion | null {
  if (!pruebaActiva()) return null;
  return armar(auth?.usuarioId, auth?.rol);
}

export function exigirSesion(req: Request): Sesion {
  const s = obtenerSesion(req);
  if (!s) throw new ErrorNegocio(401, "NO_AUTENTICADO", "Debe iniciar sesión");
  return s;
}

export function exigirAdministrador(req: Request): Sesion {
  const s = exigirSesion(req);
  if (s.rol !== "ADMINISTRADOR") {
    throw new ErrorNegocio(403, "ACCESO_DENEGADO", "Solo el administrador puede realizar esta acción");
  }
  return s;
}
