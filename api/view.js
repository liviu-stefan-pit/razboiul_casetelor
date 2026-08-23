'use strict';

const { getCloudDeps } = require('../src/cloudDeps');
const { handleView, wrap } = require('../src/httpHandlers');

module.exports = async (req, res) => {
  if (req.method !== 'GET') {
    res.statusCode = 405;
    res.end();
    return;
  }
  const deps = getCloudDeps();
  const url = new URL(req.url, 'http://localhost');
  await wrap(res, () => handleView(deps, Object.fromEntries(url.searchParams)));
};
