'use strict';
const { adminStatus, adminReveal, adminReset, checkPassword } = require('./_lib/core');
const { readJson, send, wrap } = require('./_lib/http');

module.exports = wrap(async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { ok: false });
  const body = await readJson(req);
  if (!checkPassword(body.password)) return send(res, 401, { ok: false, reason: 'bad_password' });
  if (body.action === 'status') return send(res, 200, { ok: true, ...(await adminStatus()) });
  if (body.action === 'reveal') return send(res, 200, await adminReveal(String(body.name || '')));
  if (body.action === 'reset') return send(res, 200, await adminReset());
  send(res, 400, { ok: false, reason: 'bad_action' });
});
