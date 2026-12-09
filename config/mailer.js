const nodemailer = require('nodemailer');

//  Brevo API HTTPS
const brevoTransport = (apiKey) => ({
  name: 'brevo-api',
  version: '1.0.0',
  send(mail, callback) {
    const d = mail.data;
    const m = String(d.from).match(/^(?:"?([^"<]*)"?\s*)?<?([^<>]+)>?$/);
    fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: ((m && m[1]) || 'AppCenar').trim(), email: (m && m[2]).trim() },
        to: [{ email: d.to }],
        subject: d.subject,
        htmlContent: d.html,
      }),
    })
      .then(async (r) => {
        if (!r.ok) return callback(new Error(`Brevo ${r.status}: ${await r.text()}`));
        callback(null, { messageId: 'brevo', envelope: {}, accepted: [d.to], rejected: [], pending: [], response: 'ok' });
      })
      .catch(callback);
  },
});

//  Resend API HTTPS
const resendTransport = (apiKey) => ({
  name: 'resend-api',
  version: '1.0.0',
  send(mail, callback) {
    const d = mail.data;
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: d.from,
        to: Array.isArray(d.to) ? d.to : [d.to],
        subject: d.subject,
        html: d.html,
      }),
    })
      .then(async (r) => {
        const body = await r.text();
        if (!r.ok) return callback(new Error(`Resend ${r.status}: ${body}`));
        callback(null, { messageId: 'resend', envelope: {}, accepted: [d.to], rejected: [], pending: [], response: 'ok' });
      })
      .catch(callback);
  },
});

//  Seleccion del transporte 
let transporter = null;

if (process.env.BREVO_API_KEY) {
  transporter = nodemailer.createTransport(brevoTransport(process.env.BREVO_API_KEY));
} else if (process.env.RESEND_API_KEY) {
  transporter = nodemailer.createTransport(resendTransport(process.env.RESEND_API_KEY));
} else if (process.env.SMTP_HOST) {
  const port = Number(process.env.SMTP_PORT || 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    connectionTimeout: 10000,
  });
}

// No lanza errores si el correo falla, el registro no se cae
async function sendMail({ to, subject, html }) {
  const from = process.env.MAIL_FROM || 'AppCenar <onboarding@resend.dev>';
  if (!transporter) {
    console.log(`\n[CORREO SIMULADO] Para: ${to}\nAsunto: ${subject}\n${html}\n`);
    return;
  }
  try {
    await transporter.sendMail({ from, to, subject, html });
    console.log(`Correo enviado a ${to}`);
  } catch (e) {
    console.error('Error enviando correo:', e.message);
    console.log(`[CORREO NO ENVIADO] Para: ${to} | ${subject}\n${html}`);
  }
}

module.exports = { sendMail };