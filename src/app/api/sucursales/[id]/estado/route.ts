import { crearHandlers } from "@/modules/sucursales/handlers";
import { servicioSucursales } from "@/modules/sucursales";

export const dynamic = "force-dynamic";
const h = crearHandlers(servicioSucursales);

export const PATCH = h.cambiarEstado; // dcu06 · cambiar estado
