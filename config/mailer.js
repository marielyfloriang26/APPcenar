const nodemailer = require('nodemailer');

// Transporte personalizado de Nodemailer que envia por la API HTTPS de Resend
const resendTransport = (apiKey) => ({
  name: 'resend-api',
  version: '1.0.0',
  send(mail, callback) {
    const d = mail.data;
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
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
        callback(null, {
          messageId: (JSON.parse(body) || {}).id || 'resend',
          envelope: {},
          accepted: [d.to],
          rejected: [],
          pending: [],
          response: 'ok',
        });
      })
      .catch(callback);
  },
});

let transporter = null;

if (process.env.RESEND_API_KEY) {
  // Produccion 
  transporter = nodemailer.createTransport(resendTransport(process.env.RESEND_API_KEY));
} else if (process.env.SMTP_HOST) {
  // Opcional para local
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