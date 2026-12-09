const HOMES = { Client: '/client/home', Commerce: '/commerce/home', Delivery: '/delivery/home', Admin: '/admin/home' };
exports.homeFor = (role) => HOMES[role] || '/auth/login';
