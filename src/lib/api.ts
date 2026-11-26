export interface ErrorApi {
  error: string;
  mensaje: string;
  detalles?: { campo: string; mensaje: string }[];
}
export interface Respuesta<T> {
  ok: boolean;
  status: number;
  datos?: T;
  error?: ErrorApi;
}

export interface SesionPrueba {
  usuarioId: number;
  rol: "ADMINISTRADOR" | "BARBERO" | "CLIENTE";
  nombre: string;
}

const CLAVE = "sigcat_sesion_prueba";
const EVENTO = "sigcat:sesion";

/** SOLO DESARROLLO: sesión simulada guardada en el navegador. Con el login real, se elimina. */
export function leerSesionPrueba(): SesionPrueba | null {
  if (typeof window === "undefined") return null;
  try {
    return JSON.parse(window.localStorage.getItem(CLAVE) ?? "null");
  } catch {
    return null;
  }
}

export function guardarSesionPrueba(s: SesionPrueba | null) {
  if (s) window.localStorage.setItem(CLAVE, JSON.stringify(s));
  else window.localStorage.removeItem(CLAVE);
  window.dispatchEvent(new Event(EVENTO));
}

export function alCambiarSesion(fn: () => void): () => void {
  window.addEventListener(EVENTO, fn);
  return () => window.removeEventListener(EVENTO, fn);
}

/** Llama a la API del sistema. Devuelve siempre un objeto, nunca lanza por errores HTTP. */
export async function api<T>(url: string, opciones: RequestInit = {}): Promise<Respuesta<T>> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  const sesion = leerSesionPrueba();
  if (sesion) {
    // SOLO DESARROLLO. Con el login real el navegador envía la cookie de sesión.
    headers["x-usuario-id"] = String(sesion.usuarioId);
    headers["x-rol"] = sesion.rol;
  }
  try {
    const res = await fetch(url, { ...opciones, headers: { ...headers, ...(opciones.headers as object) } });
    const cuerpo = await res.json().catch(() => undefined);
    return res.ok
      ? { ok: true, status: res.status, datos: cuerpo as T }
      : { ok: false, status: res.status, error: cuerpo as ErrorApi };
  } catch {
    return { ok: false, status: 0, error: { error: "SIN_CONEXION", mensaje: "No se pudo conectar con el servidor" } };
  }
}
