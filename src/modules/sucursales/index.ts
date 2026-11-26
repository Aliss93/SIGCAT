import { prisma } from "@/lib/prisma";
import { RepositorioPrisma } from "./repositorio.prisma";
import { crearServicioSucursales } from "./servicio";

/** Servicio listo para usar en las rutas de la API. */
export const servicioSucursales = crearServicioSucursales(new RepositorioPrisma(prisma));
