import type {
  EmisorTiempoReal,
  EstadoCorreo,
  FiltrosHistorial,
  FuenteReservas,
  Mensajero,
  Notificacion,
  NotificacionDto,
  NuevaNotificacion,
  Persona,
  RepositorioNotificaciones,
  ReservaInfo,
} from "@/modules/notificaciones/tipos";

/** Repositorio en memoria: permite probar la lógica sin base de datos. */
export class RepositorioMemoria implements RepositorioNotificaciones {
  filas: Notificacion[] = [];
  horas = 2;
  private siguiente = 1;

  async crearSiNoExiste(d: NuevaNotificacion) {
    if (this.filas.some((f) => f.clave === d.clave)) return null;
    const n: Notificacion = {
      id: this.siguiente++, ...d, leida: false, leidaEn: null, intentosCorreo: 0, ultimoError: null, creadaEn: new Date(),
    };
    this.filas.push(n);
    return { ...n };
  }
  async buscarPorId(id: number) {
    const n = this.filas.find((f) => f.id === id);
    return n ? { ...n } : null;
  }
  async listarPorDestinatario(u: number, soloNoLeidas: boolean) {
    return this.filas.filter((f) => f.destinatarioId === u && (!soloNoLeidas || !f.leida)).sort((a, b) => b.id - a.id).map((f) => ({ ...f }));
  }
  async contarNoLeidas(u: number) {
    return this.filas.filter((f) => f.destinatarioId === u && !f.leida).length;
  }
  async marcarLeida(id: number) {
    const n = this.filas.find((f) => f.id === id)!;
    n.leida = true;
    n.leidaEn = new Date();
    return { ...n };
  }
  async marcarTodasLeidas(u: number) {
    const pend = this.filas.filter((f) => f.destinatarioId === u && !f.leida);
    pend.forEach((f) => ((f.leida = true), (f.leidaEn = new Date())));
    return pend.length;
  }
  async actualizarCorreo(id: number, d: { estadoCorreo: EstadoCorreo; intentosCorreo: number; ultimoError: string | null }) {
    Object.assign(this.filas.find((f) => f.id === id)!, d);
  }
  async listarFallidosReintentables(max: number) {
    return this.filas.filter((f) => f.estadoCorreo === "FALLIDO" && f.intentosCorreo < max).map((f) => ({ ...f }));
  }
  async historial(f: FiltrosHistorial) {
    return this.filas
      .filter((x) => (!f.estado || x.estadoCorreo === f.estado) && (!f.tipo || x.tipo === f.tipo))
      .slice(-f.limite)
      .reverse()
      .map((x) => ({ ...x }));
  }
  async obtenerAnticipacionHoras() {
    return this.horas;
  }
  async guardarAnticipacionHoras(h: number) {
    this.horas = h;
    return h;
  }
}

export const cliente: Persona = { id: 1, nombre: "Juan Pérez", email: "juan@test.com" };
export const barbero: Persona = { id: 2, nombre: "Carlos Mamani", email: "carlos@test.com" };

export function reserva(id: number, inicio: Date, creadaEn: Date, extra: Partial<ReservaInfo> = {}): ReservaInfo {
  return { id, inicio, creadaEn, estado: "CONFIRMADA", servicio: "Corte clásico", sucursal: "Sopocachi", cliente, barbero, ...extra };
}

export class FuenteMemoria implements FuenteReservas {
  reservas: ReservaInfo[] = [];
  personas: Persona[] = [cliente, barbero];
  async obtenerReserva(id: number) {
    return this.reservas.find((r) => r.id === id) ?? null;
  }
  async reservasConfirmadasEntre(desde: Date, hasta: Date) {
    return this.reservas.filter((r) => r.estado === "CONFIRMADA" && r.inicio >= desde && r.inicio <= hasta);
  }
  async obtenerPersona(id: number) {
    return this.personas.find((p) => p.id === id) ?? null;
  }
}

export class MensajeroFalso implements Mensajero {
  enviados: { para: string; asunto: string; texto: string }[] = [];
  falla = false;
  async enviar(m: { para: string; asunto: string; texto: string }) {
    if (this.falla) throw new Error("SMTP no disponible");
    this.enviados.push(m);
  }
}

export class EmisorFalso implements EmisorTiempoReal {
  emitidos: { usuarioId: number; n: NotificacionDto }[] = [];
  falla = false;
  emitirA(usuarioId: number, n: NotificacionDto) {
    if (this.falla) throw new Error("socket caído");
    this.emitidos.push({ usuarioId, n });
  }
}
