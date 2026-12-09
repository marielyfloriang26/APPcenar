const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Configuration = require('../models/Configuration');

// Crea el admin por defecto no modificable y la configuracion ITBIS si no existen
module.exports = async function seed() {
  const exists = await User.findOne({ isDefault: true });
  if (!exists) {
    await User.create({
      role: 'Admin',
      firstName: 'Administrador',
      lastName: 'Por defecto',
      cedula: '000-0000000-0',
      userName: (process.env.ADMIN_USER || 'admin').toLowerCase(),
      email: (process.env.ADMIN_EMAIL || 'admin@appcenar.com').toLowerCase(),
      password: await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin123*', 10),
      isActive: true,
      isDefault: true,
    });
    console.log('Admin por defecto creado');
  }
  await Configuration.updateOne({ key: 'ITBIS' }, { $setOnInsert: { value: '18' } }, { upsert: true });
};
