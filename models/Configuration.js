const { Schema, model } = require('mongoose');
module.exports = model('Configuration', new Schema({
  key: { type: String, required: true, unique: true },
  value: { type: String, required: true },
}, { timestamps: true }));
