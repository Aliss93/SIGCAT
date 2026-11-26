import nodemailer from "nodemailer";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MensajeroConsola, MensajeroSmtp, crearMensajeroDesdeEntorno } from "@/modules/notificaciones/mensajero";

const config = { host: "smtp.test", port: 587, remitente: "El Catrín <no-responder@elcatrin.bo>" };
const mensaje = { para: "juan@test.com", asunto: "Reserva confirmada", texto: "Hola Juan" };

afterEach(() => vi.unstubAllEnvs());

describe("Envío de correo", () => {
  it("pasa remitente, destinatario, asunto y texto a Nodemailer", async () => {
    const sendMail = vi.fn().mockResolvedValue({});
    await new MensajeroSmtp(config, { sendMail } as never).enviar(mensaje);
    expect(sendMail).toHaveBeenCalledWith({ from: config.remitente, to: "juan@test.com", subject: "Reserva confirmada", text: "Hola Juan" });
  });

  it("construye un correo válido con el transporte real de Nodemailer (sin red)", async () => {
    const transporte = nodemailer.createTransport({ jsonTransport: true });
    const espia = vi.spyOn(transporte, "sendMail");
    await new MensajeroSmtp(config, transporte).enviar(mensaje);
    const info = await espia.mock.results[0].value;
    const enviado = JSON.parse(info.message);
    expect(enviado.subject).toBe("Reserva confirmada");
    expect(enviado.to[0].address).toBe("juan@test.com");
  });

  it("propaga el error si el SMTP falla (el servicio lo marca como FALLIDO)", async () => {
    const sendMail = vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED"));
    await expect(new MensajeroSmtp(config, { sendMail } as never).enviar(mensaje)).rejects.toThrow("ECONNREFUSED");
  });

  it("sin SMTP_HOST usa el mensajero de consola", () => {
    vi.stubEnv("SMTP_HOST", "");
    expect(crearMensajeroDesdeEntorno()).toBeInstanceOf(MensajeroConsola);
  });

  it("con SMTP_HOST usa SMTP", () => {
    vi.stubEnv("SMTP_HOST", "smtp.test");
    expect(crearMensajeroDesdeEntorno()).toBeInstanceOf(MensajeroSmtp);
  });
});
