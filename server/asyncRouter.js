const express = require('express');

function wrapAsync(handler) {
  if (handler.length === 4) return handler;
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function asyncRouter() {
  const router = express.Router();
  for (const method of ['get', 'post', 'put', 'delete', 'patch', 'all', 'use']) {
    const register = router[method].bind(router);
    router[method] = (...args) => register(...args.map((arg) => (
      typeof arg === 'function' ? wrapAsync(arg) : arg
    )));
  }
  return router;
}

module.exports = asyncRouter;
