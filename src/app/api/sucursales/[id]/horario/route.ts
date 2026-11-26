import { crearHandlers } from "@/modules/sucursales/handlers";
import { servicioSucursales } from "@/modules/sucursales";

export const dynamic = "force-dynamic";
const h = crearHandlers(servicioSucursales);

export const GET = h.obtenerHorario; // dcu08 · consultar horario
export const PUT = h.definirHorario; // dcu08 · definir horario por día
