const { Schema, model } = require('mongoose');
module.exports = model('Category', new Schema({
  commerce: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
}, { timestamps: true }));
