import { crearHandlers } from "@/modules/sucursales/handlers";
import { servicioSucursales } from "@/modules/sucursales";

export const dynamic = "force-dynamic";
const h = crearHandlers(servicioSucursales);

export const GET = h.detalle; // dcu07 · ver detalle
export const PUT = h.actualizar; // dcu04 · actualizar datos
