const { Schema, model } = require('mongoose');
const itemSchema = new Schema({
  product: { type: Schema.Types.ObjectId, ref: 'Product' },
  name: String,
  image: String,
  price: Number,
}, { _id: false });
module.exports = model('Order', new Schema({
  client: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  commerce: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  delivery: { type: Schema.Types.ObjectId, ref: 'User', index: true },
  address: { type: Schema.Types.ObjectId, ref: 'Address' },
  addressName: String,        // copia de la direccion al momento del pedido
  addressDescription: String,
  items: [itemSchema],
  subtotal: Number,
  itbisPercentage: Number,
  itbisAmount: Number,
  total: Number,
  status: { type: String, enum: ['Pending', 'InProgress', 'Completed'], default: 'Pending', index: true },
}, { timestamps: true }));
