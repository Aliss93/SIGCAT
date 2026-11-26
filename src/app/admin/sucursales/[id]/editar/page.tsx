"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import FormularioSucursal, { erroresPorCampo, type DatosFormulario } from "@/components/FormularioSucursal";
import { api } from "@/lib/api";
import type { SucursalJson } from "@/modules/sucursales/tipos-cliente";

export default function EditarSucursal({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [inicial, setInicial] = useState<DatosFormulario | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<SucursalJson>(`/api/sucursales/${params.id}`).then((r) => {
      if (r.ok && r.datos) {
        const { nombre, direccion, ciudad, telefono, horaApertura, horaCierre } = r.datos;
        setInicial({ nombre, direccion, ciudad, telefono, horaApertura, horaCierre });
      } else setError(r.error?.mensaje ?? "No se pudo cargar la sucursal");
    });
  }, [params.id]);

  if (error) return <div className="aviso error">{error}</div>;
  if (!inicial) return <div className="vacio">Cargando...</div>;

  return (
    <>
      <h1>Actualizar sucursal</h1>
      <p className="sub">Modifica la información general o configura el horario de atención por día.</p>

      <div style={{ marginBottom: 16 }}>
        <Link className="boton sec" href={`/admin/sucursales/${params.id}/horario`}>
          Definir / Editar horario por día
        </Link>
      </div>

      <FormularioSucursal
        inicial={inicial}
        textoGuardar="Guardar"
        onCancelar={() => router.push(`/admin/sucursales/${params.id}`)}
        onGuardar={async (datos) => {
          const r = await api(`/api/sucursales/${params.id}`, { method: "PUT", body: JSON.stringify(datos) });
          if (r.ok) {
            router.push(`/admin/sucursales/${params.id}`);
            return;
          }
          if (r.error?.error === "VALIDACION") return { campos: erroresPorCampo(r.error.detalles) };
          return { general: r.error?.mensaje ?? "No se pudieron guardar los cambios" };
        }}
      />
    </>
  );
}