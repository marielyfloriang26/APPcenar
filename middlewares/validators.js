const { body, validationResult } = require('express-validator');
const fs = require('fs');
const User = require('../models/User');
const CommerceType = require('../models/CommerceType');
const Category = require('../models/Category');
const Address = require('../models/Address');

// Si hay errores borra el archivo subido, guarda mensajes y valores y vuelve al formulario
const handle = (req, res, next) => {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  if (req.file) fs.unlink(req.file.path, () => {});
  const { password, confirmPassword, ...old } = req.body;
  req.session.flash = { type: 'danger', messages: [...new Set(errors.array().map((e) => e.msg))] };
  req.session.old = old;
  return res.redirect(req.get('referer') || '/');
};

const required = (field, label) => body(field).trim().notEmpty().withMessage(`${label} es requerido`);
const phone = () => required('phone', 'El teléfono').bail().matches(/^[0-9+\-()\s]{7,20}$/).withMessage('El teléfono no es válido');
const time = (field, label) =>
  required(field, label).bail().matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage(`${label} no es válida (HH:MM)`);
const file = (field, label) => body(field).custom((v, { req }) => !!req.file).withMessage(`${label} es requerido`);

const userNameRule = (exclude = () => null) =>
  required('userName', 'El nombre de usuario').bail().custom(async (v, { req }) => {
    const q = { userName: v.toLowerCase() };
    const ex = exclude(req);
    if (ex) q._id = { $ne: ex };
    if (await User.exists(q)) throw new Error('El nombre de usuario ya está en uso');
    return true;
  });
const emailRule = (exclude = () => null) =>
  required('email', 'El correo').bail().isEmail().withMessage('El correo no es válido').bail().custom(async (v, { req }) => {
    const q = { email: v.toLowerCase() };
    const ex = exclude(req);
    if (ex) q._id = { $ne: ex };
    if (await User.exists(q)) throw new Error('El correo ya está en uso');
    return true;
  });
const passwordRules = [
  body('password').notEmpty().withMessage('La contraseña es requerida').bail().isLength({ min: 6 }).withMessage('La contraseña debe tener al menos 6 caracteres'),
  body('confirmPassword').notEmpty().withMessage('Confirmar contraseña es requerido').bail()
    .custom((v, { req }) => v === req.body.password).withMessage('La contraseña y su confirmación deben coincidir'),
];
const selfId = (req) => req.user && req.user._id;
const paramId = (req) => req.params.id;

exports.login = [
  required('userNameOrEmail', 'El correo o nombre de usuario'),
  body('password').notEmpty().withMessage('La contraseña es requerida'),
  handle,
];
exports.registerUser = [
  required('firstName', 'El nombre'), required('lastName', 'El apellido'), phone(),
  emailRule(), file('profileImage', 'La foto de perfil'), userNameRule(),
  body('role').isIn(['Client', 'Delivery']).withMessage('Selecciona un rol válido'),
  ...passwordRules, handle,
];
exports.registerCommerce = [
  required('commerceName', 'El nombre del comercio'), phone(), emailRule(), userNameRule(),
  file('logo', 'El logo del comercio'),
  time('openingTime', 'La hora de apertura'), time('closingTime', 'La hora de cierre'),
  body('commerceType').isMongoId().withMessage('Selecciona un tipo de comercio').bail()
    .custom(async (v) => { if (!(await CommerceType.exists({ _id: v }))) throw new Error('Tipo de comercio inválido'); return true; }),
  ...passwordRules, handle,
];
exports.forgot = [required('userNameOrEmail', 'El correo o nombre de usuario'), handle];
exports.reset = [required('token', 'El token'), ...passwordRules, handle];

exports.profileUser = [required('firstName', 'El nombre'), required('lastName', 'El apellido'), phone(), handle];
exports.profileCommerce = [phone(), emailRule(selfId), time('openingTime', 'La hora de apertura'), time('closingTime', 'La hora de cierre'), handle];

exports.address = [required('name', 'El nombre de la dirección'), required('description', 'La descripción'), handle];
exports.checkout = [
  body('addressId').isMongoId().withMessage('Debes seleccionar una dirección').bail()
    .custom(async (v, { req }) => { if (!(await Address.exists({ _id: v, client: req.user._id }))) throw new Error('Dirección inválida'); return true; }),
  handle,
];
exports.category = [required('name', 'El nombre'), required('description', 'La descripción'), handle];
const productBase = [
  required('name', 'El nombre'), required('description', 'La descripción'),
  body('price').notEmpty().withMessage('El precio es requerido').bail().isFloat({ gt: 0 }).withMessage('El precio debe ser mayor que 0'),
  body('categoryId').isMongoId().withMessage('Selecciona una categoría').bail()
    .custom(async (v, { req }) => { if (!(await Category.exists({ _id: v, commerce: req.user._id }))) throw new Error('Categoría inválida'); return true; }),
];
exports.productCreate = [...productBase, file('image', 'La foto del producto'), handle];
exports.productEdit = [...productBase, handle];

const adminBase = (exclude) => [
  required('firstName', 'El nombre'), required('lastName', 'El apellido'), required('cedula', 'La cédula'),
  emailRule(exclude), userNameRule(exclude),
];
exports.adminCreate = [...adminBase(() => null), ...passwordRules, handle];
exports.adminEdit = [
  ...adminBase(paramId),
  body('password').optional({ values: 'falsy' }).isLength({ min: 6 }).withMessage('La contraseña debe tener al menos 6 caracteres'),
  body('confirmPassword').if(body('password').notEmpty()).custom((v, { req }) => v === req.body.password).withMessage('La contraseña y su confirmación deben coincidir'),
  handle,
];
exports.config = [
  body('ITBIS').notEmpty().withMessage('El ITBIS es requerido').bail().isFloat({ min: 0, max: 100 }).withMessage('El ITBIS debe ser un número entre 0 y 100'),
  handle,
];
exports.commerceTypeCreate = [required('name', 'El nombre'), required('description', 'La descripción'), file('icon', 'El icono'), handle];
exports.commerceTypeEdit = [required('name', 'El nombre'), required('description', 'La descripción'), handle];
