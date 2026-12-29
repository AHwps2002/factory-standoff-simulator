'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const E = require('../engine.js');

function loadStoryData() {
  const code = fs.readFileSync(path.join(__dirname, '..', 'story.js'), 'utf8');
  const sandbox = { window: {} };
  vm.runInNewContext(code, sandbox);
  return sandbox.window.FactoryStoryData;
}

function loadStartQuotes() {
  const source = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  const start = source.indexOf('const START_QUOTES = [');
  if (start < 0) return [];
  const arrayStart = start + 'const START_QUOTES = '.length;
  const end = source.indexOf('];', arrayStart);
  if (end < 0) return [];
  return vm.runInNewContext('(' + source.slice(arrayStart, end + 1) + ')', {});
}

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok  ' + name);
  } catch (err) {
    console.error('FAIL  ' + name);
    console.error(err && err.stack ? err.stack : err);
    process.exitCode = 1;
  }
}

function clearAllUnits(state) {
  state.units.forEach(function (u) { u.alive = false; });
}

function createGameWithEventCards(uses) {
  const base = E.SCENARIOS.find(function (sc) { return sc.id === 'standard-9x8'; });
  const raw = JSON.parse(JSON.stringify(base));
  raw.id = 'test-event-' + uses;
  raw.name = '事件卡测试地图';
  raw.eventCardUses = uses;
  return E.createGame({ scenario: E.normalizeScenario(raw) });
}

function setupCustom(units) {
  const state = E.createGame();
  clearAllUnits(state);
  units.forEach(function (spec) {
    const u = state.units.find(function (x) { return x.id === spec.id; });
    assert(u, 'unknown unit ' + spec.id);
    u.alive = true;
    u.sta = spec.sta === undefined ? u.maxSta : spec.sta;
    u.r = spec.r;
    u.c = spec.c;
    u.activated = false;
    u.moved = false;
    u.acted = false;
    u.boostUsed = false;
    u.attacked = false;
  });
  return state;
}

function setupOpen(units, rows, cols) {
  const height = rows || 8;
  const width = cols || 9;
  const board = Array.from({ length: height }, function () { return new Array(width).fill('road'); });
  const scenario = E.normalizeScenario({
    id: 'test-open',
    name: '测试空地',
    rows: height,
    cols: width,
    pressureMax: 12,
    roundLimit: 12,
    eventCardUses: 1,
    board: board,
    unitCounts: E.DEFAULT_UNIT_COUNTS,
    droneCharger: { r: height - 2, c: Math.floor(width / 2) }
  });
  const state = E.createGame({ scenario: scenario });
  clearAllUnits(state);
  units.forEach(function (spec) {
    const u = state.units.find(function (x) { return x.id === spec.id; });
    assert(u, 'unknown unit ' + spec.id);
    u.alive = true;
    u.sta = spec.sta === undefined ? u.maxSta : spec.sta;
    u.r = spec.r;
    u.c = spec.c;
    u.activated = false;
    u.moved = false;
    u.acted = false;
    u.boostUsed = false;
    u.attacked = false;
  });
  return state;
}

test('初始局面：10 名工人、10 名警察，警察先手', function () {
  const s = E.createGame();
  assert.strictEqual(s.round, 1);
  assert.strictEqual(s.phase, 'police');
  assert.strictEqual(s.pressure, 0);
  assert.strictEqual(s.pressureStarted, false);
  assert.strictEqual(s.breachesUsed, 0);
  assert.strictEqual(s.eventCardUses, 1);
  assert.strictEqual(s.eventCards.police.maxUses, 1);
  assert.strictEqual(E.JAM_RADIUS, 3);
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'workers'; }).length, 10);
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'police'; }).length, 10);
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'workers' && u.type === 'worker'; }).length, 6);
  assert.strictEqual(s.units.filter(function (u) { return u.type === 'officer'; }).length, 6);
  assert.strictEqual(s.units.filter(function (u) { return u.type === 'organizer'; }).length, 2);
  assert.strictEqual(s.units.filter(function (u) { return u.type === 'info'; }).length, 2);
  assert.strictEqual(s.units.filter(function (u) { return u.type === 'drone'; }).length, 1);
  const drone = E.getUnit(s, 'p-drone-1');
  assert.strictEqual(drone.vision, 3);
  assert.strictEqual(drone.energy, 3);
  assert.strictEqual(E.DRONE_ENERGY_MAX, 3);
  assert.strictEqual(E.DRONE_CHARGER.r, 6);
  assert.strictEqual(E.DRONE_CHARGER.c, 5);
});

test('可选地图文件夹：所有 JSON 地图可规范化并通过部署区容量校验', function () {
  const dir = path.join(__dirname, '..', 'maps');
  const index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8'));
  assert(Array.isArray(index));
  assert(index.length >= 4);
  const ids = new Set();
  index.forEach(function (file) {
    const map = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    assert(map.id, file + ' 缺少 id');
    assert(!ids.has(map.id), '重复地图 id: ' + map.id);
    ids.add(map.id);
    assert.strictEqual(map.optional, true, file + ' 应标记为可选地图');
    const norm = E.normalizeScenario(map);
    assert(norm.deployZones.workers.length > 0, file + ' 工人部署区为空');
    assert(norm.deployZones.police.length > 0, file + ' 警察部署区为空');
    const workerTotal = Object.keys(norm.unitCounts.workers).reduce(function (sum, key) { return sum + norm.unitCounts.workers[key]; }, 0);
    const policeTotal = Object.keys(norm.unitCounts.police).reduce(function (sum, key) { return sum + norm.unitCounts.police[key]; }, 0);
    assert(workerTotal <= norm.deployZones.workers.length, file + ' 工人容量不足');
    assert(policeTotal <= norm.deployZones.police.length, file + ' 警察容量不足');
  });
  assert(ids.has('medium-depth'), '缺少用户提供的中等纵深地图');
});

test('剧情模式：关卡数据覆盖早中后期，阵营和中纵深地图符合设定', function () {
  const story = loadStoryData();
  assert(story && Array.isArray(story.missions));
  assert(story.missions.length >= 8);
  assert(story.titleEn && story.introEn, '剧情模式缺少英文标题或导语');
  const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
  story.chapters.forEach(function (chapter) {
    assert(chapter.quote && chapter.quote.zh, chapter.id + ' 缺少章节格言');
    assert(appSource.indexOf(chapter.quote.zh) >= 0, chapter.id + ' 的格言应来自游戏内格言');
    assert(Array.isArray(chapter.story) && chapter.story.length >= 3, chapter.id + ' 缺少章节剧情');
    assert(Array.isArray(chapter.documents), chapter.id + ' 缺少档案摘录');
    assert(chapter.titleEn && chapter.summaryEn, chapter.id + ' 缺少英文章节标题或摘要');
    assert(Array.isArray(chapter.storyEn) && chapter.storyEn.length === chapter.story.length, chapter.id + ' 英文章节剧情不完整');
    assert(chapter.quote.en && chapter.quote.sourceEn, chapter.id + ' 缺少英文章节格言或出处');
    chapter.documents.forEach(function (doc) {
      assert(doc.en && doc.sourceEn, chapter.id + ' 档案缺少英文文本：' + (doc.zh || ''));
    });
  });
  assert(story.ending && story.ending.titleEn && Array.isArray(story.ending.linesEn), '结局缺少英文文本');
  assert.strictEqual(story.ending.linesEn.length, story.ending.lines.length, '英文结局行数与中文不一致');
  const storyQuotes = [];
  story.chapters.forEach(function (chapter) {
    if (chapter.quote) storyQuotes.push(chapter.quote.zh);
    (chapter.documents || []).forEach(function (doc) { if (doc && doc.zh) storyQuotes.push(doc.zh); });
  });
  loadStartQuotes().filter(function (quote) { return quote.fictional !== false; }).forEach(function (quote) {
    assert(storyQuotes.indexOf(quote.zh) >= 0, '剧情模式未涉及游戏内文本格言：' + quote.zh);
  });
  const maps = new Map();
  E.SCENARIOS.forEach(function (sc) { maps.set(sc.id, sc); });
  const index = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'maps', 'index.json'), 'utf8'));
  index.forEach(function (file) {
    const map = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'maps', file), 'utf8'));
    maps.set(map.id, map);
  });
  story.missions.forEach(function (mission) {
    assert(mission.id && mission.title && mission.mapId, '剧情关卡缺少字段');
    ['titleEn', 'descriptionEn', 'objectiveEn', 'introEn', 'outroEn'].forEach(function (key) {
      assert(mission[key], mission.id + ' 缺少英文剧情字段：' + key);
    });
    assert(mission.playerSide === 'workers' || mission.playerSide === 'police');
    assert(Array.isArray(mission.success) && mission.success.length, mission.id + ' 缺少成功条件');
    const base = maps.get(mission.mapId);
    assert(base, mission.id + ' 地图不存在');
    const scenario = E.normalizeScenario({
      id: 'story-' + mission.id,
      name: mission.title,
      description: mission.description,
      rows: base.rows,
      cols: base.cols,
      pressureMax: base.pressureMax,
      roundLimit: base.roundLimit,
      eventCardUses: base.eventCardUses,
      board: base.board,
      heights: base.heights,
      unitCounts: mission.unitCounts,
      customUnits: [],
      customEventCards: [],
      initialPositions: mission.initialPositions || null,
      deployZonesCustom: false
    });
    const workerTotal = Object.keys(scenario.unitCounts.workers).reduce(function (sum, key) { return sum + scenario.unitCounts.workers[key]; }, 0);
    const policeTotal = Object.keys(scenario.unitCounts.police).reduce(function (sum, key) { return sum + scenario.unitCounts.police[key]; }, 0);
    assert(workerTotal <= scenario.deployZones.workers.length, mission.id + ' 工人容量不足');
    assert(policeTotal <= scenario.deployZones.police.length, mission.id + ' 警察容量不足');
    assert.strictEqual(scenario.initialPositions.workers.length, workerTotal, mission.id + ' 工人初始位置数量不符');
    assert.strictEqual(scenario.initialPositions.police.length, policeTotal, mission.id + ' 警察初始位置数量不符');
    const storyGame = E.createGame({ scenario: scenario });
    assert(storyGame.units.every(function (u) { return u.alive && u.placed; }), mission.id + ' 仍有单位未放置');
    ['workers', 'police'].forEach(function (side) {
      const rows = new Set(storyGame.units.filter(function (u) { return u.side === side; }).map(function (u) { return u.r; }));
      assert(rows.size >= 2, mission.id + ' ' + side + ' 初始布局不应只堆在一行');
    });
  });
  const early = story.missions.filter(function (m) { return m.chapter === 'early'; });
  const mid = story.missions.filter(function (m) { return m.chapter === 'mid'; });
  const late = story.missions.filter(function (m) { return m.chapter === 'late' || m.chapter === 'final'; });
  assert(early.length >= 3 && mid.length >= 2 && late.length >= 3);
  early.forEach(function (m) {
    assert.strictEqual(m.playerSide, 'workers');
    assert.strictEqual(m.unitCounts.workers.info, 0);
    assert.strictEqual(m.unitCounts.police.water, 0);
    assert.strictEqual(m.unitCounts.police.engineer, 0);
    assert(m.success.indexOf('compromise') >= 0);
  });
  mid.forEach(function (m) {
    assert.strictEqual(m.playerSide, 'police');
    assert.strictEqual(m.unitCounts.workers.info, 0);
    assert(m.unitCounts.police.water > 0);
    assert(m.unitCounts.police.engineer > 0);
    assert(m.success.indexOf('police_win') >= 0);
  });
  late.forEach(function (m) {
    assert.strictEqual(m.mapId, 'medium-depth');
    assert(m.unitCounts.workers.info > 0);
  });
  const final = story.missions[story.missions.length - 1];
  assert.strictEqual(final.mapId, 'medium-depth');
  assert(final.success.indexOf('workers_win') >= 0 && final.success.indexOf('police_win') >= 0 && final.success.indexOf('compromise') >= 0);
});

test('默认部署：预设与可选地图的单位分层展开并保留组织者网络', function () {
  const maps = E.SCENARIOS.slice();
  const index = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'maps', 'index.json'), 'utf8'));
  index.forEach(function (file) {
    maps.push(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'maps', file), 'utf8')));
  });
  const avg = function (list, key) {
    return list.reduce(function (sum, item) { return sum + item[key]; }, 0) / Math.max(1, list.length);
  };
  maps.forEach(function (raw) {
    const game = E.createGame({ scenario: raw });
    const units = game.units.filter(function (u) { return u.alive && u.placed; });
    const keys = new Set(units.map(function (u) { return u.r + ',' + u.c; }));
    assert.strictEqual(keys.size, units.length, raw.id + ' 默认部署出现重叠');
    const sideUnits = function (side) { return units.filter(function (u) { return u.side === side; }); };
    ['workers', 'police'].forEach(function (side) {
      const zoneRows = new Set((game.deployZones[side] || []).map(function (p) { return p.r; }));
      if (zoneRows.size >= 2) {
        const usedRows = new Set(sideUnits(side).map(function (u) { return u.r; }));
        assert(usedRows.size >= 2, raw.id + ' ' + side + ' 默认部署没有展开到多行');
      }
    });
    const frontWorkers = sideUnits('workers').filter(function (u) { return u.type === 'worker'; });
    const backWorkers = sideUnits('workers').filter(function (u) { return u.type === 'organizer' || u.type === 'info'; });
    if (frontWorkers.length && backWorkers.length) {
      assert(avg(frontWorkers, 'r') > avg(backWorkers, 'r'), raw.id + ' 工人应位于组织者与信息员前方');
    }
    const officers = sideUnits('police').filter(function (u) { return u.type === 'officer'; });
    const supports = sideUnits('police').filter(function (u) { return ['water', 'jammer', 'engineer', 'drone'].indexOf(u.type) >= 0; });
    if (officers.length && supports.length) {
      assert(avg(officers, 'r') < avg(supports, 'r'), raw.id + ' 警员应位于警用支援单位前方');
    }
    sideUnits('workers').filter(function (u) { return u.type === 'organizer'; }).forEach(function (organizer) {
      assert(E.getBalanceNetwork(game, organizer.id).length >= 2, raw.id + ' 组织者网络过小');
    });
  });
});

