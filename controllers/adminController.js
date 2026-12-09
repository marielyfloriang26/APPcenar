const bcrypt = require('bcryptjs');
const User = require('../models/User');
const CommerceType = require('../models/CommerceType');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Favorite = require('../models/Favorite');
const Order = require('../models/Order');
const Configuration = require('../models/Configuration');
const { flash } = require('../utils/flash');
const { fileUrl, removeUpload } = require('../utils/files');

const countsBy = async (field, match = {}) => {
  const rows = await Order.aggregate([{ $match: match }, { $group: { _id: `$${field}`, n: { $sum: 1 } } }]);
  return Object.fromEntries(rows.map((r) => [String(r._id), r.n]));
};

// Dashboard 
exports.dashboard = async (req, res) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const byRole = (role, isActive) => User.countDocuments({ role, isActive });
  const [total, today, ca, ci, cla, cli, da, di, products] = await Promise.all([
    Order.countDocuments(), Order.countDocuments({ createdAt: { $gte: start } }),
    byRole('Commerce', true), byRole('Commerce', false),
    byRole('Client', true), byRole('Client', false),
    byRole('Delivery', true), byRole('Delivery', false),
    Product.countDocuments(),
  ]);
  res.render('admin/home', { title: 'Dashboard', stats: { orders: { total, today }, commerces: { active: ca, inactive: ci }, clients: { active: cla, inactive: cli }, deliveries: { active: da, inactive: di }, products } });
};

//  Listados 
exports.clients = async (req, res) => {
  const [users, counts] = await Promise.all([User.find({ role: 'Client' }).sort('firstName').lean(), countsBy('client')]);
  users.forEach((u) => (u.orderCount = counts[String(u._id)] || 0));
  res.render('admin/clients', { title: 'Clientes', users });
};
exports.deliveries = async (req, res) => {
  const [users, counts] = await Promise.all([User.find({ role: 'Delivery' }).sort('firstName').lean(), countsBy('delivery', { status: 'Completed' })]);
  users.forEach((u) => (u.orderCount = counts[String(u._id)] || 0));
  res.render('admin/deliveries', { title: 'Delivery', users });
};
exports.commerces = async (req, res) => {
  const [users, counts] = await Promise.all([User.find({ role: 'Commerce' }).sort('commerceName').lean(), countsBy('commerce')]);
  users.forEach((u) => (u.orderCount = counts[String(u._id)] || 0));
  res.render('admin/commerces', { title: 'Comercios', users });
};

// Activar / inactivar clientes, delivery, comercios y admins editables
exports.toggleStatus = async (req, res) => {
  const user = await User.findById(req.params.id);
  const back = req.get('referer') || '/admin/home';
  if (!user) return res.redirect(back);
  if (String(user._id) === String(req.user._id)) {
    flash(req, 'danger', 'No puedes cambiar el estado de tu propio usuario.');
    return res.redirect(back);
  }
  if (user.isDefault) {
    flash(req, 'danger', 'El administrador por defecto no puede ser modificado.');
    return res.redirect(back);
  }
  user.isActive = !user.isActive;
  if (user.isActive) user.activationToken = undefined;
  await user.save();
  flash(req, 'success', `Usuario ${user.isActive ? 'activado' : 'inactivado'}.`);
  res.redirect(back);
};

//  Configuracion 
exports.config = async (req, res) => {
  const itbis = await Configuration.findOne({ key: 'ITBIS' }).lean();
  res.render('admin/config', { title: 'Configuración', itbis });
};
exports.editConfig = async (req, res) => {
  const itbis = await Configuration.findOne({ key: 'ITBIS' }).lean();
  res.render('admin/config-form', { title: 'Editar configuración', itbis: res.locals.old.ITBIS || (itbis && itbis.value) });
};
exports.updateConfig = async (req, res) => {
  await Configuration.updateOne({ key: 'ITBIS' }, { value: String(Number(req.body.ITBIS)) }, { upsert: true });
  flash(req, 'success', 'Configuración actualizada.');
  res.redirect('/admin/config');
};

