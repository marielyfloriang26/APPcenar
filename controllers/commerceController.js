const User = require('../models/User');
const Category = require('../models/Category');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { flash } = require('../utils/flash');
const { fileUrl, removeUpload } = require('../utils/files');

//  Home, pedidos del comercio 
exports.home = async (req, res) => {
  const status = ['Pending', 'InProgress', 'Completed'].includes(req.query.status) ? req.query.status : '';
  const filter = { commerce: req.user._id };
  if (status) filter.status = status;
  const orders = await Order.find(filter).sort('-createdAt').lean();
  res.render('commerce/home', { title: 'Pedidos recibidos', orders, status });
};

exports.orderDetail = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, commerce: req.user._id }).lean();
  if (!order) return res.redirect('/commerce/home');
  order.commerce = req.user;
  res.render('commerce/order-detail', { title: 'Detalle del pedido', order, backUrl: '/commerce/home', canAssign: order.status === 'Pending' });
};

exports.assignDelivery = async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, commerce: req.user._id });
  if (!order || order.status !== 'Pending') {
    flash(req, 'danger', 'Solo se puede asignar delivery a pedidos pendientes.');
    return res.redirect('/commerce/home');
  }
  // Toma el primer delivery activo y disponible y lo marca ocupado en una sola operacion, evita doble asignacion
  const delivery = await User.findOneAndUpdate(
    { role: 'Delivery', isActive: true, isAvailable: true },
    { isAvailable: false },
    { sort: { createdAt: 1 } }
  );
  if (!delivery) {
    flash(req, 'warning', 'No hay delivery disponible en este momento, intenta más tarde.');
    return res.redirect(`/commerce/orders/${order._id}`);
  }
  order.delivery = delivery._id;
  order.status = 'InProgress';
  await order.save();
  flash(req, 'success', 'Delivery asignado. El pedido está en proceso.');
  res.redirect(`/commerce/orders/${order._id}`);
};

//  Perfil 
exports.getProfile = (req, res) => res.render('commerce/profile', { title: 'Perfil del comercio', profile: req.user });
exports.postProfile = async (req, res) => {
  const user = await User.findById(req.user._id);
  const { email, phone, openingTime, closingTime } = req.body;
  Object.assign(user, { email, phone, openingTime, closingTime });
  if (req.file) {
    removeUpload(user.logo);
    user.logo = fileUrl(req.file);
  }
  await user.save();
  flash(req, 'success', 'Perfil actualizado.');
  res.redirect('/commerce/profile');
};

//  Categorias 
exports.categories = async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find({ commerce: req.user._id }).sort('name').lean(),
    Product.aggregate([{ $match: { commerce: req.user._id } }, { $group: { _id: '$category', n: { $sum: 1 } } }]),
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  categories.forEach((c) => (c.productCount = map[String(c._id)] || 0));
  res.render('commerce/categories', { title: 'Categorías', categories });
};
exports.newCategory = (req, res) => res.render('commerce/category-form', { title: 'Nueva categoría', action: '/commerce/categories/new', item: res.locals.old });
exports.createCategory = async (req, res) => {
  await Category.create({ commerce: req.user._id, name: req.body.name, description: req.body.description });
  flash(req, 'success', 'Categoría creada.');
  res.redirect('/commerce/categories');
};
exports.editCategory = async (req, res) => {
  const item = await Category.findOne({ _id: req.params.id, commerce: req.user._id }).lean();
  if (!item) return res.redirect('/commerce/categories');
  res.render('commerce/category-form', { title: 'Editar categoría', action: `/commerce/categories/${item._id}/edit`, item });
};
exports.updateCategory = async (req, res) => {
  await Category.updateOne({ _id: req.params.id, commerce: req.user._id }, { name: req.body.name, description: req.body.description });
  flash(req, 'success', 'Categoría actualizada.');
  res.redirect('/commerce/categories');
};
exports.confirmDeleteCategory = async (req, res) => {
  const item = await Category.findOne({ _id: req.params.id, commerce: req.user._id }).lean();
  if (!item) return res.redirect('/commerce/categories');
  const n = await Product.countDocuments({ category: item._id });
  res.render('shared/confirm', {
    title: 'Eliminar categoría', message: '¿Está seguro que desea eliminar esta categoría?',
    detail: n ? `Se eliminarán también los ${n} producto(s) de esta categoría.` : item.name,
    action: `/commerce/categories/${item._id}/delete`, cancelUrl: '/commerce/categories',
  });
};
exports.deleteCategory = async (req, res) => {
  const cat = await Category.findOne({ _id: req.params.id, commerce: req.user._id });
  if (cat) {
    const prods = await Product.find({ category: cat._id });
    prods.forEach((p) => removeUpload(p.image));
    await Product.deleteMany({ category: cat._id }); // integridad: los productos no quedan huerfanos
    await cat.deleteOne();
  }
  flash(req, 'success', 'Categoría eliminada.');
  res.redirect('/commerce/categories');
};

//  Productos 
exports.products = async (req, res) => {
  const products = await Product.find({ commerce: req.user._id }).sort('name').populate('category', 'name').lean();
  res.render('commerce/products', { title: 'Productos', products });
};
const formCategories = (req) => Category.find({ commerce: req.user._id }).sort('name').lean();
exports.newProduct = async (req, res) => {
  const categories = await formCategories(req);
  if (!categories.length) {
    flash(req, 'warning', 'Primero debes crear al menos una categoría.');
    return res.redirect('/commerce/categories/new');
  }
  res.render('commerce/product-form', { title: 'Nuevo producto', action: '/commerce/products/new', item: { ...res.locals.old, category: res.locals.old.categoryId }, categories });
};
exports.createProduct = async (req, res) => {
  const { name, description, price, categoryId } = req.body;
  await Product.create({ commerce: req.user._id, category: categoryId, name, description, price, image: fileUrl(req.file) });
  flash(req, 'success', 'Producto creado.');
  res.redirect('/commerce/products');
};
exports.editProduct = async (req, res) => {
  const item = await Product.findOne({ _id: req.params.id, commerce: req.user._id }).lean();
  if (!item) return res.redirect('/commerce/products');
  res.render('commerce/product-form', { title: 'Editar producto', action: `/commerce/products/${item._id}/edit`, item, categories: await formCategories(req) });
};
exports.updateProduct = async (req, res) => {
  const product = await Product.findOne({ _id: req.params.id, commerce: req.user._id });
  if (!product) return res.redirect('/commerce/products');
  const { name, description, price, categoryId } = req.body;
  Object.assign(product, { name, description, price, category: categoryId });
  if (req.file) {
    removeUpload(product.image);
    product.image = fileUrl(req.file);
  }
  await product.save();
  flash(req, 'success', 'Producto actualizado.');
  res.redirect('/commerce/products');
};
exports.confirmDeleteProduct = async (req, res) => {
  const item = await Product.findOne({ _id: req.params.id, commerce: req.user._id }).lean();
  if (!item) return res.redirect('/commerce/products');
  res.render('shared/confirm', { title: 'Eliminar producto', message: '¿Está seguro que desea eliminar este producto?', detail: item.name, action: `/commerce/products/${item._id}/delete`, cancelUrl: '/commerce/products' });
};
exports.deleteProduct = async (req, res) => {
  const p = await Product.findOneAndDelete({ _id: req.params.id, commerce: req.user._id });
  if (p) removeUpload(p.image);
  flash(req, 'success', 'Producto eliminado.');
  res.redirect('/commerce/products');
};
