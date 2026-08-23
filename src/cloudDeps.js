'use strict';

const config = require('../config/game_config.json');
const { createMemoryStore } = require('./store/roomStore');
const { createRedisStore } = require('./store/redisStore');
const { createPusherBus } = require('./realtime/pusherBus');

let cached = null;

function realtimeMode(env = process.env) {
  return env.REALTIME === 'pusher' ? 'pusher' : 'memory';
}

function publicUrlFrom(env = process.env) {
  if (env.PUBLIC_URL) return env.PUBLIC_URL.replace(/\/$/, '');
  if (env.VERCEL_URL) return `https://${env.VERCEL_URL}`;
  return '';
}

function createCloudDeps(env = process.env) {
  const realtime = realtimeMode(env);
  const store = realtime === 'pusher'
    ? createRedisStore({
      url: env.UPSTASH_REDIS_REST_URL,
      token: env.UPSTASH_REDIS_REST_TOKEN,
    })
    : createMemoryStore();
  const bus = realtime === 'pusher' ? createPusherBus({
    appId: env.PUSHER_APP_ID,
    key: env.PUSHER_KEY,
    secret: env.PUSHER_SECRET,
    cluster: env.PUSHER_CLUSTER,
  }) : { kind: 'memory', publish: async () => {} };
  return {
    store,
    bus,
    config,
    realtime,
    publicUrl: publicUrlFrom(env),
    env,
  };
}

function getCloudDeps(env = process.env) {
  if (!cached) cached = createCloudDeps(env);
  return cached;
}

module.exports = {
  realtimeMode,
  publicUrlFrom,
  createCloudDeps,
  getCloudDeps,
};
