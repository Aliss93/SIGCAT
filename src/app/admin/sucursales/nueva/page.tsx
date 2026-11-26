"use client";

import { useRouter } from "next/navigation";
import FormularioSucursal, { erroresPorCampo } from "@/components/FormularioSucursal";
import { api } from "@/lib/api";

export default function NuevaSucursal() {
  const router = useRouter();
  return (
    <>
      <h1>Registrar sucursal</h1>
      <p className="sub">Ingresa los datos de la nueva sucursal. Luego podrás definir su horario de atención.</p>
      <FormularioSucursal
        textoGuardar="Guardar y definir horario"
        onCancelar={() => router.push("/admin/sucursales")}
        onGuardar={async (datos) => {
          const r = await api<{ id: number }>("/api/sucursales", { method: "POST", body: JSON.stringify(datos) });
          if (r.ok && r.datos) {
            router.push(`/admin/sucursales/${r.datos.id}/horario`);
            return;
          }
          if (r.error?.error === "VALIDACION") return { campos: erroresPorCampo(r.error.detalles) };
          return { general: r.error?.mensaje ?? "No se pudo guardar la sucursal" };
        }}
      />
    </>
  );
}