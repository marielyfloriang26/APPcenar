# AppCenar (Node.js + Express + MVC + MongoDB)

Aplicación web desarrollada en Node.js y Express.js bajo arquitectura MVC, con persistencia en MongoDB (Mongoose), vistas con Handlebars (`hbs`), estilos con Bootstrap, control de acceso por sesión, validación con `express-validator`, carga de archivos con `Multer` y envío de correos con `Nodemailer` / Resend.

## Ejecutar en local
1. Instalar dependencias:
   ```bash
   npm install

Configurar los archivos de entorno correspondientes (.env.development y .env.qa) a partir de .env.example, apuntando a bases de datos separadas en MongoDB (appcenar_dev y appcenar_qa).

Iniciar la aplicacion:
npm run dev -> usa .env.development (puerto 3001, BD appcenar_dev)
npm run qa -> usa .env.qa (puerto 3002, BD appcenar_qa)
Abrir en el navegador la URL configurada en APP_URL

# Estructura del proyecto
app.js: arranque del servidor, sesiones, Handlebars y rutas
config/: configuración de entorno (env), base de datos (db), correo (mailer con Nodemailer), subida de archivos (multer), rutas (paths) y datos iniciales (seed)
models/: modelos de Mongoose (User, CommerceType, CommerceProfile, Category, Product, Address, Favorite, Order, Config)
controllers/ y routes/: auth, client, commerce, delivery y admin
middlewares/: autenticación/sesión, roles y validaciones (express-validator)
views/: layout principal en Handlebars, partials y vistas por rol
public/: archivos estáticos (CSS y carpeta de imágenes subidas)

# Variables de entorno en Railway
Configurar en el servicio de Railway 
NODE_ENV
MONGODB_URI
SESSION_SECRET
APP_URL (URL pública del servicio en Railway)
ADMIN_USER, ADMIN_EMAIL, ADMIN_PASSWORD
RESEND_API_KEY, MAIL_FROM
UPLOAD_DIR 