test('预设地图：提供 5 种尺寸，部署区容量足够，充电桩在警察一侧', function () {
  assert.strictEqual(E.SCENARIOS.length, 5);
  const sizes = E.SCENARIOS.map(function (sc) { return sc.rows + 'x' + sc.cols; });
  assert.strictEqual(new Set(sizes).size, 5);
  E.SCENARIOS.forEach(function (scenario) {
    const norm = E.normalizeScenario(scenario);
    const workerTotal = ['worker', 'organizer', 'info'].reduce(function (sum, type) { return sum + norm.unitCounts.workers[type]; }, 0);
    const policeTotal = ['officer', 'water', 'jammer', 'engineer', 'drone'].reduce(function (sum, type) { return sum + norm.unitCounts.police[type]; }, 0);
    assert(workerTotal <= norm.deployZones.workers.length, scenario.id + ' 工人部署区容量');
    assert(policeTotal <= norm.deployZones.police.length, scenario.id + ' 警察部署区容量');
    assert(norm.droneCharger.r > Math.floor(norm.rows / 2), scenario.id + ' 充电桩应在警察一侧');
  });
});

test('部署区：地图自定义的部署区用于初始单位位置，并可拒绝重叠或不可通行区域', function () {
  const board = Array.from({ length: 8 }, function () { return new Array(9).fill('road'); });
  const custom = E.normalizeScenario({
    id: 'custom-zones', name: '自定义部署区', rows: 8, cols: 9, board: board,
    unitCounts: {
      workers: { worker: 1, organizer: 1, info: 0 },
      police: { officer: 1, water: 0, jammer: 0, engineer: 0, drone: 0 }
    },
    deployZonesCustom: true,
    deployZones: {
      workers: [{ r: 1, c: 1 }, { r: 1, c: 2 }],
      police: [{ r: 6, c: 7 }]
    }
  });
  assert.strictEqual(custom.deployZonesCustom, true);
  assert.deepStrictEqual(custom.deployZones.workers, [{ r: 1, c: 1 }, { r: 1, c: 2 }]);
  assert.deepStrictEqual(custom.deployZones.police, [{ r: 6, c: 7 }]);
  const state = E.createGame({ scenario: custom });
  assert.deepStrictEqual(state.units.filter(function (u) { return u.side === 'workers'; }).map(function (u) { return [u.r, u.c]; }).sort(), [[1, 1], [1, 2]]);
  assert.deepStrictEqual(state.units.filter(function (u) { return u.side === 'police'; }).map(function (u) { return [u.r, u.c]; }), [[6, 7]]);

  assert.throws(function () {
    E.normalizeScenario({
      id: 'overlap-zones', name: '重叠部署区', rows: 8, cols: 9, board: board,
      unitCounts: E.DEFAULT_UNIT_COUNTS,
      deployZonesCustom: true,
      deployZones: { workers: [{ r: 1, c: 1 }], police: [{ r: 1, c: 1 }] }
    });
  }, /不能重叠/);
  assert.throws(function () {
    const walls = board.map(function (row) { return row.slice(); });
    walls[6][7] = 'building';
    E.normalizeScenario({
      id: 'wall-zones', name: '不可通行部署区', rows: 8, cols: 9, board: walls,
      unitCounts: E.DEFAULT_UNIT_COUNTS,
      deployZonesCustom: true,
      deployZones: { workers: [{ r: 1, c: 1 }], police: [{ r: 6, c: 7 }] }
    });
  }, /不可通行地形/);

  const auto = E.normalizeScenario({
    id: 'auto-zones', name: '自动部署区', rows: 8, cols: 9, board: board,
    unitCounts: E.DEFAULT_UNIT_COUNTS,
    deployZonesCustom: false,
    deployZones: { workers: [{ r: 1, c: 1 }], police: [{ r: 6, c: 7 }] }
  });
  assert.strictEqual(auto.deployZonesCustom, false);
  assert.strictEqual(auto.deployZones.workers.some(function (p) { return p.r === 1 && p.c === 1 && p.r !== 0; }), true);
  assert(auto.deployZones.workers.length > 1);
});

test('部署阶段：单位先不上场，各方只能在自己的区域部署，完成后进入第 1 回合', function () {
  const s = E.createGame({ scenario: 'standard-9x8', deployment: true });
  assert.strictEqual(s.stage, 'deploy');
  assert.strictEqual(s.phase, 'police');
  assert.strictEqual(s.round, 1);
  assert.strictEqual(s.units.some(function (u) { return u.placed; }), false);
  assert.strictEqual(E.getVisionHexes(s, 'police').size, 0);
  const officer = E.getUnit(s, 'p-officer-1');
  const opts = E.getDeploymentOptions(s, officer.id);
  assert(opts.length > 0);
  assert(opts.every(function (p) { return s.deployZones.police.some(function (z) { return z.r === p.r && z.c === p.c; }); }));
  const placed = E.deployUnit(s, officer.id, opts[0].r, opts[0].c);
  assert.strictEqual(placed.ok, true);
  assert.strictEqual(officer.placed, true);
  assert.strictEqual(E.deployUnit(s, 'w-worker-1', s.deployZones.workers[0].r, s.deployZones.workers[0].c).ok, false);
  assert.strictEqual(E.autoDeploySide(s).ok, true);
  assert.strictEqual(E.endDeployment(s).ok, true);
  assert.strictEqual(s.phase, 'workers');
  assert.strictEqual(s.stage, 'deploy');
  assert.strictEqual(E.autoDeploySide(s).ok, true);
  assert.strictEqual(E.endDeployment(s).ok, true);
  assert.strictEqual(s.phase, 'police');
  assert.strictEqual(s.stage, 'play');
  assert.strictEqual(s.round, 1);
  assert.strictEqual(s.units.every(function (u) { return u.placed; }), true);
  assert.strictEqual(E.endDeployment(s).ok, false);
});

test('AI：能自动完成部署并走完双方一个回合', function () {
  const s = E.createGame({ scenario: 'compact-7x6', deployment: true });
  assert.strictEqual(E.aiTakeTurn(s).ok, true);
  assert.strictEqual(s.phase, 'workers');
  assert.strictEqual(s.stage, 'deploy');
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'police' && u.placed; }).length, 8);
  assert.strictEqual(E.aiTakeTurn(s).ok, true);
  assert.strictEqual(s.stage, 'play');
  assert.strictEqual(s.phase, 'police');
  assert.strictEqual(E.aiTakeTurn(s).ok, true);
  assert.strictEqual(s.phase, 'workers');
  assert.strictEqual(E.aiTakeTurn(s).ok, true);
  assert.strictEqual(s.phase, 'police');
  assert.strictEqual(s.round, 2);
});

test('自定义场景参数：地图尺寸、舆论上限、回合上限与单位数量可独立设置', function () {
  const base = E.normalizeScenario('standard-9x8');
  const board = base.board.map(function (row) {
    return row.map(function (cell) { return cell === 'charger' ? 'concrete' : cell; });
  });
  board[6][3] = 'charger';
  const sc = {
    id: 'custom-test', name: '测试地图', rows: 8, cols: 9,
    pressureMax: 7, roundLimit: 9,
    board: board,
    unitCounts: {
      workers: { worker: 3, organizer: 1, info: 1 },
      police: { officer: 4, water: 1, jammer: 1, engineer: 1, drone: 1 }
    }
  };
  const s = E.createGame({ scenario: sc, deployment: true });
  assert.strictEqual(s.rows, 8);
  assert.strictEqual(s.cols, 9);
  assert.strictEqual(s.pressureMax, 7);
  assert.strictEqual(s.roundLimit, 9);
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'workers'; }).length, 5);
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'police'; }).length, 8);
  assert.strictEqual(s.droneCharger.r, 6);
  assert.strictEqual(s.droneCharger.c, 3);
  assert.strictEqual(E.getStatusText(Object.assign({}, s, { status: 'compromise' })), '第 9 回合结束，舆论压力未满 7。双方接受妥协。');
});

test('版图扩建为 9×8：厂内前三行可通行，第 4 行已有前哨，双方各有两个 5 人网络', function () {
  const s = E.createGame();
  assert.strictEqual(E.ROWS, 8);
  assert.strictEqual(E.COLS, 9);
  assert.strictEqual(s.board.length, 8);
  for (let c = 0; c < E.COLS; c++) {
    assert.strictEqual(E.isPassableTerrain(s, 1, c), true);
    assert.strictEqual(E.isPassableTerrain(s, 2, c), true);
    assert.strictEqual(E.isPassableTerrain(s, 3, c), true);
  }
  assert.strictEqual(s.units.filter(function (u) { return u.r === 3; }).length, 6, '第 4 行新阵型应有 6 名前沿罢工工人');
  assert.strictEqual(E.getBalanceNetwork(s, 'w-org-1').length, 5);
  assert.strictEqual(E.getBalanceNetwork(s, 'w-org-2').length, 5);
});

test('六边形坐标与距离', function () {
  assert.strictEqual(E.hexDistance({ r: 1, c: 0 }, { r: 1, c: 1 }), 1);
  assert.strictEqual(E.hexDistance({ r: 1, c: 0 }, { r: 2, c: 0 }), 1);
  assert.strictEqual(E.hexDistance({ r: 1, c: 0 }, { r: 1, c: 2 }), 2);
  assert.strictEqual(E.hexDistance({ r: 1, c: 0 }, { r: 5, c: 4 }), 6);
  const s = E.createGame();
  assert.strictEqual(E.neighbors(s, 0, 0).length, 2);
  assert.strictEqual(E.neighbors(s, 3, 4).length, 6);
});

test('移动与地形消耗：草地需要 2 点移动力', function () {
  const s = E.createGame();
  clearAllUnits(s);
  s.phase = 'workers';
  const w = E.getUnit(s, 'w-worker-1');
  w.alive = true;
  w.r = 6;
  w.c = 0; // A7 草地
  // 清空路径上的单位
  const options = E.getReachable(s, w.id);
  assert(options['6,0'] === 0);
  assert.strictEqual(options['5,0'], 1); // A7 -> A6 柏油路 1
  assert.strictEqual(options['6,1'], 2); // A7 -> B7 草地 2
  assert.strictEqual(options['7,0'], 1); // A7 -> A8 柏油路 1
  assert.strictEqual(options['5,1'], 2); // 经 A6 进入 B6 柏油路：1 + 1
  assert.strictEqual(options['7,1'], 2); // 经 A8 进入 B8 柏油路：1 + 1
  assert.strictEqual(options['6,2'], 3); // 经 B7 进入 C7 水泥地：2 + 1
  assert.strictEqual(options['5,4'], undefined); // 超出本回合移动力
});

test('单位不可穿过或停在其他单位所在格', function () {
  const s = setupCustom([
    { id: 'p-officer-1', r: 7, c: 1 },
    { id: 'p-officer-2', r: 7, c: 2 },
    { id: 'p-jammer-1', r: 6, c: 2 }
  ]);
  // 警员 1 在 B8，右侧 C8 被警员 2 占据，上方 C7 被屏蔽车占据
  const reach = E.getReachable(s, 'p-officer-1');
  assert.strictEqual(reach['7,2'], undefined);
  assert.strictEqual(reach['6,2'], undefined);
  assert(reach['7,0'] !== undefined);
});

test('强行军：消耗 1 点耐力换取 +1 移动力，每回合限一次', function () {
  const s = E.createGame();
  const o = E.getUnit(s, 'p-officer-1');
  assert.strictEqual(E.canBoost(s, o.id), true);
  const r1 = E.forceMarch(s, o.id);
  assert.strictEqual(r1.ok, true);
  assert.strictEqual(o.sta, 3);
  assert.strictEqual(o.boostUsed, true);
  const again = E.forceMarch(s, o.id);
  assert.strictEqual(again.ok, false);
  const reach = E.getReachable(s, o.id);
  assert(reach['6,1'] !== undefined); // 移动力 +1 后确实扩展了可达范围
  const m = E.moveUnit(s, o.id, 6, 1);
  assert.strictEqual(m.ok, true);
  assert.strictEqual(o.moved, true);
  assert.strictEqual(E.forceMarch(s, o.id).ok, false);
});

