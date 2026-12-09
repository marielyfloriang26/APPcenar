const bcrypt = require('bcryptjs');
const User = require('../models/User');
const CommerceType = require('../models/CommerceType');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Address = require('../models/Address');
const Favorite = require('../models/Favorite');
const Order = require('../models/Order');
const { flash } = require('../utils/flash');
const { fileUrl, removeUpload } = require('../utils/files');
const { getItbis, calc } = require('../utils/pricing');

const back = (req, res, fallback) => res.redirect(req.get('referer') || fallback);

// Home y comercios 
exports.home = async (req, res) => {
  const types = await CommerceType.find().sort('name').lean();
  res.render('client/home', { title: 'Home', types });
};

exports.commerces = async (req, res) => {
  const type = await CommerceType.findById(req.params.typeId).lean();
  if (!type) return res.redirect('/client/home');
  const search = (req.query.search || '').trim();
  const filter = { role: 'Commerce', isActive: true, commerceType: type._id };
  if (search) filter.commerceName = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const [commerces, favs] = await Promise.all([
    User.find(filter).sort('commerceName').lean(),
    Favorite.find({ client: req.user._id }).lean(),
  ]);
  const favSet = new Set(favs.map((f) => String(f.commerce)));
  commerces.forEach((c) => (c.isFavorite = favSet.has(String(c._id))));
  res.render('client/commerces', { title: type.name, type, commerces, search, count: commerces.length });
};

//  Catalogo + carrito en sesion, 1 unidad por producto
const getCart = (req, commerceId) => {
  const c = req.session.cart;
  return c && String(c.commerceId) === String(commerceId) ? c : { commerceId: String(commerceId), items: [] };
};

exports.catalog = async (req, res) => {
  const commerce = await User.findOne({ _id: req.params.id, role: 'Commerce', isActive: true }).lean();
  if (!commerce) return res.redirect('/client/home');
  const cart = getCart(req, commerce._id);
  req.session.cart = cart;
  const [categories, products] = await Promise.all([
    Category.find({ commerce: commerce._id }).sort('name').lean(),
    Product.find({ commerce: commerce._id }).sort('name').lean(),
  ]);
  const inCart = new Set(cart.items);
  products.forEach((p) => (p.inCart = inCart.has(String(p._id))));
  const groups = categories
    .map((c) => ({ category: c, products: products.filter((p) => String(p.category) === String(c._id)) }))
    .filter((g) => g.products.length);
  const cartItems = products.filter((p) => p.inCart);
  const subtotal = cartItems.reduce((s, p) => s + p.price, 0);
  res.render('client/catalog', { title: commerce.commerceName, commerce, groups, cartItems, subtotal, hasItems: cartItems.length > 0 });
};

exports.addToCart = async (req, res) => {
  const product = await Product.findById(req.params.productId).lean();
  if (!product) return res.redirect('/client/home');
  const cart = getCart(req, product.commerce);
  if (!cart.items.includes(String(product._id))) cart.items.push(String(product._id));
  req.session.cart = cart;
  res.redirect(`/client/commerce/${product.commerce}`);
};

exports.removeFromCart = async (req, res) => {
  const product = await Product.findById(req.params.productId).lean();
  if (!product) return res.redirect('/client/home');
  const cart = getCart(req, product.commerce);
  cart.items = cart.items.filter((i) => i !== String(product._id));
  req.session.cart = cart;
  res.redirect(`/client/commerce/${product.commerce}`);
};

//  Checkout 
const loadCheckout = async (req) => {
  const cart = req.session.cart;
  if (!cart || !cart.items.length) return null;
  const [commerce, products, itbis] = await Promise.all([
    User.findOne({ _id: cart.commerceId, role: 'Commerce', isActive: true }).lean(),
    Product.find({ _id: { $in: cart.items }, commerce: cart.commerceId }).lean(),
    getItbis(),
  ]);
  if (!commerce || !products.length) return null;
  const totals = calc(products.reduce((s, p) => s + p.price, 0), itbis);
  return { commerce, products, totals };
};

exports.getCheckout = async (req, res) => {
  const data = await loadCheckout(req);
  if (!data) {
    flash(req, 'warning', 'Tu pedido está vacío.');
    return res.redirect('/client/home');
  }
  const addresses = await Address.find({ client: req.user._id }).sort('name').lean();
  res.render('client/checkout', { title: 'Confirmar pedido', ...data, addresses, hasAddresses: addresses.length > 0 });
};

