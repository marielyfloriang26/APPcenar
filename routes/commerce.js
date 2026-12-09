const r = require('express').Router();
const c = require('../controllers/commerceController');
const V = require('../middlewares/validators');
const { requireRole } = require('../middlewares/auth');
const { uploadOne } = require('../config/multer');

r.use(requireRole('Commerce'));
r.get('/home', c.home);
r.get('/orders/:id', c.orderDetail);
r.post('/orders/:id/assign-delivery', c.assignDelivery);
r.get('/profile', c.getProfile);
r.post('/profile', uploadOne('logo'), V.profileCommerce, c.postProfile);

r.get('/categories', c.categories);
r.get('/categories/new', c.newCategory);
r.post('/categories/new', V.category, c.createCategory);
r.get('/categories/:id/edit', c.editCategory);
r.post('/categories/:id/edit', V.category, c.updateCategory);
r.get('/categories/:id/delete', c.confirmDeleteCategory);
r.post('/categories/:id/delete', c.deleteCategory);

r.get('/products', c.products);
r.get('/products/new', c.newProduct);
r.post('/products/new', uploadOne('image'), V.productCreate, c.createProduct);
r.get('/products/:id/edit', c.editProduct);
r.post('/products/:id/edit', uploadOne('image'), V.productEdit, c.updateProduct);
r.get('/products/:id/delete', c.confirmDeleteProduct);
r.post('/products/:id/delete', c.deleteProduct);
module.exports = r;
