const mongoose = require('mongoose');
module.exports = async function connectDB() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URL;
  if (!uri) throw new Error('Falta la variable MONGODB_URI');
  await mongoose.connect(uri);
  console.log(`MongoDB conectado (${mongoose.connection.name})`);
};