exports.postCheckout = async (req, res) => {
  const data = await loadCheckout(req);
  if (!data) {
    flash(req, 'warning', 'Tu pedido está vacío.');
    return res.redirect('/client/home');
  }
  const address = await Address.findOne({ _id: req.body.addressId, client: req.user._id }).lean();
  await Order.create({
    client: req.user._id,
    commerce: data.commerce._id,
    address: address._id,
    addressName: address.name,
    addressDescription: address.description,
    items: data.products.map((p) => ({ product: p._id, name: p.name, image: p.image, price: p.price })),
    ...data.totals,
    status: 'Pending',
  });
  delete req.session.cart;
  flash(req, 'success', '¡Pedido creado! Quedó en estado pendiente.');
  res.redirect('/client/home');
};

//  Perfil 
exports.getProfile = (req, res) => res.render('client/profile', { title: 'Mi perfil', profile: req.user });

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
  res.redirect('/client/profile');
};

//  Pedidos 
exports.orders = async (req, res) => {
  const orders = await Order.find({ client: req.user._id }).sort('-createdAt').populate('commerce', 'commerceName logo').lean();
  res.render('client/orders', { title: 'Mis pedidos', orders });
};

exports.orderDetail = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, client: req.user._id }).populate('commerce', 'commerceName logo').lean();
  if (!order) return res.redirect('/client/orders');
  res.render('client/order-detail', { title: 'Detalle del pedido', order, backUrl: '/client/orders' });
};

//  Direcciones 
exports.addresses = async (req, res) => {
  const addresses = await Address.find({ client: req.user._id }).sort('name').lean();
  res.render('client/addresses', { title: 'Mis direcciones', addresses });
};
exports.newAddress = (req, res) => res.render('client/address-form', { title: 'Nueva dirección', action: '/client/addresses/new', item: res.locals.old });
exports.createAddress = async (req, res) => {
  await Address.create({ client: req.user._id, name: req.body.name, description: req.body.description });
  flash(req, 'success', 'Dirección creada.');
  res.redirect('/client/addresses');
};
exports.editAddress = async (req, res) => {
  const item = await Address.findOne({ _id: req.params.id, client: req.user._id }).lean();
  if (!item) return res.redirect('/client/addresses');
  res.render('client/address-form', { title: 'Editar dirección', action: `/client/addresses/${item._id}/edit`, item });
};
exports.updateAddress = async (req, res) => {
  await Address.updateOne({ _id: req.params.id, client: req.user._id }, { name: req.body.name, description: req.body.description });
  flash(req, 'success', 'Dirección actualizada.');
  res.redirect('/client/addresses');
};
exports.confirmDeleteAddress = async (req, res) => {
  const item = await Address.findOne({ _id: req.params.id, client: req.user._id }).lean();
  if (!item) return res.redirect('/client/addresses');
  res.render('shared/confirm', { title: 'Eliminar dirección', message: '¿Está seguro que desea eliminar esta dirección?', detail: `${item.name} - ${item.description}`, action: `/client/addresses/${item._id}/delete`, cancelUrl: '/client/addresses' });
};
exports.deleteAddress = async (req, res) => {
  await Address.deleteOne({ _id: req.params.id, client: req.user._id });
  flash(req, 'success', 'Dirección eliminada.');
  res.redirect('/client/addresses');
};

//  Favoritos 
exports.favorites = async (req, res) => {
  const favs = await Favorite.find({ client: req.user._id }).populate({ path: 'commerce', match: { isActive: true }, select: 'commerceName logo' }).lean();
  res.render('client/favorites', { title: 'Mis favoritos', commerces: favs.map((f) => f.commerce).filter(Boolean) });
};
exports.toggleFavorite = async (req, res) => {
  const commerce = await User.findOne({ _id: req.params.commerceId, role: 'Commerce', isActive: true }).lean();
  if (!commerce) return back(req, res, '/client/home');
  const del = await Favorite.deleteOne({ client: req.user._id, commerce: commerce._id });
  if (!del.deletedCount) await Favorite.create({ client: req.user._id, commerce: commerce._id });
  back(req, res, '/client/home');
};
exports.removeFavorite = async (req, res) => {
  await Favorite.deleteOne({ client: req.user._id, commerce: req.params.commerceId });
  res.redirect('/client/favorites');
};
