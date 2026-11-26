import { prisma } from "@/lib/prisma";
import { responder, leerJson } from "@/lib/http";
import { ErrorNegocio } from "@/lib/errores";
import { servicioNotificaciones as servicio } from "@/modules/notificaciones";

export const dynamic = "force-dynamic";

const USUARIOS_LOGIN = [
  { nombre: "Administrador El Catrín", email: "admin@catrin.bo", rol: "ADMINISTRADOR" as const, telefono: null },
  { nombre: "Carlos Méndez (Barbero)", email: "barbero@catrin.bo", rol: "BARBERO" as const, telefono: "71111111" },
  { nombre: "Luis Rojas (Cliente)", email: "cliente@catrin.bo", rol: "CLIENTE" as const, telefono: "70012345" },
];

async function asegurarUsuariosLogin() {
  for (const u of USUARIOS_LOGIN) {
    await prisma.usuario.upsert({
      where: { email: u.email },
      update: {},
      create: u,
    });
  }
  const cliente = await prisma.usuario.findUniqueOrThrow({ where: { email: "cliente@catrin.bo" } });
  const barbero = await prisma.usuario.findUniqueOrThrow({ where: { email: "barbero@catrin.bo" } });
  return { cliente, barbero };
}

/**
 * SOLO DESARROLLO. Simula lo que hará el módulo de Reservas para poder
 * probar las notificaciones sin ese módulo. Se desactiva con PERMITIR_AUTH_DE_PRUEBA="false".
 */
export async function POST(req: Request) {
  return responder(async () => {
    if (process.env.PERMITIR_AUTH_DE_PRUEBA !== "true") throw new ErrorNegocio(404, "NO_DISPONIBLE", "No disponible");
    const { accion, inicioEnMinutos = 180, creadaHaceMinutos = 0 } = (await leerJson(req)) as {
      accion: string;
      inicioEnMinutos?: number;
      creadaHaceMinutos?: number;
    };
    const ahora = Date.now();

    if (accion === "sembrar") {
      await asegurarUsuariosLogin();
      return Response.json({
        mensaje: "Usuarios de prueba sincronizados (admin@catrin.bo, barbero@catrin.bo, cliente@catrin.bo)",
      });
    }

    if (accion === "recordatorios") {
      const r = await servicio.procesarRecordatorios();
      const t = await servicio.reintentarFallidos();
      return Response.json({ ...r, ...t });
    }

    if (accion === "reservar") {
      const { cliente, barbero } = await asegurarUsuariosLogin();
      const reserva = await prisma.reserva.create({
        data: {
          clienteId: cliente.id,
          barberoId: barbero.id,
          servicio: "Corte clásico",
          sucursal: "Sopocachi",
          inicio: new Date(ahora + inicioEnMinutos * 60_000),
          creadaEn: new Date(ahora - creadaHaceMinutos * 60_000),
        },
      });
      const r =
        creadaHaceMinutos > 0
          ? { creadas: 0 }
          : await servicio.notificarEvento({ tipo: "RESERVA_CREADA", reservaId: reserva.id });
      return Response.json({
        reservaId: reserva.id,
        cliente: cliente.email,
        barbero: barbero.email,
        ...r,
      });
    }

    const ultima = await prisma.reserva.findFirst({ where: { estado: "CONFIRMADA" }, orderBy: { id: "desc" } });
    if (!ultima) throw new ErrorNegocio(400, "SIN_RESERVAS", "No hay reservas confirmadas. Crea una primero");

    if (accion === "cancelar") {
      await prisma.reserva.update({ where: { id: ultima.id }, data: { estado: "CANCELADA" } });
      return Response.json({
        reservaId: ultima.id,
        ...(await servicio.notificarEvento({ tipo: "RESERVA_CANCELADA", reservaId: ultima.id })),
      });
    }

    if (accion === "reprogramar") {
      await prisma.reserva.update({
        where: { id: ultima.id },
        data: { inicio: new Date(ultima.inicio.getTime() + 24 * 3_600_000) },
      });
      return Response.json({
        reservaId: ultima.id,
        ...(await servicio.notificarEvento({ tipo: "RESERVA_REPROGRAMADA", reservaId: ultima.id })),
      });
    }

    throw new ErrorNegocio(400, "ACCION_DESCONOCIDA", "Acción no reconocida");
  });
}