test('强行军在移动前可以撤销，移动后不可撤销', function () {
  const s = E.createGame();
  const o = E.getUnit(s, 'p-officer-1');
  E.forceMarch(s, o.id);
  assert.strictEqual(o.sta, 3);
  assert.strictEqual(E.canUndoForceMarch(s, o.id), true);
  const undo = E.undoForceMarch(s, o.id);
  assert.strictEqual(undo.ok, true);
  assert.strictEqual(o.sta, 4);
  assert.strictEqual(o.boostUsed, false);
  E.forceMarch(s, o.id);
  E.moveUnit(s, o.id, 6, 1);
  assert.strictEqual(E.canUndoForceMarch(s, o.id), false);
  assert.strictEqual(E.undoForceMarch(s, o.id).ok, false);
});

test('耐力为 0 的单位无法激活，但可被平衡恢复', function () {
  const s = E.createGame();
  const w = E.getUnit(s, 'w-worker-1');
  s.phase = 'workers';
  w.sta = 0;
  assert.strictEqual(E.canSelectUnit(s, w.id), false);
  assert.strictEqual(E.forceMarch(s, w.id).ok, false);
});

test('攻击与击退：半额以下受击后被击退，到 0 但仍留在场上', function () {
  const s = setupCustom([
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'w-org-1', r: 3, c: 3, sta: 2 }
  ]);
  s.phase = 'police';
  const hit = E.performAttack(s, 'p-officer-1', 'w-org-1');
  assert.strictEqual(hit.ok, true);
  const org = E.getUnit(s, 'w-org-1');
  assert.strictEqual(org.sta, 1);
  assert.strictEqual(org.r, 3);
  assert.strictEqual(org.c, 4);
  // 下一回合再从 1 打到 0：仍然击退，但不消灭
  s.round = 2;
  s.phase = 'police';
  s.units.forEach(function (u) { u.activated = false; u.acted = false; u.moved = false; });
  org.sta = 1;
  org.r = 3;
  org.c = 3;
  E.getUnit(s, 'p-officer-1').r = 3;
  E.getUnit(s, 'p-officer-1').c = 2;
  const hit2 = E.performAttack(s, 'p-officer-1', 'w-org-1');
  assert.strictEqual(hit2.ok, true);
  assert.strictEqual(org.sta, 0);
  assert.strictEqual(org.alive, true);
  assert.strictEqual(org.r, 3);
  assert.strictEqual(org.c, 4);
});

test('攻击与击退：半额以上受击不击退', function () {
  const s = setupCustom([
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'w-org-1', r: 3, c: 3, sta: 3 }
  ]);
  const before = E.getUnit(s, 'w-org-1');
  E.performAttack(s, 'p-officer-1', 'w-org-1');
  assert.strictEqual(before.sta, 2);
  assert.strictEqual(before.r, 3);
  assert.strictEqual(before.c, 3);
});

test('0 耐力目标再受攻击即被捕/退出，最后一名组织者被捕则警察胜', function () {
  const s = setupCustom([
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'w-org-1', r: 3, c: 3, sta: 0 }
  ]);
  s.pressure = 11;
  const res = E.performAttack(s, 'p-officer-1', 'w-org-1');
  assert.strictEqual(res.captured, true);
  assert.strictEqual(E.getUnit(s, 'w-org-1').alive, false);
  assert.strictEqual(s.status, 'police_win');
  assert.strictEqual(s.reason, 'organizers');
  // 即使压力即将满，最后一名组织者在回合结束前被捕，也是警察立即获胜
  assert.strictEqual(s.pressure, 11);
});

test('工人方单位在 0 耐力时被攻击视为被捕；两名组织者尚存则不结束', function () {
  const s = setupCustom([
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'w-worker-1', r: 3, c: 3, sta: 0 },
    { id: 'w-org-1', r: 1, c: 2 },
    { id: 'w-org-2', r: 5, c: 5 }
  ]);
  const res = E.performAttack(s, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(res.captured, true);
  assert.strictEqual(s.status, 'playing');
});

test('串联平衡：2 格内通过相邻工人单位连通，平衡后回复最低者 1 点耐力', function () {
  const s = E.createGame();
  s.phase = 'workers';
  const network = E.getBalanceNetwork(s, 'w-org-1').map(function (u) { return u.id; }).sort();
  assert.deepStrictEqual(network, ['w-info-1', 'w-org-1', 'w-worker-1', 'w-worker-3', 'w-worker-5'].sort());
  // 调整耐力，使 5 人网络总耐力为 10，平均分配后每人 2
  E.getUnit(s, 'w-org-1').sta = 4;
  E.getUnit(s, 'w-worker-1').sta = 2;
  E.getUnit(s, 'w-info-1').sta = 0;
  E.getUnit(s, 'w-worker-3').sta = 2;
  E.getUnit(s, 'w-worker-5').sta = 2;
  const networkIds = ['w-org-1', 'w-worker-1', 'w-info-1', 'w-worker-3', 'w-worker-5'];
  const before = networkIds
    .reduce(function (sum, id) { return sum + E.getUnit(s, id).sta; }, 0);
  const res = E.performBalance(s, 'w-org-1');
  assert.strictEqual(res.ok, true);
  const after = networkIds
    .reduce(function (sum, id) { return sum + E.getUnit(s, id).sta; }, 0);
  assert.strictEqual(after, before + 1);
  assert.strictEqual(E.getUnit(s, 'w-info-1').sta, 2);
  assert.strictEqual(E.getUnit(s, 'w-org-1').sta, 3);
  assert.strictEqual(E.getUnit(s, 'w-worker-1').sta, 2);
  assert.strictEqual(E.getUnit(s, 'w-worker-3').sta, 2);
  assert.strictEqual(E.getUnit(s, 'w-worker-5').sta, 2);
  assert.strictEqual(res.healId, 'w-org-1');
});

test('串联回复优先选择组织者或信息员，而不是同耐力的工人', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 1, c: 1 },
    { id: 'w-info-1', r: 1, c: 0 },
    { id: 'w-worker-1', r: 1, c: 2 }
  ]);
  s.phase = 'workers';
  E.getUnit(s, 'w-org-1').sta = 4;
  E.getUnit(s, 'w-info-1').sta = 0;
  E.getUnit(s, 'w-worker-1').sta = 0;
  const res = E.performBalance(s, 'w-org-1');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(E.getUnit(s, 'w-org-1').sta, 2);
  assert.strictEqual(E.getUnit(s, 'w-worker-1').sta, 1);
  assert.strictEqual(E.getUnit(s, 'w-info-1').sta, 2);
  assert.strictEqual(res.healId, 'w-info-1');
});

test('警方事件卡网络公关：每回合最多 1 次、按地图次数使用，降低 2 点压力', function () {
  const s = createGameWithEventCards(2);
  s.phase = 'police';
  s.pressureStarted = true;
  s.pressure = 5;
  const first = E.useEventCard(s, 'police');
  assert.strictEqual(first.ok, true);
  assert.strictEqual(s.pressure, 3);
  assert.strictEqual(E.getEventCardStatus(s, 'police').uses, 1);
  assert.notStrictEqual(E.canUseEventCard(s, 'police'), null, '同一回合不能再次使用');
  s.round = 2;
  s.pressure = 4;
  const second = E.useEventCard(s, 'police');
  assert.strictEqual(second.ok, true);
  assert.strictEqual(s.pressure, 2);
  assert.strictEqual(E.getEventCardStatus(s, 'police').uses, 0);
  s.round = 3;
  s.pressure = 2;
  assert.notStrictEqual(E.canUseEventCard(s, 'police'), null, '整局次数用完后不能再次使用');
});

test('事件卡次数由地图决定：标准地图 1 次，自定义地图可调', function () {
  const standard = E.createGame();
  assert.strictEqual(standard.eventCards.police.maxUses, 1);
  assert.strictEqual(standard.eventCards.workers.maxUses, 1);
  const custom = createGameWithEventCards(3);
  assert.strictEqual(custom.eventCardUses, 3);
  assert.strictEqual(custom.eventCards.police.maxUses, 3);
  assert.strictEqual(custom.eventCards.workers.maxUses, 3);
  const base = JSON.parse(JSON.stringify(E.SCENARIOS.find(function (sc) { return sc.id === 'standard-9x8'; })));
  base.eventCardUses = 99;
  assert.strictEqual(E.normalizeScenario(base).eventCardUses, 5);
  base.eventCardUses = -3;
  assert.strictEqual(E.normalizeScenario(base).eventCardUses, 0);
});

test('工人事件卡即兴演讲：所有组织者网络中的受损单位回复 1 点耐力', function () {
  const s = E.createGame();
  s.phase = 'workers';
  const network = E.getEventNetworkUnits(s);
  network.forEach(function (u) { u.sta = u.maxSta; });
  const info = E.getUnit(s, 'w-info-1');
  const worker = E.getUnit(s, 'w-worker-1');
  info.sta = 0;
  worker.sta = 1;
  const res = E.useEventCard(s, 'workers');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(info.sta, 1);
  assert.strictEqual(worker.sta, 2);
  assert.strictEqual(E.getEventCardStatus(s, 'workers').uses, 0);
  assert.notStrictEqual(E.canUseEventCard(s, 'workers'), null, '整局次数用完后不能再次使用');
});

test('AI 会在压力接近上限时使用网络公关，并在串联网络受损时使用即兴演讲', function () {
  const policeState = E.createGame();
  policeState.phase = 'police';
  policeState.pressureStarted = true;
  policeState.pressure = 10;
  const policeStep = E.aiNextStep(policeState);
  assert.strictEqual(policeStep.ok, true);
  assert.strictEqual(policeStep.stepType, 'event');
  assert.strictEqual(policeState.pressure, 8);

  const workerState = E.createGame();
  workerState.phase = 'workers';
  E.getUnit(workerState, 'w-info-1').sta = 0;
  const workerStep = E.aiNextStep(workerState);
  assert.strictEqual(workerStep.ok, true);
  assert.strictEqual(workerStep.stepType, 'event');
  assert(E.getUnit(workerState, 'w-info-1').sta >= 1);
});

test('AI 工人会拆除挡路的己方路障主动出击', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 4, c: 3 },
    { id: 'w-worker-1', r: 4, c: 4 },
    { id: 'p-officer-1', r: 4, c: 6 }
  ]);
  s.phase = 'workers';
  s.board[4][5] = 'barricade';
  E.aiTakeTurn(s);
  assert.strictEqual(s.board[4][5], 'gap');
  assert(s.log.some(function (entry) { return entry.text.indexOf('拆除路障') >= 0; }));
});

test('串联不会跨越 2 格外或穿过非工人单位', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 3, c: 4 },
    { id: 'w-worker-1', r: 3, c: 5 },
    { id: 'w-worker-2', r: 3, c: 6 },
    { id: 'w-worker-3', r: 3, c: 7 }
  ]);
  const ids = E.getBalanceNetwork(s, 'w-org-1').map(function (u) { return u.id; }).sort();
  assert.deepStrictEqual(ids, ['w-org-1', 'w-worker-1', 'w-worker-2'].sort());
});

test('工程车破障：卷帘门打开、铁丝网变缺口，且没有总次数上限', function () {
  const s = E.createGame();
  const eng = E.getUnit(s, 'p-engineer-1');
  eng.r = 5;
  eng.c = 4; // E6，旁边是 E5 卷帘门
  const opts = E.getBreachOptions(s, eng.id);
  assert(opts.some(function (p) { return p.r === 4 && p.c === 4; }));
  const res = E.performBreach(s, eng.id, 4, 4);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.board[4][4], 'gate');
  assert.strictEqual(s.breachesUsed, 1);
  assert.strictEqual(E.getUnit(s, 'p-engineer-1').activated, true);
  // 下回合再破 D5 铁丝网
  s.round = 2;
  s.phase = 'police';
  eng.activated = false;
  eng.acted = false;
  eng.moved = false;
  eng.boostUsed = false;
  eng.r = 5;
  eng.c = 3;
  const res2 = E.performBreach(s, eng.id, 4, 3);
  assert.strictEqual(res2.ok, true);
  assert.strictEqual(s.board[4][3], 'gap');
  assert.strictEqual(s.breachesUsed, 2);
  // 第三次仍然可以破障
  s.round = 3;
  s.phase = 'police';
  eng.activated = false;
  eng.acted = false;
  eng.moved = false;
  eng.r = 5;
  eng.c = 2;
  const res3 = E.performBreach(s, eng.id, 4, 2);
  assert.strictEqual(res3.ok, true);
  assert.strictEqual(s.board[4][2], 'gap');
  assert.strictEqual(s.breachesUsed, 3);
});

test('工人拆除路障：只能拆相邻路障，不能拆铁丝网', function () {
  const s = E.createGame();
  s.phase = 'workers';
  const w = E.getUnit(s, 'w-worker-1');
  w.r = 3;
  w.c = 1; // B4，旁边 B5 是路障
  const res = E.performDismantle(s, w.id, 4, 1);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.board[4][1], 'gap');
  assert.strictEqual(w.activated, true);
  // 另一个工人尝试拆铁丝网
  s.phase = 'workers';
  s.round = 2;
  s.units.forEach(function (u) { u.activated = false; u.acted = false; u.moved = false; });
  const w2 = E.getUnit(s, 'w-worker-2');
  w2.r = 3;
  w2.c = 3; // D4，旁边 D5 是铁丝网
  const res2 = E.performDismantle(s, w2.id, 4, 3);
  assert.strictEqual(res2.ok, false);
});

