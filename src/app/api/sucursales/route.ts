import { crearHandlers } from "@/modules/sucursales/handlers";
import { servicioSucursales } from "@/modules/sucursales";

export const dynamic = "force-dynamic";
const h = crearHandlers(servicioSucursales);

export const GET = h.listar; // dcu05 · listado con filtros
export const POST = h.registrar; // dcu03 · registrar sucursal
