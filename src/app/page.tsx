"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { leerSesionPrueba } from "@/lib/api";

export default function Inicio() {
  const router = useRouter();

  useEffect(() => {
    const sesion = leerSesionPrueba();
    if (!sesion) {
      router.replace("/login");
    } else if (sesion.rol === "ADMINISTRADOR") {
      router.replace("/admin/sucursales");
    } else {
      router.replace("/notificaciones");
    }
  }, [router]);

  return null;
}