test('警员可以拆除木制路障，且不会触发舆论；水炮车不能拆除', function () {
  const s = E.createGame();
  s.phase = 'police';
  const officer = E.getUnit(s, 'p-officer-1');
  officer.r = 5;
  officer.c = 1; // B6，旁边 B5 是木制路障
  const opts = E.getDismantleOptions(s, officer.id);
  assert(opts.some(function (p) { return p.r === 4 && p.c === 1; }));
  const res = E.performDismantle(s, officer.id, 4, 1);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.board[4][1], 'gap');
  assert.strictEqual(officer.activated, true);
  assert.strictEqual(s.pressureStarted, false);
  assert.strictEqual(s.breachesUsed, 0);

  const wire = setupCustom([{ id: 'p-officer-1', r: 5, c: 2 }]); // C6，旁边 C5 是铁丝网
  assert.deepStrictEqual(E.getDismantleOptions(wire, 'p-officer-1'), []);
  assert.strictEqual(E.performDismantle(wire, 'p-officer-1', 4, 2).ok, false);

  const water = setupCustom([{ id: 'p-water-1', r: 5, c: 1 }]); // B6，旁边 B5 是木制路障
  assert.deepStrictEqual(E.getDismantleOptions(water, 'p-water-1'), []);
  assert.strictEqual(E.performDismantle(water, 'p-water-1', 4, 1).ok, false);
});

test('屏蔽车：半径 3 内信息员不增加压力；0 耐力仍屏蔽', function () {
  const s = setupCustom([
    { id: 'w-info-1', r: 1, c: 0 },
    { id: 'w-info-2', r: 1, c: 8 },
    { id: 'p-jammer-1', r: 2, c: 3 }
  ]);
  s.pressureStarted = true;
  const jammer = E.getUnit(s, 'p-jammer-1');
  assert.strictEqual(E.hexDistance(jammer, E.getUnit(s, 'w-info-1')), 3);
  assert.strictEqual(E.isJammed(s, E.getUnit(s, 'w-info-1')), true);
  assert.strictEqual(E.isJammed(s, E.getUnit(s, 'w-info-2')), false);
  jammer.sta = 0;
  assert.strictEqual(E.isJammed(s, E.getUnit(s, 'w-info-1')), true);
  // 结束第 1 回合：2 名信息员中 1 名被屏蔽
  const a = E.endPhase(s);
  assert.strictEqual(a.phase, 'workers');
  const b = E.endPhase(s);
  assert.strictEqual(b.ok, true);
  assert.strictEqual(s.pressure, 1);
  assert.strictEqual(s.phase, 'police');
  assert.strictEqual(s.round, 2);
});

test('信息员耐力为 0 时仍产生舆论压力', function () {
  const s = E.createGame();
  s.pressureStarted = true;
  E.getUnit(s, 'w-info-1').sta = 0;
  E.getUnit(s, 'w-info-2').sta = 0;
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(s.pressure, 2);
});

test('舆论达到 12：回合结束时工人方获胜', function () {
  const s = E.createGame();
  s.pressureStarted = true;
  s.pressure = 11;
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.pressure, 12);
  assert.strictEqual(s.status, 'workers_win');
  assert.strictEqual(s.reason, 'pressure');
});

test('第 12 回合结束：压力未满则双方妥协', function () {
  const s = E.createGame();
  s.pressureStarted = true;
  s.round = 12;
  s.pressure = 0;
  s.units.forEach(function (u) { if (u.type === 'info') u.alive = false; });
  s.phase = 'police';
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.status, 'compromise');
  assert.strictEqual(s.reason, 'compromise');
  assert.strictEqual(s.winner, null);
  assert.strictEqual(E.getStatusText(s), '第 12 回合结束，舆论压力未满 12。双方接受妥协。');
});

test('压力未曾触发时，第 12 回合结束同样进入妥协', function () {
  const s = E.createGame();
  s.round = 12;
  s.phase = 'police';
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.pressureStarted, false);
  assert.strictEqual(s.pressure, 0);
  assert.strictEqual(s.status, 'compromise');
  assert.strictEqual(s.reason, 'compromise');
});

test('同回合第 12 回合压力正好满：工人方优先获胜', function () {
  const s = E.createGame();
  s.pressureStarted = true;
  s.round = 12;
  s.pressure = 10;
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.pressure, 12);
  assert.strictEqual(s.status, 'workers_win');
});

test('警方首次破拆前，信息员不会让舆论压力上涨', function () {
  const s = E.createGame();
  assert.strictEqual(s.pressureStarted, false);
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ended, false);
  assert.strictEqual(s.pressure, 0);
  assert.strictEqual(s.pressureStarted, false);
  assert(s.log.some(function (entry) { return entry.kind === 'pressure' && entry.text.indexOf('尚未触发') >= 0; }));
});

test('警方首次破拆后，压力才在本回合结束时由信息员产生', function () {
  const s = E.createGame();
  const engineer = E.getUnit(s, 'p-engineer-1');
  engineer.r = 5;
  engineer.c = 4; // E6，相邻 E5 卷帘门
  const breach = E.performBreach(s, engineer.id, 4, 4);
  assert.strictEqual(breach.ok, true);
  assert.strictEqual(s.pressureStarted, true);
  assert.strictEqual(s.pressure, 0, '破拆动作本身不直接增加压力');
  assert(s.log.some(function (entry) { return entry.kind === 'pressure' && entry.text.indexOf('首次破拆') >= 0; }));
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(s.pressure, 2);
});

test('工人拆除路障不会触发舆论压力', function () {
  const s = E.createGame();
  s.phase = 'workers';
  const worker = E.getUnit(s, 'w-worker-1');
  worker.r = 3;
  worker.c = 1; // B4，相邻 B5 路障
  const dismantle = E.performDismantle(s, worker.id, 4, 1);
  assert.strictEqual(dismantle.ok, true);
  assert.strictEqual(s.pressureStarted, false);
  E.endPhase(s);
  assert.strictEqual(s.pressure, 0);
  assert.strictEqual(s.pressureStarted, false);
});

test('视线：不可通行地形阻挡水炮，开门后视线通畅', function () {
  const s = E.createGame();
  const water = E.getUnit(s, 'p-water-1');
  const info = E.getUnit(s, 'w-info-1');
  water.r = 5; water.c = 4; // E6
  info.r = 3; info.c = 4; // E4，隔着 E5 卷帘门
  assert.strictEqual(E.hasLineOfSight(s, water, info), false);
  assert.strictEqual(E.getAttackTargets(s, water.id).some(function (t) { return t.id === info.id; }), false);
  s.board[4][4] = 'gate';
  assert.strictEqual(E.hasLineOfSight(s, water, info), true);
  assert.strictEqual(E.getAttackTargets(s, water.id).some(function (t) { return t.id === info.id; }), true);
});

test('水炮车射程为 3，警员射程为 1', function () {
  const s = setupCustom([
    { id: 'p-water-1', r: 3, c: 4 },
    { id: 'p-officer-1', r: 3, c: 7 },
    { id: 'w-worker-1', r: 3, c: 1 }
  ]);
  s.phase = 'police';
  assert.strictEqual(E.getAttackTargets(s, 'p-water-1').length, 1);
  assert.strictEqual(E.getAttackTargets(s, 'p-officer-1').length, 0);
});

test('击退遇阻：目标后方被占据时留在原地', function () {
  const s = setupCustom([
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'w-org-1', r: 3, c: 3, sta: 2 },
    { id: 'w-worker-1', r: 3, c: 4 }
  ]);
  const res = E.performAttack(s, 'p-officer-1', 'w-org-1');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.pushed, false);
  const org = E.getUnit(s, 'w-org-1');
  assert.strictEqual(org.sta, 1);
  assert.strictEqual(org.r, 3);
  assert.strictEqual(org.c, 3);
});

test('水炮车在多个击退方向时需要选择，选择后完成击退', function () {
  // A2 的水炮车射击 C3 的组织者：正后方有两个等价的击退格，需要攻击方选择。
  const s = setupCustom([
    { id: 'p-water-1', r: 1, c: 0 },
    { id: 'w-org-1', r: 2, c: 2, sta: 2 }
  ]);
  const res = E.performAttack(s, 'p-water-1', 'w-org-1');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.needsPush, true);
  assert(res.pushOptions.length > 1);
  assert(s.pendingPush);
  const opt = s.pendingPush.options[0];
  const choose = E.choosePush(s, opt.r, opt.c);
  assert.strictEqual(choose.ok, true);
  assert.strictEqual(s.pendingPush, null);
  const org = E.getUnit(s, 'w-org-1');
  assert.strictEqual(org.r, opt.r);
  assert.strictEqual(org.c, opt.c);
});

test('单位在攻击后结束激活，不能再次移动或攻击', function () {
  const s = setupCustom([
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'w-org-1', r: 3, c: 3, sta: 4 },
    { id: 'w-org-2', r: 3, c: 5 }
  ]);
  assert.strictEqual(E.performAttack(s, 'p-officer-1', 'w-org-1').ok, true);
  assert.strictEqual(E.moveUnit(s, 'p-officer-1', 3, 1).ok, false);
  assert.strictEqual(E.performAttack(s, 'p-officer-1', 'w-org-1').ok, false);
  assert.strictEqual(E.endActivation(s, 'p-officer-1').ok, false);
});

test('结束阶段后进入工人阶段，警察不能行动', function () {
  const s = E.createGame();
  assert.strictEqual(E.endPhase(s).ok, true);
  assert.strictEqual(s.phase, 'workers');
  assert.strictEqual(E.moveUnit(s, 'p-officer-1', 6, 1).ok, false);
  assert.strictEqual(E.moveUnit(s, 'w-worker-1', 1, 2).ok, false); // 被组织者占据
});

test('每回合重置激活状态', function () {
  const s = E.createGame();
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(s.round, 2);
  assert(s.units.every(function (u) { return !u.activated && !u.moved && !u.acted && !u.boostUsed && !u.attacked; }));
});

test('回合结束休整：未行动且未受攻击的单位回复 1 点耐力', function () {
  const s = E.createGame();
  const officer = E.getUnit(s, 'p-officer-1');
  const worker = E.getUnit(s, 'w-worker-1');
  officer.sta = 2;
  worker.sta = 1;
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(officer.sta, 3);
  assert.strictEqual(worker.sta, 2);
  assert(s.log.some(function (entry) { return entry.kind === 'rest'; }));
});

test('休整不适用于已移动、已强行军或已行动的单位', function () {
  // 已移动
  let s = E.createGame();
  let officer = E.getUnit(s, 'p-officer-1');
  officer.sta = 2;
  E.moveUnit(s, 'p-officer-1', 6, 1);
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(officer.sta, 2);
  // 已强行军但未移动
  s = E.createGame();
  officer = E.getUnit(s, 'p-officer-1');
  officer.sta = 2;
  E.forceMarch(s, 'p-officer-1');
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(officer.sta, 1);
});

