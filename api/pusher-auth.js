'use strict';

const { getCloudDeps } = require('../src/cloudDeps');
const { handlePusherAuth, wrap, readBody } = require('../src/httpHandlers');

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end();
    return;
  }
  const deps = getCloudDeps();
  const body = await readBody(req);
  await wrap(res, () => handlePusherAuth(deps, body));
};