// Administradores 
exports.admins = async (req, res) => {
  const admins = await User.find({ role: 'Admin' }).sort('firstName').lean();
  admins.forEach((a) => (a.isSelf = String(a._id) === String(req.user._id)));
  res.render('admin/admins', { title: 'Administradores', admins });
};
exports.newAdmin = (req, res) => res.render('admin/admin-form', { title: 'Nuevo administrador', action: '/admin/admins/new', item: res.locals.old, isNew: true });
exports.createAdmin = async (req, res) => {
  const { firstName, lastName, cedula, email, userName, password } = req.body;
  await User.create({ role: 'Admin', firstName, lastName, cedula, email, userName, password: await bcrypt.hash(password, 10), isActive: true });
  flash(req, 'success', 'Administrador creado.');
  res.redirect('/admin/admins');
};
const editableAdmin = async (req) => {
  const a = await User.findOne({ _id: req.params.id, role: 'Admin' });
  if (!a) return { error: 'El administrador no existe.' };
  if (a.isDefault) return { error: 'El administrador por defecto no puede ser modificado.' };
  if (String(a._id) === String(req.user._id)) return { error: 'No puedes editar tu propio usuario.' };
  return { admin: a };
};
exports.editAdmin = async (req, res) => {
  const { admin, error } = await editableAdmin(req);
  if (error) { flash(req, 'danger', error); return res.redirect('/admin/admins'); }
  res.render('admin/admin-form', { title: 'Editar administrador', action: `/admin/admins/${admin._id}/edit`, item: admin.toObject() });
};
exports.updateAdmin = async (req, res) => {
  const { admin, error } = await editableAdmin(req);
  if (error) { flash(req, 'danger', error); return res.redirect('/admin/admins'); }
  const { firstName, lastName, cedula, email, userName, password } = req.body;
  Object.assign(admin, { firstName, lastName, cedula, email, userName });
  if (password) admin.password = await bcrypt.hash(password, 10);
  await admin.save();
  flash(req, 'success', 'Administrador actualizado.');
  res.redirect('/admin/admins');
};

//  Tipos de comercio 
exports.types = async (req, res) => {
  const [types, rows] = await Promise.all([
    CommerceType.find().sort('name').lean(),
    User.aggregate([{ $match: { role: 'Commerce' } }, { $group: { _id: '$commerceType', n: { $sum: 1 } } }]),
  ]);
  const map = Object.fromEntries(rows.map((r) => [String(r._id), r.n]));
  types.forEach((t) => (t.commerceCount = map[String(t._id)] || 0));
  res.render('admin/types', { title: 'Tipos de comercio', types });
};
exports.newType = (req, res) => res.render('admin/type-form', { title: 'Nuevo tipo de comercio', action: '/admin/types/new', item: res.locals.old, isNew: true });
exports.createType = async (req, res) => {
  await CommerceType.create({ name: req.body.name, description: req.body.description, icon: fileUrl(req.file) });
  flash(req, 'success', 'Tipo de comercio creado.');
  res.redirect('/admin/types');
};
exports.editType = async (req, res) => {
  const item = await CommerceType.findById(req.params.id).lean();
  if (!item) return res.redirect('/admin/types');
  res.render('admin/type-form', { title: 'Editar tipo de comercio', action: `/admin/types/${item._id}/edit`, item });
};
exports.updateType = async (req, res) => {
  const t = await CommerceType.findById(req.params.id);
  if (!t) return res.redirect('/admin/types');
  t.name = req.body.name;
  t.description = req.body.description;
  if (req.file) { removeUpload(t.icon); t.icon = fileUrl(req.file); }
  await t.save();
  flash(req, 'success', 'Tipo de comercio actualizado.');
  res.redirect('/admin/types');
};
exports.confirmDeleteType = async (req, res) => {
  const item = await CommerceType.findById(req.params.id).lean();
  if (!item) return res.redirect('/admin/types');
  res.render('shared/confirm', { title: 'Eliminar tipo de comercio', message: '¿Está seguro que desea eliminar este tipo de comercio y todos los comercios asociado a este tipo?', detail: item.name, action: `/admin/types/${item._id}/delete`, cancelUrl: '/admin/types' });
};
// Eliminacion fisica en cascada, comercios, productos, categorias, pedidos y favoritos
exports.deleteType = async (req, res) => {
  const type = await CommerceType.findById(req.params.id);
  if (type) {
    const commerces = await User.find({ role: 'Commerce', commerceType: type._id });
    const ids = commerces.map((c) => c._id);
    // libera deliveries que tenian pedidos en proceso de estos comercios
    const busy = await Order.find({ commerce: { $in: ids }, status: 'InProgress' }).select('delivery');
    await User.updateMany({ _id: { $in: busy.map((o) => o.delivery) } }, { isAvailable: true });
    (await Product.find({ commerce: { $in: ids } })).forEach((p) => removeUpload(p.image));
    commerces.forEach((c) => removeUpload(c.logo));
    await Promise.all([
      Product.deleteMany({ commerce: { $in: ids } }),
      Category.deleteMany({ commerce: { $in: ids } }),
      Order.deleteMany({ commerce: { $in: ids } }),
      Favorite.deleteMany({ commerce: { $in: ids } }),
    ]);
    await User.deleteMany({ _id: { $in: ids } });
    removeUpload(type.icon);
    await type.deleteOne();
  }
  flash(req, 'success', 'Tipo de comercio y comercios asociados eliminados.');
  res.redirect('/admin/types');
};