test('休整不适用于本回合受到过攻击的单位', function () {
  const s = E.createGame();
  // 直接调整位置，让一次合法近战发生。
  const attacker = E.getUnit(s, 'p-officer-1');
  const target = E.getUnit(s, 'w-worker-1');
  attacker.r = 3;
  attacker.c = 2;
  target.r = 3;
  target.c = 3;
  target.sta = 2;
  s.phase = 'police';
  const hit = E.performAttack(s, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(hit.ok, true);
  assert.strictEqual(target.sta, 1);
  assert.strictEqual(target.attacked, true);
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(target.sta, 1);
});

test('攻击把目标打到 0 后，该目标当回合不能靠休整恢复', function () {
  const s = setupCustom([
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'w-worker-1', r: 3, c: 3, sta: 1 }
  ]);
  const res = E.performAttack(s, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(res.ok, true);
  const target = E.getUnit(s, 'w-worker-1');
  assert.strictEqual(target.sta, 0);
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(target.sta, 0);
});

test('0 耐力但未行动、未受攻击的单位在回合结束回复 1 点', function () {
  const s = E.createGame();
  const info = E.getUnit(s, 'w-info-1');
  info.sta = 0;
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(info.sta, 1);
});

test('只结束激活而不行动仍可按未行动结算休整', function () {
  const s = E.createGame();
  const officer = E.getUnit(s, 'p-officer-1');
  officer.sta = 2;
  const ended = E.endActivation(s, 'p-officer-1');
  assert.strictEqual(ended.ok, true);
  assert.strictEqual(officer.activated, true);
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(officer.sta, 3);
});

test('受击标记在下回合清除，安静一回合后可恢复', function () {
  const s = E.createGame();
  const attacker = E.getUnit(s, 'p-officer-1');
  const target = E.getUnit(s, 'w-worker-1');
  attacker.r = 3;
  attacker.c = 2;
  target.r = 3;
  target.c = 3;
  target.sta = 2;
  s.phase = 'police';
  E.performAttack(s, 'p-officer-1', 'w-worker-1');
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(target.sta, 1);
  // 第 2 回合双方都不行动，回合结束时目标恢复
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(target.sta, 2);
});

test('战争迷雾：单位视野受障碍阻挡，初始视角只显示可见敌方单位', function () {
  const s = setupCustom([
    { id: 'w-org-2', r: 1, c: 6 },
    { id: 'w-worker-5', r: 3, c: 4 },
    { id: 'w-worker-2', r: 1, c: 7 },
    { id: 'p-officer-1', r: 5, c: 4 },
    { id: 'p-water-1', r: 6, c: 4 },
    { id: 'p-drone-1', r: 6, c: 5 }
  ]);
  const policeVision = E.getVisionHexes(s, 'police');
  const workerVision = E.getVisionHexes(s, 'workers');
  assert.strictEqual(policeVision.has('3,4'), true); // D4 的前沿工人可见
  assert.strictEqual(policeVision.has('1,6'), false); // G2 在围栏后，被阻挡
  assert.strictEqual(E.isUnitVisibleToSide(s, E.getUnit(s, 'w-org-2'), 'police'), false);
  assert.strictEqual(E.isUnitVisibleToSide(s, E.getUnit(s, 'w-worker-5'), 'police'), true);
  assert.strictEqual(E.isUnitVisibleToSide(s, E.getUnit(s, 'w-worker-2'), 'police'), false);
  assert.strictEqual(workerVision.has('6,4'), false); // 工人看不到围栏外的水炮车
  assert.strictEqual(E.isUnitVisibleToSide(s, E.getUnit(s, 'p-water-1'), 'workers'), false);
});

test('战争迷雾：不可见目标不能被攻击，开门后进入视野', function () {
  const s = setupCustom([
    { id: 'p-water-1', r: 5, c: 4 },
    { id: 'w-org-1', r: 3, c: 4, sta: 4 }
  ]);
  s.phase = 'police';
  assert.strictEqual(E.isUnitVisibleToSide(s, E.getUnit(s, 'w-org-1'), 'police'), false);
  assert.strictEqual(E.getAttackTargets(s, 'p-water-1').length, 0);
  s.board[4][4] = 'gate';
  assert.strictEqual(E.isUnitVisibleToSide(s, E.getUnit(s, 'w-org-1'), 'police'), true);
  assert.strictEqual(E.getAttackTargets(s, 'p-water-1').length, 1);
});

test('无人机：视野无视障碍，能越过围栏；地面单位可从其下方通过', function () {
  const s = setupCustom([
    { id: 'p-drone-1', r: 6, c: 3 },
    { id: 'p-officer-3', r: 7, c: 3 }
  ]);
  const drone = E.getUnit(s, 'p-drone-1');
  assert.strictEqual(drone.airborne, true);
  assert.strictEqual(E.unitAt(s, 6, 3), null);
  assert.strictEqual(E.airUnitAt(s, 6, 3).id, 'p-drone-1');
  const reach = E.getReachable(s, drone.id);
  assert(reach['3,2'] !== undefined, '无人机可以飞越围栏到 C4 上空');
  assert(reach['4,4'] !== undefined, '无人机可以停在不可通行的围栏上空');
  // 警员 3 在 D8，可以走到无人机正下方的 D7
  const groundReach = E.getReachable(s, 'p-officer-3');
  assert(groundReach['6,3'] !== undefined, '地面单位可以进入无人机所在的格子');

  const noDrone = setupCustom([{ id: 'p-water-1', r: 6, c: 4 }]);
  assert.strictEqual(E.getVisionHexes(noDrone, 'police').has('3,3'), false); // 围栏挡住 D4
  const withDrone = setupCustom([
    { id: 'p-water-1', r: 6, c: 4 },
    { id: 'p-drone-1', r: 6, c: 3 }
  ]);
  assert.strictEqual(E.getVisionHexes(withDrone, 'police').has('3,3'), true); // 无人机越过围栏看到 D4
});

test('无人机：只能被正下方同一格的单位攻击，且不会被击退', function () {
  const s = setupCustom([
    { id: 'p-drone-1', r: 3, c: 4, sta: 1 },
    { id: 'w-worker-1', r: 3, c: 4 },
    { id: 'w-worker-2', r: 3, c: 3 }
  ]);
  s.phase = 'workers';
  assert.strictEqual(E.getAttackTargets(s, 'w-worker-1').some(function (t) { return t.id === 'p-drone-1'; }), true);
  assert.strictEqual(E.getAttackTargets(s, 'w-worker-2').some(function (t) { return t.id === 'p-drone-1'; }), false);
  const adjacent = E.performAttack(s, 'w-worker-2', 'p-drone-1');
  assert.strictEqual(adjacent.ok, false);
  const hit = E.performAttack(s, 'w-worker-1', 'p-drone-1');
  assert.strictEqual(hit.ok, true);
  const drone = E.getUnit(s, 'p-drone-1');
  assert.strictEqual(drone.sta, 0);
  assert.strictEqual(drone.r, 3);
  assert.strictEqual(drone.c, 4);
  assert.strictEqual(hit.pushed, undefined);
});

test('无人机在 0 耐力时可被正下方攻击击落', function () {
  const s = setupCustom([
    { id: 'p-drone-1', r: 3, c: 4, sta: 0 },
    { id: 'w-worker-1', r: 3, c: 4 }
  ]);
  s.phase = 'workers';
  const res = E.performAttack(s, 'w-worker-1', 'p-drone-1');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.captured, true);
  assert.strictEqual(E.getUnit(s, 'p-drone-1').alive, false);
});

test('无人机电量：离桩三回合后坠毁', function () {
  const s = setupCustom([{ id: 'p-drone-1', r: 6, c: 3 }]);
  const drone = E.getUnit(s, 'p-drone-1');
  assert.strictEqual(drone.energy, 3);
  assert.strictEqual(drone.energyMax, 3);
  E.endPhase(s); E.endPhase(s);
  assert.strictEqual(s.round, 2);
  assert.strictEqual(drone.energy, 2);
  E.endPhase(s); E.endPhase(s);
  assert.strictEqual(s.round, 3);
  assert.strictEqual(drone.energy, 1);
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.round, 4);
  assert.strictEqual(drone.alive, false);
  assert.strictEqual(drone.energy, 0);
  assert(s.log.some(function (entry) { return entry.text.indexOf('电量耗尽，坠毁') >= 0; }));
});

test('无人机电量：第三回合结束前回到充电桩仍可避免坠毁', function () {
  const s = setupCustom([{ id: 'p-drone-1', r: 6, c: 3 }]);
  const drone = E.getUnit(s, 'p-drone-1');
  E.endPhase(s); E.endPhase(s);
  E.endPhase(s); E.endPhase(s);
  assert.strictEqual(s.round, 3);
  assert.strictEqual(drone.energy, 1);
  drone.r = E.DRONE_CHARGER.r;
  drone.c = E.DRONE_CHARGER.c;
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.round, 4);
  assert.strictEqual(drone.alive, true);
  assert.strictEqual(drone.energy, 3);
});

test('无人机电量：在充电桩结束回合会自动充满', function () {
  const s = E.createGame();
  const drone = E.getUnit(s, 'p-drone-1');
  drone.r = E.DRONE_CHARGER.r;
  drone.c = E.DRONE_CHARGER.c;
  drone.energy = 1;
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.round, 2);
  assert.strictEqual(drone.alive, true);
  assert.strictEqual(drone.energy, 3);
  assert(s.log.some(function (entry) { return entry.text.indexOf('在充电桩充电') >= 0; }));
});

test('充电桩地形：支持多个充电桩，旧地图的 droneCharger 会转换为地形', function () {
  const makeBoard = function () {
    return Array.from({ length: 8 }, function () { return new Array(9).fill('road'); });
  };
  const board = makeBoard();
  board[6][1] = 'charger';
  board[6][7] = 'charger';
  const norm = E.normalizeScenario({
    id: 'multi-charger', name: '多充电桩', rows: 8, cols: 9, board: board, unitCounts: E.DEFAULT_UNIT_COUNTS
  });
  assert.strictEqual(norm.board[6][1], 'charger');
  assert.strictEqual(norm.board[6][7], 'charger');
  assert.deepStrictEqual(norm.droneCharger, { r: 6, c: 1 });

  const legacyBoard = makeBoard();
  const legacy = E.normalizeScenario({
    id: 'legacy-charger', name: '旧版充电桩', rows: 8, cols: 9, board: legacyBoard,
    unitCounts: E.DEFAULT_UNIT_COUNTS, droneCharger: { r: 6, c: 4 }
  });
  assert.strictEqual(legacy.board[6][4], 'charger');
  assert.deepStrictEqual(legacy.droneCharger, { r: 6, c: 4 });

  const zero = E.normalizeScenario({
    id: 'zero-charger', name: '无充电桩', rows: 8, cols: 9, board: makeBoard(), unitCounts: E.DEFAULT_UNIT_COUNTS
  });
  assert.strictEqual(zero.droneCharger, null);
});

test('无人机电量：在任意一个充电桩地形上都能自动充满', function () {
  const s = setupOpen([{ id: 'p-drone-1', r: 3, c: 3 }], 8, 9);
  s.board[3][3] = 'charger';
  s.phase = 'police';
  const drone = E.getUnit(s, 'p-drone-1');
  drone.energy = 1;
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(drone.alive, true);
  assert.strictEqual(drone.energy, 3);
  assert.strictEqual(E.getTerrainId(s, 3, 3), 'charger');
});

test('工程车：耗费 1 个行动修建充电桩', function () {
  const s = setupOpen([{ id: 'p-engineer-1', r: 3, c: 3 }], 8, 9);
  s.phase = 'police';
  const engineer = E.getUnit(s, 'p-engineer-1');
  assert(E.getChargerBuildOptions(s, engineer.id).some(function (p) { return p.r === 3 && p.c === 2; }));
  const res = E.performBuildCharger(s, engineer.id, 3, 2);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(E.getTerrainId(s, 3, 2), 'charger');
  assert.strictEqual(engineer.acted, true);
  assert.strictEqual(engineer.activated, true);
  assert.strictEqual(E.getChargerBuildOptions(s, engineer.id).length, 0);
  assert(s.log.some(function (entry) { return entry.text.indexOf('修建充电桩') >= 0; }));
});

test('充电桩可破坏：工人拆除与工程车破拆都不会触发舆论', function () {
  const workerState = setupOpen([{ id: 'w-worker-1', r: 3, c: 2 }], 8, 9);
  workerState.phase = 'workers';
  workerState.board[3][1] = 'charger';
  assert(E.getDismantleOptions(workerState, 'w-worker-1').some(function (p) { return p.r === 3 && p.c === 1; }));
  assert.strictEqual(E.performDismantle(workerState, 'w-worker-1', 3, 1).ok, true);
  assert.strictEqual(E.getTerrainId(workerState, 3, 1), 'concrete');
  assert.strictEqual(workerState.pressureStarted, false);

  const engineerState = setupOpen([
    { id: 'p-engineer-1', r: 3, c: 2 },
    { id: 'w-worker-1', r: 1, c: 1 }
  ], 8, 9);
  engineerState.phase = 'police';
  engineerState.board[3][1] = 'charger';
  assert(E.getBreachOptions(engineerState, 'p-engineer-1').some(function (p) { return p.r === 3 && p.c === 1; }));
  assert.strictEqual(E.performBreach(engineerState, 'p-engineer-1', 3, 1).ok, true);
  assert.strictEqual(E.getTerrainId(engineerState, 3, 1), 'concrete');
  assert.strictEqual(engineerState.pressureStarted, false);
});

test('无人机可以停在不可通行的厂房上空', function () {
  const s = setupCustom([{ id: 'p-drone-1', r: 1, c: 3 }]); // D2
  const reach = E.getReachable(s, 'p-drone-1');
  assert(reach['0,3'] !== undefined, '无人机可以飞到 D1 厂房上空');
});

test('易伤：两侧敌军形成夹击时伤害 +1', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 3, c: 3, sta: 4 },
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'p-officer-2', r: 3, c: 4 }
  ]);
  const vuln = E.getVulnerability(s, 'w-org-1');
  assert.strictEqual(vuln.flanked, true);
  assert.strictEqual(vuln.surrounded, false);
  assert.strictEqual(vuln.bonus, 1);
  const res = E.performAttack(s, 'p-officer-1', 'w-org-1');
  assert.strictEqual(res.damage, 2);
  assert.strictEqual(E.getUnit(s, 'w-org-1').sta, 2);
});

test('易伤：三个相邻敌军形成围攻时伤害 +1，不要求夹击', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 3, c: 3, sta: 4 },
    { id: 'p-officer-1', r: 2, c: 3 },
    { id: 'p-officer-2', r: 3, c: 4 },
    { id: 'p-officer-3', r: 4, c: 3 }
  ]);
  const vuln = E.getVulnerability(s, 'w-org-1');
  assert.strictEqual(vuln.flanked, false);
  assert.strictEqual(vuln.surrounded, true);
  assert.strictEqual(vuln.bonus, 1);
  const res = E.performAttack(s, 'p-officer-2', 'w-org-1');
  assert.strictEqual(res.damage, 2);
  assert.strictEqual(E.getUnit(s, 'w-org-1').sta, 2);
});

test('易伤：夹击与围攻同时成立时伤害 +2', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 3, c: 3, sta: 4 },
    { id: 'p-officer-1', r: 2, c: 3 },
    { id: 'p-officer-2', r: 3, c: 2 },
    { id: 'p-officer-3', r: 3, c: 4 },
    { id: 'p-officer-4', r: 4, c: 4 }
  ]);
  const vuln = E.getVulnerability(s, 'w-org-1');
  assert.strictEqual(vuln.flanked, true);
  assert.strictEqual(vuln.surrounded, true);
  assert.strictEqual(vuln.bonus, 2);
  const res = E.performAttack(s, 'p-officer-1', 'w-org-1');
  assert.strictEqual(res.damage, 3);
  assert.strictEqual(E.getUnit(s, 'w-org-1').sta, 1);
});

