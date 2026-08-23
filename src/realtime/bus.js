'use strict';

function publicRoomChannel(code) {
  return `room-${String(code).toUpperCase()}`;
}

function tvChannel(code) {
  return `private-tv-${String(code).toUpperCase()}`;
}

function playerChannel(playerId) {
  return `private-player-${playerId}`;
}

function parseChannel(channel) {
  const name = String(channel || '');
  if (name.startsWith('private-tv-')) {
    return { kind: 'tv', code: name.slice('private-tv-'.length) };
  }
  if (name.startsWith('private-player-')) {
    return { kind: 'player', playerId: name.slice('private-player-'.length) };
  }
  if (name.startsWith('room-')) {
    return { kind: 'room', code: name.slice('room-'.length) };
  }
  return { kind: 'unknown', name };
}

async function publishEffects(bus, state, effects, views = {}) {
  if (!bus || !state) return;
  const code = state.roomCode;
  if (!code) return;
  const list = effects || [];
  let dirty = false;
  for (const item of list) {
    if (item.kind === 'phaseChange') {
      await bus.publish(publicRoomChannel(code), 'phaseChange', item.payload);
      dirty = true;
    } else if (item.kind === 'chat' && item.msg) {
      if (item.msg.channel === 'public') {
        await bus.publish(publicRoomChannel(code), 'chatBroadcast', item.msg);
      }
      if (item.msg.channel === 'mafia') {
        for (const p of state.players) {
          if (p.faction === 'cartel' && p.alive) {
            await bus.publish(playerChannel(p.id), 'chatBroadcast', item.msg);
          }
        }
      }
      if (item.msg.channel === 'dead') {
        for (const p of state.players) {
          if (!p.alive) await bus.publish(playerChannel(p.id), 'chatBroadcast', item.msg);
        }
      }
      dirty = true;
    } else if (item.kind === 'gameEvent' && item.event) {
      await bus.publish(publicRoomChannel(code), 'gameEvent', {
        text: item.event.text,
        type: item.event.type,
      });
      dirty = true;
    } else if (item.kind === 'privateMessage' && item.playerId) {
      await bus.publish(playerChannel(item.playerId), 'privateMessage', item.msg);
    } else if (item.kind === 'gameOver') {
      await bus.publish(publicRoomChannel(code), 'gameOver', item.payload);
      dirty = true;
    } else if (item.kind === 'broadcast') {
      dirty = true;
    }
  }
  if (!dirty) return;
  await bus.publish(publicRoomChannel(code), 'dirty', { type: 'dirty' });
  if (typeof views.tv === 'function') {
    await bus.publish(tvChannel(code), 'stateUpdate', views.tv());
  }
  if (typeof views.player === 'function') {
    for (const p of state.players) {
      if (p.isBot) continue;
      await bus.publish(playerChannel(p.id), 'stateUpdate', views.player(p.id));
    }
  }
}

module.exports = {
  publicRoomChannel,
  tvChannel,
  playerChannel,
  parseChannel,
  publishEffects,
};
