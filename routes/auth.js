const r = require('express').Router();
const c = require('../controllers/authController');
const V = require('../middlewares/validators');
const { guestOnly } = require('../middlewares/auth');
const { uploadOne } = require('../config/multer');

r.get('/login', guestOnly, c.getLogin);
r.post('/login', guestOnly, V.login, c.postLogin);
r.post('/logout', c.logout);
r.get('/register', guestOnly, c.getRegister);
r.post('/register', guestOnly, uploadOne('profileImage'), V.registerUser, c.postRegister);
r.get('/register-commerce', guestOnly, c.getRegisterCommerce);
r.post('/register-commerce', guestOnly, uploadOne('logo'), V.registerCommerce, c.postRegisterCommerce);
r.get('/activate/:token', c.activate);
r.get('/forgot-password', guestOnly, c.getForgot);
r.post('/forgot-password', guestOnly, V.forgot, c.postForgot);
r.get('/reset-password/:token', c.getReset);
r.post('/reset-password', V.reset, c.postReset);
module.exports = r;