test('易伤：无人机不计入地面夹击/围攻，空中单位本身也不易伤', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 3, c: 3, sta: 4 },
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'p-officer-2', r: 3, c: 4 },
    { id: 'p-drone-1', r: 2, c: 3 }
  ]);
  const vuln = E.getVulnerability(s, 'w-org-1');
  assert.strictEqual(vuln.flanked, true);
  assert.strictEqual(vuln.surrounded, false);
  assert.strictEqual(vuln.adjacentEnemies.length, 2);
  assert.strictEqual(E.getVulnerability(s, 'p-drone-1').bonus, 0);
});

test('易伤：水炮车远程攻击也能利用目标的夹击', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 3, c: 3, sta: 4 },
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'p-officer-2', r: 3, c: 4 },
    { id: 'p-water-1', r: 3, c: 0 }
  ]);
  s.phase = 'police';
  const res = E.performAttack(s, 'p-water-1', 'w-org-1');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.damage, 2);
  assert.strictEqual(E.getUnit(s, 'w-org-1').sta, 2);
});

test('易伤：额外伤害不会跳过“力竭后再挨一击才移除”', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 3, c: 3, sta: 1 },
    { id: 'p-officer-1', r: 3, c: 2 },
    { id: 'p-officer-2', r: 3, c: 4 }
  ]);
  const first = E.performAttack(s, 'p-officer-1', 'w-org-1');
  assert.strictEqual(first.ok, true);
  assert.strictEqual(first.damage, 2);
  const target = E.getUnit(s, 'w-org-1');
  assert.strictEqual(target.sta, 0);
  assert.strictEqual(target.alive, true);
  assert.strictEqual(s.status, 'playing');
  const second = E.performAttack(s, 'p-officer-2', 'w-org-1');
  assert.strictEqual(second.ok, true);
  assert.strictEqual(second.captured, true);
  assert.strictEqual(target.alive, false);
  assert.strictEqual(s.status, 'police_win');
});

test('只有罢工工人可以开始设立路障', function () {
  const s = E.createGame();
  s.phase = 'workers';
  assert.strictEqual(E.getBuildOptions(s, 'w-org-1').length, 0);
  assert.strictEqual(E.startBuild(s, 'w-org-1', 2, 1).ok, false);
  const w = E.getUnit(s, 'w-worker-1');
  assert.strictEqual(E.startBuild(s, w.id, 1, 1).ok, false); // 当前所在格
  assert.strictEqual(E.startBuild(s, w.id, 2, 2).ok, false); // 被队友占据
});

test('工人设立路障：一回合准备，期间不能激活，下一回合结束完成', function () {
  const s = setupCustom([{ id: 'w-worker-1', r: 2, c: 2, sta: 3 }]);
  s.phase = 'workers';
  const w = E.getUnit(s, 'w-worker-1');
  assert(E.getBuildOptions(s, w.id).some(function (p) { return p.r === 2 && p.c === 1; }));
  const started = E.startBuild(s, w.id, 2, 1);
  assert.strictEqual(started.ok, true);
  w.sta = 1;
  assert.strictEqual(s.board[2][1], 'concrete');
  assert.strictEqual(s.builds.length, 1);
  assert.strictEqual(w.activated, true);
  assert.strictEqual(E.canSelectUnit(s, w.id), false);
  E.endPhase(s); // 结束第 1 回合工人阶段，进入第 2 回合警察阶段
  E.endPhase(s); // 第 2 回合工人阶段
  assert.strictEqual(s.phase, 'workers');
  assert.strictEqual(E.canSelectUnit(s, w.id), false);
  assert(/准备路障/.test(E.activationError(s, w)));
  E.endPhase(s); // 第 2 回合结束
  assert.strictEqual(s.round, 3);
  assert.strictEqual(s.board[2][1], 'barricade');
  assert.strictEqual(s.builds.length, 0);
  assert.strictEqual(w.sta, 1, '施工期间不能靠休整回复耐力');
  E.endPhase(s); // 第 3 回合工人阶段
  assert.strictEqual(s.phase, 'workers');
  assert.strictEqual(E.canSelectUnit(s, w.id), true);
});

test('工人设立路障：施工者被击退则施工失败', function () {
  const s = setupCustom([
    { id: 'w-worker-1', r: 3, c: 3, sta: 1 },
    { id: 'p-officer-1', r: 3, c: 2 }
  ]);
  s.phase = 'workers';
  const started = E.startBuild(s, 'w-worker-1', 3, 4);
  assert.strictEqual(started.ok, true);
  E.endPhase(s); // 进入第 2 回合警察阶段
  const builder = E.getUnit(s, 'w-worker-1');
  const hit = E.performAttack(s, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(hit.ok, true);
  assert.strictEqual(builder.sta, 0);
  assert.strictEqual(builder.r, 3);
  assert.strictEqual(builder.c, 4);
  assert.strictEqual(s.builds[0].failed, true);
  assert.strictEqual(s.builds[0].failReason, 'pushed');
  E.endPhase(s); // 第 2 回合工人阶段
  E.endPhase(s); // 第 2 回合结束
  assert.strictEqual(s.board[3][4], 'road');
  assert.strictEqual(s.builds.length, 0);
});

test('工人设立路障：施工者受击但未被击退，路障仍可完成', function () {
  const s = setupCustom([
    { id: 'w-worker-1', r: 3, c: 3, sta: 3 },
    { id: 'p-officer-1', r: 3, c: 2 }
  ]);
  s.phase = 'workers';
  E.startBuild(s, 'w-worker-1', 3, 4);
  E.endPhase(s);
  const hit = E.performAttack(s, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(hit.ok, true);
  assert(hit.damage === 1);
  assert.strictEqual(s.builds[0].failed, false);
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(s.board[3][4], 'barricade');
  assert.strictEqual(s.builds.length, 0);
});

test('工人设立路障：目标格在完工时被占据则失败', function () {
  const s = setupCustom([
    { id: 'w-worker-1', r: 3, c: 3 },
    { id: 'p-officer-1', r: 3, c: 2 }
  ]);
  s.phase = 'workers';
  E.startBuild(s, 'w-worker-1', 3, 4);
  const officer = E.getUnit(s, 'p-officer-1');
  officer.r = 3;
  officer.c = 4; // 直接占据在建目标
  E.endPhase(s);
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(s.board[3][4], 'road');
  assert.strictEqual(s.builds.length, 0);
});

test('水炮车不能攻击并逮捕已经力竭的0耐力目标', function () {
  const s = setupCustom([
    { id: 'w-worker-1', r: 3, c: 2, sta: 0 },
    { id: 'p-water-1', r: 3, c: 4 },
    { id: 'p-officer-1', r: 3, c: 3 }
  ]);
  s.phase = 'police';
  assert.strictEqual(E.getAttackTargets(s, 'p-water-1').some(function (t) { return t.id === 'w-worker-1'; }), false);
  const water = E.performAttack(s, 'p-water-1', 'w-worker-1');
  assert.strictEqual(water.ok, false);
  assert.strictEqual(E.getUnit(s, 'w-worker-1').alive, true);
  assert.strictEqual(E.getUnit(s, 'p-water-1').acted, false);
  // 警员近战仍可完成逮捕
  assert.strictEqual(E.getAttackTargets(s, 'p-officer-1').some(function (t) { return t.id === 'w-worker-1'; }), true);
  const officer = E.performAttack(s, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(officer.ok, true);
  assert.strictEqual(officer.captured, true);
  assert.strictEqual(E.getUnit(s, 'w-worker-1').alive, false);
});

test('水炮车可以把目标打到0，但不能继续补刀', function () {
  const s = setupCustom([
    { id: 'w-worker-1', r: 3, c: 2, sta: 1 },
    { id: 'p-water-1', r: 3, c: 4 }
  ]);
  s.phase = 'police';
  const hit = E.performAttack(s, 'p-water-1', 'w-worker-1');
  assert.strictEqual(hit.ok, true);
  const target = E.getUnit(s, 'w-worker-1');
  assert.strictEqual(target.sta, 0);
  assert.strictEqual(target.alive, true);
  const s2 = setupCustom([
    { id: 'w-worker-1', r: 3, c: 2, sta: 0 },
    { id: 'p-water-1', r: 3, c: 4 }
  ]);
  s2.phase = 'police';
  assert.strictEqual(E.getAttackTargets(s2, 'p-water-1').length, 0);
  assert.strictEqual(E.performAttack(s2, 'p-water-1', 'w-worker-1').ok, false);
});

test('攻击预览：伤害、力竭、击退与逮捕信息不修改局面', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 3, c: 2, sta: 2 },
    { id: 'p-water-1', r: 3, c: 4 }
  ]);
  s.phase = 'police';
  const preview = E.previewAttack(s, 'p-water-1', 'w-org-1');
  assert.strictEqual(preview.ok, true);
  assert.strictEqual(preview.damage, 1);
  assert.strictEqual(preview.targetBefore, 2);
  assert.strictEqual(preview.targetAfter, 1);
  assert.strictEqual(preview.capture, false);
  assert.strictEqual(preview.pushPossible, true);
  assert.strictEqual(E.getUnit(s, 'p-water-1').acted, false);
  assert.strictEqual(E.getUnit(s, 'w-org-1').sta, 2);

  const s2 = setupCustom([
    { id: 'w-worker-1', r: 3, c: 2, sta: 0 },
    { id: 'p-officer-1', r: 3, c: 3 }
  ]);
  s2.phase = 'police';
  const capture = E.previewAttack(s2, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(capture.capture, true);
  assert.strictEqual(capture.damage, 0);
  assert.strictEqual(E.getUnit(s2, 'w-worker-1').alive, true);
});

test('无人机作为空中单位不阻止工人设立路障', function () {
  const s = setupCustom([
    { id: 'w-worker-1', r: 3, c: 1 },
    { id: 'p-drone-1', r: 3, c: 2 }
  ]);
  s.phase = 'workers';
  assert(E.getBuildOptions(s, 'w-worker-1').some(function (p) { return p.r === 3 && p.c === 2; }));
  assert.strictEqual(E.startBuild(s, 'w-worker-1', 3, 2).ok, true);
  E.endPhase(s);
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(E.getTerrainId(s, 3, 2), 'barricade');
});

test('战报日志按视野过滤：隐藏单位行动不暴露给另一方', function () {
  const hidden = setupCustom([
    { id: 'w-worker-1', r: 2, c: 1 },
    { id: 'p-officer-1', r: 7, c: 4 }
  ]);
  hidden.phase = 'workers';
  assert.strictEqual(E.moveUnit(hidden, 'w-worker-1', 2, 2).ok, true);
  const hiddenEntry = hidden.log[hidden.log.length - 1];
  assert.deepStrictEqual(hiddenEntry.sides, ['workers']);

  const visible = setupCustom([
    { id: 'w-worker-1', r: 3, c: 1 },
    { id: 'p-officer-1', r: 3, c: 3 }
  ]);
  visible.phase = 'workers';
  assert.strictEqual(E.moveUnit(visible, 'w-worker-1', 3, 2).ok, true);
  const visibleEntry = visible.log[visible.log.length - 1];
  assert(visibleEntry.sides.includes('workers'));
  assert(visibleEntry.sides.includes('police'));
});

test('交互特效：记录水炮攻击、破障与移动事件', function () {
  const attackState = setupCustom([
    { id: 'w-worker-1', r: 3, c: 2, sta: 3 },
    { id: 'p-water-1', r: 3, c: 4 }
  ]);
  attackState.phase = 'police';
  const hit = E.performAttack(attackState, 'p-water-1', 'w-worker-1');
  assert.strictEqual(hit.ok, true);
  const attackEffect = attackState.effects[attackState.effects.length - 1];
  assert.strictEqual(attackEffect.type, 'attack');
  assert.strictEqual(attackEffect.attackerType, 'water');
  assert.strictEqual(attackEffect.damage, 1);
  assert.strictEqual(attackEffect.targetPos.c, 2);

  const breachState = setupCustom([
    { id: 'p-engineer-1', r: 3, c: 4 }
  ]);
  breachState.phase = 'police';
  const breached = E.performBreach(breachState, 'p-engineer-1', 4, 4);
  assert.strictEqual(breached.ok, true);
  assert.strictEqual(breachState.board[4][4], 'gate');
  const breachEffect = breachState.effects[breachState.effects.length - 1];
  assert.strictEqual(breachEffect.type, 'breach');
  assert.strictEqual(breachEffect.fromTerrain, 'shutter');
  assert.strictEqual(breachEffect.toTerrain, 'gate');

  const moveState = setupCustom([
    { id: 'w-worker-1', r: 1, c: 0 }
  ]);
  moveState.phase = 'workers';
  const moved = E.moveUnit(moveState, 'w-worker-1', 1, 1);
  assert.strictEqual(moved.ok, true);
  assert.strictEqual(moveState.effects[moveState.effects.length - 1].type, 'move');
});

