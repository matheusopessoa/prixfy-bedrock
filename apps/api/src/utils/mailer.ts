import nodemailer from "nodemailer";
import { env } from "../config/env.js";

interface Mail {
  to: string;
  subject: string;
  text: string;
}

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

export const mailer = {
  async send(mail: Mail): Promise<void> {
    if (!transport) {
      console.log(`[e-mail não enviado: SMTP_URL ausente] ${mail.to}: ${mail.subject}\n${mail.text}`);
      return;
    }

    await transport.sendMail({ from: env.MAIL_FROM, ...mail });
  },
};
