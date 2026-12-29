/*
 * 工厂对峙模拟器 / Factory Standoff Simulator — 规则引擎
 * 纯函数式状态机，不依赖 DOM，可在 Node 中直接测试。
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FactoryStandoffEngine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const ROWS = 8;
  const COLS = 9;
  const MAX_BOARD_SIZE = 72;
  const MAX_HEIGHT = 9;
  const ROUND_LIMIT = 12;
  const PRESSURE_MAX = 12;
  const JAM_RADIUS = 3;
  const EVENT_CARD_USES = 1;
  const EVENT_CARD_DEFS = {
    police: { name: '网络公关', amount: 2, desc: '降低 2 点舆论压力。' },
    workers: { name: '即兴演讲', amount: 1, desc: '所有被组织者串联的单位恢复 1 点耐力。' }
  };
  const DRONE_ENERGY_MAX = 3;
  const DRONE_CHARGER = { r: 6, c: 5 }; // F7，警察一侧道路上的无人机充电桩
  const ATTACK_EFFECTS = new Set(['slash', 'impact', 'water', 'shock', 'flame', 'beam', 'none']);
  const CUSTOM_UNIT_MAX = 30;
  const EVENT_CARD_EFFECTS = new Set(['pressure', 'pressure_up', 'heal_network', 'heal_all']);
  const COL_LABELS = 'ABCDEFGHI';
  const BUILDABLE_TERRAIN = new Set(['road', 'concrete', 'grass']);

  const TERRAIN = {
    building: {
      name: '厂房', passable: false, cost: Infinity,
      desc: '不可通行，阻挡视线；无法被破障或拆除。'
    },
    wall: {
      name: '围墙', passable: false, cost: Infinity,
      desc: '不可通行，阻挡视线；无法被破障或拆除。'
    },
    barricade: {
      name: '路障', passable: false, cost: Infinity, breachTo: 'gap', dismantlable: true,
      desc: '不可通行，阻挡视线；工程车可破障，工人或警员可拆除，均变为缺口。'
    },
    wire: {
      name: '铁丝网', passable: false, cost: Infinity, breachTo: 'gap',
      desc: '不可通行，阻挡视线；只有工程车可以破障，变为缺口。'
    },
    shutter: {
      name: '卷帘门', passable: false, cost: Infinity, breachTo: 'gate',
      desc: '不可通行，阻挡视线；只有工程车可以打开，变为开启的厂门。'
    },
    bush: {
      name: '灌木', passable: true, cost: 2, stealth: 1,
      desc: '可通行，进入消耗 2 点移动力；地面单位隐蔽性 +1。'
    },
    forest: {
      name: '树林', passable: true, cost: 3, stealth: 2, blocksVision: true,
      desc: '可通行，进入消耗 3 点移动力；地面单位隐蔽性 +2；遮挡视线。'
    },
    house: {
      name: '楼房', passable: true, cost: 2, stealth: 2, blocksVision: true,
      desc: '可通行，进入消耗 2 点移动力；地面单位隐蔽性 +2；遮挡视线。'
    },
    road: {
      name: '柏油路', passable: true, cost: 1,
      desc: '进入消耗 1 点移动力。'
    },
    charger: {
      name: '充电桩', passable: true, cost: 1, charger: true, breachTo: 'concrete', breachNoPressure: true,
      dismantlable: true, dismantleSides: ['workers'], dismantleTo: 'concrete',
      desc: '可通行，进入消耗 1 点移动力；无人机停在此格时回合结束自动充满电量。工人可拆除，工程车可破拆或耗费 1 个行动修建。'
    },
    concrete: {
      name: '水泥地', passable: true, cost: 1,
      desc: '进入消耗 1 点移动力。'
    },
    grass: {
      name: '草地', passable: true, cost: 2,
      desc: '进入消耗 2 点移动力。'
    },
    gap: {
      name: '缺口', passable: true, cost: 2,
      desc: '被破障后的通路，进入消耗 2 点移动力。'
    },
    gate: {
      name: '开启的厂门', passable: true, cost: 1,
      desc: '被工程车打开后的厂门，进入消耗 1 点移动力。'
    }
  };

  const UNIT_TYPES = {
    worker: {
      side: 'workers', label: '罢工工人', short: '工', maxSta: 3, mp: 3,
      attack: 1, range: 1, vision: 2, obs: 3, stealth: 1, ability: 'build', abilityIcon: '🧱', attackEffect: 'slash',
      desc: '工人方的基本单位。可以攻击、拆除路障，也可以用一回合准备设立路障。'
    },
    organizer: {
      side: 'workers', label: '组织者', short: '组', maxSta: 4, mp: 3,
      attack: 1, range: 1, vision: 3, obs: 4, stealth: 2, ability: 'balance', abilityIcon: '🔗', attackEffect: 'slash',
      desc: '串联：行动，平衡 2 格内与自己相连的工人单位的耐力；随后回复网络中耐力最低者 1 点（优先组织者/信息员）。'
    },
    info: {
      side: 'workers', label: '信息员', short: '信', maxSta: 2, mp: 3,
      attack: 1, range: 1, vision: 2, obs: 3, stealth: 2, ability: 'opinion', abilityIcon: '📣', attackEffect: 'slash',
      desc: '舆论：每回合结束时若未被屏蔽，压力 +1。耐力为 0 仍生效。'
    },
    officer: {
      side: 'police', label: '警员', short: '警', maxSta: 4, mp: 3,
      attack: 1, range: 1, vision: 3, obs: 4, stealth: 2, ability: 'none', abilityIcon: '⚔', attackEffect: 'slash',
      desc: '警察方的基本单位。近战攻击，承担逮捕任务，也可以拆除相邻的木制路障。'
    },
    water: {
      side: 'police', label: '水炮车', short: '水', maxSta: 5, mp: 3,
      attack: 1, range: 3, vision: 3, obs: 4, stealth: 3, ability: 'water', abilityIcon: '💦', attackEffect: 'water',
      desc: '水炮：射程 1–3，需要视线，造成 1 点耐力伤害。水炮不能攻击已力竭（0 耐力）的目标，也不能实施逮捕。水炮攻击不受地块高度差限制。'
    },
    jammer: {
      side: 'police', label: '屏蔽车', short: '屏', maxSta: 5, mp: 3,
      attack: 0, range: 0, vision: 3, obs: 4, stealth: 3, ability: 'jam', abilityIcon: '📡', attackEffect: 'none',
      desc: '屏蔽：半径 3 内的信息员无法增加压力，不需要视线。'
    },
    engineer: {
      side: 'police', label: '工程车', short: '械', maxSta: 5, mp: 3,
      attack: 0, range: 0, vision: 2, obs: 3, stealth: 3, ability: 'breach', abilityIcon: '🛠', attackEffect: 'none',
      desc: '破障：不限制总次数。把相邻的路障/铁丝网变为缺口，或打开卷帘门。不能攀爬高度差 2 及以上的地块。'
    },
    drone: {
      side: 'police', label: '无人机', short: '机', maxSta: 3, mp: 4,
      attack: 0, range: 0, vision: 3, obs: 4, stealth: 2, energyMax: DRONE_ENERGY_MAX, ability: 'recon', abilityIcon: '🛰', attackEffect: 'none', airborne: true,
      desc: '空中单位：视野 3，不受障碍影响，可以停留在任何地形上空；只能被正下方同一格的敌方单位攻击；不阻挡地面移动，也不会被击退。'
    }
  };

  const SIDE_NAMES = { workers: '工人方', police: '警察方' };
  const PHASE_NAMES = { workers: '工人阶段', police: '警察阶段' };

  const BOARD_LAYOUT = [
    ['building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building'],
    ['concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'concrete', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete'],
    ['wall', 'barricade', 'wire', 'wire', 'shutter', 'wire', 'wire', 'barricade', 'wall'],
    ['road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road'],
    ['grass', 'grass', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'grass', 'grass'],
    ['road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road']
  ];

  const UNIT_SETUP = [
    { id: 'w-info-1', type: 'info', label: '信息员 A', r: 1, c: 2 },
    { id: 'w-worker-1', type: 'worker', label: '罢工工人 1', r: 3, c: 2 },
    { id: 'w-org-1', type: 'organizer', label: '组织者 1', r: 2, c: 2 },
    { id: 'w-worker-2', type: 'worker', label: '罢工工人 2', r: 3, c: 6 },
    { id: 'w-worker-3', type: 'worker', label: '罢工工人 3', r: 3, c: 1 },
    { id: 'w-worker-5', type: 'worker', label: '罢工工人 5', r: 3, c: 3 },
    { id: 'w-worker-6', type: 'worker', label: '罢工工人 6', r: 3, c: 7 },
    { id: 'w-org-2', type: 'organizer', label: '组织者 2', r: 2, c: 6 },
    { id: 'w-worker-4', type: 'worker', label: '罢工工人 4', r: 3, c: 5 },
    { id: 'w-info-2', type: 'info', label: '信息员 B', r: 1, c: 6 },
    { id: 'p-officer-1', type: 'officer', label: '警员 1', r: 5, c: 0 },
    { id: 'p-officer-2', type: 'officer', label: '警员 2', r: 5, c: 2 },
    { id: 'p-officer-3', type: 'officer', label: '警员 3', r: 5, c: 3 },
    { id: 'p-officer-4', type: 'officer', label: '警员 4', r: 5, c: 5 },
    { id: 'p-officer-5', type: 'officer', label: '警员 5', r: 5, c: 6 },
    { id: 'p-officer-6', type: 'officer', label: '警员 6', r: 5, c: 8 },
    { id: 'p-jammer-1', type: 'jammer', label: '屏蔽车', r: 6, c: 3 },
    { id: 'p-water-1', type: 'water', label: '水炮车', r: 6, c: 4 },
    { id: 'p-engineer-1', type: 'engineer', label: '工程车', r: 6, c: 6 },
    { id: 'p-drone-1', type: 'drone', label: '无人机', r: 6, c: 5 }
  ];

  const UNIT_TYPE_ORDER = {
    workers: ['worker', 'organizer', 'info'],
    police: ['officer', 'water', 'jammer', 'engineer', 'drone']
  };

  const DEFAULT_UNIT_COUNTS = {
    workers: { worker: 6, organizer: 2, info: 2 },
    police: { officer: 6, water: 1, jammer: 1, engineer: 1, drone: 1 }
  };

  const COMPACT_BOARD = [
    ['building', 'building', 'building', 'building', 'building', 'building', 'building'],
    ['concrete', 'road', 'road', 'road', 'road', 'road', 'concrete'],
    ['concrete', 'concrete', 'concrete', 'road', 'concrete', 'concrete', 'concrete'],
    ['wall', 'barricade', 'wire', 'shutter', 'wire', 'barricade', 'wall'],
    ['road', 'road', 'road', 'road', 'road', 'road', 'road'],
    ['grass', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'grass']
  ];

  const WIDE_BOARD = [
    ['building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building'],
    ['concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'concrete', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete', 'concrete'],
    ['wall', 'barricade', 'wire', 'wire', 'wire', 'shutter', 'wire', 'wire', 'wire', 'barricade', 'wall'],
    ['road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road'],
    ['grass', 'grass', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'grass', 'grass'],
    ['road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road'],
    ['grass', 'grass', 'grass', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'grass', 'grass', 'grass']
  ];

  const GRAND_BOARD = [
    ['building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building'],
    ['concrete', 'concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete'],
    ['wall', 'barricade', 'barricade', 'wire', 'wire', 'wire', 'shutter', 'wire', 'wire', 'wire', 'barricade', 'barricade', 'wall'],
    ['road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road'],
    ['grass', 'grass', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'grass', 'grass'],
    ['road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road'],
    ['grass', 'grass', 'grass', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'concrete', 'grass', 'grass', 'grass']
  ];

  const HILLS_BOARD = [
    ['building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building', 'building'],
    ['concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete'],
    ['concrete', 'house', 'road', 'road', 'road', 'road', 'road', 'road', 'house', 'concrete', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'road', 'road', 'concrete', 'concrete', 'road', 'road', 'concrete', 'concrete', 'concrete', 'concrete'],
    ['concrete', 'concrete', 'concrete', 'road', 'road', 'road', 'road', 'road', 'road', 'concrete', 'concrete', 'concrete'],
    ['wall', 'barricade', 'wire', 'wire', 'wire', 'shutter', 'wire', 'wire', 'wire', 'barricade', 'barricade', 'wall'],
    ['road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road', 'road'],
    ['grass', 'grass', 'concrete', 'concrete', 'bush', 'bush', 'concrete', 'concrete', 'grass', 'grass', 'grass', 'grass'],
    ['bush', 'forest', 'forest', 'concrete', 'concrete', 'concrete', 'concrete', 'forest', 'forest', 'forest', 'grass', 'grass'],
    ['forest', 'forest', 'forest', 'grass', 'grass', 'grass', 'grass', 'forest', 'forest', 'forest', 'forest', 'grass']
  ];
  const HILLS_HEIGHTS = [
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 1, 1, 2, 2, 3, 3],
    [0, 1, 1, 1, 1, 1, 2, 2, 3, 3, 3, 2],
    [1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 2, 1]
  ];

  const SCENARIOS = [
    {
      id: 'standard-9x8',
      name: '标准厂区（9×8）',
      rows: 8,
      cols: 9,
      pressureMax: 12,
      roundLimit: 12,
      eventCardUses: 1,
      board: BOARD_LAYOUT,
      unitCounts: DEFAULT_UNIT_COUNTS,
      droneCharger: { r: 6, c: 5 },
      description: '经典工厂对峙。9×8 棋盘，12 回合，双方各 10 个单位。'
    },
    {
      id: 'compact-7x6',
      name: '紧凑厂区（7×6）',
      rows: 6,
      cols: 7,
      pressureMax: 10,
      roundLimit: 10,
      eventCardUses: 1,
      board: COMPACT_BOARD,
      unitCounts: {
        workers: { worker: 4, organizer: 1, info: 1 },
        police: { officer: 4, water: 1, jammer: 1, engineer: 1, drone: 1 }
      },
      droneCharger: { r: 4, c: 5 },
      description: '短局快节奏。7×6 棋盘，10 回合，较少的单位。'
    },
    {
      id: 'wide-11x9',
      name: '大型厂区（11×9）',
      rows: 9,
      cols: 11,
      pressureMax: 14,
      roundLimit: 14,
      eventCardUses: 1,
      board: WIDE_BOARD,
      unitCounts: {
        workers: { worker: 8, organizer: 2, info: 2 },
        police: { officer: 8, water: 1, jammer: 1, engineer: 1, drone: 1 }
      },
      droneCharger: { r: 7, c: 5 },
      description: '更宽的车间与更长的战线。11×9 棋盘，14 回合。'
    },
    {
      id: 'grand-13x10',
      name: '超大型厂区（13×10）',
      rows: 10,
      cols: 13,
      pressureMax: 18,
      roundLimit: 16,
      eventCardUses: 1,
      board: GRAND_BOARD,
      unitCounts: {
        workers: { worker: 10, organizer: 2, info: 3 },
        police: { officer: 10, water: 1, jammer: 1, engineer: 1, drone: 1 }
      },
      droneCharger: { r: 8, c: 6 },
      description: '大规模战场。13×10 棋盘，18 点舆论压力，16 回合。'
    },
    {
      id: 'hillside-12x10',
      name: '丘陵厂区（12×10）',
      rows: 10,
      cols: 12,
      pressureMax: 16,
      roundLimit: 14,
      eventCardUses: 1,
      board: HILLS_BOARD,
      heights: HILLS_HEIGHTS,
      unitCounts: DEFAULT_UNIT_COUNTS,
      droneCharger: { r: 8, c: 6 },
      description: '带楼房、灌木、树林与 0–3 层高地的郊区厂区；高地会影响视野、视线与攀爬。'
    }
  ];

  const DEFAULT_SCENARIO_ID = 'standard-9x8';

  let nextLogId = 1;

  function coordLabel(r, c) {
    return columnLabel(c) + (r + 1);
  }

  function posKey(r, c) {
    return r + ',' + c;
  }

  function clonePos(p) {
    return { r: p.r, c: p.c };
  }

  function inBounds(state, r, c) {
    return r >= 0 && r < state.rows && c >= 0 && c < state.cols;
  }

  function neighbors(state, r, c) {
    const dirs = (r & 1)
      ? [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]]
      : [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]];
    return dirs
      .map(function (d) { return { r: r + d[0], c: c + d[1] }; })
      .filter(function (p) { return inBounds(state, p.r, p.c); });
  }

  function offsetToCube(pos) {
    const q = pos.c - ((pos.r - (pos.r & 1)) / 2);
    return { x: q, y: -q - pos.r, z: pos.r };
  }

  function cubeToOffset(cube) {
    const r = cube.z;
    const c = cube.x + ((cube.z - (cube.z & 1)) / 2);
    return { r: r, c: c };
  }

  function hexDistance(a, b) {
    const A = offsetToCube(a);
    const B = offsetToCube(b);
    return Math.max(Math.abs(A.x - B.x), Math.abs(A.y - B.y), Math.abs(A.z - B.z));
  }

  const CUBE_DIRECTIONS = [
    { x: 1, y: -1, z: 0 },
    { x: 1, y: 0, z: -1 },
    { x: 0, y: 1, z: -1 },
    { x: -1, y: 1, z: 0 },
    { x: -1, y: 0, z: 1 },
    { x: 0, y: -1, z: 1 }
  ];

  function createUnit(setup) {
    const def = UNIT_TYPES[setup.type];
    const custom = setup.customDef || null;
    const stats = custom || def;
    const maxSta = Number.isFinite(stats.maxSta) ? stats.maxSta : def.maxSta;
    return {
      id: setup.id,
      type: setup.type,
      baseType: setup.type,
      customId: setup.customId || (custom && custom.id) || null,
      customDef: custom,
      label: setup.label,
      name: setup.name || setup.label,
      short: setup.short || (custom && custom.icon) || def.short,
      side: setup.side || def.side,
      attack: Number.isFinite(stats.attack) ? stats.attack : def.attack,
      range: Number.isFinite(stats.range) ? stats.range : def.range,
      vision: Number.isFinite(stats.vision) ? stats.vision : def.vision,
      obs: Number.isFinite(stats.obs) ? stats.obs : (def.obs || 0),
      stealth: Number.isFinite(stats.stealth) ? stats.stealth : (def.stealth || 0),
      airborne: !!def.airborne,
      energyMax: def.energyMax || 0,
      energy: def.energyMax || 0,
      ability: def.ability,
      abilityEffect: (custom && custom.abilityEffect) || def.ability,
      abilityIcon: (custom && custom.abilityIcon) || def.abilityIcon || '·',
      attackEffect: (custom && custom.attackEffect) || def.attackEffect || (setup.type === 'water' ? 'water' : 'slash'),
      maxSta: maxSta,
      sta: maxSta,
      mp: Number.isFinite(stats.mp) ? stats.mp : def.mp,
      r: setup.r === undefined ? null : setup.r,
      c: setup.c === undefined ? null : setup.c,
      placed: setup.r !== undefined && setup.r !== null,
      alive: true,
      activated: false,
      moved: false,
      acted: false,
      boostUsed: false,
      attacked: false,
      revealedTo: []
    };
  }

  function normalizePlayers(seats) {
    if (!Array.isArray(seats) || !seats.length) return [];
    const used = new Set();
    return seats.map(function (seat, index) {
      const side = seat && seat.side === 'workers' ? 'workers' : 'police';
      let id = String((seat && seat.id) || ('seat-' + (index + 1)));
      if (used.has(id)) id = id + '-' + (index + 1);
      used.add(id);
      return {
        id: id,
        name: String((seat && seat.name) || ('玩家 ' + (index + 1))),
        side: side,
        kind: seat && seat.kind === 'ai' ? 'ai' : 'human'
      };
    });
  }

  function assignUnitOwners(units, players) {
    if (!players.length) return;
    ['workers', 'police'].forEach(function (side) {
      const sidePlayers = players.filter(function (p) { return p.side === side; });
      const sideUnits = units.filter(function (u) { return u.side === side; });
      sideUnits.forEach(function (unit, index) {
        unit.ownerId = sidePlayers.length ? sidePlayers[index % sidePlayers.length].id : null;
      });
    });
  }

  function hasHumanSeatOnSide(state, side) {
    return !!(state && Array.isArray(state.players) && state.players.some(function (player) {
      return player.side === side && player.kind === 'human';
    }));
  }

  function hasAISeatOnSide(state, side) {
    return !!(state && Array.isArray(state.players) && state.players.some(function (player) {
      return player.side === side && player.kind === 'ai';
    }));
  }

  function isAIControlledUnit(state, unit) {
    if (!state || !Array.isArray(state.players) || !state.players.length) return true;
    const owner = state.players.find(function (player) { return player.id === unit.ownerId; });
    return !owner || owner.kind === 'ai';
  }

  function columnLabel(c) {
    let n = c + 1;
    let label = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      label = String.fromCharCode(65 + rem) + label;
      n = Math.floor((n - 1) / 26);
    }
    return label;
  }

  function cloneUnitCounts(source) {
    const counts = {};
    Object.keys(UNIT_TYPE_ORDER).forEach(function (side) {
      counts[side] = {};
      UNIT_TYPE_ORDER[side].forEach(function (type) {
        const raw = source && source[side] && Number.isFinite(Number(source[side][type]))
          ? Number(source[side][type])
          : 0;
        counts[side][type] = Math.max(0, Math.floor(raw));
      });
    });
    return counts;
  }

  function deriveDeployZones(board, rows, cols) {
    const fenceRow = Math.floor(rows / 2);
    const zones = { workers: [], police: [] };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = TERRAIN[board[r][c]];
        if (!t || !t.passable) continue;
        if (r >= 1 && r < fenceRow) zones.workers.push({ r: r, c: c });
        else if (r > fenceRow && r < rows) zones.police.push({ r: r, c: c });
      }
    }
    return zones;
  }

  function normalizeDeployZones(rawZones, board, rows, cols) {
    const zones = { workers: [], police: [] };
    const used = new Set();
    ['workers', 'police'].forEach(function (side) {
      const list = rawZones && rawZones[side];
      if (!Array.isArray(list)) {
        throw new Error('部署区数据缺少' + SIDE_NAMES[side] + '。');
      }
      const seen = new Set();
      list.forEach(function (p) {
        if (!p || !Number.isInteger(p.r) || !Number.isInteger(p.c)
          || p.r < 0 || p.r >= rows || p.c < 0 || p.c >= cols) {
          throw new Error(SIDE_NAMES[side] + '部署区包含无效坐标。');
        }
        const key = posKey(p.r, p.c);
        if (seen.has(key)) return;
        const terrain = TERRAIN[board[p.r][p.c]];
        if (!terrain || !terrain.passable) {
          throw new Error(SIDE_NAMES[side] + '部署区包含不可通行地形：' + coordLabel(p.r, p.c) + '。');
        }
        if (used.has(key)) {
          throw new Error('工人方与警察方部署区不能重叠：' + coordLabel(p.r, p.c) + '。');
        }
        seen.add(key);
        used.add(key);
        zones[side].push({ r: p.r, c: p.c });
      });
      zones[side].sort(function (a, b) { return a.r - b.r || a.c - b.c; });
      if (!zones[side].length) {
        throw new Error(SIDE_NAMES[side] + '至少需要一格部署区。');
      }
    });
    return zones;
  }

  function inferDroneCharger(rows, cols, board, zones) {
    const candidates = zones.police.length ? zones.police : zones.workers;
    let best = null;
    let bestScore = Infinity;
    candidates.forEach(function (p) {
      const score = Math.abs(p.r - (rows - 2)) * 10 + Math.abs(p.c - Math.floor(cols / 2));
      if (score < bestScore) {
        bestScore = score;
        best = p;
      }
    });
    if (best) return { r: best.r, c: best.c };
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const t = TERRAIN[board[r][c]];
        if (t && t.passable) return { r: r, c: c };
      }
    }
    return { r: Math.max(0, rows - 1), c: Math.max(0, cols - 1) };
  }

  function registerScenarios(list) {
    if (!Array.isArray(list)) return [];
    const added = [];
    list.forEach(function (scenario) {
      if (!scenario || !scenario.id) return;
      const index = SCENARIOS.findIndex(function (item) { return item.id === scenario.id; });
      if (index >= 0) return;
      SCENARIOS.push(scenario);
      added.push(scenario);
    });
    return added;
  }

  function normalizeInitialPositions(raw, board, rows, cols) {
    const result = { workers: [], police: [] };
    if (!raw || typeof raw !== 'object') return result;
    const used = new Set();
    ['workers', 'police'].forEach(function (side) {
      const list = Array.isArray(raw[side]) ? raw[side] : [];
      list.forEach(function (item) {
        if (!item || !UNIT_TYPES[item.type]) throw new Error('初始部队位置包含未知单位类型。');
        if (!Number.isInteger(item.r) || !Number.isInteger(item.c)
          || item.r < 0 || item.r >= rows || item.c < 0 || item.c >= cols) {
          throw new Error('初始部队位置包含无效坐标。');
        }
        const def = UNIT_TYPES[item.type];
        const terrain = TERRAIN[board[item.r][item.c]];
        if (!def.airborne && (!terrain || !terrain.passable)) {
          throw new Error('初始部队位置位于不可通行地形：' + coordLabel(item.r, item.c) + '。');
        }
        const key = posKey(item.r, item.c);
        if (used.has(key)) throw new Error('初始部队位置重复：' + coordLabel(item.r, item.c) + '。');
        used.add(key);
        result[side].push({ type: item.type, r: item.r, c: item.c });
      });
    });
    return result;
  }

  function normalizeCustomUnits(raw) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const clamp = function (value, min, max, fallback) {
      const number = Number(value);
      return Math.max(min, Math.min(max, Number.isFinite(number) ? Math.floor(number) : fallback));
    };
    const glyph = function (value, fallback) {
      const chars = Array.from(String(value || fallback || '?'));
      return chars.slice(0, 2).join('');
    };
    return raw.map(function (item, index) {
      if (!item) return null;
      const baseType = UNIT_TYPES[item.baseType] ? item.baseType
        : (UNIT_TYPES[item.abilityEffect] ? item.abilityEffect : null);
      if (!baseType) throw new Error('自定义单位缺少有效的技能效果模板。');
      const baseDef = UNIT_TYPES[baseType];
      let id = String(item.id || ('custom-unit-' + (index + 1)));
      if (seen.has(id)) id = id + '-' + (index + 1);
      seen.add(id);
      return {
        id: id,
        baseType: baseType,
        abilityEffect: baseType,
        side: item.side === 'workers' ? 'workers' : (item.side === 'police' ? 'police' : baseDef.side),
        name: String(item.name || baseDef.label).slice(0, 32),
        icon: glyph(item.icon, baseDef.short),
        attackEffect: ATTACK_EFFECTS.has(item.attackEffect) ? item.attackEffect : (baseDef.attackEffect || 'slash'),
        abilityIcon: glyph(item.abilityIcon, baseDef.abilityIcon || '·'),
        count: clamp(item.count, 0, CUSTOM_UNIT_MAX, 1),
        maxSta: clamp(item.maxSta, 1, 20, baseDef.maxSta),
        mp: clamp(item.mp, 1, 10, baseDef.mp),
        attack: clamp(item.attack, 0, 10, baseDef.attack),
        range: clamp(item.range, 0, 8, baseDef.range),
        vision: clamp(item.vision, 0, 8, baseDef.vision),
        obs: clamp(item.obs, 0, 10, baseDef.obs || 0),
        stealth: clamp(item.stealth, 0, 10, baseDef.stealth || 0),
        desc: String(item.desc || baseDef.desc || '')
      };
    }).filter(Boolean);
  }

  function normalizeCustomEventCards(raw, defaultUses) {
    if (!Array.isArray(raw)) return [];
    const seen = new Set();
    const clamp = function (value, min, max, fallback) {
      const number = Number(value);
      return Math.max(min, Math.min(max, Number.isFinite(number) ? Math.floor(number) : fallback));
    };
    const glyph = function (value, fallback) {
      return Array.from(String(value || fallback || '★')).slice(0, 2).join('');
    };
    return raw.map(function (item, index) {
      if (!item) return null;
      const effect = EVENT_CARD_EFFECTS.has(item.effect) ? item.effect : 'pressure';
      let id = String(item.id || ('custom-event-' + (index + 1)));
      if (seen.has(id)) id = id + '-' + (index + 1);
      seen.add(id);
      return {
        id: id,
        name: String(item.name || '自定义事件卡').slice(0, 32),
        icon: glyph(item.icon, '★'),
        effect: effect,
        amount: clamp(item.amount, 1, 10, effect === 'heal_network' ? 1 : 2),
        ownerPlayer: clamp(item.ownerPlayer, 1, 12, 1),
        uses: clamp(item.uses === undefined ? defaultUses : item.uses, 0, 5, defaultUses),
        desc: String(item.desc || '')
      };
    }).filter(Boolean);
  }

  function normalizeScenario(input) {
    let raw = input;
    if (typeof input === 'string') {
      raw = SCENARIOS.find(function (s) { return s.id === input; });
    }
    if (!raw) raw = SCENARIOS[0];
    if (!raw.board || !Array.isArray(raw.board) || !raw.board.length) {
      throw new Error('地图缺少棋盘数据。');
    }
    const board = raw.board.map(function (row) { return row.slice(); });
    const rows = board.length;
    const cols = board[0] ? board[0].length : 0;
    if (rows < 3 || cols < 3) throw new Error('地图尺寸至少需要 3×3。');
    if (rows > MAX_BOARD_SIZE || cols > MAX_BOARD_SIZE) throw new Error('地图尺寸不能超过 ' + MAX_BOARD_SIZE + '×' + MAX_BOARD_SIZE + '。');
    board.forEach(function (row, r) {
      if (row.length !== cols) throw new Error('第 ' + (r + 1) + ' 行宽度不一致。');
      row.forEach(function (cell, c) {
        if (!TERRAIN[cell]) throw new Error('未知地形：' + cell + '（' + columnLabel(c) + (r + 1) + '）。');
      });
    });
    const findCharger = function () {
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (board[r][c] === 'charger') return { r: r, c: c };
        }
      }
      return null;
    };
    let chargerPos = findCharger();
    if (!chargerPos && raw.droneCharger && Number.isInteger(raw.droneCharger.r) && Number.isInteger(raw.droneCharger.c)
      && raw.droneCharger.r >= 0 && raw.droneCharger.r < rows && raw.droneCharger.c >= 0 && raw.droneCharger.c < cols
      && TERRAIN[board[raw.droneCharger.r][raw.droneCharger.c]].passable) {
      board[raw.droneCharger.r][raw.droneCharger.c] = 'charger';
      chargerPos = { r: raw.droneCharger.r, c: raw.droneCharger.c };
    }
    const heights = [];
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const rawHeight = raw.heights && Array.isArray(raw.heights[r])
          ? Number(raw.heights[r][c])
          : 0;
        row.push(Math.max(0, Math.min(MAX_HEIGHT, Number.isFinite(rawHeight) ? Math.floor(rawHeight) : 0)));
      }
      heights.push(row);
    }
    const pressureMax = Math.max(1, Math.floor(Number(raw.pressureMax) || 12));
    const roundLimit = Math.max(1, Math.floor(Number(raw.roundLimit) || 12));
    const rawEventUses = raw.eventCardUses === undefined || raw.eventCardUses === null || raw.eventCardUses === ''
      ? EVENT_CARD_USES
      : Number(raw.eventCardUses);
    const eventCardUses = Math.max(0, Math.min(5, Number.isFinite(rawEventUses) ? Math.floor(rawEventUses) : EVENT_CARD_USES));
    const customEventCards = normalizeCustomEventCards(raw.customEventCards, eventCardUses);
    const unitCounts = cloneUnitCounts(raw.unitCounts || DEFAULT_UNIT_COUNTS);
    unitCounts.workers.organizer = Math.max(1, unitCounts.workers.organizer);
    unitCounts.police.officer = Math.max(1, unitCounts.police.officer);
    const customUnits = normalizeCustomUnits(raw.customUnits);
    const initialPositions = normalizeInitialPositions(raw.initialPositions, board, rows, cols);
    const hasCustomDeployZones = !!(raw.deployZones && raw.deployZonesCustom !== false);
    const deployZones = hasCustomDeployZones
      ? normalizeDeployZones(raw.deployZones, board, rows, cols)
      : deriveDeployZones(board, rows, cols);
    const deployZonesCustom = hasCustomDeployZones;
    const workerTotal = UNIT_TYPE_ORDER.workers.reduce(function (sum, type) { return sum + unitCounts.workers[type]; }, 0)
      + customUnits.filter(function (u) { return u.side === 'workers'; }).reduce(function (sum, u) { return sum + u.count; }, 0);
    const policeTotal = UNIT_TYPE_ORDER.police.reduce(function (sum, type) { return sum + unitCounts.police[type]; }, 0)
      + customUnits.filter(function (u) { return u.side === 'police'; }).reduce(function (sum, u) { return sum + u.count; }, 0);
    if (workerTotal > deployZones.workers.length) throw new Error('工人方单位数量超过部署区容量（' + deployZones.workers.length + ' 格）。');
    if (policeTotal > deployZones.police.length) throw new Error('警察方单位数量超过部署区容量（' + deployZones.police.length + ' 格）。');
    const droneCharger = chargerPos ? { r: chargerPos.r, c: chargerPos.c } : null;
    return {
      id: raw.id || 'custom',
      name: raw.name || '自定义地图',
      description: raw.description || '',
      rows: rows,
      cols: cols,
      pressureMax: pressureMax,
      roundLimit: roundLimit,
      eventCardUses: eventCardUses,
      board: board,
      heights: heights,
      unitCounts: unitCounts,
      customUnits: customUnits,
      customEventCards: customEventCards,
      initialPositions: initialPositions,
      deployZones: deployZones,
      deployZonesCustom: deployZonesCustom,
      droneCharger: droneCharger
    };
  }

  function unitLabel(type, index, count) {
    if (type === 'info') {
      const letter = index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
      return '信息员 ' + letter;
    }
    if (type === 'worker') return '罢工工人 ' + (index + 1);
    if (type === 'organizer') return '组织者 ' + (index + 1);
    if (type === 'officer') return '警员 ' + (index + 1);
    const def = UNIT_TYPES[type];
    return def.label + (count > 1 ? ' ' + (index + 1) : '');
  }

  function buildRoster(scenario) {
    const units = [];
    Object.keys(UNIT_TYPE_ORDER).forEach(function (side) {
      UNIT_TYPE_ORDER[side].forEach(function (type) {
        const count = scenario.unitCounts[side][type] || 0;
        for (let i = 0; i < count; i++) {
          units.push({
            id: (side === 'workers' ? 'w-' : 'p-') + type + '-' + (i + 1),
            type: type,
            label: unitLabel(type, i, count),
            side: side,
            r: null,
            c: null
          });
        }
      });
    });
    (scenario.customUnits || []).forEach(function (def) {
      for (let i = 0; i < def.count; i++) {
        units.push({
          id: (def.side === 'workers' ? 'w-' : 'p-') + 'custom-' + def.id + '-' + (i + 1),
          type: def.baseType,
          label: def.name,
          side: def.side,
          customId: def.id,
          customDef: def,
          r: null,
          c: null
        });
      }
    });
    return units;
  }

  function autoPlaceUnits(units, scenario) {
    const used = { workers: new Set(), police: new Set() };
    const queues = {
      workers: Object.create(null),
      police: Object.create(null)
    };
    ['workers', 'police'].forEach(function (side) {
      ((scenario.initialPositions && scenario.initialPositions[side]) || []).forEach(function (pos) {
        if (!queues[side][pos.type]) queues[side][pos.type] = [];
        queues[side][pos.type].push({ r: pos.r, c: pos.c });
      });
    });
    units.forEach(function (unit) {
      const side = unit.side || UNIT_TYPES[unit.type].side;
      const queue = queues[side][unit.type];
      if (!queue || !queue.length) return;
      const spot = queue.shift();
      unit.r = spot.r;
      unit.c = spot.c;
      unit.placed = true;
      used[side].add(posKey(spot.r, spot.c));
    });

    const roleProfiles = {
      workers: {
        worker: { depth: 0.82, span: [0.05, 0.95] },
        organizer: { depth: 0.62, span: [0.25, 0.75], cover: true },
        info: { depth: 0.47, span: [0.20, 0.80], cover: true }
      },
      police: {
        officer: { depth: 0.80, span: [0.04, 0.96], road: true },
        water: { depth: 0.44, span: [0.35, 0.65], vehicle: true },
        engineer: { depth: 0.46, span: [0.50, 0.80], vehicle: true },
        jammer: { depth: 0.34, span: [0.20, 0.50], vehicle: true },
        drone: { depth: 0.22, span: [0.50, 0.50], charger: true }
      }
    };
    const typeOrder = {
      workers: ['organizer', 'info', 'worker'],
      police: ['officer', 'water', 'engineer', 'jammer', 'drone']
    };

    ['workers', 'police'].forEach(function (side) {
      const pending = units.filter(function (unit) {
        return !unit.placed && (unit.side || UNIT_TYPES[unit.type].side) === side;
      });
      if (!pending.length) return;
      const zone = scenario.deployZones[side] || [];
      const available = zone.filter(function (p) { return !used[side].has(posKey(p.r, p.c)); });
      if (available.length < pending.length) throw new Error('部署区没有足够的空格。');
      const rows = zone.map(function (p) { return p.r; });
      const cols = zone.map(function (p) { return p.c; });
      const minR = Math.min.apply(null, rows);
      const maxR = Math.max.apply(null, rows);
      const minC = Math.min.apply(null, cols);
      const maxC = Math.max.apply(null, cols);
      const rowSpan = Math.max(1, maxR - minR);
      const depthOf = function (p) {
        return side === 'workers' ? (p.r - minR) / rowSpan : (maxR - p.r) / rowSpan;
      };
      const placedNow = [];
      const workerAnchors = [];
      const grouped = [];
      typeOrder[side].forEach(function (type) {
        const group = pending.filter(function (unit) { return unit.type === type; });
        if (group.length) grouped.push({ type: type, units: group });
      });
      const extraTypes = [];
      pending.forEach(function (unit) {
        if (typeOrder[side].indexOf(unit.type) < 0 && extraTypes.indexOf(unit.type) < 0) extraTypes.push(unit.type);
      });
      extraTypes.forEach(function (type) {
        grouped.push({ type: type, units: pending.filter(function (unit) { return unit.type === type; }) });
      });

      grouped.forEach(function (group) {
        const profile = (roleProfiles[side] && roleProfiles[side][group.type])
          || { depth: 0.55, span: [0.20, 0.80] };
        const count = group.units.length;
        group.units.forEach(function (unit, index) {
          let targetCol = (minC + maxC) / 2;
          if (side === 'workers' && group.type === 'info' && workerAnchors.length) {
            targetCol = workerAnchors[index % workerAnchors.length];
          } else if (side === 'workers' && group.type === 'worker' && workerAnchors.length) {
            const team = index % workerAnchors.length;
            const within = Math.floor(index / workerAnchors.length);
            const offsets = [0, -1, 1, -2, 2, -3, 3];
            targetCol = workerAnchors[team] + offsets[within % offsets.length];
          } else if (profile.charger && scenario.droneCharger) {
            targetCol = scenario.droneCharger.c;
          } else if (profile.span) {
            const left = minC + (maxC - minC) * profile.span[0];
            const right = minC + (maxC - minC) * profile.span[1];
            targetCol = count <= 1 ? (left + right) / 2 : left + (right - left) * (index / (count - 1));
          }
          targetCol = Math.max(minC, Math.min(maxC, targetCol));
          let best = null;
          let bestScore = -Infinity;
          available.forEach(function (p) {
            if (used[side].has(posKey(p.r, p.c))) return;
            const terrainId = scenario.board[p.r] ? scenario.board[p.r][p.c] : null;
            const terrain = TERRAIN[terrainId] || {};
            let score = -Math.abs(depthOf(p) - profile.depth) * 100;
            score -= Math.abs(p.c - targetCol) * 6;
            if (profile.cover && terrain.stealth) score += 8;
            if (profile.road && (terrainId === 'road' || terrainId === 'concrete')) score += 4;
            if (profile.vehicle) {
              if (terrainId === 'road' || terrainId === 'concrete') score += 8;
              if (terrainId === 'bush' || terrainId === 'forest' || terrainId === 'house') score -= 18;
            }
            if (profile.charger && scenario.droneCharger) {
              score -= hexDistance(p, scenario.droneCharger) * 5;
              if (terrainId === 'charger') score += 30;
            }
            if (side === 'police' && unit.type !== 'drone' && terrainId === 'charger') score -= 6;
            if (!best || score > bestScore) {
              best = p;
              bestScore = score;
            }
          });
          if (!best) throw new Error('部署区没有足够的空格。');
          used[side].add(posKey(best.r, best.c));
          unit.r = best.r;
          unit.c = best.c;
          unit.placed = true;
          placedNow.push(best);
          if (side === 'workers' && group.type === 'organizer') workerAnchors.push(best.c);
        });
      });
    });
    return units;
  }

  function oppositeSide(side) {
    return side === 'workers' ? 'police' : 'workers';
  }

  function aiEnemyScore(side, unit) {
    if (side === 'police') {
      if (unit.type === 'organizer') return 130;
      if (unit.type === 'info') return 90;
      if (unit.type === 'worker') return 50;
      return 60;
    }
    if (unit.type === 'water') return 100;
    if (unit.type === 'jammer') return 90;
    if (unit.type === 'engineer') return 80;
    if (unit.type === 'officer') return 60;
    if (unit.type === 'drone') return 40;
    return 55;
  }

  function aiBestEnemy(state, side) {
    const enemies = state.units.filter(function (u) {
      return u.alive && u.placed && u.side !== side;
    });
    let best = null;
    let bestScore = -Infinity;
    enemies.forEach(function (u) {
      const score = aiEnemyScore(side, u) + (u.maxSta - u.sta) * 4 + (u.sta <= 0 ? 20 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = u;
      }
    });
    return best;
  }

  function aiAttackTarget(state, unit, bonusFn) {
    const targets = getAttackTargets(state, unit.id);
    let best = null;
    let bestScore = -Infinity;
    targets.forEach(function (t) {
      const preview = previewAttack(state, unit.id, t.id);
      let score = aiEnemyScore(unit.side, t) + (t.maxSta - t.sta) * 5 + (t.sta <= 1 ? 35 : 0);
      if (preview.ok) {
        score += preview.damage * 18;
        if (preview.capture) score += 140;
        if (preview.willExhaust) score += 30;
      }
      if (bonusFn) score += bonusFn(t, preview) || 0;
      if (score > bestScore) {
        bestScore = score;
        best = t;
      }
    });
    return best;
  }

  function aiAttack(state, unit, bonusFn) {
    const target = aiAttackTarget(state, unit, bonusFn);
    if (!target) return false;
    const res = performAttack(state, unit.id, target.id);
    if (!res.ok) return false;
    if (res.needsPush && res.pushOptions && res.pushOptions.length) {
      choosePush(state, res.pushOptions[0].r, res.pushOptions[0].c);
    }
    return true;
  }

  function aiReachableKeys(state, unit) {
    return Object.keys(getReachable(state, unit.id));
  }

  function aiMoveToward(state, unit, target) {
    const reach = getReachable(state, unit.id);
    let best = null;
    let bestDistance = hexDistance(unit, target);
    Object.keys(reach).forEach(function (key) {
      const parts = key.split(',');
      const pos = { r: Number(parts[0]), c: Number(parts[1]) };
      if (pos.r === unit.r && pos.c === unit.c) return;
      const distance = hexDistance(pos, target);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = pos;
      }
    });
    if (!best) return false;
    return moveUnit(state, unit.id, best.r, best.c).ok;
  }

  function aiMoveToBest(state, unit, scoreFn, minGain) {
    const reach = getReachable(state, unit.id);
    let bestPos = null;
    const currentScore = scoreFn({ r: unit.r, c: unit.c });
    let bestScore = currentScore;
    const threshold = currentScore + (minGain || 0);
    Object.keys(reach).forEach(function (key) {
      const parts = key.split(',');
      const pos = { r: Number(parts[0]), c: Number(parts[1]) };
      if (pos.r === unit.r && pos.c === unit.c) return;
      const score = scoreFn(pos);
      if (score > bestScore && score > threshold) {
        bestScore = score;
        bestPos = pos;
      }
    });
    if (!bestPos) return false;
    return moveUnit(state, unit.id, bestPos.r, bestPos.c).ok;
  }

  function aiBreach(state, engineer) {
    const options = getBreachOptions(state, engineer.id).filter(function (p) {
      return !getTerrain(state, p.r, p.c).charger;
    });
    if (!options.length) return false;
    let best = null;
    let bestScore = -Infinity;
    options.forEach(function (p) {
      const t = getTerrain(state, p.r, p.c);
      let score = 0;
      if (t.name === '卷帘门') score = 30;
      else if (t.name === '铁丝网') score = 20;
      else score = 10;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    });
    return !!best && performBreach(state, engineer.id, best.r, best.c).ok;
  }

  function aiNearestBreachable(state, unit) {
    let best = null;
    let bestScore = Infinity;
    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const terrain = getTerrain(state, r, c);
        if (!terrain || !terrain.breachTo || terrain.charger) continue;
        const distance = hexDistance(unit, { r: r, c: c });
        let priority = 0;
        if (terrain.name === '卷帘门') priority = -2;
        else if (terrain.name === '铁丝网') priority = -1;
        const score = distance * 10 + priority;
        if (score < bestScore) {
          bestScore = score;
          best = { r: r, c: c };
        }
      }
    }
    return best;
  }

  function aiProtectedAllies(state, side) {
    return state.units.filter(function (u) {
      return u.alive && u.placed && u.side === side &&
        (u.type === 'organizer' || u.type === 'info');
    });
  }

  function aiNearestThreat(state, side, target) {
    let best = null;
    let bestDistance = Infinity;
    state.units.forEach(function (u) {
      if (!u.alive || !u.placed || u.side === side) return;
      const d = hexDistance(u, target);
      if (d < bestDistance) {
        bestDistance = d;
        best = u;
      }
    });
    return { unit: best, distance: bestDistance };
  }

  function aiLeaderPositionScore(state, unit, pos) {
    const isInfo = unit.type === 'info';
    let score = 0;

    if (isInfo) {
      let jammed = false;
      state.units.forEach(function (u) {
        if (u.alive && u.placed && u.type === 'jammer' && u.side !== unit.side &&
          hexDistance(u, pos) <= JAM_RADIUS) {
          jammed = true;
        }
      });
      score += jammed ? -900 : 420;
    }

    let nearestEnemy = null;
    let nearestEnemyDistance = 99;
    let nearestWorkerDistance = 99;
    let adjacentWorkers = 0;
    let nearWorkers = 0;
    let nearestOrganizerDistance = 99;
    state.units.forEach(function (u) {
      if (!u.alive || !u.placed || u.id === unit.id) return;
      const d = hexDistance(u, pos);
      if (u.side !== unit.side) {
        if (d < nearestEnemyDistance) {
          nearestEnemyDistance = d;
          nearestEnemy = u;
        }
      } else if (u.type === 'worker') {
        if (d < nearestWorkerDistance) nearestWorkerDistance = d;
        if (d === 1) adjacentWorkers++;
        if (d <= 2) nearWorkers++;
      } else if (isInfo && u.type === 'organizer' && d < nearestOrganizerDistance) {
        nearestOrganizerDistance = d;
      }
    });

    score += Math.min(adjacentWorkers, 2) * 120;
    score += Math.min(nearWorkers, 3) * 35;
    if (nearestWorkerDistance <= 2) score += 50;
    if (isInfo) {
      if (nearestOrganizerDistance <= 2) score += 90;
      else score -= Math.min(nearestOrganizerDistance - 2, 6) * 8;
    } else {
      score += Math.min(nearWorkers, 4) * 18;
    }

    if (nearestEnemy) {
      let screenBonus = 0;
      state.units.forEach(function (w) {
        if (!w.alive || !w.placed || w.side !== unit.side || w.type !== 'worker') return;
        if (hexDistance(w, pos) <= 2 && hexDistance(w, nearestEnemy) < nearestEnemyDistance) {
          screenBonus = Math.max(screenBonus, 85);
        }
      });
      score += screenBonus;
      if (nearestEnemyDistance <= 1) score -= 520;
      else if (nearestEnemyDistance <= 2) score -= 230;
      else if (nearestEnemyDistance <= 3) score -= 90;
      else if (nearestEnemyDistance <= 4) score -= 30;
    }

    state.units.forEach(function (e) {
      if (!e.alive || !e.placed || e.side === unit.side || e.type !== 'water') return;
      const d = hexDistance(e, pos);
      if (d <= e.range && hasLineOfSight(state, e, pos)) score -= 280;
      else if (d <= 6 && !hasLineOfSight(state, e, pos)) score += 45;
    });

    let coverTiles = 0;
    neighbors(state, pos.r, pos.c).forEach(function (p) {
      const t = getTerrain(state, p.r, p.c);
      if (t && !t.passable) coverTiles++;
    });
    score += Math.min(coverTiles, 2) * 14;
    return score;
  }

  function aiLeaderMove(state, unit, minGain) {
    return aiMoveToBest(state, unit, function (pos) {
      return aiLeaderPositionScore(state, unit, pos);
    }, minGain);
  }

  function aiInfoActivate(state, unit) {
    if (isJammed(state, unit)) {
      const reachable = getReachable(state, unit.id);
      const positions = Object.keys(reachable).map(function (key) {
        const parts = key.split(',');
        return { r: Number(parts[0]), c: Number(parts[1]) };
      });
      const safePositions = positions.filter(function (pos) {
        return !isPositionJammed(state, pos);
      });
      if (safePositions.length) {
        let best = null;
        let bestScore = -Infinity;
        safePositions.forEach(function (pos) {
          const score = aiLeaderPositionScore(state, unit, pos);
          if (score > bestScore) {
            bestScore = score;
            best = pos;
          }
        });
        if (best && (best.r !== unit.r || best.c !== unit.c)) {
          moveUnit(state, unit.id, best.r, best.c);
        }
        return aiAttack(state, unit);
      }

      if (canBoost(state, unit.id)) {
        const originalBoost = unit.boostUsed;
        unit.boostUsed = true;
        const boostedReach = getReachable(state, unit.id);
        unit.boostUsed = originalBoost;
        const boostedSafe = Object.keys(boostedReach).map(function (key) {
          const parts = key.split(',');
          return { r: Number(parts[0]), c: Number(parts[1]) };
        }).filter(function (pos) {
          return !isPositionJammed(state, pos);
        });
        if (boostedSafe.length) {
          const boosted = forceMarch(state, unit.id);
          if (boosted.ok) {
            let best = null;
            let bestScore = -Infinity;
            boostedSafe.forEach(function (pos) {
              const score = aiLeaderPositionScore(state, unit, pos);
              if (score > bestScore) {
                bestScore = score;
                best = pos;
              }
            });
            if (best && (best.r !== unit.r || best.c !== unit.c)) {
              moveUnit(state, unit.id, best.r, best.c);
            }
            return aiAttack(state, unit);
          }
        }
      }

      let best = null;
      let bestScore = -Infinity;
      positions.forEach(function (pos) {
        const jammerDistance = minJammerDistance(state, pos);
        const score = jammerDistance * 100 + aiLeaderPositionScore(state, unit, pos);
        if (score > bestScore) {
          bestScore = score;
          best = pos;
        }
      });
      if (best && (best.r !== unit.r || best.c !== unit.c) && minJammerDistance(state, best) > minJammerDistance(state, unit)) {
        moveUnit(state, unit.id, best.r, best.c);
      }
      return aiAttack(state, unit);
    }
    aiLeaderMove(state, unit, 95);
    return aiAttack(state, unit);
  }

  function aiWorkerTargetBonus(state, unit) {
    const allies = aiProtectedAllies(state, unit.side);
    return function (target) {
      let bonus = 0;
      allies.forEach(function (ally) {
        const d = hexDistance(target, ally);
        if (d <= 3) bonus += (4 - d) * 40;
        if (ally.type === 'info' && target.type === 'jammer') {
          if (isJammed(state, ally)) bonus += 260;
          else if (d <= JAM_RADIUS + 2) bonus += 120;
        }
      });
      return bonus;
    };
  }

  function aiWorkerGuardCount(state, unit, ally) {
    return state.units.filter(function (u) {
      return u.alive && u.placed && u.id !== unit.id && u.side === unit.side &&
        u.type === 'worker' && hexDistance(u, ally) <= 1;
    }).length;
  }

  function aiAllyHasProtection(state, ally) {
    return neighbors(state, ally.r, ally.c).some(function (p) {
      if (getTerrainId(state, p.r, p.c) === 'barricade') return true;
      return state.builds.some(function (b) { return b.r === p.r && b.c === p.c; });
    });
  }

  function aiBuildStrategicSiteValue(state, pos, protectedAllies) {
    const terrain = getTerrainId(state, pos.r, pos.c);
    let score = 0;
    if (terrain === 'road' || terrain === 'concrete') score += 15;
    if (terrain === 'grass') score -= 5;

    const around = neighbors(state, pos.r, pos.c);
    const fenceAdjacent = around.some(function (p) {
      const id = getTerrainId(state, p.r, p.c);
      return id === 'gate' || id === 'gap' || id === 'shutter' || id === 'wire' || id === 'barricade';
    });
    if (fenceAdjacent) score += 60;

    const passableNeighbors = around.filter(function (p) {
      return isPassableTerrain(state, p.r, p.c);
    }).length;
    if (passableNeighbors <= 2) score += 45;
    else if (passableNeighbors === 3) score += 25;

    protectedAllies.forEach(function (ally) {
      const threat = aiNearestThreat(state, 'workers', ally);
      if (!threat.unit) return;
      const distanceToAlly = hexDistance(pos, ally);
      const distanceToThreat = hexDistance(pos, threat.unit);
      const allyThreatDistance = hexDistance(ally, threat.unit);
      if (distanceToAlly <= 4 && distanceToThreat < allyThreatDistance && distanceToThreat < distanceToAlly) {
        score += 40;
      }
    });
    return score;
  }

  function aiWorkerBuild(state, unit, ward, threat) {
    if (!ward) return false;
    const protectedAllies = aiProtectedAllies(state, unit.side);
    const wardHasProtection = aiAllyHasProtection(state, ward);
    const options = getBuildOptions(state, unit.id);
    if (!options.length) return false;
    let best = null;
    let bestScore = -Infinity;
    options.forEach(function (p) {
      const terrain = getTerrainId(state, p.r, p.c);
      const dWard = hexDistance(p, ward);
      let score = 0;
      if (dWard === 1) score += 50;
      else if (dWard === 2) score += 10;
      else score -= 20;
      if (!wardHasProtection && dWard === 1) score += 30;
      if (threat && threat.unit) {
        const dThreat = hexDistance(p, threat.unit);
        const wardThreat = hexDistance(ward, threat.unit);
        if (dThreat < wardThreat) score += 45;
        score -= Math.min(dThreat, 4) * 3;
      }
      const coversProtectedAlly = protectedAllies.some(function (ally) {
        return hexDistance(p, ally) <= 1 && aiAllyHasProtection(state, ally);
      });
      if (coversProtectedAlly) score -= 180;
      score += aiBuildStrategicSiteValue(state, p, protectedAllies);
      if (terrain === 'road' || terrain === 'concrete') score += 15;
      if (terrain === 'grass') score -= 5;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    });
    if (!best || bestScore < 80) return false;
    return startBuild(state, unit.id, best.r, best.c).ok;
  }

  function aiWorkerDismantle(state, unit, allies) {
    const options = getDismantleOptions(state, unit.id).filter(function (p) {
      return getTerrainId(state, p.r, p.c) === 'barricade';
    });
    if (!options.length) return false;
    let best = null;
    let bestScore = -Infinity;
    options.forEach(function (pos) {
      if (allies.some(function (ally) { return hexDistance(pos, ally) <= 1; })) return;
      let nearest = null;
      let nearestDistance = Infinity;
      state.units.forEach(function (enemy) {
        if (!enemy.alive || !enemy.placed || enemy.side === 'workers' || enemy.airborne) return;
        const d = hexDistance(pos, enemy);
        if (d < nearestDistance) {
          nearestDistance = d;
          nearest = enemy;
        }
      });
      if (!nearest || nearestDistance > 4) return;
      let score = (5 - nearestDistance) * 20;
      if (nearest.type === 'jammer') {
        const threatenedInfo = allies.some(function (ally) {
          return ally.type === 'info' && (isJammed(state, ally) || hexDistance(ally, nearest) <= JAM_RADIUS + 2);
        });
        if (threatenedInfo) score += 80;
      }
      if (hexDistance(pos, nearest) < hexDistance(unit, nearest)) score += 15;
      if (score > bestScore) {
        bestScore = score;
        best = pos;
      }
    });
    if (!best || bestScore < 40) return false;
    return performDismantle(state, unit.id, best.r, best.c).ok;
  }

  function aiWorkerActivate(state, unit) {
    const allies = aiProtectedAllies(state, unit.side);
    const bonusFn = aiWorkerTargetBonus(state, unit);
    if (!allies.length) {
      if (aiAttack(state, unit, bonusFn)) return true;
      const target = aiBestEnemy(state, unit.side);
      if (!target) return false;
      aiMoveToward(state, unit, target);
      return aiAttack(state, unit, bonusFn);
    }

    if (aiAttack(state, unit, bonusFn)) return true;
    if (aiWorkerDismantle(state, unit, allies)) return true;

    const jammerThreats = state.units.filter(function (j) {
      if (!j.alive || !j.placed || j.type !== 'jammer' || j.side === unit.side) return false;
      return allies.some(function (ally) {
        if (ally.type !== 'info') return false;
        return isJammed(state, ally) || hexDistance(j, ally) <= JAM_RADIUS + 2;
      });
    });
    if (jammerThreats.length) {
      let nearestJammer = null;
      let nearestJammerDistance = Infinity;
      jammerThreats.forEach(function (j) {
        const d = hexDistance(unit, j);
        if (d < nearestJammerDistance) {
          nearestJammerDistance = d;
          nearestJammer = j;
        }
      });
      if (nearestJammer && nearestJammerDistance <= 7) {
        const closerWorkers = state.units.filter(function (w) {
          return w.alive && w.placed && w.id !== unit.id && w.side === unit.side && w.type === 'worker' &&
            hexDistance(w, nearestJammer) < nearestJammerDistance;
        }).length;
        if (closerWorkers < 2) {
          const moved = aiMoveToward(state, unit, nearestJammer);
          if (aiAttack(state, unit, bonusFn)) return true;
          if (moved) return true;
        }
      }
    }

    let ward = null;
    let threatForWard = null;
    let bestWardScore = -Infinity;
    allies.forEach(function (ally) {
      const threat = aiNearestThreat(state, unit.side, ally);
      const ownDistance = hexDistance(unit, ally);
      const guards = aiWorkerGuardCount(state, unit, ally);
      let score = -ownDistance * 14 - threat.distance * 8;
      if (ally.type === 'organizer') score += 45;
      if (ally.type === 'info') score += 42;
      if (guards === 0) score += 180;
      else if (guards === 1) score += 70;
      else score -= 320;
      if (ally.type === 'info' && isJammed(state, ally)) score += 160;
      if (score > bestWardScore) {
        bestWardScore = score;
        ward = ally;
        threatForWard = threat;
      }
    });

    const scoreFn = function (pos) {
      const dWard = hexDistance(pos, ward);
      let score = 0;
      if (dWard === 1) score += 210;
      else if (dWard === 2) score += 115;
      else score -= dWard * 18;

      if (threatForWard && threatForWard.unit) {
        const dThreat = hexDistance(pos, threatForWard.unit);
        score -= dThreat * 10;
        if (dThreat < threatForWard.distance) score += 45;
        if (dThreat === 1) score += 45;
        if (ward.type === 'info' && isJammed(state, ward) && threatForWard.unit.type === 'jammer') {
          score += 40;
        }
      }
      return score;
    };

    aiMoveToBest(state, unit, scoreFn, 0);
    if (aiAttack(state, unit, bonusFn)) return true;
    return aiWorkerBuild(state, unit, ward, threatForWard);
  }

  function aiActivateUnit(state, unit) {
    const err = activationError(state, unit);
    if (err) return false;

    if (unit.type === 'engineer') {
      if (aiBreach(state, unit)) return true;
      const target = aiNearestBreachable(state, unit);
      if (!target) return false;
      aiMoveToward(state, unit, target);
      return aiBreach(state, unit);
    }

    if (unit.type === 'jammer') {
      const target = aiBestEnemy(state, unit.side);
      if (!target) return false;
      aiMoveToBest(state, unit, function (pos) {
        let score = 0;
        state.units.forEach(function (u) {
          if (u.alive && u.placed && u.type === 'info' && u.side !== unit.side && hexDistance(pos, u) <= JAM_RADIUS) score += 100;
        });
        score -= hexDistance(pos, target) * 2;
        return score;
      });
      return true;
    }

    if (unit.type === 'drone') {
      const target = aiBestEnemy(state, unit.side);
      if (!target) return false;
      aiMoveToBest(state, unit, function (pos) {
        let score = 0;
        state.units.forEach(function (u) {
          if (!u.alive || !u.placed || u.side === unit.side) return;
          if (hexDistance(pos, u) <= unit.vision) score += aiEnemyScore(unit.side, u);
          if (u.r === pos.r && u.c === pos.c && !u.airborne) score -= 80;
        });
        return score - hexDistance(pos, target) * 2;
      });
      return true;
    }

    if (unit.type === 'organizer') {
      const networkBefore = getBalanceNetwork(state, unit.id);
      const maxBefore = networkBefore.reduce(function (sum, u) { return sum + u.maxSta; }, 0);
      const currentBefore = networkBefore.reduce(function (sum, u) { return sum + u.sta; }, 0);
      const hasDeficit = networkBefore.length >= 2 && currentBefore < maxBefore;
      const threat = aiNearestThreat(state, unit.side, unit);
      const guarded = state.units.some(function (w) {
        return w.alive && w.placed && w.side === unit.side && w.type === 'worker' &&
          hexDistance(w, unit) <= 1;
      });
      const inDanger = threat.distance <= 3 || !guarded;
      if (!hasDeficit || inDanger) {
        aiLeaderMove(state, unit, hasDeficit ? 0 : 110);
      }

      const network = getBalanceNetwork(state, unit.id);
      if (network.length >= 2) {
        const max = network.reduce(function (sum, u) { return sum + u.maxSta; }, 0);
        const current = network.reduce(function (sum, u) { return sum + u.sta; }, 0);
        if (current < max) {
          return performBalance(state, unit.id).ok;
        }
      }
      if (aiAttack(state, unit)) return true;
      return false;
    }

    if (unit.type === 'water') {
      if (aiAttack(state, unit)) return true;
      const target = aiBestEnemy(state, unit.side);
      if (!target) return false;
      const reach = getReachable(state, unit.id);
      let best = null;
      let bestScore = -Infinity;
      Object.keys(reach).forEach(function (key) {
        const parts = key.split(',');
        const pos = { r: Number(parts[0]), c: Number(parts[1]) };
        const distance = hexDistance(pos, target);
        if (distance < 1 || distance > 3) return;
        if (!hasLineOfSight(state, pos, target)) return;
        const score = 1000 - distance * 5 + aiEnemyScore(unit.side, target);
        if (score > bestScore) {
          bestScore = score;
          best = pos;
        }
      });
      if (best) moveUnit(state, unit.id, best.r, best.c);
      else aiMoveToward(state, unit, target);
      return aiAttack(state, unit);
    }

    if (unit.type === 'info') {
      return aiInfoActivate(state, unit);
    }

    if (unit.type === 'worker') {
      return aiWorkerActivate(state, unit);
    }

    if (aiAttack(state, unit)) return true;

    if (unit.type === 'officer') {
      const dismantles = getDismantleOptions(state, unit.id);
      if (dismantles.length) {
        return performDismantle(state, unit.id, dismantles[0].r, dismantles[0].c).ok;
      }
    }

    const target = aiBestEnemy(state, unit.side);
    if (!target) return false;
    if (unit.type === 'officer') {
      aiMoveToward(state, unit, target);
      return aiAttack(state, unit);
    }
    return false;
  }

  function aiUnitStepPriority(state, unit) {
    if (unit.type === 'info' && isJammed(state, unit)) return 0;
    if (unit.type === 'info') return 1;
    if (unit.type === 'organizer') return 2;
    return 3;
  }

  function aiEventCardChoice(state) {
    if (state.stage !== 'play') return null;
    const side = state.phase;
    if (canUseEventCard(state, side)) return null;
    if (side === 'police') {
      const threshold = Math.max(3, state.pressureMax - 4);
      if (state.pressureStarted && state.pressure >= threshold) return { side: side };
      return null;
    }
    const network = getEventNetworkUnits(state);
    let deficit = 0;
    let leaderHurt = false;
    network.forEach(function (u) {
      const missing = u.maxSta - u.sta;
      if (missing <= 0) return;
      deficit += missing;
      if (u.type === 'organizer' || u.type === 'info') leaderHurt = true;
    });
    if (deficit >= 2 || leaderHurt) return { side: side };
    return null;
  }

  function aiNextStep(state) {
    if (!state || state.status !== 'playing') return { ok: false, message: '对局已经结束。' };

    if (state.stage === 'deploy') {
      const remaining = state.units.filter(function (u) {
        return u.alive && u.side === state.phase && !u.placed && isAIControlledUnit(state, u);
      });
      if (remaining.length) {
        const unit = remaining[0];
        const options = getDeploymentOptions(state, unit.id);
        if (!options.length) return { ok: false, message: '部署区没有足够的空格。' };
        const deployed = deployUnit(state, unit.id, options[0].r, options[0].c);
        if (!deployed.ok) return deployed;
        return { ok: true, stepType: 'deploy', unitId: unit.id, action: 'deploy' };
      }
      if (hasHumanSeatOnSide(state, state.phase)) {
        return { ok: true, stepType: 'wait', waiting: true };
      }
      const end = endDeployment(state);
      return end.ok ? { ok: true, stepType: 'endDeployment', phase: end.phase, stage: end.stage } : end;
    }

    if (state.pendingPush) {
      const attacker = getUnit(state, state.pendingPush.attackerId);
      if (attacker && !isAIControlledUnit(state, attacker)) {
        return { ok: true, stepType: 'wait', waiting: true };
      }
      const option = state.pendingPush.options[0];
      const pushed = choosePush(state, option.r, option.c);
      return pushed.ok ? { ok: true, stepType: 'push' } : pushed;
    }

    const side = state.phase;
    const cardChoice = hasHumanSeatOnSide(state, side) ? null : aiEventCardChoice(state);
    if (cardChoice) {
      const used = useEventCard(state, cardChoice.side);
      if (used.ok) {
        return {
          ok: true,
          stepType: 'event',
          side: cardChoice.side,
          card: used.card,
          cardName: used.name,
          uses: used.uses
        };
      }
    }
    const eligibleUnits = state.units.filter(function (u) {
      return u.alive && u.placed && u.side === side && isAIControlledUnit(state, u) && activationError(state, u) === null;
    });
    eligibleUnits.sort(function (a, b) {
      return aiUnitStepPriority(state, a) - aiUnitStepPriority(state, b);
    });
    const eligible = eligibleUnits[0];
    if (!eligible) {
      if (hasHumanSeatOnSide(state, side)) {
        return { ok: true, stepType: 'wait', waiting: true };
      }
      const end = endPhase(state);
      if (!end.ok) return end;
      return { ok: true, stepType: 'endPhase', ended: !!end.ended };
    }

    const acted = aiActivateUnit(state, eligible);
    if (state.status !== 'playing') {
      return { ok: true, stepType: 'unit', unitId: eligible.id, action: acted ? 'action' : 'none', ended: true };
    }
    if (state.pendingPush && state.pendingPush.options.length) {
      const option = state.pendingPush.options[0];
      choosePush(state, option.r, option.c);
    }
    if (!eligible.activated) endActivation(state, eligible.id);
    return { ok: true, stepType: 'unit', unitId: eligible.id, action: acted ? 'action' : 'none' };
  }

  function aiTakeTurn(state) {
    if (!state || state.status !== 'playing') return { ok: false, message: '对局已经结束。' };
    const side = state.phase;
    let guard = 0;
    while (state.status === 'playing' && state.phase === side && guard < 500) {
      guard++;
      const step = aiNextStep(state);
      if (!step.ok) return step;
      if (step.waiting) return { ok: true, waiting: true };
    }
    if (state.status !== 'playing') return { ok: true, ended: true };
    return { ok: true };
  }

  function otherSide(side) {
    return side === 'workers' ? 'police' : (side === 'police' ? 'workers' : null);
  }

  function actorLogSides(state, actor, extraUnits) {
    if (!actor) return null;
    const sides = [actor.side];
    const other = otherSide(actor.side);
    const visibleUnits = [actor].concat(extraUnits || []);
    if (other && visibleUnits.every(function (u) {
      return !u || u.side === other || isUnitVisibleToSide(state, u, other);
    })) {
      sides.push(other);
    }
    return sides;
  }

  function addLog(state, text, kind, sides) {
    if (!state) return;
    const entry = {
      id: nextLogId++,
      round: state.round,
      phase: state.phase,
      stage: state.stage || 'play',
      kind: kind || 'info',
      text: text
    };
    if (Array.isArray(sides) && sides.length) entry.sides = sides.slice();
    state.log.push(entry);
  }

  function emitEffect(state, effect) {
    if (!state || !effect) return null;
    state.fxSeq = (state.fxSeq || 0) + 1;
    effect.id = state.fxSeq;
    effect.round = state.round;
    effect.phase = state.phase;
    effect.stage = state.stage || 'play';
    if (!state.effects) state.effects = [];
    state.effects.push(effect);
    if (state.effects.length > 80) state.effects.splice(0, state.effects.length - 80);
    return effect;
  }

  function effectsSince(state, sequence) {
    if (!state || !state.effects) return [];
    return state.effects.filter(function (effect) { return effect.id > sequence; });
  }

  function getUnit(state, unitId) {
    return state.units.find(function (u) { return u.id === unitId; }) || null;
  }

  function unitAt(state, r, c) {
    return state.units.find(function (u) {
      return u.alive && !u.airborne && u.r === r && u.c === c;
    }) || null;
  }

  function airUnitAt(state, r, c) {
    return state.units.find(function (u) {
      return u.alive && u.airborne && u.r === r && u.c === c;
    }) || null;
  }

  function getTerrain(state, r, c) {
    if (!inBounds(state, r, c)) return null;
    return TERRAIN[state.board[r][c]] || null;
  }

  function getTerrainId(state, r, c) {
    if (!inBounds(state, r, c)) return null;
    return state.board[r][c];
  }

  function isPassableTerrain(state, r, c) {
    const t = getTerrain(state, r, c);
    return !!t && t.passable;
  }

  function heightAt(state, r, c) {
    if (!inBounds(state, r, c)) return 0;
    if (!state.heights || !Array.isArray(state.heights[r])) return 0;
    const value = Number(state.heights[r][c]);
    return Number.isFinite(value) ? Math.max(0, Math.min(MAX_HEIGHT, Math.floor(value))) : 0;
  }

  function isMeleeUnit(unit) {
    return !!unit && !unit.airborne && unit.attack > 0 && unit.range === 1;
  }

  function climbStaminaCost(unit, fromHeight, toHeight) {
    if (!unit || unit.airborne) return 0;
    const diff = toHeight - fromHeight;
    if (diff < 2) return 0;
    if (diff >= 3) return Infinity;
    if (unit.type === 'water' || unit.type === 'engineer') return Infinity;
    return isMeleeUnit(unit) ? 1 : 0;
  }

  function heightAttackCost(state, unit, target) {
    if (!unit || !target || target.airborne || unit.type === 'water') return 0;
    const diff = heightAt(state, target.r, target.c) - heightAt(state, unit.r, unit.c);
    if (diff >= 3) return Infinity;
    if (diff >= 2 && isMeleeUnit(unit)) return 1;
    return 0;
  }

  function terrainStealthBonus(state, unit) {
    if (!unit || unit.airborne) return 0;
    const t = getTerrain(state, unit.r, unit.c);
    return t && t.stealth ? t.stealth : 0;
  }

  function unitStealth(state, unit) {
    return (unit && Number(unit.stealth) || 0) + terrainStealthBonus(state, unit);
  }

  function effectiveObservation(observer, distance) {
    if (!observer) return 0;
    return Math.max(0, (Number(observer.obs) || 0) - Math.max(0, distance - 1));
  }

  function visionRangeFor(state, observer, targetHeight, targetAirborne) {
    if (!observer) return 0;
    if (observer.airborne || targetAirborne) return Number(observer.vision) || 0;
    const bonus = Math.max(0, heightAt(state, observer.r, observer.c) - (Number(targetHeight) || 0));
    return (Number(observer.vision) || 0) + bonus;
  }

  function createEventCardState(uses) {
    const maxUses = Number.isFinite(uses) ? Math.max(0, Math.floor(uses)) : EVENT_CARD_USES;
    return {
      police: { uses: maxUses, maxUses: maxUses, lastUsedKey: '' },
      workers: { uses: maxUses, maxUses: maxUses, lastUsedKey: '' }
    };
  }

  function ensureEventCards(state) {
    if (!state) return null;
    if (!state.eventCards || !state.eventCards.police || !state.eventCards.workers) {
      const uses = Number.isFinite(state.eventCardUses) ? state.eventCardUses : EVENT_CARD_USES;
      state.eventCards = createEventCardState(uses);
    }
    ['police', 'workers'].forEach(function (side) {
      const card = state.eventCards[side];
      if (!Number.isFinite(card.uses)) card.uses = EVENT_CARD_USES;
      if (!Number.isFinite(card.maxUses)) card.maxUses = EVENT_CARD_USES;
      if (typeof card.lastUsedKey !== 'string') card.lastUsedKey = '';
    });
    if (!Number.isFinite(state.eventCardUses)) {
      state.eventCardUses = Math.max(state.eventCards.police.maxUses, state.eventCards.workers.maxUses);
    }
    return state.eventCards;
  }

  function eventPhaseKey(state) {
    return state.round + ':' + state.phase;
  }

  function getEventNetworkUnits(state) {
    const byId = new Map();
    state.units.forEach(function (u) {
      if (!u.alive || !u.placed || u.type !== 'organizer') return;
      getBalanceNetwork(state, u.id).forEach(function (member) {
        byId.set(member.id, member);
      });
    });
    return state.units.filter(function (u) { return byId.has(u.id); });
  }

  function createPlayerEventCardState(cards, players) {
    const result = {};
    (cards || []).forEach(function (card) {
      const owner = (players || [])[card.ownerPlayer - 1];
      if (!owner) return;
      if (!result[owner.id]) result[owner.id] = [];
      result[owner.id].push({
        cardId: card.id,
        name: card.name,
        icon: card.icon,
        effect: card.effect,
        amount: card.amount,
        ownerPlayer: card.ownerPlayer,
        desc: card.desc,
        uses: card.uses,
        maxUses: card.uses,
        lastUsedKey: ''
      });
    });
    return result;
  }

  function ensurePlayerEventCards(state) {
    if (!state) return {};
    if (!state.playerEventCards) {
      state.playerEventCards = createPlayerEventCardState(state.customEventCards || [], state.players || []);
    }
    Object.keys(state.playerEventCards).forEach(function (playerId) {
      (state.playerEventCards[playerId] || []).forEach(function (card) {
        if (!Number.isFinite(card.uses)) card.uses = card.maxUses || 0;
        if (!Number.isFinite(card.maxUses)) card.maxUses = card.uses;
        if (typeof card.lastUsedKey !== 'string') card.lastUsedKey = '';
      });
    });
    return state.playerEventCards;
  }

  function getPlayerEventCardFor(state, playerId, cardId) {
    const cards = ensurePlayerEventCards(state);
    return (cards[playerId] || []).find(function (card) { return card.cardId === cardId; }) || null;
  }

  function canUsePlayerEventCard(state, playerId, cardId) {
    if (!state || state.status !== 'playing') return '对局已经结束。';
    if (state.stage !== 'play') return '部署阶段不能使用事件卡。';
    if (state.pendingPush) return '请先完成击退选择。';
    const player = (state.players || []).find(function (p) { return p.id === playerId; });
    if (!player) return '找不到这张事件卡的玩家。';
    if (state.phase !== player.side) return '只能在该玩家的阵营阶段使用。';
    const card = getPlayerEventCardFor(state, playerId, cardId);
    if (!card) return '没有这张事件卡。';
    if (card.uses <= 0) return '本局次数已经用完。';
    if (card.lastUsedKey === eventPhaseKey(state)) return '本回合已经使用过这张事件卡。';
    if (card.effect === 'pressure' && state.pressure <= 0) return '当前没有可降低的舆论压力。';
    if (card.effect === 'pressure_up' && state.pressure >= state.pressureMax) return '舆论压力已经达到上限。';
    if (card.effect === 'heal_network') {
      const network = getEventNetworkUnits(state);
      if (!network.length) return '场上没有组织者网络。';
      if (!network.some(function (u) { return u.sta < u.maxSta; })) return '串联网络中的单位耐力已满。';
    }
    if (card.effect === 'heal_all') {
      const own = state.units.filter(function (u) { return u.alive && u.placed && u.side === player.side; });
      if (!own.some(function (u) { return u.sta < u.maxSta; })) return '己方单位的耐力已满。';
    }
    return null;
  }

  function getPlayerEventCardStatuses(state, playerId) {
    ensurePlayerEventCards(state);
    return (state.playerEventCards[playerId] || []).map(function (card) {
      const error = canUsePlayerEventCard(state, playerId, card.cardId);
      return {
        cardId: card.cardId,
        name: card.name,
        icon: card.icon,
        desc: card.desc,
        effect: card.effect,
        amount: card.amount,
        ownerPlayer: card.ownerPlayer,
        uses: card.uses,
        maxUses: card.maxUses,
        available: error === null,
        error: error
      };
    });
  }

  function usePlayerEventCard(state, playerId, cardId) {
    const error = canUsePlayerEventCard(state, playerId, cardId);
    if (error) return { ok: false, message: error };
    const player = state.players.find(function (p) { return p.id === playerId; });
    const card = getPlayerEventCardFor(state, playerId, cardId);
    card.uses -= 1;
    card.lastUsedKey = eventPhaseKey(state);
    const healed = [];

    if (card.effect === 'pressure' || card.effect === 'pressure_up') {
      const before = state.pressure;
      const after = card.effect === 'pressure'
        ? Math.max(0, before - card.amount)
        : Math.min(state.pressureMax, before + card.amount);
      state.pressure = after;
      addLog(state, player.name + ' 使用事件卡「' + card.name + '」：舆论压力 ' + before + '→' + after + '。', 'ability');
      emitEffect(state, {
        type: 'event',
        card: 'custom-player',
        cardName: card.name,
        playerCard: true,
        playerId: player.id,
        playerName: player.name,
        side: player.side,
        effect: card.effect,
        amount: Math.abs(after - before),
        pressureBefore: before,
        pressureAfter: after
      });
      return {
        ok: true,
        playerId: player.id,
        card: card.cardId,
        name: card.name,
        effect: card.effect,
        amount: Math.abs(after - before),
        pressure: after,
        uses: card.uses
      };
    }

    const source = card.effect === 'heal_network'
      ? getEventNetworkUnits(state)
      : state.units.filter(function (u) { return u.alive && u.placed && u.side === player.side; });
    source.forEach(function (u) {
      if (u.sta >= u.maxSta) return;
      const before = u.sta;
      u.sta = Math.min(u.maxSta, u.sta + card.amount);
      if (u.sta > before) {
        healed.push({ id: u.id, name: u.name, pos: { r: u.r, c: u.c }, before: before, after: u.sta });
      }
    });
    addLog(state, player.name + ' 使用事件卡「' + card.name + '」：' + healed.length + ' 个单位回复耐力。', 'ability');
    emitEffect(state, {
      type: 'event',
      card: 'custom-player',
      cardName: card.name,
      playerCard: true,
      playerId: player.id,
      playerName: player.name,
      side: player.side,
      effect: card.effect,
      amount: card.amount,
      heals: healed
    });
    return {
      ok: true,
      playerId: player.id,
      card: card.cardId,
      name: card.name,
      effect: card.effect,
      amount: card.amount,
      healed: healed.map(function (h) { return h.id; }),
      uses: card.uses
    };
  }

  function canUseEventCard(state, side) {
    if (!state || state.status !== 'playing') return '对局已经结束。';
    if (state.stage !== 'play') return '部署阶段不能使用事件卡。';
    if (state.pendingPush) return '请先完成击退选择。';
    if (state.phase !== side) return '只能在自己阵营阶段使用事件卡。';
    if (!EVENT_CARD_DEFS[side]) return '没有这张事件卡。';
    const cards = ensureEventCards(state);
    const card = cards[side];
    if (card.uses <= 0) return '本局次数已经用完。';
    if (card.lastUsedKey === eventPhaseKey(state)) return '本回合已经使用过事件卡。';
    if (side === 'police') {
      if (!state.pressureStarted) return '舆论压力尚未开始累积。';
      if (state.pressure <= 0) return '当前没有可降低的舆论压力。';
    } else {
      const network = getEventNetworkUnits(state);
      if (!network.length) return '场上没有组织者网络。';
      if (!network.some(function (u) { return u.sta < u.maxSta; })) return '串联网络中的单位耐力已满。';
    }
    return null;
  }

  function getEventCardStatus(state, side) {
    const cards = ensureEventCards(state);
    const card = cards[side];
    const error = canUseEventCard(state, side);
    return {
      side: side,
      name: EVENT_CARD_DEFS[side].name,
      desc: EVENT_CARD_DEFS[side].desc,
      amount: EVENT_CARD_DEFS[side].amount,
      uses: card.uses,
      maxUses: card.maxUses,
      available: error === null,
      error: error
    };
  }

  function useEventCard(state, side) {
    const error = canUseEventCard(state, side);
    if (error) return { ok: false, message: error };
    const cards = ensureEventCards(state);
    const card = cards[side];
    const def = EVENT_CARD_DEFS[side];
    card.uses -= 1;
    card.lastUsedKey = eventPhaseKey(state);

    if (side === 'police') {
      const before = state.pressure;
      const after = Math.max(0, before - def.amount);
      state.pressure = after;
      addLog(state, '警方使用事件卡「' + def.name + '」：舆论压力 ' + before + '→' + after + '。', 'ability');
      emitEffect(state, {
        type: 'event',
        card: 'network-pr',
        cardName: def.name,
        side: side,
        amount: before - after,
        pressureBefore: before,
        pressureAfter: after
      });
      return {
        ok: true,
        side: side,
        card: 'network-pr',
        name: def.name,
        amount: before - after,
        pressure: after,
        uses: card.uses
      };
    }

    const network = getEventNetworkUnits(state);
    const healed = [];
    network.forEach(function (u) {
      if (u.sta >= u.maxSta) return;
      const before = u.sta;
      u.sta += 1;
      healed.push({
        id: u.id,
        type: u.type,
        pos: { r: u.r, c: u.c },
        before: before,
        after: u.sta,
        maxSta: u.maxSta
      });
    });
    addLog(state, '工人方使用事件卡「' + def.name + '」：所有被串联单位回复 1 点耐力。', 'ability');
    emitEffect(state, {
      type: 'event',
      card: 'rally',
      cardName: def.name,
      side: side,
      heals: healed,
      network: network.map(function (u) {
        return { id: u.id, type: u.type, pos: { r: u.r, c: u.c }, sta: u.sta, maxSta: u.maxSta };
      })
    });
    return {
      ok: true,
      side: side,
      card: 'rally',
      name: def.name,
      healed: healed.map(function (h) { return h.id; }),
      uses: card.uses
    };
  }

  function createGame(options) {
    options = options || {};
    nextLogId = 1;
    const scenario = normalizeScenario(options.scenario || options.scenarioId || DEFAULT_SCENARIO_ID);
    const deployment = options.deployment === true;
    const players = normalizePlayers(options.players);
    const useDefaultSetup = !deployment && scenario.id === DEFAULT_SCENARIO_ID;
    let units;
    if (useDefaultSetup) units = UNIT_SETUP.map(createUnit);
    else if (deployment) units = buildRoster(scenario).map(createUnit);
    else units = autoPlaceUnits(buildRoster(scenario), scenario).map(createUnit);
    if (players.length) assignUnitOwners(units, players);
    const state = {
      round: 1,
      phase: 'police',
      stage: deployment ? 'deploy' : 'play',
      pressure: 0,
      pressureMax: scenario.pressureMax,
      pressureStarted: false,
      roundLimit: scenario.roundLimit,
      rows: scenario.rows,
      cols: scenario.cols,
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      status: 'playing',
      winner: null,
      reason: null,
      board: scenario.board.map(function (row) { return row.slice(); }),
      heights: scenario.heights.map(function (row) { return row.slice(); }),
      players: players,
      units: units,
      deployZones: {
        workers: scenario.deployZones.workers.map(clonePos),
        police: scenario.deployZones.police.map(clonePos)
      },
      droneCharger: scenario.droneCharger ? clonePos(scenario.droneCharger) : null,
      breachesUsed: 0,
      pendingPush: null,
      eventCardUses: scenario.eventCardUses,
      eventCards: createEventCardState(scenario.eventCardUses),
      customEventCards: (scenario.customEventCards || []).map(function (card) { return Object.assign({}, card); }),
      playerEventCards: createPlayerEventCardState(scenario.customEventCards || [], players),
      builds: [],
      effects: [],
      fxSeq: 0,
      log: []
    };
    if (deployment) addLog(state, '进入部署阶段。警察方先在己方区域部署单位，然后工人方部署。', 'system');
    else addLog(state, '第 1 回合开始。警察方先行动。', 'system');
    return state;
  }

  function getBuildForUnit(state, unitId) {
    return state.builds.find(function (b) { return b.builderId === unitId; }) || null;
  }

  function activationError(state, unit) {
    if (!unit) return '找不到单位。';
    if (state.status !== 'playing') return '对局已经结束。';
    if (state.stage === 'deploy') return '部署阶段不能激活单位。';
    if (!unit.alive) return '该单位已不在场上。';
    if (unit.side !== state.phase) return '现在不是' + SIDE_NAMES[unit.side] + '的阶段。';
    if (unit.sta <= 0) return '耐力为 0 的单位无法激活。';
    if (getBuildForUnit(state, unit.id)) return '该单位正在准备路障，本回合无法激活。';
    if (unit.activated || unit.acted) return '该单位本回合已经行动过了。';
    if (state.pendingPush) return '请先完成击退方向的选择。';
    return null;
  }

  function canSelectUnit(state, unitId) {
    const u = getUnit(state, unitId);
    if (!u) return false;
    if (state.stage === 'deploy') return u.alive && !u.placed && u.side === state.phase;
    return activationError(state, u) === null && !u.moved;
  }

  function getDeploymentOptions(state, unitId) {
    const u = getUnit(state, unitId);
    if (!u || !u.alive || state.stage !== 'deploy' || u.side !== state.phase || u.placed) return [];
    const zone = (state.deployZones && state.deployZones[u.side]) || [];
    return zone.filter(function (p) {
      if (!isPassableTerrain(state, p.r, p.c)) return false;
      if (u.airborne) {
        const otherAir = airUnitAt(state, p.r, p.c);
        return !otherAir || otherAir.id === u.id;
      }
      const ground = unitAt(state, p.r, p.c);
      return !ground || ground.id === u.id;
    });
  }

  function deployUnit(state, unitId, r, c) {
    const u = getUnit(state, unitId);
    if (!u) return { ok: false, message: '找不到单位。' };
    if (state.status !== 'playing') return { ok: false, message: '对局已经结束。' };
    if (state.stage !== 'deploy') return { ok: false, message: '现在不是部署阶段。' };
    if (u.side !== state.phase) return { ok: false, message: '现在不是' + SIDE_NAMES[u.side] + '的部署阶段。' };
    if (u.placed) return { ok: false, message: '该单位已经部署。' };
    const allowed = getDeploymentOptions(state, unitId).some(function (p) { return p.r === r && p.c === c; });
    if (!allowed) return { ok: false, message: '该格不在己方部署区内，或已被占用。' };
    u.r = r;
    u.c = c;
    u.placed = true;
    emitEffect(state, {
      type: 'deploy',
      unitId: u.id,
      unitType: u.type,
      side: u.side,
      pos: { r: r, c: c }
    });
    return { ok: true };
  }

  function endDeployment(state) {
    if (state.status !== 'playing') return { ok: false, message: '对局已经结束。' };
    if (state.stage !== 'deploy') return { ok: false, message: '现在不是部署阶段。' };
    const remaining = state.units.filter(function (u) {
      return u.alive && u.side === state.phase && !u.placed;
    });
    if (remaining.length > 0) return { ok: false, message: '还有 ' + remaining.length + ' 个单位尚未部署。' };
    addLog(state, SIDE_NAMES[state.phase] + '完成部署。', 'system');
    if (state.phase === 'police') {
      state.phase = 'workers';
      addLog(state, '轮到工人方部署单位。', 'system');
      return { ok: true, phase: 'workers', stage: 'deploy' };
    }
    state.phase = 'police';
    state.round = 1;
    state.stage = 'play';
    addLog(state, '双方部署完成。第 1 回合开始，警察方先行动。', 'system');
    return { ok: true, phase: 'police', stage: 'play' };
  }

  function autoDeploySide(state) {
    const remaining = state.units.filter(function (u) {
      return u.alive && u.side === state.phase && !u.placed;
    });
    for (const u of remaining) {
      const options = getDeploymentOptions(state, u.id);
      if (!options.length) return { ok: false, message: '部署区没有足够的空格。' };
      const res = deployUnit(state, u.id, options[0].r, options[0].c);
      if (!res.ok) return res;
    }
    return { ok: true };
  }

  function canBoost(state, unitId) {
    const u = getUnit(state, unitId);
    if (!u) return false;
    return activationError(state, u) === null && !u.moved && !u.boostUsed && u.sta >= 2;
  }

  function forceMarch(state, unitId) {
    const u = getUnit(state, unitId);
    const err = activationError(state, u);
    if (err) return { ok: false, message: err };
    if (u.boostUsed) return { ok: false, message: '该单位本回合已经强行军过了。' };
    if (u.moved) return { ok: false, message: '移动之后不能再强行军。' };
    if (u.sta < 2) return { ok: false, message: '耐力不足 2 点，不能强行军。' };
    const before = u.sta;
    u.sta -= 1;
    u.boostUsed = true;
    addLog(state, u.name + ' 强行军：耐力 ' + before + '→' + u.sta + '，本回合移动力 +1。', 'move', actorLogSides(state, u));
    return { ok: true };
  }

  function canUndoForceMarch(state, unitId) {
    const u = getUnit(state, unitId);
    if (!u) return false;
    if (activationError(state, u)) return false;
    return u.boostUsed && !u.moved && !u.acted;
  }

  function undoForceMarch(state, unitId) {
    const u = getUnit(state, unitId);
    const err = activationError(state, u);
    if (err) return { ok: false, message: err };
    if (!u.boostUsed) return { ok: false, message: '该单位本回合没有强行军。' };
    if (u.moved || u.acted) return { ok: false, message: '移动或行动之后不能撤销强行军。' };
    u.sta = Math.min(u.maxSta, u.sta + 1);
    u.boostUsed = false;
    addLog(state, u.name + ' 撤销强行军：耐力恢复为 ' + u.sta + '。', 'move', actorLogSides(state, u));
    return { ok: true };
  }

  function getReachable(state, unitId) {
    const u = getUnit(state, unitId);
    const err = activationError(state, u);
    const empty = {};
    Object.defineProperty(empty, '__stamina', { value: {}, enumerable: false });
    if (err || u.moved) return empty;
    const maxMp = u.mp + (u.boostUsed ? 1 : 0);
    const startKey = posKey(u.r, u.c);
    const best = {};
    const bestStamina = {};
    const bestPaths = {};
    best[startKey] = 0;
    bestStamina[startKey] = 0;
    bestPaths[startKey] = [];

    if (u.airborne) {
      // 空中单位可以飞越任何地形和地面单位；每格仍消耗 1 点移动力。
      // 它也可以停留在不可通行地形上空（此时下方没有可攻击它的地面单位）。
      for (let r = 0; r < state.rows; r++) {
        for (let c = 0; c < state.cols; c++) {
          const d = hexDistance(u, { r: r, c: c });
          if (d > maxMp) continue;
          const otherAir = airUnitAt(state, r, c);
          if (otherAir && otherAir.id !== u.id) continue;
          best[posKey(r, c)] = d;
          bestStamina[posKey(r, c)] = 0;
        }
      }
      Object.defineProperty(best, '__stamina', { value: bestStamina, enumerable: false });
      Object.defineProperty(best, '__paths', { value: {}, enumerable: false });
      return best;
    }

    const canPassFriendly = u.type === 'organizer' || u.type === 'info';
    const strictStates = {};
    const pathByState = {};
    pathByState[startKey + ':0'] = [];
    const frontier = [{ r: u.r, c: u.c, cost: 0, stamina: 0 }];

    while (frontier.length) {
      let bi = 0;
      for (let i = 1; i < frontier.length; i++) {
        const a = frontier[i];
        const b = frontier[bi];
        if (a.cost < b.cost || (a.cost === b.cost && a.stamina < b.stamina)) bi = i;
      }
      const cur = frontier.splice(bi, 1)[0];
      const curStateKey = posKey(cur.r, cur.c) + ':' + cur.stamina;
      if (cur.cost > strictStates[curStateKey]) continue;
      for (const n of neighbors(state, cur.r, cur.c)) {
        const t = getTerrain(state, n.r, n.c);
        if (!t || !t.passable) continue;
        const occ = unitAt(state, n.r, n.c);
        if (occ && occ.id !== u.id) {
          const hiddenEnemy = occ.side !== u.side && !isUnitVisibleToSide(state, occ, u.side);
          if (!hiddenEnemy && (!canPassFriendly || occ.side !== u.side)) continue;
        }
        const nextHeight = heightAt(state, n.r, n.c);
        const climb = climbStaminaCost(u, heightAt(state, cur.r, cur.c), nextHeight);
        if (!Number.isFinite(climb)) continue;
        const nextStamina = cur.stamina + climb;
        if (nextStamina > u.sta) continue;
        const nextCost = cur.cost + t.cost;
        if (nextCost > maxMp) continue;
        const nextStateKey = posKey(n.r, n.c) + ':' + nextStamina;
        if (strictStates[nextStateKey] === undefined || nextCost < strictStates[nextStateKey]) {
          strictStates[nextStateKey] = nextCost;
          pathByState[nextStateKey] = pathByState[curStateKey].concat([{ r: n.r, c: n.c }]);
          frontier.push({ r: n.r, c: n.c, cost: nextCost, stamina: nextStamina });
        }
      }
    }

    Object.keys(strictStates).forEach(function (stateKey) {
      const parts = stateKey.split(':');
      const key = parts[0];
      const stamina = Number(parts[1]) || 0;
      const cost = strictStates[stateKey];
      if (best[key] === undefined || cost < best[key] || (cost === best[key] && stamina < bestStamina[key])) {
        best[key] = cost;
        bestStamina[key] = stamina;
        bestPaths[key] = pathByState[stateKey] || [];
      }
    });

    if (canPassFriendly) {
      Object.keys(best).forEach(function (key) {
        if (key === startKey) return;
        const parts = key.split(',');
        const occ = unitAt(state, Number(parts[0]), Number(parts[1]));
        if (occ && occ.id !== u.id) {
          delete best[key];
          delete bestStamina[key];
          delete bestPaths[key];
        }
      });
    }
    Object.defineProperty(best, '__stamina', { value: bestStamina, enumerable: false });
    Object.defineProperty(best, '__paths', { value: bestPaths, enumerable: false });
    return best;
  }

  function hiddenGroundEnemyAt(state, mover, pos) {
    return state.units.find(function (unit) {
      return unit.alive && unit.placed && !unit.airborne && unit.side !== mover.side
        && unit.r === pos.r && unit.c === pos.c
        && !isUnitVisibleToSide(state, unit, mover.side);
    }) || null;
  }

  function hiddenGroundEnemiesAdjacent(state, mover, pos) {
    return neighbors(state, pos.r, pos.c).map(function (p) {
      return hiddenGroundEnemyAt(state, mover, p);
    }).filter(Boolean);
  }

  function detectMovementInterception(state, mover, path) {
    const start = { r: mover.r, c: mover.c };
    const firstStepEnemy = path.length ? hiddenGroundEnemyAt(state, mover, path[0]) : null;
    if (!firstStepEnemy) {
      const startFlank = hiddenGroundEnemiesAdjacent(state, mover, start).filter(function (enemy) {
        return !(path[0] && enemy.r === path[0].r && enemy.c === path[0].c);
      });
      if (startFlank.length) {
        return {
          stop: start,
          type: 'intercept',
          enemy: startFlank[0],
          prefix: []
        };
      }
    }
    let previous = start;
    for (let i = 0; i < path.length; i++) {
      const step = path[i];
      const onStep = hiddenGroundEnemyAt(state, mover, step);
      if (onStep) {
        return {
          stop: previous,
          type: 'ambush',
          enemy: onStep,
          prefix: path.slice(0, i)
        };
      }
      const next = i + 1 < path.length ? path[i + 1] : null;
      const nextEnemy = next ? hiddenGroundEnemyAt(state, mover, next) : null;
      if (nextEnemy) {
        return {
          stop: step,
          type: 'ambush',
          enemy: nextEnemy,
          prefix: path.slice(0, i + 1)
        };
      }
      const flank = hiddenGroundEnemiesAdjacent(state, mover, step).filter(function (enemy) {
        return !(enemy.r === previous.r && enemy.c === previous.c);
      });
      if (flank.length) {
        return {
          stop: step,
          type: 'intercept',
          enemy: flank[0],
          prefix: path.slice(0, i + 1)
        };
      }
      previous = step;
    }
    return null;
  }

  function movementPathStamina(state, unit, path) {
    let cost = 0;
    let previous = { r: unit.r, c: unit.c };
    for (const step of path) {
      const stepCost = climbStaminaCost(unit, heightAt(state, previous.r, previous.c), heightAt(state, step.r, step.c));
      if (!Number.isFinite(stepCost)) return Infinity;
      cost += stepCost;
      previous = step;
    }
    return cost;
  }

  function moveUnit(state, unitId, r, c) {
    const u = getUnit(state, unitId);
    const err = activationError(state, u);
    if (err) return { ok: false, message: err };
    if (u.moved) return { ok: false, message: '本回合已经移动过了。' };
    const reach = getReachable(state, unitId);
    if (reach[posKey(r, c)] === undefined) return { ok: false, message: '该格不在可到达范围内。' };
    if (r === u.r && c === u.c) return { ok: false, message: '请选择一个不同的目的地。' };
    const from = { r: u.r, c: u.c };
    const fullPath = reach.__paths ? reach.__paths[posKey(r, c)] : null;
    let actual = { r: r, c: c };
    let interception = null;
    let pathPrefix = fullPath;
    if (!u.airborne && Array.isArray(fullPath)) {
      interception = detectMovementInterception(state, u, fullPath);
      if (interception) {
        actual = interception.stop;
        pathPrefix = interception.prefix;
      }
    }
    const climbCost = u.airborne ? 0
      : (pathPrefix ? movementPathStamina(state, u, pathPrefix)
        : (reach.__stamina ? (reach.__stamina[posKey(r, c)] || 0) : 0));
    if (!Number.isFinite(climbCost)) return { ok: false, message: '无法通过该路径。' };
    u.r = actual.r;
    u.c = actual.c;
    u.moved = true;
    if (climbCost > 0) {
      const beforeSta = u.sta;
      u.sta = Math.max(0, u.sta - climbCost);
      addLog(state, u.name + ' 攀爬消耗 ' + climbCost + ' 点耐力（' + beforeSta + '→' + u.sta + '）。', 'move', actorLogSides(state, u));
    }
    if (interception) {
      const ambush = interception.type === 'ambush';
      interception.enemy.revealedTo = interception.enemy.revealedTo || [];
      if (interception.enemy.revealedTo.indexOf(u.side) < 0) interception.enemy.revealedTo.push(u.side);
      addLog(
        state,
        u.name + (ambush ? ' 遭到 ' : ' 被 ') + interception.enemy.name + (ambush ? ' 伏击' : ' 拦截')
          + '，停在 ' + coordLabel(actual.r, actual.c) + '。',
        'move',
        actorLogSides(state, u, [interception.enemy])
      );
    } else {
      addLog(state, u.name + ' 移动到 ' + coordLabel(actual.r, actual.c) + '。', 'move', actorLogSides(state, u));
    }
    emitEffect(state, {
      type: 'move',
      unitId: u.id,
      unitType: u.type,
      side: u.side,
      from: from,
      to: { r: actual.r, c: actual.c },
      intercepted: !!interception,
      interceptType: interception ? interception.type : null
    });
    if (interception) {
      emitEffect(state, {
        type: 'intercept',
        kind: interception.type,
        unitId: u.id,
        enemyId: interception.enemy.id,
        from: from,
        to: { r: actual.r, c: actual.c },
        enemyPos: { r: interception.enemy.r, c: interception.enemy.c }
      });
    }
    if (u.type === 'jammer') {
      emitEffect(state, {
        type: 'jammerPulse',
        unitId: u.id,
        pos: { r: actual.r, c: actual.c },
        jammedIds: getJammedUnits(state).map(function (target) { return target.id; })
      });
    }
    return {
      ok: true,
      intercepted: !!interception,
      interceptType: interception ? interception.type : null,
      enemyId: interception ? interception.enemy.id : null,
      requested: { r: r, c: c },
      actual: { r: actual.r, c: actual.c },
      message: interception
        ? ((interception.type === 'ambush' ? '遭到伏击！' : '被拦截！') + '停在 ' + coordLabel(actual.r, actual.c) + '。')
        : ''
    };
  }

  function hasLineOfSight(state, from, to, options) {
    // 简化视线：只要存在一条“长度等于六边形距离”的可通行路径，视线就通畅。
    // 这样，擦着障碍边缘的射击不会因为坐标取整而变成“隔墙打人”，
    // 同时也保留了院墙与卷帘门对远程火力的遮挡。
    const direct = hexDistance(from, to);
    if (direct <= 1) return true;
    const observerHeight = options && Number.isFinite(options.observerHeight)
      ? options.observerHeight
      : heightAt(state, from.r, from.c);
    const airborne = !!(options && options.airborne);
    const queue = [{ r: from.r, c: from.c, steps: 0 }];
    const seen = new Set([posKey(from.r, from.c)]);
    while (queue.length) {
      const cur = queue.shift();
      if (cur.steps >= direct) continue;
      for (const n of neighbors(state, cur.r, cur.c)) {
        const terrain = getTerrain(state, n.r, n.c);
        if (!terrain || !terrain.passable) continue;
        if (n.r === to.r && n.c === to.c) return cur.steps + 1 === direct;
        if (terrain.blocksVision) continue;
        if (!airborne && heightAt(state, n.r, n.c) >= observerHeight + 2) continue;
        const k = posKey(n.r, n.c);
        if (seen.has(k)) continue;
        seen.add(k);
        queue.push({ r: n.r, c: n.c, steps: cur.steps + 1 });
      }
    }
    return false;
  }

  function canUnitSeePosition(state, unit, pos) {
    if (!unit || !unit.alive || !unit.placed) return false;
    const d = hexDistance(unit, pos);
    const targetHeight = heightAt(state, pos.r, pos.c);
    if (d > visionRangeFor(state, unit, targetHeight, false)) return false;
    if (d === 0) return true;
    if (unit.airborne) return true;
    return hasLineOfSight(state, unit, pos, {
      observerHeight: heightAt(state, unit.r, unit.c),
      airborne: false
    });
  }

  function canUnitObserveUnit(state, observer, target) {
    if (!observer || !target || !observer.alive || !observer.placed || !target.alive || !target.placed) return false;
    if (observer.side === target.side) return true;
    const d = hexDistance(observer, target);
    if (d === 0) return true;
    const targetHeight = heightAt(state, target.r, target.c);
    if (d > visionRangeFor(state, observer, targetHeight, target.airborne)) return false;
    if (!observer.airborne) {
      if (!hasLineOfSight(state, observer, target, {
        observerHeight: heightAt(state, observer.r, observer.c),
        airborne: false
      })) return false;
    }
    return unitStealth(state, target) <= effectiveObservation(observer, d);
  }

  function getVisionHexes(state, side) {
    const visible = new Set();
    state.units.forEach(function (u) {
      if (!u.alive || !u.placed || u.side !== side) return;
      const maxRange = (u.vision || 0) + (u.airborne ? 0 : MAX_HEIGHT);
      const r0 = Math.max(0, u.r - maxRange);
      const r1 = Math.min(state.rows - 1, u.r + maxRange);
      const c0 = Math.max(0, u.c - maxRange);
      const c1 = Math.min(state.cols - 1, u.c + maxRange);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (canUnitSeePosition(state, u, { r: r, c: c })) {
            visible.add(posKey(r, c));
          }
        }
      }
    });
    return visible;
  }

  function isUnitVisibleToSide(state, unit, side) {
    if (!unit) return false;
    if (unit.side === side) return true;
    if (!unit.alive || !unit.placed) return false;
    if (unit.revealedTo && unit.revealedTo.indexOf(side) >= 0) return true;
    return state.units.some(function (observer) {
      return observer.alive && observer.placed && observer.side === side && canUnitObserveUnit(state, observer, unit);
    });
  }

  function cubeDirection(from, to) {
    const A = offsetToCube(from);
    const B = offsetToCube(to);
    return { x: B.x - A.x, y: B.y - A.y, z: B.z - A.z };
  }

  function directionKey(d) {
    return d.x + ',' + d.y + ',' + d.z;
  }

  function vulnerabilityForUnit(state, unit) {
    const result = {
      flanked: false,
      surrounded: false,
      bonus: 0,
      adjacentEnemies: []
    };
    if (!unit || !unit.alive || !unit.placed || unit.airborne) return result;
    const enemies = state.units.filter(function (u) {
      return u.alive && u.placed && !u.airborne && u.side !== unit.side && hexDistance(u, unit) === 1;
    });
    result.adjacentEnemies = enemies.map(function (u) { return u.id; });
    result.surrounded = enemies.length >= 3;
    const dirs = enemies.map(function (e) { return cubeDirection(unit, e); });
    const dirSet = new Set(dirs.map(directionKey));
    for (const d of dirs) {
      const opposite = { x: -d.x, y: -d.y, z: -d.z };
      if (dirSet.has(directionKey(opposite))) {
        result.flanked = true;
        break;
      }
    }
    result.bonus = (result.flanked ? 1 : 0) + (result.surrounded ? 1 : 0);
    return result;
  }

  function getVulnerability(state, unitId) {
    return vulnerabilityForUnit(state, getUnit(state, unitId));
  }

  function getAttackTargets(state, unitId) {
    const u = getUnit(state, unitId);
    if (!u || !u.alive || !u.placed || u.attack <= 0) return [];
    const err = activationError(state, u);
    if (err || u.acted) return [];
    const targets = [];
    for (const t of state.units) {
      if (!t.alive || !t.placed || t.side === u.side) continue;
      if (!isUnitVisibleToSide(state, t, u.side)) continue;
      // 水炮只能压制，不能逮捕：已力竭的目标不能成为水炮目标。
      if (u.type === 'water' && t.sta <= 0) continue;
      if (t.airborne) {
        // 空中单位只能被正下方同一格的敌方单位攻击。
        if (u.r !== t.r || u.c !== t.c) continue;
        targets.push(t);
        continue;
      }
      const d = hexDistance(u, t);
      if (d < 1 || d > u.range) continue;
      if (u.type === 'water' && !hasLineOfSight(state, u, t)) continue;
      if (u.type !== 'water' && !t.airborne) {
        const heightCost = heightAttackCost(state, u, t);
        if (!Number.isFinite(heightCost) || heightCost > u.sta) continue;
      }
      targets.push(t);
    }
    return targets;
  }

  function getPushOptions(state, attacker, target) {
    // 用立方坐标方向向量定义“正后方”：取与攻击者→目标向量夹角最小的方向。
    // 相邻目标只有一个正后方；水炮在非正对方向射击时可能出现两个并列方向，由攻击方选择。
    const A = offsetToCube(attacker);
    const T = offsetToCube(target);
    const vec = { x: T.x - A.x, y: T.y - A.y, z: T.z - A.z };
    let bestDot = -Infinity;
    let directions = [];
    CUBE_DIRECTIONS.forEach(function (d) {
      const dot = vec.x * d.x + vec.y * d.y + vec.z * d.z;
      if (dot > bestDot) {
        bestDot = dot;
        directions = [d];
      } else if (dot === bestDot) {
        directions.push(d);
      }
    });
    return directions.map(function (d) {
      return cubeToOffset({ x: T.x + d.x, y: T.y + d.y, z: T.z + d.z });
    }).filter(function (p) {
      if (!inBounds(state, p.r, p.c)) return false;
      if (!isPassableTerrain(state, p.r, p.c)) return false;
      if (unitAt(state, p.r, p.c)) return false;
      return true;
    });
  }

  function pushUnit(state, target, dest) {
    target.r = dest.r;
    target.c = dest.c;
  }

  function removeUnit(state, unit) {
    const build = getBuildForUnit(state, unit.id);
    if (build) {
      state.builds = state.builds.filter(function (b) { return b !== build; });
      addLog(state, unit.name + ' 被移除，正在准备的路障施工中止。', 'terrain', actorLogSides(state, unit));
    }
    unit.alive = false;
    unit.sta = 0;
    unit.activated = true;
  }

  function failBuildForBuilder(state, unit, reason) {
    const build = getBuildForUnit(state, unit.id);
    if (!build || build.failed) return null;
    build.failed = true;
    build.failReason = reason;
    if (reason === 'pushed') {
      addLog(state, unit.name + ' 被击退，正在准备的路障施工失败。', 'terrain', actorLogSides(state, unit));
    }
    return build;
  }

  function checkOrganizers(state) {
    const alive = state.units.some(function (u) {
      return u.alive && u.side === 'workers' && u.type === 'organizer';
    });
    if (!alive && state.status === 'playing') {
      state.status = 'police_win';
      state.winner = 'police';
      state.reason = 'organizers';
      addLog(state, '所有组织者都已失去自由。工人方失败。', 'result');
    }
    return !alive;
  }

  function attackError(state, attacker, target) {
    if (!attacker) return '找不到攻击单位。';
    const err = activationError(state, attacker);
    if (err) return err;
    if (attacker.acted) return '该单位本回合已经行动过了。';
    if (!target || !target.alive) return '目标已不在场上。';
    if (target.side === attacker.side) return '不能攻击友方单位。';
    if (attacker.attack <= 0) return '该单位没有攻击能力。';
    if (!isUnitVisibleToSide(state, target, attacker.side)) return '目标不在当前视野内。';
    const d = hexDistance(attacker, target);
    if (target.airborne) {
      // 空中单位只能被正下方同一格的单位攻击；不要求普通射程或视线。
      if (attacker.r !== target.r || attacker.c !== target.c) {
        return '空中单位只能被正下方的单位攻击。';
      }
    } else {
      if (d < 1 || d > attacker.range) return '目标不在攻击范围内。';
      if (attacker.type === 'water' && !hasLineOfSight(state, attacker, target)) {
        return '视线被阻挡。';
      }
    }
    if (attacker.type === 'water' && target.sta <= 0) {
      return '水炮车不能逮捕已经力竭的目标。';
    }
    if (attacker.type !== 'water' && !target.airborne) {
      const heightCost = heightAttackCost(state, attacker, target);
      if (!Number.isFinite(heightCost)) return '不能攻击高出自己 3 层及以上的目标。';
      if (heightCost > attacker.sta) return '耐力不足，无法攻击高处的目标。';
    }
    return null;
  }

  function previewAttack(state, attackerId, targetId) {
    const attacker = getUnit(state, attackerId);
    const target = getUnit(state, targetId);
    const err = attackError(state, attacker, target);
    if (err) return { ok: false, message: err };

    const vulnerability = vulnerabilityForUnit(state, target);
    const heightCost = attacker.type === 'water' ? 0 : heightAttackCost(state, attacker, target);
    const before = target.sta;
    const capture = before <= 0;
    const damage = capture ? 0 : 1 + vulnerability.bonus;
    const after = capture ? 0 : Math.max(0, before - damage);
    const willExhaust = !capture && after === 0;

    let pushPossible = false;
    let pushBlocked = false;
    let requiresPushChoice = false;
    let pushOptions = [];
    if (!capture && !target.airborne && before * 2 <= target.maxSta) {
      pushPossible = true;
      pushOptions = getPushOptions(state, attacker, target);
      pushBlocked = pushOptions.length === 0;
      requiresPushChoice = pushOptions.length > 1;
    }

    return {
      ok: true,
      attackerId: attacker.id,
      targetId: target.id,
      attackerType: attacker.type,
      targetType: target.type,
      damage: damage,
      heightCost: Number.isFinite(heightCost) ? heightCost : 0,
      targetBefore: before,
      targetAfter: after,
      capture: capture,
      willExhaust: willExhaust,
      vulnerability: vulnerability,
      pushPossible: pushPossible,
      pushBlocked: pushBlocked,
      requiresPushChoice: requiresPushChoice,
      pushOptions: pushOptions
    };
  }

  function performAttack(state, attackerId, targetId) {
    const attacker = getUnit(state, attackerId);
    const target = getUnit(state, targetId);
    const err = attackError(state, attacker, target);
    if (err) return { ok: false, message: err };

    const attackerPos = clonePos(attacker);
    const targetPos = clonePos(target);
    attacker.acted = true;
    attacker.activated = true;
    const heightCost = attacker.type === 'water' ? 0 : heightAttackCost(state, attacker, target);
    if (heightCost > 0) {
      const beforeSta = attacker.sta;
      attacker.sta = Math.max(0, attacker.sta - heightCost);
      addLog(state, attacker.name + ' 攻击高处目标消耗 ' + heightCost + ' 点耐力（' + beforeSta + '→' + attacker.sta + '）。', 'attack', actorLogSides(state, attacker));
    }

    if (target.sta <= 0) {
      const side = target.side;
      const wasAir = target.airborne;
      emitEffect(state, {
        type: 'attack',
        attackerId: attacker.id,
        targetId: target.id,
        attackerType: attacker.type,
        attackerEffect: attacker.attackEffect || (attacker.type === 'water' ? 'water' : 'slash'),
        targetType: target.type,
        attackerSide: attacker.side,
        targetSide: target.side,
        attackerPos: attackerPos,
        targetPos: targetPos,
        damage: 0,
        targetBefore: 0,
        targetAfter: 0,
        captured: true,
        wasAir: wasAir
      });
      removeUnit(state, target);
      if (wasAir) {
        addLog(state, target.name + ' 在力竭状态下遭到正下方攻击，被击落！', 'capture', actorLogSides(state, attacker, [target]));
      } else if (side === 'workers') {
        addLog(state, target.name + ' 在力竭状态下遭到近战攻击，被捕！', 'capture', actorLogSides(state, attacker, [target]));
      } else {
        addLog(state, target.name + ' 在力竭状态下遭到近战攻击，退出战斗。', 'capture', actorLogSides(state, attacker, [target]));
      }
      checkOrganizers(state);
      return { ok: true, captured: true, targetId: target.id };
    }

    const vuln = vulnerabilityForUnit(state, target);
    const damage = 1 + vuln.bonus;
    const before = target.sta;
    target.sta = Math.max(0, before - damage);
    target.attacked = true;
    let bonusText = '';
    if (vuln.bonus > 0) {
      const labels = [];
      if (vuln.flanked) labels.push('夹击 +1');
      if (vuln.surrounded) labels.push('围攻 +1');
      bonusText = '（' + labels.join('，') + '）';
    }
    addLog(state, attacker.name + ' 攻击 ' + target.name + bonusText + '：耐力 ' + before + '→' + target.sta + '。', 'attack', actorLogSides(state, attacker, [target]));
    emitEffect(state, {
      type: 'attack',
      attackerId: attacker.id,
      targetId: target.id,
      attackerType: attacker.type,
      attackerEffect: attacker.attackEffect || (attacker.type === 'water' ? 'water' : 'slash'),
      targetType: target.type,
      attackerSide: attacker.side,
      targetSide: target.side,
      attackerPos: attackerPos,
      targetPos: targetPos,
      damage: damage,
      targetBefore: before,
      targetAfter: target.sta,
      captured: false,
      willExhaust: target.sta === 0,
      vulnerability: vuln
    });

    if (!target.airborne && before * 2 <= target.maxSta) {
      const options = getPushOptions(state, attacker, target);
      if (options.length === 0) {
        emitEffect(state, {
          type: 'push',
          unitId: target.id,
          unitType: target.type,
          side: target.side,
          from: targetPos,
          to: targetPos,
          blocked: true
        });
        addLog(state, target.name + ' 的击退被阻挡，留在原地。', 'push');
        return { ok: true, pushed: false, damage: damage, vulnerability: vuln, targetId: target.id };
      }
      if (options.length === 1) {
        pushUnit(state, target, options[0]);
        failBuildForBuilder(state, target, 'pushed');
        emitEffect(state, {
          type: 'push',
          unitId: target.id,
          unitType: target.type,
          side: target.side,
          from: targetPos,
          to: options[0],
          blocked: false
        });
        addLog(state, target.name + ' 被击退到 ' + coordLabel(options[0].r, options[0].c) + '。', 'push');
        return { ok: true, pushed: true, damage: damage, vulnerability: vuln, targetId: target.id, pushOptions: options };
      }
      state.pendingPush = {
        attackerId: attacker.id,
        targetId: target.id,
        options: options
      };
      addLog(state, target.name + ' 可以被击退到多个方向，等待攻击方选择。', 'push');
      return { ok: true, needsPush: true, damage: damage, vulnerability: vuln, targetId: target.id, pushOptions: options };
    }

    return { ok: true, damage: damage, vulnerability: vuln, targetId: target.id };
  }

  function choosePush(state, r, c) {
    if (!state.pendingPush) return { ok: false, message: '没有待选择的击退。' };
    const pp = state.pendingPush;
    const target = getUnit(state, pp.targetId);
    const valid = pp.options.some(function (o) { return o.r === r && o.c === c; });
    if (!valid) return { ok: false, message: '请选择高亮的击退格。' };
    if (!target || !target.alive) {
      state.pendingPush = null;
      return { ok: false, message: '目标已不在场上。' };
    }
    const from = clonePos(target);
    pushUnit(state, target, { r: r, c: c });
    failBuildForBuilder(state, target, 'pushed');
    state.pendingPush = null;
    emitEffect(state, {
      type: 'push',
      unitId: target.id,
      unitType: target.type,
      side: target.side,
      from: from,
      to: { r: r, c: c },
      blocked: false
    });
    addLog(state, target.name + ' 被击退到 ' + coordLabel(r, c) + '。', 'push');
    return { ok: true };
  }

  function getBalanceNetwork(state, organizerId) {
    const org = getUnit(state, organizerId);
    if (!org || !org.alive || org.type !== 'organizer') return [];
    if (!inBounds(state, org.r, org.c)) return [];
    const byPos = new Map();
    state.units.forEach(function (u) {
      if (u.alive) byPos.set(posKey(u.r, u.c), u);
    });
    const seen = new Set([org.id]);
    const queue = [org];
    const result = [org];
    while (queue.length) {
      const cur = queue.shift();
      for (const n of neighbors(state, cur.r, cur.c)) {
        const other = byPos.get(posKey(n.r, n.c));
        if (!other || seen.has(other.id)) continue;
        if (other.side !== 'workers') continue;
        if (hexDistance(org, other) > 2) continue;
        seen.add(other.id);
        queue.push(other);
        result.push(other);
      }
    }
    return result;
  }

  function unitOrder(state, unit) {
    return state.units.findIndex(function (u) { return u.id === unit.id; });
  }

  function performBalance(state, organizerId) {
    const org = getUnit(state, organizerId);
    const err = activationError(state, org);
    if (err) return { ok: false, message: err };
    if (org.type !== 'organizer') return { ok: false, message: '只有组织者可以发动串联。' };
    const network = getBalanceNetwork(state, organizerId);
    if (network.length < 2) return { ok: false, message: '2 格内没有与自己相连的其他工人单位。' };

    const total = network.reduce(function (sum, u) { return sum + u.sta; }, 0);
    const beforeById = {};
    network.forEach(function (u) { beforeById[u.id] = u.sta; });
    network.forEach(function (u) { u.sta = 0; });
    let pool = total;
    let guard = 0;
    while (pool > 0 && guard < 1000) {
      guard++;
      const candidates = network.filter(function (u) { return u.sta < u.maxSta; });
      if (!candidates.length) break;
      const minSta = Math.min.apply(null, candidates.map(function (u) { return u.sta; }));
      const lowest = candidates.filter(function (u) { return u.sta === minSta; });
      lowest.sort(function (a, b) {
        if (b.maxSta !== a.maxSta) return b.maxSta - a.maxSta;
        const ao = a.type === 'organizer' ? 0 : 1;
        const bo = b.type === 'organizer' ? 0 : 1;
        if (ao !== bo) return ao - bo;
        return unitOrder(state, a) - unitOrder(state, b);
      });
      lowest[0].sta += 1;
      pool -= 1;
    }

    let healTarget = null;
    const minAfter = Math.min.apply(null, network.map(function (u) { return u.sta; }));
    const lowest = network.filter(function (u) { return u.sta === minAfter && u.sta < u.maxSta; });
    if (lowest.length) {
      lowest.sort(function (a, b) {
        const ap = a.type === 'organizer' ? 0 : (a.type === 'info' ? 1 : 2);
        const bp = b.type === 'organizer' ? 0 : (b.type === 'info' ? 1 : 2);
        if (ap !== bp) return ap - bp;
        return unitOrder(state, a) - unitOrder(state, b);
      });
      healTarget = lowest[0];
      healTarget.sta += 1;
    }

    org.acted = true;
    org.activated = true;
    const summary = network.map(function (u) { return u.name + ' ' + u.sta + '/' + u.maxSta; }).join('，');
    const healText = healTarget ? '；回复最低者 ' + healTarget.name + ' 1 点耐力' : '';
    addLog(state, org.name + ' 发动串联平衡（' + network.length + ' 人，总耐力 ' + total + '）：' + summary + healText + '。', 'ability', actorLogSides(state, org, network));
    const healEffect = healTarget ? {
      id: healTarget.id,
      type: healTarget.type,
      pos: { r: healTarget.r, c: healTarget.c },
      before: healTarget.sta - 1,
      after: healTarget.sta,
      amount: 1
    } : null;
    emitEffect(state, {
      type: 'balance',
      organizerId: org.id,
      organizerPos: { r: org.r, c: org.c },
      heal: healEffect,
      network: network.map(function (u) {
        return {
          id: u.id,
          type: u.type,
          side: u.side,
          pos: { r: u.r, c: u.c },
          before: beforeById[u.id],
          after: u.sta,
          maxSta: u.maxSta
        };
      })
    });
    return {
      ok: true,
      network: network.map(function (u) { return u.id; }),
      total: total,
      healId: healTarget ? healTarget.id : null,
      healAmount: healTarget ? 1 : 0
    };
  }

  function getBreachOptions(state, engineerId) {
    const u = getUnit(state, engineerId);
    if (!u || !u.alive || u.type !== 'engineer' || u.attack > 0) return [];
    return neighbors(state, u.r, u.c).filter(function (p) {
      const t = getTerrain(state, p.r, p.c);
      return !!(t && t.breachTo);
    });
  }

  function performBreach(state, engineerId, r, c) {
    const u = getUnit(state, engineerId);
    const err = activationError(state, u);
    if (err) return { ok: false, message: err };
    if (u.acted) return { ok: false, message: '该单位本回合已经行动过了。' };
    if (u.type !== 'engineer') return { ok: false, message: '只有工程车可以破障。' };
    const adj = neighbors(state, u.r, u.c).some(function (p) { return p.r === r && p.c === c; });
    if (!adj) return { ok: false, message: '只能对相邻地形破障。' };
    const terrainId = getTerrainId(state, r, c);
    const t = TERRAIN[terrainId];
    if (!t || !t.breachTo) return { ok: false, message: '该地形不能被破障。' };
    const targetId = t.breachTo;
    const firstBreach = !state.pressureStarted && t.breachNoPressure !== true;
    state.board[r][c] = targetId;
    state.breachesUsed += 1;
    state.pressureStarted = state.pressureStarted || firstBreach;
    u.acted = true;
    u.activated = true;
    addLog(state, u.name + ' 破障（' + coordLabel(r, c) + '）：' + TERRAIN[terrainId].name + ' → ' + TERRAIN[targetId].name + '。', 'terrain', actorLogSides(state, u));
    emitEffect(state, {
      type: 'breach',
      unitId: u.id,
      unitType: u.type,
      side: u.side,
      unitPos: { r: u.r, c: u.c },
      target: { r: r, c: c },
      fromTerrain: terrainId,
      toTerrain: targetId,
      firstBreach: firstBreach
    });
    if (firstBreach) {
      addLog(state, '警方首次破拆障碍物，舆论压力开始被触发：信息员将从本回合结束时开始产生压力。', 'pressure');
    }
    return { ok: true, terrain: targetId };
  }

  function getChargerBuildOptions(state, engineerId) {
    const u = getUnit(state, engineerId);
    if (!u || !u.alive || u.type !== 'engineer') return [];
    if (activationError(state, u) || u.acted) return [];
    return neighbors(state, u.r, u.c).filter(function (p) {
      if (!BUILDABLE_TERRAIN.has(getTerrainId(state, p.r, p.c))) return false;
      return !unitAt(state, p.r, p.c);
    });
  }

  function performBuildCharger(state, engineerId, r, c) {
    const u = getUnit(state, engineerId);
    const err = activationError(state, u);
    if (err) return { ok: false, message: err };
    if (u.acted) return { ok: false, message: '该单位本回合已经行动过了。' };
    if (u.type !== 'engineer') return { ok: false, message: '只有工程车可以修建充电桩。' };
    const option = getChargerBuildOptions(state, engineerId).some(function (p) { return p.r === r && p.c === c; });
    if (!option) return { ok: false, message: '只能在该单位相邻的空道路、水泥地或草地上修建充电桩。' };
    const fromTerrain = getTerrainId(state, r, c);
    state.board[r][c] = 'charger';
    u.acted = true;
    u.activated = true;
    addLog(state, u.name + ' 修建充电桩（' + coordLabel(r, c) + '）：' + TERRAIN[fromTerrain].name + ' → 充电桩。', 'terrain', actorLogSides(state, u));
    emitEffect(state, {
      type: 'chargerBuild',
      unitId: u.id,
      unitType: u.type,
      side: u.side,
      unitPos: { r: u.r, c: u.c },
      target: { r: r, c: c },
      fromTerrain: fromTerrain,
      toTerrain: 'charger'
    });
    return { ok: true, terrain: 'charger' };
  }

  function getDismantleOptions(state, unitId) {
    const u = getUnit(state, unitId);
    if (!u || !u.alive || !u.placed) return [];
    if (u.side !== 'workers' && u.type !== 'officer' && u.type !== 'worker') return [];
    return neighbors(state, u.r, u.c).filter(function (p) {
      const t = getTerrain(state, p.r, p.c);
      if (!t || !t.dismantlable) return false;
      return !t.dismantleSides || t.dismantleSides.indexOf(u.side) >= 0;
    });
  }

  function performDismantle(state, unitId, r, c) {
    const u = getUnit(state, unitId);
    const err = activationError(state, u);
    if (err) return { ok: false, message: err };
    if (u.acted) return { ok: false, message: '该单位本回合已经行动过了。' };
    if (u.side !== 'workers' && u.type !== 'officer' && u.type !== 'worker') return { ok: false, message: '只有工人方或警员可以拆除地形。' };
    const adj = neighbors(state, u.r, u.c).some(function (p) { return p.r === r && p.c === c; });
    if (!adj) return { ok: false, message: '只能拆除相邻的地形。' };
    const terrainId = getTerrainId(state, r, c);
    const t = TERRAIN[terrainId];
    if (!t || !t.dismantlable || (t.dismantleSides && t.dismantleSides.indexOf(u.side) < 0)) {
      return { ok: false, message: '该地形不能被该方拆除。' };
    }
    const targetId = t.dismantleTo || 'gap';
    state.board[r][c] = targetId;
    u.acted = true;
    u.activated = true;
    addLog(state, u.name + ' 拆除' + t.name + '（' + coordLabel(r, c) + '）：' + t.name + ' → ' + TERRAIN[targetId].name + '。', 'terrain', actorLogSides(state, u));
    emitEffect(state, {
      type: 'dismantle',
      unitId: u.id,
      unitType: u.type,
      side: u.side,
      unitPos: { r: u.r, c: u.c },
      target: { r: r, c: c },
      fromTerrain: terrainId,
      toTerrain: targetId
    });
    return { ok: true };
  }

  function getBuildOptions(state, workerId) {
    const u = getUnit(state, workerId);
    if (!u || !u.alive || u.type !== 'worker') return [];
    if (activationError(state, u)) return [];
    return neighbors(state, u.r, u.c).filter(function (p) {
      if (!BUILDABLE_TERRAIN.has(getTerrainId(state, p.r, p.c))) return false;
      if (!isPassableTerrain(state, p.r, p.c)) return false;
      if (unitAt(state, p.r, p.c)) return false;
      return !state.builds.some(function (b) { return b.r === p.r && b.c === p.c; });
    });
  }

  function startBuild(state, workerId, r, c) {
    const u = getUnit(state, workerId);
    const err = activationError(state, u);
    if (err) return { ok: false, message: err };
    if (u.type !== 'worker') {
      return { ok: false, message: '只有罢工工人可以设立路障。' };
    }
    if (u.acted) return { ok: false, message: '该单位本回合已经行动过了。' };
    const adj = neighbors(state, u.r, u.c).some(function (p) { return p.r === r && p.c === c; });
    if (!adj) return { ok: false, message: '只能在相邻的空地设立路障。' };
    if (!BUILDABLE_TERRAIN.has(getTerrainId(state, r, c)) || !isPassableTerrain(state, r, c)) {
      return { ok: false, message: '只能在自己相邻的道路、水泥地或草地上设立路障。' };
    }
    if (unitAt(state, r, c)) {
      return { ok: false, message: '目标格不是空格。' };
    }
    if (state.builds.some(function (b) { return b.r === r && b.c === c; })) {
      return { ok: false, message: '该格已经有一处在建路障。' };
    }
    const build = {
      builderId: u.id,
      r: r,
      c: c,
      startedRound: state.round,
      completeRound: state.round + 1,
      failed: false,
      failReason: null
    };
    state.builds.push(build);
    u.acted = true;
    u.activated = true;
    addLog(state, u.name + ' 开始在 ' + coordLabel(r, c) + ' 设立路障。下一回合该单位不能激活；若被击退，施工失败。', 'terrain', actorLogSides(state, u));
    emitEffect(state, {
      type: 'buildStart',
      unitId: u.id,
      unitType: u.type,
      side: u.side,
      unitPos: { r: u.r, c: u.c },
      target: { r: r, c: c }
    });
    return { ok: true, build: build };
  }

  function endActivation(state, unitId) {
    const u = getUnit(state, unitId);
    if (!u) return { ok: false, message: '找不到单位。' };
    if (state.status !== 'playing') return { ok: false, message: '对局已经结束。' };
    if (u.side !== state.phase) return { ok: false, message: '现在不是该单位的阶段。' };
    if (getBuildForUnit(state, u.id)) return { ok: false, message: '该单位正在准备路障，本回合无法激活。' };
    if (u.activated) return { ok: false, message: '该单位本回合已经结束激活了。' };
    if (state.pendingPush) return { ok: false, message: '请先完成击退方向的选择。' };
    u.activated = true;
    addLog(state, u.name + ' 结束激活。', 'system', actorLogSides(state, u));
    return { ok: true };
  }

  function getJammersForInfo(state, unit) {
    if (!unit || unit.type !== 'info') return [];
    return state.units.filter(function (j) {
      return j.alive && j.type === 'jammer' &&
        hexDistance(j, unit) <= JAM_RADIUS;
    });
  }

  function minJammerDistance(state, pos) {
    let best = 99;
    state.units.forEach(function (u) {
      if (!u.alive || !u.placed || u.type !== 'jammer') return;
      const d = hexDistance(u, pos);
      if (d < best) best = d;
    });
    return best;
  }

  function isPositionJammed(state, pos) {
    return minJammerDistance(state, pos) <= JAM_RADIUS;
  }

  function isJammed(state, unit) {
    return getJammersForInfo(state, unit).length > 0;
  }

  function getJammedUnits(state) {
    return state.units.filter(function (u) { return u.alive && isJammed(state, u); });
  }

  function recoverAtRoundEnd(state, busyBuilderIds) {
    const recovered = [];
    state.units.forEach(function (u) {
      if (!u.alive) return;
      if (busyBuilderIds && busyBuilderIds.has(u.id)) return;
      if (u.attacked || u.moved || u.acted || u.boostUsed) return;
      if (u.sta >= u.maxSta) return;
      u.sta += 1;
      recovered.push({ side: u.side, text: u.name + '（' + u.sta + '/' + u.maxSta + '）' });
    });
    ['workers', 'police'].forEach(function (side) {
      const names = recovered.filter(function (r) { return r.side === side; }).map(function (r) { return r.text; });
      if (names.length) {
        addLog(state, '回合结束休整：' + names.join('、') + ' 各回复 1 点耐力。', 'rest', [side]);
      }
    });
    return recovered.length;
  }

  function processBuildsAtRoundEnd(state) {
    const due = state.builds.filter(function (b) { return b.completeRound === state.round; });
    due.forEach(function (b) {
      const builder = getUnit(state, b.builderId);
      const previousTerrain = getTerrainId(state, b.r, b.c);
      let reason = b.failReason;
      if (!builder || !builder.alive) {
        reason = 'removed';
      } else if (!reason) {
        if (!BUILDABLE_TERRAIN.has(getTerrainId(state, b.r, b.c))) {
          reason = 'terrain';
        } else if (unitAt(state, b.r, b.c)) {
          reason = 'occupied';
        } else if (!neighbors(state, builder.r, builder.c).some(function (p) { return p.r === b.r && p.c === b.c; })) {
          reason = 'displaced';
        }
      }
      if (!reason) {
        state.board[b.r][b.c] = 'barricade';
        addLog(state, '路障施工完成：' + coordLabel(b.r, b.c) + ' 变为路障。', 'terrain');
      } else if (reason === 'occupied') {
        addLog(state, '路障施工受阻：' + coordLabel(b.r, b.c) + ' 被单位占据，未能成功设立路障。', 'terrain');
      } else if (reason === 'terrain') {
        addLog(state, '路障施工失败：' + coordLabel(b.r, b.c) + ' 的地形已经改变。', 'terrain');
      } else if (reason === 'displaced') {
        addLog(state, '路障施工失败：' + (builder ? builder.name : '施工者') + ' 已不在目标格旁。', 'terrain', builder ? actorLogSides(state, builder) : null);
      }
      // 'pushed' 在击退发生时已经写入战报；'removed' 在单位被移除时已中止。
      emitEffect(state, {
        type: 'buildResult',
        success: !reason,
        reason: reason || null,
        target: { r: b.r, c: b.c },
        fromTerrain: previousTerrain,
        toTerrain: reason ? previousTerrain : 'barricade',
        builderId: b.builderId,
        builderPos: builder && builder.alive ? { r: builder.r, c: builder.c } : null
      });
    });
    state.builds = state.builds.filter(function (b) { return b.completeRound !== state.round; });
  }

  function processDroneEnergyAtRoundEnd(state) {
    state.units.forEach(function (u) {
      if (!u.alive || u.type !== 'drone') return;
      if (u.energyMax === undefined) u.energyMax = DRONE_ENERGY_MAX;
      if (u.energy === undefined) u.energy = u.energyMax;
      if (getTerrainId(state, u.r, u.c) === 'charger') {
        if (u.energy < u.energyMax) {
          u.energy = u.energyMax;
          addLog(state, u.name + ' 在充电桩充电，电量恢复至 ' + u.energy + '/' + u.energyMax + '。', 'system', actorLogSides(state, u));
        }
        return;
      }
      u.energy = Math.max(0, u.energy - 1);
      if (u.energy <= 0) {
        removeUnit(state, u);
        addLog(state, u.name + ' 电量耗尽，坠毁。', 'system', actorLogSides(state, u));
      } else {
        addLog(state, u.name + ' 电量下降至 ' + u.energy + '/' + u.energyMax + '。', 'system', actorLogSides(state, u));
      }
    });
  }

  function resolveRoundEnd(state) {
    if (!state.pressureStarted) {
      addLog(state, '舆论压力尚未触发：警方尚未破拆障碍物，信息员不增加压力。', 'pressure');
    } else {
      const infos = state.units.filter(function (u) {
        return u.alive && u.type === 'info';
      });
      let free = 0;
      let jammed = 0;
      infos.forEach(function (u) {
        if (isJammed(state, u)) {
          jammed++;
          addLog(state, u.name + ' 处于屏蔽范围内，未增加舆论压力。', 'pressure', actorLogSides(state, u));
          const jammers = getJammersForInfo(state, u);
          emitEffect(state, {
            type: 'jamBlock',
            unitId: u.id,
            unitType: u.type,
            side: u.side,
            infoPos: { r: u.r, c: u.c },
            jammers: jammers.map(function (j) {
              return { id: j.id, pos: { r: j.r, c: j.c } };
            }),
            pressure: state.pressure
          });
        } else {
          free++;
        }
      });
      if (free > 0) {
        state.pressure += free;
        addLog(state, '舆论结算：' + free + ' 名信息员未被屏蔽，压力 +' + free + '（' + state.pressure + '/' + state.pressureMax + '）。', 'pressure');
      } else if (infos.length === 0) {
        addLog(state, '场上已无信息员，舆论压力不增加。', 'pressure');
      } else {
        addLog(state, '所有信息员均被屏蔽，舆论压力不增加。', 'pressure');
      }
    }

    if (state.pressure >= state.pressureMax) {
      state.pressure = state.pressureMax;
      state.status = 'workers_win';
      state.winner = 'workers';
      state.reason = 'pressure';
      addLog(state, '舆论压力达到上限。警方失去行动合法性，工人方获胜。', 'result');
      return { ok: true, ended: true };
    }

    if (state.round >= state.roundLimit) {
      state.status = 'compromise';
      state.winner = null;
      state.reason = 'compromise';
      addLog(state, '第 ' + state.roundLimit + ' 回合结束，舆论压力未满 ' + state.pressureMax + '。双方接受妥协，对局结束。', 'result');
      return { ok: true, ended: true };
    }

    processDroneEnergyAtRoundEnd(state);

    // 对局继续时结算在建路障，然后处理休整：本回合没有移动、强行军或主动行动，
    // 且没有受到攻击、也没有参与路障施工的单位回复 1 点耐力。
    const busyBuilderIds = new Set(state.builds.map(function (b) { return b.builderId; }));
    processBuildsAtRoundEnd(state);
    recoverAtRoundEnd(state, busyBuilderIds);

    state.round += 1;
    state.phase = 'police';
    state.units.forEach(function (u) {
      u.activated = false;
      u.moved = false;
      u.acted = false;
      u.boostUsed = false;
      u.attacked = false;
    });
    addLog(state, '第 ' + state.round + ' 回合开始。警察方先行动。', 'system');
    return { ok: true, ended: false };
  }

  function endPhase(state) {
    if (state.status !== 'playing') return { ok: false, message: '对局已经结束。' };
    if (state.stage === 'deploy') return { ok: false, message: '部署阶段尚未结束。' };
    if (state.pendingPush) return { ok: false, message: '请先完成击退方向的选择。' };
    if (state.phase === 'police') {
      state.phase = 'workers';
      addLog(state, '警察阶段结束，工人阶段开始。', 'system');
      return { ok: true, phase: 'workers' };
    }
    return resolveRoundEnd(state);
  }

  function pressureSegments(state) {
    return Math.min(state.pressureMax, state.pressure);
  }

  function getStatusText(state) {
    if (state.status === 'workers_win') {
      if (state.reason === 'pressure') return '舆论压力达到上限，警方失败，工人方获胜。';
      return '工人方获胜。';
    }
    if (state.status === 'police_win') {
      if (state.reason === 'organizers') return '所有组织者被捕，工人方失败，警察方获胜。';
      return '警察方获胜。';
    }
    if (state.status === 'compromise') {
      return '第 ' + state.roundLimit + ' 回合结束，舆论压力未满 ' + state.pressureMax + '。双方接受妥协。';
    }
    return getPhaseName(state.phase, state);
  }

  function getSideName(side) {
    return SIDE_NAMES[side] || side;
  }

  function getPhaseName(phase, state) {
    if (state && state.stage === 'deploy') return (SIDE_NAMES[phase] || phase) + '部署';
    return PHASE_NAMES[phase] || phase;
  }

  function getUnitTypeDef(type) {
    return UNIT_TYPES[type] || null;
  }

  return {
    ROWS: ROWS,
    COLS: COLS,
    ROUND_LIMIT: ROUND_LIMIT,
    PRESSURE_MAX: PRESSURE_MAX,
    JAM_RADIUS: JAM_RADIUS,
    MAX_BOARD_SIZE: MAX_BOARD_SIZE,
    MAX_HEIGHT: MAX_HEIGHT,
    DRONE_ENERGY_MAX: DRONE_ENERGY_MAX,
    DRONE_CHARGER: DRONE_CHARGER,
    deriveDeployZones: deriveDeployZones,
    COL_LABELS: COL_LABELS,
    TERRAIN: TERRAIN,
    UNIT_TYPES: UNIT_TYPES,
    BOARD_LAYOUT: BOARD_LAYOUT,
    UNIT_SETUP: UNIT_SETUP,
    SCENARIOS: SCENARIOS,
    DEFAULT_SCENARIO_ID: DEFAULT_SCENARIO_ID,
    DEFAULT_UNIT_COUNTS: DEFAULT_UNIT_COUNTS,
    UNIT_TYPE_ORDER: UNIT_TYPE_ORDER,
    normalizeScenario: normalizeScenario,
    normalizePlayers: normalizePlayers,
    registerScenarios: registerScenarios,
    hasHumanSeatOnSide: hasHumanSeatOnSide,
    hasAISeatOnSide: hasAISeatOnSide,
    isAIControlledUnit: isAIControlledUnit,
    createGame: createGame,
    getDeploymentOptions: getDeploymentOptions,
    deployUnit: deployUnit,
    endDeployment: endDeployment,
    autoDeploySide: autoDeploySide,
    aiNextStep: aiNextStep,
    aiTakeTurn: aiTakeTurn,
    addLog: addLog,
    getUnit: getUnit,
    unitAt: unitAt,
    airUnitAt: airUnitAt,
    getBuildForUnit: getBuildForUnit,
    getTerrain: getTerrain,
    getTerrainId: getTerrainId,
    heightAt: heightAt,
    isPassableTerrain: isPassableTerrain,
    unitStealth: unitStealth,
    effectiveObservation: effectiveObservation,
    climbStaminaCost: climbStaminaCost,
    heightAttackCost: heightAttackCost,
    coordLabel: coordLabel,
    columnLabel: columnLabel,
    inBounds: inBounds,
    neighbors: neighbors,
    hexDistance: hexDistance,
    hasLineOfSight: hasLineOfSight,
    canUnitSeePosition: canUnitSeePosition,
    getVisionHexes: getVisionHexes,
    isUnitVisibleToSide: isUnitVisibleToSide,
    getVulnerability: getVulnerability,
    activationError: activationError,
    canSelectUnit: canSelectUnit,
    canBoost: canBoost,
    forceMarch: forceMarch,
    canUndoForceMarch: canUndoForceMarch,
    undoForceMarch: undoForceMarch,
    getReachable: getReachable,
    moveUnit: moveUnit,
    getAttackTargets: getAttackTargets,
    previewAttack: previewAttack,
    performAttack: performAttack,
    choosePush: choosePush,
    effectsSince: effectsSince,
    EVENT_CARD_DEFS: EVENT_CARD_DEFS,
    EVENT_CARD_USES: EVENT_CARD_USES,
    CUSTOM_UNIT_MAX: CUSTOM_UNIT_MAX,
    createEventCardState: createEventCardState,
    ensureEventCards: ensureEventCards,
    ensurePlayerEventCards: ensurePlayerEventCards,
    getPlayerEventCardStatuses: getPlayerEventCardStatuses,
    canUsePlayerEventCard: canUsePlayerEventCard,
    usePlayerEventCard: usePlayerEventCard,
    getEventNetworkUnits: getEventNetworkUnits,
    canUseEventCard: canUseEventCard,
    getEventCardStatus: getEventCardStatus,
    useEventCard: useEventCard,
    getBalanceNetwork: getBalanceNetwork,
    performBalance: performBalance,
    getBreachOptions: getBreachOptions,
    performBreach: performBreach,
    getChargerBuildOptions: getChargerBuildOptions,
    performBuildCharger: performBuildCharger,
    getDismantleOptions: getDismantleOptions,
    performDismantle: performDismantle,
    getBuildOptions: getBuildOptions,
    startBuild: startBuild,
    endActivation: endActivation,
    isJammed: isJammed,
    getJammedUnits: getJammedUnits,
    getJammersForInfo: getJammersForInfo,
    endPhase: endPhase,
    pressureSegments: pressureSegments,
    getStatusText: getStatusText,
    getSideName: getSideName,
    getPhaseName: getPhaseName,
    getUnitTypeDef: getUnitTypeDef
  };
});

