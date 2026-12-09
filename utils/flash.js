exports.flash = (req, type, ...messages) => {
  req.session.flash = { type, messages: messages.flat() };
};
