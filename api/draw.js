'use strict';
const { draw } = require('./_lib/core');
const { readJson, send, wrap } = require('./_lib/http');

module.exports = wrap(async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  const body = await readJson(req);
  const result = await draw(String(body.name || ''), body.nonce);
  send(res, 200, result);
});
