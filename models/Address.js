const { Schema, model } = require('mongoose');
module.exports = model('Address', new Schema({
  client: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
}, { timestamps: true }));
