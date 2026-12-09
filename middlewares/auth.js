const { flash } = require('../utils/flash');
const { homeFor } = require('../utils/roles');

const requireAuth = (req, res, next) => {
  if (!req.user) {
    flash(req, 'warning', 'Debes iniciar sesión para continuar.');
    return res.redirect('/auth/login');
  }
  next();
};
// Solo permite el rol indicado, si es otro rol lo manda a su propio Home
const requireRole = (role) => [
  requireAuth,
  (req, res, next) => (req.user.role === role ? next() : res.redirect(homeFor(req.user.role))),
];
// Si ya hay sesion, redirige al Home del rol pantalla de login/registro
const guestOnly = (req, res, next) => (req.user ? res.redirect(homeFor(req.user.role)) : next());

module.exports = { requireAuth, requireRole, guestOnly };
