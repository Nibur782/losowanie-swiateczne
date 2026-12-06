'use strict';
const { getState } = require('./_lib/core');
const { send, wrap } = require('./_lib/http');

module.exports = wrap(async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { ok: false });
  send(res, 200, await getState());
});