test('组织者和信息员可以穿过友方单位，但不能停在友方单位上', function () {
  const orgState = setupCustom([
    { id: 'w-org-1', r: 1, c: 3 },
    { id: 'w-worker-1', r: 1, c: 4 }
  ]);
  orgState.phase = 'workers';
  const orgReach = E.getReachable(orgState, 'w-org-1');
  assert.strictEqual(orgReach['1,4'], undefined, '友方单位所在格不能作为终点');
  assert.notStrictEqual(orgReach['1,5'], undefined, '可以穿过友方单位到达后方');
  assert.strictEqual(E.moveUnit(orgState, 'w-org-1', 1, 4).ok, false);
  assert.strictEqual(E.moveUnit(orgState, 'w-org-1', 1, 5).ok, true);

  const infoState = setupCustom([
    { id: 'w-info-1', r: 1, c: 3 },
    { id: 'w-worker-1', r: 1, c: 4 }
  ]);
  infoState.phase = 'workers';
  const infoReach = E.getReachable(infoState, 'w-info-1');
  assert.strictEqual(infoReach['1,4'], undefined);
  assert.notStrictEqual(infoReach['1,5'], undefined);

  const workerState = setupCustom([
    { id: 'w-worker-1', r: 1, c: 3 },
    { id: 'w-worker-2', r: 1, c: 4 }
  ]);
  workerState.phase = 'workers';
  E.getUnit(workerState, 'w-worker-1').mp = 2;
  const workerReach = E.getReachable(workerState, 'w-worker-1');
  assert.strictEqual(workerReach['1,4'], undefined);
  assert.strictEqual(workerReach['1,5'], undefined);
});

test('AI 分步执行：每次只推进一个单位或一次部署', function () {
  const deployState = E.createGame({ scenario: 'compact-7x6', deployment: true });
  const deployStep = E.aiNextStep(deployState);
  assert.strictEqual(deployStep.ok, true);
  assert.strictEqual(deployStep.stepType, 'deploy');
  assert.strictEqual(deployState.phase, 'police');
  assert.strictEqual(deployState.stage, 'deploy');
  assert.strictEqual(deployState.units.filter(function (u) { return u.side === 'police' && u.placed; }).length, 1);

  const playState = setupCustom([
    { id: 'w-worker-1', r: 2, c: 1 },
    { id: 'w-worker-2', r: 2, c: 5 },
    { id: 'p-officer-1', r: 7, c: 4 }
  ]);
  playState.phase = 'workers';
  const step = E.aiNextStep(playState);
  assert.strictEqual(step.ok, true);
  assert.strictEqual(step.stepType, 'unit');
  assert.strictEqual(playState.phase, 'workers');
  assert.strictEqual(playState.units.filter(function (u) { return u.alive && u.side === 'workers' && u.activated; }).length, 1);
});

test('AI 分步时优先处理被屏蔽的信息员', function () {
  const s = setupCustom([
    { id: 'w-info-1', r: 1, c: 0 },
    { id: 'w-worker-1', r: 2, c: 1 },
    { id: 'p-jammer-1', r: 2, c: 0 }
  ]);
  s.phase = 'workers';
  assert.strictEqual(E.isJammed(s, E.getUnit(s, 'w-info-1')), true);
  const step = E.aiNextStep(s);
  assert.strictEqual(step.ok, true);
  assert.strictEqual(step.unitId, 'w-info-1');
  assert.strictEqual(E.isJammed(s, E.getUnit(s, 'w-info-1')), false);
});

test('AI 信息员被屏蔽后会移动到屏蔽范围外', function () {
  const s = setupCustom([
    { id: 'w-info-1', r: 1, c: 0 },
    { id: 'p-jammer-1', r: 2, c: 0 }
  ]);
  s.phase = 'workers';
  const info = E.getUnit(s, 'w-info-1');
  const jammer = E.getUnit(s, 'p-jammer-1');
  assert.strictEqual(E.isJammed(s, info), true);
  const before = E.hexDistance(info, jammer);
  E.aiTakeTurn(s);
  assert.strictEqual(info.alive, true);
  assert.strictEqual(E.isJammed(s, info), false);
  assert(E.hexDistance(info, jammer) > E.JAM_RADIUS);
  assert(E.hexDistance(info, jammer) > before);
});

test('AI 工人会主动向组织者靠拢并担当护卫', function () {
  const s = setupCustom([
    { id: 'w-worker-1', r: 3, c: 4 },
    { id: 'w-org-1', r: 1, c: 1 },
    { id: 'p-officer-1', r: 7, c: 0 }
  ]);
  s.phase = 'workers';
  const worker = E.getUnit(s, 'w-worker-1');
  const organizer = E.getUnit(s, 'w-org-1');
  const before = E.hexDistance(worker, organizer);
  E.aiTakeTurn(s);
  assert(E.hexDistance(worker, organizer) < before);
  assert(E.hexDistance(worker, organizer) <= 1);
});

test('AI 组织者会在网络受损时使用串联', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 1, c: 1 },
    { id: 'w-worker-1', r: 1, c: 0, sta: 2 }
  ]);
  s.phase = 'workers';
  E.getUnit(s, 'w-worker-1').activated = true;
  E.aiTakeTurn(s);
  assert(s.log.some(function (entry) { return entry.text.indexOf('发动串联平衡') >= 0; }));
  assert(s.effects.some(function (effect) { return effect.type === 'balance'; }));
});

test('AI 工人会在围栏通道和敌方接近路线上设立路障', function () {
  const s = setupCustom([
    { id: 'w-worker-1', r: 1, c: 0 },
    { id: 'w-org-1', r: 1, c: 1 },
    { id: 'w-info-1', r: 1, c: 7 },
    { id: 'w-worker-2', r: 1, c: 8 },
    { id: 'p-officer-1', r: 7, c: 4 }
  ]);
  s.phase = 'workers';
  const organizer = E.getUnit(s, 'w-org-1');
  const info = E.getUnit(s, 'w-info-1');
  E.aiTakeTurn(s);
  assert(s.builds.length >= 2);
  const fenceOpenings = new Set(['gate', 'gap', 'shutter', 'wire', 'barricade']);
  assert(s.builds.some(function (b) {
    return E.neighbors(s, b.r, b.c).some(function (p) {
      return fenceOpenings.has(E.getTerrainId(s, p.r, p.c));
    });
  }));
  assert(s.builds.some(function (b) {
    return E.hexDistance({ r: b.r, c: b.c }, organizer) > 1 &&
      E.hexDistance({ r: b.r, c: b.c }, info) > 1;
  }));
});

test('AI 工人会在信息员被屏蔽时追击并攻击屏蔽车', function () {
  const s = setupCustom([
    { id: 'w-info-1', r: 1, c: 0 },
    { id: 'p-jammer-1', r: 2, c: 0 },
    { id: 'w-worker-1', r: 1, c: 3 }
  ]);
  s.phase = 'workers';
  E.getUnit(s, 'w-info-1').activated = true;
  const jammer = E.getUnit(s, 'p-jammer-1');
  const before = jammer.sta;
  E.aiTakeTurn(s);
  assert(jammer.sta < before || E.hexDistance(E.getUnit(s, 'w-worker-1'), jammer) <= 1);
  assert(s.effects.some(function (effect) {
    return effect.type === 'attack' && effect.targetType === 'jammer';
  }));
});

test('AI 工人会主动攻击已经暴露且接近信息员的屏蔽车', function () {
  const s = setupCustom([
    { id: 'w-info-1', r: 1, c: 0 },
    { id: 'p-jammer-1', r: 1, c: 5 },
    { id: 'w-worker-1', r: 2, c: 3 }
  ]);
  s.phase = 'workers';
  const info = E.getUnit(s, 'w-info-1');
  const jammer = E.getUnit(s, 'p-jammer-1');
  E.getUnit(s, 'w-info-1').activated = true;
  assert.strictEqual(E.isJammed(s, info), false);
  const before = jammer.sta;
  E.aiTakeTurn(s);
  assert(jammer.sta < before || E.hexDistance(E.getUnit(s, 'w-worker-1'), jammer) <= 1);
  assert(s.effects.some(function (effect) {
    return effect.type === 'attack' && effect.targetType === 'jammer';
  }));
});

test('AI 工人会同时分出护卫靠近组织者和信息员', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 1, c: 1 },
    { id: 'w-info-1', r: 1, c: 7 },
    { id: 'w-worker-1', r: 1, c: 0 },
    { id: 'w-worker-2', r: 1, c: 8 },
    { id: 'p-officer-1', r: 7, c: 4 }
  ]);
  s.phase = 'workers';
  const organizer = E.getUnit(s, 'w-org-1');
  const info = E.getUnit(s, 'w-info-1');
  E.aiTakeTurn(s);
  const workers = s.units.filter(function (u) { return u.alive && u.type === 'worker'; });
  assert(workers.some(function (w) { return E.hexDistance(w, organizer) <= 1; }));
  assert(workers.some(function (w) { return E.hexDistance(w, info) <= 1; }));
});

test('AI 信息员即使未被屏蔽也会主动向工人靠拢', function () {
  const s = setupCustom([
    { id: 'w-info-1', r: 1, c: 6 },
    { id: 'w-worker-1', r: 1, c: 3 }
  ]);
  s.phase = 'workers';
  E.getUnit(s, 'w-worker-1').activated = true;
  const info = E.getUnit(s, 'w-info-1');
  const worker = E.getUnit(s, 'w-worker-1');
  const before = E.hexDistance(info, worker);
  E.aiTakeTurn(s);
  assert(E.hexDistance(info, worker) < before);
});

test('AI 组织者会向工人靠拢并离开暴露位置', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 1, c: 6 },
    { id: 'w-worker-2', r: 1, c: 3 },
    { id: 'p-officer-1', r: 7, c: 0 }
  ]);
  s.phase = 'workers';
  E.getUnit(s, 'w-worker-2').activated = true;
  const organizer = E.getUnit(s, 'w-org-1');
  const worker = E.getUnit(s, 'w-worker-2');
  const before = E.hexDistance(organizer, worker);
  E.aiTakeTurn(s);
  assert(E.hexDistance(organizer, worker) < before);
});

test('AI 工人不会被左侧佯攻全部调走，右侧仍留有护卫', function () {
  const s = setupCustom([
    { id: 'w-org-1', r: 1, c: 0 },
    { id: 'w-info-1', r: 1, c: 1 },
    { id: 'w-org-2', r: 1, c: 7 },
    { id: 'w-info-2', r: 1, c: 8 },
    { id: 'w-worker-1', r: 1, c: 2 },
    { id: 'w-worker-2', r: 2, c: 0 },
    { id: 'w-worker-3', r: 2, c: 2 },
    { id: 'w-worker-4', r: 1, c: 6 },
    { id: 'w-worker-5', r: 2, c: 6 },
    { id: 'w-worker-6', r: 2, c: 8 },
    { id: 'p-officer-1', r: 3, c: 2 }
  ]);
  s.phase = 'workers';
  const rightOrganizer = E.getUnit(s, 'w-org-2');
  const rightInfo = E.getUnit(s, 'w-info-2');
  E.aiTakeTurn(s);
  const workers = s.units.filter(function (u) { return u.alive && u.side === 'workers' && u.type === 'worker'; });
  assert(workers.some(function (w) { return E.hexDistance(w, rightOrganizer) <= 1; }));
  assert(workers.some(function (w) { return E.hexDistance(w, rightInfo) <= 1; }));
});

test('玩家席位：单位按阵营轮流分配，玩家列表写入对局状态', function () {
  const s = E.createGame({
    players: [
      { id: 'h1', name: '人类 1', side: 'workers', kind: 'human' },
      { id: 'h2', name: '人类 2', side: 'workers', kind: 'human' },
      { id: 'a1', name: 'AI 1', side: 'police', kind: 'ai' }
    ]
  });
  assert.strictEqual(s.players.length, 3);
  assert.strictEqual(s.players[0].kind, 'human');
  assert.strictEqual(s.players[2].kind, 'ai');
  const workers = s.units.filter(function (u) { return u.side === 'workers'; });
  assert(workers.some(function (u) { return u.ownerId === 'h1'; }));
  assert(workers.some(function (u) { return u.ownerId === 'h2'; }));
  assert(s.units.filter(function (u) { return u.side === 'police'; }).every(function (u) { return u.ownerId === 'a1'; }));
});

test('AI 席位：与人类同阵营时只行动 AI 自己的单位，并等待人类操作', function () {
  const s = E.createGame({
    players: [
      { id: 'h', side: 'workers', kind: 'human' },
      { id: 'a', side: 'workers', kind: 'ai' },
      { id: 'p', side: 'police', kind: 'ai' }
    ]
  });
  s.phase = 'workers';
  const humanUnits = s.units.filter(function (u) { return u.side === 'workers' && u.ownerId === 'h'; });
  const aiUnits = s.units.filter(function (u) { return u.side === 'workers' && u.ownerId === 'a'; });
  const turn = E.aiTakeTurn(s);
  assert.strictEqual(turn.ok, true);
  assert.strictEqual(turn.waiting, true);
  assert.strictEqual(s.phase, 'workers');
  assert(aiUnits.some(function (u) { return u.activated || u.moved || u.acted; }));
  assert(humanUnits.every(function (u) { return !u.activated && !u.moved && !u.acted; }));
});

