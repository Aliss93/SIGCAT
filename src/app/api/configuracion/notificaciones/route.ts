import { crearHandlers } from "@/modules/notificaciones/handlers";
import { servicioNotificaciones } from "@/modules/notificaciones";

export const dynamic = "force-dynamic";
const h = crearHandlers(servicioNotificaciones);
export const GET = h.obtenerConfiguracion; // dcu13
export const PUT = h.actualizarConfiguracion; // dcu13
