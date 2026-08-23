'use strict';

const { getCloudDeps } = require('../src/cloudDeps');
const { handleClientConfig, wrap } = require('../src/httpHandlers');

module.exports = async (req, res) => {
  const deps = getCloudDeps();
  await wrap(res, () => handleClientConfig(deps));
};