test('AI 席位：AI 独占一方时完成行动并结束阶段', function () {
  const s = E.createGame({
    players: [
      { id: 'h', side: 'workers', kind: 'human' },
      { id: 'a', side: 'police', kind: 'ai' }
    ]
  });
  s.phase = 'police';
  const turn = E.aiTakeTurn(s);
  assert.strictEqual(turn.ok, true);
  assert.strictEqual(s.phase, 'workers');
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'police'; }).every(function (u) { return u.activated; }), true);
});

test('地图尺寸：支持到 72×72，超过上限会报错；丘陵预设含高度与隐蔽地形', function () {
  const board = Array.from({ length: 72 }, function () { return new Array(72).fill('road'); });
  const large = E.normalizeScenario({
    id: 'test-72',
    name: '72×72 测试地图',
    rows: 72,
    cols: 72,
    board: board,
    unitCounts: E.DEFAULT_UNIT_COUNTS
  });
  assert.strictEqual(large.rows, 72);
  assert.strictEqual(large.cols, 72);
  assert.strictEqual(large.heights.length, 72);
  const largeGame = E.createGame({ scenario: large });
  assert.strictEqual(largeGame.rows, 72);
  assert.strictEqual(largeGame.cols, 72);
  assert.strictEqual(largeGame.heights.length, 72);
  const tooLargeBoard = Array.from({ length: 73 }, function () { return new Array(73).fill('road'); });
  assert.throws(function () {
    E.normalizeScenario({ id: 'test-73', name: '过大', rows: 73, cols: 73, board: tooLargeBoard });
  }, /72/);
  const hills = E.SCENARIOS.find(function (sc) { return sc.id === 'hillside-12x10'; });
  assert(hills && hills.heights && hills.heights.some(function (row) { return row.some(function (h) { return h >= 3; }); }));
  assert(hills.board.some(function (row) { return row.indexOf('forest') >= 0 && row.indexOf('bush') >= 0; }));
});

test('观察与隐蔽：低地看不到远处目标，高地可扩展视野但观察力仍随距离衰减', function () {
  const s = setupOpen([
    { id: 'w-worker-1', r: 3, c: 1 },
    { id: 'w-worker-2', r: 3, c: 4 }
  ], 8, 9);
  const worker = E.getUnit(s, 'w-worker-1');
  const target = E.getUnit(s, 'w-worker-2');
  target.side = 'police';
  assert.strictEqual(E.hexDistance(worker, target), 3);
  assert.strictEqual(E.isUnitVisibleToSide(s, target, 'workers'), false);
  s.heights[3][1] = 2;
  assert.strictEqual(E.heightAt(s, 3, 1), 2);
  assert.strictEqual(E.isUnitVisibleToSide(s, target, 'workers'), true);
  s.board[3][4] = 'forest';
  assert.strictEqual(E.unitStealth(s, target), 3);
  assert.strictEqual(E.isUnitVisibleToSide(s, target, 'workers'), false);
});

test('观察与隐蔽：树林中的目标在距离 2 即不可见，树林和楼房会阻挡中间视线', function () {
  const s = setupOpen([
    { id: 'w-worker-1', r: 3, c: 0 },
    { id: 'p-officer-1', r: 3, c: 2 }
  ], 8, 9);
  const officer = E.getUnit(s, 'p-officer-1');
  assert.strictEqual(E.isUnitVisibleToSide(s, officer, 'workers'), true);
  s.board[3][2] = 'forest';
  assert.strictEqual(E.isUnitVisibleToSide(s, officer, 'workers'), false);

  const los = setupOpen([], 8, 9);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 9; c++) los.board[r][c] = 'building';
  }
  for (let c = 0; c <= 3; c++) los.board[3][c] = 'road';
  assert.strictEqual(E.hasLineOfSight(los, { r: 3, c: 0 }, { r: 3, c: 3 }), true);
  los.board[3][1] = 'forest';
  assert.strictEqual(E.hasLineOfSight(los, { r: 3, c: 0 }, { r: 3, c: 3 }), false);
  los.board[3][1] = 'road';
  los.board[3][1] = 'house';
  assert.strictEqual(E.hasLineOfSight(los, { r: 3, c: 0 }, { r: 3, c: 3 }), false);
});

test('移动拦截：路径中的隐藏敌人造成伏击，路径侧面的隐藏敌人造成拦截', function () {
  const ambush = setupOpen([
    { id: 'w-worker-1', r: 3, c: 0 },
    { id: 'p-water-1', r: 3, c: 2 }
  ], 8, 9);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 9; c++) ambush.board[r][c] = 'building';
  }
  for (let c = 0; c <= 5; c++) ambush.board[3][c] = 'road';
  ambush.phase = 'workers';
  const worker = E.getUnit(ambush, 'w-worker-1');
  const water = E.getUnit(ambush, 'p-water-1');
  assert.strictEqual(E.isUnitVisibleToSide(ambush, water, 'workers'), false);
  assert.notStrictEqual(E.getReachable(ambush, worker.id)['3,3'], undefined);
  const ambushMove = E.moveUnit(ambush, worker.id, 3, 3);
  assert.strictEqual(ambushMove.ok, true);
  assert.strictEqual(ambushMove.intercepted, true);
  assert.strictEqual(ambushMove.interceptType, 'ambush');
  assert.deepStrictEqual({ r: worker.r, c: worker.c }, { r: 3, c: 1 });
  assert.strictEqual(E.isUnitVisibleToSide(ambush, water, 'workers'), true);

  const flank = setupOpen([
    { id: 'w-worker-1', r: 3, c: 0 },
    { id: 'p-officer-1', r: 2, c: 2 }
  ], 8, 9);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 9; c++) flank.board[r][c] = 'building';
  }
  for (let c = 0; c <= 5; c++) flank.board[3][c] = 'road';
  flank.board[2][2] = 'forest';
  flank.phase = 'workers';
  const flankWorker = E.getUnit(flank, 'w-worker-1');
  const officer = E.getUnit(flank, 'p-officer-1');
  assert.strictEqual(E.isUnitVisibleToSide(flank, officer, 'workers'), false);
  assert.notStrictEqual(E.getReachable(flank, flankWorker.id)['3,3'], undefined);
  const flankMove = E.moveUnit(flank, flankWorker.id, 3, 3);
  assert.strictEqual(flankMove.ok, true);
  assert.strictEqual(flankMove.intercepted, true);
  assert.strictEqual(flankMove.interceptType, 'intercept');
  assert.deepStrictEqual({ r: flankWorker.r, c: flankWorker.c }, { r: 3, c: 1 });
});

test('高地遮挡：中间地块比观察者高 2 层时，地面视线被阻挡', function () {
  const s = setupOpen([], 8, 9);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 9; c++) s.board[r][c] = 'building';
  }
  for (let c = 0; c <= 3; c++) s.board[3][c] = 'road';
  assert.strictEqual(E.hasLineOfSight(s, { r: 3, c: 0 }, { r: 3, c: 3 }), true);
  s.heights[3][1] = 2;
  assert.strictEqual(E.hasLineOfSight(s, { r: 3, c: 0 }, { r: 3, c: 3 }), false);
});

test('高度移动：近战单位爬 2 层消耗耐力，水炮车和工程车不能爬 2 层', function () {
  const s = setupOpen([
    { id: 'w-worker-1', r: 3, c: 1 },
    { id: 'p-water-1', r: 1, c: 1 },
    { id: 'p-engineer-1', r: 1, c: 3 }
  ], 8, 9);
  s.heights[1][2] = 2;
  s.heights[1][4] = 2;
  s.heights[3][2] = 2;
  s.phase = 'police';
  assert.strictEqual(E.getReachable(s, 'p-water-1')['1,2'], undefined);
  assert.strictEqual(E.getReachable(s, 'p-engineer-1')['1,4'], undefined);
  s.phase = 'workers';
  const worker = E.getUnit(s, 'w-worker-1');
  const before = worker.sta;
  assert.notStrictEqual(E.getReachable(s, 'w-worker-1')['3,2'], undefined);
  const moved = E.moveUnit(s, 'w-worker-1', 3, 2);
  assert.strictEqual(moved.ok, true);
  assert.strictEqual(worker.sta, before - 1);
});

test('高度战斗：近战攻击 2 层高地消耗耐力，3 层不可攻击；水炮不受高度限制', function () {
  const s = setupOpen([
    { id: 'p-officer-1', r: 3, c: 1 },
    { id: 'w-worker-1', r: 3, c: 2 }
  ], 8, 9);
  s.phase = 'police';
  s.heights[3][2] = 2;
  const officer = E.getUnit(s, 'p-officer-1');
  const before = officer.sta;
  const preview = E.previewAttack(s, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(preview.ok, true);
  assert.strictEqual(preview.heightCost, 1);
  const hit = E.performAttack(s, 'p-officer-1', 'w-worker-1');
  assert.strictEqual(hit.ok, true);
  assert.strictEqual(officer.sta, before - 1);
  s.heights[3][2] = 3;
  officer.acted = false;
  officer.activated = false;
  officer.moved = false;
  assert.strictEqual(E.getAttackTargets(s, 'p-officer-1').length, 0);

  const waterState = setupOpen([
    { id: 'p-water-1', r: 3, c: 0 },
    { id: 'w-worker-1', r: 3, c: 3 }
  ], 8, 9);
  waterState.phase = 'police';
  waterState.heights[3][3] = 3;
  assert(waterState && E.getAttackTargets(waterState, 'p-water-1').some(function (u) { return u.id === 'w-worker-1'; }));
});

test('自定义单位：名称、图标、攻击特效、技能图标和基础属性可编辑', function () {
  const board = Array.from({ length: 8 }, function () { return new Array(9).fill('road'); });
  const scenario = E.normalizeScenario({
    id: 'custom-unit-test', name: '自定义单位测试', rows: 8, cols: 9, board: board,
    unitCounts: E.DEFAULT_UNIT_COUNTS,
    customUnits: [{
      id: 'custom-unit-1', side: 'workers', baseType: 'worker', name: '突击工', icon: '突',
      count: 1, attackEffect: 'shock', abilityIcon: '⚡',
      maxSta: 5, mp: 4, attack: 2, range: 1, vision: 3, obs: 4, stealth: 1,
      desc: '测试用自定义单位。'
    }]
  });
  assert.strictEqual(scenario.customUnits.length, 1);
  const state = E.createGame({ scenario: scenario });
  const unit = state.units.find(function (u) { return u.customId === 'custom-unit-1'; });
  assert(unit);
  assert.strictEqual(unit.name, '突击工');
  assert.strictEqual(unit.short, '突');
  assert.strictEqual(unit.type, 'worker');
  assert.strictEqual(unit.side, 'workers');
  assert.strictEqual(unit.attack, 2);
  assert.strictEqual(unit.maxSta, 5);
  assert.strictEqual(unit.sta, 5);
  assert.strictEqual(unit.mp, 4);
  assert.strictEqual(unit.vision, 3);
  assert.strictEqual(unit.obs, 4);
  assert.strictEqual(unit.stealth, 1);
  assert.strictEqual(unit.attackEffect, 'shock');
  assert.strictEqual(unit.abilityIcon, '⚡');
  assert.strictEqual(unit.ability, 'build');
});

test('玩家事件卡：绑定玩家编号，只允许该玩家在自己的阶段使用', function () {
  const board = Array.from({ length: 8 }, function () { return new Array(9).fill('road'); });
  const scenario = E.normalizeScenario({
    id: 'player-card-test', name: '玩家事件卡测试', rows: 8, cols: 9, board: board,
    unitCounts: E.DEFAULT_UNIT_COUNTS,
    customEventCards: [
      { id: 'card-a', name: '全体休整', icon: '🤝', effect: 'heal_all', amount: 1, ownerPlayer: 1, uses: 2, desc: '己方全体回复 1 点耐力。' },
      { id: 'card-b', name: '紧急降温', icon: '💧', effect: 'pressure', amount: 3, ownerPlayer: 2, uses: 1, desc: '降低 3 点舆论压力。' }
    ]
  });
  const players = [
    { id: 'worker-p1', name: '工人玩家', side: 'workers', kind: 'human' },
    { id: 'police-p2', name: '警察玩家', side: 'police', kind: 'human' }
  ];
  const state = E.createGame({ scenario: scenario, players: players });
  state.pressure = 5;
  state.pressureStarted = true;
  assert.strictEqual(E.canUsePlayerEventCard(state, 'worker-p1', 'card-a'), '只能在该玩家的阵营阶段使用。');
  assert.strictEqual(E.canUsePlayerEventCard(state, 'police-p2', 'card-b'), null);
  const used = E.usePlayerEventCard(state, 'police-p2', 'card-b');
  assert.strictEqual(used.ok, true);
  assert.strictEqual(state.pressure, 2);
  assert.strictEqual(E.getPlayerEventCardStatuses(state, 'police-p2')[0].uses, 0);

  state.phase = 'workers';
  const worker = state.units.find(function (u) { return u.side === 'workers'; });
  worker.sta = 1;
  assert.strictEqual(E.usePlayerEventCard(state, 'worker-p1', 'card-a').ok, true);
  assert.strictEqual(worker.sta, 2);
  assert.strictEqual(E.getPlayerEventCardStatuses(state, 'worker-p1')[0].uses, 1);
  assert.strictEqual(E.canUsePlayerEventCard(state, 'police-p2', 'card-b'), '只能在该玩家的阵营阶段使用。');
});

console.log('\n' + passed + ' tests passed.');
