const r = require('express').Router();
const c = require('../controllers/deliveryController');
const V = require('../middlewares/validators');
const { requireRole } = require('../middlewares/auth');
const { uploadOne } = require('../config/multer');

r.use(requireRole('Delivery'));
r.get('/home', c.home);
r.get('/orders/:id', c.orderDetail);
r.post('/orders/:id/complete', c.complete);
r.get('/profile', c.getProfile);
r.post('/profile', uploadOne('profileImage'), V.profileUser, c.postProfile);
module.exports = r;
