"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, guardarSesionPrueba, type SesionPrueba } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  // Al entrar a /login, limpia cualquier sesión anterior para que la barra superior quede limpia
  useEffect(() => {
    guardarSesionPrueba(null);
  }, []);

  async function manejarLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);

    const r = await api<SesionPrueba>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ correo, contrasena }),
    });

    setCargando(false);

    if (!r.ok || !r.datos) {
      setError(r.error?.mensaje ?? "No se pudo iniciar sesión.");
      return;
    }

    guardarSesionPrueba(r.datos);
    router.push(r.datos.rol === "ADMINISTRADOR" ? "/admin/sucursales" : "/notificaciones");
  }

  function rellenar(email: string, pass: string) {
    setCorreo(email);
    setContrasena(pass);
    setError(null);
  }

  return (
    <div style={{ maxWidth: 420, margin: "24px auto" }}>
      <div className="tarjeta" style={{ padding: "28px 26px" }}>
        <h1 style={{ fontSize: 30, marginBottom: 4, textAlign: "center" }}>Iniciar sesión</h1>
        <p className="sub" style={{ marginBottom: 20, textAlign: "center", fontSize: 14 }}>
          Ingresa tus credenciales para acceder a SIGCAT.
        </p>

        {error && <div className="aviso error">{error}</div>}

        <form onSubmit={manejarLogin} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label htmlFor="correo">Correo</label>
            <input
              id="correo"
              type="email"
              required
              placeholder="ejemplo@catrin.bo"
              value={correo}
              onChange={(e) => setCorreo(e.target.value)}
            />
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label htmlFor="contrasena">Contraseña</label>
            <input
              id="contrasena"
              type="password"
              required
              placeholder="••••••••"
              value={contrasena}
              onChange={(e) => setContrasena(e.target.value)}
            />
          </div>

          <button type="submit" disabled={cargando} style={{ width: "100%", padding: "10px", marginTop: 6, fontSize: 15 }}>
            {cargando ? "Ingresando..." : "Ingresar"}
          </button>
        </form>

        <div style={{ marginTop: 22, paddingTop: 16, borderTop: "1px solid var(--borde)", fontSize: 13, color: "#57534e" }}>
          <div style={{ marginBottom: 8, fontWeight: 700, color: "#292524" }}>
            Cuentas de prueba:
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ cursor: "pointer" }} onClick={() => rellenar("admin@catrin.bo", "Admin123")}>
              <code style={{ background: "#fff", padding: "2px 6px", borderRadius: 4, border: "1px solid var(--borde)" }}>
                admin@catrin.bo
              </code>{" "}
              /{" "}
              <code style={{ background: "#fff", padding: "2px 6px", borderRadius: 4, border: "1px solid var(--borde)" }}>
                Admin123
              </code>{" "}
              (Administrador)
            </div>
            <div style={{ cursor: "pointer" }} onClick={() => rellenar("barbero@catrin.bo", "Barbero123")}>
              <code style={{ background: "#fff", padding: "2px 6px", borderRadius: 4, border: "1px solid var(--borde)" }}>
                barbero@catrin.bo
              </code>{" "}
              /{" "}
              <code style={{ background: "#fff", padding: "2px 6px", borderRadius: 4, border: "1px solid var(--borde)" }}>
                Barbero123
              </code>{" "}
              (Barbero)
            </div>
            <div style={{ cursor: "pointer" }} onClick={() => rellenar("cliente@catrin.bo", "Cliente123")}>
              <code style={{ background: "#fff", padding: "2px 6px", borderRadius: 4, border: "1px solid var(--borde)" }}>
                cliente@catrin.bo
              </code>{" "}
              /{" "}
              <code style={{ background: "#fff", padding: "2px 6px", borderRadius: 4, border: "1px solid var(--borde)" }}>
                Cliente123
              </code>{" "}
              (Cliente)
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}