const fs = require('fs');
const path = require('path');
const { UPLOAD_DIR } = require('../config/paths');
exports.fileUrl = (file) => (file ? `/uploads/${file.filename}` : undefined);
exports.removeUpload = (url) => {
  if (url && url.startsWith('/uploads/')) fs.unlink(path.join(UPLOAD_DIR, path.basename(url)), () => {});
};
