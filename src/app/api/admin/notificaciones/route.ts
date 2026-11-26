import { crearHandlers } from "@/modules/notificaciones/handlers";
import { servicioNotificaciones } from "@/modules/notificaciones";

export const dynamic = "force-dynamic";
export const GET = crearHandlers(servicioNotificaciones).historial; // R-N8
