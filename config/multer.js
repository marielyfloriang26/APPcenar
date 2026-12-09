const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const { UPLOAD_DIR } = require('./paths');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) =>
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    /^image\/(png|jpe?g|gif|webp)$/.test(file.mimetype)
      ? cb(null, true)
      : cb(new Error('Solo se permiten imágenes (png, jpg, gif, webp).')),
});

// Sube un archivo si falla, vuelve al formulario con un mensaje
exports.uploadOne = (field) => (req, res, next) =>
  upload.single(field)(req, res, (err) => {
    if (err) {
      req.session.flash = {
        type: 'danger',
        messages: [err.code === 'LIMIT_FILE_SIZE' ? 'La imagen no puede superar los 5 MB.' : err.message],
      };
      return res.redirect(req.get('referer') || '/');
    }
    next();
  });
