const { Schema, model } = require('mongoose');
const userSchema = new Schema(
  {
    role: { type: String, enum: ['Client', 'Delivery', 'Commerce', 'Admin'], required: true, index: true },
    firstName: String,
    lastName: String,
    userName: { type: String, required: true, unique: true, lowercase: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: String,
    cedula: String, // solo administradores
    password: { type: String, required: true },
    profileImage: String,
    isActive: { type: Boolean, default: false },
    isDefault: { type: Boolean, default: false }, // admin por defecto no modificable
    isAvailable: { type: Boolean, default: true }, // solo delivery
    // Campos de Commerce
    commerceName: String,
    logo: String,
    openingTime: String,
    closingTime: String,
    commerceType: { type: Schema.Types.ObjectId, ref: 'CommerceType' },
    // Tokens
    activationToken: String,
    resetToken: String,
    resetTokenExpires: Date,
  },
  { timestamps: true }
);
module.exports = model('User', userSchema);
