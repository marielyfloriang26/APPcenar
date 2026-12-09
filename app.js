const env = require('./config/env');
require('express-async-errors');
const path = require('path');
const express = require('express');
const session = require('express-session');
const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const { engine } = require('express-handlebars');

const connectDB = require('./config/db');
const seed = require('./config/seed');
const { UPLOAD_DIR } = require('./config/paths');
const User = require('./models/User');
const { homeFor } = require('./utils/roles');

const app = express();
app.set('trust proxy', 1); // Railway esta detras de un proxy HTTPS

app.engine('hbs', engine({
  extname: '.hbs',
  defaultLayout: 'layout', // views/layouts/layout.hbs
  layoutsDir: path.join(__dirname, 'views', 'layouts'),
  partialsDir: path.join(__dirname, 'views', 'partials'),
  helpers: require('./utils/hbsHelpers'),
}));
app.set('view engine', 'hbs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(UPLOAD_DIR));

async function start() {
  await connectDB();
  await seed();

  app.use(session({
    secret: process.env.SESSION_SECRET || 'dev-secret',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ client: mongoose.connection.getClient(), collectionName: 'sessions' }),
    cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto', maxAge: 1000 * 60 * 60 * 8 },
  }));

  // Carga el usuario de la sesion (si esta inactivo o fue eliminado, cierra la sesion) y los mensajes flash.
  app.use(async (req, res, next) => {
    res.locals.flash = req.session.flash;
    res.locals.old = req.session.old || {};
    delete req.session.flash;
    delete req.session.old;
    if (req.session.userId) {
      const user = await User.findById(req.session.userId).lean();
      if (user && user.isActive) {
        req.user = user;
        res.locals.authUser = user;
      } else {
        delete req.session.userId;
      }
    }
    next();
  });

  app.get('/', (req, res) => res.redirect(req.user ? homeFor(req.user.role) : '/auth/login'));
  app.use('/auth', require('./routes/auth'));
  app.use('/client', require('./routes/client'));
  app.use('/commerce', require('./routes/commerce'));
  app.use('/delivery', require('./routes/delivery'));
  app.use('/admin', require('./routes/admin'));

  app.use((req, res) => res.status(404).render('shared/error', { title: 'No encontrado', message: 'La página que buscas no existe.' }));
  app.use((err, req, res, next) => {
    console.error(err);
    if (err.code === 11000) {
      req.session.flash = { type: 'danger', messages: ['Ya existe un registro con esos datos.'] };
      return res.redirect(req.get('referer') || '/');
    }
    if (err.name === 'CastError') return res.status(404).render('shared/error', { title: 'No encontrado', message: 'El registro solicitado no existe.' });
    res.status(500).render('shared/error', { title: 'Error', message: 'Ocurrió un error inesperado.' });
  });

  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`AppCenar [${env}] en el puerto ${port}`));
}

start().catch((e) => { console.error('No se pudo iniciar:', e); process.exit(1); });
