import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

/** SOLO DESARROLLO: lista usuarios de ejemplo para el selector de sesión de prueba. */
export async function GET() {
  if (process.env.PERMITIR_AUTH_DE_PRUEBA !== "true") return Response.json({ error: "NO_DISPONIBLE" }, { status: 404 });
  const usuarios = await prisma.usuario.findMany({ orderBy: { id: "asc" }, select: { id: true, nombre: true, rol: true } });
  return Response.json({ usuarios });
}
