const Configuration = require('../models/Configuration');
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
exports.getItbis = async () => {
  const c = await Configuration.findOne({ key: 'ITBIS' }).lean();
  const n = Number(c && c.value);
  return Number.isFinite(n) ? n : 18;
};
// (subtotal) * (itbis / 100) + subtotal
exports.calc = (subtotal, itbis) => {
  const itbisAmount = round2((subtotal * itbis) / 100);
  return { subtotal: round2(subtotal), itbisPercentage: itbis, itbisAmount, total: round2(subtotal + itbisAmount) };
};
