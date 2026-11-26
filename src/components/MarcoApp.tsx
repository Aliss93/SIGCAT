"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { guardarSesionPrueba } from "@/lib/api";
import { formatearFecha, useNotificaciones } from "./useNotificaciones";

export default function MarcoApp({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { sesion, items, noLeidas, aviso, cerrarAviso, marcarLeida, marcarTodasLeidas } = useNotificaciones();
  const [abierto, setAbierto] = useState(false);

  const esLogin = pathname === "/login";

  function cerrarSesion() {
    guardarSesionPrueba(null);
    setAbierto(false);
    router.push("/login");
  }

  const saludoRol =
    sesion?.rol === "ADMINISTRADOR"
      ? "Hola, administrador"
      : sesion?.rol === "BARBERO"
        ? "Hola, barbero"
        : sesion?.rol === "CLIENTE"
          ? "Hola, cliente"
          : "";

  const enlacesAdmin = [
    { href: "/admin/sucursales", label: "Sucursales" },
    { href: "/admin/notificaciones/historial", label: "Historial Notificaciones" },
    { href: "/dev/simulador", label: "Simulador" },
  ];

  const enlacesBarbero = [
    { href: "/notificaciones", label: "Mis Notificaciones" },
  ];

  const enlacesCliente = [
    { href: "/notificaciones", label: "Mis Notificaciones" },
    { href: "/admin/notificaciones/configuracion", label: "Recordatorios" },
  ];

  const enlaces =
    sesion?.rol === "ADMINISTRADOR"
      ? enlacesAdmin
      : sesion?.rol === "BARBERO"
        ? enlacesBarbero
        : sesion?.rol === "CLIENTE"
          ? enlacesCliente
          : [];

  return (
    <>
      <header className="barra">
        <Link
          href={sesion ? (sesion.rol === "ADMINISTRADOR" ? "/admin/sucursales" : "/notificaciones") : "/login"}
          style={{ color: "inherit", textDecoration: "none" }}
        >
          <span>EL CATRÍN</span>
        </Link>

        <div className="barra-derecha">
          {!sesion && !esLogin && (
            <Link href="/login" className="boton">
              Iniciar sesión
            </Link>
          )}

          {sesion && !esLogin && (
            <>
              <span
                style={{
                  border: "1px solid #3f3f46",
                  padding: "5px 14px",
                  borderRadius: "999px",
                  fontSize: "13px",
                  color: "#f5f5f4",
                }}
              >
                {saludoRol}
              </span>

              {sesion.rol !== "ADMINISTRADOR" && (
                <div className="campana">
                  <button className="campana-boton" onClick={() => setAbierto((a) => !a)} aria-label="Notificaciones">
                    🔔{noLeidas > 0 && <span className="contador">{noLeidas}</span>}
                  </button>
                  {abierto && (
                    <div className="panel">
                      <div className="panel-cab">
                        <strong>Notificaciones</strong>
                        <button className="enlace" onClick={marcarTodasLeidas} disabled={noLeidas === 0}>
                          Marcar todas como leídas
                        </button>
                      </div>
                      {items.length === 0 ? (
                        <div className="vacio">No tienes notificaciones.</div>
                      ) : (
                        items.slice(0, 8).map((n) => (
                          <div key={n.id} className={`item${n.leida ? "" : " nueva"}`} onClick={() => marcarLeida(n.id)}>
                            <strong>{n.titulo}</strong>
                            <div>{n.mensaje}</div>
                            <small>{formatearFecha(n.creadaEn)}</small>
                          </div>
                        ))
                      )}
                      <Link className="enlace" href="/notificaciones" onClick={() => setAbierto(false)}>
                        Ver todas
                      </Link>
                    </div>
                  )}
                </div>
              )}

              <button style={{ padding: "6px 14px", fontSize: 13 }} onClick={cerrarSesion}>
                Salir
              </button>
            </>
          )}
        </div>

        {aviso && (
          <div className="toast" onClick={cerrarAviso} role="status">
            <strong>{aviso.titulo}</strong>
            <div>{aviso.mensaje}</div>
          </div>
        )}
      </header>

      {sesion && !esLogin ? (
        <div className="contenedor-app">
          <aside className="menu-lateral">
            {enlaces.map((item) => {
              const activo = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link key={item.href} href={item.href} className={activo ? "activo" : ""}>
                  {item.label}
                </Link>
              );
            })}
          </aside>
          <div className="contenido-principal">{children}</div>
        </div>
      ) : (
        <main>{children}</main>
      )}
    </>
  );
}