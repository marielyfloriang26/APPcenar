const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const CommerceType = require('../models/CommerceType');
const { flash } = require('../utils/flash');
const { homeFor } = require('../utils/roles');
const { fileUrl } = require('../utils/files');
const { sendMail } = require('../config/mailer');

const baseUrl = () => process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`;
const token = () => crypto.randomBytes(32).toString('hex');

const activationMail = (user, t) =>
  sendMail({
    to: user.email,
    subject: 'Activa tu cuenta de AppCenar',
    html: `<p>Hola ${user.firstName || user.commerceName},</p><p>Haz clic para activar tu cuenta:</p><p><a href="${baseUrl()}/auth/activate/${t}">Activar mi cuenta</a></p>`,
  });

exports.getLogin = (req, res) => res.render('auth/login', { title: 'Iniciar sesión' });

exports.postLogin = async (req, res) => {
  const id = req.body.userNameOrEmail.trim().toLowerCase();
  const user = await User.findOne({ $or: [{ userName: id }, { email: id }] });
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    flash(req, 'danger', 'Usuario o contraseña incorrectos.');
    return res.redirect('/auth/login');
  }
  if (!user.isActive) {
    flash(req, 'warning', 'Tu cuenta está inactiva. Revisa tu correo para activarla o contacta a un administrador.');
    return res.redirect('/auth/login');
  }
  req.session.userId = String(user._id);
  res.redirect(homeFor(user.role));
};

exports.logout = (req, res) => req.session.destroy(() => res.redirect('/auth/login'));

exports.getRegister = (req, res) => res.render('auth/register', { title: 'Registro' });

exports.postRegister = async (req, res) => {
  const { firstName, lastName, phone, email, userName, role, password } = req.body;
  const t = token();
  const user = await User.create({
    role, firstName, lastName, phone, email, userName,
    password: await bcrypt.hash(password, 10),
    profileImage: fileUrl(req.file), isActive: false, activationToken: t,
  });
  activationMail(user, t);
  flash(req, 'success', 'Cuenta creada. Te enviamos un correo para activarla.');
  res.redirect('/auth/login');
};

exports.getRegisterCommerce = async (req, res) => {
  const types = await CommerceType.find().sort('name').lean();
  res.render('auth/register-commerce', { title: 'Registro de comercio', types });
};

exports.postRegisterCommerce = async (req, res) => {
  const { commerceName, phone, email, userName, openingTime, closingTime, commerceType, password } = req.body;
  const t = token();
  const user = await User.create({
    role: 'Commerce', commerceName, phone, email, userName, openingTime, closingTime, commerceType,
    logo: fileUrl(req.file), password: await bcrypt.hash(password, 10), isActive: false, activationToken: t,
  });
  activationMail(user, t);
  flash(req, 'success', 'Comercio registrado. Te enviamos un correo para activar la cuenta.');
  res.redirect('/auth/login');
};

exports.activate = async (req, res) => {
  const user = await User.findOne({ activationToken: req.params.token });
  if (!user) {
    flash(req, 'danger', 'El enlace de activación no es válido o ya fue utilizado.');
  } else {
    user.isActive = true;
    user.activationToken = undefined;
    await user.save();
    flash(req, 'success', 'Tu cuenta fue activada. Ya puedes iniciar sesión.');
  }
  res.redirect('/auth/login');
};

exports.getForgot = (req, res) => res.render('auth/forgot', { title: 'Restablecer contraseña' });

exports.postForgot = async (req, res) => {
  const id = req.body.userNameOrEmail.trim().toLowerCase();
  const user = await User.findOne({ $or: [{ userName: id }, { email: id }] });
  if (user) {
    user.resetToken = token();
    user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
    sendMail({
      to: user.email,
      subject: 'Restablece tu contraseña de AppCenar',
      html: `<p>Haz clic para crear una nueva contraseña (válido por 1 hora):</p><p><a href="${baseUrl()}/auth/reset-password/${user.resetToken}">Cambiar contraseña</a></p>`,
    });
  }
  flash(req, 'info', 'Si el usuario existe, te enviamos un correo con las instrucciones.');
  res.redirect('/auth/login');
};

const findByReset = (t) => User.findOne({ resetToken: t, resetTokenExpires: { $gt: new Date() } });

exports.getReset = async (req, res) => {
  if (!(await findByReset(req.params.token))) {
    flash(req, 'danger', 'El enlace no es válido o expiró.');
    return res.redirect('/auth/login');
  }
  res.render('auth/reset', { title: 'Nueva contraseña', token: req.params.token });
};

exports.postReset = async (req, res) => {
  const user = await findByReset(req.body.token);
  if (!user) {
    flash(req, 'danger', 'El enlace no es válido o expiró.');
    return res.redirect('/auth/login');
  }
  user.password = await bcrypt.hash(req.body.password, 10);
  user.resetToken = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
  flash(req, 'success', 'Contraseña actualizada. Inicia sesión.');
  res.redirect('/auth/login');
};
