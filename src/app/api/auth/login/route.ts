import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const CUENTAS_PRUEBA = [
  { email: "admin@catrin.bo", pass: "Admin123", nombre: "Administrador El Catrín", rol: "ADMINISTRADOR" as const },
  { email: "barbero@catrin.bo", pass: "Barbero123", nombre: "Carlos Méndez (Barbero)", rol: "BARBERO" as const },
  { email: "cliente@catrin.bo", pass: "Cliente123", nombre: "Luis Rojas (Cliente)", rol: "CLIENTE" as const },
];

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const correo = String(body?.correo ?? "").trim().toLowerCase();
    const contrasena = String(body?.contrasena ?? "").trim();

    const cuenta = CUENTAS_PRUEBA.find((c) => c.email === correo && c.pass === contrasena);
    if (!cuenta) {
      return NextResponse.json(
        { error: "CREDENCIALES_INVALIDAS", mensaje: "Correo o contraseña incorrectos." },
        { status: 401 },
      );
    }

    // Asegura que los 3 usuarios existan en la base de datos para que el simulador y las notificaciones funcionen
    for (const c of CUENTAS_PRUEBA) {
      await prisma.usuario.upsert({
        where: { email: c.email },
        update: {},
        create: { nombre: c.nombre, email: c.email, rol: c.rol },
      });
    }

    const usuario = await prisma.usuario.findUniqueOrThrow({ where: { email: cuenta.email } });

    return NextResponse.json({
      usuarioId: usuario.id,
      rol: usuario.rol,
      nombre: usuario.nombre,
    });
  } catch {
    return NextResponse.json(
      { error: "ERROR_SERVIDOR", mensaje: "No se pudo procesar el inicio de sesión." },
      { status: 500 },
    );
  }
}