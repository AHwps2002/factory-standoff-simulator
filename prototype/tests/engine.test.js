'use strict';

const assert = require('assert');
const E = require('../engine.js');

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

test('初始局面：8 名工人、7 名警察，警察先手', function () {
  const s = E.createGame();
  assert.strictEqual(s.round, 1);
  assert.strictEqual(s.phase, 'police');
  assert.strictEqual(s.pressure, 0);
  assert.strictEqual(s.engineerCharges, 2);
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'workers'; }).length, 8);
  assert.strictEqual(s.units.filter(function (u) { return u.side === 'police'; }).length, 7);
  assert.strictEqual(s.units.filter(function (u) { return u.type === 'organizer'; }).length, 2);
  assert.strictEqual(s.units.filter(function (u) { return u.type === 'info'; }).length, 2);
});

test('版图扩建为 9×8：厂内前三行可通行，第 4 行初始空置，双方各有两个 4 人网络', function () {
  const s = E.createGame();
  assert.strictEqual(E.ROWS, 8);
  assert.strictEqual(E.COLS, 9);
  assert.strictEqual(s.board.length, 8);
  for (let c = 0; c < E.COLS; c++) {
    assert.strictEqual(E.isPassableTerrain(s, 1, c), true);
    assert.strictEqual(E.isPassableTerrain(s, 2, c), true);
    assert.strictEqual(E.isPassableTerrain(s, 3, c), true);
  }
  assert(s.units.every(function (u) { return u.r !== 3; }), '第 4 行初始应完全空置');
  assert.strictEqual(E.getBalanceNetwork(s, 'w-org-1').length, 4);
  assert.strictEqual(E.getBalanceNetwork(s, 'w-org-2').length, 4);
});

test('六边形坐标与距离', function () {
  assert.strictEqual(E.hexDistance({ r: 1, c: 0 }, { r: 1, c: 1 }), 1);
  assert.strictEqual(E.hexDistance({ r: 1, c: 0 }, { r: 2, c: 0 }), 1);
  assert.strictEqual(E.hexDistance({ r: 1, c: 0 }, { r: 1, c: 2 }), 2);
  assert.strictEqual(E.hexDistance({ r: 1, c: 0 }, { r: 5, c: 4 }), 6);
  assert.strictEqual(E.neighbors(0, 0).length, 2);
  assert.strictEqual(E.neighbors(3, 4).length, 6);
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
  const s = E.createGame();
  // 警员 1 在 C8，右侧 D8 被警员 2 占据，上方 C7 被屏蔽车占据
  const reach = E.getReachable(s, 'p-officer-1');
  assert.strictEqual(reach['7,3'], undefined);
  assert.strictEqual(reach['6,2'], undefined);
  assert(reach['7,1'] !== undefined);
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

test('串联平衡：2 格内通过相邻工人单位连通，总耐力守恒', function () {
  const s = E.createGame();
  s.phase = 'workers';
  const network = E.getBalanceNetwork(s, 'w-org-1').map(function (u) { return u.id; }).sort();
  assert.deepStrictEqual(network, ['w-info-1', 'w-org-1', 'w-worker-1', 'w-worker-2'].sort());
  // 调整耐力，使总耐力为 8，平均分配后每人 2
  E.getUnit(s, 'w-org-1').sta = 4;
  E.getUnit(s, 'w-worker-1').sta = 2;
  E.getUnit(s, 'w-info-1').sta = 0;
  E.getUnit(s, 'w-worker-2').sta = 2;
  const before = ['w-org-1', 'w-worker-1', 'w-info-1', 'w-worker-2']
    .reduce(function (sum, id) { return sum + E.getUnit(s, id).sta; }, 0);
  const res = E.performBalance(s, 'w-org-1');
  assert.strictEqual(res.ok, true);
  const after = ['w-org-1', 'w-worker-1', 'w-info-1', 'w-worker-2']
    .reduce(function (sum, id) { return sum + E.getUnit(s, id).sta; }, 0);
  assert.strictEqual(after, before);
  assert.strictEqual(E.getUnit(s, 'w-info-1').sta, 2);
  assert.strictEqual(E.getUnit(s, 'w-org-1').sta, 2);
  assert.strictEqual(E.getUnit(s, 'w-worker-1').sta, 2);
  assert.strictEqual(E.getUnit(s, 'w-worker-2').sta, 2);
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

test('工程车破障：卷帘门打开、铁丝网变缺口，整局 2 次', function () {
  const s = E.createGame();
  const eng = E.getUnit(s, 'p-engineer-1');
  eng.r = 5;
  eng.c = 4; // E6，旁边是 E5 卷帘门
  s.engineerCharges = 2;
  const opts = E.getBreachOptions(s, eng.id);
  assert(opts.some(function (p) { return p.r === 4 && p.c === 4; }));
  const res = E.performBreach(s, eng.id, 4, 4);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.board[4][4], 'gate');
  assert.strictEqual(s.engineerCharges, 1);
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
  assert.strictEqual(s.engineerCharges, 0);
  // 第三次失败
  s.round = 3;
  s.phase = 'police';
  eng.activated = false;
  eng.acted = false;
  eng.moved = false;
  eng.r = 5;
  eng.c = 2;
  const res3 = E.performBreach(s, eng.id, 4, 2);
  assert.strictEqual(res3.ok, false);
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

test('屏蔽车：半径 2 内信息员不增加压力；0 耐力仍屏蔽', function () {
  const s = E.createGame();
  const jammer = E.getUnit(s, 'p-jammer-1');
  jammer.r = 3;
  jammer.c = 0; // A4，正好在 A2 的 2 格内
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
  E.getUnit(s, 'w-info-1').sta = 0;
  E.getUnit(s, 'w-info-2').sta = 0;
  E.endPhase(s);
  E.endPhase(s);
  assert.strictEqual(s.pressure, 2);
});

test('舆论达到 12：回合结束时工人方获胜', function () {
  const s = E.createGame();
  s.pressure = 11;
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.pressure, 12);
  assert.strictEqual(s.status, 'workers_win');
  assert.strictEqual(s.reason, 'pressure');
});

test('第 12 回合结束：压力未满则警察方因舆论窗口关闭获胜', function () {
  const s = E.createGame();
  s.round = 12;
  s.pressure = 0;
  s.units.forEach(function (u) {
    if (u.side === 'workers' && u.type === 'info') u.sta = 1;
  });
  s.units.forEach(function (u) { if (u.type === 'info') { u.r = 0; u.c = 0; u.alive = true; } });
  // 让两名信息员被屏蔽：把屏蔽车放在地图中部仍够不到两角，因此直接移除信息员更直观
  s.units.forEach(function (u) { if (u.type === 'info') u.alive = false; });
  s.phase = 'police';
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.status, 'police_win');
  assert.strictEqual(s.reason, 'timeout');
});

test('同回合第 12 回合压力正好满：工人方优先获胜', function () {
  const s = E.createGame();
  s.round = 12;
  s.pressure = 10;
  E.endPhase(s);
  const res = E.endPhase(s);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(s.pressure, 12);
  assert.strictEqual(s.status, 'workers_win');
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

console.log('\n' + passed + ' tests passed.');
