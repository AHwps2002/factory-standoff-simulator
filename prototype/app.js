/* global FactoryStandoffEngine */
(function () {
  'use strict';

  const E = window.FactoryStandoffEngine;
  const SQRT3 = Math.sqrt(3);
  const HEX_SIZE = 50;
  const ORIGIN_X = 52;
  const ORIGIN_Y = 58;
  const VIEW_W = 880;
  const VIEW_H = 642;

  const TERRAIN_GLYPH = {
    building: '厂',
    wall: '墙',
    barricade: '障',
    wire: '网',
    shutter: '卷',
    road: '路',
    concrete: '地',
    grass: '草',
    gap: '缺',
    gate: '开'
  };

  const VEHICLE_TYPES = { water: true, jammer: true, engineer: true };
  const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const ROOM_LENGTH = 5;

  const els = {};

  let game = null;
  let selectedId = null;
  let actionMode = null; // 'breach' | 'dismantle' | 'build'
  let resultShown = false;
  let resultTimer = null;
  let toastTimer = null;
  let online = null;
  let onlineTab = 'create';

  function cacheEls() {
    els.board = document.getElementById('board');
    els.visionSide = document.getElementById('visionSide');
    els.roundValue = document.getElementById('roundValue');
    els.phaseValue = document.getElementById('phaseValue');
    els.pressureValue = document.getElementById('pressureValue');
    els.pressureBar = document.getElementById('pressureBar');
    els.chargeValue = document.getElementById('chargeValue');
    els.endPhaseBtn = document.getElementById('endPhaseBtn');
    els.selectionPanel = document.getElementById('selectionPanel');
    els.selectionKicker = document.getElementById('selectionKicker');
    els.logList = document.getElementById('logList');
    els.logCount = document.getElementById('logCount');
    els.terrainBody = document.getElementById('terrainBody');
    els.hintBar = document.getElementById('hintBar');
    els.toast = document.getElementById('toast');
    els.rulesDialog = document.getElementById('rulesDialog');
    els.rulesBtn = document.getElementById('rulesBtn');
    els.closeRulesBtn = document.getElementById('closeRulesBtn');
    els.closeRulesX = document.getElementById('closeRulesX');
    els.restartBtn = document.getElementById('restartBtn');
    els.resultDialog = document.getElementById('resultDialog');
    els.resultBand = document.getElementById('resultBand');
    els.resultEyebrow = document.getElementById('resultEyebrow');
    els.resultTitle = document.getElementById('resultTitle');
    els.resultText = document.getElementById('resultText');
    els.resultStats = document.getElementById('resultStats');
    els.closeResultBtn = document.getElementById('closeResultBtn');
    els.newGameBtn = document.getElementById('newGameBtn');

    els.onlineBtn = document.getElementById('onlineBtn');
    els.onlineBar = document.getElementById('onlineBar');
    els.onlineBarDot = document.getElementById('onlineBarDot');
    els.onlineBarText = document.getElementById('onlineBarText');
    els.onlineBarRoomBtn = document.getElementById('onlineBarRoomBtn');
    els.onlineBarLeaveBtn = document.getElementById('onlineBarLeaveBtn');
    els.onlineDialog = document.getElementById('onlineDialog');
    els.onlineCloseX = document.getElementById('closeOnlineX');
    els.onlineCloseBtn = document.getElementById('onlineCloseBtn');
    els.onlineLeaveBtn = document.getElementById('onlineLeaveBtn');
    els.onlineReconnectBtn = document.getElementById('onlineReconnectBtn');
    els.onlineCreateTab = document.getElementById('onlineCreateTab');
    els.onlineJoinTab = document.getElementById('onlineJoinTab');
    els.onlineCreatePanel = document.getElementById('onlineCreatePanel');
    els.onlineJoinPanel = document.getElementById('onlineJoinPanel');
    els.onlineRoomCode = document.getElementById('onlineRoomCode');
    els.onlineSideSelect = document.getElementById('onlineSideSelect');
    els.onlineCreateBtn = document.getElementById('onlineCreateBtn');
    els.onlineStartBtn = document.getElementById('onlineStartBtn');
    els.onlineCreateStatus = document.getElementById('onlineCreateStatus');
    els.onlineCreateDot = document.getElementById('onlineCreateDot');
    els.onlineCopyCodeBtn = document.getElementById('onlineCopyCodeBtn');
    els.onlineCopyLinkBtn = document.getElementById('onlineCopyLinkBtn');
    els.onlineJoinCode = document.getElementById('onlineJoinCode');
    els.onlineJoinBtn = document.getElementById('onlineJoinBtn');
    els.onlineJoinStatus = document.getElementById('onlineJoinStatus');
    els.onlineJoinDot = document.getElementById('onlineJoinDot');
  }

  function esc(value) {
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function parseHex(value) {
    const parts = String(value).split(',');
    return { r: Number(parts[0]), c: Number(parts[1]) };
  }

  function centerFor(r, c) {
    return {
      x: ORIGIN_X + (c + 0.5 * (r & 1)) * SQRT3 * HEX_SIZE,
      y: ORIGIN_Y + r * 1.5 * HEX_SIZE
    };
  }

  function hexPoints(x, y) {
    const p = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 90);
      p.push((x + HEX_SIZE * Math.cos(angle)).toFixed(2) + ',' + (y + HEX_SIZE * Math.sin(angle)).toFixed(2));
    }
    return p.join(' ');
  }

  function isVehicle(u) {
    return !!VEHICLE_TYPES[u.type];
  }

  function isPristine(u) {
    return !!u && !u.moved && !u.boostUsed && !u.acted && !u.activated;
  }

  function otherSide(side) {
    return side === 'police' ? 'workers' : 'police';
  }

  function displayRoomCode(code) {
    return 'FS-' + String(code || '');
  }

  function normalizeRoomCode(value) {
    let code = String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.slice(0, 2) === 'FS') code = code.slice(2);
    return code;
  }

  function makeRoomCode() {
    const bytes = new Uint8Array(ROOM_LENGTH);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    }
    let code = '';
    for (let i = 0; i < bytes.length; i++) code += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
    return code;
  }

  function peerIdForRoom(code) {
    return 'factory-standoff-' + String(code || '').toLowerCase();
  }

  function viewingSide() {
    return online && online.mySide ? online.mySide : game.phase;
  }

  function canLocalAct() {
    if (!online) return true;
    return !!(online.started && online.connected && online.mySide === game.phase);
  }

  function onlineLockCopy() {
    if (!online) return null;
    if (online.status === 'error') {
      return {
        kicker: '联机失败',
        title: '连接失败',
        body: online.message || '联机连接失败，请检查房间码和网络。'
      };
    }
    if (online.status === 'ended') {
      return {
        kicker: '联机结束',
        title: online.role === 'guest' ? '房主已离开' : '对手已离开',
        body: '当前联机房间已经结束。你可以离开房间，回到双人同屏；当前棋盘状态会保留。'
      };
    }
    if (!online.connected && online.status === 'disconnected') {
      return {
        kicker: '联机中断',
        title: '连接已断开',
        body: online.role === 'guest'
          ? '与房主的连接已断开。你可以尝试“重新连接”，或离开房间回到双人同屏。'
          : '对手已断开连接。可以等待对手重新加入，或离开房间。'
      };
    }
    if (!online.started) {
      if (online.role === 'host') {
        return {
          kicker: '等待房间',
          title: online.connected ? '对手已加入' : '等待对手加入',
          body: online.connected
            ? '对手已连接到房间。请点击“开始对局”开始联机对局。'
            : '房间已创建，正在等待对手输入房间码加入。你可以复制邀请链接发给对方。'
        };
      }
      return {
        kicker: '等待房主开始',
        title: online.connected ? '已进入房间' : '正在连接房主',
        body: online.connected
          ? '你已连接到房主，正在等待房主开始联机对局。'
          : '正在通过公共信令服务连接房主，请稍候。'
      };
    }
    if (!online.connected) {
      return {
        kicker: '联机中断',
        title: '连接已断开',
        body: online.role === 'guest'
          ? '与房主的连接已断开。你可以尝试“重新连接”，或离开房间回到双人同屏。'
          : '对手已断开连接。可以等待对手重新加入，或离开房间。'
      };
    }
    if (online.started && online.mySide !== game.phase) {
      return {
        kicker: '等待对手行动',
        title: '对方正在行动',
        body: '当前是' + E.getPhaseName(game.phase) + '。你只能看到己方视野内的单位，棋盘暂时锁定；对手结束行动后会自动同步。'
      };
    }
    return null;
  }

  function selectedUnit() {
    return selectedId ? E.getUnit(game, selectedId) : null;
  }

  function actionOptionsForSelected() {
    const sel = selectedUnit();
    if (!sel || !actionMode) return [];
    if (actionMode === 'breach') return E.getBreachOptions(game, sel.id);
    if (actionMode === 'dismantle') return E.getDismantleOptions(game, sel.id);
    if (actionMode === 'build') return E.getBuildOptions(game, sel.id);
    return [];
  }

  function aliveCount(side, type) {
    return game.units.filter(function (u) {
      return u.alive && u.side === side && (!type || u.type === type);
    }).length;
  }

  function gameResultTitle() {
    if (game.status === 'workers_win') return '工人方获胜';
    if (game.status === 'police_win') return '警察方获胜';
    return '双方妥协';
  }

  function setToast(text) {
    if (!els.toast) return;
    els.toast.textContent = text;
    els.toast.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove('show');
    }, 2400);
  }

  function beginResultTimer() {
    window.clearTimeout(resultTimer);
    if (resultShown) return;
    resultTimer = window.setTimeout(function () {
      if (game.status !== 'playing' && !resultShown) {
        resultShown = true;
        showResult();
      }
    }, 280);
  }

  function sendOnlineMessage(message) {
    if (!online || !online.conn || !online.conn.open) return false;
    try {
      online.conn.send(message);
      return true;
    } catch (err) {
      return false;
    }
  }

  function sendOnlineState() {
    if (!online || !online.started) return;
    sendOnlineMessage({ type: 'state', state: game });
  }

  function onlineErrorMessage(err) {
    const type = err && err.type;
    if (type === 'peer-unavailable') return '未找到该房间，请检查房间码。';
    if (type === 'unavailable-id') return '房间码已被占用，请重新创建房间。';
    if (type === 'network' || type === 'server-error' || type === 'socket-error') return '无法连接公共信令服务，请检查网络后重试。';
    if (type === 'webrtc' || type === 'negotiation-failed' || type === 'connection-failed') return '无法建立 P2P 直连，可能被网络或 NAT 阻挡。';
    if (type === 'browser-incompatible') return '当前浏览器不支持 WebRTC。';
    return '联机连接失败：' + (err && (err.message || err.type) ? (err.message || err.type) : '未知错误');
  }

  function updateOnlineUi() {
    const active = !!online;
    if (els.onlineBtn) els.onlineBtn.textContent = active ? '联机中' : '联机对战';
    if (els.restartBtn) els.restartBtn.disabled = !!(active && online.role !== 'host');

    if (els.onlineBar) {
      els.onlineBar.hidden = !active;
      if (active) {
        const room = displayRoomCode(online.roomCode);
        let text;
        let dot = '';
        if (online.status === 'error') {
          text = '房间 ' + room + ' · ' + (online.message || '联机失败');
          dot = 'err';
        } else if (online.status === 'ended') {
          text = '房间 ' + room + ' · ' + (online.role === 'guest' ? '房主已离开' : '对手已离开');
          dot = 'err';
        } else if (!online.started) {
          if (online.status === 'disconnected') {
            text = '房间 ' + room + ' · ' + (online.role === 'guest' ? '连接已断开' : '对手已断开');
            dot = 'err';
          } else if (online.role === 'host') {
            text = '房间 ' + room + ' · ' + (online.connected ? '对手已加入，等待你开始' : (online.status === 'creating' ? '正在创建房间' : '等待对手加入'));
            dot = online.connected ? 'on' : 'wait';
          } else {
            text = '房间 ' + room + ' · ' + (online.connected ? '已连接，等待房主开始' : '正在连接房主');
            dot = online.connected ? 'on' : 'wait';
          }
        } else if (!online.connected) {
          dot = 'err';
          text = '房间 ' + room + ' · ' + (online.role === 'guest' ? '连接已断开，可尝试重新连接' : '等待对手重新连接');
        } else if (game.status !== 'playing') {
          dot = 'on';
          text = '房间 ' + room + ' · 联机对局结束';
        } else if (online.mySide === game.phase) {
          dot = 'on';
          text = '房间 ' + room + ' · 你是' + E.getSideName(online.mySide) + ' · 轮到你行动';
        } else {
          dot = 'wait';
          text = '房间 ' + room + ' · 你是' + E.getSideName(online.mySide) + ' · 等待对手行动';
        }
        els.onlineBarDot.className = 'online-dot' + (dot ? ' ' + dot : '');
        els.onlineBarText.textContent = text;
      }
    }

    if (els.onlineDialog) {
      const host = active && online.role === 'host';
      const guest = active && online.role === 'guest';
      const onlineStatus = active ? online.status : 'idle';
      const dot = onlineStatus === 'error' || onlineStatus === 'ended' || onlineStatus === 'disconnected' ? 'err'
        : (onlineStatus === 'waiting' || onlineStatus === 'creating' || onlineStatus === 'lobby' || onlineStatus === 'connecting' ? 'wait'
          : (onlineStatus === 'playing' ? 'on' : ''));

      if (els.onlineRoomCode) els.onlineRoomCode.textContent = host && online.roomCode ? displayRoomCode(online.roomCode) : '------';
      if (els.onlineSideSelect) {
        if (host) els.onlineSideSelect.value = online.hostSide;
        els.onlineSideSelect.disabled = !!(host && online.started) || guest;
      }
      if (els.onlineCopyCodeBtn) els.onlineCopyCodeBtn.disabled = !(host && online.roomCode && online.status !== 'error');
      if (els.onlineCopyLinkBtn) els.onlineCopyLinkBtn.disabled = !(host && online.roomCode && online.status !== 'error');
      if (els.onlineCreateBtn) els.onlineCreateBtn.disabled = active && online.status !== 'error';
      if (els.onlineJoinBtn) els.onlineJoinBtn.disabled = active && online.status !== 'error';
      if (els.onlineStartBtn) els.onlineStartBtn.disabled = !(host && online.connected && !online.started);
      if (els.onlineLeaveBtn) els.onlineLeaveBtn.hidden = !active;
      if (els.onlineReconnectBtn) els.onlineReconnectBtn.hidden = !(guest && !online.connected && online.status !== 'ended');
      if (els.onlineCreateStatus) {
        let createText;
        if (host) {
          if (online.started) createText = online.connected ? '联机对局进行中。' : (online.message || '联机对局进行中，等待对手重新连接。');
          else createText = online.message || (online.connected ? '对手已加入，可以开始对局。' : '房间已创建，等待对手加入。');
        } else if (guest) {
          createText = '你已加入房间，切换“加入房间”可查看连接状态。';
        } else {
          createText = '点击“创建房间”生成房间码。';
        }
        els.onlineCreateStatus.textContent = createText;
      }
      if (els.onlineJoinStatus) {
        let joinText;
        if (guest) {
          if (online.started) joinText = online.connected ? '联机对局进行中。' : (online.message || '联机对局进行中，连接已断开。');
          else joinText = online.message || '已连接，等待房主开始对局。';
        } else if (host) {
          joinText = '你已创建房间，正在等待对手加入。';
        } else {
          joinText = '输入房主给你的房间码。';
        }
        els.onlineJoinStatus.textContent = joinText;
      }
      if (els.onlineCreateDot) els.onlineCreateDot.className = 'online-dot' + (host && dot ? ' ' + dot : '');
      if (els.onlineJoinDot) els.onlineJoinDot.className = 'online-dot' + (guest && dot ? ' ' + dot : '');
    }
  }

  function handleOnlineError(session, err) {
    if (online !== session) return;
    const message = onlineErrorMessage(err);
    session.status = 'error';
    session.message = message;
    session.connected = false;
    const conn = session.conn;
    session.conn = null;
    if (conn) { try { conn.close(); } catch (e) {} }
    if (session.peer) { try { session.peer.destroy(); } catch (e) {} session.peer = null; }
    updateOnlineUi();
    if (session.started) render();
    setToast(message);
  }

  function applyRemoteState(session, state) {
    if (online !== session) return;
    if (!state || !Array.isArray(state.units) || !state.board) return;
    game = state;
    selectedId = null;
    actionMode = null;
    session.started = true;
    window.clearTimeout(resultTimer);
    resultShown = false;
    if (game.status === 'playing' && els.resultDialog.open) els.resultDialog.close();
    render();
  }

  function handleOnlineMessage(session, data) {
    if (online !== session || !data || typeof data !== 'object') return;

    if (data.type === 'lobby') {
      if (session.role !== 'guest') return;
      session.hostSide = data.hostSide === 'workers' ? 'workers' : 'police';
      session.mySide = otherSide(session.hostSide);
      if (!session.started) {
        session.status = 'lobby';
        session.message = '已连接，你是' + E.getSideName(session.mySide) + '，等待房主开始。';
      }
      updateOnlineUi();
      if (game) render();
      return;
    }

    if (data.type === 'start' || data.type === 'resume') {
      if (session.role !== 'guest' || !data.state) return;
      session.hostSide = data.hostSide === 'workers' ? 'workers' : 'police';
      session.mySide = otherSide(session.hostSide);
      session.status = 'playing';
      session.message = '';
      if (data.type === 'resume' && !session.connected) session.connected = true;
      applyRemoteState(session, data.state);
      if (els.onlineDialog.open) els.onlineDialog.close();
      setToast(data.type === 'resume' ? '已重新连接，当前对局已同步。' : '联机对局开始。');
      return;
    }

    if (data.type === 'state') {
      applyRemoteState(session, data.state);
      return;
    }

    if (data.type === 'session-end') {
      const wasGuest = session.role === 'guest';
      session.connected = false;
      const conn = session.conn;
      session.conn = null;
      if (conn) { try { conn.close(); } catch (e) {} }
      if (wasGuest) {
        session.status = 'ended';
        session.message = data.reason || '房主已离开房间。';
        if (session.peer) { try { session.peer.destroy(); } catch (e) {} session.peer = null; }
      } else {
        session.status = 'disconnected';
        session.message = data.reason || '对手已离开房间。';
      }
      selectedId = null;
      actionMode = null;
      updateOnlineUi();
      if (game) render();
      setToast(session.message);
      return;
    }

    if (data.type === 'rematch-request') {
      if (session.role === 'host') setToast('对手请求再来一局。');
    }
  }

  function setupOnlineConnection(session, conn) {
    if (!session || !conn) return;
    const previous = session.conn;
    session.conn = conn;
    if (previous && previous !== conn) { try { previous.close(); } catch (e) {} }

    let opened = false;
    const markOpen = function () {
      if (opened) return;
      opened = true;
      if (online !== session || session.conn !== conn) return;
      session.connected = true;
      if (session.role === 'host') {
        if (session.started) {
          session.status = 'playing';
          session.message = '';
          sendOnlineMessage({ type: 'resume', state: game, hostSide: session.hostSide });
        } else {
          session.status = 'lobby';
          session.message = '对手已加入，点击“开始对局”。';
          sendOnlineMessage({ type: 'lobby', hostSide: session.hostSide });
        }
      } else if (session.started) {
        session.status = 'playing';
        session.message = '';
      } else {
        session.status = 'lobby';
        session.message = '已连接，等待房主开始。';
      }
      if (game) render();
      else updateOnlineUi();
    };

    conn.on('open', markOpen);
    conn.on('data', function (data) {
      if (online === session && session.conn === conn) handleOnlineMessage(session, data);
    });
    conn.on('close', function () {
      if (online !== session || session.conn !== conn) return;
      session.connected = false;
      session.conn = null;
      selectedId = null;
      actionMode = null;
      if (session.started) {
        if (session.status !== 'ended') session.status = 'disconnected';
        session.message = session.role === 'host' ? '对手已断开，等待重新连接…' : '连接已断开。';
      } else if (session.status !== 'error' && session.status !== 'ended') {
        session.status = 'disconnected';
        session.message = '连接已断开。';
      }
      updateOnlineUi();
      if (game) render();
    });
    conn.on('error', function (err) {
      if (online !== session || session.conn !== conn) return;
      session.message = '连接出错：' + (err && err.message ? err.message : '未知错误');
      updateOnlineUi();
    });
    if (conn.open) markOpen();
  }

  function createOnlineHost() {
    if (!window.Peer) {
      setToast('PeerJS 未加载，无法创建联机房间。');
      return;
    }
    if (online) {
      if (online.status === 'error') leaveOnline(true);
      else {
        setToast('请先离开当前联机房间。');
        return;
      }
    }
    const code = makeRoomCode();
    const side = els.onlineSideSelect.value === 'workers' ? 'workers' : 'police';
    const session = {
      role: 'host',
      roomCode: code,
      hostSide: side,
      mySide: side,
      peer: null,
      conn: null,
      connected: false,
      started: false,
      status: 'creating',
      message: '正在创建房间…'
    };
    online = session;
    onlineTab = 'create';
    selectOnlineTab('create');
    openOnlineDialog('create');
    updateOnlineUi();

    const peer = new window.Peer(peerIdForRoom(code), { debug: 1 });
    session.peer = peer;
    peer.on('open', function () {
      if (online !== session || session.peer !== peer) return;
      if (session.status === 'creating') {
        session.status = 'waiting';
        session.message = '房间已创建，等待对手加入…';
        updateOnlineUi();
      }
    });
    peer.on('connection', function (conn) {
      if (online !== session || session.peer !== peer) { try { conn.close(); } catch (e) {} return; }
      setupOnlineConnection(session, conn);
    });
    peer.on('error', function (err) {
      if (online === session && session.peer === peer) handleOnlineError(session, err);
    });
  }

  function startGuestPeer(session) {
    if (!window.Peer) {
      setToast('PeerJS 未加载，无法加入联机房间。');
      return;
    }
    if (session.peer) { try { session.peer.destroy(); } catch (e) {} session.peer = null; }
    session.status = 'connecting';
    session.message = '正在连接房主…';
    updateOnlineUi();
    const peer = new window.Peer(undefined, { debug: 1 });
    session.peer = peer;
    peer.on('open', function () {
      if (online !== session || session.peer !== peer) return;
      const conn = peer.connect(peerIdForRoom(session.roomCode), { reliable: true });
      if (!conn) {
        session.status = 'error';
        session.message = '无法发起 P2P 连接。';
        updateOnlineUi();
        return;
      }
      setupOnlineConnection(session, conn);
    });
    peer.on('error', function (err) {
      if (online === session && session.peer === peer) handleOnlineError(session, err);
    });
  }

  function joinOnlineRoom() {
    if (!window.Peer) {
      setToast('PeerJS 未加载，无法加入联机房间。');
      return;
    }
    if (online) {
      if (online.status === 'error') leaveOnline(true);
      else {
        setToast('请先离开当前联机房间。');
        return;
      }
    }
    const code = normalizeRoomCode(els.onlineJoinCode.value);
    if (code.length !== ROOM_LENGTH) {
      els.onlineJoinStatus.textContent = '请输入正确的 5 位房间码。';
      els.onlineJoinDot.className = 'online-dot err';
      setToast('请输入正确的 5 位房间码。');
      return;
    }
    els.onlineJoinCode.value = displayRoomCode(code);
    const session = {
      role: 'guest',
      roomCode: code,
      hostSide: null,
      mySide: null,
      peer: null,
      conn: null,
      connected: false,
      started: false,
      status: 'connecting',
      message: '正在连接房主…'
    };
    online = session;
    onlineTab = 'join';
    selectOnlineTab('join');
    openOnlineDialog('join');
    updateOnlineUi();
    startGuestPeer(session);
  }

  function reconnectOnline() {
    if (!online || online.role !== 'guest') return;
    if (online.connected) return;
    if (online.status === 'ended') {
      setToast('房主已离开房间，无法重新连接。');
      return;
    }
    startGuestPeer(online);
  }

  function startOnlineGame(skipConfirm) {
    if (!online || online.role !== 'host') return;
    if (!online.connected) {
      setToast('等待对手加入房间。');
      return;
    }
    if (!skipConfirm && game.log.length > 1 && game.status === 'playing') {
      if (!window.confirm('开始新对局？当前棋盘进度会丢失。')) return;
    }
    if (!online.started) {
      online.hostSide = els.onlineSideSelect.value === 'workers' ? 'workers' : 'police';
    }
    online.mySide = online.hostSide;
    game = E.createGame();
    selectedId = null;
    actionMode = null;
    resultShown = false;
    window.clearTimeout(resultTimer);
    window.clearTimeout(toastTimer);
    if (els.resultDialog.open) els.resultDialog.close();
    online.started = true;
    online.status = 'playing';
    online.message = '';
    sendOnlineMessage({
      type: 'start',
      state: game,
      hostSide: online.hostSide,
      guestSide: otherSide(online.hostSide)
    });
    if (els.onlineDialog.open) els.onlineDialog.close();
    render();
    setToast('联机对局开始：警察方先行动。');
  }

  function leaveOnline(silent) {
    if (!online) return;
    const session = online;
    try {
      if (session.conn && session.conn.open) {
        session.conn.send({ type: 'session-end', reason: session.role === 'host' ? '房主已离开房间。' : '对手已离开房间。' });
      }
    } catch (e) {}
    if (session.conn) { try { session.conn.close(); } catch (e) {} }
    if (session.peer) { try { session.peer.destroy(); } catch (e) {} }
    online = null;
    selectedId = null;
    actionMode = null;
    if (els.onlineDialog && els.onlineDialog.open) els.onlineDialog.close();
    render();
    if (!silent) setToast('已离开联机房间，当前棋盘保留为双人同屏。');
  }

  function copyText(text, okMessage) {
    const done = function () { setToast(okMessage || '已复制到剪贴板。'); };
    const fallback = function () {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        done();
      } catch (err) {
        setToast('复制失败，请手动选择文本复制。');
      }
      document.body.removeChild(ta);
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function copyRoomCode() {
    if (!online || online.role !== 'host' || !online.roomCode) return;
    copyText(displayRoomCode(online.roomCode), '房间码已复制。');
  }

  function copyInviteLink() {
    if (!online || online.role !== 'host' || !online.roomCode) return;
    const base = window.location.href.split('#')[0].split('?')[0];
    const link = base + '?room=' + encodeURIComponent(displayRoomCode(online.roomCode));
    copyText(link, '邀请链接已复制。');
  }

  function selectOnlineTab(tab) {
    onlineTab = tab === 'join' ? 'join' : 'create';
    if (els.onlineCreateTab) els.onlineCreateTab.classList.toggle('active', onlineTab === 'create');
    if (els.onlineJoinTab) els.onlineJoinTab.classList.toggle('active', onlineTab === 'join');
    if (els.onlineCreateTab) els.onlineCreateTab.setAttribute('aria-selected', onlineTab === 'create' ? 'true' : 'false');
    if (els.onlineJoinTab) els.onlineJoinTab.setAttribute('aria-selected', onlineTab === 'join' ? 'true' : 'false');
    if (els.onlineCreatePanel) els.onlineCreatePanel.hidden = onlineTab !== 'create';
    if (els.onlineJoinPanel) els.onlineJoinPanel.hidden = onlineTab !== 'join';
  }

  function openOnlineDialog(tab) {
    if (!els.onlineDialog) return;
    if (tab) {
      selectOnlineTab(tab);
    } else if (online) {
      selectOnlineTab(online.role === 'guest' ? 'join' : 'create');
    } else {
      selectOnlineTab(onlineTab);
    }
    if (!els.onlineDialog.open) els.onlineDialog.showModal();
    updateOnlineUi();
    if (onlineTab === 'join' && els.onlineJoinCode && !els.onlineJoinCode.value) {
      els.onlineJoinCode.focus();
    }
  }

  function render() {
    document.body.dataset.phase = game.phase;
    document.body.dataset.online = online ? (online.role + (online.connected ? '-on' : '-off')) : '';
    if (!canLocalAct() && selectedId) {
      selectedId = null;
      actionMode = null;
    }
    if (els.visionSide) els.visionSide.textContent = E.getSideName(viewingSide()) + '视野';
    renderTopbar();
    renderBoard();
    renderSelection();
    renderLog();
    renderHint();
    updateOnlineUi();
    if (game.status !== 'playing') beginResultTimer();
  }

  function renderTopbar() {
    els.roundValue.textContent = game.round + ' / ' + E.ROUND_LIMIT;
    els.phaseValue.textContent = game.status === 'playing' ? E.getPhaseName(game.phase) : '对局结束';
    els.chargeValue.textContent = game.engineerCharges + ' / ' + E.BREACH_CHARGES;
    const p = Math.min(game.pressure, E.PRESSURE_MAX);
    els.pressureValue.textContent = game.pressureStarted
      ? p + ' / ' + E.PRESSURE_MAX
      : p + ' / ' + E.PRESSURE_MAX + ' · 未触发';
    els.pressureValue.title = game.pressureStarted
      ? ''
      : '警方首次破拆障碍物后，信息员才会开始增加舆论压力。';
    els.pressureBar.classList.toggle('untriggered', !game.pressureStarted);

    Array.prototype.forEach.call(els.pressureBar.children, function (seg, i) {
      let cls = 'pressure-seg';
      if (i < p) cls += ' filled';
      if (i < p && p >= 10) cls += ' hot';
      seg.className = cls;
    });

    if (game.status !== 'playing') {
      els.endPhaseBtn.textContent = '对局结束';
      els.endPhaseBtn.disabled = true;
    } else {
      if (online && !canLocalAct()) {
        els.endPhaseBtn.textContent = online.started ? (online.connected ? '等待对手行动' : '联机已断开') : '联机未就绪';
      } else {
        els.endPhaseBtn.textContent = game.phase === 'police'
          ? '结束警察阶段'
          : '结束工人阶段 · 结算回合';
      }
      els.endPhaseBtn.disabled = !!game.pendingPush || !!actionMode || !canLocalAct();
    }
  }

  function patternDefinitions() {
    return [
      '<defs>',
      '<pattern id="pat-road" width="28" height="28" patternUnits="userSpaceOnUse">',
      '<rect width="28" height="28" fill="#3b4148"/>',
      '<path d="M0 14H28" stroke="#59616b" stroke-width="1.1" stroke-dasharray="7 12" opacity=".55"/>',
      '</pattern>',
      '<pattern id="pat-concrete" width="18" height="18" patternUnits="userSpaceOnUse">',
      '<rect width="18" height="18" fill="#4d535a"/>',
      '<circle cx="4" cy="4" r="1" fill="#626a72" opacity=".7"/>',
      '<circle cx="13" cy="11" r="1.2" fill="#3f454b" opacity=".85"/>',
      '</pattern>',
      '<pattern id="pat-grass" width="22" height="22" patternUnits="userSpaceOnUse">',
      '<rect width="22" height="22" fill="#304734"/>',
      '<path d="M3 17l2-6M8 18l1-5M16 7l2-4M16 16l2-4" stroke="#517152" stroke-width="1.25" fill="none" stroke-linecap="round" opacity=".86"/>',
      '</pattern>',
      '<pattern id="pat-building" width="22" height="22" patternUnits="userSpaceOnUse">',
      '<rect width="22" height="22" fill="#1c2127"/>',
      '<path d="M0 22L22 0" stroke="#272d34" stroke-width="5"/>',
      '</pattern>',
      '<pattern id="pat-wall" width="24" height="24" patternUnits="userSpaceOnUse">',
      '<rect width="24" height="24" fill="#423d37"/>',
      '<path d="M0 12H24M0 24H24M12 0V12M6 12V24M18 12V24" stroke="#574e44" stroke-width="1.4" opacity=".85"/>',
      '</pattern>',
      '<pattern id="pat-barricade" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">',
      '<rect width="18" height="18" fill="#57371f"/>',
      '<rect width="8" height="18" fill="#7c4e29"/>',
      '<rect x="8" width="2" height="18" fill="#b27136" opacity=".62"/>',
      '</pattern>',
      '<pattern id="pat-wire" width="16" height="16" patternUnits="userSpaceOnUse">',
      '<rect width="16" height="16" fill="#2c3c45"/>',
      '<path d="M0 0L16 16M16 0L0 16" stroke="#5d7784" stroke-width="1.1" opacity=".85"/>',
      '</pattern>',
      '<pattern id="pat-shutter" width="14" height="14" patternUnits="userSpaceOnUse">',
      '<rect width="14" height="14" fill="#525961"/>',
      '<path d="M4 0V14M10 0V14" stroke="#363c43" stroke-width="1.4"/>',
      '<path d="M0 4H14" stroke="#6c757f" stroke-width="1" opacity=".45"/>',
      '</pattern>',
      '<pattern id="pat-gap" width="21" height="21" patternUnits="userSpaceOnUse">',
      '<rect width="21" height="21" fill="#3f3931"/>',
      '<path d="M2 5l5 3-2 6 6 2M16 3l-3 6 5 4" stroke="#6c5a44" stroke-width="1.4" fill="none" opacity=".8"/>',
      '</pattern>',
      '<pattern id="pat-gate" width="24" height="24" patternUnits="userSpaceOnUse">',
      '<rect width="24" height="24" fill="#365043"/>',
      '<path d="M5 4v16M19 4v16" stroke="#79a890" stroke-width="1.4" opacity=".7"/>',
      '<path d="M8 12h8" stroke="#acd3bd" stroke-width="1.2" stroke-dasharray="2 3" opacity=".85"/>',
      '</pattern>',
      '</defs>'
    ].join('');
  }

  function renderBoard() {
    const canAct = canLocalAct() && game.status === 'playing';
    const sel = canAct ? selectedUnit() : null;
    const attackTargets = (sel && !actionMode && !game.pendingPush)
      ? E.getAttackTargets(game, sel.id)
      : [];
    const attackTargetIds = new Set(attackTargets.map(function (u) { return u.id; }));
    const attackHexKeys = new Set(attackTargets.map(function (u) { return u.r + ',' + u.c; }));
    const reach = sel ? E.getReachable(game, sel.id) : {};
    const networkIds = new Set();
    if (sel && sel.type === 'organizer') {
      E.getBalanceNetwork(game, sel.id).forEach(function (u) { networkIds.add(u.id); });
    }
    const actionOptions = (sel && actionMode) ? actionOptionsForSelected() : [];
    const actionKeys = new Set(actionOptions.map(function (p) { return p.r + ',' + p.c; }));
    const pushKeys = new Set();
    if (game.pendingPush) {
      game.pendingPush.options.forEach(function (p) { pushKeys.add(p.r + ',' + p.c); });
    }
    const visibleHexes = E.getVisionHexes(game, viewingSide());
    const buildByKey = new Map();
    game.builds.forEach(function (b) {
      const k = b.r + ',' + b.c;
      if (visibleHexes.has(k)) buildByKey.set(k, b);
    });

    const parts = [];
    parts.push(patternDefinitions());
    parts.push('<rect x="0" y="0" width="' + VIEW_W + '" height="' + VIEW_H + '" fill="transparent"/>');

    for (let r = 0; r < E.ROWS; r++) {
      for (let c = 0; c < E.COLS; c++) {
        const terrainId = game.board[r][c];
        const t = E.TERRAIN[terrainId];
        const center = centerFor(r, c);
        const points = hexPoints(center.x, center.y);
        const key = r + ',' + c;
        const overlays = [];
        const build = buildByKey.get(key);
        const charger = !!(E.DRONE_CHARGER && r === E.DRONE_CHARGER.r && c === E.DRONE_CHARGER.c);

        if (!visibleHexes.has(key)) overlays.push('fog');
        if (build) overlays.push(build.failed ? 'build failed' : 'build');

        if (game.pendingPush) {
          if (pushKeys.has(key)) overlays.push('push');
        } else if (actionMode) {
          if (actionKeys.has(key)) overlays.push('action');
        } else {
          if (sel && sel.type === 'jammer') {
            if (E.hexDistance({ r: r, c: c }, sel) <= E.JAM_RADIUS) overlays.push('jam');
          }
          if (sel && reach[key] !== undefined && !(sel.r === r && sel.c === c)) {
            overlays.push('reachable');
          }
          if (sel && sel.r === r && sel.c === c) overlays.push('selected');
          if (attackHexKeys.has(key)) overlays.push('attack');
        }

        let overlayHtml = '';
        overlays.forEach(function (cls) {
          overlayHtml += '<polygon class="hex-overlay ' + cls + '" points="' + points + '"/>';
        });

        const titleBits = [E.coordLabel(r, c), t.name];
        if (t.passable) titleBits.push('进入消耗 ' + t.cost + ' 点移动力');
        else titleBits.push('不可通行');
        titleBits.push(t.breachTo ? '可破障' : '不可破障');
        if (t.dismantlable) titleBits.push('可被工人拆除');
        if (build) titleBits.push(build.failed ? '在建路障（施工受阻）' : '在建路障（施工中）');
        if (charger) titleBits.push('无人机充电桩');

        const chargerHtml = charger
          ? '<circle class="charger-ring" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" r="30"/>' +
            '<text class="charger-mark" x="' + center.x.toFixed(1) + '" y="' + center.y.toFixed(1) + '">充</text>'
          : '';

        parts.push(
          '<g class="hex-group" data-hex="' + key + '">',
          '<title>' + esc(titleBits.join(' · ') + '。' + t.desc) + '</title>',
          '<polygon class="hex-base" points="' + points + '" fill="url(#pat-' + terrainId + ')"/>',
          overlayHtml,
          '<text class="coord-label" x="' + center.x.toFixed(1) + '" y="' + (center.y - 33).toFixed(1) + '">' + E.coordLabel(r, c) + '</text>',
          '<text class="terrain-label" x="' + center.x.toFixed(1) + '" y="' + (center.y + 35).toFixed(1) + '">' + TERRAIN_GLYPH[terrainId] + '</text>',
          chargerHtml,
          '</g>'
        );
      }
    }

    const renderable = game.units.filter(function (u) {
      return u.alive && (u.side === viewingSide() || visibleHexes.has(u.r + ',' + u.c));
    });
    const visibleGroundByKey = new Map();
    renderable.forEach(function (u) {
      if (!u.airborne) visibleGroundByKey.set(u.r + ',' + u.c, u);
    });
    const visibleUnits = renderable.slice();
    visibleUnits.sort(function (a, b) {
      const aa = a.airborne ? 1 : 0;
      const bb = b.airborne ? 1 : 0;
      if (aa !== bb) return aa - bb;
      const as = a.id === selectedId ? 1 : 0;
      const bs = b.id === selectedId ? 1 : 0;
      if (as !== bs) return as - bs;
      return (a.r - b.r) || (a.c - b.c);
    });

    visibleUnits.forEach(function (u) {
      const baseCenter = centerFor(u.r, u.c);
      const vehicle = isVehicle(u);
      const jammed = u.type === 'info' && E.isJammed(game, u);
      const vulnerable = E.getVulnerability(game, u.id);
      const building = !!E.getBuildForUnit(game, u.id);
      const sharedAir = u.airborne && visibleGroundByKey.has(u.r + ',' + u.c);
      const attackable = attackTargetIds.has(u.id);
      const classes = ['unit', u.side, 'type-' + u.type];
      if (vehicle) classes.push('vehicle');
      if (u.airborne) classes.push('air');
      if (sharedAir) classes.push('shared');
      if (u.id === selectedId) classes.push('selected');
      if (attackable) classes.push('attackable');
      if (networkIds.has(u.id) && u.id !== selectedId) classes.push('network');
      if (jammed) classes.push('jammed');
      if (u.activated) classes.push('activated');
      if (u.sta <= 0) classes.push('exhausted');

      let center = { x: baseCenter.x, y: baseCenter.y };
      if (sharedAir) {
        center = { x: baseCenter.x + 21, y: baseCenter.y + 20 };
      }

      let halo;
      let shape;
      let charY = -3;
      let hpY = 15;
      if (u.airborne && sharedAir) {
        halo = '<circle class="unit-halo" r="19"/>';
        shape = '<circle class="unit-shape" r="14"/>';
        charY = -2;
        hpY = 8;
      } else if (u.airborne) {
        halo = '<circle class="unit-halo" r="25"/>';
        shape = '<circle class="unit-shape" r="19"/>';
        charY = -2;
        hpY = 10;
      } else if (vehicle) {
        halo = '<rect class="unit-halo" x="-29" y="-29" width="58" height="58" rx="18"/>';
        shape = '<rect class="unit-shape" x="-23" y="-23" width="46" height="46" rx="14"/>';
      } else {
        halo = '<circle class="unit-halo" r="29"/>';
        shape = '<circle class="unit-shape" r="23"/>';
      }

      let badges = '';
      if (vulnerable.bonus > 0) {
        const vText = vulnerable.flanked && vulnerable.surrounded ? '夹围'
          : (vulnerable.surrounded ? '围' : '夹');
        const vRadius = vText.length > 1 ? 11 : 9;
        badges += '<g class="unit-badge vuln" transform="translate(-18,-18)">' +
          '<circle class="unit-badge-bg" r="' + vRadius + '"/>' +
          '<text class="unit-badge-text" y="0.5">' + vText + '</text>' +
          '</g>';
      }
      if (jammed) {
        badges += '<g class="unit-badge jam" transform="translate(18,-18)">' +
          '<circle class="unit-badge-bg" r="9"/>' +
          '<text class="unit-badge-text" y="0.5">屏</text>' +
          '</g>';
      } else if (building) {
        badges += '<g class="unit-badge build" transform="translate(18,-18)">' +
          '<circle class="unit-badge-bg" r="9"/>' +
          '<text class="unit-badge-text" y="0.5">筑</text>' +
          '</g>';
      }
      if (u.airborne && !sharedAir) {
        badges += '<g class="unit-badge air" transform="translate(-18,-18)">' +
          '<circle class="unit-badge-bg" r="8"/>' +
          '<text class="unit-badge-text" y="0.5">空</text>' +
          '</g>';
      }
      if (u.type === 'drone' && u.energyMax) {
        badges += '<g class="unit-badge battery' + (u.energy <= 1 ? ' low' : '') + '" transform="translate(18,-18)">' +
          '<circle class="unit-badge-bg" r="9"/>' +
          '<text class="unit-badge-text" y="0.5">电' + u.energy + '</text>' +
          '</g>';
      }

      const tooltipBits = [u.name, '耐力 ' + u.sta + '/' + u.maxSta, E.coordLabel(u.r, u.c)];
      if (u.airborne) tooltipBits.push('空中单位');
      if (u.type === 'drone') tooltipBits.push('电量 ' + u.energy + '/' + u.energyMax + '，充电桩 ' + E.coordLabel(E.DRONE_CHARGER.r, E.DRONE_CHARGER.c));
      if (jammed) tooltipBits.push('被屏蔽');
      if (building) tooltipBits.push('正在准备路障');
      if (vulnerable.flanked) tooltipBits.push('夹击：受到的伤害 +1');
      if (vulnerable.surrounded) tooltipBits.push('围攻：受到的伤害 +1');

      parts.push(
        '<g class="' + classes.join(' ') + '" data-unit="' + u.id + '" data-hex="' + u.r + ',' + u.c + '" transform="translate(' + center.x.toFixed(1) + ',' + center.y.toFixed(1) + ')">',
        '<title>' + esc(tooltipBits.join(' · ')) + '</title>',
        halo,
        shape,
        '<text class="unit-char" y="' + charY + '">' + esc(u.short) + '</text>',
        '<text class="unit-hp" y="' + hpY + '">' + u.sta + '/' + u.maxSta + '</text>',
        badges,
        '</g>'
      );
    });

    els.board.innerHTML = parts.join('');
  }

  function renderSelection() {
    const sel = selectedUnit();

    if (game.status !== 'playing') {
      els.selectionKicker.textContent = '对局结束';
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">' + gameResultTitle() + '</p>' +
          '<p>' + esc(E.getStatusText(game)) + '</p>' +
          '<div class="empty-tip">' + (online
            ? (online.role === 'host' ? '可以查看棋盘与战报，或点击“再来一局”开始新的联机对局。' : '可以查看棋盘与战报，或请求房主开始新一局。')
            : '可以查看棋盘与战报，或点击“重新开始”再来一局。') + '</div>' +
        '</div>';
      return;
    }

    const lock = (online && !canLocalAct()) ? onlineLockCopy() : null;
    if (lock) {
      els.selectionKicker.textContent = lock.kicker;
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">' + esc(lock.title) + '</p>' +
          '<p>' + esc(lock.body) + '</p>' +
          '<div class="empty-tip">你只能看到己方视野内的单位。联机状态、房间码和离开按钮显示在棋盘上方的联机栏中。</div>' +
        '</div>';
      return;
    }

    if (game.pendingPush) {
      els.selectionKicker.textContent = '选择击退格';
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">击退方向未定</p>' +
          '<p>攻击已经结算，但目标可以被击退到多个方向。请在地图上点击<strong style="color:#c8b3ff">紫色高亮格</strong>完成击退。</p>' +
          '<div class="empty-tip">击退格必须可通行、无人占据，并且位于目标的“正后方”。</div>' +
        '</div>';
      return;
    }

    if (!sel) {
      els.selectionKicker.textContent = '等待选择';
      const isPolice = game.phase === 'police';
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">' + (isPolice ? '警察阶段' : '工人阶段') + '</p>' +
          '<p>' + (isPolice
            ? '点击一名警员、车辆或无人机开始激活。水炮车负责远程压制但无法实施逮捕，屏蔽车压制信息员，工程车首次破障会触发舆论压力，无人机提供无遮挡视野。'
            : '点击一名罢工工人、组织者或信息员开始激活。警方首次破拆障碍物后，把信息员留在屏蔽范围之外，舆论才会在回合结束时上升；罢工工人可以设立路障。') + '</p>' +
          '<div class="empty-tip">' + (isPolice
            ? '目标：在舆论压力满 12 之前，让两名组织者都失去自由。你只能看到己方单位视野内的敌人。'
            : '目标：让舆论压力达到 12，或至少撑到第 12 回合结束。压力要等警方首次破拆后才会开始累积；你只能看到己方单位视野内的敌人。') + '</div>' +
        '</div>';
      return;
    }

    const def = E.UNIT_TYPES[sel.type];
    const vehicle = isVehicle(sel);
    const air = !!sel.airborne;
    const jammed = sel.type === 'info' && E.isJammed(game, sel);
    const targets = E.getAttackTargets(game, sel.id);
    const network = sel.type === 'organizer' ? E.getBalanceNetwork(game, sel.id) : [];
    const breachOptions = sel.type === 'engineer' ? E.getBreachOptions(game, sel.id) : [];
    const dismantleOptions = sel.side === 'workers' ? E.getDismantleOptions(game, sel.id) : [];
    const buildOptions = sel.type === 'worker' ? E.getBuildOptions(game, sel.id) : [];
    const vuln = E.getVulnerability(game, sel.id);

    const badges = [];
    badges.push('<span class="badge badge-' + sel.side + '">' + E.getSideName(sel.side) + '</span>');
    badges.push('<span class="badge">' + esc(def.label) + (air ? ' · 空中单位' : (vehicle ? ' · 车辆' : '')) + '</span>');
    if (sel.sta <= 0) badges.push('<span class="badge badge-warn">力竭</span>');
    if (sel.boostUsed && !sel.acted) badges.push('<span class="badge badge-good">已强行军 +1</span>');
    if (sel.moved && !sel.acted) badges.push('<span class="badge">已移动</span>');
    if (jammed) badges.push('<span class="badge badge-warn">被屏蔽</span>');
    if (sel.type === 'info' && sel.sta <= 0 && game.pressureStarted) badges.push('<span class="badge badge-good">力竭仍发声</span>');
    if (sel.type === 'engineer') badges.push('<span class="badge">破障 ' + game.engineerCharges + '/' + E.BREACH_CHARGES + '</span>');
    if (sel.type === 'drone') badges.push('<span class="badge' + (sel.energy <= 1 ? ' badge-warn' : '') + '">电量 ' + sel.energy + '/' + sel.energyMax + '</span>');
    if (vuln.flanked) badges.push('<span class="badge badge-warn">夹击 · 受伤 +1</span>');
    if (vuln.surrounded) badges.push('<span class="badge badge-warn">围攻 · 受伤 +1</span>');

    const pips = [];
    for (let i = 0; i < sel.maxSta; i++) {
      pips.push('<span class="stamina-pip' + (i < sel.sta ? ' on' : '') + '"></span>');
    }

    const effectiveMp = sel.mp + (sel.boostUsed ? 1 : 0);
    const abilityDynamic = [];
    if (sel.type === 'organizer') {
      abilityDynamic.push('当前网络 ' + network.length + ' 人，总耐力 ' + network.reduce(function (s, u) { return s + u.sta; }, 0) + '。');
    } else if (sel.type === 'engineer') {
      abilityDynamic.push('当前相邻可破障地形 ' + breachOptions.length + ' 处。');
    } else if (sel.type === 'info') {
      if (!game.pressureStarted) {
        abilityDynamic.push('舆论尚未触发：警方首次破拆障碍物后，信息员才会开始增加压力。');
      } else {
        abilityDynamic.push(jammed
          ? '当前被屏蔽：回合结束时不会增加压力。'
          : '当前未被屏蔽：回合结束时压力 +1。');
      }
    } else if (sel.type === 'jammer') {
      abilityDynamic.push('当前屏蔽范围内有 ' + E.getJammedUnits(game).length + ' 名信息员。');
    } else if (sel.type === 'water') {
      abilityDynamic.push('当前可攻击目标 ' + targets.length + ' 个。水炮车不能攻击 0 耐力目标。');
    } else if (sel.type === 'drone') {
      abilityDynamic.push('电量 ' + sel.energy + '/' + sel.energyMax + '；充电桩 ' + E.coordLabel(E.DRONE_CHARGER.r, E.DRONE_CHARGER.c) + '。每回合结束在充电桩自动充满，否则电量 -1；电量耗尽即坠毁。');
      if (sel.r === E.DRONE_CHARGER.r && sel.c === E.DRONE_CHARGER.c) {
        abilityDynamic.push('当前在充电桩上，回合结束会自动充满。');
      } else if (sel.energy <= 1) {
        abilityDynamic.push('电量不足：必须在下一次回合结束前回到充电桩。');
      }
    }
    if (sel.side === 'workers') {
      if (sel.type === 'worker') {
        abilityDynamic.push('相邻可设立路障 ' + buildOptions.length + ' 处。');
      }
      abilityDynamic.push('相邻可拆除路障 ' + dismantleOptions.length + ' 处。');
    }

    let actionHtml = '';
    if (actionMode) {
      const modeName = actionMode === 'breach' ? '破障' : (actionMode === 'build' ? '设立路障' : '拆除路障');
      actionHtml +=
        '<div class="action-list">' +
          '<button class="btn btn-small btn-warn" type="button" data-action="cancel-mode">取消' + modeName + '选择 <span class="btn-key">Esc</span></button>' +
        '</div>' +
        '<p class="action-note">请在地图上点击高亮地形。选中的单位还没有消耗行动。</p>';
    } else {
      const buttons = [];
      if (E.canBoost(game, sel.id)) {
        buttons.push('<button class="btn btn-small btn-ghost" type="button" data-action="boost">强行军 <span class="btn-key">−1 耐力 / +1 移动</span></button>');
      }
      if (E.canUndoForceMarch(game, sel.id)) {
        buttons.push('<button class="btn btn-small btn-ghost" type="button" data-action="undo-boost">撤销强行军 <span class="btn-key">恢复 1 耐力</span></button>');
      }
      if (sel.type === 'organizer') {
        const canBalance = network.length >= 2;
        buttons.push('<button class="btn btn-small btn-ghost" type="button" data-action="balance"' + (canBalance ? '' : ' disabled') + '>串联平衡 <span class="btn-key">' + network.length + ' 人</span></button>');
      }
      if (sel.type === 'engineer') {
        const canBreach = game.engineerCharges > 0 && breachOptions.length > 0;
        buttons.push('<button class="btn btn-small btn-ghost" type="button" data-action="breach"' + (canBreach ? '' : ' disabled') + '>破障 <span class="btn-key">剩余 ' + game.engineerCharges + ' / 相邻 ' + breachOptions.length + '</span></button>');
      }
      if (sel.type === 'worker') {
        const canBuild = buildOptions.length > 0;
        buttons.push('<button class="btn btn-small btn-ghost" type="button" data-action="build"' + (canBuild ? '' : ' disabled') + '>设立路障 <span class="btn-key">相邻 ' + buildOptions.length + ' / 准备 1 回合</span></button>');
      }
      if (sel.side === 'workers') {
        const canDismantle = dismantleOptions.length > 0;
        buttons.push('<button class="btn btn-small btn-ghost" type="button" data-action="dismantle"' + (canDismantle ? '' : ' disabled') + '>拆除路障 <span class="btn-key">相邻 ' + dismantleOptions.length + '</span></button>');
      }
      buttons.push('<button class="btn btn-small btn-ghost" type="button" data-action="end-activation">结束激活 <span class="btn-key">不行动</span></button>');
      actionHtml = '<div class="action-list">' + buttons.join('') + '</div>';
      if (targets.length > 0) {
        actionHtml += '<p class="action-note"><strong>可攻击目标 ' + targets.length + ' 个。</strong>点击地图上红色描边的敌方单位。</p>';
      } else if (sel.attack > 0) {
        actionHtml += '<p class="action-note">' + (sel.type === 'water'
          ? '当前没有可攻击目标。水炮车不能攻击已力竭的目标；需要警员近身补刀，或先压制其他目标。'
          : '当前没有可攻击目标。你可以先移动，或结束激活。') + '</p>';
      } else {
        actionHtml += '<p class="action-note">该单位没有攻击能力，依靠移动与能力发挥作用。</p>';
      }
    }

    const modeKicker = actionMode === 'breach' ? '选择破障地形' : (actionMode === 'build' ? '选择路障位置' : '选择路障');
    els.selectionKicker.textContent = actionMode ? modeKicker : '已选中';
    els.selectionPanel.innerHTML =
      '<div class="unit-card">' +
        '<div class="unit-card-head">' +
          '<div class="mini-token ' + sel.side + (vehicle ? ' vehicle' : '') + (air ? ' air' : '') + '">' + esc(sel.short) + '</div>' +
          '<div class="unit-card-name">' +
            '<h3>' + esc(sel.name) + '</h3>' +
            '<p>' + esc(E.coordLabel(sel.r, sel.c)) + ' · ' + (air ? '空中单位' : (vehicle ? '车辆' : '人员')) + ' · 本回合尚未结束激活</p>' +
          '</div>' +
        '</div>' +
        '<div class="badge-row">' + badges.join('') + '</div>' +
        '<div class="stamina-row ' + sel.side + '">' +
          '<span>耐力 ' + sel.sta + ' / ' + sel.maxSta + '</span>' +
          '<div class="stamina-track">' + pips.join('') + '</div>' +
        '</div>' +
        '<div class="stat-grid">' +
          '<div class="stat-cell"><span>移动力</span><strong>' + effectiveMp + (sel.boostUsed ? ' (+1)' : '') + '</strong></div>' +
          '<div class="stat-cell"><span>耐力</span><strong>' + sel.sta + '/' + sel.maxSta + '</strong></div>' +
          '<div class="stat-cell"><span>攻击</span><strong>' + (sel.attack > 0 ? sel.attack : '—') + '</strong></div>' +
          '<div class="stat-cell"><span>射程</span><strong>' + (sel.attack > 0 ? sel.range : '—') + '</strong></div>' +
          '<div class="stat-cell"><span>视野</span><strong>' + sel.vision + '</strong></div>' +
        '</div>' +
        '<div class="ability-box ' + sel.side + '">' +
          '<strong>能力</strong>' +
          '<p>' + esc(def.desc) + (abilityDynamic.length ? '<br>' + esc(abilityDynamic.join(' ')) : '') + '</p>' +
        '</div>' +
        actionHtml +
      '</div>';
  }

  function renderLog() {
    const all = game.log;
    const shown = all.slice(-90).reverse();
    els.logCount.textContent = all.length + ' 条';
    els.logList.innerHTML = shown.map(function (entry) {
      return '<div class="log-item ' + esc(entry.kind) + '">' +
        '<span class="log-round">R' + entry.round + ' · ' + esc(E.getPhaseName(entry.phase)) + '</span>' +
        esc(entry.text) +
        '</div>';
    }).join('');
  }

  function renderHint() {
    if (game.status !== 'playing') {
      els.hintBar.textContent = E.getStatusText(game);
      return;
    }
    if (online && !canLocalAct()) {
      const lock = onlineLockCopy();
      els.hintBar.textContent = lock ? lock.title + '：' + lock.body : '等待联机同步。';
      return;
    }
    if (game.pendingPush) {
      els.hintBar.textContent = '击退方向未定：点击紫色高亮格完成击退。';
      return;
    }
    if (actionMode) {
      let hint;
      if (actionMode === 'breach') hint = '选择相邻的可破障地形（路障、铁丝网或卷帘门）。';
      else if (actionMode === 'build') hint = '选择相邻的空道路、水泥地或草地开始设立路障；下一回合该单位不能激活。';
      else hint = '选择相邻的路障，将其拆除为缺口。';
      els.hintBar.textContent = hint + ' 按 Esc 取消。';
      return;
    }
    const sel = selectedUnit();
    if (!sel) {
      els.hintBar.textContent = '点击己方单位开始激活；战争迷雾下只显示当前方视野内的敌人。未行动且未受击的单位回合结束回复 1 点耐力。';
      return;
    }
    if (sel.boostUsed && !sel.moved) {
      els.hintBar.textContent = '已强行军：移动力 +1。点击绿色格移动，或点击红色描边目标攻击。';
    } else if (sel.moved) {
      els.hintBar.textContent = '已移动。可以点击红色描边目标攻击、使用右侧能力，或结束激活。';
    } else {
      els.hintBar.textContent = '点击绿色格移动；点击红色描边目标攻击；也可以直接在右侧使用能力。';
    }
  }

  function showTerrain(r, c) {
    const terrainId = E.getTerrainId(game, r, c);
    if (!terrainId) return;
    const t = E.TERRAIN[terrainId];
    const facts = [];
    facts.push(E.coordLabel(r, c));
    if (t.passable) facts.push('进入消耗 ' + t.cost + ' 点移动力');
    else {
      facts.push('不可通行');
      facts.push('阻挡视线');
    }
    if (t.breachTo) facts.push('工程车破障 → ' + E.TERRAIN[t.breachTo].name);
    if (t.dismantlable) facts.push('工人可拆除 → 缺口');
    if (E.DRONE_CHARGER && r === E.DRONE_CHARGER.r && c === E.DRONE_CHARGER.c) facts.push('无人机充电桩');
    els.terrainBody.innerHTML =
      '<div class="terrain-head"><strong>' + esc(t.name) + '</strong><span>' + esc(E.coordLabel(r, c)) + '</span></div>' +
      '<p class="terrain-desc">' + esc(t.desc) + '</p>' +
      '<div class="terrain-facts">' + facts.map(function (f) { return '<span class="terrain-fact">' + esc(f) + '</span>'; }).join('') + '</div>';
  }

  function switchUnit(id) {
    selectedId = id;
    actionMode = null;
    render();
  }

  function handleUnitClick(id) {
    if (game.status !== 'playing') {
      setToast('对局已经结束。');
      return;
    }
    if (!canLocalAct()) {
      const lock = onlineLockCopy();
      setToast(lock ? lock.title + '，请等待对手行动。' : '等待联机同步。');
      return;
    }
    if (game.pendingPush) {
      setToast('请先选择紫色高亮的击退格。');
      return;
    }
    if (actionMode) {
      setToast('请先选择高亮的地形格，或按 Esc 取消。');
      return;
    }

    const u = E.getUnit(game, id);
    if (!u) return;
    const sel = selectedUnit();

    if (sel) {
      if (sel.id === id) return;

      if (sel.side !== u.side) {
        const canHit = E.getAttackTargets(game, sel.id).some(function (t) { return t.id === id; });
        if (canHit) {
          doAttack(id);
        } else if (sel.type === 'water' && u.sta <= 0) {
          setToast('水炮车不能逮捕已经力竭的目标；需要警员近身补刀。');
        } else {
          setToast('目标不在攻击范围内。');
        }
        return;
      }

      if (isPristine(sel) && E.canSelectUnit(game, id)) {
        switchUnit(id);
        return;
      }

      if (u.activated || u.acted) {
        setToast('该单位本回合已经行动过了。请先结束当前单位的激活。');
      } else {
        setToast('请先结束当前单位的激活。');
      }
      return;
    }

    if (u.side !== game.phase) {
      setToast('现在是' + E.getPhaseName(game.phase) + '。');
      return;
    }
    const err = E.activationError(game, u);
    if (err) {
      setToast(err);
      return;
    }
    if (!E.canSelectUnit(game, id)) {
      setToast('该单位当前无法激活。');
      return;
    }
    switchUnit(id);
  }

  function doAttack(targetId) {
    const attackerId = selectedId;
    const res = E.performAttack(game, attackerId, targetId);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    selectedId = null;
    actionMode = null;
    sendOnlineState();
    render();
    if (!res.captured && !res.needsPush && res.targetId) {
      const t = E.getUnit(game, res.targetId);
      if (t && t.alive && t.sta === 0) {
        setToast(t.name + ' 力竭；下一次近战攻击才会将其移除。');
      } else if (res.damage > 1) {
        setToast('易伤生效：本次攻击造成 ' + res.damage + ' 点伤害。');
      }
    }
  }

  function doChoosePush(r, c) {
    const res = E.choosePush(game, r, c);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    selectedId = null;
    sendOnlineState();
    render();
  }

  function doBoost() {
    const res = E.forceMarch(game, selectedId);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    sendOnlineState();
    render();
  }

  function doUndoBoost() {
    const res = E.undoForceMarch(game, selectedId);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    sendOnlineState();
    render();
  }

  function doBalance() {
    const res = E.performBalance(game, selectedId);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    selectedId = null;
    actionMode = null;
    sendOnlineState();
    render();
    setToast('串联完成：' + res.network.length + ' 名工人的耐力已重新分配。');
  }

  function startMode(mode) {
    if (game.status !== 'playing') return;
    if (!canLocalAct()) {
      setToast('请等待对手结束行动。');
      return;
    }
    if (!selectedId) return;
    let options = [];
    if (mode === 'breach') options = E.getBreachOptions(game, selectedId);
    else if (mode === 'build') options = E.getBuildOptions(game, selectedId);
    else options = E.getDismantleOptions(game, selectedId);
    if (!options.length) {
      if (mode === 'breach') setToast('没有相邻的可破障地形，或破障次数已用尽。');
      else if (mode === 'build') setToast('没有相邻的空道路、水泥地或草地可以设立路障。');
      else setToast('没有相邻的路障可以拆除。');
      return;
    }
    actionMode = mode;
    render();
  }

  function doModeAction(r, c) {
    let res;
    if (actionMode === 'breach') res = E.performBreach(game, selectedId, r, c);
    else if (actionMode === 'build') res = E.startBuild(game, selectedId, r, c);
    else res = E.performDismantle(game, selectedId, r, c);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    selectedId = null;
    actionMode = null;
    sendOnlineState();
    render();
  }

  function doEndActivation() {
    if (!selectedId) return;
    const res = E.endActivation(game, selectedId);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    selectedId = null;
    actionMode = null;
    sendOnlineState();
    render();
  }

  function handleEndPhase() {
    if (game.status !== 'playing') return;
    if (!canLocalAct()) {
      const lock = onlineLockCopy();
      setToast(lock ? lock.title + '，请等待对手行动。' : '等待联机同步。');
      return;
    }
    if (game.pendingPush) {
      setToast('请先选择击退方向。');
      return;
    }
    if (actionMode) {
      setToast('请先完成或取消地形选择（Esc）。');
      return;
    }
    selectedId = null;
    actionMode = null;
    const res = E.endPhase(game);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    sendOnlineState();
    render();
  }

  function onBoardClick(event) {
    const unitEl = event.target.closest('[data-unit]');
    if (unitEl) {
      handleUnitClick(unitEl.getAttribute('data-unit'));
      return;
    }
    const hexEl = event.target.closest('[data-hex]');
    if (!hexEl) return;
    const pos = parseHex(hexEl.getAttribute('data-hex'));
    handleHexClick(pos.r, pos.c);
  }

  function handleHexClick(r, c) {
    if (game.status !== 'playing') {
      showTerrain(r, c);
      return;
    }
    if (!canLocalAct()) {
      showTerrain(r, c);
      return;
    }
    if (game.pendingPush) {
      const ok = game.pendingPush.options.some(function (o) { return o.r === r && o.c === c; });
      if (ok) doChoosePush(r, c);
      else setToast('请点击紫色高亮的击退格。');
      return;
    }
    if (actionMode) {
      const options = actionOptionsForSelected();
      const ok = options.some(function (o) { return o.r === r && o.c === c; });
      if (ok) doModeAction(r, c);
      else setToast('请选择高亮的地形格，或按 Esc 取消。');
      return;
    }

    const sel = selectedUnit();
    if (!sel) {
      showTerrain(r, c);
      return;
    }
    if (sel.r === r && sel.c === c) return;

    const reachable = E.getReachable(game, selectedId);
    if (reachable[r + ',' + c] !== undefined) {
      const res = E.moveUnit(game, selectedId, r, c);
      if (!res.ok) {
        setToast(res.message);
        return;
      }
      sendOnlineState();
      render();
      return;
    }
    setToast('无法到达该格：超出移动力，或路径被单位/地形阻挡。');
  }

  function showResult() {
    const workersWin = game.status === 'workers_win';
    const policeWin = game.status === 'police_win';
    const compromise = game.status === 'compromise';
    els.resultBand.className = 'result-band' + (workersWin ? '' : (policeWin ? ' police' : (compromise ? ' compromise' : '')));
    els.resultEyebrow.textContent = workersWin ? 'WORKERS WIN' : (policeWin ? 'POLICE WIN' : 'COMPROMISE');
    els.resultTitle.textContent = workersWin ? '工人方获胜' : (policeWin ? '警察方获胜' : '双方妥协');
    els.resultText.textContent = E.getStatusText(game);

    const workersAlive = aliveCount('workers');
    const workersTotal = game.units.filter(function (u) { return u.side === 'workers'; }).length;
    const workersLost = workersTotal - workersAlive;
    const policeAlive = aliveCount('police');
    const policeTotal = game.units.filter(function (u) { return u.side === 'police'; }).length;
    const policeLost = policeTotal - policeAlive;
    const organizersAlive = aliveCount('workers', 'organizer');
    const infosAlive = aliveCount('workers', 'info');

    const stats = [
      ['最终回合', game.round + ' / ' + E.ROUND_LIMIT],
      ['舆论压力', Math.min(game.pressure, E.PRESSURE_MAX) + ' / ' + E.PRESSURE_MAX],
      ['组织者', '未被捕 ' + organizersAlive + ' / 2'],
      ['信息员', '在场 ' + infosAlive + ' / 2'],
      ['工人损失', '被捕 ' + workersLost + ' / ' + workersTotal],
      ['警方损失', '退出 ' + policeLost + ' / ' + policeTotal]
    ];

    els.resultStats.innerHTML = stats.map(function (pair) {
      return '<div class="result-stat"><span>' + esc(pair[0]) + '</span><strong>' + esc(pair[1]) + '</strong></div>';
    }).join('');

    if (els.newGameBtn) {
      els.newGameBtn.textContent = online && online.role === 'guest' ? '请求房主再来一局' : '再来一局';
    }

    if (!els.resultDialog.open) els.resultDialog.showModal();
  }

  function restartGame(skipConfirm) {
    if (online) {
      if (online.role !== 'host') {
        setToast('联机对局由房主开始新局。');
        return;
      }
      if (!online.connected) {
        setToast('等待对手加入房间。');
        return;
      }
      if (!skipConfirm && game.log.length > 1 && game.status === 'playing') {
        if (!window.confirm('重新开始联机对局？当前对局进度会丢失。')) return;
      }
      startOnlineGame(true);
      return;
    }
    if (!skipConfirm && game.status === 'playing' && game.log.length > 1) {
      if (!window.confirm('重新开始？当前对局进度会丢失。')) return;
    }
    window.clearTimeout(resultTimer);
    window.clearTimeout(toastTimer);
    if (els.resultDialog.open) els.resultDialog.close();
    if (els.rulesDialog.open) els.rulesDialog.close();
    game = E.createGame();
    selectedId = null;
    actionMode = null;
    resultShown = false;
    render();
    setToast('新对局开始：警察方先行动。');
  }

  function requestLeaveOnline() {
    if (!online) return;
    if (online.started && game.status === 'playing' && game.log.length > 1) {
      if (!window.confirm('离开联机房间？当前联机对局会结束。')) return;
    }
    leaveOnline(false);
  }

  function openRules() {
    if (!els.rulesDialog.open) els.rulesDialog.showModal();
  }

  function bindEvents() {
    els.board.addEventListener('click', onBoardClick);
    els.board.addEventListener('mouseover', function (event) {
      const hexEl = event.target.closest('[data-hex]');
      if (!hexEl) return;
      const pos = parseHex(hexEl.getAttribute('data-hex'));
      showTerrain(pos.r, pos.c);
    });

    els.selectionPanel.addEventListener('click', function (event) {
      const btn = event.target.closest('button[data-action]');
      if (!btn || btn.disabled) return;
      if (!canLocalAct()) {
        setToast('请等待对手结束行动。');
        return;
      }
      const action = btn.getAttribute('data-action');
      if (action === 'boost') doBoost();
      else if (action === 'undo-boost') doUndoBoost();
      else if (action === 'balance') doBalance();
      else if (action === 'breach') startMode('breach');
      else if (action === 'build') startMode('build');
      else if (action === 'dismantle') startMode('dismantle');
      else if (action === 'cancel-mode') {
        actionMode = null;
        render();
      } else if (action === 'end-activation') doEndActivation();
    });

    els.endPhaseBtn.addEventListener('click', handleEndPhase);
    els.rulesBtn.addEventListener('click', openRules);
    els.closeRulesBtn.addEventListener('click', function () { els.rulesDialog.close(); });
    els.closeRulesX.addEventListener('click', function () { els.rulesDialog.close(); });
    els.rulesDialog.addEventListener('click', function (event) {
      if (event.target === els.rulesDialog) els.rulesDialog.close();
    });
    els.restartBtn.addEventListener('click', function () { restartGame(false); });
    els.closeResultBtn.addEventListener('click', function () { els.resultDialog.close(); });
    els.newGameBtn.addEventListener('click', function () {
      if (online) {
        if (online.role === 'host') {
          els.resultDialog.close();
          startOnlineGame(true);
        } else {
          sendOnlineMessage({ type: 'rematch-request' });
          setToast('已请求房主再来一局。');
        }
        return;
      }
      els.resultDialog.close();
      restartGame(true);
    });
    els.resultDialog.addEventListener('click', function (event) {
      if (event.target === els.resultDialog) els.resultDialog.close();
    });

    els.onlineBtn.addEventListener('click', function () {
      openOnlineDialog(online ? (online.role === 'guest' ? 'join' : 'create') : onlineTab);
    });
    els.onlineBarRoomBtn.addEventListener('click', function () { openOnlineDialog(); });
    els.onlineBarLeaveBtn.addEventListener('click', requestLeaveOnline);
    els.onlineCloseX.addEventListener('click', function () { els.onlineDialog.close(); });
    els.onlineCloseBtn.addEventListener('click', function () { els.onlineDialog.close(); });
    els.onlineLeaveBtn.addEventListener('click', requestLeaveOnline);
    els.onlineReconnectBtn.addEventListener('click', reconnectOnline);
    els.onlineCreateTab.addEventListener('click', function () { selectOnlineTab('create'); });
    els.onlineJoinTab.addEventListener('click', function () { selectOnlineTab('join'); });
    els.onlineCreateBtn.addEventListener('click', createOnlineHost);
    els.onlineJoinBtn.addEventListener('click', joinOnlineRoom);
    els.onlineStartBtn.addEventListener('click', function () { startOnlineGame(false); });
    els.onlineCopyCodeBtn.addEventListener('click', copyRoomCode);
    els.onlineCopyLinkBtn.addEventListener('click', copyInviteLink);
    els.onlineSideSelect.addEventListener('change', function () {
      if (!online || online.role !== 'host' || online.started) return;
      online.hostSide = els.onlineSideSelect.value === 'workers' ? 'workers' : 'police';
      online.mySide = online.hostSide;
      sendOnlineMessage({ type: 'lobby', hostSide: online.hostSide });
      updateOnlineUi();
      render();
    });
    els.onlineJoinCode.addEventListener('keydown', function (event) {
      if (event.key === 'Enter') {
        event.preventDefault();
        joinOnlineRoom();
      }
    });
    els.onlineDialog.addEventListener('click', function (event) {
      if (event.target === els.onlineDialog) els.onlineDialog.close();
    });

    window.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && actionMode && !els.rulesDialog.open && !els.resultDialog.open) {
        actionMode = null;
        render();
        event.preventDefault();
      }
    });
  }

  function init() {
    cacheEls();
    els.board.setAttribute('viewBox', '0 0 ' + VIEW_W + ' ' + VIEW_H);
    els.pressureBar.innerHTML = '';
    for (let i = 0; i < E.PRESSURE_MAX; i++) {
      const seg = document.createElement('span');
      seg.className = 'pressure-seg';
      els.pressureBar.appendChild(seg);
    }
    game = E.createGame();
    bindEvents();
    render();
    showTerrain(1, 4);
    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (roomParam) {
      const code = normalizeRoomCode(roomParam);
      if (code.length === ROOM_LENGTH) els.onlineJoinCode.value = displayRoomCode(code);
      selectOnlineTab('join');
      openOnlineDialog('join');
    }
    window.FactoryStandoffApp = {
      getState: function () { return game; },
      getOnline: function () { return online; },
      restart: function () { restartGame(true); },
      render: render
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
