const LABELS = { Pending: 'Pendiente', InProgress: 'En proceso', Completed: 'Completado' };
const CLASSES = { Pending: 'warning text-dark', InProgress: 'info text-dark', Completed: 'success' };
module.exports = {
  concat: (...args) => args.slice(0, -1).join(''),
  eq: (a, b) => String(a) === String(b),
  or: (a, b) => a || b,
  gt: (a, b) => a > b,
  len: (arr) => (arr ? arr.length : 0),
  money: (n) => 'RD$ ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
  date: (d) => (d ? new Date(d).toLocaleString('es-DO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Santo_Domingo' }) : ''),
  statusLabel: (s) => LABELS[s] || s,
  statusClass: (s) => CLASSES[s] || 'secondary',
  selected: (a, b) => (String(a) === String(b) ? 'selected' : ''),
};
