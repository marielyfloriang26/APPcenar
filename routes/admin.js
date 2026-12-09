const r = require('express').Router();
const c = require('../controllers/adminController');
const V = require('../middlewares/validators');
const { requireRole } = require('../middlewares/auth');
const { uploadOne } = require('../config/multer');

r.use(requireRole('Admin'));
r.get('/home', c.dashboard);
r.get('/clients', c.clients);
r.get('/deliveries', c.deliveries);
r.get('/commerces', c.commerces);
r.post('/users/:id/toggle', c.toggleStatus);

r.get('/config', c.config);
r.get('/config/edit', c.editConfig);
r.post('/config/edit', V.config, c.updateConfig);

r.get('/admins', c.admins);
r.get('/admins/new', c.newAdmin);
r.post('/admins/new', V.adminCreate, c.createAdmin);
r.get('/admins/:id/edit', c.editAdmin);
r.post('/admins/:id/edit', V.adminEdit, c.updateAdmin);

r.get('/types', c.types);
r.get('/types/new', c.newType);
r.post('/types/new', uploadOne('icon'), V.commerceTypeCreate, c.createType);
r.get('/types/:id/edit', c.editType);
r.post('/types/:id/edit', uploadOne('icon'), V.commerceTypeEdit, c.updateType);
r.get('/types/:id/delete', c.confirmDeleteType);
r.post('/types/:id/delete', c.deleteType);
module.exports = r;
