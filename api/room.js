'use strict';

const { getCloudDeps } = require('../src/cloudDeps');
const { handleCreateRoom, handleRoomMeta, wrap, readBody } = require('../src/httpHandlers');

module.exports = async (req, res) => {
  const deps = getCloudDeps();
  if (req.method === 'GET') {
    const url = new URL(req.url, 'http://localhost');
    await wrap(res, () => handleRoomMeta(deps, Object.fromEntries(url.searchParams)));
    return;
  }
  if (req.method === 'POST') {
    const body = await readBody(req);
    await wrap(res, () => handleCreateRoom(deps, body));
    return;
  }
  res.statusCode = 405;
  res.end();
};
