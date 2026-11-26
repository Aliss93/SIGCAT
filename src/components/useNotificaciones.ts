"use client";

import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { alCambiarSesion, api, leerSesionPrueba, type SesionPrueba } from "@/lib/api";
import type { NotificacionDto } from "@/modules/notificaciones/tipos";

type NotificacionJson = Omit<NotificacionDto, "creadaEn"> & { creadaEn: string };

/** Sesión actual (de prueba) y su cambio en vivo. */
export function useSesion(): SesionPrueba | null {
  const [sesion, setSesion] = useState<SesionPrueba | null>(null);
  useEffect(() => {
    setSesion(leerSesionPrueba());
    return alCambiarSesion(() => setSesion(leerSesionPrueba()));
  }, []);
  return sesion;
}

/**
 * Notificaciones del usuario: carga la bandeja y escucha avisos en tiempo real (Socket.IO)
 * sin recargar la página (RNF-N1).
 */
export function useNotificaciones() {
  const sesion = useSesion();
  const [items, setItems] = useState<NotificacionJson[]>([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<NotificacionJson | null>(null);

  const cargar = useCallback(async () => {
    if (!sesion) return;
    setCargando(true);
    const r = await api<{ items: NotificacionJson[]; noLeidas: number }>("/api/notificaciones");
    setCargando(false);
    if (r.ok && r.datos) {
      setItems(r.datos.items);
      setNoLeidas(r.datos.noLeidas);
    }
  }, [sesion]);

  useEffect(() => {
    if (!sesion) {
      setItems([]);
      setNoLeidas(0);
      return;
    }
    cargar();
    const socket = io({ auth: { usuarioId: sesion.usuarioId, rol: sesion.rol } });
    socket.on("notificacion:nueva", (n: NotificacionJson) => {
      setItems((prev) => (prev.some((p) => p.id === n.id) ? prev : [n, ...prev]));
      setNoLeidas((c) => c + 1);
      setAviso(n); // aviso emergente
      setTimeout(() => setAviso((a) => (a?.id === n.id ? null : a)), 6000);
    });
    return () => {
      socket.close();
    };
  }, [sesion, cargar]);

  async function marcarLeida(id: number) {
    const r = await api(`/api/notificaciones/${id}/leida`, { method: "PATCH" });
    if (r.ok) {
      setItems((prev) => prev.map((n) => (n.id === id && !n.leida ? { ...n, leida: true } : n)));
      setNoLeidas((c) => Math.max(0, c - (items.find((n) => n.id === id)?.leida ? 0 : 1)));
    }
  }

  async function marcarTodasLeidas() {
    const r = await api("/api/notificaciones/leidas", { method: "PATCH" });
    if (r.ok) {
      setItems((prev) => prev.map((n) => ({ ...n, leida: true })));
      setNoLeidas(0);
    }
  }

  return { sesion, items, noLeidas, cargando, aviso, cerrarAviso: () => setAviso(null), marcarLeida, marcarTodasLeidas, recargar: cargar };
}

export function formatearFecha(iso: string): string {
  return new Intl.DateTimeFormat("es-BO", { timeZone: "America/La_Paz", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}
