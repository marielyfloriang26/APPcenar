const User = require('../models/User');
const Order = require('../models/Order');
const { flash } = require('../utils/flash');
const { fileUrl, removeUpload } = require('../utils/files');

exports.home = async (req, res) => {
  const orders = await Order.find({ delivery: req.user._id }).sort('-createdAt').populate('commerce', 'commerceName logo').lean();
  res.render('delivery/home', { title: 'Mis entregas', orders, isBusy: !req.user.isAvailable });
};

exports.orderDetail = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, delivery: req.user._id }).populate('commerce', 'commerceName logo').lean();
  if (!order) return res.redirect('/delivery/home');
  // La direccion solo se muestra mientras el pedido esta en proceso
  res.render('delivery/order-detail', { title: 'Detalle del pedido', order, backUrl: '/delivery/home', showAddress: order.status === 'InProgress', canComplete: order.status === 'InProgress' });
};

exports.complete = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, delivery: req.user._id });
  if (!order || order.status !== 'InProgress') {
    flash(req, 'danger', 'Solo se pueden completar pedidos en proceso.');
    return res.redirect('/delivery/home');
  }
  order.status = 'Completed';
  await order.save();
  await User.updateOne({ _id: req.user._id }, { isAvailable: true });
  flash(req, 'success', 'Pedido completado. Ya estás disponible para nuevas asignaciones.');
  res.redirect(`/delivery/orders/${order._id}`);
};

exports.getProfile = (req, res) => res.render('delivery/profile', { title: 'Perfil del delivery', profile: req.user });
exports.postProfile = async (req, res) => {
  const user = await User.findById(req.user._id);
  const { firstName, lastName, phone } = req.body;
  Object.assign(user, { firstName, lastName, phone });
  if (req.file) {
    removeUpload(user.profileImage);
    user.profileImage = fileUrl(req.file);
  }
  await user.save();
  flash(req, 'success', 'Perfil actualizado.');
  res.redirect('/delivery/profile');
};
