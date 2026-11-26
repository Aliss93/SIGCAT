import { prisma } from "@/lib/prisma";
import { FuenteReservasPrisma } from "./fuente-reservas.prisma";
import { crearMensajeroDesdeEntorno } from "./mensajero";
import { RepositorioPrisma } from "./repositorio.prisma";
import { crearServicioNotificaciones } from "./servicio";
import { crearEmisorSocketIO } from "./tiempo-real";

/** Servicio listo para usar. Es el que debe importar el módulo de Reservas. */
export const servicioNotificaciones = crearServicioNotificaciones({
  repo: new RepositorioPrisma(prisma),
  fuente: new FuenteReservasPrisma(prisma),
  mensajero: crearMensajeroDesdeEntorno(),
  emisor: crearEmisorSocketIO(),
});
