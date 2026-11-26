import nodemailer from "nodemailer";
import type { Mensajero } from "./tipos";

/** Envía correos por SMTP con Nodemailer. */
export class MensajeroSmtp implements Mensajero {
  private readonly transporte: nodemailer.Transporter;
  private readonly remitente: string;

  constructor(
    config: { host: string; port: number; user?: string; pass?: string; remitente: string },
    transporte?: nodemailer.Transporter, // permite inyectar uno de prueba
  ) {
    this.remitente = config.remitente;
    this.transporte =
      transporte ??
      nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.port === 465,
        auth: config.user ? { user: config.user, pass: config.pass } : undefined,
      });
  }

  async enviar({ para, asunto, texto }: { para: string; asunto: string; texto: string }): Promise<void> {
    await this.transporte.sendMail({ from: this.remitente, to: para, subject: asunto, text: texto });
  }
}

/** Sin SMTP configurado: muestra el correo en la consola (útil para desarrollar). */
export class MensajeroConsola implements Mensajero {
  async enviar({ para, asunto, texto }: { para: string; asunto: string; texto: string }): Promise<void> {
    console.log(`\n[CORREO SIMULADO] Para: ${para}\nAsunto: ${asunto}\n${texto}\n`);
  }
}

export function crearMensajeroDesdeEntorno(): Mensajero {
  const host = process.env.SMTP_HOST;
  if (!host) return new MensajeroConsola();
  return new MensajeroSmtp({
    host,
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER || undefined,
    pass: process.env.SMTP_PASS || undefined,
    remitente: process.env.CORREO_REMITENTE ?? "El Catrín <no-responder@elcatrin.bo>",
  });
}
