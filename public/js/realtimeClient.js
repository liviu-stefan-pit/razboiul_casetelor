'use strict';

(function (global) {
  function roomFromUrl() {
    try {
      return (new URLSearchParams(location.search).get('room') || '').toUpperCase();
    } catch {
      return '';
    }
  }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      const existing = document.querySelector('script[src="' + src + '"]');
      if (existing) {
        if (existing.getAttribute('data-loaded') === '1') resolve();
        else existing.addEventListener('load', function () { resolve(); });
        return;
      }
      const el = document.createElement('script');
      el.src = src;
      el.onload = function () {
        el.setAttribute('data-loaded', '1');
        resolve();
      };
      el.onerror = reject;
      document.head.appendChild(el);
    });
  }

  function hostTokenKey(room) { return 'hostToken:' + room; }
  function playerTokenKey(room) { return 'playerToken:' + room; }
  function playerIdKey(room) { return 'playerId:' + room; }

  function readHostToken(room) {
    try { return sessionStorage.getItem(hostTokenKey(room)) || ''; } catch { return ''; }
  }
  function readPlayerToken(room) {
    try { return sessionStorage.getItem(playerTokenKey(room)) || ''; } catch { return ''; }
  }
  function readPlayerId(room) {
    try { return localStorage.getItem(playerIdKey(room)) || ''; } catch { return ''; }
  }

  function postJson(url, body) {
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    }).then(function (res) { return res.json(); });
  }

  function fire(listeners, ev, payload) {
    (listeners[ev] || []).forEach(function (fn) {
      try { fn(payload); } catch (err) { console.error(err); }
    });
  }

  function connect(opts) {
    const listeners = {};
    const pending = [];
    let emitImpl = null;
    const room = (opts && opts.room) || roomFromUrl();
    const role = (opts && opts.role) || 'player';
    window.__roomCode = room;

    const socket = {
      on: function (ev, fn) {
        (listeners[ev] = listeners[ev] || []).push(fn);
      },
      emit: function (ev, payload) {
        if (emitImpl) emitImpl(ev, payload);
        else pending.push([ev, payload]);
      },
    };

    function ready(fn) {
      emitImpl = fn;
      pending.splice(0).forEach(function (item) { emitImpl(item[0], item[1]); });
    }

    function pusherEmit(ev, payload) {
      const base = Object.assign({ room: room }, payload || {});
      if (role === 'tv') base.hostToken = readHostToken(room);
      else {
        base.playerId = readPlayerId(room);
        base.token = readPlayerToken(room);
      }

      function refetch() {
        const q = new URLSearchParams({ room: room });
        if (role === 'tv') q.set('hostToken', readHostToken(room));
        else {
          q.set('playerId', readPlayerId(room));
          q.set('token', readPlayerToken(room));
        }
        fetch('/api/view?' + q.toString())
          .then(function (res) { return res.json(); })
          .then(function (data) {
            if (data && data.ok && data.view) fire(listeners, 'stateUpdate', data.view);
          })
          .catch(function () {});
      }

      if (ev === 'tvRegister') {
        refetch();
        return;
      }
      if (ev === 'join') {
        postJson('/api/join', {
          room: room,
          name: payload && payload.name,
          playerId: payload && payload.playerId,
          token: readPlayerToken(room),
        }).then(function (data) {
          if (!data || !data.ok) {
            fire(listeners, 'error', { message: (data && data.message) || 'Nu am putut intra.' });
            return;
          }
          try {
            sessionStorage.setItem(playerTokenKey(room), data.token);
            localStorage.setItem(playerIdKey(room), data.playerId);
          } catch { /* ignore */ }
          fire(listeners, 'joined', data);
          refetch();
        });
        return;
      }
      const cmds = {
        startGame: 1,
        rematch: 1,
        setGameMode: 1,
        kickPlayer: 1,
        debug: 1,
        nightAction: 1,
        vote: 1,
        chatMessage: 1,
      };
      if (!cmds[ev]) return;
      const body = Object.assign({ cmd: ev }, base);
      if (ev === 'debug') body.debugCmd = payload && payload.cmd;
      if (ev === 'kickPlayer') body.targetId = payload && payload.playerId;
      postJson('/api/action', body).then(function (data) {
        if (data && data.ok === false) {
          fire(listeners, 'error', { message: data.message || 'Cerere eșuată.' });
        }
      });
    }

    fetch('/api/config')
      .then(function (res) { return res.json(); })
      .then(function (cfg) {
        window.__realtime = cfg.realtime || 'socket';
        if (cfg.realtime === 'pusher') {
          return loadScript('https://js.pusher.com/8.4.0/pusher.min.js').then(function () {
            const pusher = new global.Pusher(cfg.pusherKey, {
              cluster: cfg.pusherCluster,
              authEndpoint: '/api/pusher-auth',
              auth: {
                params: {
                  room: room,
                  hostToken: readHostToken(room),
                  token: readPlayerToken(room),
                  playerId: readPlayerId(room),
                },
              },
            });
            function bind(ch, ev) {
              ch.bind(ev, function (payload) { fire(listeners, ev, payload); });
            }
            const pub = pusher.subscribe('room-' + room);
            bind(pub, 'phaseChange');
            bind(pub, 'chatBroadcast');
            bind(pub, 'gameEvent');
            bind(pub, 'gameOver');
            pub.bind('dirty', function () {
              socket.emit('tvRegister');
            });
            if (role === 'tv') {
              bind(pusher.subscribe('private-tv-' + room), 'stateUpdate');
            }
            const pid = readPlayerId(room);
            if (pid) {
              const priv = pusher.subscribe('private-player-' + pid);
              bind(priv, 'stateUpdate');
              bind(priv, 'privateMessage');
              bind(priv, 'chatBroadcast');
            }
            setInterval(function () {
              if (document.visibilityState === 'hidden') return;
              if (!room) return;
              postJson('/api/tick', { room: room });
            }, 1000);
            ready(pusherEmit);
            fire(listeners, 'connect', {});
          });
        }
        return loadScript('/socket.io/socket.io.js').then(function () {
          const real = global.io({ query: { room: room } });
          ['connect', 'stateUpdate', 'phaseChange', 'chatBroadcast', 'privateMessage', 'gameOver', 'error', 'joined', 'kicked', 'disconnect', 'gameEvent'].forEach(function (ev) {
            real.on(ev, function (payload) { fire(listeners, ev, payload); });
          });
          ready(function (ev, payload) { real.emit(ev, payload); });
          if (real.connected) fire(listeners, 'connect', {});
        });
      })
      .catch(function (err) {
        console.error(err);
      });

    return socket;
  }

  global.RealtimeClient = {
    connect: connect,
    roomFromUrl: roomFromUrl,
    hostTokenKey: hostTokenKey,
    playerTokenKey: playerTokenKey,
    playerIdKey: playerIdKey,
  };
})(window);
