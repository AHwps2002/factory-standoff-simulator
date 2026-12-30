/* global FactoryStandoffEngine */
(function () {
  'use strict';

  const E = window.FactoryStandoffEngine;
  const SQRT3 = Math.sqrt(3);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const HEX_SIZE = 50;
  const ORIGIN_X = 52;
  const ORIGIN_Y = 58;

  function boardViewWidth(cols) {
    return ORIGIN_X + (cols - 0.5) * SQRT3 * HEX_SIZE + 92;
  }

  function boardViewHeight(rows) {
    return ORIGIN_Y + (rows - 1) * 1.5 * HEX_SIZE + 59;
  }

  const OBLIQUE_SKEW_X = -0.20;
  const OBLIQUE_SCALE_Y = 0.44;
  const OBLIQUE_HEIGHT = 7;
  const OBLIQUE_MIN_Y = -60;

  function boardViewDimensions(cols, rows) {
    if (boardStyle !== '2.5d') {
      return { width: boardViewWidth(cols), height: boardViewHeight(rows), minX: 0, minY: 0 };
    }
    const yMax = (rows - 1) * 1.5 * HEX_SIZE;
    const boardW = boardViewWidth(cols);
    const minX = Math.min(0, ORIGIN_X + yMax * OBLIQUE_SKEW_X) - 20;
    const maxX = boardW + Math.max(0, yMax * OBLIQUE_SKEW_X);
    const bottom = ORIGIN_Y + yMax * OBLIQUE_SCALE_Y + 75;
    return { width: maxX - minX, height: bottom - OBLIQUE_MIN_Y, minX: minX, minY: OBLIQUE_MIN_Y };
  }

  function boardViewBox(cols, rows) {
    const dims = boardViewDimensions(cols, rows);
    return dims.minX.toFixed(2) + ' ' + dims.minY.toFixed(2) + ' ' + dims.width.toFixed(2) + ' ' + dims.height.toFixed(2);
  }

  function obliqueProject(x, y, z) {
    const bx = x - ORIGIN_X;
    const by = y - ORIGIN_Y;
    return {
      x: ORIGIN_X + bx + by * OBLIQUE_SKEW_X,
      y: ORIGIN_Y + by * OBLIQUE_SCALE_Y - (z || 0) * OBLIQUE_HEIGHT
    };
  }

  function hexCornerPoints(center) {
    const points = [];
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 180) * (60 * i - 90);
      points.push({
        x: center.x + HEX_SIZE * Math.cos(angle),
        y: center.y + HEX_SIZE * Math.sin(angle)
      });
    }
    return points;
  }

  function projectedHexPoints(r, c, z) {
    return hexCornerPoints(centerFor(r, c)).map(function (point) {
      return obliqueProject(point.x, point.y, z || 0);
    });
  }

  function pointsAttribute(points) {
    return points.map(function (point) {
      return point.x.toFixed(2) + ',' + point.y.toFixed(2);
    }).join(' ');
  }

  function obliqueSideHtml(r, c, height, terrainId) {
    if (!height) return '';
    const base = projectedHexPoints(r, c, 0);
    const top = projectedHexPoints(r, c, height);
    const color = MINIMAP_COLORS[terrainId] || '#3a424a';
    let html = '';
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      html += '<polygon class="hex-side" points="' +
        pointsAttribute([base[i], base[j], top[j], top[i]]) +
        '" fill="' + color + '" fill-opacity="0.92" stroke="rgba(0,0,0,0.28)" stroke-width="0.7"/>';
    }
    return html;
  }

  function terrainModelHtml(terrainId, center) {
    const inner = {
      building: '<ellipse class="terrain-model-shadow" cx="0" cy="12" rx="31" ry="10"/>' +
        '<rect class="terrain-model-wall" x="-27" y="-26" width="54" height="37" rx="2"/>' +
        '<path class="terrain-model-roof" d="M-31 -26 L0 -42 L31 -26 Z"/>' +
        '<rect class="terrain-model-window" x="-20" y="-15" width="13" height="9"/>' +
        '<rect class="terrain-model-window" x="7" y="-15" width="13" height="9"/>' +
        '<path class="terrain-model-edge" d="M-19 -6V4M19 -6V4"/>',
      house: '<ellipse class="terrain-model-shadow" cx="0" cy="11" rx="25" ry="8"/>' +
        '<rect class="terrain-model-wall house" x="-20" y="-18" width="40" height="28" rx="2"/>' +
        '<path class="terrain-model-roof house" d="M-25 -18 L0 -33 L25 -18 Z"/>' +
        '<rect class="terrain-model-window" x="-12" y="-10" width="10" height="8"/>' +
        '<rect class="terrain-model-window" x="3" y="-10" width="10" height="8"/>',
      wall: '<ellipse class="terrain-model-shadow" cx="0" cy="9" rx="28" ry="7"/>' +
        '<path class="terrain-model-wall wall" d="M-29 6V-17H29V6Z"/>' +
        '<path class="terrain-model-edge" d="M-29 -7H29M-14 -17V6M0 -17V6M14 -17V6"/>',
      barricade: '<ellipse class="terrain-model-shadow" cx="0" cy="8" rx="27" ry="7"/>' +
        '<path class="terrain-model-wall barricade" d="M-27 5V-8H27V5Z"/>' +
        '<path class="terrain-model-stripe" d="M-21 -8L-15 5M-7 -8L-1 5M7 -8L13 5M21 -8L27 5"/>',
      wire: '<path class="terrain-model-fence" d="M-25 6V-20M-9 6V-25M9 6V-25M25 6V-20"/>' +
        '<path class="terrain-model-wire" d="M-27 -16Q0 -28 27 -16M-27 -8Q0 -19 27 -8"/>' +
        '<path class="terrain-model-wire" d="M-25 -22L25 -22M-25 -13L25 -13"/>',
      shutter: '<ellipse class="terrain-model-shadow" cx="0" cy="9" rx="24" ry="7"/>' +
        '<path class="terrain-model-wall shutter" d="M-22 5V-29H22V5Z"/>' +
        '<path class="terrain-model-edge" d="M-22 -17H22M-22 -6H22M0 -29V5"/>',
      forest: '<ellipse class="terrain-model-shadow" cx="0" cy="10" rx="28" ry="8"/>' +
        '<path class="terrain-model-trunk" d="M-16 8V-13M0 9V-17M16 8V-12"/>' +
        '<path class="terrain-model-canopy" d="M-16 -13C-27 -15-29 -28-17 -31C-17 -41-2 -43 0 -32C10 -40 21 -32 17 -23C28 -19 24 -7 13 -8C5 1-7-1-16 -13Z"/>',
      bush: '<ellipse class="terrain-model-shadow" cx="0" cy="8" rx="25" ry="7"/>' +
        '<ellipse class="terrain-model-bush" cx="-14" cy="-3" rx="13" ry="11"/>' +
        '<ellipse class="terrain-model-bush" cx="4" cy="-8" rx="15" ry="13"/>' +
        '<ellipse class="terrain-model-bush" cx="17" cy="0" rx="11" ry="9"/>',
      charger: '<ellipse class="terrain-model-shadow" cx="0" cy="9" rx="18" ry="6"/>' +
        '<rect class="terrain-model-charger-post" x="-6" y="-25" width="12" height="34" rx="4"/>' +
        '<circle class="terrain-model-charger-light" cx="0" cy="-29" r="8"/>' +
        '<path class="terrain-model-charger-bolt" d="M1 -34L-5 -27H1L-2 -21L6 -29H0Z"/>',
      gap: '<ellipse class="terrain-model-shadow" cx="0" cy="7" rx="24" ry="6"/>' +
        '<path class="terrain-model-wall gap" d="M-26 5V-9L-8 -5V5ZM8 -5L26 -9V5H8Z"/>',
      gate: '<path class="terrain-model-fence" d="M-25 6V-20M25 6V-20"/>' +
        '<path class="terrain-model-wire" d="M-25 -13H25M-25 -5H25"/>'
    }[terrainId];
    if (!inner) return '';
    return '<g class="terrain-model ' + terrainId + '" pointer-events="none" transform="translate(' +
      center.x.toFixed(1) + ',' + center.y.toFixed(1) + ') scale(0.82)">' + inner + '</g>';
  }

  const UNIT_ICON_TEMPLATES = ['工', '组', '信', '警', '水', '屏', '械', '机', '盾', '犬', '骑', '医', '狙', '爆', '消', '记', '志', '无'];
  const ABILITY_ICON_TEMPLATES = ['🧱', '🔗', '📣', '💦', '📡', '🛠', '🔌', '🛰', '⚔', '🛡', '🎯', '💥', '🚑', '🚫', '⭐', '⏹'];
  const EVENT_CARD_ICON_TEMPLATES = ['★', '📣', '📻', '💧', '🛠', '🔌', '🛰', '⚔', '🛡', '💥', '📰', '🤝', '🚨', '🎯', '📊', '🧰'];
  const ATTACK_EFFECT_TEMPLATES = [
    { id: 'slash', label: '斩击' },
    { id: 'impact', label: '重击' },
    { id: 'water', label: '水柱' },
    { id: 'shock', label: '电击' },
    { id: 'flame', label: '火焰' },
    { id: 'beam', label: '光束' },
    { id: 'none', label: '无特效' }
  ];
  const ABILITY_EFFECT_TEMPLATES = [
    { id: 'worker', label: '设立路障' },
    { id: 'organizer', label: '串联平衡' },
    { id: 'info', label: '舆论压力' },
    { id: 'officer', label: '近战 / 拆除' },
    { id: 'water', label: '水炮射击' },
    { id: 'jammer', label: '屏蔽舆论' },
    { id: 'engineer', label: '破障 / 修建充电桩' },
    { id: 'drone', label: '空中侦察 / 充电' }
  ];
  const EVENT_CARD_EFFECT_TEMPLATES = [
    { id: 'pressure', label: '降低舆论压力' },
    { id: 'pressure_up', label: '增加舆论压力' },
    { id: 'heal_network', label: '回复串联网络耐力' },
    { id: 'heal_all', label: '回复己方所有单位耐力' }
  ];
  const EVENT_CARD_TEMPLATES = [
    { id: 'tpl-pr', name: '网络公关', icon: '📣', effect: 'pressure', amount: 2, ownerPlayer: 1, uses: 1, desc: '降低 2 点舆论压力。' },
    { id: 'tpl-rally', name: '即兴演讲', icon: '📻', effect: 'heal_network', amount: 1, ownerPlayer: 2, uses: 1, desc: '所有被组织者串联的单位恢复 1 点耐力。' },
    { id: 'tpl-rest', name: '全体休整', icon: '🤝', effect: 'heal_all', amount: 1, ownerPlayer: 1, uses: 1, desc: '己方所有单位恢复 1 点耐力。' },
    { id: 'tpl-flood', name: '紧急降温', icon: '💧', effect: 'pressure', amount: 3, ownerPlayer: 1, uses: 1, desc: '降低 3 点舆论压力。' },
    { id: 'tpl-rumor', name: '谣言扩散', icon: '📰', effect: 'pressure_up', amount: 1, ownerPlayer: 2, uses: 1, desc: '增加 1 点舆论压力。' }
  ];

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
    gate: '开',
    bush: '灌',
    forest: '林',
    house: '楼',
    charger: '充'
  };

  const START_QUOTES = [
    { zh: '秩序不是让所有人沉默，而是让每一种声音都能被听见。', en: 'Order is not making everyone silent; it is making every voice heard.', sourceZh: '《哈兰工人报》创刊号社论', sourceEn: "Harlan Workers' Gazette, inaugural editorial" },
    { zh: '工厂的大门可以关闭，工人的申诉不能被关在门外。', en: "Factory gates can close; workers' grievances cannot be locked outside.", sourceZh: '罢工委员会公开信', sourceEn: 'Strike Committee open letter' },
    { zh: '法律若只在围栏外生效，它就只是另一道路障。', en: 'If the law only applies outside the fence, it is just another barricade.', sourceZh: '《厂区通讯》评论', sourceEn: 'Factory Dispatch, commentary' },
    { zh: '警察的职责是保护人，而不是替权力遮住人。', en: 'The duty of police is to protect people, not to hide them from power.', sourceZh: '哈兰警局内部伦理备忘录', sourceEn: 'Harlan Police Department ethics memorandum' },
    { zh: '每一道路障背后，都有一句没有被听见的话。', en: 'Behind every barricade is a sentence that was not heard.', sourceZh: '现场调解员笔记', sourceEn: "On-site mediator's notes" },
    { zh: '没有正义的稳定，只是被推迟的冲突。', en: 'Stability without justice is only conflict postponed.', sourceZh: '地方调解委员会纪要', sourceEn: 'Local Mediation Committee minutes' },
    { zh: '把抗议者当敌人，和平就会离谈判桌更远。', en: 'Treat protesters as enemies, and peace moves farther from the table.', sourceZh: '谈判桌边的便条', sourceEn: 'Note at the negotiation table' },
    { zh: '真正的秩序不靠压住声音，而靠回应诉求。', en: 'True order is not built by suppressing voices, but by answering grievances.', sourceZh: '市长办公室备忘录', sourceEn: "Mayor's Office memorandum" },
    { zh: '制服的分量，在于它站在谁的前面。', en: 'The weight of a uniform lies in whom it stands in front of.', sourceZh: '巡警值勤手册·边注', sourceEn: "Patrol Officer's Field Manual, marginal note" },
    { zh: '路障拦得住车辆，拦不住被忽视太久的人。', en: 'A barricade can stop a vehicle; it cannot stop people who have been ignored too long.', sourceZh: '《工厂门口》现场笔记', sourceEn: 'Notes from the Factory Gate' },
    { zh: '工会不是麻烦，它是把冲突变成谈判的方式。', en: 'A union is not a nuisance; it is a way to turn conflict into negotiation.', sourceZh: '工会夜校讲义', sourceEn: 'Union night-school handout' },
    { zh: '如果法律只服务于厂房，它就不是所有人的法律。', en: "If the law serves only the factory, it is not everyone's law.", sourceZh: '工人代表会议记录', sourceEn: "Workers' Delegate Meeting minutes" },
    { zh: '秩序与自由并非天敌；滥用其一，才会制造另一个。', en: 'Order and liberty are not natural enemies; abusing one creates the other.', sourceZh: '哈兰公共图书馆读书会记录', sourceEn: 'Harlan Public Library reading group minutes' },
    { zh: '每一条生产线背后，都是一群有名字的人。', en: 'Behind every production line is a group of people with names.', sourceZh: '《哈兰信使报》社论', sourceEn: 'Harlan Courier editorial' },
    { zh: '政治的第一步，是承认冲突真实存在。', en: 'The first step of politics is to admit that conflict is real.', sourceZh: '市议会听证记录', sourceEn: 'City Council hearing record' },
    { zh: '警察和工人之间，不该只剩下盾牌与路障。', en: 'Between police and workers, there should be more than shields and barricades.', sourceZh: '匿名巡警', sourceEn: 'Anonymous patrol officer' },
    { zh: '和平不是没有冲突，而是冲突不必用暴力收场。', en: 'Peace is not the absence of conflict, but conflict that does not have to end in violence.', sourceZh: '地方教堂调解会记录', sourceEn: 'Local church mediation record' },
    { zh: '权力需要边界，诉求需要出口。', en: 'Power needs limits; grievances need an exit.', sourceZh: '独立观察员报告', sourceEn: 'Independent observer report' },
    { zh: '至今一切社会的历史都是阶级斗争的历史。', en: 'The history of all hitherto existing society is the history of class struggles.', sourceZh: '马克思、恩格斯《共产党宣言》（1848）', sourceEn: 'Karl Marx and Friedrich Engels, The Communist Manifesto (1848)', fictional: false },
    { zh: '全世界无产者，联合起来！', en: 'Workers of the world, unite!', sourceZh: '马克思、恩格斯《共产党宣言》（1848）', sourceEn: 'Karl Marx and Friedrich Engels, The Communist Manifesto (1848)', fictional: false },
    { zh: '工人阶级的解放必须由工人阶级自己来争取。', en: 'The emancipation of the working classes must be conquered by the working classes themselves.', sourceZh: '马克思《国际工人协会共同章程》（1864）', sourceEn: 'Karl Marx, General Rules of the International Working Men\'s Association (1864)', fictional: false },
    { zh: '哲学家们只是用不同的方式解释世界，而问题在于改变世界。', en: 'The philosophers have only interpreted the world in various ways; the point is to change it.', sourceZh: '马克思《关于费尔巴哈的提纲》（1845）', sourceEn: 'Karl Marx, Theses on Feuerbach (1845)', fictional: false },
    { zh: '各尽所能，按需分配。', en: 'From each according to his ability, to each according to his needs.', sourceZh: '马克思《哥达纲领批判》（1875）', sourceEn: 'Karl Marx, Critique of the Gotha Programme (1875)', fictional: false },
    { zh: '无产者在这个革命中失去的只是锁链。他们获得的将是整个世界。', en: 'The proletarians have nothing to lose but their chains. They have a world to win.', sourceZh: '马克思、恩格斯《共产党宣言》（1848）', sourceEn: 'Karl Marx and Friedrich Engels, The Communist Manifesto (1848)', fictional: false },
    { zh: '自由始终是不同思想者的自由。', en: 'Freedom is always the freedom of the one who thinks differently.', sourceZh: '罗莎·卢森堡《俄国革命》（1918）', sourceEn: 'Rosa Luxemburg, The Russian Revolution (1918)', fictional: false },
    { zh: '只要还有下层阶级，我就在其中；只要还有罪犯，我就是其中之一；只要还有灵魂被关在监狱里，我就不是自由的。', en: 'While there is a lower class, I am in it; while there is a criminal element, I am of it; while there is a soul in prison, I am not free.', sourceZh: '尤金·V·德布斯，1918年坎顿演讲', sourceEn: 'Eugene V. Debs, speech in Canton, Ohio (1918)', fictional: false },
    { zh: '权力不会在没有要求的情况下让步。过去不会，将来也不会。', en: 'Power concedes nothing without a demand. It never did and it never will.', sourceZh: '弗雷德里克·道格拉斯，1857年西印度群岛解放演讲', sourceEn: 'Frederick Douglass, West India Emancipation speech (1857)', fictional: false },
    { zh: '警察就是公众，公众就是警察。', en: 'The police are the public and the public are the police.', sourceZh: '罗伯特·皮尔《皮尔原则》（传统归属）', sourceEn: 'Sir Robert Peel, Peelian Principles (attributed)', fictional: false },
    { zh: '没有力量的正义是软弱的；没有正义的力量是暴政。', en: 'Justice without force is powerless; force without justice is tyrannical.', sourceZh: '布莱兹·帕斯卡《思想录》（1670）', sourceEn: 'Blaise Pascal, Pensées (1670)', fictional: false },
    { zh: '人民，只有人民，才是创造世界历史的动力。', en: 'The people, and the people alone, are the motive force in the making of world history.', sourceZh: '毛泽东《论联合政府》（1945）', sourceEn: 'Mao Zedong, On Coalition Government (1945)', fictional: false },
    { zh: '全心全意地为人民服务，一刻也不脱离群众。', en: 'Serve the people wholeheartedly and never for a moment divorce yourself from the masses.', sourceZh: '毛泽东《论联合政府》（1945）', sourceEn: 'Mao Zedong, On Coalition Government (1945)', fictional: false },
    { zh: '星星之火，可以燎原。', en: 'A single spark can start a prairie fire.', sourceZh: '毛泽东《星星之火，可以燎原》（1930）', sourceEn: 'Mao Zedong, A Single Spark Can Start a Prairie Fire (1930)', fictional: false },
    { zh: '一切反动派都是纸老虎。', en: 'All reactionaries are paper tigers.', sourceZh: '毛泽东《和美国记者安娜·路易斯·斯特朗的谈话》（1946）', sourceEn: 'Mao Zedong, Talk with the American Correspondent Anna Louise Strong (1946)', fictional: false },
    { zh: '军民团结如一人，试看天下谁能敌。', en: 'If the army and the people are united as one, who in the world can match them?', sourceZh: '毛泽东《八连颂》（1963）', sourceEn: 'Mao Zedong, Ode to the Eighth Company (1963)', fictional: false }
  ];
  let currentQuoteIndex = Math.floor(Math.random() * START_QUOTES.length);

  const VEHICLE_TYPES = { water: true, jammer: true, engineer: true };
  const UNIT_ICON_SHAPES = {
    worker: `
      <path d="M5 21.5h22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
      <path d="M8 20.5c0-6.5 2.9-11 8-11s8 4.5 8 11z" fill="currentColor"/>
      <path d="M14.5 10V7.5h3V10" fill="currentColor"/>
    `,
    organizer: `
      <path d="M5.5 13.5L17 8v16L5.5 18.5z" fill="currentColor"/>
      <path d="M8.5 18v6.5H14V20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M20.5 12.5c1.7 2.2 2.6 4.4 2.6 7s-.9 4.8-2.6 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M24.2 9.8c2.4 3 3.6 6.2 3.6 9.7s-1.2 6.7-3.6 9.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    `,
    info: `
      <rect x="4" y="7" width="10" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2.2"/>
      <path d="M7.5 10h3M7.5 19h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      <rect x="16" y="10" width="12" height="9" rx="1.5" fill="none" stroke="currentColor" stroke-width="2.2"/>
      <path d="M12.5 22h18.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
    `,
    officer: `
      <path d="M16 4l10 4v8.5c0 5.8-4.2 9.7-10 11.5-5.8-1.8-10-5.7-10-11.5V8z" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M16 9l2 4.2 4.6.6-3.4 3.2.8 4.6-4-2.2-4 2.2.8-4.6-3.4-3.2 4.6-.6z" fill="currentColor"/>
    `,
    water: `
      <path d="M16 4.5c4.8 6 7.6 9.7 7.6 13.8a7.6 7.6 0 0 1-15.2 0c0-4.1 2.8-7.8 7.6-13.8z" fill="currentColor"/>
      <circle cx="7" cy="14" r="2" fill="currentColor"/>
      <circle cx="25" cy="12.5" r="2" fill="currentColor"/>
      <circle cx="24.5" cy="23" r="1.6" fill="currentColor"/>
    `,
    jammer: `
      <circle cx="16" cy="22" r="2.6" fill="currentColor"/>
      <path d="M10.5 16.5c3.2-3.2 7.8-3.2 11 0M6.5 12.5c5.2-5.2 13.8-5.2 19 0M2.5 8.5c7.2-7.2 19.8-7.2 27 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M5 27L27 5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    `,
    engineer: `
      <circle cx="16" cy="16" r="7.2" fill="none" stroke="currentColor" stroke-width="4"/>
      <circle cx="16" cy="16" r="2.2" fill="currentColor"/>
      <path d="M16 2.5v4.5M16 25v4.5M2.5 16H7M25 16h4.5M6.5 6.5l3.2 3.2M22.3 22.3l3.2 3.2M25.5 6.5l-3.2 3.2M9.7 22.3l-3.2 3.2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    `,
    drone: `
      <path d="M9.5 9.5l13 13M22.5 9.5l-13 13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="8" cy="8" r="3.2" fill="currentColor"/>
      <circle cx="24" cy="8" r="3.2" fill="currentColor"/>
      <circle cx="8" cy="24" r="3.2" fill="currentColor"/>
      <circle cx="24" cy="24" r="3.2" fill="currentColor"/>
      <circle cx="16" cy="16" r="3" fill="currentColor"/>
    `
  };
  const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const ROOM_LENGTH = 5;
  const SAVED_MAPS_KEY = 'factory-standoff-maps-v1';
  const SAVED_GAMES_KEY = 'factory-standoff-saves-v1';
  const SAVE_SLOT_COUNT = 3;
  const CHAT_MAX_MESSAGES = 100;
  const CHAT_MAX_LENGTH = 300;
  const MAX_ONLINE_PLAYERS = 12;
  const AI_STEP_DELAY = 850;

  const els = {};

  let game = null;
  let selectedId = null;
  let actionMode = null; // 'breach' | 'dismantle' | 'build'
  let resultShown = false;
  let resultTimer = null;
  let toastTimer = null;
  let online = null;
  let onlineTab = 'create';
  let onlineLobbyRooms = [];
  let onlineLobbyTimer = null;
  let onlineLobbyLoading = false;
  let onlineLobbyError = false;
  let onlineRoomHeartbeat = null;
  let onlineRoomPublishAt = 0;
  let onlineHostMqttClient = null;
  let onlineLobbyMqttClient = null;
  let onlineLobbyRoomsMap = new Map();
  let chatOpen = false;
  let chatMessages = [];
  let chatUnread = 0;
  let chatSeq = 0;
  let localMode = 'hotseat'; // 'hotseat' | 'ai' | 'watch'
  let humanSide = 'police';
  let currentScenario = null;
  let currentSetup = {
    mode: 'hotseat',
    humanSide: 'police',
    deployment: true,
    scenarioId: E.DEFAULT_SCENARIO_ID,
    aiSeats: []
  };
  let aiTimer = null;
  let aiStepLabel = '';
  let setupAiSeats = [];
  let setupAiSeq = 1;
  let colorMode = 'faction';
  let colorTheme = 'dark';
  let boardStyle = 'flat';
  let hiddenPanels = { unitRoster: false, eventCards: false, menu: false };
  let soundEnabled = true;
  let audioContext = null;
  let voice = null;
  let lastInteractionAt = 0;
  let battleRecord = null;
  let tutorialIndex = 0;
  let battleRecordSignature = '';
  let replay = null;
  let replayTimer = null;
  let lastEffectId = 0;
  let hoverAttackId = null;
  let fxTimers = [];
  let setupContext = 'local';
  let editorDraft = null;
  let editorPaint = 'road';
  let editorHeightMode = false;
  let editorDeploySide = null;
  let pendingEditorScenario = null;
  let gameZoom = 1;
  let editorZoom = 1;
  let activeEditorUnitId = null;
  let activeEditorCardId = null;
  let storyState = null;
  let storyProgress = [];
  let storyAllUnlocked = false;
  let storyPendingMissionId = null;
  let storyProgressLoaded = false;
  let mapDialogueTimer = null;

  function cacheEls() {
    els.startScreen = document.getElementById('startScreen');
    els.startLocalBtn = document.getElementById('startLocalBtn');
    els.startStoryBtn = document.getElementById('startStoryBtn');
    els.startSettingsBtn = document.getElementById('startSettingsBtn');
    els.startEditorBtn = document.getElementById('startEditorBtn');
    els.startTutorialBtn = document.getElementById('startTutorialBtn');
    els.startOnlineBtn = document.getElementById('startOnlineBtn');
    els.startRulesBtn = document.getElementById('startRulesBtn');
    els.startQuickBtn = document.getElementById('startQuickBtn');
    els.startUnitStrip = document.getElementById('startUnitStrip');
    els.startQuote = document.getElementById('startQuote');
    els.startQuoteSource = document.getElementById('startQuoteSource');
    els.startQuoteRefreshBtn = document.getElementById('startQuoteRefreshBtn');
    els.startContinueBtn = document.getElementById('startContinueBtn');
    els.startLoadBtn = document.getElementById('startLoadBtn');
    els.startLanguageSelect = document.getElementById('startLanguageSelect');
    els.topLanguageSelect = document.getElementById('topLanguageSelect');
    els.colorModeBtn = document.getElementById('colorModeBtn');
    els.tutorialBtn = document.getElementById('tutorialBtn');
    els.tutorialDialog = document.getElementById('tutorialDialog');
    els.closeTutorialX = document.getElementById('closeTutorialX');
    els.tutorialCloseBtn = document.getElementById('tutorialCloseBtn');
    els.tutorialPrevBtn = document.getElementById('tutorialPrevBtn');
    els.tutorialNextBtn = document.getElementById('tutorialNextBtn');
    els.tutorialPracticeBtn = document.getElementById('tutorialPracticeBtn');
    els.tutorialProgress = document.getElementById('tutorialProgress');
    els.tutorialContent = document.getElementById('tutorialContent');
    els.board = document.getElementById('board');
    els.boardScroll = document.getElementById('boardScroll');
    els.gameMinimap = document.getElementById('gameMinimap');
    els.gameZoomOut = document.getElementById('gameZoomOut');
    els.gameZoomIn = document.getElementById('gameZoomIn');
    els.gameZoomReset = document.getElementById('gameZoomReset');
    els.gameZoomLabel = document.getElementById('gameZoomLabel');
    els.opponentCards = document.getElementById('opponentCards');
    els.ownCards = document.getElementById('ownCards');
    els.unitRosterPanel = document.getElementById('unitRosterPanel');
    els.unitRosterCollapseBtn = document.getElementById('unitRosterCollapseBtn');
    els.eventPanel = document.getElementById('eventPanel');
    els.eventCollapseBtn = document.getElementById('eventCollapseBtn');
    els.menuCollapseBtn = document.getElementById('menuCollapseBtn');
    els.menuActions = document.getElementById('menuActions');
    els.unitRoster = document.getElementById('unitRoster');
    els.unitRosterKicker = document.getElementById('unitRosterKicker');
    els.unitRosterTitle = document.getElementById('unitRosterTitle');
    els.mapDialogue = document.getElementById('mapDialogue');
    els.settingsBtn = document.getElementById('settingsBtn');
    els.settingsDialog = document.getElementById('settingsDialog');
    els.themeSelect = document.getElementById('themeSelect');
    els.boardStyleSelect = document.getElementById('boardStyleSelect');
    els.colorModeSelect = document.getElementById('colorModeSelect');
    els.closeSettingsX = document.getElementById('closeSettingsX');
    els.closeSettingsBtn = document.getElementById('closeSettingsBtn');
    els.visionSide = document.getElementById('visionSide');
    els.boardTitle = document.getElementById('boardTitle');
    els.boardDims = document.getElementById('boardDims');
    els.boardRounds = document.getElementById('boardRounds');
    els.roundValue = document.getElementById('roundValue');
    els.phaseValue = document.getElementById('phaseValue');
    els.pressureValue = document.getElementById('pressureValue');
    els.pressureBar = document.getElementById('pressureBar');
    els.chargeValue = document.getElementById('chargeValue');
    els.endPhaseBtn = document.getElementById('endPhaseBtn');
    els.skipAiBtn = document.getElementById('skipAiBtn');
    els.attackPreview = document.getElementById('attackPreview');
    els.replayBar = document.getElementById('replayBar');
    els.replayInfo = document.getElementById('replayInfo');
    els.replaySlider = document.getElementById('replaySlider');
    els.replayPrevBtn = document.getElementById('replayPrevBtn');
    els.replayPlayBtn = document.getElementById('replayPlayBtn');
    els.replayNextBtn = document.getElementById('replayNextBtn');
    els.replayCloseBtn = document.getElementById('replayCloseBtn');
    els.exportReportBtn = document.getElementById('exportReportBtn');
    els.exportGlobalReportBtn = document.getElementById('exportGlobalReportBtn');
    els.importReplayBtn = document.getElementById('importReplayBtn');
    els.replayFileInput = document.getElementById('replayFileInput');
    els.unitLegend = document.getElementById('unitLegend');
    els.eventCardPolice = document.getElementById('eventCardPolice');
    els.eventCardWorkers = document.getElementById('eventCardWorkers');
    els.playerEventCards = document.getElementById('playerEventCards');
    els.eventPoliceUses = document.getElementById('eventPoliceUses');
    els.eventWorkersUses = document.getElementById('eventWorkersUses');
    els.eventPoliceBtn = document.getElementById('eventPoliceBtn');
    els.eventWorkersBtn = document.getElementById('eventWorkersBtn');
    els.eventPoliceStatus = document.getElementById('eventPoliceStatus');
    els.eventWorkersStatus = document.getElementById('eventWorkersStatus');
    els.eventCardRule = document.getElementById('eventCardRule');
    els.selectionPanel = document.getElementById('selectionPanel');
    els.selectionKicker = document.getElementById('selectionKicker');
    els.logList = document.getElementById('logList');
    els.logCount = document.getElementById('logCount');
    els.terrainBody = document.getElementById('terrainBody');
    els.hintBar = document.getElementById('hintBar');
    els.toast = document.getElementById('toast');
    els.saveDialog = document.getElementById('saveDialog');
    els.saveBtn = document.getElementById('saveBtn');
    els.menuBtn = document.getElementById('menuBtn');
    els.saveSlots = document.getElementById('saveSlots');
    els.closeSaveX = document.getElementById('closeSaveX');
    els.saveCloseBtn = document.getElementById('saveCloseBtn');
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
    els.storyBackBtn = document.getElementById('storyBackBtn');
    els.storyRetryBtn = document.getElementById('storyRetryBtn');
    els.storyNextBtn = document.getElementById('storyNextBtn');
    els.storyDialog = document.getElementById('storyDialog');
    els.storyTitle = document.getElementById('storyTitle');
    els.storyBody = document.getElementById('storyBody');
    els.storyCloseX = document.getElementById('storyCloseX');
    els.storyCloseBtn = document.getElementById('storyCloseBtn');
    els.storyResetBtn = document.getElementById('storyResetBtn');
    els.storyUnlockAllBtn = document.getElementById('storyUnlockAllBtn');
    els.storyBriefingDialog = document.getElementById('storyBriefingDialog');
    els.storyBriefingKicker = document.getElementById('storyBriefingKicker');
    els.storyBriefingTitle = document.getElementById('storyBriefingTitle');
    els.storyBriefingBody = document.getElementById('storyBriefingBody');
    els.storyBriefingBackBtn = document.getElementById('storyBriefingBackBtn');
    els.storyBriefingStartBtn = document.getElementById('storyBriefingStartBtn');
    els.storyEndingDialog = document.getElementById('storyEndingDialog');
    els.storyEndingKicker = document.getElementById('storyEndingKicker');
    els.storyEndingTitle = document.getElementById('storyEndingTitle');
    els.storyEndingBody = document.getElementById('storyEndingBody');
    els.storyEndingCloseBtn = document.getElementById('storyEndingCloseBtn');

    els.onlineBtn = document.getElementById('onlineBtn');
    els.voiceBtn = document.getElementById('voiceBtn');
    els.voiceMuteBtn = document.getElementById('voiceMuteBtn');
    els.soundEnabledCheckbox = document.getElementById('soundEnabledCheckbox');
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
    els.onlineCopySpectatorLinkBtn = document.getElementById('onlineCopySpectatorLinkBtn');
    els.onlineJoinCode = document.getElementById('onlineJoinCode');
    els.onlineJoinSpectator = document.getElementById('onlineJoinSpectator');
    els.onlineJoinBtn = document.getElementById('onlineJoinBtn');
    els.onlinePassword = document.getElementById('onlinePassword');
    els.onlineJoinPassword = document.getElementById('onlineJoinPassword');
    els.onlineLobbyRefreshBtn = document.getElementById('onlineLobbyRefreshBtn');
    els.onlineRoomList = document.getElementById('onlineRoomList');
    els.onlineJoinStatus = document.getElementById('onlineJoinStatus');
    els.onlineJoinDot = document.getElementById('onlineJoinDot');
    els.onlineGuestSideField = document.getElementById('onlineGuestSideField');
    els.onlineGuestSideSelect = document.getElementById('onlineGuestSideSelect');
    els.onlineRoster = document.getElementById('onlineRoster');
    els.onlineRosterCount = document.getElementById('onlineRosterCount');
    els.onlineRosterList = document.getElementById('onlineRosterList');
    els.onlineAiSection = document.getElementById('onlineAiSection');
    els.onlineAiList = document.getElementById('onlineAiList');
    els.onlineAddAiBtn = document.getElementById('onlineAddAiBtn');
    els.chatToggleBtn = document.getElementById('chatToggleBtn');
    els.chatPanel = document.getElementById('chatPanel');
    els.chatCloseBtn = document.getElementById('chatCloseBtn');
    els.chatMessages = document.getElementById('chatMessages');
    els.chatForm = document.getElementById('chatForm');
    els.chatInput = document.getElementById('chatInput');
    els.chatSendBtn = document.getElementById('chatSendBtn');
    els.chatNote = document.getElementById('chatNote');
    els.chatUnreadBadge = document.getElementById('chatUnreadBadge');

    els.setupDialog = document.getElementById('setupDialog');
    els.closeSetupX = document.getElementById('closeSetupX');
    els.closeSetupBtn = document.getElementById('closeSetupBtn');
    els.setupStartBtn = document.getElementById('setupStartBtn');
    els.setupMode = document.getElementById('setupMode');
    els.setupHumanSide = document.getElementById('setupHumanSide');
    els.setupModeField = document.getElementById('setupModeField');
    els.setupHumanSideField = document.getElementById('setupHumanSideField');
    els.setupMapSelect = document.getElementById('setupMapSelect');
    els.setupMapDescription = document.getElementById('setupMapDescription');
    els.setupDeployment = document.getElementById('setupDeployment');
    els.setupLead = document.getElementById('setupLead');
    els.setupNote = document.getElementById('setupNote');
    els.setupAiSection = document.getElementById('setupAiSection');
    els.setupAiList = document.getElementById('setupAiList');
    els.setupAddAiBtn = document.getElementById('setupAddAiBtn');
    els.setupAiHint = document.getElementById('setupAiHint');

    els.editorDialog = document.getElementById('editorDialog');
    els.editorCloseX = document.getElementById('editorCloseX');
    els.editorCloseBtn = document.getElementById('editorCloseBtn');
    els.editorUseBtn = document.getElementById('editorUseBtn');
    els.editorName = document.getElementById('editorName');
    els.editorCols = document.getElementById('editorCols');
    els.editorRows = document.getElementById('editorRows');
    els.editorHeightMode = document.getElementById('editorHeightMode');
    els.editorHeightValue = document.getElementById('editorHeightValue');
    els.editorDeployMode = document.getElementById('editorDeployMode');
    els.editorDeployReset = document.getElementById('editorDeployReset');
    els.editorDeployInfo = document.getElementById('editorDeployInfo');
    els.editorApplySize = document.getElementById('editorApplySize');
    els.editorBoard = document.getElementById('editorBoard');
    els.editorBoardScroll = document.getElementById('editorBoardScroll');
    els.editorMinimap = document.getElementById('editorMinimap');
    els.editorZoomOut = document.getElementById('editorZoomOut');
    els.editorZoomIn = document.getElementById('editorZoomIn');
    els.editorZoomReset = document.getElementById('editorZoomReset');
    els.editorZoomLabel = document.getElementById('editorZoomLabel');
    els.editorHint = document.getElementById('editorHint');
    els.editorPalette = document.getElementById('editorPalette');
    els.editorPressure = document.getElementById('editorPressure');
    els.editorRounds = document.getElementById('editorRounds');
    els.editorEventCards = document.getElementById('editorEventCards');
    els.editorCounts = document.getElementById('editorCounts');
    els.editorCapacity = document.getElementById('editorCapacity');
    els.editorUnitSelect = document.getElementById('editorUnitSelect');
    els.editorAddUnit = document.getElementById('editorAddUnit');
    els.editorDeleteUnit = document.getElementById('editorDeleteUnit');
    els.editorUnitForm = document.getElementById('editorUnitForm');
    els.editorUnitHint = document.getElementById('editorUnitHint');
    els.editorCardTemplate = document.getElementById('editorCardTemplate');
    els.editorAddCard = document.getElementById('editorAddCard');
    els.editorCardSelect = document.getElementById('editorCardSelect');
    els.editorDeleteCard = document.getElementById('editorDeleteCard');
    els.editorCardForm = document.getElementById('editorCardForm');
    els.editorCardHint = document.getElementById('editorCardHint');
    els.editorChargerInfo = document.getElementById('editorChargerInfo');
    els.editorSavedSelect = document.getElementById('editorSavedSelect');
    els.editorLoadSavedBtn = document.getElementById('editorLoadSavedBtn');
    els.editorDeleteSavedBtn = document.getElementById('editorDeleteSavedBtn');
    els.editorSaveBtn = document.getElementById('editorSaveBtn');
    els.editorExportBtn = document.getElementById('editorExportBtn');
    els.editorImportBtn = document.getElementById('editorImportBtn');
    els.editorImportInput = document.getElementById('editorImportInput');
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

  function unitIconGroup(type, scale, yOffset) {
    const shapes = UNIT_ICON_SHAPES[type] || UNIT_ICON_SHAPES.worker;
    return '<g class="unit-icon" aria-hidden="true" transform="translate(0,' + (yOffset || 0) + ') scale(' + scale + ')">' +
      '<g transform="translate(-16,-16)">' + shapes + '</g>' +
    '</g>';
  }

  function unitPieceHtml(u, vehicle, airborne) {
    if (airborne) {
      return '<g class="unit-piece air-piece" transform="translate(0,-21)">' +
        '<ellipse class="piece-air-base" cx="0" cy="21" rx="23" ry="7"/>' +
        '<ellipse class="piece-shadow" cx="0" cy="23" rx="18" ry="5"/>' +
        '<path class="piece-air-stand" d="M0 20V-6"/>' +
        '<g class="piece-air-body" transform="translate(0,-18)">' +
          '<ellipse class="piece-air-rotor" cx="-17" cy="-2" rx="13" ry="4.2"/>' +
          '<ellipse class="piece-air-rotor" cx="17" cy="-2" rx="13" ry="4.2"/>' +
          '<path class="piece-air-arm" d="M-7 2L-20 -1M7 2L20 -1"/>' +
          '<path class="piece-air-chassis" d="M-15 7L-12 -4L12 -4L15 7L8 13H-8Z"/>' +
          '<path class="piece-air-skid" d="M-13 12H-5M5 12H13"/>' +
          '<circle class="piece-medallion" cx="0" cy="4" r="8"/>' +
          unitIconGroup(u.type, 0.44, 4) +
        '</g>' +
      '</g>';
    }
    if (vehicle) {
      return '<g class="unit-piece vehicle-piece" transform="translate(0,-21)">' +
        '<ellipse class="piece-shadow" cx="0" cy="24" rx="23" ry="8"/>' +
        '<ellipse class="piece-base" cx="0" cy="21" rx="19" ry="6.5"/>' +
        '<path class="piece-body" d="M-17 20L-15 13L-15 -8L-10 -8L-10 -16L-3 -16L-3 -8L3 -8L3 -16L10 -16L10 -8L15 -8L15 13L17 20Q0 26 -17 20Z"/>' +
        '<path class="piece-highlight" d="M-13 10L-13 -4"/>' +
        '<circle class="piece-medallion" cx="0" cy="1" r="8.5"/>' +
        unitIconGroup(u.type, 0.46, 1) +
      '</g>';
    }
    return '<g class="unit-piece pawn-piece" transform="translate(0,-21)">' +
      (airborne ? '<ellipse class="piece-air-ring" cx="0" cy="22" rx="23" ry="7"/><path class="piece-air-line" d="M0 22V5"/>' : '') +
      '<ellipse class="piece-shadow" cx="0" cy="24" rx="20" ry="7"/>' +
      '<ellipse class="piece-base" cx="0" cy="21" rx="17" ry="6"/>' +
      '<path class="piece-body" d="M-14 18L-11 11L-8 8L-8 -2C-15 -7 -15 -17 -6 -21L-5 -23L5 -23L6 -21C15 -17 15 -7 8 -2L8 8L11 11L14 18Q0 24 -14 18Z"/>' +
      '<ellipse class="piece-collar" cx="0" cy="-7" rx="11" ry="3"/>' +
      '<circle class="piece-head" cx="0" cy="-28" r="7.5"/>' +
      '<path class="piece-highlight" d="M-10 9Q-7 2 -7 -2"/>' +
      '<circle class="piece-medallion" cx="0" cy="-15" r="8.5"/>' +
      unitIconGroup(u.type, 0.48, -15) +
    '</g>';
  }

  function unitSymbolIcon(type, side, className) {
    const shapes = UNIT_ICON_SHAPES[type] || UNIT_ICON_SHAPES.worker;
    return '<svg class="' + (className || 'unit-symbol') + ' ' + side + '" viewBox="0 0 32 32" aria-hidden="true">' + shapes + '</svg>';
  }

  function unitLegendIcon(type, side) {
    const shapes = UNIT_ICON_SHAPES[type] || UNIT_ICON_SHAPES.worker;
    return '<svg class="legend-unit-icon ' + side + '" viewBox="0 0 32 32" aria-hidden="true">' + shapes + '</svg>';
  }

  function renderUnitLegend() {
    if (!els.unitLegend) return;
    const entries = [];
    ['workers', 'police'].forEach(function (side) {
      E.UNIT_TYPE_ORDER[side].forEach(function (type) {
        entries.push(
          '<span class="legend-unit-item">' +
            unitLegendIcon(type, side) +
            '<span>' + esc(E.UNIT_TYPES[type].label) + '</span>' +
          '</span>'
        );
      });
    });
    els.unitLegend.innerHTML = entries.join('');
  }

  function renderStartUnitStrip() {
    if (!els.startUnitStrip) return;
    const entries = [];
    ['workers', 'police'].forEach(function (side) {
      E.UNIT_TYPE_ORDER[side].forEach(function (type) {
        entries.push('<span title="' + esc(E.UNIT_TYPES[type].label) + '">' + unitLegendIcon(type, side) + '</span>');
      });
    });
    els.startUnitStrip.innerHTML = entries.join('');
  }

  function tutorialUnit(type, side) {
    const label = window.FactoryI18n ? window.FactoryI18n.translateUnitName(E.UNIT_TYPES[type].label) : E.UNIT_TYPES[type].label;
    return '<span class="tutorial-unit" title="' + esc(label) + '">' + unitLegendIcon(type, side) + '</span>';
  }

  function tutorialSteps() {
    if (currentLanguage() === 'en') {
      return [
        {
          kicker: '01 / Objective',
          title: 'Know what each side is fighting for',
          body:
            '<p class="tutorial-text">This is a <strong>Police vs. Workers</strong> hexagonal turn-based standoff. Police act first, then Workers.</p>' +
            '<div class="tutorial-card-grid">' +
              '<div class="tutorial-card"><h4>Police</h4><p>Arrest both organizers. Officers, the water cannon and the engineer vehicle must open entrances, squeeze space and finish captures with melee attacks.</p></div>' +
              '<div class="tutorial-card"><h4>Workers</h4><p>Protect organizers and info officers, and win when public pressure reaches the maximum. The first police breach starts the pressure clock.</p></div>' +
            '</div>' +
            '<div class="tutorial-icon-row">' +
              tutorialUnit('organizer', 'workers') + tutorialUnit('info', 'workers') +
              tutorialUnit('officer', 'police') + tutorialUnit('water', 'police') +
            '</div>' +
            '<p class="tutorial-tip">Each unit normally activates once per round. Timing and stamina matter more than a single hit.</p>'
        },
        {
          kicker: '02 / Board',
          title: 'Terrain, vision and fog of war',
          body:
            '<p class="tutorial-text">The board is made of hexes, split into the factory floor and the outside. Shutters, gaps and wire change the routes you can take.</p>' +
            '<div class="tutorial-callout">Fog of war hides enemy units, not terrain. You cannot target a unit you cannot see.</div>' +
            '<p class="tutorial-text">After selecting a unit, green hexes show where it can move. Hover over an enemy to preview an attack.</p>' +
            '<p class="tutorial-tip">Barricades and construction markers are public. Unit positions, stamina and organizer links are what you need to scout.</p>'
        },
        {
          kicker: '03 / Movement',
          title: 'Activation, movement and forced march',
          body:
            '<p class="tutorial-text">Click one of your units, then click a green hex to move. After moving, you may attack or use an ability; click End Activation when you are done.</p>' +
            '<p class="tutorial-text">Grass, gaps and special terrain cost more movement. Roads, concrete and open factory gates are easier to cross.</p>' +
            '<div class="tutorial-callout">Forced March costs 1 stamina for +1 movement, once per unit per round. You must keep at least 1 stamina.</div>' +
            '<p class="tutorial-tip">Do not push every unit to the front at once. Claim the entrances first, then bring up organizers or the water cannon.</p>'
        },
        {
          kicker: '04 / Attacks',
          title: 'Attack preview, flanking and arrests',
          body:
            '<p class="tutorial-text">Select an attacker, then click an enemy in vision. Officers need to be adjacent for melee; the water cannon and drone can attack at range.</p>' +
            '<p class="tutorial-text">Flanked or surrounded targets take extra damage. A target at 0 stamina still needs one more melee attack to be arrested or shot down.</p>' +
            '<div class="tutorial-callout">The water cannon cannot attack a target that is already exhausted, so the final hit usually belongs to an officer.</div>' +
            '<p class="tutorial-tip">Getting a target to 0 is only the first step. Keep a melee unit ready for the final hit, or the other side may heal it back with Coordinated Balance.</p>'
        },
        {
          kicker: '05 / Key Units',
          title: 'Organizers, info officers and jammers',
          body:
            '<p class="tutorial-text">An organizer links worker units within 2 hexes through adjacent worker units and can use Coordinated Balance: redistribute stamina across the network and heal the lowest unit by 1.</p>' +
            '<p class="tutorial-text">An info officer increases pressure at the end of the round unless jammed. A jammer suppresses nearby info officers.</p>' +
            '<div class="tutorial-callout">Organizers and info officers can move through friendly units but cannot stop on a friendly unit\'s hex.</div>' +
            '<p class="tutorial-tip">Police should hunt organizers; Workers should keep them inside a support network.</p>'
        },
        {
          kicker: '06 / Terrain and Cards',
          title: 'Barricades, breaches and event cards',
          body:
            '<p class="tutorial-text">Workers can build barricades. The builder cannot activate next round, and being pushed cancels construction. Engineer vehicles breach obstacles; officers dismantle wooden barricades.</p>' +
            '<p class="tutorial-text">The first police breach starts public pressure. Event cards provide one-off tactical options; standard presets give each side 1 use, at most 1 per phase.</p>' +
            '<div class="tutorial-icon-row">' +
              tutorialUnit('engineer', 'police') + tutorialUnit('jammer', 'police') +
              tutorialUnit('worker', 'workers') + tutorialUnit('info', 'workers') +
            '</div>' +
            '<p class="tutorial-tip">A barricade is both an obstacle and cover. Before breaching, ask whether the open route also lets the enemy in.</p>'
        },
        {
          kicker: '07 / Start',
          title: 'Multiplayer, reports and your first game',
          body:
            '<p class="tutorial-text">Multiplayer is available from the start menu and the top bar. The host creates a room; the opponent joins with a room code or invite link. Spectators can watch the same game.</p>' +
            '<p class="tutorial-text">During play the battle report is filtered to your current view and will not show hidden enemy actions. Export JSON to replay every step.</p>' +
            '<div class="tutorial-callout">Ready to practice: click "Start AI Practice" below to enter the standard map as Police against AI.</div>' +
            '<p class="tutorial-tip">To change sides, map or deployment, close the tutorial and choose "Start Game".</p>'
        }
      ];
    }
    return [
      {
        kicker: '01 / 目标',
        title: '先确认双方要争什么',
        body:
          '<p class="tutorial-text">这是一场<strong>警察方 vs 工人方</strong>的六边形回合制对峙。警察方先行动，然后工人方行动。</p>' +
          '<div class="tutorial-card-grid">' +
            '<div class="tutorial-card"><h4>警察方</h4><p>逮捕两名组织者。警员、水炮车和工程车要打开入口、压缩空间，并在目标力竭后完成近战逮捕。</p></div>' +
            '<div class="tutorial-card"><h4>工人方</h4><p>保护组织者和信息员，让舆论压力达到上限。第一次破拆障碍物会开始累积压力。</p></div>' +
          '</div>' +
          '<div class="tutorial-icon-row">' +
            tutorialUnit('organizer', 'workers') + tutorialUnit('info', 'workers') +
            tutorialUnit('officer', 'police') + tutorialUnit('water', 'police') +
          '</div>' +
          '<p class="tutorial-tip">每回合每个单位通常只能激活一次。行动顺序和耐力管理比单次伤害更重要。</p>'
      },
      {
        kicker: '02 / 棋盘',
        title: '棋盘、地形和战争迷雾',
        body:
          '<p class="tutorial-text">棋盘由六边形组成，厂内和厂外被围栏分开。卷帘门、缺口和铁丝网会改变通行路线。</p>' +
          '<div class="tutorial-callout">战争迷雾只隐藏敌方单位，不隐藏地形。看不到的单位不能选为攻击目标。</div>' +
          '<p class="tutorial-text">选中单位后，绿色格子表示本回合能到达的位置；把鼠标移到敌人身上，可以看到攻击预览。</p>' +
          '<p class="tutorial-tip">路障和施工标记是公开信息，真正需要侦察的是单位的位置、耐力和组织者网络。</p>'
      },
      {
        kicker: '03 / 移动',
        title: '激活、移动和强行军',
        body:
          '<p class="tutorial-text">点击己方单位，再点击绿色格子移动。移动后可以继续攻击或使用能力；如果不再行动，点击“结束激活”。</p>' +
          '<p class="tutorial-text">草地、缺口和特殊地形会消耗更多移动力。道路、水泥地和开启的厂门更容易通过。</p>' +
          '<div class="tutorial-callout">强行军会消耗 1 点耐力换取 +1 移动力，每回合一次，并且至少保留 1 点耐力。</div>' +
          '<p class="tutorial-tip">不要一开始就把所有单位推到前排。先用移动力占住入口，再让组织者或水炮车跟上。</p>'
      },
      {
        kicker: '04 / 攻击',
        title: '攻击预览、夹击和逮捕',
        body:
          '<p class="tutorial-text">选中攻击者，再点击视野内的敌人。警员需要相邻近战，水炮车和无人机可以在一定距离外攻击。</p>' +
          '<p class="tutorial-text">目标被夹击或围攻时会受到额外伤害。目标耐力降到 0 后，还需要再来一次近战攻击才能将其逮捕或击落。</p>' +
          '<div class="tutorial-callout">水炮车不能攻击已经力竭的目标，所以最后一击通常要交给警员。</div>' +
          '<p class="tutorial-tip">把目标打到 0 只是第一步。留一个近战单位完成最后一下，否则对方会用串联平衡把它救回来。</p>'
      },
      {
        kicker: '05 / 关键单位',
        title: '组织者、信息员和屏蔽车',
        body:
          '<p class="tutorial-text">组织者可以连接 2 格内通过相邻工人单位连通的组织者网络，发动串联平衡：重新分配网络耐力，并回复最低单位 1 点耐力。</p>' +
          '<p class="tutorial-text">信息员在未被屏蔽时，会在回合结束时增加舆论压力。屏蔽车可以压制附近的信息员。</p>' +
          '<div class="tutorial-callout">组织者和信息员可以穿过友方单位，但不能停在友方单位所在的格子。</div>' +
          '<p class="tutorial-tip">警察方优先寻找组织者；工人方则要让组织者留在能互相支援的网络里。</p>'
      },
      {
        kicker: '06 / 地形与卡牌',
        title: '路障、破障和事件卡',
        body:
          '<p class="tutorial-text">工人可以设立路障。施工者下一回合不能激活，如果被击退，施工会失败。工程车可以破除障碍，警员可以拆除木质路障。</p>' +
          '<p class="tutorial-text">第一次警方破拆障碍物会触发舆论压力。事件卡则提供一次性的战术选择，标准预设每方 1 次，每个阶段最多使用 1 张。</p>' +
          '<div class="tutorial-icon-row">' +
            tutorialUnit('engineer', 'police') + tutorialUnit('jammer', 'police') +
            tutorialUnit('worker', 'workers') + tutorialUnit('info', 'workers') +
          '</div>' +
          '<p class="tutorial-tip">路障不只是障碍，也会成为攻防的掩体。破拆前先想清楚：打开这条路，是否也把敌人放进来了？</p>'
      },
      {
        kicker: '07 / 开始',
        title: '联机、战报和你的第一局',
        body:
          '<p class="tutorial-text">主菜单和顶栏都可以进入<strong>联机对战</strong>。房主创建房间，其他玩家用房码加入，最多 12 人；房主也可以添加 AI 玩家并选择阵营，还可以把观战链接发给朋友。</p>' +
          '<p class="tutorial-text">战报按你的当前视角过滤，不会显示视野外敌方单位的行动。导出 JSON 后，可以随时回看每一步。</p>' +
          '<div class="tutorial-callout">准备开始练习：点击下方“开始人机练习”，你会以警察方进入标准地图，对手由 AI 控制。</div>' +
          '<p class="tutorial-tip">想换边、改地图或调整部署规则，请关闭教程后选择“开始对局”。</p>'
      }
    ];
  }

  function renderTutorial() {
    const steps = tutorialSteps();
    tutorialIndex = Math.max(0, Math.min(tutorialIndex, steps.length - 1));
    const step = steps[tutorialIndex];
    els.tutorialProgress.innerHTML = steps.map(function (_, index) {
      return '<button class="tutorial-progress-dot' + (index === tutorialIndex ? ' active' : '') +
        '" type="button" data-tutorial-step="' + index + '" aria-label="第 ' + (index + 1) + ' 步"></button>';
    }).join('') + '<span class="tutorial-progress-label">' + (tutorialIndex + 1) + ' / ' + steps.length + '</span>';
    els.tutorialContent.innerHTML =
      '<p class="tutorial-kicker">' + step.kicker + '</p>' +
      '<h3 class="tutorial-title">' + step.title + '</h3>' +
      step.body;
    els.tutorialPrevBtn.disabled = tutorialIndex === 0;
    els.tutorialNextBtn.hidden = tutorialIndex === steps.length - 1;
    els.tutorialPracticeBtn.hidden = tutorialIndex !== steps.length - 1;
  }

  function openTutorial() {
    tutorialIndex = 0;
    renderTutorial();
    if (!els.tutorialDialog.open) els.tutorialDialog.showModal();
  }

  function closeTutorial() {
    if (els.tutorialDialog && els.tutorialDialog.open) els.tutorialDialog.close();
  }

  function startTutorialPractice() {
    if (online && (online.started || online.connected)) {
      setToast('请先离开联机房间，再开始人机练习。');
      return;
    }
    if (game && game.status === 'playing' && game.log.length > 1) {
      if (!confirmLocalized('开始人机练习？当前棋盘进度会丢失。')) return;
    }
    closeTutorial();
    hideStartScreen();
    startLocalGame({
      mode: 'ai',
      humanSide: 'police',
      deployment: false,
      scenarioId: E.DEFAULT_SCENARIO_ID
    });
  }

  function showStartScreen(showContinue) {
    if (els.startScreen) els.startScreen.hidden = false;
    document.body.classList.add('start-screen-open');
    if (els.startContinueBtn) els.startContinueBtn.hidden = !showContinue;
    if (els.startQuickBtn) els.startQuickBtn.hidden = !!showContinue;
    clearAITimer();
    window.clearTimeout(resultTimer);
  }

  function hideStartScreen() {
    if (els.startScreen) els.startScreen.hidden = true;
    document.body.classList.remove('start-screen-open');
  }

  function continueFromMenu() {
    hideStartScreen();
    render();
  }

  function returnToMainMenu() {
    if (online) {
      if (!confirmLocalized('离开联机房间并返回主菜单？当前联机对局会结束。')) return;
      leaveOnline(true);
    }
    if (replay) exitReplay();
    if (els.saveDialog && els.saveDialog.open) els.saveDialog.close();
    showStartScreen(true);
    renderStartQuote();
  }

  const STORY_PROGRESS_KEY = 'factoryStandoffStoryProgress';

  function loadStoryProgress() {
    if (storyProgressLoaded) return storyProgress;
    storyProgressLoaded = true;
    try {
      const raw = window.localStorage.getItem(STORY_PROGRESS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      storyProgress = Array.isArray(parsed) ? parsed.filter(function (id) { return typeof id === 'string'; }) : [];
      storyAllUnlocked = window.localStorage.getItem('factoryStandoffStoryAllUnlocked') === '1';
    } catch (err) {
      storyProgress = [];
      storyAllUnlocked = false;
    }
    return storyProgress;
  }

  function saveStoryProgress() {
    try {
      window.localStorage.setItem(STORY_PROGRESS_KEY, JSON.stringify(storyProgress));
      if (storyAllUnlocked) window.localStorage.setItem('factoryStandoffStoryAllUnlocked', '1');
      else window.localStorage.removeItem('factoryStandoffStoryAllUnlocked');
    } catch (err) {}
  }

  function storyData() {
    return window.FactoryStoryData || { title: '剧情模式', intro: '', chapters: [], missions: [], ending: { title: '', lines: [] } };
  }

  function storyLocalized(object, key) {
    if (!object) return '';
    if (currentLanguage() === 'en') return object[key + 'En'] || object[key] || '';
    return object[key] || '';
  }

  function storyMissionIndex(missionId) {
    return storyData().missions.findIndex(function (mission) { return mission.id === missionId; });
  }

  function storyMissionUnlocked(index) {
    loadStoryProgress();
    if (storyAllUnlocked || index <= 0) return true;
    const missions = storyData().missions;
    const previous = missions[index - 1];
    return !!previous && storyProgress.indexOf(previous.id) >= 0;
  }

  function storyScenario(mission) {
    const base = findScenarioById(mission.mapId || E.DEFAULT_SCENARIO_ID);
    return E.normalizeScenario({
      id: 'story-' + mission.id,
      name: storyLocalized(mission, 'title'),
      description: storyLocalized(mission, 'description'),
      rows: base.rows,
      cols: base.cols,
      pressureMax: mission.pressureMax || base.pressureMax,
      roundLimit: mission.roundLimit || base.roundLimit,
      eventCardUses: mission.eventCardUses === undefined ? base.eventCardUses : mission.eventCardUses,
      board: base.board,
      heights: base.heights,
      unitCounts: mission.unitCounts || base.unitCounts,
      customUnits: mission.customUnits || [],
      customEventCards: mission.customEventCards || [],
      initialPositions: mission.initialPositions || null,
      deployZonesCustom: false,
      optional: false
    });
  }

  function renderStoryDialog() {
    if (!els.storyBody) return;
    const data = storyData();
    const en = currentLanguage() === 'en';
    loadStoryProgress();
    if (els.storyTitle) els.storyTitle.textContent = storyLocalized(data, 'title') || (en ? 'Story Mode' : '剧情模式');
    if (els.storyUnlockAllBtn) {
      els.storyUnlockAllBtn.textContent = storyAllUnlocked
        ? (en ? 'All missions unlocked' : '已解锁全部关卡')
        : (en ? 'Unlock all missions' : '解锁全部关卡');
      els.storyUnlockAllBtn.disabled = storyAllUnlocked;
    }
    const chapterHtml = (data.chapters || []).map(function (chapter) {
      const missions = data.missions.filter(function (mission) { return mission.chapter === chapter.id; });
      if (!missions.length) return '';
      return '<section class="story-chapter">' +
        '<div class="story-chapter-head"><h3>' + esc(storyLocalized(chapter, 'title')) + '</h3></div>' +
        '<p class="story-chapter-summary">' + esc(storyLocalized(chapter, 'summary')) + '</p>' +
        '<div class="story-missions">' +
        missions.map(function (mission) {
          const index = storyMissionIndex(mission.id);
          const completed = storyProgress.indexOf(mission.id) >= 0;
          const unlocked = storyMissionUnlocked(index);
          const status = completed
            ? (en ? 'Completed' : '已完成')
            : (unlocked ? (en ? 'Available' : '可挑战') : (en ? 'Locked' : '未解锁'));
          const sideText = mission.playerSide === 'workers'
            ? (en ? 'Workers' : '工人阵营')
            : (en ? 'Police' : '警方阵营');
          const meta = en
            ? 'You control: ' + sideText + ' · Map: ' + (mission.mapId || 'default') + ' · Objective: ' + storyLocalized(mission, 'objective')
            : '你操控：' + sideText + ' · 地图：' + (mission.mapId || '默认') + ' · 目标：' + storyLocalized(mission, 'objective');
          return '<button class="story-mission' + (completed ? ' completed' : '') + (unlocked ? '' : ' locked') + '" type="button" data-story-mission="' + esc(mission.id) + '"' + (unlocked ? '' : ' disabled') + '>' +
            '<span class="story-mission-index">' + (completed ? '✓' : (index + 1)) + '</span>' +
            '<span><span class="story-mission-title">' + esc(storyLocalized(mission, 'title')) + '<span class="story-mission-status">' + status + '</span></span>' +
            '<span class="story-mission-desc">' + esc(storyLocalized(mission, 'description')) + '</span>' +
            '<span class="story-mission-meta">' + esc(meta) + '</span></span>' +
          '</button>';
        }).join('') +
        '</div>' +
      '</section>';
    }).join('');
    els.storyBody.innerHTML =
      '<p class="story-intro">' + esc(storyLocalized(data, 'intro')) + '</p>' + chapterHtml;
  }

  function openStoryDialog() {
    loadStoryProgress();
    renderStoryDialog();
    if (els.storyDialog && !els.storyDialog.open) els.storyDialog.showModal();
  }

  function showStoryBriefing(missionId) {
    loadStoryProgress();
    const mission = storyData().missions.find(function (item) { return item.id === missionId; });
    if (!mission) return;
    const index = storyMissionIndex(missionId);
    if (!storyMissionUnlocked(index)) {
      setToast('请先完成上一关。');
      return;
    }
    const chapter = (storyData().chapters || []).find(function (item) { return item.id === mission.chapter; }) || {};
    const lang = currentLanguage();
    const quote = chapter.quote || null;
    const quoteText = quote ? (lang === 'en' ? (quote.en || quote.zh) : quote.zh) : '';
    const quoteSource = quote ? (lang === 'en' ? (quote.sourceEn || quote.sourceZh) : quote.sourceZh) : '';
    const story = storyLocalized(chapter, 'story');
    const storyLines = Array.isArray(story) ? story : [];
    const firstInChapter = (storyData().missions || []).find(function (item) { return item.chapter === mission.chapter; });
    const showChapterStory = !!(firstInChapter && firstInChapter.id === mission.id);
    const documents = Array.isArray(chapter.documents) ? chapter.documents : [];
    const en = lang === 'en';
    const documentsHtml = documents.length
      ? '<div class="story-briefing-documents">' +
          '<div class="story-briefing-documents-title">' + (en ? 'Chapter Archive' : '本章档案') + '</div>' +
          documents.map(function (doc) {
            const text = en ? (doc.en || doc.zh || '') : (doc.zh || '');
            const source = en ? (doc.sourceEn || doc.sourceZh || '') : (doc.sourceZh || '');
            return '<blockquote class="story-document"><p>“' + esc(text) + '”</p><cite>— ' + esc(source) + '</cite></blockquote>';
          }).join('') +
        '</div>'
      : '';
    storyPendingMissionId = mission.id;
    if (els.storyBriefingKicker) els.storyBriefingKicker.textContent = storyLocalized(chapter, 'title') || 'STORY MISSION';
    if (els.storyBriefingTitle) els.storyBriefingTitle.textContent = storyLocalized(mission, 'title');
    if (els.storyBriefingBody) {
      els.storyBriefingBody.innerHTML =
        (showChapterStory && quoteText ? '<blockquote class="story-briefing-quote">“' + esc(quoteText) + '”<cite>' +
          (quoteSource ? '— ' + esc(quoteSource) : '') + '</cite></blockquote>' : '') +
        (showChapterStory && storyLines.length ? '<div class="story-briefing-story">' + storyLines.map(function (line) {
          return '<p>' + esc(line) + '</p>';
        }).join('') + '</div>' : '') +
        (showChapterStory ? documentsHtml : '') +
        '<div class="story-briefing-mission">' +
          '<p class="story-briefing-mission-title">' + (en ? 'Mission: ' : '本关：') + esc(storyLocalized(mission, 'title')) + '</p>' +
          '<p>' + esc(storyLocalized(mission, 'description')) + '</p>' +
          '<p><strong>' + (en ? 'Your side:' : '你的阵营：') + '</strong>' + (mission.playerSide === 'workers' ? (en ? 'Workers' : '工人方') : (en ? 'Police' : '警方')) + '</p>' +
          '<p><strong>' + (en ? 'Objective:' : '目标：') + '</strong>' + esc(storyLocalized(mission, 'objective')) + '</p>' +
          (storyLocalized(mission, 'intro') ? '<p class="story-briefing-intro">' + esc(storyLocalized(mission, 'intro')) + '</p>' : '') +
        '</div>';
    }
    if (els.storyDialog && els.storyDialog.open) els.storyDialog.close();
    if (els.storyBriefingDialog && !els.storyBriefingDialog.open) els.storyBriefingDialog.showModal();
  }

  function startStoryMission(missionId) {
    showStoryBriefing(missionId);
  }

  function beginStoryMission(missionId) {
    loadStoryProgress();
    const mission = storyData().missions.find(function (item) { return item.id === missionId; });
    if (!mission) return;
    const index = storyMissionIndex(missionId);
    if (!storyMissionUnlocked(index)) {
      setToast('请先完成上一关。');
      return;
    }
    let scenario;
    try {
      scenario = storyScenario(mission);
    } catch (err) {
      setToast('剧情地图无法使用：' + (err && err.message ? err.message : '未知错误'));
      return;
    }
    storyState = { missionId: mission.id, index: index, success: null };
    if (els.storyDialog && els.storyDialog.open) els.storyDialog.close();
    if (els.storyBriefingDialog && els.storyBriefingDialog.open) els.storyBriefingDialog.close();
    if (els.resultDialog && els.resultDialog.open) els.resultDialog.close();
    if (els.storyEndingDialog && els.storyEndingDialog.open) els.storyEndingDialog.close();
    startLocalGame({
      mode: 'ai',
      humanSide: mission.playerSide,
      deployment: mission.deployment === true,
      scenario: scenario,
      aiSeats: [],
      storyMissionId: mission.id
    });
    if (storyLocalized(mission, 'intro')) showMapDialogue(storyLocalized(mission, 'intro'), 7200);
  }

  function showMapDialogue(text, duration) {
    if (!els.mapDialogue || !text) return;
    if (mapDialogueTimer) window.clearTimeout(mapDialogueTimer);
    els.mapDialogue.textContent = text;
    els.mapDialogue.hidden = false;
    mapDialogueTimer = window.setTimeout(function () {
      els.mapDialogue.hidden = true;
      els.mapDialogue.textContent = '';
      mapDialogueTimer = null;
    }, duration || 6000);
  }

  function storyCurrentMission() {
    if (!storyState) return null;
    return storyData().missions.find(function (mission) { return mission.id === storyState.missionId; }) || null;
  }

  function showStoryEnding() {
    const data = storyData();
    const ending = data.ending || { title: '结局', kicker: 'EPILOGUE', lines: [] };
    if (els.resultDialog && els.resultDialog.open) els.resultDialog.close();
    if (els.storyEndingKicker) els.storyEndingKicker.textContent = ending.kicker || 'EPILOGUE';
    if (els.storyEndingTitle) els.storyEndingTitle.textContent = storyLocalized(ending, 'title') || (currentLanguage() === 'en' ? 'Epilogue' : '结局');
    if (els.storyEndingBody) {
      const lines = storyLocalized(ending, 'lines');
      els.storyEndingBody.innerHTML = (Array.isArray(lines) ? lines : []).map(function (line) {
        return '<p class="story-ending-line">' + esc(line) + '</p>';
      }).join('');
    }
    if (els.storyEndingDialog && !els.storyEndingDialog.open) els.storyEndingDialog.showModal();
  }

  function readSaveSlots() {
    try {
      const raw = window.localStorage.getItem(SAVED_GAMES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      const slots = [];
      for (let i = 0; i < SAVE_SLOT_COUNT; i++) slots.push(parsed && parsed[i] ? parsed[i] : null);
      return slots;
    } catch (err) {
      return new Array(SAVE_SLOT_COUNT).fill(null);
    }
  }

  function writeSaveSlots(slots) {
    try {
      window.localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(slots.slice(0, SAVE_SLOT_COUNT)));
      return true;
    } catch (err) {
      setToast('无法写入本地存储：' + (err && err.message ? err.message : '未知错误'));
      return false;
    }
  }

  function saveSlotDate(iso) {
    try {
      const date = new Date(iso);
      if (isNaN(date.getTime())) return '';
      return date.toLocaleString(currentLanguage() === 'en' ? 'en-US' : 'zh-CN', {
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
      });
    } catch (err) {
      return '';
    }
  }

  function saveSlotSummary(save) {
    const en = currentLanguage() === 'en';
    const scenario = window.FactoryI18n ? window.FactoryI18n.translateText(save.scenarioName || '') : (save.scenarioName || '');
    const phase = E.getPhaseName(save.phase, { stage: save.stage });
    const phaseText = window.FactoryI18n ? window.FactoryI18n.translateText(phase) : phase;
    const modeText = window.FactoryI18n ? window.FactoryI18n.translateText(battleSourceLabel(save.mode)) : battleSourceLabel(save.mode);
    const date = saveSlotDate(save.savedAt);
    return en
      ? scenario + ' · Round ' + save.round + ' · ' + phaseText + ' · ' + modeText + (date ? ' · ' + date : '')
      : scenario + ' · 第 ' + save.round + ' 回合 · ' + phaseText + ' · ' + modeText + (date ? ' · ' + date : '');
  }

  function renderSaveSlots() {
    if (!els.saveSlots) return;
    const slots = readSaveSlots();
    const en = currentLanguage() === 'en';
    const labels = en
      ? { title: 'Slot ', empty: 'Empty slot', save: 'Save Here', load: 'Load', remove: 'Delete' }
      : { title: '存档 ', empty: '空存档', save: '保存到此', load: '读取', remove: '删除' };
    els.saveSlots.innerHTML = slots.map(function (save, index) {
      const occupied = !!save;
      const summary = occupied ? esc(saveSlotSummary(save)) : esc(labels.empty);
      return '<div class="save-slot' + (occupied ? ' occupied' : '') + '">' +
        '<div class="save-slot-head"><div><p class="save-slot-kicker">' + labels.title + (index + 1) + '</p>' +
        '<p class="save-slot-summary">' + summary + '</p></div></div>' +
        '<div class="save-slot-actions">' +
          '<button class="btn btn-small btn-primary" type="button" data-save-slot="' + index + '">' + labels.save + '</button>' +
          '<button class="btn btn-small btn-ghost" type="button" data-load-slot="' + index + '"' + (occupied ? '' : ' disabled') + '>' + labels.load + '</button>' +
          '<button class="btn btn-small btn-warn" type="button" data-delete-slot="' + index + '"' + (occupied ? '' : ' disabled') + '>' + labels.remove + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function openSaveDialog() {
    if (replay) {
      setToast('复盘模式下不能使用本地存档，请先退出复盘。');
      return;
    }
    if (online) {
      setToast('联机对局中不能使用本地存档，请先离开房间。');
      return;
    }
    renderSaveSlots();
    if (els.saveDialog && !els.saveDialog.open) els.saveDialog.showModal();
  }

  function saveCurrentGameToSlot(index) {
    if (replay || online || !game) {
      setToast(replay ? '复盘模式下不能保存游戏。' : (online ? '联机对局中不能使用本地存档。' : '当前没有可保存的对局。'));
      return;
    }
    if (game.pendingPush) {
      setToast('请先完成击退方向的选择，再保存游戏。');
      return;
    }
    const slots = readSaveSlots();
    if (slots[index] && !confirmLocalized('覆盖这个存档？')) return;
    let state;
    try {
      state = JSON.parse(JSON.stringify(game));
    } catch (err) {
      setToast('无法保存当前对局。');
      return;
    }
    delete state.effects;
    state.fxSeq = 0;
    slots[index] = {
      version: 1,
      savedAt: new Date().toISOString(),
      scenarioName: currentScenario ? currentScenario.name : (game.scenarioName || ''),
      scenario: currentScenario ? JSON.parse(JSON.stringify(currentScenario)) : null,
      setup: JSON.parse(JSON.stringify(currentSetup)),
      mode: localMode,
      humanSide: humanSide,
      round: game.round,
      phase: game.phase,
      stage: game.stage,
      state: state
    };
    if (!writeSaveSlots(slots)) return;
    renderSaveSlots();
    setToast(currentLanguage() === 'en' ? 'Saved to slot ' + (index + 1) + '.' : '已保存到存档 ' + (index + 1) + '。');
  }

  function loadGameFromSlot(index) {
    if (replay || online) {
      setToast(replay ? '复盘模式下不能读取存档，请先退出复盘。' : '联机对局中不能使用本地存档。');
      return;
    }
    const save = readSaveSlots()[index];
    if (!save) return;
    if (game && game.log.length > 1 && !confirmLocalized('读取存档会覆盖当前对局，继续吗？')) return;
    if (!save.state || !Array.isArray(save.state.units) || !save.state.board) {
      setToast('存档数据损坏，无法读取。');
      return;
    }
    try {
      if (replay) exitReplay();
      clearAITimer();
      clearFx();
      window.clearTimeout(resultTimer);
      window.clearTimeout(toastTimer);
      const loaded = JSON.parse(JSON.stringify(save.state));
      ensureStateCompatibility(loaded);
      loaded.effects = [];
      loaded.fxSeq = 0;
      E.ensureEventCards(loaded);
      game = loaded;
      currentScenario = E.normalizeScenario(save.scenario || (save.setup && save.setup.scenarioId) || E.DEFAULT_SCENARIO_ID);
      currentSetup = Object.assign({
        mode: save.mode || 'hotseat',
        humanSide: save.humanSide === 'workers' ? 'workers' : 'police',
        deployment: !save.setup || save.setup.deployment !== false,
        scenarioId: currentScenario.id
      }, save.setup || {});
      if (!Array.isArray(currentSetup.aiSeats)) {
        currentSetup.aiSeats = (loaded.players || []).filter(function (player) { return player.kind === 'ai'; }).map(function (player) {
          return { id: player.id, name: player.name, side: player.side, kind: 'ai' };
        });
      }
      localMode = save.mode || 'hotseat';
      humanSide = save.humanSide === 'workers' ? 'workers' : 'police';
      pendingEditorScenario = null;
      lastEffectId = 0;
      aiStepLabel = '';
      hoverAttackId = null;
      selectedId = null;
      actionMode = null;
      resultShown = game.status !== 'playing';
      battleRecord = null;
      beginBattleRecord(localMode);
      if (els.resultDialog.open) els.resultDialog.close();
      if (els.saveDialog.open) els.saveDialog.close();
      if (els.setupDialog.open) els.setupDialog.close();
      if (els.rulesDialog.open) els.rulesDialog.close();
      hideStartScreen();
      render();
      setToast(currentLanguage() === 'en' ? 'Save loaded.' : '已读取存档。');
    } catch (err) {
      setToast('读取存档失败：' + (err && err.message ? err.message : '未知错误'));
    }
  }

  function deleteSaveSlot(index) {
    const slots = readSaveSlots();
    if (!slots[index]) return;
    if (!confirmLocalized('删除这个存档？')) return;
    slots[index] = null;
    if (!writeSaveSlots(slots)) return;
    renderSaveSlots();
    setToast(currentLanguage() === 'en' ? 'Save deleted.' : '已删除存档。');
  }

  function currentLanguage() {
    return window.FactoryI18n ? window.FactoryI18n.getLanguage() : 'zh';
  }

  function renderStartQuote() {
    if (!els.startQuote) return;
    const quote = START_QUOTES[currentQuoteIndex % START_QUOTES.length];
    const lang = currentLanguage();
    const source = lang === 'en' ? quote.sourceEn : quote.sourceZh;
    const sourcePrefix = quote.fictional === false
      ? ''
      : (lang === 'en' ? 'Fictional in-game document · ' : '游戏内虚构文献 · ');
    els.startQuote.textContent = '“' + (quote[lang] || quote.zh) + '”';
    if (els.startQuoteSource) els.startQuoteSource.textContent = source ? '— ' + sourcePrefix + source : '';
  }

  function refreshStartQuote() {
    if (!START_QUOTES.length) return;
    let next = currentQuoteIndex;
    if (START_QUOTES.length > 1) {
      while (next === currentQuoteIndex) next = Math.floor(Math.random() * START_QUOTES.length);
    }
    currentQuoteIndex = next;
    renderStartQuote();
    const wrap = els.startQuote ? els.startQuote.closest('.start-quote-wrap') : null;
    if (wrap) {
      wrap.classList.remove('quote-refreshed');
      void wrap.offsetWidth;
      wrap.classList.add('quote-refreshed');
    }
  }

  function syncLanguageSelects() {
    const lang = currentLanguage();
    if (els.startLanguageSelect) els.startLanguageSelect.value = lang;
    if (els.topLanguageSelect) els.topLanguageSelect.value = lang;
  }

  function setUiLanguage(lang) {
    if (window.FactoryI18n) window.FactoryI18n.setLanguage(lang === 'en' ? 'en' : 'zh');
  }

  function initLanguageState() {
    syncLanguageSelects();
    renderStartQuote();
    if (window.FactoryI18n && !initLanguageState.registered) {
      initLanguageState.registered = true;
      window.FactoryI18n.onChange(function () {
        syncLanguageSelects();
        renderStartQuote();
        if (els.tutorialDialog && els.tutorialDialog.open) renderTutorial();
        if (els.saveDialog && els.saveDialog.open) renderSaveSlots();
        if (els.storyDialog && els.storyDialog.open) renderStoryDialog();
        if (els.storyBriefingDialog && els.storyBriefingDialog.open && storyPendingMissionId) showStoryBriefing(storyPendingMissionId);
        if (els.storyEndingDialog && els.storyEndingDialog.open) showStoryEnding();
        if (els.resultDialog && els.resultDialog.open) showResult();
        updateColorModeButton();
        applyHiddenPanels();
        renderPlayerCards();
        renderOnlineLobbyRooms();
        renderChatMessages();
        updateChatUi();
      });
    }
  }

  function isPristine(u) {
    return !!u && !u.moved && !u.boostUsed && !u.acted && !u.activated;
  }

  function otherSide(side) {
    return side === 'police' ? 'workers' : 'police';
  }

  const PLAYER_COLORS = [
    { fill: '#e76f51', stroke: '#ffd3c7', ink: '#2b130d' },
    { fill: '#4e9cd9', stroke: '#d4ecff', ink: '#0d2235' },
    { fill: '#e9c46a', stroke: '#fff1bf', ink: '#2b2209' },
    { fill: '#2a9d8f', stroke: '#c8fff7', ink: '#07221f' },
    { fill: '#b07cd8', stroke: '#ecd8ff', ink: '#1d0d2e' },
    { fill: '#e85d9e', stroke: '#ffd3e7', ink: '#2e0b1d' },
    { fill: '#7bc96f', stroke: '#dcffd7', ink: '#10260d' },
    { fill: '#f4a261', stroke: '#ffe3ca', ink: '#2f1808' },
    { fill: '#6c7ae0', stroke: '#dbe0ff', ink: '#0f1336' },
    { fill: '#d4a373', stroke: '#fff0df', ink: '#2a1a0c' },
    { fill: '#6ec6d9', stroke: '#d9f8ff', ink: '#092128' },
    { fill: '#c7d36f', stroke: '#f2fbcf', ink: '#20260b' }
  ];

  function makeAiSeat(side, index) {
    const seq = setupAiSeq++;
    return {
      id: 'local-ai-' + seq,
      name: 'AI ' + (index || seq),
      side: side === 'workers' ? 'workers' : 'police',
      kind: 'ai'
    };
  }

  function defaultSetupAISeats(mode, human) {
    if (mode === 'watch') return [makeAiSeat('workers', 1), makeAiSeat('police', 2)];
    if (mode === 'ai') return [makeAiSeat(otherSide(human), 1)];
    return [];
  }

  function buildLocalSeats(mode, human, aiSeats) {
    if (mode === 'hotseat') {
      return [
        { id: 'local-human-workers', name: '工人玩家', side: 'workers', kind: 'human' },
        { id: 'local-human-police', name: '警察玩家', side: 'police', kind: 'human' }
      ];
    }
    const seats = [];
    if (mode === 'ai') {
      seats.push({ id: 'local-human', name: '玩家', side: human, kind: 'human' });
    }
    const list = Array.isArray(aiSeats) && aiSeats.length ? aiSeats : defaultSetupAISeats(mode, human);
    list.forEach(function (seat, index) {
      seats.push({
        id: seat.id,
        name: seat.name || ('AI ' + (index + 1)),
        side: seat.side === 'workers' ? 'workers' : 'police',
        kind: 'ai'
      });
    });
    return seats;
  }

  function seatsCoverBothSides(seats) {
    return seats.some(function (seat) { return seat.side === 'workers'; })
      && seats.some(function (seat) { return seat.side === 'police'; });
  }

  function currentPlayers() {
    if (game && Array.isArray(game.players) && game.players.length) return game.players;
    if (online) {
      return onlineRoster(online).map(function (player) {
        return {
          id: player.id,
          name: player.name || (player.host ? '房主' : (player.kind === 'ai' ? 'AI' : '玩家')),
          side: player.side,
          kind: player.kind === 'ai' ? 'ai' : 'human'
        };
      });
    }
    if (localMode === 'watch') {
      return [
        { id: 'legacy-ai-workers', name: 'AI 1', side: 'workers', kind: 'ai' },
        { id: 'legacy-ai-police', name: 'AI 2', side: 'police', kind: 'ai' }
      ];
    }
    if (localMode === 'ai') {
      return [
        { id: 'legacy-human', name: '玩家', side: humanSide, kind: 'human' },
        { id: 'legacy-ai', name: 'AI', side: otherSide(humanSide), kind: 'ai' }
      ];
    }
    return [
      { id: 'legacy-human-workers', name: '工人玩家', side: 'workers', kind: 'human' },
      { id: 'legacy-human-police', name: '警察玩家', side: 'police', kind: 'human' }
    ];
  }

  function sideHasAISeat(side) {
    return currentPlayers().some(function (player) { return player.side === side && player.kind === 'ai'; });
  }

  function sideHasHumanSeat(side) {
    return currentPlayers().some(function (player) { return player.side === side && player.kind === 'human'; });
  }

  function localHumanSeatIds() {
    if (replay) return [];
    if (online) {
      if (online.role === 'spectator') return [];
      return [online.role === 'host' ? online.hostId : online.myId];
    }
    if (localMode === 'watch') return [];
    return currentPlayers().filter(function (player) { return player.kind === 'human'; }).map(function (player) { return player.id; });
  }

  function playerForUnit(unit) {
    if (!unit) return null;
    const players = currentPlayers();
    return players.find(function (player) { return player.id === unit.ownerId; })
      || players.find(function (player) { return player.side === unit.side; })
      || null;
  }

  function playerNumber(player) {
    if (!player) return 0;
    return currentPlayers().findIndex(function (item) { return item.id === player.id; }) + 1;
  }

  function playerColorFor(player, index) {
    if (!player) return { fill: '#98a3ae', stroke: '#d6dde4', ink: '#11161a' };
    if (colorMode === 'player') {
      const color = PLAYER_COLORS[(Number.isFinite(index) ? index : Math.max(0, playerNumber(player) - 1)) % PLAYER_COLORS.length];
      return color;
    }
    if (player.side === 'workers') return { fill: '#e7a34a', stroke: '#ffd18a', ink: '#231608' };
    return { fill: '#5b90c9', stroke: '#d4ecff', ink: '#f4f9ff' };
  }

  function canControlUnit(unit) {
    if (!unit || !game || replay) return false;
    if (online) {
      if (!online.started || online.role === 'spectator' || online.mySide !== game.phase) return false;
      if (!game.players || !game.players.length) return unit.side === game.phase;
      return unit.ownerId === online.myId;
    }
    if (localMode === 'watch') return false;
    if (unit.side !== game.phase) return false;
    if (!game.players || !game.players.length) {
      if (localMode === 'ai') return unit.side === humanSide;
      return true;
    }
    const ids = localHumanSeatIds();
    return ids.indexOf(unit.ownerId) >= 0;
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

  function isAISide(side) {
    if (replay) return false;
    return sideHasAISeat(side);
  }

  function viewingSide() {
    if (replay) return replay.viewerSide || null;
    if (online) {
      if (online.role === 'spectator') return null;
      return online.mySide || game.phase;
    }
    if (localMode === 'watch') return null;
    if (localMode === 'ai') return humanSide;
    return game.phase;
  }

  const MINIMAP_COLORS = {
    building: '#2a3239',
    wall: '#3c454e',
    barricade: '#7c5135',
    wire: '#55616d',
    shutter: '#76603f',
    road: '#39444d',
    concrete: '#46515a',
    grass: '#3d5741',
    bush: '#4f6d4c',
    forest: '#31563d',
    house: '#69584b',
    charger: '#2d746b',
    gap: '#5e4b3b',
    gate: '#4e6d56'
  };

  function minimapCanvas(canvas, rows, cols) {
    if (!canvas) return null;
    const maxSide = 160;
    const scale = Math.min(maxSide / Math.max(1, cols), maxSide / Math.max(1, rows));
    const width = Math.max(32, Math.round(cols * scale));
    const height = Math.max(32, Math.round(rows * scale));
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    return { ctx: ctx, width: width, height: height };
  }

  function minimapViewport(scroll, svg) {
    if (!scroll || !svg) return { x: 0, y: 0, w: 1, h: 1 };
    const sr = scroll.getBoundingClientRect();
    const br = svg.getBoundingClientRect();
    if (!br.width || !br.height) return { x: 0, y: 0, w: 1, h: 1 };
    const left = Math.max(0, Math.min(1, (sr.left - br.left) / br.width));
    const top = Math.max(0, Math.min(1, (sr.top - br.top) / br.height));
    const right = Math.max(0, Math.min(1, (sr.right - br.left) / br.width));
    const bottom = Math.max(0, Math.min(1, (sr.bottom - br.top) / br.height));
    return { x: left, y: top, w: Math.max(0, right - left), h: Math.max(0, bottom - top) };
  }

  function drawMinimap(canvas, options) {
    const board = options.board;
    if (!board || !board.length) return;
    const rows = board.length;
    const cols = board[0].length;
    const prepared = minimapCanvas(canvas, rows, cols);
    if (!prepared) return;
    const ctx = prepared.ctx;
    const width = prepared.width;
    const height = prepared.height;
    ctx.fillStyle = '#0b1014';
    ctx.fillRect(0, 0, width, height);
    const cellW = width / cols;
    const cellH = height / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const key = r + ',' + c;
        ctx.fillStyle = MINIMAP_COLORS[board[r][c]] || '#303a42';
        ctx.fillRect(c * cellW, r * cellH, Math.ceil(cellW), Math.ceil(cellH));
        if (options.visibleHexes && !options.visibleHexes.has(key)) {
          ctx.fillStyle = 'rgba(2, 6, 9, 0.68)';
          ctx.fillRect(c * cellW, r * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
    }
    if (options.zones) {
      options.zones.workers.forEach(function (p) {
        ctx.fillStyle = 'rgba(240, 179, 95, 0.28)';
        ctx.fillRect(p.c * cellW, p.r * cellH, Math.ceil(cellW), Math.ceil(cellH));
      });
      options.zones.police.forEach(function (p) {
        ctx.fillStyle = 'rgba(124, 198, 255, 0.28)';
        ctx.fillRect(p.c * cellW, p.r * cellH, Math.ceil(cellW), Math.ceil(cellH));
      });
    }
    (options.units || []).forEach(function (u) {
      if (!u.alive || !u.placed) return;
      if (options.side && u.side !== options.side && !E.isUnitVisibleToSide(options.state, u, options.side)) return;
      const player = playerForUnit(u);
      const color = options.colorFor ? options.colorFor(u, player) : (u.side === 'workers' ? '#f0b35f' : '#7cc6ff');
      const x = (u.c + 0.5) * cellW;
      const y = (u.r + 0.5) * cellH;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(1.8, Math.min(cellW, cellH) * 0.36), 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(8, 14, 18, 0.9)';
      ctx.stroke();
    });
    const view = options.viewport || { x: 0, y: 0, w: 1, h: 1 };
    ctx.strokeStyle = '#f4f8ff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      view.x * width + 0.75,
      view.y * height + 0.75,
      Math.max(2, view.w * width - 1.5),
      Math.max(2, view.h * height - 1.5)
    );
  }

  function renderGameMinimap() {
    if (!game || !els.gameMinimap) return;
    const side = viewingSide();
    const visibleHexes = side ? E.getVisionHexes(game, side) : null;
    drawMinimap(els.gameMinimap, {
      board: game.board,
      state: game,
      units: game.units,
      side: side,
      visibleHexes: visibleHexes,
      viewport: minimapViewport(els.boardScroll, els.board),
      colorFor: function (unit, player) {
        return playerColorFor(player, player ? playerNumber(player) - 1 : 0).fill;
      }
    });
  }

  function renderEditorMinimap() {
    if (!editorDraft || !els.editorMinimap) return;
    const zones = editorZones();
    drawMinimap(els.editorMinimap, {
      board: editorDraft.board,
      zones: zones,
      viewport: minimapViewport(els.editorBoardScroll, els.editorBoard)
    });
  }

  let minimapFrame = 0;
  function scheduleMinimaps() {
    if (minimapFrame) return;
    minimapFrame = window.requestAnimationFrame(function () {
      minimapFrame = 0;
      renderGameMinimap();
      renderEditorMinimap();
    });
  }

  function applyGameZoom(value) {
    gameZoom = Math.max(0.5, Math.min(3, Math.round(Number(value || 1) * 100) / 100));
    if (!els.board || !els.boardScroll) return;
    const scroll = els.boardScroll;
    const beforeX = scroll.scrollWidth ? (scroll.scrollLeft + scroll.clientWidth / 2) / scroll.scrollWidth : 0.5;
    const beforeY = scroll.scrollHeight ? (scroll.scrollTop + scroll.clientHeight / 2) / scroll.scrollHeight : 0.5;
    if (boardStyle === '2.5d') {
      els.board.style.width = (gameZoom * 100) + '%';
      els.board.style.height = 'auto';
    } else {
      els.board.style.height = (gameZoom * 100) + '%';
      els.board.style.width = 'auto';
    }
    els.board.style.maxWidth = 'none';
    updatePanCursor(scroll);
    scroll.scrollLeft = Math.max(0, beforeX * scroll.scrollWidth - scroll.clientWidth / 2);
    scroll.scrollTop = Math.max(0, beforeY * scroll.scrollHeight - scroll.clientHeight / 2);
    if (els.gameZoomLabel) els.gameZoomLabel.textContent = Math.round(gameZoom * 100) + '%';
    if (els.gameZoomOut) els.gameZoomOut.disabled = gameZoom <= 0.5;
    if (els.gameZoomIn) els.gameZoomIn.disabled = gameZoom >= 3;
    renderGameMinimap();
  }

  function applyEditorZoom(value) {
    editorZoom = Math.max(0.5, Math.min(3, Math.round(Number(value || 1) * 100) / 100));
    if (!els.editorBoard || !els.editorBoardScroll) return;
    const scroll = els.editorBoardScroll;
    const beforeX = scroll.scrollWidth ? (scroll.scrollLeft + scroll.clientWidth / 2) / scroll.scrollWidth : 0.5;
    const beforeY = scroll.scrollHeight ? (scroll.scrollTop + scroll.clientHeight / 2) / scroll.scrollHeight : 0.5;
    if (boardStyle === '2.5d') {
      els.editorBoard.style.width = (editorZoom * 100) + '%';
      els.editorBoard.style.height = 'auto';
    } else {
      els.editorBoard.style.height = (editorZoom * 100) + '%';
      els.editorBoard.style.width = 'auto';
    }
    els.editorBoard.style.maxWidth = 'none';
    updatePanCursor(scroll);
    scroll.scrollLeft = Math.max(0, beforeX * scroll.scrollWidth - scroll.clientWidth / 2);
    scroll.scrollTop = Math.max(0, beforeY * scroll.scrollHeight - scroll.clientHeight / 2);
    if (els.editorZoomLabel) els.editorZoomLabel.textContent = Math.round(editorZoom * 100) + '%';
    if (els.editorZoomOut) els.editorZoomOut.disabled = editorZoom <= 0.5;
    if (els.editorZoomIn) els.editorZoomIn.disabled = editorZoom >= 3;
    renderEditorMinimap();
  }

  function updatePanCursor(scroll) {
    if (!scroll) return;
    const pannable = scroll.scrollWidth > scroll.clientWidth + 1 || scroll.scrollHeight > scroll.clientHeight + 1;
    scroll.classList.toggle('pannable', pannable);
  }

  function setupDragPan(scroll) {
    if (!scroll) return;
    let pointerId = null;
    let startX = 0;
    let startY = 0;
    let startLeft = 0;
    let startTop = 0;
    let moved = false;
    let suppressClick = false;

    scroll.addEventListener('pointerdown', function (event) {
      if (event.button !== 0 || event.target === scroll) return;
      if (!scroll.classList.contains('pannable') || pointerId !== null) return;
      pointerId = event.pointerId;
      startX = event.clientX;
      startY = event.clientY;
      startLeft = scroll.scrollLeft;
      startTop = scroll.scrollTop;
      moved = false;
    });

    scroll.addEventListener('pointermove', function (event) {
      if (pointerId === null || event.pointerId !== pointerId) return;
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      if (!moved) {
        moved = true;
        try { scroll.setPointerCapture(event.pointerId); } catch (err) {}
        scroll.classList.add('panning');
      }
      if (event.cancelable) event.preventDefault();
      scroll.scrollLeft = startLeft - dx;
      scroll.scrollTop = startTop - dy;
    });

    const finish = function (event) {
      if (pointerId === null || event.pointerId !== pointerId) return;
      const dragged = moved;
      try {
        if (scroll.hasPointerCapture && scroll.hasPointerCapture(event.pointerId)) {
          scroll.releasePointerCapture(event.pointerId);
        }
      } catch (err) {}
      scroll.classList.remove('panning');
      pointerId = null;
      moved = false;
      if (dragged) {
        suppressClick = true;
        window.setTimeout(function () { suppressClick = false; }, 80);
      }
    };
    scroll.addEventListener('pointerup', finish);
    scroll.addEventListener('pointercancel', finish);
    scroll.addEventListener('click', function (event) {
      if (!suppressClick) return;
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }, true);
  }

  function logVisibleToSide(entry, side) {
    if (!side) return true;
    return !entry.sides || entry.sides.indexOf(side) >= 0;
  }

  function filterLogEntriesForSide(entries, side) {
    if (!side) return entries.slice();
    return entries.filter(function (entry) { return logVisibleToSide(entry, side); });
  }

  function snapshotForSide(snapshotState, side) {
    const copy = JSON.parse(JSON.stringify(snapshotState));
    if (side) {
      copy.units = copy.units.filter(function (u) {
        return u.side === side || E.isUnitVisibleToSide(snapshotState, u, side);
      });
    }
    return copy;
  }

  function canLocalAct() {
    if (replay) return false;
    if (online) return !!(online.started && (online.role === 'host' || online.connected) && online.mySide === game.phase);
    return sideHasHumanSeat(game.phase);
  }

  function localAutoLockCopy() {
    if (online) return null;
    if (localMode === 'watch') {
      return {
        kicker: '观战模式',
        title: 'AI 对局进行中',
        body: '你正在观战，双方由 AI 控制。' + (aiStepLabel ? aiStepLabel + '。' : '') + '可以查看全局棋盘与战报。'
      };
    }
    if (!sideHasHumanSeat(game.phase) && isAISide(game.phase)) {
      return {
        kicker: 'AI 行动',
        title: game.stage === 'deploy' ? 'AI 正在部署' : 'AI 正在行动',
        body: (aiStepLabel ? aiStepLabel + '。' : '') + '当前是' + E.getPhaseName(game.phase, game) + '。请等待 AI 完成后再操作。'
      };
    }
    return null;
  }

  function generalLockCopy() {
    if (online) return onlineLockCopy();
    return localAutoLockCopy();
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
        title: online.role === 'host' ? '玩家已离开' : '房主已离开',
        body: '当前联机房间已经结束。你可以离开房间，回到双人同屏；当前棋盘状态会保留。'
      };
    }
    if (online.role === 'spectator') {
      if (!online.connected || online.status === 'disconnected') {
        return {
          kicker: '观战中断',
          title: '观战连接已断开',
          body: '与房主的观战连接已断开。可以尝试重新连接，或离开房间。'
        };
      }
      if (!online.started) {
        return {
          kicker: '观战',
          title: '已进入观战',
          body: '等待房主开始对局。观战者可以看到全局棋盘，但不能操作单位。'
        };
      }
      return {
        kicker: '观战',
        title: '观战中',
        body: '当前是' + E.getPhaseName(game.phase, game) + '。你正在观看全局棋盘，不能操作单位。'
      };
    }
    if (!online.connected && online.status === 'disconnected') {
      return {
        kicker: '联机中断',
        title: '连接已断开',
        body: online.role === 'host'
          ? '有玩家已断开连接。可以等待玩家重新加入，或离开房间。'
          : '与房主的连接已断开。你可以尝试“重新连接”，或离开房间回到双人同屏。'
      };
    }
    if (!online.started) {
      if (online.role === 'host') {
        return {
          kicker: '等待房间',
          title: online.connected ? '玩家已加入' : '等待玩家加入',
          body: online.connected
            ? '玩家已连接到房间。请点击“开始对局”开始联机对局。'
            : '房间已创建，正在等待玩家输入房间码加入。你可以复制邀请链接发给朋友。'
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
          : '有玩家已断开连接。可以等待该玩家重新加入，或离开房间。'
      };
    }
    if (online.started && online.mySide !== game.phase) {
      return {
        kicker: game.stage === 'deploy' ? '等待另一阵营部署' : '等待另一阵营行动',
        title: game.stage === 'deploy' ? '对方正在部署' : '对方正在行动',
        body: '当前是' + E.getPhaseName(game.phase, game) + '。你只能看到己方视野内的单位，棋盘暂时锁定；另一阵营结束后会自动同步。'
      };
    }
    return null;
  }

  function clearAITimer() {
    if (aiTimer) {
      window.clearTimeout(aiTimer);
      aiTimer = null;
    }
  }

  function clearFx() {
    fxTimers.forEach(function (timer) { window.clearTimeout(timer); });
    fxTimers = [];
    Array.prototype.forEach.call(els.board.querySelectorAll('.fx-layer'), function (layer) {
      layer.remove();
    });
  }

  function skipAI() {
    if (replay || !game || game.status !== 'playing' || !isAISide(game.phase)) return;
    if (online && online.role !== 'host') return;
    clearAITimer();
    clearFx();
    selectedId = null;
    actionMode = null;
    hoverAttackId = null;
    const res = E.aiTakeTurn(game);
    if (!res.ok) {
      setToast(res.message || 'AI 无法完成行动。');
      return;
    }
    lastEffectId = game.fxSeq;
    aiStepLabel = '';
    if (online) sendOnlineState();
    render();
    setToast(res.waiting ? 'AI 已行动其控制的单位，等待人类玩家。' : '已跳过 AI 本阶段剩余行动。');
  }

  function scheduleAIIfNeeded() {
    if (els.startScreen && !els.startScreen.hidden) return;
    if (online && online.role !== 'host') return;
    if (!game || game.status !== 'playing' || !isAISide(game.phase)) return;
    if (aiTimer) return;
    aiTimer = window.setTimeout(function () {
      aiTimer = null;
      if (els.startScreen && !els.startScreen.hidden) return;
      if (online && online.role !== 'host') return;
      if (!game || game.status !== 'playing' || !isAISide(game.phase)) return;
      const side = game.phase;
      const stage = game.stage;
      const res = E.aiNextStep(game);
      if (!res.ok) {
        setToast(res.message || 'AI 无法完成行动。');
        return;
      }
      if (res.waiting) {
        aiStepLabel = '';
        if (online && online.role === 'host' && game.stage === 'play') maybeEndOnlinePhase();
        return;
      }
      if (!canLocalAct()) {
        selectedId = null;
        actionMode = null;
        hoverAttackId = null;
      }
      const unit = res.unitId ? E.getUnit(game, res.unitId) : null;
      if (res.stepType === 'deploy') {
        aiStepLabel = unit ? 'AI 正在部署 ' + unit.name : 'AI 正在部署';
      } else if (res.stepType === 'event') {
        aiStepLabel = 'AI 使用事件卡：' + (res.cardName || '事件卡');
      } else if (res.stepType === 'unit') {
        aiStepLabel = unit ? 'AI 正在行动：' + unit.name : 'AI 正在行动';
      } else if (res.stepType === 'endDeployment') {
        aiStepLabel = 'AI 完成部署';
      } else if (res.stepType === 'endPhase') {
        aiStepLabel = 'AI 结束本阶段';
      } else {
        aiStepLabel = 'AI 正在行动';
      }
      if (res.stepType === 'endPhase' && (game.stage !== stage || game.phase !== side)) aiStepLabel = '';
      if (online) sendOnlineState();
      render();
      if (online && online.role === 'host' && game.stage === 'play') maybeEndOnlinePhase();
    }, AI_STEP_DELAY);
  }

  function replaySnapshotState() {
    return {
      round: game.round,
      phase: game.phase,
      stage: game.stage,
      pressure: game.pressure,
      pressureMax: game.pressureMax,
      pressureStarted: game.pressureStarted,
      roundLimit: game.roundLimit,
      rows: game.rows,
      cols: game.cols,
      scenarioId: game.scenarioId,
      scenarioName: game.scenarioName,
      status: game.status,
      winner: game.winner,
      reason: game.reason,
      board: game.board.map(function (row) { return row.slice(); }),
      units: game.units.map(function (unit) { return Object.assign({}, unit); }),
      deployZones: {
        workers: (game.deployZones && game.deployZones.workers || []).map(function (p) { return Object.assign({}, p); }),
        police: (game.deployZones && game.deployZones.police || []).map(function (p) { return Object.assign({}, p); })
      },
      breachesUsed: game.breachesUsed,
      pendingPush: game.pendingPush ? JSON.parse(JSON.stringify(game.pendingPush)) : null,
      eventCardUses: game.eventCardUses,
      eventCards: game.eventCards ? JSON.parse(JSON.stringify(game.eventCards)) : E.createEventCardState(game.eventCardUses),
      builds: game.builds.map(function (build) { return Object.assign({}, build); }),
      logCount: game.log.length
    };
  }

  function battleSourceLabel(source) {
    if (source === 'online') return '联机对战';
    if (source === 'watch') return '本地 AI 观战';
    if (source === 'ai') return '人机对战';
    return '双人同屏';
  }

  function battleResultLabel(state) {
    if (state.status === 'workers_win') return '工人方获胜';
    if (state.status === 'police_win') return '警察方获胜';
    if (state.status === 'compromise') return '双方妥协';
    return '进行中';
  }

  function beginBattleRecord(source) {
    if (!game) return;
    battleRecord = {
      format: 'factory-standoff-replay',
      version: 1,
      createdAt: new Date().toISOString(),
      source: source || (online ? 'online' : localMode),
      humanSide: online ? (online.role === 'spectator' ? null : (online.mySide || null)) : (localMode === 'ai' ? humanSide : null),
      scenarioId: game.scenarioId,
      scenarioName: game.scenarioName,
      rows: game.rows,
      cols: game.cols,
      pressureMax: game.pressureMax,
      roundLimit: game.roundLimit,
      eventCardUses: game.eventCardUses,
      snapshots: []
    };
    battleRecordSignature = '';
    recordBattleSnapshot('开局');
  }

  function recordBattleSnapshot(label) {
    if (!battleRecord || !game || replay) return;
    const signature = [
      game.fxSeq || 0,
      game.log.length,
      game.round,
      game.phase,
      game.stage,
      game.status,
      game.pressure,
      game.pressureStarted
    ].join('|');
    if (signature === battleRecordSignature) return;
    battleRecordSignature = signature;
    const lastLog = game.log.length ? game.log[game.log.length - 1].text : '';
    battleRecord.snapshots.push({
      index: battleRecord.snapshots.length,
      label: label || aiStepLabel || lastLog || '进行中',
      state: replaySnapshotState()
    });
  }

  let desktopSaveProbe = null;

  function sanitizeExportFilename(filename) {
    return String(filename || 'factory-standoff-export.json').replace(/[\\/:*?"<>|]+/g, '_');
  }

  function hasDesktopSaveBridge() {
    if (!window.chrome || !window.chrome.webview || !window.chrome.webview.postMessage) return Promise.resolve(false);
    if (desktopSaveProbe) return desktopSaveProbe;
    desktopSaveProbe = new Promise(function (resolve) {
      let done = false;
      function finish(value) {
        if (done) return;
        done = true;
        window.chrome.webview.removeEventListener('message', listener);
        resolve(value);
      }
      function listener(event) {
        if (event.data === 'fs-save-pong') finish(true);
      }
      window.chrome.webview.addEventListener('message', listener);
      try { window.chrome.webview.postMessage('fs-save-ping'); } catch (e) { finish(false); return; }
      window.setTimeout(function () { finish(false); }, 700);
    });
    return desktopSaveProbe;
  }

  function utf8ToBase64(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + step, bytes.length)));
    }
    return btoa(binary);
  }

  function desktopSaveFile(filename, text) {
    return new Promise(function (resolve) {
      let done = false;
      function finish(value) {
        if (done) return;
        done = true;
        window.chrome.webview.removeEventListener('message', listener);
        resolve(value);
      }
      function listener(event) {
        const message = event.data;
        if (typeof message !== 'string') return;
        if (message === 'fs-save-cancel') finish({ ok: false, canceled: true });
        else if (message === 'fs-save-ready') {
          try {
            const base64 = utf8ToBase64(text);
            const chunkSize = 180000;
            for (let i = 0; i < base64.length; i += chunkSize) {
              window.chrome.webview.postMessage('fs-save-chunk|' + base64.slice(i, i + chunkSize));
            }
            window.chrome.webview.postMessage('fs-save-end');
          } catch (err) {
            finish({ ok: false, error: err && err.message ? err.message : String(err) });
          }
        } else if (message.indexOf('fs-save-finished|') === 0) {
          finish({ ok: true, path: message.slice('fs-save-finished|'.length) });
        } else if (message.indexOf('fs-save-error|') === 0) {
          finish({ ok: false, error: message.slice('fs-save-error|'.length) });
        }
      }
      window.chrome.webview.addEventListener('message', listener);
      try {
        window.chrome.webview.postMessage('fs-save-begin|' + currentLanguage() + '|' + sanitizeExportFilename(filename));
      } catch (err) {
        finish({ ok: false, error: err && err.message ? err.message : String(err) });
      }
    });
  }

  function downloadJsonAnchor(filename, text) {
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  async function saveJsonFile(filename, data) {
    const safeName = sanitizeExportFilename(filename);
    const text = JSON.stringify(data, null, 2);
    if (await hasDesktopSaveBridge()) {
      const result = await desktopSaveFile(safeName, text);
      if (result.ok) return true;
      if (result.canceled) return false;
      setToast((currentLanguage() === 'en' ? 'Export failed: ' : '导出失败：') + (result.error || (currentLanguage() === 'en' ? 'permission denied' : '权限不足')));
      return false;
    }
    if (window.FactoryStandoffAndroid && typeof window.FactoryStandoffAndroid.saveText === 'function') {
      try {
        if (window.FactoryStandoffAndroid.saveText(safeName, text)) return true;
      } catch (err) {}
      setToast(currentLanguage() === 'en' ? 'Export failed: could not save the file.' : '导出失败：无法保存文件。');
      return false;
    }
    if (window.showSaveFilePicker) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: safeName,
          types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }]
        });
        const writable = await handle.createWritable();
        await writable.write(text);
        await writable.close();
        return true;
      } catch (err) {
        if (err && err.name === 'AbortError') return false;
        // Fall through to a normal browser download when the file picker is unavailable or blocked.
      }
    }
    downloadJsonAnchor(safeName, text);
    return true;
  }

  function buildBattleReportData(globalMode) {
    if (!game) return null;
    if (!replay) {
      if (!battleRecord) beginBattleRecord();
      recordBattleSnapshot('导出');
    }
    const record = replay ? replay.record : battleRecord;
    if (!record || !record.snapshots.length) return null;
    const viewerSide = globalMode ? null : (replay ? (replay.viewerSide || null) : viewingSide());
    const fullLog = replay ? (record.log || []) : game.log.slice();
    const rawLog = filterLogEntriesForSide(fullLog, viewerSide);
    const log = rawLog.map(function (entry) {
      const copy = Object.assign({}, entry);
      if (window.FactoryI18n) copy.text = window.FactoryI18n.translateText(entry.text);
      return copy;
    });
    const snapshots = record.snapshots.map(function (snapshot) {
      const originalCount = snapshot.state.logCount || 0;
      const state = snapshotForSide(snapshot.state, viewerSide);
      state.logCount = filterLogEntriesForSide(fullLog.slice(0, originalCount), viewerSide).length;
      return {
        index: snapshot.index,
        label: window.FactoryI18n ? window.FactoryI18n.translateText(snapshot.label || '进行中') : (snapshot.label || '进行中'),
        state: state
      };
    });
    const lastSnapshot = snapshots[snapshots.length - 1].state;
    const now = new Date();
    const english = currentLanguage() === 'en';
    const phaseName = function (phase, stage) {
      const name = E.getPhaseName(phase, { stage: stage });
      return window.FactoryI18n ? window.FactoryI18n.translateText(name) : name;
    };
    const sideView = viewerSide ? E.getSideName(viewerSide) : '';
    const lines = english
      ? [
          'Factory Standoff Simulator · Battle Report',
          'Map: ' + (window.FactoryI18n ? window.FactoryI18n.translateText(record.scenarioName) : record.scenarioName) + ' (' + record.cols + '×' + record.rows + ')',
          'Mode: ' + (window.FactoryI18n ? window.FactoryI18n.translateText(battleSourceLabel(record.source)) : battleSourceLabel(record.source)),
          'View: ' + (viewerSide ? (window.FactoryI18n ? window.FactoryI18n.translateText(sideView) : sideView) + ' view' : 'Global'),
          'Result: ' + (window.FactoryI18n ? window.FactoryI18n.translateText(battleResultLabel(lastSnapshot)) : battleResultLabel(lastSnapshot)),
          'Round: ' + lastSnapshot.round + ' / ' + lastSnapshot.roundLimit + ' · Pressure: ' + lastSnapshot.pressure + ' / ' + lastSnapshot.pressureMax,
          '',
          '--- Battle Report ---'
        ]
      : [
          '工厂对峙模拟器 · 战报',
          '地图：' + record.scenarioName + '（' + record.cols + '×' + record.rows + '）',
          '模式：' + battleSourceLabel(record.source),
          '视角：' + (viewerSide ? E.getSideName(viewerSide) + '视野' : '全局'),
          '结果：' + battleResultLabel(lastSnapshot),
          '回合：' + lastSnapshot.round + ' / ' + lastSnapshot.roundLimit + ' · 压力：' + lastSnapshot.pressure + ' / ' + lastSnapshot.pressureMax,
          '',
          '--- 战报 ---'
        ];
    log.forEach(function (entry) {
      lines.push('R' + entry.round + ' ' + phaseName(entry.phase, entry.stage) + ' · ' + entry.text);
    });
    return {
      format: 'factory-standoff-replay',
      version: 1,
      exportedAt: now.toISOString(),
      createdAt: record.createdAt || null,
      source: record.source || 'hotseat',
      sourceLabel: battleSourceLabel(record.source),
      humanSide: record.humanSide || null,
      viewerSide: viewerSide,
      reportScope: globalMode ? 'global' : 'view',
      scenario: {
        id: record.scenarioId,
        name: record.scenarioName,
        rows: record.rows,
        cols: record.cols,
        pressureMax: record.pressureMax,
        roundLimit: record.roundLimit,
        eventCardUses: record.eventCardUses
      },
      final: {
        status: lastSnapshot.status,
        winner: lastSnapshot.winner,
        reason: lastSnapshot.reason,
        round: lastSnapshot.round,
        pressure: lastSnapshot.pressure,
        pressureMax: lastSnapshot.pressureMax
      },
      reportText: lines.join('\n'),
      log: log,
      snapshots: snapshots
    };
  }

  async function exportBattleReport(globalMode) {
    if (globalMode && replay && replay.record.viewerSide) {
      setToast('当前复盘是视角战报，无法恢复视野外的信息。请从对局中导出全局战报。');
      return;
    }
    const data = buildBattleReportData(globalMode);
    if (!data) {
      setToast('当前没有可导出的战报。');
      return;
    }
    const now = new Date();
    function pad(value) { return String(value).padStart(2, '0'); }
    const filename = 'factory-standoff-report' + (globalMode ? '-global' : '') + '-' +
      now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '-' +
      pad(now.getHours()) + pad(now.getMinutes()) + pad(now.getSeconds()) + '.json';
    const saved = await saveJsonFile(filename, data);
    if (saved) setToast(globalMode ? '全局战报已导出。' : '战报已导出（含文字战报与复盘步骤）。');
  }

  function validateReplayRecord(record) {
    if (!record || record.format !== 'factory-standoff-replay') return '不是工厂对峙战报文件。';
    if (!Array.isArray(record.snapshots) || !record.snapshots.length) return '战报中没有复盘步骤。';
    if (!Array.isArray(record.log)) return '战报中没有文字战报。';
    for (let i = 0; i < record.snapshots.length; i++) {
      const snapshot = record.snapshots[i];
      if (!snapshot || !snapshot.state || !Array.isArray(snapshot.state.board) || !Array.isArray(snapshot.state.units)) {
        return '战报复盘步骤格式错误。';
      }
    }
    return null;
  }

  function stopReplayPlayback() {
    if (replayTimer) {
      window.clearInterval(replayTimer);
      replayTimer = null;
    }
    if (replay) replay.playing = false;
  }

  function updateReplayUi() {
    if (!els.replayBar) return;
    if (!replay) {
      els.replayBar.hidden = true;
      return;
    }
    const total = replay.record.snapshots.length;
    const snapshot = replay.record.snapshots[replay.index];
    els.replayBar.hidden = false;
    els.replayInfo.textContent = '战报复盘 · ' + (replay.index + 1) + ' / ' + total + ' · ' +
      (snapshot.label || '进行中') + ' · R' + snapshot.state.round + ' ' +
      E.getPhaseName(snapshot.state.phase, { stage: snapshot.state.stage });
    els.replaySlider.max = String(Math.max(0, total - 1));
    els.replaySlider.value = String(replay.index);
    els.replaySlider.disabled = total <= 1;
    els.replayPrevBtn.disabled = replay.index <= 0;
    els.replayNextBtn.disabled = replay.index >= total - 1;
    els.replayPlayBtn.disabled = total <= 1;
    els.replayPlayBtn.textContent = replay.playing ? '暂停' : '播放';
  }

  function applyReplayIndex(index) {
    if (!replay) return;
    const total = replay.record.snapshots.length;
    const safeIndex = Math.max(0, Math.min(total - 1, index));
    const snapshot = replay.record.snapshots[safeIndex];
    const state = JSON.parse(JSON.stringify(snapshot.state));
    ensureStateCompatibility(state);
    state.log = (replay.record.log || []).slice(0, snapshot.state.logCount || 0);
    state.effects = [];
    state.fxSeq = 0;
    if (replay.viewerSide) {
      state.units = state.units.filter(function (u) {
        return u.side === replay.viewerSide || E.isUnitVisibleToSide(state, u, replay.viewerSide);
      });
    }
    E.ensureEventCards(state);
    game = state;
    replay.index = safeIndex;
    selectedId = null;
    actionMode = null;
    hoverAttackId = null;
    aiStepLabel = '';
    lastEffectId = 0;
    render();
  }

  function startReplay(record) {
    const error = validateReplayRecord(record);
    if (error) {
      setToast(error);
      return;
    }
    if (online && online.started) {
      setToast('联机对局进行中，结束或离开房间后再复盘战报。');
      return;
    }
    if (replay) exitReplay();
    clearAITimer();
    clearFx();
    window.clearTimeout(resultTimer);
    const saved = {
      game: game,
      selectedId: selectedId,
      actionMode: actionMode,
      lastEffectId: lastEffectId,
      aiStepLabel: aiStepLabel,
      resultOpen: els.resultDialog.open
    };
    if (els.resultDialog.open) els.resultDialog.close();
    resultShown = false;
    replay = {
      record: record,
      index: 0,
      playing: false,
      timer: null,
      viewerSide: record.viewerSide || null,
      saved: saved
    };
    stopReplayPlayback();
    lastEffectId = 0;
    applyReplayIndex(0);
    setToast('已进入战报复盘，可用上方工具栏逐步查看。');
  }

  function exitReplay() {
    if (!replay) return;
    const saved = replay.saved;
    stopReplayPlayback();
    replay = null;
    clearFx();
    game = saved.game;
    selectedId = saved.selectedId;
    actionMode = saved.actionMode;
    lastEffectId = saved.lastEffectId;
    aiStepLabel = saved.aiStepLabel;
    hoverAttackId = null;
    if (els.replayBar) els.replayBar.hidden = true;
    render();
    if (saved.resultOpen && !els.resultDialog.open) showResult();
    setToast('已退出复盘，返回当前对局。');
  }

  function toggleReplayPlay() {
    if (!replay) return;
    if (replay.playing) {
      stopReplayPlayback();
      updateReplayUi();
      return;
    }
    const total = replay.record.snapshots.length;
    if (total <= 1) return;
    if (replay.index >= total - 1) applyReplayIndex(0);
    replay.playing = true;
    updateReplayUi();
    replayTimer = window.setInterval(function () {
      if (!replay) return;
      if (replay.index >= replay.record.snapshots.length - 1) {
        stopReplayPlayback();
        updateReplayUi();
        return;
      }
      applyReplayIndex(replay.index + 1);
    }, 1100);
  }

  function importReplayFile(file) {
    if (!file) return;
    if (online && online.started) {
      setToast('联机对局进行中，结束或离开房间后再复盘战报。');
      els.replayFileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const record = JSON.parse(String(reader.result || ''));
        startReplay(record);
      } catch (err) {
        setToast('战报文件无法读取：' + (err && err.message ? err.message : '格式错误'));
      }
      els.replayFileInput.value = '';
    };
    reader.onerror = function () {
      setToast('战报文件读取失败。');
      els.replayFileInput.value = '';
    };
    reader.readAsText(file);
  }

  function readSavedMaps() {
    try {
      const raw = window.localStorage.getItem(SAVED_MAPS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  function writeSavedMaps(maps) {
    try {
      window.localStorage.setItem(SAVED_MAPS_KEY, JSON.stringify(maps));
      return true;
    } catch (err) {
      setToast('无法写入本地存储：' + (err && err.message ? err.message : '未知错误'));
      return false;
    }
  }

  let optionalMapsLoaded = false;

  async function loadOptionalMaps() {
    if (optionalMapsLoaded) return;
    optionalMapsLoaded = true;
    try {
      const indexResponse = await fetch('maps/index.json', { cache: 'no-store' });
      if (!indexResponse.ok) return;
      const files = await indexResponse.json();
      if (!Array.isArray(files)) return;
      const maps = [];
      for (const file of files) {
        try {
          const response = await fetch('maps/' + encodeURIComponent(file), { cache: 'no-store' });
          if (!response.ok) continue;
          const map = await response.json();
          if (!map || !map.id) continue;
          map.optional = true;
          maps.push(map);
        } catch (err) {
          console.warn('无法读取可选地图：' + file, err);
        }
      }
      E.registerScenarios(maps);
    } catch (err) {
      console.warn('可选地图文件夹不可用，使用内置预设地图。', err);
    }
  }

  function findScenarioById(id) {
    if (id === '__pending__' && pendingEditorScenario) return E.normalizeScenario(pendingEditorScenario);
    const saved = readSavedMaps().find(function (sc) { return sc.id === id; });
    const preset = E.SCENARIOS.find(function (sc) { return sc.id === id; });
    const raw = saved || preset || E.SCENARIOS[0];
    return E.normalizeScenario(raw);
  }

  function populateSetupMaps(selectedId) {
    if (!els.setupMapSelect) return;
    const saved = readSavedMaps();
    const groups = [];
    if (pendingEditorScenario) groups.push(['当前地图', [pendingEditorScenario]]);
    groups.push(
      ['预设地图', E.SCENARIOS.filter(function (sc) { return !sc.optional; })],
      ['可选地图', E.SCENARIOS.filter(function (sc) { return sc.optional; })],
      ['本地保存', saved]
    );
    const options = [];
    groups.forEach(function (group) {
      if (!group[1].length) return;
      options.push('<optgroup label="' + esc(group[0]) + '">');
      group[1].forEach(function (sc) {
        const cols = sc.cols || (sc.board && sc.board[0] && sc.board[0].length) || '?';
        const rows = sc.rows || (sc.board && sc.board.length) || '?';
        const baseName = sc.name || '自定义地图';
        const label = baseName.indexOf('×') >= 0 ? baseName : baseName + ' · ' + cols + '×' + rows;
        const value = group[0] === '当前地图' ? '__pending__' : sc.id;
        options.push('<option value="' + esc(value) + '">' + esc(label) + '</option>');
      });
      options.push('</optgroup>');
    });
    els.setupMapSelect.innerHTML = options.join('');
    if (selectedId && Array.from(els.setupMapSelect.options).some(function (o) { return o.value === selectedId; })) {
      els.setupMapSelect.value = selectedId;
    }
  }

  function updateSetupDescription() {
    if (!els.setupMapSelect || !els.setupMapDescription) return;
    try {
      const sc = findScenarioById(els.setupMapSelect.value);
      const workerTotal = E.UNIT_TYPE_ORDER.workers.reduce(function (sum, type) { return sum + sc.unitCounts.workers[type]; }, 0);
      const policeTotal = E.UNIT_TYPE_ORDER.police.reduce(function (sum, type) { return sum + sc.unitCounts.police[type]; }, 0);
      els.setupMapDescription.textContent = (sc.description ? sc.description + ' ' : '') +
        '规模 ' + sc.cols + '×' + sc.rows + '，舆论上限 ' + sc.pressureMax + '，回合上限 ' + sc.roundLimit +
        '，事件卡每方 ' + (sc.eventCardUses === undefined ? 1 : sc.eventCardUses) + ' 次，工人 ' + workerTotal + ' 个单位 / 警察 ' + policeTotal + ' 个单位。';
    } catch (err) {
      els.setupMapDescription.textContent = err.message;
    }
  }

  function currentSetupHumanSide() {
    return els.setupHumanSide && els.setupHumanSide.value === 'workers' ? 'workers' : 'police';
  }

  function setupSeats() {
    const mode = els.setupMode ? (els.setupMode.value || 'hotseat') : 'hotseat';
    const human = currentSetupHumanSide();
    return buildLocalSeats(mode, human, setupAiSeats);
  }

  function updateSetupStartAvailability() {
    if (!els.setupStartBtn) return;
    if (setupContext === 'online') {
      els.setupStartBtn.disabled = !(online && online.role === 'host' && seatsCoverBothSides(onlineRoster(online)));
      return;
    }
    els.setupStartBtn.disabled = !seatsCoverBothSides(setupSeats());
  }

  function renderSetupAiSeats() {
    if (!els.setupAiSection) return;
    const onlineContext = setupContext === 'online';
    const mode = els.setupMode ? (els.setupMode.value || 'hotseat') : 'hotseat';
    const show = !onlineContext && (mode === 'ai' || mode === 'watch');
    els.setupAiSection.hidden = !show;
    if (!show) {
      updateSetupStartAvailability();
      return;
    }
    if (!Array.isArray(setupAiSeats)) setupAiSeats = [];
    els.setupAiList.innerHTML = setupAiSeats.map(function (seat, index) {
      return '<div class="setup-ai-row" data-ai-id="' + esc(seat.id) + '">' +
        '<span class="ai-badge">AI</span>' +
        '<strong>' + esc(seat.name || ('AI ' + (index + 1))) + '</strong>' +
        '<select data-ai-side aria-label="AI 阵营">' +
          '<option value="police"' + (seat.side === 'police' ? ' selected' : '') + '>警察方</option>' +
          '<option value="workers"' + (seat.side === 'workers' ? ' selected' : '') + '>工人方</option>' +
        '</select>' +
        '<button class="icon-btn setup-ai-remove" type="button" data-ai-remove aria-label="移除 AI">×</button>' +
        '</div>';
    }).join('');
    const count = setupSeats().length;
    if (els.setupAddAiBtn) els.setupAddAiBtn.disabled = count >= MAX_ONLINE_PLAYERS;
    if (els.setupAiHint) {
      const valid = seatsCoverBothSides(setupSeats());
      els.setupAiHint.textContent = valid
        ? 'AI 可加入任意阵营；同一阵营的人类与 AI 会分配该阵营的单位。'
        : '需要工人方和警察方各至少有一名玩家或 AI 才能开始。';
    }
    updateSetupStartAvailability();
  }

  function addSetupAiSeat() {
    const mode = els.setupMode ? (els.setupMode.value || 'hotseat') : 'hotseat';
    if (mode !== 'ai' && mode !== 'watch') return;
    if (setupSeats().length >= MAX_ONLINE_PLAYERS) {
      setToast('最多 ' + MAX_ONLINE_PLAYERS + ' 名玩家或 AI。');
      return;
    }
    const human = currentSetupHumanSide();
    const seats = setupSeats();
    const workers = seats.filter(function (seat) { return seat.side === 'workers'; }).length;
    const police = seats.filter(function (seat) { return seat.side === 'police'; }).length;
    const side = workers <= police ? 'workers' : 'police';
    setupAiSeats.push(makeAiSeat(side, setupAiSeats.length + 1));
    renderSetupAiSeats();
  }

  function updateSetupModeFields() {
    if (!els.setupMode) return;
    const onlineContext = setupContext === 'online';
    const mode = els.setupMode.value;
    if (!onlineContext && (mode === 'ai' || mode === 'watch') && !setupAiSeats.length) {
      setupAiSeats = defaultSetupAISeats(mode, currentSetupHumanSide());
    }
    if (els.setupModeField) els.setupModeField.hidden = onlineContext;
    if (els.setupHumanSideField) els.setupHumanSideField.hidden = onlineContext || mode !== 'ai';
    if (els.setupLead) {
      els.setupLead.textContent = onlineContext
        ? '选择联机对局的地图与开局规则。初始部署将由双方在各自区域完成。'
        : '选择对战模式、地图与开局规则。地图与单位数量可在“地图工坊”中继续调整。';
    }
    if (els.setupNote) {
      els.setupNote.textContent = onlineContext
        ? '联机对局由房主选择地图与部署规则；开始后，所有玩家会收到同一张地图与当前状态。观战位可以同时观看全局。'
        : (els.setupDeployment && els.setupDeployment.checked
          ? '部署阶段：警察方先在己方区域放置全部单位，然后工人方部署；部署完成后第 1 回合由警察方先行动。'
          : '关闭自由部署时，双方使用该地图的默认开局位置，第 1 回合由警察方先行动。');
    }
    renderSetupAiSeats();
  }

  function openSetupDialog(context, preferredId) {
    setupContext = context === 'online' ? 'online' : 'local';
    if (setupContext === 'online') {
      if (!online || online.role !== 'host') {
        setToast('只有房主可以开始联机新对局。');
        return;
      }
    }
    const baseSetup = setupContext === 'online' && online.hostSetup ? online.hostSetup : currentSetup;
    const currentId = preferredId || baseSetup.scenarioId || (currentSetup.scenarioId || (currentScenario && currentScenario.id) || E.DEFAULT_SCENARIO_ID);
    populateSetupMaps(currentId);
    if (els.setupMode) els.setupMode.value = baseSetup.mode || 'hotseat';
    if (els.setupHumanSide) els.setupHumanSide.value = baseSetup.humanSide || 'police';
    if (els.setupDeployment) els.setupDeployment.checked = baseSetup.deployment !== false;
    setupAiSeats = (Array.isArray(baseSetup.aiSeats) ? baseSetup.aiSeats : []).map(function (seat) {
      return { id: seat.id, name: seat.name, side: seat.side === 'workers' ? 'workers' : 'police', kind: 'ai' };
    });
    if (setupContext !== 'online' && (baseSetup.mode === 'ai' || baseSetup.mode === 'watch') && !setupAiSeats.length) {
      setupAiSeats = defaultSetupAISeats(baseSetup.mode, baseSetup.humanSide || 'police');
    }
    if (els.setupStartBtn) els.setupStartBtn.textContent = setupContext === 'online' ? '开始联机对局' : '开始对局';
    updateSetupModeFields();
    updateSetupDescription();
    if (setupContext === 'online' && els.onlineDialog.open) els.onlineDialog.close();
    if (!els.setupDialog.open) els.setupDialog.showModal();
  }

  function startLocalGame(setup) {
    hideStartScreen();
    if (!setup.storyMissionId) {
      storyState = null;
      if (mapDialogueTimer) window.clearTimeout(mapDialogueTimer);
      if (els.mapDialogue) {
        els.mapDialogue.hidden = true;
        els.mapDialogue.textContent = '';
      }
    }
    if (replay) exitReplay();
    clearAITimer();
    let scenario;
    try {
      scenario = setup.scenario ? E.normalizeScenario(setup.scenario) : findScenarioById(setup.scenarioId);
    } catch (err) {
      setToast('地图无法使用：' + err.message);
      return;
    }
    pendingEditorScenario = null;
    localMode = setup.mode || 'hotseat';
    humanSide = setup.humanSide === 'workers' ? 'workers' : 'police';
    const setupAi = Array.isArray(setup.aiSeats) ? setup.aiSeats : [];
    const localSeats = buildLocalSeats(localMode, humanSide, setupAi);
    if (!seatsCoverBothSides(localSeats)) {
      setToast('需要工人方和警察方各至少有一名玩家或 AI。');
      return;
    }
    currentScenario = scenario;
    currentSetup = {
      mode: localMode,
      humanSide: humanSide,
      deployment: setup.deployment !== false,
      scenarioId: scenario.id,
      storyMissionId: setup.storyMissionId || null,
      aiSeats: (localMode === 'hotseat' ? [] : localSeats.filter(function (seat) { return seat.kind === 'ai'; }))
    };
    game = E.createGame({ scenario: scenario, deployment: currentSetup.deployment, players: localSeats });
    lastEffectId = 0;
    aiStepLabel = '';
    hoverAttackId = null;
    clearFx();
    beginBattleRecord(localMode);
    selectedId = null;
    actionMode = null;
    resultShown = false;
    window.clearTimeout(resultTimer);
    window.clearTimeout(toastTimer);
    if (els.resultDialog.open) els.resultDialog.close();
    if (els.rulesDialog.open) els.rulesDialog.close();
    if (els.setupDialog.open) els.setupDialog.close();
    render();
    setToast(game.stage === 'deploy'
      ? '新对局开始：先部署单位。'
      : (localMode === 'watch' ? '观战开始：AI 对 AI。' : '新对局开始：警察方先行动。'));
  }

  function startFromSetup() {
    const mode = setupContext === 'online' ? 'hotseat' : (els.setupMode.value || 'hotseat');
    const human = els.setupHumanSide.value === 'workers' ? 'workers' : 'police';
    const deployment = !!els.setupDeployment.checked;
    const scenarioId = els.setupMapSelect.value;
    const setup = {
      mode: mode,
      humanSide: human,
      deployment: deployment,
      scenarioId: scenarioId,
      aiSeats: setupAiSeats.map(function (seat) {
        return { id: seat.id, name: seat.name, side: seat.side, kind: 'ai' };
      })
    };
    if (setupContext === 'online') {
      if (!online || online.role !== 'host') return;
      if (!seatsCoverBothSides(onlineRoster(online))) {
        setToast('需要工人方和警察方各至少有一名玩家或 AI。');
        return;
      }
      if (online.started && game.log.length > 1 && game.status === 'playing') {
        if (!confirmLocalized('开始联机新对局？当前对局进度会丢失。')) return;
      }
      startOnlineGame(true, setup);
      if (els.setupDialog.open) els.setupDialog.close();
      return;
    }
    if (game && game.status === 'playing' && game.log.length > 1) {
      if (!confirmLocalized('开始新对局？当前棋盘进度会丢失。')) return;
    }
    startLocalGame(setup);
  }

  function makeCustomMapId() {
    return 'custom-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 1000);
  }

  function cloneScenarioData(scenario) {
    return JSON.parse(JSON.stringify(scenario));
  }

  function defaultBoardFor(rows, cols) {
    const board = [];
    const fenceRow = Math.floor(rows / 2);
    const center = Math.floor((cols - 1) / 2);
    for (let r = 0; r < rows; r++) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        let terrain = 'concrete';
        if (r === 0) terrain = 'building';
        else if (r === fenceRow) {
          if (c === 0 || c === cols - 1) terrain = 'wall';
          else if (c === 1 || c === cols - 2) terrain = 'barricade';
          else if (c === center) terrain = 'shutter';
          else terrain = 'wire';
        } else if (r < fenceRow) {
          terrain = c >= 2 && c <= cols - 3 ? 'road' : 'concrete';
        } else if (r === fenceRow + 1 || r === rows - 1) {
          terrain = 'road';
        } else {
          terrain = c < 2 || c >= cols - 2 ? 'grass' : 'concrete';
        }
        row.push(terrain);
      }
      board.push(row);
    }
    const chargerRow = Math.min(rows - 1, fenceRow + 2);
    const chargerCol = Math.max(0, Math.min(cols - 1, center + 1));
    if (board[chargerRow] && E.TERRAIN[board[chargerRow][chargerCol]] && E.TERRAIN[board[chargerRow][chargerCol]].passable) {
      board[chargerRow][chargerCol] = 'charger';
    }
    return board;
  }

  function deployCapacityFor(board, zones) {
    const rows = board.length;
    const cols = board[0].length;
    const fenceRow = Math.floor(rows / 2);
    const activeZones = zones || E.deriveDeployZones(board, rows, cols);
    const countPassable = function (list) {
      return (list || []).filter(function (p) {
        return E.isPassableTerrain({ board: board, rows: rows, cols: cols }, p.r, p.c);
      }).length;
    };
    return {
      workers: countPassable(activeZones.workers),
      police: countPassable(activeZones.police),
      fenceRow: fenceRow
    };
  }

  function editorZones() {
    const rows = editorDraft.board.length;
    const cols = editorDraft.board[0].length;
    if (editorDraft.deployZonesCustom && editorDraft.deployZones) return editorDraft.deployZones;
    return E.deriveDeployZones(editorDraft.board, rows, cols);
  }

  function ensureEditorDeployZones() {
    if (!editorDraft.deployZonesCustom || !editorDraft.deployZones) {
      editorDraft.deployZones = E.deriveDeployZones(editorDraft.board, editorDraft.board.length, editorDraft.board[0].length);
      editorDraft.deployZonesCustom = true;
    }
    return editorDraft.deployZones;
  }

  function toggleEditorDeployZone(pos) {
    if (!editorDeploySide) return;
    const terrain = E.TERRAIN[editorDraft.board[pos.r][pos.c]];
    if (!terrain || !terrain.passable) {
      setToast('不可通行地形不能设为部署区。');
      return;
    }
    const zones = ensureEditorDeployZones();
    const side = editorDeploySide;
    const list = zones[side] || (zones[side] = []);
    const index = list.findIndex(function (p) { return p.r === pos.r && p.c === pos.c; });
    if (index >= 0) {
      if (list.length <= 1) {
        setToast('每方部署区至少需要保留一格。');
        return;
      }
      list.splice(index, 1);
    } else {
      const otherSide = side === 'workers' ? 'police' : 'workers';
      zones[otherSide] = (zones[otherSide] || []).filter(function (p) {
        return !(p.r === pos.r && p.c === pos.c);
      });
      list.push({ r: pos.r, c: pos.c });
      list.sort(function (a, b) { return a.r - b.r || a.c - b.c; });
    }
    renderEditor();
  }

  function readEditorDraftInputs() {
    if (!editorDraft) return;
    editorDraft.name = (els.editorName.value || '').trim() || '自定义地图';
    editorDraft.pressureMax = Math.max(1, Math.floor(Number(els.editorPressure.value) || 1));
    editorDraft.roundLimit = Math.max(1, Math.floor(Number(els.editorRounds.value) || 1));
    editorDraft.eventCardUses = Math.max(0, Math.min(5, Math.floor(Number(els.editorEventCards.value) || 0)));
    els.editorCounts.querySelectorAll('[data-editor-count]').forEach(function (input) {
      const parts = input.getAttribute('data-editor-count').split(':');
      const side = parts[0];
      const type = parts[1];
      if (!editorDraft.unitCounts[side]) editorDraft.unitCounts[side] = {};
      editorDraft.unitCounts[side][type] = Math.max(0, Math.floor(Number(input.value) || 0));
    });
  }

  function editorValidate() {
    readEditorDraftInputs();
    return E.normalizeScenario(editorDraft);
  }

  function renderEditorSaved() {
    const saved = readSavedMaps();
    if (!saved.length) {
      els.editorSavedSelect.innerHTML = '<option value="">（没有本地地图）</option>';
      return;
    }
    els.editorSavedSelect.innerHTML = saved.map(function (sc) {
      return '<option value="' + esc(sc.id) + '">' + esc(sc.name) + '</option>';
    }).join('');
    if (saved.some(function (sc) { return sc.id === editorDraft.id; })) {
      els.editorSavedSelect.value = editorDraft.id;
    }
  }

  function editorTemplateOptions(list, selected, valueKey, labelKey) {
    return list.map(function (item) {
      const value = typeof item === 'string' ? item : item[valueKey];
      const label = typeof item === 'string' ? item : item[labelKey];
      return '<option value="' + esc(value) + '"' + (String(value) === String(selected) ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('');
  }

  function editorUnitDefaults(baseType) {
    const def = E.UNIT_TYPES[baseType] || E.UNIT_TYPES.worker;
    return {
      maxSta: def.maxSta,
      mp: def.mp,
      attack: def.attack,
      range: def.range,
      vision: def.vision,
      obs: def.obs || 0,
      stealth: def.stealth || 0
    };
  }

  function editorSelectedUnit() {
    const list = editorDraft.customUnits || [];
    return list.find(function (unit) { return unit.id === activeEditorUnitId; }) || null;
  }

  function editorSelectedCard() {
    const list = editorDraft.customEventCards || [];
    return list.find(function (card) { return card.id === activeEditorCardId; }) || null;
  }

  function nextEditorId(prefix, list) {
    let index = 1;
    while ((list || []).some(function (item) { return item.id === prefix + '-' + index; })) index++;
    return prefix + '-' + index;
  }

  function renderEditorUnits() {
    if (!els.editorUnitForm || !els.editorUnitSelect) return;
    if (!Array.isArray(editorDraft.customUnits)) editorDraft.customUnits = [];
    const list = editorDraft.customUnits;
    if (!list.some(function (unit) { return unit.id === activeEditorUnitId; })) {
      activeEditorUnitId = list.length ? list[0].id : null;
    }
    els.editorUnitSelect.innerHTML = list.length
      ? list.map(function (unit) {
        return '<option value="' + esc(unit.id) + '"' + (unit.id === activeEditorUnitId ? ' selected' : '') + '>' + esc(unit.name || unit.id) + '</option>';
      }).join('')
      : '<option value="">（没有自定义单位）</option>';
    els.editorDeleteUnit.disabled = !list.length;
    const unit = editorSelectedUnit();
    if (els.editorUnitHint) {
      els.editorUnitHint.textContent = '自定义单位使用现有技能效果模板，可编辑名称、图标、攻击特效、技能图标和全部基础属性；数量计入双方部署区容量。';
    }
    if (!unit) {
      els.editorUnitForm.innerHTML = '<p class="editor-hint">点击“新建”创建第一个自定义单位。可用的图标、特效和技能模板会显示在表单中。</p>';
      return;
    }
    const defense = E.UNIT_TYPES[unit.baseType] || E.UNIT_TYPES.worker;
    els.editorUnitForm.innerHTML =
      '<div class="editor-form-grid">' +
        '<label class="online-field"><span>名称</span><input id="editorUnitName" type="text" maxlength="32" value="' + esc(unit.name || '') + '"></label>' +
        '<label class="online-field"><span>阵营</span><select id="editorUnitSide">' +
          '<option value="workers"' + (unit.side === 'workers' ? ' selected' : '') + '>工人方</option>' +
          '<option value="police"' + (unit.side === 'police' ? ' selected' : '') + '>警察方</option></select></label>' +
        '<label class="online-field"><span>技能效果模板</span><select id="editorUnitTemplate">' + editorTemplateOptions(ABILITY_EFFECT_TEMPLATES, unit.baseType, 'id', 'label') + '</select></label>' +
        '<label class="online-field"><span>数量</span><input id="editorUnitCount" type="number" min="0" max="30" step="1" value="' + (unit.count || 0) + '"></label>' +
        '<label class="online-field"><span>图标模板</span><select id="editorUnitIconTemplate">' + editorTemplateOptions(UNIT_ICON_TEMPLATES, unit.icon, null, null) + '</select></label>' +
        '<label class="online-field"><span>单位图标</span><input id="editorUnitIcon" type="text" maxlength="4" value="' + esc(unit.icon || '') + '"></label>' +
        '<label class="online-field"><span>攻击特效</span><select id="editorUnitAttackEffect">' + editorTemplateOptions(ATTACK_EFFECT_TEMPLATES, unit.attackEffect, 'id', 'label') + '</select></label>' +
        '<label class="online-field"><span>技能图标模板</span><select id="editorUnitAbilityIconTemplate">' + editorTemplateOptions(ABILITY_ICON_TEMPLATES, unit.abilityIcon, null, null) + '</select></label>' +
        '<label class="online-field"><span>技能图标</span><input id="editorUnitAbilityIcon" type="text" maxlength="4" value="' + esc(unit.abilityIcon || '') + '"></label>' +
        '<label class="online-field"><span>耐力</span><input id="editorUnitMaxSta" type="number" min="1" max="20" step="1" value="' + (unit.maxSta || defense.maxSta) + '"></label>' +
        '<label class="online-field"><span>移动力</span><input id="editorUnitMp" type="number" min="1" max="10" step="1" value="' + (unit.mp || defense.mp) + '"></label>' +
        '<label class="online-field"><span>攻击</span><input id="editorUnitAttack" type="number" min="0" max="10" step="1" value="' + (unit.attack || 0) + '"></label>' +
        '<label class="online-field"><span>射程</span><input id="editorUnitRange" type="number" min="0" max="8" step="1" value="' + (unit.range || 0) + '"></label>' +
        '<label class="online-field"><span>视野</span><input id="editorUnitVision" type="number" min="0" max="8" step="1" value="' + (unit.vision || 0) + '"></label>' +
        '<label class="online-field"><span>观察力</span><input id="editorUnitObs" type="number" min="0" max="10" step="1" value="' + (unit.obs || 0) + '"></label>' +
        '<label class="online-field"><span>隐蔽性</span><input id="editorUnitStealth" type="number" min="0" max="10" step="1" value="' + (unit.stealth || 0) + '"></label>' +
        '<label class="online-field editor-field-wide"><span>描述</span><input id="editorUnitDesc" type="text" maxlength="160" value="' + esc(unit.desc || '') + '"></label>' +
      '</div>';
  }

  function readEditorUnitForm() {
    const unit = editorSelectedUnit();
    if (!unit) return;
    const read = function (id, fallback) {
      const el = document.getElementById(id);
      return el ? el.value : fallback;
    };
    unit.name = read('editorUnitName', unit.name);
    unit.side = read('editorUnitSide', unit.side) === 'workers' ? 'workers' : 'police';
    unit.baseType = read('editorUnitTemplate', unit.baseType);
    unit.abilityEffect = unit.baseType;
    unit.count = Math.max(0, Math.min(E.CUSTOM_UNIT_MAX || 30, Math.floor(Number(read('editorUnitCount', unit.count)) || 0)));
    unit.icon = read('editorUnitIcon', unit.icon);
    unit.attackEffect = read('editorUnitAttackEffect', unit.attackEffect);
    unit.abilityIcon = read('editorUnitAbilityIcon', unit.abilityIcon);
    ['maxSta', 'mp', 'attack', 'range', 'vision', 'obs', 'stealth'].forEach(function (key) {
      const id = 'editorUnit' + key.charAt(0).toUpperCase() + key.slice(1);
      unit[key] = Math.max(0, Math.floor(Number(read(id, unit[key])) || 0));
    });
    unit.desc = read('editorUnitDesc', unit.desc);
  }

  function renderEditorCards() {
    if (!els.editorCardForm || !els.editorCardSelect) return;
    if (!Array.isArray(editorDraft.customEventCards)) editorDraft.customEventCards = [];
    const list = editorDraft.customEventCards;
    if (!list.some(function (card) { return card.id === activeEditorCardId; })) {
      activeEditorCardId = list.length ? list[0].id : null;
    }
    if (els.editorCardTemplate) els.editorCardTemplate.innerHTML = editorTemplateOptions(EVENT_CARD_TEMPLATES, '', 'id', 'name');
    els.editorCardSelect.innerHTML = list.length
      ? list.map(function (card) {
        return '<option value="' + esc(card.id) + '"' + (card.id === activeEditorCardId ? ' selected' : '') + '>' + esc(card.name || card.id) + '</option>';
      }).join('')
      : '<option value="">（没有玩家事件卡）</option>';
    els.editorDeleteCard.disabled = !list.length;
    if (els.editorCardHint) {
      els.editorCardHint.textContent = '玩家事件卡绑定到玩家编号，而不是阵营；只有该编号的玩家在自己的阶段可以使用。图标、效果、数值和可用次数都可编辑，也可以从模板添加。';
    }
    const card = editorSelectedCard();
    if (!card) {
      els.editorCardForm.innerHTML = '<p class="editor-hint">先从模板添加一张事件卡，再编辑名称、图标、效果、目标和次数。</p>';
      return;
    }
    els.editorCardForm.innerHTML =
      '<div class="editor-form-grid">' +
        '<label class="online-field"><span>名称</span><input id="editorCardName" type="text" maxlength="32" value="' + esc(card.name || '') + '"></label>' +
        '<label class="online-field"><span>图标模板</span><select id="editorCardIconTemplate">' + editorTemplateOptions(EVENT_CARD_ICON_TEMPLATES, card.icon, null, null) + '</select></label>' +
        '<label class="online-field"><span>图标</span><input id="editorCardIcon" type="text" maxlength="4" value="' + esc(card.icon || '') + '"></label>' +
        '<label class="online-field"><span>效果</span><select id="editorCardEffect">' + editorTemplateOptions(EVENT_CARD_EFFECT_TEMPLATES, card.effect, 'id', 'label') + '</select></label>' +
        '<label class="online-field"><span>数值</span><input id="editorCardAmount" type="number" min="1" max="10" step="1" value="' + (card.amount || 1) + '"></label>' +
        '<label class="online-field"><span>绑定玩家编号</span><input id="editorCardOwner" type="number" min="1" max="12" step="1" value="' + (card.ownerPlayer || 1) + '"></label>' +
        '<label class="online-field"><span>可用次数</span><input id="editorCardUses" type="number" min="0" max="5" step="1" value="' + (card.uses === undefined ? 1 : card.uses) + '"></label>' +
        '<label class="online-field editor-field-wide"><span>描述</span><input id="editorCardDesc" type="text" maxlength="160" value="' + esc(card.desc || '') + '"></label>' +
      '</div>';
  }

  function readEditorCardForm() {
    const card = editorSelectedCard();
    if (!card) return;
    const read = function (id, fallback) {
      const el = document.getElementById(id);
      return el ? el.value : fallback;
    };
    card.name = read('editorCardName', card.name);
    card.icon = read('editorCardIcon', card.icon);
    card.effect = read('editorCardEffect', card.effect);
    card.amount = Math.max(1, Math.min(10, Math.floor(Number(read('editorCardAmount', card.amount)) || 1)));
    card.ownerPlayer = Math.max(1, Math.min(12, Math.floor(Number(read('editorCardOwner', card.ownerPlayer)) || 1)));
    card.uses = Math.max(0, Math.min(5, Math.floor(Number(read('editorCardUses', card.uses)) || 0)));
    card.desc = read('editorCardDesc', card.desc);
  }

  function renderEditorCounts() {
    const groups = [
      ['workers', '工人方'],
      ['police', '警察方']
    ];
    els.editorCounts.innerHTML = groups.map(function (group) {
      const side = group[0];
      const inputs = E.UNIT_TYPE_ORDER[side].map(function (type) {
        const def = E.UNIT_TYPES[type];
        const value = editorDraft.unitCounts[side] && editorDraft.unitCounts[side][type] !== undefined
          ? editorDraft.unitCounts[side][type]
          : 0;
        return '<label class="editor-count"><span>' + esc(def.label) + '</span>' +
          '<input type="number" min="0" max="30" step="1" data-editor-count="' + side + ':' + type + '" value="' + value + '"></label>';
      }).join('');
      return '<div class="editor-count-group"><h4>' + esc(group[1]) + '</h4>' + inputs + '</div>';
    }).join('');
  }

  function renderEditorPalette() {
    const order = ['building', 'wall', 'barricade', 'wire', 'shutter', 'road', 'concrete', 'grass', 'bush', 'forest', 'house', 'charger', 'gap', 'gate'];
    els.editorPalette.innerHTML = order.map(function (terrain) {
      const def = E.TERRAIN[terrain];
      return '<button class="editor-swatch' + (editorPaint === terrain ? ' active' : '') + '" type="button" data-editor-terrain="' + terrain + '">' +
        '<span>' + esc(TERRAIN_GLYPH[terrain] || '?') + '</span>' + esc(def.name) + '</button>';
    }).join('');
  }

  function renderEditorInfo() {
    const activeZones = editorZones();
    const cap = deployCapacityFor(editorDraft.board, activeZones);
    const customUnits = Array.isArray(editorDraft.customUnits) ? editorDraft.customUnits : [];
    const workersTotal = E.UNIT_TYPE_ORDER.workers.reduce(function (sum, type) { return sum + (editorDraft.unitCounts.workers[type] || 0); }, 0)
      + customUnits.filter(function (u) { return u.side === 'workers'; }).reduce(function (sum, u) { return sum + (Number(u.count) || 0); }, 0);
    const policeTotal = E.UNIT_TYPE_ORDER.police.reduce(function (sum, type) { return sum + (editorDraft.unitCounts.police[type] || 0); }, 0)
      + customUnits.filter(function (u) { return u.side === 'police'; }).reduce(function (sum, u) { return sum + (Number(u.count) || 0); }, 0);
    let valid = true;
    try {
      E.normalizeScenario(editorDraft);
    } catch (err) {
      valid = false;
      els.editorCapacity.textContent = err.message;
    }
    const chargerCount = editorDraft.board.reduce(function (sum, row) {
      return sum + row.filter(function (cell) { return cell === 'charger'; }).length;
    }, 0);
    if (valid) {
      els.editorCapacity.textContent = '部署区容量：工人 ' + workersTotal + ' / ' + cap.workers + '，警察 ' + policeTotal + ' / ' + cap.police + '。';
    }
    if (els.editorDeployInfo) {
      els.editorDeployInfo.textContent = '工人部署区 ' + cap.workers + ' 格；警察部署区 ' + cap.police + ' 格。' +
        (editorDraft.deployZonesCustom ? '当前为自定义部署区。' : '当前为自动部署区。');
    }
    els.editorChargerInfo.textContent = '当前充电桩 ' + chargerCount + ' 个；充电桩已作为可编辑地形，可用地形刷放置或移除。工程车可耗费 1 个行动修建或破拆。';
    return chargerCount;
  }

  function renderEditorBoard(charger) {
    const board = editorDraft.board;
    const rows = board.length;
    const cols = board[0].length;
    const zones = editorZones();
    const workerZone = new Set((zones.workers || []).map(function (p) { return p.r + ',' + p.c; }));
    const policeZone = new Set((zones.police || []).map(function (p) { return p.r + ',' + p.c; }));
    const dims = boardViewDimensions(cols, rows);
    const w = dims.width;
    const h = dims.height;
    const is25d = boardStyle === '2.5d';
    els.editorBoard.setAttribute('viewBox', boardViewBox(cols, rows));
    const parts = [patternDefinitions(), '<rect x="0" y="0" width="' + w + '" height="' + h + '" fill="transparent"/>'];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const terrain = board[r][c];
        const t = E.TERRAIN[terrain];
        const height = editorDraft.heights && editorDraft.heights[r] ? editorDraft.heights[r][c] : 0;
        const flatCenter = centerFor(r, c);
        const center = is25d ? obliqueProject(flatCenter.x, flatCenter.y, height) : flatCenter;
        const points = is25d ? pointsAttribute(projectedHexPoints(r, c, height)) : hexPoints(flatCenter.x, flatCenter.y);
        const isCharger = terrain === 'charger';
        const zoneKey = r + ',' + c;
        const isWorkerZone = workerZone.has(zoneKey);
        const isPoliceZone = policeZone.has(zoneKey);
        parts.push(
          '<g class="hex-group editor-hex' + (is25d ? ' oblique' : '') + '" data-editor-hex="' + r + ',' + c + '">',
          '<title>点击绘制' + t.name + ' · ' + E.coordLabel(r, c) + ' · 高度 ' + height + (isWorkerZone ? ' · 工人部署区' : (isPoliceZone ? ' · 警察部署区' : '')) + '</title>',
          is25d ? obliqueSideHtml(r, c, height, terrain) : '',
          '<polygon class="hex-base" points="' + points + '" fill="url(#pat-' + terrain + ')"/>',
          isWorkerZone ? '<polygon class="editor-zone workers" points="' + points + '"/>' : '',
          isPoliceZone ? '<polygon class="editor-zone police" points="' + points + '"/>' : '',
          is25d ? terrainModelHtml(terrain, center) : '',
          '<text class="coord-label" x="' + center.x.toFixed(1) + '" y="' + (center.y - (is25d ? 22 : 33)).toFixed(1) + '">' + E.coordLabel(r, c) + '</text>',
          '<text class="terrain-label" x="' + center.x.toFixed(1) + '" y="' + (center.y + (is25d ? 20 : 35)).toFixed(1) + '">' + (TERRAIN_GLYPH[terrain] || '?') + '</text>',
          height > 0 ? '<text class="height-label" x="' + (center.x + (is25d ? 19 : 27)).toFixed(1) + '" y="' + (center.y - (is25d ? 12 : 17)).toFixed(1) + '">H' + height + '</text>' : '',
          isCharger ? (is25d
            ? '<ellipse class="charger-ring" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" rx="24" ry="10"/><text class="charger-mark" x="' + center.x.toFixed(1) + '" y="' + (center.y + 4).toFixed(1) + '">充</text>'
            : '<circle class="charger-ring" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" r="30"/><text class="charger-mark" x="' + center.x.toFixed(1) + '" y="' + center.y.toFixed(1) + '">充</text>') : '',
          '</g>'
        );
      }
    }
    els.editorBoard.innerHTML = parts.join('');
  }

  function renderEditor() {
    if (!editorDraft) return;
    els.editorName.value = editorDraft.name || '';
    els.editorPressure.value = editorDraft.pressureMax || 12;
    els.editorRounds.value = editorDraft.roundLimit || 12;
    els.editorEventCards.value = editorDraft.eventCardUses === undefined ? 1 : editorDraft.eventCardUses;
    els.editorRows.value = editorDraft.board.length;
    els.editorCols.value = editorDraft.board[0].length;
    if (els.editorHeightMode) els.editorHeightMode.checked = editorHeightMode;
    if (els.editorDeployMode) els.editorDeployMode.value = editorDeploySide || '';
    renderEditorCounts();
    renderEditorUnits();
    renderEditorCards();
    renderEditorPalette();
    renderEditorSaved();
    const charger = renderEditorInfo();
    renderEditorBoard(charger);
    applyEditorZoom(editorZoom);
    els.editorHint.textContent = editorHeightMode
      ? '高度绘制模式：点击格子写入当前高度；数值范围 0–9。'
      : (editorDeploySide
        ? '部署区绘制模式：点击格子切换' + (editorDeploySide === 'workers' ? '工人方' : '警察方') + '部署区；再次点击可移除。'
        : (editorDraft.id && editorDraft.id.indexOf('custom-') === 0
          ? '自定义地图。选择地形后点击棋盘绘制；更改尺寸会重新生成地形。'
          : '选择地形后点击棋盘绘制；更改尺寸会重新生成地形。'));
  }

  function openEditorDialog() {
    let sourceId = null;
    if (els.setupDialog.open && els.setupMapSelect.value) sourceId = els.setupMapSelect.value;
    if (!sourceId) sourceId = (currentScenario && currentScenario.id) || currentSetup.scenarioId || E.DEFAULT_SCENARIO_ID;
    let source;
    try {
      source = findScenarioById(sourceId);
    } catch (err) {
      source = E.normalizeScenario(E.DEFAULT_SCENARIO_ID);
    }
    editorDraft = cloneScenarioData(source);
    editorDraft.droneCharger = null;
    const sourceIsPreset = E.SCENARIOS.some(function (sc) { return sc.id === source.id; });
    if (sourceIsPreset) {
      editorDraft.id = makeCustomMapId();
      editorDraft.name = source.name + ' 自定义';
    }
    editorPaint = 'road';
    editorHeightMode = false;
    editorDeploySide = null;
    activeEditorUnitId = null;
    activeEditorCardId = null;
    renderEditor();
    if (!els.editorDialog.open) els.editorDialog.showModal();
  }

  function useEditorMap() {
    let norm;
    try {
      norm = editorValidate();
    } catch (err) {
      setToast('地图无法使用：' + err.message);
      return;
    }
    pendingEditorScenario = cloneScenarioData(norm);
    if (els.editorDialog.open) els.editorDialog.close();
    openSetupDialog(setupContext, '__pending__');
    setToast('已把当前地图放入新对局设置。');
  }

  function saveEditorMap() {
    let norm;
    try {
      norm = editorValidate();
    } catch (err) {
      setToast('无法保存：' + err.message);
      return;
    }
    if (E.SCENARIOS.some(function (sc) { return sc.id === norm.id; })) norm.id = makeCustomMapId();
    norm.name = norm.name || '自定义地图';
    editorDraft = cloneScenarioData(norm);
    editorDraft.droneCharger = null;
    const maps = readSavedMaps().filter(function (sc) { return sc.id !== norm.id; });
    maps.push(norm);
    if (!writeSavedMaps(maps)) return;
    renderEditor();
    if (els.setupDialog.open) populateSetupMaps(norm.id);
    setToast('地图已保存到本地。');
  }

  function loadEditorMap() {
    const id = els.editorSavedSelect.value;
    if (!id) return;
    const found = readSavedMaps().find(function (sc) { return sc.id === id; });
    if (!found) return;
    try {
      editorDraft = cloneScenarioData(E.normalizeScenario(found));
      editorDraft.droneCharger = null;
    } catch (err) {
      setToast('地图无法读取：' + err.message);
      return;
    }
    editorPaint = 'road';
    editorHeightMode = false;
    editorDeploySide = null;
    activeEditorUnitId = null;
    activeEditorCardId = null;
    renderEditor();
    setToast('已读取本地地图。');
  }

  function deleteEditorMap() {
    const id = els.editorSavedSelect.value;
    if (!id) return;
    if (!confirmLocalized('删除本地地图“' + els.editorSavedSelect.options[els.editorSavedSelect.selectedIndex].text + '”？')) return;
    writeSavedMaps(readSavedMaps().filter(function (sc) { return sc.id !== id; }));
    renderEditorSaved();
    if (els.setupDialog.open) populateSetupMaps('__pending__');
    setToast('已删除本地地图。');
  }

  async function exportEditorMap() {
    let norm;
    try {
      norm = editorValidate();
    } catch (err) {
      setToast('无法导出：' + err.message);
      return;
    }
    norm.name = norm.name || '自定义地图';
    const saved = await saveJsonFile(norm.name.replace(/[\\/:*?"<>|]+/g, '_') + '.json', norm);
    if (saved) setToast('地图文件已导出。');
  }

  function importEditorMap(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const norm = E.normalizeScenario(parsed);
        editorDraft = cloneScenarioData(norm);
        editorDraft.droneCharger = null;
        editorDraft.id = editorDraft.id || makeCustomMapId();
        editorPaint = 'road';
        editorHeightMode = false;
        editorDeploySide = null;
        activeEditorUnitId = null;
        activeEditorCardId = null;
        renderEditor();
        setToast('已读取地图文件。');
      } catch (err) {
        setToast('地图文件无法读取：' + (err && err.message ? err.message : '格式错误'));
      }
      els.editorImportInput.value = '';
    };
    reader.onerror = function () {
      setToast('地图文件读取失败。');
      els.editorImportInput.value = '';
    };
    reader.readAsText(file);
  }

  function applyEditorSize() {
    const rows = Math.max(6, Math.min(E.MAX_BOARD_SIZE, Math.floor(Number(els.editorRows.value) || 8)));
    const cols = Math.max(6, Math.min(E.MAX_BOARD_SIZE, Math.floor(Number(els.editorCols.value) || 9)));
    if (rows === editorDraft.board.length && cols === editorDraft.board[0].length) return;
    if (!confirmLocalized('调整尺寸会重新生成地形，继续吗？')) return;
    editorDraft.board = defaultBoardFor(rows, cols);
    editorDraft.heights = Array.from({ length: rows }, function () { return new Array(cols).fill(0); });
    editorDraft.droneCharger = null;
    editorDraft.deployZones = null;
    editorDraft.deployZonesCustom = false;
    editorDeploySide = null;
    renderEditor();
    setToast('已按 ' + cols + '×' + rows + ' 重新生成地形。');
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
    if (actionMode === 'charger') return E.getChargerBuildOptions(game, sel.id);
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

  function confirmLocalized(message) {
    return window.confirm(window.FactoryI18n ? window.FactoryI18n.t(message) : message);
  }

  function setToast(text) {
    if (!els.toast) return;
    els.toast.textContent = window.FactoryI18n ? window.FactoryI18n.t(text) : text;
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

  function chatCanSend() {
    if (!online || online.status === 'ended' || online.status === 'error') return false;
    if (online.role === 'host') {
      if ((online.players || []).some(function (entry) { return entry.open || (entry.conn && entry.conn.open); })) return true;
      return (online.spectators || []).some(function (entry) {
        return entry.open || (entry.conn && entry.conn.open);
      });
    }
    return !!online.connected;
  }

  function chatSenderLabel(from, own) {
    const en = currentLanguage() === 'en';
    if (own) return en ? 'You' : '你';
    if (from === 'host') return en ? 'Host' : '房主';
    if (from === 'guest') return en ? 'Player' : '玩家';
    if (from === 'spectator') return en ? 'Spectator' : '观战者';
    return en ? 'System' : '系统';
  }

  function renderChatMessages() {
    if (!els.chatMessages) return;
    const en = currentLanguage() === 'en';
    if (!chatMessages.length) {
      els.chatMessages.innerHTML = '<p class="chat-empty">' + esc(en ? 'No messages yet.' : '暂无消息') + '</p>';
      return;
    }
    els.chatMessages.innerHTML = chatMessages.map(function (message) {
      const time = new Date(message.at).toLocaleTimeString(en ? 'en-US' : 'zh-CN', { hour: '2-digit', minute: '2-digit' });
      return '<div class="chat-message ' + (message.own ? 'own' : 'other') + '">' +
        '<div class="chat-sender">' + esc(chatSenderLabel(message.from, message.own)) + ' · ' + esc(time) + '</div>' +
        '<div class="chat-text">' + esc(message.text) + '</div>' +
        '</div>';
    }).join('');
    if (chatOpen) els.chatMessages.scrollTop = els.chatMessages.scrollHeight;
  }

  function updateChatUi() {
    if (!els.chatPanel) return;
    const en = currentLanguage() === 'en';
    const active = !!online;
    if (!active) {
      chatOpen = false;
      chatUnread = 0;
    }
    const canSend = chatCanSend();
    if (els.chatToggleBtn) {
      els.chatToggleBtn.hidden = !active || chatOpen;
      els.chatToggleBtn.setAttribute('aria-expanded', chatOpen ? 'true' : 'false');
    }
    if (els.chatPanel) els.chatPanel.hidden = !active || !chatOpen;
    if (els.chatUnreadBadge) {
      els.chatUnreadBadge.hidden = !chatUnread;
      els.chatUnreadBadge.textContent = chatUnread > 99 ? '99+' : String(chatUnread);
    }
    if (els.chatInput) els.chatInput.disabled = !canSend;
    if (els.chatSendBtn) els.chatSendBtn.disabled = !canSend;
    if (els.chatNote) {
      els.chatNote.textContent = canSend
        ? (en ? 'Chat is limited to the current online room.' : '聊天仅限当前联机房间。')
        : (en ? 'Waiting for a connection before you can send messages.' : '等待连接后可发送消息。');
    }
  }

  function resetChatState() {
    chatOpen = false;
    chatMessages = [];
    chatUnread = 0;
    chatSeq = 0;
    renderChatMessages();
    updateChatUi();
  }

  function toggleChatPanel(force) {
    if (!online) return;
    chatOpen = typeof force === 'boolean' ? force : !chatOpen;
    if (chatOpen) chatUnread = 0;
    updateChatUi();
    renderChatMessages();
    if (chatOpen && els.chatInput && !els.chatInput.disabled) els.chatInput.focus();
  }

  function addChatMessage(message) {
    chatMessages.push(message);
    if (chatMessages.length > CHAT_MAX_MESSAGES) chatMessages.shift();
    if (!chatOpen && !message.own) chatUnread = Math.min(99, chatUnread + 1);
    renderChatMessages();
    updateChatUi();
  }

  function sendOnlineChatRelay(session, message, exceptConn) {
    if (!online || online !== session) return;
    const sendTo = function (conn) {
      if (!conn || conn === exceptConn || !conn.open) return;
      try { conn.send(message); } catch (err) {}
    };
    (session.players || []).forEach(function (entry) { sendTo(entry.conn); });
    (session.spectators || []).forEach(function (entry) { sendTo(entry.conn); });
  }

  function handleIncomingChat(session, data, sourceConn) {
    if (!online || online !== session) return;
    let playerEntry = null;
    if (session.role === 'host') {
      playerEntry = (session.players || []).find(function (entry) { return entry.conn === sourceConn; }) || null;
      const spectatorEntry = (session.spectators || []).some(function (entry) { return entry.conn === sourceConn; });
      if (!playerEntry && !spectatorEntry) return;
    } else if (sourceConn && sourceConn !== session.conn) {
      return;
    }
    let from = data.from === 'host' || data.from === 'guest' || data.from === 'spectator' ? data.from : 'spectator';
    if (session.role === 'host') from = playerEntry ? 'guest' : 'spectator';
    const text = typeof data.text === 'string' ? data.text.trim().slice(0, CHAT_MAX_LENGTH) : '';
    if (!text) return;
    const at = Number(data.at) || Date.now();
    addChatMessage({ from: from, text: text, at: at, own: false });
    if (session.role === 'host') {
      sendOnlineChatRelay(session, {
        type: 'chat',
        id: data.id || ('chat-relay-' + Date.now()),
        from: from,
        text: text,
        at: at
      }, sourceConn);
    }
  }

  function sendChatMessage() {
    if (!chatCanSend() || !els.chatInput) {
      setToast(currentLanguage() === 'en' ? 'Chat is not connected yet.' : '聊天尚未连接。');
      return;
    }
    const text = String(els.chatInput.value || '').trim().slice(0, CHAT_MAX_LENGTH);
    if (!text) return;
    const message = {
      type: 'chat',
      id: 'chat-' + Date.now() + '-' + (++chatSeq),
      from: online.role,
      text: text,
      at: Date.now()
    };
    addChatMessage({ from: online.role, text: text, at: message.at, own: true });
    sendOnlineMessage(message);
    els.chatInput.value = '';
    els.chatInput.focus();
  }

  function sendOnlineMessage(message) {
    if (!online) return false;
    let sent = false;
    const sendTo = function (conn) {
      if (!conn || !conn.open) return;
      try {
        conn.send(message);
        sent = true;
      } catch (err) {}
    };
    if (online.role === 'host') {
      (online.players || []).forEach(function (entry) { sendTo(entry.conn); });
      (online.spectators || []).forEach(function (entry) { sendTo(entry.conn); });
    } else {
      sendTo(online.conn);
    }
    return sent;
  }

  function voiceSupported() {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.RTCPeerConnection);
  }

  function voiceEligible() {
    return !!(online && (online.role === 'host' || online.role === 'guest') && online.peer && online.peer.open);
  }

  function updateVoiceUi() {
    const eligible = voiceEligible();
    if (els.voiceBtn) {
      els.voiceBtn.hidden = !eligible;
      els.voiceBtn.disabled = eligible && !voiceSupported();
      els.voiceBtn.textContent = voice && voice.enabled
        ? (currentLanguage() === 'en' ? 'Voice: On' : '语音：开')
        : (currentLanguage() === 'en' ? 'Voice: Off' : '语音：关');
      els.voiceBtn.title = !voiceSupported()
        ? '当前环境不支持麦克风语音。'
        : (voice && voice.enabled ? '关闭语音聊天' : '开启语音聊天');
    }
    if (els.voiceMuteBtn) {
      els.voiceMuteBtn.hidden = !(eligible && voice && voice.enabled);
      els.voiceMuteBtn.textContent = voice && voice.muted
        ? (currentLanguage() === 'en' ? 'Unmute' : '取消静音')
        : (currentLanguage() === 'en' ? 'Mute' : '静音');
    }
  }

  function removeRemoteVoice(peerId) {
    if (!voice || !voice.audio) return;
    const audio = voice.audio[peerId];
    if (audio) {
      try { audio.pause(); } catch (err) {}
      try { audio.srcObject = null; } catch (err) {}
      if (audio.parentNode) audio.parentNode.removeChild(audio);
    }
    delete voice.audio[peerId];
  }

  function attachRemoteVoice(peerId, stream) {
    if (!voice) return;
    removeRemoteVoice(peerId);
    const audio = document.createElement('audio');
    audio.autoplay = true;
    audio.playsInline = true;
    audio.hidden = true;
    audio.setAttribute('data-voice-peer', peerId);
    audio.srcObject = stream;
    document.body.appendChild(audio);
    voice.audio[peerId] = audio;
    const playing = audio.play();
    if (playing && playing.catch) playing.catch(function () {});
  }

  function bindVoiceCall(call, peerId) {
    call.on('stream', function (stream) {
      if (!voice || !voice.enabled) return;
      attachRemoteVoice(peerId, stream);
    });
    call.on('close', function () {
      if (voice && voice.calls && voice.calls[peerId] === call) delete voice.calls[peerId];
      removeRemoteVoice(peerId);
    });
    call.on('error', function () {
      if (voice && voice.calls && voice.calls[peerId] === call) delete voice.calls[peerId];
      removeRemoteVoice(peerId);
    });
  }

  function initiateVoiceCall(peerId) {
    if (!voice || !voice.enabled || !voice.stream || !online || !online.peer) return;
    if (!peerId || voice.calls[peerId]) return;
    let call = null;
    try { call = online.peer.call(peerId, voice.stream); } catch (err) {}
    if (!call) return;
    voice.calls[peerId] = call;
    bindVoiceCall(call, peerId);
  }

  function handleIncomingVoiceCall(session, call) {
    if (!voice || !voice.enabled || !voice.stream) {
      try { call.close(); } catch (err) {}
      return;
    }
    const peerId = call.peer;
    if (voice.calls[peerId] && voice.calls[peerId] !== call) {
      try { voice.calls[peerId].close(); } catch (err) {}
    }
    voice.calls[peerId] = call;
    bindVoiceCall(call, peerId);
    try { call.answer(voice.stream); } catch (err) {}
  }

  function syncVoicePeers() {
    if (!voice || !voice.enabled || !voice.stream || !online || !online.peer) return;
    const me = online.myId || online.hostId;
    if (!me) return;
    const roster = onlineRoster(online).filter(function (player) {
      return player && player.kind === 'human' && player.voice && player.id && player.id !== me;
    });
    const wanted = {};
    roster.forEach(function (player) { wanted[player.id] = true; });
    const currentCalls = Object.keys(voice.calls || {});
    currentCalls.forEach(function (peerId) {
      if (!wanted[peerId]) cleanupVoicePeer(peerId);
    });
    roster.forEach(function (player) {
      if (me < player.id && !voice.calls[player.id]) initiateVoiceCall(player.id);
    });
  }

  function cleanupVoicePeer(peerId) {
    if (!voice) return;
    const call = voice.calls && voice.calls[peerId];
    if (call) {
      delete voice.calls[peerId];
      try { call.close(); } catch (err) {}
    }
    removeRemoteVoice(peerId);
  }

  async function startVoiceChat() {
    if (!online || online.role === 'spectator') return;
    if (!voiceEligible()) {
      setToast('请等待联机连接完成后再开启语音。');
      return;
    }
    if (!voiceSupported()) {
      setToast('当前浏览器或 WebView2 环境不支持麦克风语音。');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
      voice = { enabled: true, muted: false, stream: stream, calls: {}, audio: {} };
      online.voice = true;
      if (online.role === 'host') {
        sendOnlineLobby(online);
        syncVoicePeers();
      } else {
        sendOnlineMessage({ type: 'voice', enabled: true });
      }
      updateVoiceUi();
      setToast(currentLanguage() === 'en' ? 'Voice chat enabled.' : '语音聊天已开启。');
    } catch (err) {
      setToast(currentLanguage() === 'en' ? 'Microphone permission was denied or unavailable.' : '无法使用麦克风：请检查浏览器权限或设备。');
    }
  }

  function stopVoiceChat(silent) {
    if (!voice) {
      updateVoiceUi();
      return;
    }
    const wasEnabled = voice.enabled;
    if (online) {
      if (online.role === 'host') {
        online.voice = false;
        if (wasEnabled) sendOnlineLobby(online);
      } else if (online.role === 'guest' && wasEnabled) {
        online.voice = false;
        sendOnlineMessage({ type: 'voice', enabled: false });
      }
    }
    Object.keys(voice.calls || {}).forEach(function (peerId) {
      try { voice.calls[peerId].close(); } catch (err) {}
    });
    if (voice.stream) {
      try {
        voice.stream.getTracks().forEach(function (track) { track.stop(); });
      } catch (err) {}
    }
    Object.keys(voice.audio || {}).forEach(function (peerId) { removeRemoteVoice(peerId); });
    voice = null;
    updateVoiceUi();
    if (!silent && wasEnabled) setToast(currentLanguage() === 'en' ? 'Voice chat disabled.' : '语音聊天已关闭。');
  }

  function toggleVoiceMute() {
    if (!voice || !voice.enabled || !voice.stream) return;
    voice.muted = !voice.muted;
    voice.stream.getAudioTracks().forEach(function (track) { track.enabled = !voice.muted; });
    updateVoiceUi();
    setToast(voice.muted
      ? (currentLanguage() === 'en' ? 'Microphone muted.' : '麦克风已静音。')
      : (currentLanguage() === 'en' ? 'Microphone unmuted.' : '麦克风已取消静音。'));
  }

  async function toggleVoiceChat() {
    if (voice && voice.enabled) {
      stopVoiceChat(false);
      return;
    }
    await startVoiceChat();
  }

  function sendOnlineStateExcept(session, state, exceptConn) {
    if (!online || online !== session || session.role !== 'host') return;
    const message = { type: 'state', state: state };
    const sendTo = function (conn) {
      if (!conn || conn === exceptConn || !conn.open) return;
      try { conn.send(message); } catch (err) {}
    };
    (session.players || []).forEach(function (entry) { sendTo(entry.conn); });
    (session.spectators || []).forEach(function (entry) { sendTo(entry.conn); });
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

  function onlineRoster(session) {
    if (!session) return [];
    if (session.role === 'host') {
      const list = [{
        id: session.hostId || 'host',
        name: '房主',
        side: session.hostSide,
        host: true,
        kind: 'human',
        connected: true,
        voice: !!session.voice
      }];
      (session.players || []).forEach(function (player, index) {
        if (!player || !player.open) return;
        list.push({
          id: player.id,
          name: '玩家 ' + (index + 2),
          side: player.side,
          host: false,
          kind: 'human',
          connected: true,
          voice: !!player.voice
        });
      });
      (session.aiSeats || []).forEach(function (seat) {
        list.push({
          id: seat.id,
          name: seat.name,
          side: seat.side,
          host: false,
          kind: 'ai',
          connected: true,
          voice: false
        });
      });
      return list;
    }
    return (session.lobbyPlayers || []).filter(function (player) {
      return player && (player.side === 'workers' || player.side === 'police');
    }).map(function (player) {
      return {
        id: player.id,
        name: player.name || (player.host ? '房主' : (player.kind === 'ai' ? 'AI' : '玩家')),
        side: player.side,
        host: !!player.host,
        kind: player.kind === 'ai' ? 'ai' : 'human',
        connected: true,
        voice: !!player.voice
      };
    });
  }

  function onlineSideCounts(session) {
    const counts = { workers: 0, police: 0 };
    onlineRoster(session).forEach(function (player) {
      if (counts[player.side] !== undefined) counts[player.side] += 1;
    });
    return counts;
  }

  function onlineLobbyMessage(session) {
    return {
      type: 'lobby',
      hostSide: session.hostSide,
      hostId: session.hostId,
      players: onlineRoster(session),
      maxPlayers: MAX_ONLINE_PLAYERS
    };
  }

  function sendOnlineLobby(session) {
    if (!session || session.role !== 'host') return;
    sendOnlineMessage(onlineLobbyMessage(session));
  }

  function nextSideForNewPlayer(session) {
    const counts = onlineSideCounts(session);
    return counts.workers <= counts.police ? 'workers' : 'police';
  }

  function refreshHostConnected(session) {
    session.connected = (session.players || []).some(function (player) { return player.open; })
      || (session.aiSeats || []).length > 0;
  }

  function refreshHostLobbyStatus(session) {
    if (!session || session.role !== 'host' || session.started) return;
    if ((session.players || []).some(function (player) { return player.open; })
      || (session.aiSeats || []).length > 0) {
      session.status = 'lobby';
      session.message = '玩家已加入，等待你开始。';
    } else {
      session.status = 'waiting';
      session.message = '房间已创建，等待玩家加入…';
    }
  }

  function renderOnlineRoster() {
    if (!els.onlineRoster) return;
    const active = !!online;
    els.onlineRoster.hidden = !active;
    if (!active) return;
    const roster = onlineRoster(online);
    const en = currentLanguage() === 'en';
    const counts = onlineSideCounts(online);
    if (els.onlineRosterCount) {
      els.onlineRosterCount.textContent = roster.length + ' / ' + MAX_ONLINE_PLAYERS +
        (en ? ' players/AI' : ' 玩家/AI') + (en ? ' · Workers ' + counts.workers + ' / Police ' + counts.police : ' · 工人 ' + counts.workers + ' / 警察 ' + counts.police);
    }
    if (!els.onlineRosterList) return;
    els.onlineRosterList.innerHTML = roster.map(function (player) {
      const sideName = E.getSideName(player.side);
      const sideText = window.FactoryI18n ? window.FactoryI18n.translateText(sideName) : sideName;
      const isSelf = online.myId === player.id;
      const roleText = player.kind === 'ai'
        ? (player.name || 'AI')
        : (player.host
          ? (en ? 'Host' : '房主')
          : (isSelf ? (en ? 'You' : '你') : (en ? 'Player' : '玩家')));
      return '<div class="online-roster-row ' + esc(player.side) + (player.kind === 'ai' ? ' ai' : '') + '">' +
        '<span class="online-roster-side">' + esc(sideText) + '</span>' +
        '<span class="online-roster-name">' + esc(roleText) + '</span>' +
        '</div>';
    }).join('');
  }

  function renderOnlineAiSeats() {
    if (!els.onlineAiSection) return;
    const show = !!(online && online.role === 'host' && !online.started);
    els.onlineAiSection.hidden = !show;
    if (!show) return;
    const seats = online.aiSeats || [];
    els.onlineAiList.innerHTML = seats.map(function (seat) {
      return '<div class="online-ai-row" data-online-ai-id="' + esc(seat.id) + '">' +
        '<span class="ai-badge">AI</span>' +
        '<strong>' + esc(seat.name || 'AI') + '</strong>' +
        '<select data-online-ai-side aria-label="AI 阵营">' +
          '<option value="police"' + (seat.side === 'police' ? ' selected' : '') + '>警察方</option>' +
          '<option value="workers"' + (seat.side === 'workers' ? ' selected' : '') + '>工人方</option>' +
        '</select>' +
        '<button class="icon-btn online-ai-remove" type="button" data-online-ai-remove aria-label="移除 AI">×</button>' +
        '</div>';
    }).join('');
    if (els.onlineAddAiBtn) els.onlineAddAiBtn.disabled = onlineRoster(online).length >= MAX_ONLINE_PLAYERS;
  }

  function addOnlineAiSeat() {
    if (!online || online.role !== 'host' || online.started) return;
    if (onlineRoster(online).length >= MAX_ONLINE_PLAYERS) {
      setToast('最多 ' + MAX_ONLINE_PLAYERS + ' 名玩家或 AI。');
      return;
    }
    const counts = onlineSideCounts(online);
    const side = counts.workers <= counts.police ? 'workers' : 'police';
    const seq = online.aiSeq || 1;
    online.aiSeq = seq + 1;
    online.aiSeats = online.aiSeats || [];
    online.aiSeats.push({
      id: 'online-ai-' + (online.hostId || 'host') + '-' + seq,
      name: 'AI ' + seq,
      side: side,
      kind: 'ai'
    });
    refreshHostConnected(online);
    refreshHostLobbyStatus(online);
    sendOnlineLobby(online);
    updateOnlineUi();
    if (game) render();
  }

  function removeOnlineAiSeat(id) {
    if (!online || online.role !== 'host' || online.started) return;
    online.aiSeats = (online.aiSeats || []).filter(function (seat) { return seat.id !== id; });
    refreshHostConnected(online);
    refreshHostLobbyStatus(online);
    sendOnlineLobby(online);
    updateOnlineUi();
    if (game) render();
  }

  function setOnlineAiSide(id, side) {
    if (!online || online.role !== 'host' || online.started) return;
    const seat = (online.aiSeats || []).find(function (item) { return item.id === id; });
    if (!seat) return;
    seat.side = side === 'workers' ? 'workers' : 'police';
    sendOnlineLobby(online);
    updateOnlineUi();
    if (game) render();
  }

  function updateOnlineUi() {
    updateVoiceUi();
    const active = !!online;
    const sideCounts = active ? onlineSideCounts(online) : { workers: 0, police: 0 };
    const rosterCount = active ? onlineRoster(online).length : 0;
    const bothSidesReady = sideCounts.workers > 0 && sideCounts.police > 0;
    if (els.onlineBtn) els.onlineBtn.textContent = active ? '联机中' : '联机对战';
    if (els.restartBtn) els.restartBtn.disabled = !!(active && online.role !== 'host');

    if (els.onlineBar) {
      els.onlineBar.hidden = !active;
      if (active) {
        const room = displayRoomCode(online.roomCode);
        const spectatorCount = online.role === 'host' ? (online.spectators || []).length : 0;
        const spectatorSuffix = spectatorCount > 0 ? ' · 观战 ' + spectatorCount + ' 人' : '';
        let text;
        let dot = '';
        if (online.status === 'error') {
          text = '房间 ' + room + ' · ' + (online.message || '联机失败');
          dot = 'err';
        } else if (online.status === 'ended') {
          text = '房间 ' + room + ' · ' + (online.role === 'host' ? '玩家已离开' : '房主已离开');
          dot = 'err';
        } else if (!online.started) {
          if (online.status === 'disconnected') {
            text = '房间 ' + room + ' · ' + (online.role === 'host' ? '有玩家已断开' : (online.role === 'spectator' ? '观战连接已断开' : '连接已断开'));
            dot = 'err';
          } else if (online.role === 'host') {
            text = '房间 ' + room + ' · ' + (online.connected
              ? '玩家/AI ' + rosterCount + ' 人（工人 ' + sideCounts.workers + ' / 警察 ' + sideCounts.police + '）' +
                (bothSidesReady ? '，可以开始' : '，需要双方各一名玩家') + spectatorSuffix
              : (online.status === 'creating' ? '正在创建房间' : '等待玩家加入' + spectatorSuffix));
            dot = online.connected ? 'on' : 'wait';
          } else {
            text = '房间 ' + room + ' · ' + (online.connected
              ? (online.role === 'spectator' ? '观战已连接，等待房主开始' : '你是' + E.getSideName(online.mySide) + '，等待房主开始')
              : '正在连接房主');
            dot = online.connected ? 'on' : 'wait';
          }
        } else if (!online.connected) {
          dot = 'err';
          text = '房间 ' + room + ' · ' + (online.role === 'host' ? '等待玩家重新连接' : '连接已断开，可尝试重新连接');
        } else if (game.status !== 'playing') {
          dot = 'on';
          text = '房间 ' + room + ' · 联机对局结束';
        } else if (online.role === 'spectator') {
          dot = 'on';
          text = '房间 ' + room + ' · 观战中 · ' + E.getPhaseName(game.phase, game);
        } else if (online.mySide === game.phase) {
          dot = 'on';
          text = '房间 ' + room + ' · 你是' + E.getSideName(online.mySide) + ' · 轮到你行动' + spectatorSuffix;
        } else {
          dot = 'wait';
          text = '房间 ' + room + ' · 你是' + E.getSideName(online.mySide) + ' · 等待另一阵营行动' + spectatorSuffix;
        }
        els.onlineBarDot.className = 'online-dot' + (dot ? ' ' + dot : '');
        els.onlineBarText.textContent = text;
      }
    }

    if (els.onlineDialog) {
      const host = active && online.role === 'host';
      const guest = active && online.role === 'guest';
      const spectator = active && online.role === 'spectator';
      const spectatorCount = host ? (online.spectators || []).length : 0;
      const onlineStatus = active ? online.status : 'idle';
      const dot = onlineStatus === 'error' || onlineStatus === 'ended' || onlineStatus === 'disconnected' ? 'err'
        : (onlineStatus === 'waiting' || onlineStatus === 'creating' || onlineStatus === 'lobby' || onlineStatus === 'connecting' ? 'wait'
          : (onlineStatus === 'playing' ? 'on' : ''));

      if (els.onlineRoomCode) els.onlineRoomCode.textContent = host && online.roomCode ? displayRoomCode(online.roomCode) : '------';
      if (els.onlineSideSelect) {
        if (host) els.onlineSideSelect.value = online.hostSide;
        els.onlineSideSelect.disabled = !!(host && online.started) || guest || spectator;
      }
      if (els.onlinePassword) {
        els.onlinePassword.disabled = !!(host && online.roomCode && online.status !== 'error');
      }
      if (els.onlineGuestSideField) els.onlineGuestSideField.hidden = !(guest && online.connected);
      if (els.onlineGuestSideSelect) {
        if (guest && online.mySide) els.onlineGuestSideSelect.value = online.mySide;
        els.onlineGuestSideSelect.disabled = !guest || !!online.started || !online.connected;
      }
      if (els.onlineCopyCodeBtn) els.onlineCopyCodeBtn.disabled = !(host && online.roomCode && online.status !== 'error');
      if (els.onlineCopyLinkBtn) els.onlineCopyLinkBtn.disabled = !(host && online.roomCode && online.status !== 'error');
      if (els.onlineCopySpectatorLinkBtn) els.onlineCopySpectatorLinkBtn.disabled = !(host && online.roomCode && online.status !== 'error');
      if (els.onlineCreateBtn) els.onlineCreateBtn.disabled = active && online.status !== 'error';
      if (els.onlineJoinBtn) els.onlineJoinBtn.disabled = active && online.status !== 'error';
      if (els.onlineStartBtn) els.onlineStartBtn.disabled = !(host && !online.started && bothSidesReady);
      if (els.onlineLeaveBtn) els.onlineLeaveBtn.hidden = !active;
      if (els.onlineReconnectBtn) els.onlineReconnectBtn.hidden = !((guest || spectator) && !online.connected && online.status !== 'ended');
      if (els.onlineCreateStatus) {
        let createText;
        if (host) {
          if (online.started) createText = online.connected ? '联机对局进行中。' : (online.message || '联机对局进行中，等待玩家重新连接。');
          else if (online.message) createText = online.message;
          else if (online.connected) {
            createText = '玩家/AI ' + rosterCount + ' 人（工人 ' + sideCounts.workers + ' / 警察 ' + sideCounts.police + '）' +
              (bothSidesReady ? '，可以开始对局。' : '，需要双方各至少一名玩家才能开始。') +
              (spectatorCount ? ' 观战 ' + spectatorCount + ' 人。' : '');
          } else createText = '房间已创建，等待玩家加入。';
        } else if (guest) {
          createText = '你已加入房间，切换“加入房间”可查看连接状态。';
        } else if (spectator) {
          createText = '你已进入观战房间，可以查看全局棋盘。';
        } else {
          createText = '点击“创建房间”生成房间码。';
        }
        els.onlineCreateStatus.textContent = createText;
      }
      if (els.onlineJoinStatus) {
        let joinText;
        if (guest) {
          if (online.started) joinText = online.connected ? '联机对局进行中。' : (online.message || '联机对局进行中，连接已断开。');
          else joinText = online.message || ('已连接，你是' + E.getSideName(online.mySide) + '，等待房主开始对局。');
        } else if (spectator) {
          joinText = online.started ? '观战中，可以查看全局棋盘。' : (online.message || '已连接，等待房主开始，稍后观战。');
        } else if (host) {
          joinText = '你已创建房间，正在等待玩家加入。';
        } else {
          joinText = '输入房主给你的房间码。';
        }
        els.onlineJoinStatus.textContent = joinText;
      }
      if (els.onlineCreateDot) els.onlineCreateDot.className = 'online-dot' + (host && dot ? ' ' + dot : '');
      if (els.onlineJoinDot) els.onlineJoinDot.className = 'online-dot' + ((guest || spectator) && dot ? ' ' + dot : '');
    }
    renderOnlineRoster();
    renderOnlineAiSeats();
    renderOnlineLobbyRooms();
    if (online && online.role === 'host' && online.hostId) publishOnlineRoom(false);
    updateChatUi();
  }

  function handleOnlineError(session, err) {
    if (online !== session) return;
    const message = onlineErrorMessage(err);
    session.status = 'error';
    session.message = message;
    session.connected = false;
    if (session.role === 'host') {
      stopOnlineRoomHeartbeat();
      announceOnlineRoomClosed(session);
    }
    stopVoiceChat(true);
    const conn = session.conn;
    session.conn = null;
    if (conn) { try { conn.close(); } catch (e) {} }
    (session.players || []).forEach(function (entry) { try { entry.conn.close(); } catch (e) {} });
    (session.spectators || []).forEach(function (entry) { try { entry.conn.close(); } catch (e) {} });
    session.spectators = [];
    if (session.peer) { try { session.peer.destroy(); } catch (e) {} session.peer = null; }
    updateOnlineUi();
    if (session.started) render();
    setToast(message);
  }

  function ensureStateCompatibility(state) {
    if (!state) return state;
    if (!state.heights) {
      state.heights = state.board.map(function (row) { return new Array(row.length).fill(0); });
    }
    const hasChargerTile = (state.board || []).some(function (row) { return row.indexOf('charger') >= 0; });
    if (!hasChargerTile && state.droneCharger) {
      const cr = state.droneCharger.r;
      const cc = state.droneCharger.c;
      if (state.board && state.board[cr] && E.TERRAIN[state.board[cr][cc]] && E.TERRAIN[state.board[cr][cc]].passable) {
        state.board[cr][cc] = 'charger';
      }
    }
    (state.units || []).forEach(function (u) {
      if (!u) return;
      const def = u.customDef || E.UNIT_TYPES[u.type];
      u.obs = def && def.obs ? def.obs : 0;
      u.stealth = def && def.stealth ? def.stealth : 0;
    });
    return state;
  }

  function applyRemoteState(session, state, options) {
    if (online !== session) return;
    if (!state || !Array.isArray(state.units) || !state.board) return;
    ensureStateCompatibility(state);
    hideStartScreen();
    const skipEffects = !!(options && options.skipEffects);
    game = state;
    if ((options && options.resetRecord) || session.phaseReadySide !== game.phase || session.phaseReadyRound !== game.round) {
      session.phaseReady = {};
      session.phaseReadySide = game.phase;
      session.phaseReadyRound = game.round;
    }
    selectedId = null;
    actionMode = null;
    hoverAttackId = null;
    if (skipEffects) {
      lastEffectId = state.fxSeq || 0;
      clearFx();
    }
    if (options && options.resetRecord) beginBattleRecord('online');
    session.started = true;
    clearAITimer();
    window.clearTimeout(resultTimer);
    resultShown = false;
    if (game.status === 'playing' && els.resultDialog.open) els.resultDialog.close();
    render();
  }

  function handleOnlineMessage(session, data, sourceConn) {
    if (online !== session || !data || typeof data !== 'object') return;

    if (data.type === 'join-rejected') {
      const reason = data.reason === 'password'
        ? (currentLanguage() === 'en' ? 'Wrong room password.' : '房间密码错误。')
        : (currentLanguage() === 'en' ? 'The host rejected the join request.' : '房主拒绝了加入请求。');
      session.status = 'error';
      session.message = reason;
      session.connected = false;
      updateOnlineUi();
      setToast(reason);
      return;
    }

    if (data.type === 'chat') {
      handleIncomingChat(session, data, sourceConn);
      return;
    }

    if (data.type === 'interaction') {
      handleIncomingInteraction(session, data, sourceConn);
      return;
    }

    if (data.type === 'voice') {
      if (session.role === 'host') {
        const player = (session.players || []).find(function (entry) { return entry.conn === sourceConn; });
        if (player) {
          player.voice = !!data.enabled;
          sendOnlineLobby(session);
          updateOnlineUi();
          if (game) render();
          syncVoicePeers();
        }
      }
      return;
    }

    if (data.type === 'lobby') {
      if (session.role === 'host') return;
      session.hostSide = data.hostSide === 'workers' ? 'workers' : 'police';
      if (data.hostId) session.hostId = data.hostId;
      session.lobbyPlayers = Array.isArray(data.players) ? data.players : [];
      if (session.role !== 'spectator') {
        const mine = session.lobbyPlayers.find(function (player) { return player.id === session.myId; });
        session.mySide = mine ? mine.side : otherSide(session.hostSide);
      } else {
        session.mySide = null;
      }
      if (!session.started) {
        session.status = 'lobby';
        session.message = session.role === 'spectator'
          ? '已进入房间，等待房主开始，你将以观战者身份观看全局。'
          : '已连接，你是' + E.getSideName(session.mySide) + '，等待房主开始。';
      }
      updateOnlineUi();
      if (game) render();
      syncVoicePeers();
      return;
    }

    if (data.type === 'start' || data.type === 'resume') {
      if (session.role === 'host' || !data.state) return;
      session.hostSide = data.hostSide === 'workers' ? 'workers' : 'police';
      if (data.hostId) session.hostId = data.hostId;
      session.lobbyPlayers = Array.isArray(data.players) ? data.players : [];
      if (session.role === 'spectator') {
        session.mySide = null;
      } else {
        const mine = session.lobbyPlayers.find(function (player) { return player.id === session.myId; });
        session.mySide = mine ? mine.side : otherSide(session.hostSide);
      }
      session.status = 'playing';
      session.message = '';
      if (data.type === 'resume' && !session.connected) session.connected = true;
      applyRemoteState(session, data.state, { skipEffects: true, resetRecord: true });
      if (els.onlineDialog.open) els.onlineDialog.close();
      setToast(session.role === 'spectator'
        ? (data.type === 'resume' ? '已进入观战，当前对局已同步。' : '观战开始。')
        : (data.type === 'resume' ? '已重新连接，当前对局已同步。' : '联机对局开始。'));
      syncVoicePeers();
      return;
    }

    if (data.type === 'phase-ready') {
      if (session.role === 'host') {
        if (!session.started || !game || game.stage !== 'play') return;
        const player = (session.players || []).find(function (entry) { return entry.conn === sourceConn; });
        if (!player || !player.open || player.side !== game.phase || data.side !== game.phase) return;
        onlineEnsurePhaseReady();
        session.phaseReady[player.id] = true;
        broadcastOnlinePhaseReady();
        if (!maybeEndOnlinePhase()) {
          render();
          updateOnlineUi();
        }
      } else {
        if (!session.started || !game || data.side !== game.phase) return;
        session.phaseReady = {};
        (Array.isArray(data.readyIds) ? data.readyIds : []).forEach(function (id) {
          if (id) session.phaseReady[id] = true;
        });
        session.phaseReadySide = data.side;
        session.phaseReadyRound = game.round;
        render();
      }
      return;
    }

    if (data.type === 'state') {
      if (session.role === 'host') {
        const player = (session.players || []).find(function (entry) { return entry.conn === sourceConn; });
        if (!player || !player.open) return;
        if (game && session.started && player.side !== game.phase) return;
        if (game && session.started && game.stage === 'play'
          && (!data.state || data.state.phase !== game.phase || data.state.round !== game.round || data.state.stage !== game.stage)) {
          return;
        }
        applyRemoteState(session, data.state);
        sendOnlineStateExcept(session, data.state, sourceConn);
      } else {
        applyRemoteState(session, data.state);
      }
      return;
    }

    if (data.type === 'set-side') {
      if (session.role !== 'host' || session.started) return;
      const player = (session.players || []).find(function (entry) { return entry.conn === sourceConn; });
      if (!player) return;
      player.side = data.side === 'workers' ? 'workers' : 'police';
      sendOnlineLobby(session);
      updateOnlineUi();
      if (game) render();
      return;
    }

    if (data.type === 'session-end') {
      if (session.role === 'host') {
        const player = (session.players || []).find(function (entry) { return entry.conn === sourceConn; });
        if (!player) return;
        cleanupVoicePeer(player.id);
        session.players = (session.players || []).filter(function (entry) { return entry !== player; });
        try { sourceConn.close(); } catch (e) {}
        refreshHostConnected(session);
        refreshHostLobbyStatus(session);
        sendOnlineLobby(session);
        updateOnlineUi();
        if (game) render();
        return;
      }
      session.connected = false;
      const conn = session.conn;
      session.conn = null;
      if (conn) { try { conn.close(); } catch (e) {} }
      session.status = 'ended';
      session.message = data.reason || '房主已离开房间。';
      stopVoiceChat(true);
      if (session.peer) { try { session.peer.destroy(); } catch (e) {} session.peer = null; }
      selectedId = null;
      actionMode = null;
      updateOnlineUi();
      if (game) render();
      setToast(session.message);
      return;
    }

    if (data.type === 'rematch-request') {
      if (session.role === 'host') setToast('有玩家请求再来一局。');
    }
  }

  function setupPlayerConnection(session, conn) {
    if (!session || !conn) return;
    session.players = session.players || [];
    if (1 + session.players.length + (session.aiSeats || []).length >= MAX_ONLINE_PLAYERS) {
      try { conn.close(); } catch (e) {}
      session.message = '房间玩家已满（最多 ' + MAX_ONLINE_PLAYERS + ' 人）。';
      updateOnlineUi();
      return;
    }
    const entry = { conn: conn, id: conn.peer, side: nextSideForNewPlayer(session), open: false, voice: false };
    session.players.push(entry);
    let removed = false;
    const remove = function () {
      if (removed) return;
      removed = true;
      cleanupVoicePeer(entry.id);
      if (session.phaseReady) delete session.phaseReady[entry.id];
      session.players = (session.players || []).filter(function (player) { return player !== entry; });
      refreshHostConnected(session);
      refreshHostLobbyStatus(session);
      if (online === session) sendOnlineLobby(session);
      updateOnlineUi();
      if (online === session && session.started && game) {
        if (!maybeEndOnlinePhase()) render();
      } else if (game) {
        render();
      }
    };
    const markOpen = function () {
      if (entry.open) return;
      entry.open = true;
      if (online !== session || (session.players || []).indexOf(entry) < 0) return;
      refreshHostConnected(session);
      refreshHostLobbyStatus(session);
      sendOnlineLobby(session);
      if (session.started) {
        try {
          conn.send({
            type: 'resume',
            state: game,
            hostSide: session.hostSide,
            hostId: session.hostId,
            players: onlineRoster(session)
          });
          if (game && game.stage === 'play') {
            onlineEnsurePhaseReady();
            conn.send({
              type: 'phase-ready',
              side: game.phase,
              readyIds: Object.keys(session.phaseReady || {})
            });
          }
        } catch (e) {}
      }
      updateOnlineUi();
      if (game) render();
      syncVoicePeers();
    };
    conn.on('open', markOpen);
    conn.on('data', function (data) {
      if (online === session) handleOnlineMessage(session, data, conn);
    });
    conn.on('close', remove);
    conn.on('error', remove);
    if (conn.open) markOpen();
    updateOnlineUi();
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
          session.message = '玩家已加入，点击“开始对局”。';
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
      if (online === session && session.conn === conn) handleOnlineMessage(session, data, conn);
    });
    conn.on('close', function () {
      if (online !== session || session.conn !== conn) return;
      session.connected = false;
      session.conn = null;
      selectedId = null;
      actionMode = null;
      if (session.started) {
        if (session.status !== 'ended') session.status = 'disconnected';
        session.message = session.role === 'host' ? '有玩家已断开，等待重新连接…' : '连接已断开。';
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

  function setupSpectatorConnection(session, conn) {
    const entry = { conn: conn, open: false };
    session.spectators = session.spectators || [];
    session.spectators.push(entry);
    const remove = function () {
      if (!session.spectators) return;
      session.spectators = session.spectators.filter(function (s) { return s !== entry; });
      updateOnlineUi();
    };
    const markOpen = function () {
      if (entry.open) return;
      entry.open = true;
      if (online !== session || session.spectators.indexOf(entry) < 0) return;
      try {
        if (session.started) {
          conn.send({
            type: 'resume',
            state: game,
            hostSide: session.hostSide,
            hostId: session.hostId,
            players: onlineRoster(session),
            spectator: true
          });
        } else {
          conn.send({
            type: 'lobby',
            hostSide: session.hostSide,
            hostId: session.hostId,
            players: onlineRoster(session),
            spectator: true
          });
        }
      } catch (e) {}
      updateOnlineUi();
      if (game) render();
    };
    conn.on('open', markOpen);
    conn.on('data', function (data) {
      if (data && (data.type === 'chat' || data.type === 'interaction')) handleOnlineMessage(session, data, conn);
    });
    conn.on('close', remove);
    conn.on('error', remove);
    if (conn.open) markOpen();
  }

﻿  const ONLINE_LOBBY_MQTT_URL = 'wss://broker.emqx.io:8084/mqtt';
  const ONLINE_LOBBY_TOPIC_PREFIX = 'factory-standoff/lobby/v1/rooms/';
  const ONLINE_LOBBY_MAX_AGE = 60000;

  function onlineRoomAnnouncement(session) {
    const roster = onlineRoster(session);
    const human = roster.filter(function (player) { return player.kind !== 'ai'; }).length;
    return {
      v: 1,
      code: session.roomCode,
      hostSide: session.hostSide,
      workers: roster.filter(function (player) { return player.side === 'workers'; }).length,
      police: roster.filter(function (player) { return player.side === 'police'; }).length,
      human: human,
      ai: roster.length - human,
      total: roster.length,
      spectators: (session.spectators || []).length,
      hasPassword: !!session.password,
      started: !!session.started,
      closed: false,
      updatedAt: Date.now()
    };
  }

  function onlineHostMqttClientForPublish() {
    if (!window.mqtt) return null;
    if (onlineHostMqttClient) return onlineHostMqttClient;
    const client = window.mqtt.connect(ONLINE_LOBBY_MQTT_URL, {
      clientId: 'fs-host-' + Math.random().toString(36).slice(2, 10),
      reconnectPeriod: 5000,
      connectTimeout: 10000,
      keepalive: 30
    });
    client.on('connect', function () { publishOnlineRoom(true); });
    client.on('error', function () {});
    onlineHostMqttClient = client;
    return client;
  }

  function publishOnlineRoom(force) {
    if (!online || online.role !== 'host' || !online.hostId || !online.roomCode || !window.mqtt) return;
    const now = Date.now();
    if (!force && now - onlineRoomPublishAt < 5000) return;
    onlineRoomPublishAt = now;
    const client = onlineHostMqttClientForPublish();
    if (!client) return;
    client.publish(ONLINE_LOBBY_TOPIC_PREFIX + online.roomCode, JSON.stringify(onlineRoomAnnouncement(online)), { retain: true, qos: 0 });
  }

  function stopOnlineRoomHeartbeat() {
    if (onlineRoomHeartbeat) {
      window.clearInterval(onlineRoomHeartbeat);
      onlineRoomHeartbeat = null;
    }
  }

  function startOnlineRoomHeartbeat(session) {
    stopOnlineRoomHeartbeat();
    if (!session || session.role !== 'host' || online !== session) return;
    if (!onlineHostMqttClientForPublish()) return;
    publishOnlineRoom(true);
    onlineRoomHeartbeat = window.setInterval(function () {
      if (online === session && session.role === 'host') publishOnlineRoom(true);
      else stopOnlineRoomHeartbeat();
    }, 15000);
  }

  function announceOnlineRoomClosed(session) {
    if (!session || session.role !== 'host' || !session.roomCode) return;
    const client = onlineHostMqttClient;
    onlineHostMqttClient = null;
    if (!client) return;
    try {
      client.publish(ONLINE_LOBBY_TOPIC_PREFIX + session.roomCode, '', { retain: true, qos: 0 });
    } catch (err) {}
    window.setTimeout(function () { try { client.end(true); } catch (err) {} }, 400);
  }

  function onlineLobbyLabels() {
    const en = currentLanguage() === 'en';
    return {
      loading: en ? 'Loading public rooms…' : '正在读取公共房间列表…',
      empty: en ? 'No joinable rooms right now.' : '当前没有可加入的房间。',
      error: en ? 'Could not load the public room list.' : '无法读取公共房间列表。',
      join: en ? 'Join' : '加入',
      workers: en ? 'Workers' : '工人',
      police: en ? 'Police' : '警察',
      spectators: en ? 'Spectators' : '观战',
      password: en ? 'Password' : '需密码'
    };
  }

  function renderOnlineLobbyRooms() {
    if (!els.onlineRoomList) return;
    const labels = onlineLobbyLabels();
    if (onlineLobbyLoading && !onlineLobbyRooms.length) {
      els.onlineRoomList.innerHTML = '<p class="online-room-empty">' + esc(labels.loading) + '</p>';
      return;
    }
    if (onlineLobbyError && !onlineLobbyRooms.length) {
      els.onlineRoomList.innerHTML = '<p class="online-room-empty error">' + esc(labels.error) + '</p>';
      return;
    }
    if (!onlineLobbyRooms.length) {
      els.onlineRoomList.innerHTML = '<p class="online-room-empty">' + esc(labels.empty) + '</p>';
      return;
    }
    const active = !!(online && online.status !== 'error');
    els.onlineRoomList.innerHTML = onlineLobbyRooms.map(function (room) {
      const meta = labels.workers + ' ' + (room.workers || 0) + ' · ' + labels.police + ' ' + (room.police || 0) +
        (room.spectators ? ' · ' + labels.spectators + ' ' + room.spectators : '') +
        (room.hasPassword ? ' · ' + labels.password : '');
      return '<div class="online-room-row">' +
        '<div class="online-room-info">' +
          '<strong class="online-room-code">' + esc(displayRoomCode(room.code)) + '</strong>' +
          '<span class="online-room-meta">' + esc(meta) + '</span>' +
        '</div>' +
        '<button class="btn btn-small btn-primary online-room-join" type="button" data-join-room="' + esc(room.code) + '"' +
          (room.hasPassword ? ' data-room-protected="1"' : '') +
          (active ? ' disabled' : '') + '>' + esc(labels.join) + '</button>' +
      '</div>';
    }).join('');
  }

  function stopOnlineLobbyPolling() {
    if (onlineLobbyTimer) {
      window.clearInterval(onlineLobbyTimer);
      onlineLobbyTimer = null;
    }
    if (onlineLobbyMqttClient) {
      const client = onlineLobbyMqttClient;
      onlineLobbyMqttClient = null;
      try { client.end(true); } catch (err) {}
    }
    onlineLobbyRoomsMap = new Map();
    onlineLobbyRooms = [];
    onlineLobbyLoading = false;
    onlineLobbyError = false;
  }

  function pruneOnlineLobbyRooms() {
    const now = Date.now();
    let changed = false;
    onlineLobbyRoomsMap.forEach(function (room, code) {
      if (now - room.updatedAt > ONLINE_LOBBY_MAX_AGE) {
        onlineLobbyRoomsMap.delete(code);
        changed = true;
      }
    });
    if (changed) {
      onlineLobbyRooms = Array.from(onlineLobbyRoomsMap.values()).filter(function (room) {
        if (online && online.role === 'host' && online.roomCode === room.code) return false;
        return true;
      }).sort(function (a, b) { return b.updatedAt - a.updatedAt; });
      renderOnlineLobbyRooms();
    }
  }

  function refreshOnlineLobby() {
    stopOnlineLobbyPolling();
    startOnlineLobbyPolling();
  }

  function startOnlineLobbyPolling() {
    if (onlineLobbyMqttClient) return;
    if (!window.mqtt) {
      onlineLobbyError = true;
      onlineLobbyLoading = false;
      renderOnlineLobbyRooms();
      return;
    }
    onlineLobbyLoading = true;
    onlineLobbyError = false;
    renderOnlineLobbyRooms();
    const client = window.mqtt.connect(ONLINE_LOBBY_MQTT_URL, {
      clientId: 'fs-lobby-' + Math.random().toString(36).slice(2, 10),
      reconnectPeriod: 5000,
      connectTimeout: 10000,
      keepalive: 30
    });
    onlineLobbyMqttClient = client;
    client.on('connect', function () {
      if (onlineLobbyMqttClient !== client) return;
      onlineLobbyError = false;
      client.subscribe(ONLINE_LOBBY_TOPIC_PREFIX + '+', { qos: 0 }, function (err) {
        if (onlineLobbyMqttClient !== client) return;
        onlineLobbyLoading = false;
        if (err) onlineLobbyError = true;
        renderOnlineLobbyRooms();
      });
    });
    client.on('message', function (topic, payload) {
      if (onlineLobbyMqttClient !== client) return;
      const code = topic.indexOf(ONLINE_LOBBY_TOPIC_PREFIX) === 0 ? topic.slice(ONLINE_LOBBY_TOPIC_PREFIX.length) : '';
      if (!code) return;
      const text = payload ? payload.toString() : '';
      if (!text) {
        onlineLobbyRoomsMap.delete(code);
      } else {
        let data;
        try { data = JSON.parse(text); } catch (err) { return; }
        if (!data || data.v !== 1 || !data.code) return;
        const stamp = Number(data.updatedAt || 0) || Date.now();
        if (Date.now() - stamp > ONLINE_LOBBY_MAX_AGE) {
          onlineLobbyRoomsMap.delete(code);
        } else if (data.closed || data.started) {
          onlineLobbyRoomsMap.delete(code);
        } else {
          onlineLobbyRoomsMap.set(code, {
            code: code,
            workers: Number(data.workers || 0),
            police: Number(data.police || 0),
            spectators: Number(data.spectators || 0),
            total: Number(data.total || 0),
            hasPassword: !!data.hasPassword,
            started: false,
            updatedAt: stamp
          });
        }
      }
      onlineLobbyRooms = Array.from(onlineLobbyRoomsMap.values()).filter(function (room) {
        if (online && online.role === 'host' && online.roomCode === room.code) return false;
        return true;
      }).sort(function (a, b) { return b.updatedAt - a.updatedAt; });
      onlineLobbyError = false;
      renderOnlineLobbyRooms();
    });
    client.on('error', function () {
      if (onlineLobbyMqttClient !== client) return;
      onlineLobbyError = true;
      onlineLobbyLoading = false;
      renderOnlineLobbyRooms();
    });
    client.on('close', function () {
      if (onlineLobbyMqttClient !== client) return;
      onlineLobbyError = true;
      renderOnlineLobbyRooms();
    });
    onlineLobbyTimer = window.setInterval(pruneOnlineLobbyRooms, 5000);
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
    const password = els.onlinePassword ? String(els.onlinePassword.value || '').slice(0, 32) : '';
    const session = {
      role: 'host',
      roomCode: code,
      password: password || null,
      hostSide: side,
      mySide: side,
      peer: null,
      conn: null,
      hostId: null,
      myId: null,
      voice: false,
      players: [],
      aiSeats: [],
      aiSeq: 1,
      lobbyPlayers: [],
      spectators: [],
      connected: false,
      started: false,
      phaseReady: {},
      phaseReadySide: null,
      phaseReadyRound: null,
      status: 'creating',
      message: '正在创建房间…'
    };
    online = session;
    resetChatState();
    onlineTab = 'create';
    selectOnlineTab('create');
    openOnlineDialog('create');
    updateOnlineUi();

    const peer = new window.Peer(peerIdForRoom(code), { debug: 1 });
    session.peer = peer;
    peer.on('open', function () {
      if (online !== session || session.peer !== peer) return;
      session.hostId = peer.id;
      session.myId = peer.id;
      if (session.status === 'creating') {
        session.status = 'waiting';
        session.message = '房间已创建，等待玩家加入…';
        updateOnlineUi();
      }
      startOnlineRoomHeartbeat(session);
    });
    peer.on('connection', function (conn) {
      if (online !== session || session.peer !== peer) { try { conn.close(); } catch (e) {} return; }
      const supplied = conn.metadata && typeof conn.metadata.password === 'string' ? conn.metadata.password : '';
      if (session.password && supplied !== session.password) {
        const reject = function () {
          try { conn.send({ type: 'join-rejected', reason: 'password' }); } catch (e) {}
          window.setTimeout(function () { try { conn.close(); } catch (e) {} }, 300);
        };
        if (conn.open) reject();
        else conn.on('open', reject);
        return;
      }
      const role = conn.metadata && conn.metadata.role === 'spectator' ? 'spectator' : 'player';
      if (role === 'spectator') setupSpectatorConnection(session, conn);
      else setupPlayerConnection(session, conn);
    });
    peer.on('call', function (call) {
      if (online !== session || session.peer !== peer) { try { call.close(); } catch (e) {} return; }
      handleIncomingVoiceCall(session, call);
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
    peer.on('call', function (call) {
      if (online !== session || session.peer !== peer) { try { call.close(); } catch (e) {} return; }
      handleIncomingVoiceCall(session, call);
    });
    peer.on('open', function () {
      if (online !== session || session.peer !== peer) return;
      session.myId = peer.id;
      const conn = peer.connect(peerIdForRoom(session.roomCode), {
        reliable: true,
        metadata: { role: session.role, password: session.password || '' }
      });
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
    const spectator = !!(els.onlineJoinSpectator && els.onlineJoinSpectator.checked);
    const password = els.onlineJoinPassword ? String(els.onlineJoinPassword.value || '').slice(0, 32) : '';
    const session = {
      role: spectator ? 'spectator' : 'guest',
      roomCode: code,
      password: password,
      hostSide: null,
      hostId: null,
      myId: null,
      mySide: null,
      voice: false,
      players: [],
      aiSeats: [],
      lobbyPlayers: [],
      peer: null,
      conn: null,
      connected: false,
      started: false,
      phaseReady: {},
      phaseReadySide: null,
      phaseReadyRound: null,
      status: 'connecting',
      message: spectator ? '正在连接房主，准备观战…' : '正在连接房主…'
    };
    online = session;
    resetChatState();
    onlineTab = 'join';
    selectOnlineTab('join');
    openOnlineDialog('join');
    updateOnlineUi();
    startGuestPeer(session);
  }

  function reconnectOnline() {
    if (!online || (online.role !== 'guest' && online.role !== 'spectator')) return;
    if (online.connected) return;
    if (online.status === 'ended') {
      setToast('房主已离开房间，无法重新连接。');
      return;
    }
    startGuestPeer(online);
  }

  function startOnlineGame(skipConfirm, setup) {
    hideStartScreen();
    if (replay) exitReplay();
    if (!online || online.role !== 'host') return;
    if (!seatsCoverBothSides(onlineRoster(online))) {
      setToast('需要工人方和警察方各至少有一名玩家或 AI。');
      return;
    }
    if (!skipConfirm && game.log.length > 1 && game.status === 'playing') {
      if (!confirmLocalized('开始新对局？当前棋盘进度会丢失。')) return;
    }
    if (!online.started) {
      online.hostSide = els.onlineSideSelect.value === 'workers' ? 'workers' : 'police';
    }
    const chosen = setup || online.hostSetup || {
      mode: 'hotseat', humanSide: online.hostSide, deployment: true, scenarioId: E.DEFAULT_SCENARIO_ID
    };
    let scenario;
    try {
      scenario = chosen.scenario ? E.normalizeScenario(chosen.scenario) : findScenarioById(chosen.scenarioId);
    } catch (err) {
      setToast('地图无法使用：' + err.message);
      return;
    }
    pendingEditorScenario = null;
    online.hostSetup = {
      mode: 'hotseat',
      humanSide: online.hostSide,
      deployment: chosen.deployment !== false,
      scenarioId: scenario.id,
      scenario: scenario
    };
    online.mySide = online.hostSide;
    clearAITimer();
    game = E.createGame({
      scenario: scenario,
      deployment: online.hostSetup.deployment,
      players: onlineRoster(online)
    });
    lastEffectId = 0;
    aiStepLabel = '';
    hoverAttackId = null;
    clearFx();
    beginBattleRecord('online');
    currentScenario = scenario;
    selectedId = null;
    actionMode = null;
    resultShown = false;
    window.clearTimeout(resultTimer);
    window.clearTimeout(toastTimer);
    if (els.resultDialog.open) els.resultDialog.close();
    online.started = true;
    online.status = 'playing';
    online.message = '';
    online.phaseReady = {};
    online.phaseReadySide = game.phase;
    online.phaseReadyRound = game.round;
    sendOnlineMessage({
      type: 'start',
      state: game,
      hostSide: online.hostSide,
      hostId: online.hostId,
      players: onlineRoster(online)
    });
    if (els.onlineDialog.open) els.onlineDialog.close();
    render();
    setToast(game.stage === 'deploy' ? '联机对局开始：先部署单位。' : '联机对局开始：警察方先行动。');
  }

  function leaveOnline(silent) {
    if (!online) return;
    const session = online;
    clearAITimer();
    stopVoiceChat(true);
    if (session.role === 'host') {
      stopOnlineRoomHeartbeat();
      announceOnlineRoomClosed(session);
    }
    if (session.role !== 'spectator') {
      sendOnlineMessage({ type: 'session-end', reason: session.role === 'host' ? '房主已离开房间。' : '玩家已离开房间。' });
    }
    if (session.conn) { try { session.conn.close(); } catch (e) {} }
    (session.players || []).forEach(function (entry) { try { entry.conn.close(); } catch (e) {} });
    (session.spectators || []).forEach(function (entry) { try { entry.conn.close(); } catch (e) {} });
    if (session.peer) { try { session.peer.destroy(); } catch (e) {} }
    online = null;
    resetChatState();
    localMode = 'hotseat';
    selectedId = null;
    actionMode = null;
    if (els.onlineDialog && els.onlineDialog.open) els.onlineDialog.close();
    render();
    if (!silent) setToast(session.role === 'spectator' ? '已退出观战。' : '已离开联机房间，当前棋盘保留为双人同屏。');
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

  function inviteBaseUrl() {
    const desktopQuery = new URLSearchParams(window.location.search).get('desktop') === '1';
    const androidAssetHost = window.location.hostname === 'appassets.androidplatform.net';
    if (window.location.protocol === 'file:' || desktopQuery || window.FactoryStandoffAndroid || androidAssetHost) {
      return 'https://ahwps2002.github.io/factory-standoff-simulator/';
    }
    return window.location.href.split('#')[0].split('?')[0];
  }

  function copyInviteLink() {
    if (!online || online.role !== 'host' || !online.roomCode) return;
    const link = inviteBaseUrl() + '?room=' + encodeURIComponent(displayRoomCode(online.roomCode));
    copyText(link, '邀请链接已复制。');
  }

  function copySpectatorLink() {
    if (!online || online.role !== 'host' || !online.roomCode) return;
    const link = inviteBaseUrl() + '?room=' + encodeURIComponent(displayRoomCode(online.roomCode)) + '&spectate=1';
    copyText(link, '观战链接已复制。');
  }

  function selectOnlineTab(tab) {
    onlineTab = tab === 'join' ? 'join' : 'create';
    if (els.onlineCreateTab) els.onlineCreateTab.classList.toggle('active', onlineTab === 'create');
    if (els.onlineJoinTab) els.onlineJoinTab.classList.toggle('active', onlineTab === 'join');
    if (els.onlineCreateTab) els.onlineCreateTab.setAttribute('aria-selected', onlineTab === 'create' ? 'true' : 'false');
    if (els.onlineJoinTab) els.onlineJoinTab.setAttribute('aria-selected', onlineTab === 'join' ? 'true' : 'false');
    if (els.onlineCreatePanel) els.onlineCreatePanel.hidden = onlineTab !== 'create';
    if (els.onlineJoinPanel) els.onlineJoinPanel.hidden = onlineTab !== 'join';
    if (onlineTab === 'join') {
      if (els.onlineDialog && els.onlineDialog.open) startOnlineLobbyPolling();
    } else {
      stopOnlineLobbyPolling();
    }
  }

  function openOnlineDialog(tab) {
    if (!els.onlineDialog) return;
    if (tab) {
      selectOnlineTab(tab);
    } else if (online) {
      selectOnlineTab(online.role === 'host' ? 'create' : 'join');
    } else {
      selectOnlineTab(onlineTab);
    }
    if (!els.onlineDialog.open) els.onlineDialog.showModal();
    if (onlineTab === 'join') startOnlineLobbyPolling();
    updateOnlineUi();
    if (onlineTab === 'join' && els.onlineJoinCode && !els.onlineJoinCode.value) {
      els.onlineJoinCode.focus();
    }
  }

  function updateColorModeButton() {
    if (!els.colorModeBtn) return;
    const en = currentLanguage() === 'en';
    els.colorModeBtn.textContent = colorMode === 'player'
      ? (en ? 'Colors: Players' : '配色：玩家')
      : (en ? 'Colors: Faction' : '配色：阵营');
    els.colorModeBtn.title = colorMode === 'player'
      ? (en ? 'Switch to faction colors' : '切换为按阵营配色')
      : (en ? 'Switch to player-number colors' : '切换为按玩家编号配色');
  }

  function setColorMode(mode) {
    colorMode = mode === 'player' ? 'player' : 'faction';
    try { localStorage.setItem('factoryStandoffColorMode', colorMode); } catch (err) {}
    document.body.dataset.colorMode = colorMode;
    if (els.colorModeSelect) els.colorModeSelect.value = colorMode;
    updateColorModeButton();
    render();
  }

  function loadColorMode() {
    try {
      colorMode = localStorage.getItem('factoryStandoffColorMode') === 'player' ? 'player' : 'faction';
    } catch (err) {
      colorMode = 'faction';
    }
    document.body.dataset.colorMode = colorMode;
    if (els.colorModeSelect) els.colorModeSelect.value = colorMode;
    updateColorModeButton();
  }

  function applyTheme(theme) {
    const allowed = ['dark', 'light', 'sepia', 'contrast'];
    colorTheme = allowed.indexOf(theme) >= 0 ? theme : 'dark';
    document.body.dataset.theme = colorTheme;
    if (els.themeSelect) els.themeSelect.value = colorTheme;
  }

  function setTheme(theme) {
    applyTheme(theme);
    try { localStorage.setItem('factoryStandoffTheme', colorTheme); } catch (err) {}
  }

  function loadTheme() {
    try {
      applyTheme(localStorage.getItem('factoryStandoffTheme') || 'dark');
    } catch (err) {
      applyTheme('dark');
    }
  }

  function applyBoardStyle(style) {
    boardStyle = style === '2.5d' ? '2.5d' : 'flat';
    document.body.dataset.boardStyle = boardStyle;
    if (els.boardStyleSelect) els.boardStyleSelect.value = boardStyle;
  }

  function setBoardStyle(style) {
    const previous = boardStyle;
    applyBoardStyle(style);
    try { localStorage.setItem('factoryStandoffBoardStyle', boardStyle); } catch (err) {}
    if (previous !== boardStyle) {
      if (game) render();
      if (editorDraft) renderEditor();
    }
  }

  function loadBoardStyle() {
    try {
      applyBoardStyle(localStorage.getItem('factoryStandoffBoardStyle') || 'flat');
    } catch (err) {
      applyBoardStyle('flat');
    }
  }

  const HIDDEN_PANELS_KEY = 'factoryStandoffHiddenPanels';

  function applyHiddenPanels() {
    if (els.unitRosterPanel) els.unitRosterPanel.classList.toggle('panel-collapsed', !!hiddenPanels.unitRoster);
    if (els.eventPanel) els.eventPanel.classList.toggle('panel-collapsed', !!hiddenPanels.eventCards);
    if (els.menuActions) els.menuActions.hidden = !!hiddenPanels.menu;
    const en = currentLanguage() === 'en';
    const label = function (button, hidden) {
      if (!button) return;
      button.textContent = hidden ? (en ? 'Show' : '展开') : (en ? 'Hide' : '收起');
      button.setAttribute('aria-expanded', hidden ? 'false' : 'true');
    };
    label(els.unitRosterCollapseBtn, hiddenPanels.unitRoster);
    label(els.eventCollapseBtn, hiddenPanels.eventCards);
    label(els.menuCollapseBtn, hiddenPanels.menu);
  }

  function saveHiddenPanels() {
    try { localStorage.setItem(HIDDEN_PANELS_KEY, JSON.stringify(hiddenPanels)); } catch (err) {}
  }

  function loadHiddenPanels() {
    try {
      const parsed = JSON.parse(localStorage.getItem(HIDDEN_PANELS_KEY) || '{}');
      hiddenPanels = {
        unitRoster: !!parsed.unitRoster,
        eventCards: !!parsed.eventCards,
        menu: !!parsed.menu
      };
    } catch (err) {
      hiddenPanels = { unitRoster: false, eventCards: false, menu: false };
    }
    applyHiddenPanels();
  }

  function setPanelHidden(key, hidden) {
    if (!Object.prototype.hasOwnProperty.call(hiddenPanels, key)) return;
    hiddenPanels[key] = !!hidden;
    applyHiddenPanels();
    saveHiddenPanels();
  }

  function openSettingsDialog() {
    if (els.settingsDialog && !els.settingsDialog.open) els.settingsDialog.showModal();
  }

  function render() {
    document.body.dataset.phase = game.phase;
    document.body.dataset.online = online ? (online.role + (online.connected ? '-on' : '-off')) : '';
    document.body.dataset.colorMode = colorMode;
    if (!replay) {
      if (!battleRecord) beginBattleRecord();
      recordBattleSnapshot();
    }
    const selectedForControl = selectedId ? E.getUnit(game, selectedId) : null;
    if (selectedId && (!canLocalAct() || (selectedForControl && !canControlUnit(selectedForControl)))) {
      selectedId = null;
      actionMode = null;
    }
    if (els.boardTitle) els.boardTitle.textContent = game.scenarioName || '哈兰汽车零件厂';
    if (els.boardDims) els.boardDims.textContent = game.cols + ' × ' + game.rows;
    if (els.boardRounds) els.boardRounds.textContent = game.roundLimit;
    if (els.visionSide) els.visionSide.textContent = viewingSide() ? E.getSideName(viewingSide()) + '视野' : '全局观战视角';
    if (!isAISide(game.phase)) aiStepLabel = '';
    renderTopbar();
    renderBoard();
    applyGameZoom(gameZoom);
    renderPlayerCards();
    renderUnitRoster();
    consumeEffects();
    renderSelection();
    renderLog();
    renderEventCards();
    renderHint();
    updateOnlineUi();
    updateAttackPreview();
    updateReplayUi();
    if (!replay && game.status !== 'playing') beginResultTimer();
    scheduleAIIfNeeded();
  }

  function ensurePressureBar() {
    if (els.pressureBar.children.length) {
      // 切换地图时重建压力格，避免保留旧地图的分段数。
      els.pressureBar.innerHTML = '';
    }
    for (let i = 0; i < game.pressureMax; i++) {
      const seg = document.createElement('span');
      seg.className = 'pressure-seg';
      els.pressureBar.appendChild(seg);
    }
    els.pressureBar.dataset.max = String(game.pressureMax);
  }

  function renderTopbar() {
    els.roundValue.textContent = game.round + ' / ' + game.roundLimit;
    els.phaseValue.textContent = game.status === 'playing' ? E.getPhaseName(game.phase, game) : '对局结束';
    els.chargeValue.textContent = '不限';
    if (els.pressureBar.dataset.max !== String(game.pressureMax)) ensurePressureBar();
    const p = Math.min(game.pressure, game.pressureMax);
    els.pressureValue.textContent = game.pressureStarted
      ? p + ' / ' + game.pressureMax
      : p + ' / ' + game.pressureMax + ' · 未触发';
    els.pressureValue.title = game.pressureStarted
      ? ''
      : '警方首次破拆障碍物后，信息员才会开始增加舆论压力。';
    els.pressureBar.classList.toggle('untriggered', !game.pressureStarted);
    if (els.skipAiBtn) {
      const aiTurn = game.status === 'playing' && isAISide(game.phase) && (!online || online.role === 'host');
      els.skipAiBtn.hidden = !aiTurn;
      els.skipAiBtn.disabled = !aiTurn;
    }

    Array.prototype.forEach.call(els.pressureBar.children, function (seg, i) {
      let cls = 'pressure-seg';
      if (i < p) cls += ' filled';
      if (i < p && p >= Math.ceil(game.pressureMax * 0.8)) cls += ' hot';
      seg.className = cls;
    });

    if (replay) {
      els.endPhaseBtn.textContent = '复盘模式';
      els.endPhaseBtn.disabled = true;
    } else if (game.status !== 'playing') {
      els.endPhaseBtn.textContent = '对局结束';
      els.endPhaseBtn.disabled = true;
    } else {
      const deploying = game.stage === 'deploy';
      const remaining = deploying
        ? game.units.filter(function (u) { return u.alive && u.side === game.phase && !u.placed; }).length
        : 0;
      const remainingOwn = deploying
        ? game.units.filter(function (u) { return u.alive && u.side === game.phase && !u.placed && canControlUnit(u); }).length
        : 0;
      let onlinePhaseSelfReady = false;
      let onlinePhaseReadyCount = 0;
      let onlinePhaseHumanCount = 0;
      if (online && online.started && online.role !== 'spectator' && game.stage === 'play') {
        onlineEnsurePhaseReady();
        onlinePhaseSelfReady = onlineSelfReady();
        onlinePhaseHumanCount = onlineHumanSidePlayers(game.phase).length;
        onlinePhaseReadyCount = onlineReadyCount(game.phase);
      }
      if (!canLocalAct()) {
        if (online) {
          els.endPhaseBtn.textContent = online.role === 'spectator'
            ? (online.started ? '观战中' : '等待观战开始')
            : (online.started ? (online.connected ? (deploying ? '等待另一阵营部署' : '等待另一阵营行动') : '联机已断开') : '联机未就绪');
        } else {
          const lock = localAutoLockCopy();
          els.endPhaseBtn.textContent = lock ? lock.title : '等待 AI';
        }
      } else if (deploying) {
        els.endPhaseBtn.textContent = remainingOwn > 0
          ? '还需部署 ' + remainingOwn + ' 个单位'
          : (remaining > 0 ? '等待同阵营其他玩家/AI部署' : '完成' + E.getSideName(game.phase) + '部署');
      } else if (onlinePhaseHumanCount > 0) {
        const en = currentLanguage() === 'en';
        if (onlinePhaseSelfReady) {
          if (onlinePhaseReadyCount < onlinePhaseHumanCount) {
            els.endPhaseBtn.textContent = en ? 'Ended — waiting for allied players' : '已结束，等待同阵营其他玩家';
          } else {
            els.endPhaseBtn.textContent = en ? 'Ended — waiting for phase' : '已结束，等待本阶段结算';
          }
        } else if (onlinePhaseHumanCount > 1) {
          if (en) {
            els.endPhaseBtn.textContent = 'End phase · ' + onlinePhaseReadyCount + '/' + onlinePhaseHumanCount + ' ended';
          } else {
            els.endPhaseBtn.textContent = '结束' + (game.phase === 'police' ? '警察' : '工人') + '阶段 · 已结束 ' +
              onlinePhaseReadyCount + '/' + onlinePhaseHumanCount;
          }
        } else {
          els.endPhaseBtn.textContent = game.phase === 'police'
            ? '结束警察阶段'
            : '结束工人阶段 · 结算回合';
        }
      } else {
        els.endPhaseBtn.textContent = game.phase === 'police'
          ? '结束警察阶段'
          : '结束工人阶段 · 结算回合';
      }
      els.endPhaseBtn.disabled = !!game.pendingPush || !!actionMode || !canLocalAct()
        || (deploying && remaining > 0) || (game.stage === 'play' && onlinePhaseSelfReady);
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
      '<pattern id="pat-bush" width="20" height="20" patternUnits="userSpaceOnUse">',
      '<rect width="20" height="20" fill="#314a31"/>',
      '<circle cx="6" cy="8" r="4" fill="#456a43"/><circle cx="14" cy="13" r="4.5" fill="#3d5e3c"/>',
      '</pattern>',
      '<pattern id="pat-forest" width="24" height="24" patternUnits="userSpaceOnUse">',
      '<rect width="24" height="24" fill="#1d3122"/>',
      '<path d="M6 18V9M6 9l-4 6h8zM18 21V11M18 11l-5 7h10z" fill="#315637" stroke="#416b45" stroke-width="1"/>',
      '</pattern>',
      '<pattern id="pat-house" width="22" height="22" patternUnits="userSpaceOnUse">',
      '<rect width="22" height="22" fill="#4b3a35"/>',
      '<path d="M0 7H22M0 15H22M7 0V7M15 15V22" stroke="#6a5146" stroke-width="1.3" opacity=".85"/>',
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
      '<pattern id="pat-charger" width="24" height="24" patternUnits="userSpaceOnUse">',
      '<rect width="24" height="24" fill="#2b4a52"/>',
      '<path d="M5 18h14M7 18v-8h10v8M12 10V6l4 3-4 1" fill="none" stroke="#8fe3d2" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
      '<circle cx="12" cy="7" r="1.4" fill="#c8fff4"/>',
      '</pattern>',
      '</defs>'
    ].join('');
  }

  function renderBoard() {
    const boardDims = boardViewDimensions(game.cols, game.rows);
    const boardW = boardDims.width;
    const boardH = boardDims.height;
    const is25d = boardStyle === '2.5d';
    els.board.setAttribute('viewBox', boardViewBox(game.cols, game.rows));
    const canAct = canLocalAct() && game.status === 'playing';
    const sel = canAct ? selectedUnit() : null;
    const deployMode = game.stage === 'deploy';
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
    const deployOptions = (sel && deployMode) ? E.getDeploymentOptions(game, sel.id) : [];
    const deployKeys = new Set(deployOptions.map(function (p) { return p.r + ',' + p.c; }));
    const pushKeys = new Set();
    if (game.pendingPush) {
      game.pendingPush.options.forEach(function (p) { pushKeys.add(p.r + ',' + p.c); });
    }
    const viewSide = viewingSide();
    const visibleHexes = new Set();
    if (viewSide) {
      E.getVisionHexes(game, viewSide).forEach(function (key) { visibleHexes.add(key); });
    } else {
      for (let r = 0; r < game.rows; r++) {
        for (let c = 0; c < game.cols; c++) visibleHexes.add(r + ',' + c);
      }
    }
    const buildByKey = new Map();
    game.builds.forEach(function (b) {
      const k = b.r + ',' + b.c;
      if (visibleHexes.has(k)) buildByKey.set(k, b);
    });

    const parts = [];
    parts.push(patternDefinitions());
    parts.push('<rect x="0" y="0" width="' + boardW + '" height="' + boardH + '" fill="transparent"/>');

    for (let r = 0; r < game.rows; r++) {
      for (let c = 0; c < game.cols; c++) {
        const terrainId = game.board[r][c];
        const t = E.TERRAIN[terrainId];
        const height = E.heightAt(game, r, c);
        const flatCenter = centerFor(r, c);
        const center = is25d ? obliqueProject(flatCenter.x, flatCenter.y, height) : flatCenter;
        const points = is25d ? pointsAttribute(projectedHexPoints(r, c, height)) : hexPoints(flatCenter.x, flatCenter.y);
        const sideHtml = is25d ? obliqueSideHtml(r, c, height, terrainId) : '';
        const key = r + ',' + c;
        const overlays = [];
        const build = buildByKey.get(key);
        const charger = terrainId === 'charger';

        if (!visibleHexes.has(key)) overlays.push('fog');
        if (build) overlays.push(build.failed ? 'build failed' : 'build');

        if (deployMode) {
          if (deployKeys.has(key)) overlays.push('deploy');
        } else if (game.pendingPush) {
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
        titleBits.push('地块高度 ' + height);
        if (t.passable) titleBits.push('进入消耗 ' + t.cost + ' 点移动力');
        else titleBits.push('不可通行');
        titleBits.push(t.breachTo ? '可破障' : '不可破障');
        if (t.dismantlable) titleBits.push('可被工人或警员拆除');
        if (build) titleBits.push(build.failed ? '在建路障（施工受阻）' : '在建路障（施工中）');
        if (charger) titleBits.push('无人机充电桩');
        if (deployMode && deployKeys.has(key)) titleBits.push('可部署');

        const chargerHtml = charger
          ? (is25d
            ? '<ellipse class="charger-ring" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" rx="24" ry="10"/>' +
              '<text class="charger-mark" x="' + center.x.toFixed(1) + '" y="' + (center.y + 4).toFixed(1) + '">充</text>'
            : '<circle class="charger-ring" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" r="30"/>' +
              '<text class="charger-mark" x="' + center.x.toFixed(1) + '" y="' + center.y.toFixed(1) + '">充</text>')
          : '';

        parts.push(
          '<g class="hex-group' + (is25d ? ' oblique' : '') + '" data-hex="' + key + '">',
          '<title>' + esc(titleBits.join(' · ') + '。' + t.desc) + '</title>',
          sideHtml,
          '<polygon class="hex-base" points="' + points + '" fill="url(#pat-' + terrainId + ')"/>',
          overlayHtml,
          is25d ? terrainModelHtml(terrainId, center) : '',
          '<text class="coord-label" x="' + center.x.toFixed(1) + '" y="' + (center.y - (is25d ? 22 : 33)).toFixed(1) + '">' + E.coordLabel(r, c) + '</text>',
          '<text class="terrain-label" x="' + center.x.toFixed(1) + '" y="' + (center.y + (is25d ? 20 : 35)).toFixed(1) + '">' + TERRAIN_GLYPH[terrainId] + '</text>',
          height > 0 ? '<text class="height-label" x="' + (center.x + (is25d ? 19 : 27)).toFixed(1) + '" y="' + (center.y - (is25d ? 12 : 17)).toFixed(1) + '">H' + height + '</text>' : '',
          chargerHtml,
          '</g>'
        );
      }
    }

    const renderable = game.units.filter(function (u) {
      return u.alive && u.placed && (!viewSide || u.side === viewSide || E.isUnitVisibleToSide(game, u, viewSide));
    });
    const visibleGroundByKey = new Map();
    renderable.forEach(function (u) {
      if (!u.airborne) visibleGroundByKey.set(u.r + ',' + u.c, u);
    });
    renderable.forEach(function (u) {
      if (u.type !== 'jammer') return;
      const flatCenter = centerFor(u.r, u.c);
      const center = is25d ? obliqueProject(flatCenter.x, flatCenter.y, E.heightAt(game, u.r, u.c)) : flatCenter;
      const radius = E.JAM_RADIUS * SQRT3 * HEX_SIZE;
      parts.push(
        '<g class="jammer-aura' + (u.id === selectedId ? ' selected' : '') + '" pointer-events="none">' +
          (is25d
            ? '<ellipse class="jammer-aura-fill" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" rx="' + radius.toFixed(1) + '" ry="' + (radius * OBLIQUE_SCALE_Y).toFixed(1) + '"/>' +
              '<ellipse class="jammer-aura-ring" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" rx="' + radius.toFixed(1) + '" ry="' + (radius * OBLIQUE_SCALE_Y).toFixed(1) + '"/>'
            : '<circle class="jammer-aura-fill" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" r="' + radius.toFixed(1) + '"/>' +
              '<circle class="jammer-aura-ring" cx="' + center.x.toFixed(1) + '" cy="' + center.y.toFixed(1) + '" r="' + radius.toFixed(1) + '"/>') +
        '</g>'
      );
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
      const flatBaseCenter = centerFor(u.r, u.c);
      const baseCenter = is25d
        ? obliqueProject(flatBaseCenter.x, flatBaseCenter.y, E.heightAt(game, u.r, u.c))
        : flatBaseCenter;
      const vehicle = isVehicle(u);
      const jammed = u.type === 'info' && E.isJammed(game, u);
      const vulnerable = E.getVulnerability(game, u.id);
      const building = !!E.getBuildForUnit(game, u.id);
      const sharedAir = u.airborne && visibleGroundByKey.has(u.r + ',' + u.c);
      const attackable = attackTargetIds.has(u.id);
      const owner = playerForUnit(u);
      const ownerIndex = owner ? currentPlayers().findIndex(function (player) { return player.id === owner.id; }) : -1;
      const unitColor = playerColorFor(owner, ownerIndex);
      const classes = ['unit', u.side, 'type-' + u.type];
      if (vehicle) classes.push('vehicle');
      if (u.airborne) classes.push('air');
      if (sharedAir) classes.push('shared');
      if (u.id === selectedId) classes.push('selected');
      if (u.id === hoverAttackId && attackable) classes.push('previewing');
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
      if (is25d) {
        halo = '<ellipse class="unit-halo piece-halo" cx="0" cy="0" rx="26" ry="9"/>';
        shape = '';
        hpY = 12;
      }

      let badges = '';
      const badgeX = is25d ? 21 : 18;
      const badgeY = is25d ? -48 : -18;
      if (vulnerable.bonus > 0) {
        const vText = vulnerable.flanked && vulnerable.surrounded ? '夹围'
          : (vulnerable.surrounded ? '围' : '夹');
        const vRadius = vText.length > 1 ? 11 : 9;
        badges += '<g class="unit-badge vuln" transform="translate(' + (-badgeX) + ',' + badgeY + ')">' +
          '<circle class="unit-badge-bg" r="' + vRadius + '"/>' +
          '<text class="unit-badge-text" y="0.5">' + vText + '</text>' +
          '</g>';
      }
      if (jammed) {
        badges += '<g class="unit-badge jam" transform="translate(' + badgeX + ',' + badgeY + ')">' +
          '<circle class="unit-badge-bg" r="9"/>' +
          '<text class="unit-badge-text" y="0.5">屏</text>' +
          '</g>';
      } else if (building) {
        badges += '<g class="unit-badge build" transform="translate(' + badgeX + ',' + badgeY + ')">' +
          '<circle class="unit-badge-bg" r="9"/>' +
          '<text class="unit-badge-text" y="0.5">筑</text>' +
          '</g>';
      }
      if (u.airborne && !sharedAir) {
        badges += '<g class="unit-badge air" transform="translate(' + (-badgeX) + ',' + badgeY + ')">' +
          '<circle class="unit-badge-bg" r="8"/>' +
          '<text class="unit-badge-text" y="0.5">空</text>' +
          '</g>';
      }
      if (u.type === 'drone' && u.energyMax) {
        badges += '<g class="unit-badge battery' + (u.energy <= 1 ? ' low' : '') + '" transform="translate(' + badgeX + ',' + badgeY + ')">' +
          '<circle class="unit-badge-bg" r="9"/>' +
          '<text class="unit-badge-text" y="0.5">电' + u.energy + '</text>' +
          '</g>';
      }

      const iconScale = u.airborne && sharedAir ? 0.5 : (u.airborne ? 0.68 : (vehicle ? 0.86 : 0.8));
      const stand = is25d ? unitPieceHtml(u, vehicle, u.airborne) : '';
      const tooltipBits = [u.name, '耐力 ' + u.sta + '/' + u.maxSta, '观察力 ' + (u.obs || 0), '隐蔽性 ' + E.unitStealth(game, u), '高度 ' + E.heightAt(game, u.r, u.c), E.coordLabel(u.r, u.c)];
      if (owner) tooltipBits.push('操控者 ' + (owner.name || '玩家') + '（P' + (ownerIndex + 1) + '）');
      if (u.airborne) tooltipBits.push('空中单位');
      if (u.type === 'drone') tooltipBits.push('电量 ' + u.energy + '/' + u.energyMax + '，停在充电桩地形上时自动充满');
      if (jammed) tooltipBits.push('被屏蔽');
      if (building) tooltipBits.push('正在准备路障');
      if (vulnerable.flanked) tooltipBits.push('夹击：受到的伤害 +1');
      if (vulnerable.surrounded) tooltipBits.push('围攻：受到的伤害 +1');

      parts.push(
        '<g class="' + classes.join(' ') + (is25d ? ' oblique' : '') + '" data-unit="' + u.id + '" data-owner="' + esc(u.ownerId || '') + '" data-hex="' + u.r + ',' + u.c + '" style="--player-fill:' + unitColor.fill + ';--player-stroke:' + unitColor.stroke + ';--player-ink:' + unitColor.ink + '" transform="translate(' + center.x.toFixed(1) + ',' + center.y.toFixed(1) + ')' + (is25d ? ' scale(0.82)' : '') + '">',
        '<title>' + esc(tooltipBits.join(' · ')) + '</title>',
        halo,
        stand,
        shape,
        is25d ? '' : unitIconGroup(u.type, iconScale, charY),
        '<text class="unit-hp" y="' + hpY + '">' + u.sta + '/' + u.maxSta + '</text>',
        badges,
        '</g>'
      );
    });

    els.board.innerHTML = parts.join('');
  }

  function onlineSelfPlayerId() {
    if (!online) return null;
    if (online.role === 'host') return online.hostId;
    if (online.role === 'guest') return online.myId;
    return null;
  }

  function playerCardSilhouette() {
    return '<svg class="player-card-silhouette" viewBox="0 0 48 48" aria-hidden="true">' +
      '<circle cx="24" cy="14" r="9"/>' +
      '<path d="M7 46c1-13 8-21 17-21s16 8 17 21z"/>' +
      '</svg>';
  }

  function playerCardsPerspectiveSide() {
    if (online && online.started) {
      const selfId = onlineSelfPlayerId();
      const self = selfId && currentPlayers().find(function (player) { return player.id === selfId; });
      if (self) return self.side;
      return game ? game.phase : null;
    }
    if (localMode === 'ai') return humanSide;
    if (localMode === 'watch') return game ? game.phase : null;
    if (localMode === 'hotseat') return game ? game.phase : null;
    return game ? game.phase : null;
  }

  function renderPlayerCards() {
    if (!els.opponentCards || !els.ownCards) return;
    const hidden = !game || replay || (online && !online.started)
      || (els.startScreen && !els.startScreen.hidden);
    els.opponentCards.hidden = hidden;
    els.ownCards.hidden = hidden;
    if (hidden) {
      els.opponentCards.innerHTML = '';
      els.ownCards.innerHTML = '';
      return;
    }
    const players = currentPlayers();
    const selfId = onlineSelfPlayerId();
    const perspectiveSide = playerCardsPerspectiveSide();
    const enabled = online && online.started && online.role !== 'spectator' && selfId;
    const cardHtml = function (player, index) {
      const color = playerColorFor(player, index);
      const sideName = E.getSideName(player.side);
      const sideText = window.FactoryI18n ? window.FactoryI18n.translateText(sideName) : sideName;
      const displayName = window.FactoryI18n ? window.FactoryI18n.translateText(player.name || '玩家') : (player.name || '玩家');
      const isSelf = selfId === player.id;
      const isAI = player.kind === 'ai';
      const actions = enabled && !isSelf
        ? '<div class="player-card-actions">' +
            '<button class="player-card-action egg" type="button" data-interact="egg" data-target-id="' + esc(player.id) + '">砸蛋</button>' +
            '<button class="player-card-action flower" type="button" data-interact="flower" data-target-id="' + esc(player.id) + '">送花</button>' +
          '</div>'
        : '';
      return '<div class="player-card ' + esc(player.side) + (isAI ? ' ai' : '') + (isSelf ? ' self' : '') + (player.side === game.phase ? ' phase' : '') + '"' +
        ' data-player-id="' + esc(player.id) + '"' +
        ' style="--player-color:' + color.fill + ';--player-stroke:' + color.stroke + ';--player-ink:' + color.ink + '">' +
          '<div class="player-card-head">' +
            '<span class="player-card-number">P' + (index + 1) + '</span>' +
            '<span class="player-card-side">' + esc(sideText) + '</span>' +
            (isAI ? '<span class="player-card-ai">AI</span>' : '') +
          '</div>' +
          '<div class="player-card-main">' +
            playerCardSilhouette() +
            '<div class="player-card-name">' + esc(displayName) + (isSelf ? '<span class="player-card-self">' + (currentLanguage() === 'en' ? 'You' : '你') + '</span>' : '') + '</div>' +
          '</div>' +
          actions +
          '<div class="player-card-fx"></div>' +
        '</div>';
    };
    const opponent = [];
    const own = [];
    players.forEach(function (player, index) {
      if (perspectiveSide && player.side === perspectiveSide) own.push(cardHtml(player, index));
      else opponent.push(cardHtml(player, index));
    });
    els.opponentCards.innerHTML = opponent.join('');
    els.ownCards.innerHTML = own.join('');
  }

  function renderUnitRoster() {
    if (!els.unitRoster) return;
    if (!game || replay || (online && !online.started) || (els.startScreen && !els.startScreen.hidden)) {
      els.unitRoster.innerHTML = '';
      if (els.unitRosterKicker) els.unitRosterKicker.textContent = '0 个';
      return;
    }
    const side = playerCardsPerspectiveSide() || game.phase;
    const allUnits = game.units.filter(function (u) { return u.alive && u.side === side; });
    const unplaced = allUnits.filter(function (u) { return !u.placed; });
    const deploying = game.stage === 'deploy';
    const units = deploying && unplaced.length ? unplaced : allUnits;
    if (els.unitRosterTitle) els.unitRosterTitle.textContent = deploying ? '可部署单位' : '当前阵营单位';
    if (els.unitRosterKicker) {
      els.unitRosterKicker.textContent = deploying
        ? '已部署 ' + (allUnits.length - unplaced.length) + ' / ' + allUnits.length
        : allUnits.length + ' 个';
    }
    if (!units.length) {
      els.unitRoster.innerHTML = '<p class="unit-roster-empty">' + (deploying ? '本阵营单位已全部部署。' : '当前没有可操作单位。') + '</p>';
      return;
    }
    els.unitRoster.innerHTML = units.map(function (u) {
      const def = u.customDef || E.UNIT_TYPES[u.type];
      const controllable = canControlUnit(u);
      const selected = selectedId === u.id;
      let status = '可行动';
      if (game.stage === 'deploy') status = u.placed ? '已部署' : '未部署';
      else if (u.sta <= 0) status = '力竭';
      else if (u.activated || u.acted) status = '已行动';
      else if (!controllable) status = online && online.started ? '他人单位' : 'AI 控制';
      return '<button class="unit-roster-item' + (selected ? ' selected' : '') + '" type="button" data-roster-unit="' + esc(u.id) + '"' +
        (controllable && game.status === 'playing' ? '' : ' disabled') + '>' +
        '<span class="unit-roster-token ' + u.side + (isVehicle(u) ? ' vehicle' : '') + (u.airborne ? ' air' : '') + '">' + unitSymbolIcon(u.type, u.side, 'unit-symbol') + '</span>' +
        '<span class="unit-roster-main"><strong>' + esc(u.name) + '</strong><span>' + esc(def.label) + ' · ' + status + '</span></span>' +
      '</button>';
    }).join('');
  }

  function interactionEffectHtml(action) {
    if (action === 'egg') {
      return '<svg class="player-fx-svg player-fx-egg" viewBox="0 0 80 80" aria-hidden="true">' +
        '<ellipse cx="40" cy="45" rx="18" ry="23" fill="#f4ead1" stroke="#c8b38b" stroke-width="2.5"/>' +
        '<path d="M21 44c9 3 13 8 16 16 3-8 8-13 20-16-7-2-12-5-18-10-6 5-11 8-18 10z" fill="#ffd66b" opacity=".95"/>' +
        '<circle cx="20" cy="30" r="4" fill="#ffd66b"/><circle cx="59" cy="27" r="3.4" fill="#ffd66b"/>' +
        '<circle cx="63" cy="45" r="3" fill="#f8e3a6"/><circle cx="16" cy="50" r="3" fill="#f8e3a6"/>' +
        '</svg>';
    }
    return '<svg class="player-fx-svg player-fx-flower" viewBox="0 0 80 80" aria-hidden="true">' +
      '<g fill="#f7a8c4"><circle cx="40" cy="22" r="10"/><circle cx="58" cy="39" r="10"/><circle cx="40" cy="56" r="10"/><circle cx="22" cy="39" r="10"/><circle cx="52" cy="20" r="8"/><circle cx="28" cy="20" r="8"/></g>' +
      '<circle cx="40" cy="39" r="10" fill="#ffd86b"/>' +
      '<path d="M40 49v26M40 64c-8-3-12-7-15-13M40 67c8-3 12-7 15-13" fill="none" stroke="#6fb36a" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="18" cy="58" r="3" fill="#f7a8c4" opacity=".85"/><circle cx="64" cy="57" r="3" fill="#f7a8c4" opacity=".85"/>' +
      '</svg>';
  }

  function getSoundContext() {
    if (!soundEnabled) return null;
    if (!audioContext) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try { audioContext = new Ctor(); } catch (err) { return null; }
    }
    if (audioContext.state === 'suspended') {
      try { audioContext.resume(); } catch (err) {}
    }
    return audioContext;
  }

  function playSoundTone(ctx, frequency, endFrequency, duration, type, volume, delay) {
    const start = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(frequency, start);
    if (endFrequency) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume || 0.05), start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }

  function playSoundNoise(ctx, duration, volume, cutoff, delay) {
    const start = ctx.currentTime + (delay || 0);
    const frames = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff || 1600, start);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.08, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(start);
  }

  function playInteractionSound(action, phase) {
    const ctx = getSoundContext();
    if (!ctx) return;
    if (action === 'egg') {
      if (phase === 'send') {
        playSoundNoise(ctx, 0.24, 0.045, 2200, 0);
        playSoundTone(ctx, 180, 75, 0.18, 'sawtooth', 0.025, 0);
      } else {
        playSoundNoise(ctx, 0.20, 0.12, 900, 0);
        playSoundTone(ctx, 95, 42, 0.22, 'sine', 0.08, 0);
        playSoundTone(ctx, 150, 55, 0.14, 'triangle', 0.04, 0.02);
      }
      return;
    }
    if (phase === 'send') {
      playSoundTone(ctx, 520, 780, 0.20, 'sine', 0.035, 0);
      playSoundTone(ctx, 780, 1040, 0.18, 'sine', 0.025, 0.08);
    } else {
      playSoundTone(ctx, 880, 880, 0.28, 'sine', 0.045, 0);
      playSoundTone(ctx, 1320, 1320, 0.30, 'sine', 0.035, 0.07);
      playSoundTone(ctx, 1760, 1760, 0.34, 'sine', 0.025, 0.15);
    }
  }

  function loadSoundSetting() {
    try {
      const raw = localStorage.getItem('factoryStandoffSoundEnabled');
      soundEnabled = raw !== '0';
    } catch (err) {
      soundEnabled = true;
    }
    if (els.soundEnabledCheckbox) els.soundEnabledCheckbox.checked = soundEnabled;
  }

  function setSoundEnabled(enabled) {
    soundEnabled = !!enabled;
    if (els.soundEnabledCheckbox) els.soundEnabledCheckbox.checked = soundEnabled;
    try { localStorage.setItem('factoryStandoffSoundEnabled', soundEnabled ? '1' : '0'); } catch (err) {}
  }

  function playerCardElement(playerId) {
    return Array.prototype.slice.call(document.querySelectorAll('.player-card')).find(function (el) {
      return el.getAttribute('data-player-id') === playerId;
    }) || null;
  }

  function playerCardAvatarPoint(card) {
    if (!card) return null;
    const avatar = card.querySelector('.player-card-silhouette') || card;
    const rect = avatar.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function triggerPlayerCardHit(card, action) {
    playInteractionSound(action, 'hit');
    if (!card) return;
    const fx = card.querySelector('.player-card-fx');
    if (card._fxTimer) window.clearTimeout(card._fxTimer);
    card.classList.remove('egg-hit', 'flower-hit');
    void card.offsetWidth;
    card.classList.add(action === 'egg' ? 'egg-hit' : 'flower-hit');
    if (fx) fx.innerHTML = interactionEffectHtml(action);
    card._fxTimer = window.setTimeout(function () {
      card.classList.remove('egg-hit', 'flower-hit');
      if (fx) fx.innerHTML = '';
    }, 1600);
  }

  function playPlayerInteractionEffect(fromId, toId, action) {
    const players = currentPlayers();
    const from = players.find(function (player) { return player.id === fromId; }) || { name: '玩家' };
    const to = players.find(function (player) { return player.id === toId; }) || { name: '玩家' };
    const fromCard = playerCardElement(fromId);
    const toCard = playerCardElement(toId);
    const fromPoint = playerCardAvatarPoint(fromCard);
    const toPoint = playerCardAvatarPoint(toCard);
    const reducedMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (fromPoint && toPoint && !reducedMotion) {
      const projectile = document.createElement('div');
      projectile.className = 'player-fx-projectile ' + action;
      projectile.innerHTML = interactionEffectHtml(action);
      projectile.style.left = fromPoint.x + 'px';
      projectile.style.top = fromPoint.y + 'px';
      document.body.appendChild(projectile);
      const dx = toPoint.x - fromPoint.x;
      const dy = toPoint.y - fromPoint.y;
      const duration = 820;
      let hitDone = false;
      const finish = function () {
        if (hitDone) return;
        hitDone = true;
        if (projectile.isConnected) projectile.remove();
        triggerPlayerCardHit(toCard, action);
      };
      const animation = projectile.animate([
        { transform: 'translate(-50%, -50%) translate(0px, 0px) scale(0.52) rotate(-12deg)', opacity: 0 },
        { transform: 'translate(-50%, -50%) translate(' + (dx * 0.55) + 'px, ' + (dy * 0.55 - 42) + 'px) scale(1.05) rotate(150deg)', opacity: 1, offset: 0.58 },
        { transform: 'translate(-50%, -50%) translate(' + dx + 'px, ' + dy + 'px) scale(1.18) rotate(330deg)', opacity: 1 }
      ], { duration: duration, easing: 'cubic-bezier(0.22, 0.65, 0.3, 1)', fill: 'both' });
      animation.onfinish = finish;
      animation.oncancel = finish;
      window.setTimeout(finish, duration + 160);
    } else {
      triggerPlayerCardHit(toCard, action);
    }
    const selfId = onlineSelfPlayerId();
    const fromName = fromId === selfId ? (currentLanguage() === 'en' ? 'You' : '你') : (from.name || '玩家');
    const actionText = action === 'egg'
      ? (currentLanguage() === 'en' ? 'threw an egg at' : '向')
      : (currentLanguage() === 'en' ? 'sent flowers to' : '给');
    const targetText = to.name || '玩家';
    if (currentLanguage() === 'en') {
      setToast(fromName + ' ' + actionText + ' ' + targetText + '.');
    } else {
      setToast(fromName + ' ' + actionText + ' ' + targetText + (action === 'egg' ? ' 砸了蛋！' : ' 送了花！'));
    }
  }

  function sendPlayerInteraction(targetId, action) {
    if (!online || replay || !online.started) return;
    if (online.role !== 'host' && online.role !== 'guest') return;
    if (action !== 'egg' && action !== 'flower') return;
    const now = Date.now();
    if (now - lastInteractionAt < 100) return;
    const selfId = onlineSelfPlayerId();
    if (!selfId || !targetId || targetId === selfId) return;
    if (!currentPlayers().some(function (player) { return player.id === targetId; })) return;
    lastInteractionAt = now;
    const message = { type: 'interaction', fromId: selfId, toId: targetId, action: action };
    sendOnlineMessage(message);
    playInteractionSound(action, 'send');
    playPlayerInteractionEffect(selfId, targetId, action);
  }

  function relayOnlineInteraction(session, message, exceptConn) {
    if (!session || session.role !== 'host') return;
    const sendTo = function (conn) {
      if (!conn || conn === exceptConn || !conn.open) return;
      try { conn.send(message); } catch (err) {}
    };
    (session.players || []).forEach(function (entry) { sendTo(entry.conn); });
    (session.spectators || []).forEach(function (entry) { sendTo(entry.conn); });
  }

  function handleIncomingInteraction(session, data, sourceConn) {
    if (!online || online !== session || !data) return;
    if (data.action !== 'egg' && data.action !== 'flower') return;
    if (session.role === 'host') {
      const player = (session.players || []).find(function (entry) { return entry.conn === sourceConn; });
      if (!player) return;
      const target = onlineRoster(session).find(function (seat) { return seat.id === data.toId; });
      if (!target || target.id === player.id) return;
      const message = { type: 'interaction', fromId: player.id, toId: target.id, action: data.action };
      relayOnlineInteraction(session, message, sourceConn);
      playPlayerInteractionEffect(message.fromId, message.toId, message.action);
      return;
    }
    const from = currentPlayers().some(function (player) { return player.id === data.fromId; });
    const to = currentPlayers().some(function (player) { return player.id === data.toId; });
    if (!from || !to) return;
    playPlayerInteractionEffect(data.fromId, data.toId, data.action);
  }

  function clearAttackPreview() {
    hoverAttackId = null;
    if (els.attackPreview) els.attackPreview.hidden = true;
    if (els.board) {
      Array.prototype.forEach.call(els.board.querySelectorAll('.unit.previewing'), function (el) {
        el.classList.remove('previewing');
      });
    }
  }

  function setHoverAttack(unitId) {
    hoverAttackId = unitId;
    if (els.board) {
      Array.prototype.forEach.call(els.board.querySelectorAll('.unit.previewing'), function (el) {
        el.classList.remove('previewing');
      });
    }
    updateAttackPreview();
    if (unitId && els.attackPreview && !els.attackPreview.hidden && els.board) {
      const el = els.board.querySelector('.unit[data-unit="' + unitId + '"]');
      if (el) el.classList.add('previewing');
    }
  }

  function updateAttackPreview() {
    if (!els.attackPreview) return;
    if (!game || game.status !== 'playing' || game.stage !== 'play' || !canLocalAct() || actionMode || game.pendingPush || !hoverAttackId) {
      els.attackPreview.hidden = true;
      return;
    }
    const sel = selectedUnit();
    const target = E.getUnit(game, hoverAttackId);
    if (!sel || !target || !target.alive || target.side === sel.side) {
      els.attackPreview.hidden = true;
      return;
    }
    const targetAllowed = E.getAttackTargets(game, sel.id).some(function (t) { return t.id === target.id; });
    if (!targetAllowed) {
      els.attackPreview.hidden = true;
      return;
    }
    const preview = E.previewAttack(game, sel.id, target.id);
    if (!preview.ok) {
      els.attackPreview.hidden = true;
      return;
    }

    const vulnLabels = [];
    if (preview.vulnerability.flanked) vulnLabels.push('夹击 +1');
    if (preview.vulnerability.surrounded) vulnLabels.push('围攻 +1');
    const bonusText = vulnLabels.length ? '（基础 1 + ' + vulnLabels.join(' + ') + '）' : '（基础 1）';

    let body = '';
    if (preview.capture) {
      const captureText = target.airborne ? '目标将被击落' : (target.side === 'workers' ? '目标将被逮捕' : '目标将退出战斗');
      body += '<div class="attack-preview-big">' + esc(captureText) + '</div>';
      body += '<div class="attack-preview-row"><span>当前耐力</span><strong>0 / ' + target.maxSta + '</strong></div>';
    } else {
      body += '<div class="attack-preview-big">伤害 <strong>' + preview.damage + '</strong> <small>' + esc(bonusText) + '</small></div>';
      body += '<div class="attack-preview-row"><span>耐力变化</span><strong>' + preview.targetBefore + ' → ' + preview.targetAfter + '</strong></div>';
      if (preview.willExhaust) body += '<div class="attack-preview-warn">目标将力竭，下次近战可逮捕</div>';
    }
    if (preview.heightCost > 0) {
      body += '<div class="attack-preview-row"><span>攀高攻击</span><span>消耗 ' + preview.heightCost + ' 点耐力</span></div>';
    }

    if (target.airborne) {
      body += '<div class="attack-preview-row"><span>击退</span><span>空中单位不会被击退</span></div>';
    } else if (preview.pushPossible) {
      if (preview.pushBlocked) {
        body += '<div class="attack-preview-row"><span>击退</span><span>被阻挡</span></div>';
      } else if (preview.requiresPushChoice) {
        body += '<div class="attack-preview-row"><span>击退</span><span>可选 ' + preview.pushOptions.length + ' 个方向</span></div>';
      } else {
        body += '<div class="attack-preview-row"><span>击退</span><span>' + esc(E.coordLabel(preview.pushOptions[0].r, preview.pushOptions[0].c)) + '</span></div>';
      }
    } else {
      body += '<div class="attack-preview-row"><span>击退</span><span>不触发</span></div>';
    }
    if (sel.type === 'water') {
      body += '<div class="attack-preview-note">水炮只能压制，不能逮捕。</div>';
    }

    els.attackPreview.innerHTML =
      '<div class="attack-preview-kicker">攻击预览</div>' +
      '<div class="attack-preview-target"><strong>' + esc(target.name) + '</strong><span>' + esc(E.coordLabel(target.r, target.c)) + ' · 耐力 ' + target.sta + '/' + target.maxSta + '</span></div>' +
      body;
    els.attackPreview.hidden = false;

    const center = centerFor(target.r, target.c);
    const svgPoint = els.board.createSVGPoint();
    svgPoint.x = center.x;
    svgPoint.y = center.y;
    const screenPoint = svgPoint.matrixTransform(els.board.getScreenCTM());
    const wrapRect = els.board.parentElement.getBoundingClientRect();
    const width = els.attackPreview.offsetWidth;
    const height = els.attackPreview.offsetHeight;
    let left = screenPoint.x - wrapRect.left + 34;
    if (left + width > wrapRect.width - 12) left = screenPoint.x - wrapRect.left - width - 34;
    let top = screenPoint.y - wrapRect.top - height - 34;
    if (top < 8) top = screenPoint.y - wrapRect.top + 34;
    if (top + height > wrapRect.height - 8) top = wrapRect.height - height - 8;
    els.attackPreview.style.left = Math.max(8, left) + 'px';
    els.attackPreview.style.top = Math.max(8, top) + 'px';
  }

  function fxLayer() {
    let layer = els.board.querySelector('.fx-layer');
    if (!layer) {
      layer = document.createElementNS(SVG_NS, 'g');
      layer.setAttribute('class', 'fx-layer');
      layer.setAttribute('pointer-events', 'none');
      els.board.appendChild(layer);
    }
    return layer;
  }

  function fxNode(layer, tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (key) { el.setAttribute(key, attrs[key]); });
    layer.appendChild(el);
    return el;
  }

  function fxRemoveLater(el, delay) {
    const timer = window.setTimeout(function () { el.remove(); }, delay || 900);
    fxTimers.push(timer);
  }

  function fxVisibility() {
    const side = viewingSide();
    return {
      side: side,
      all: !side,
      visible: side ? E.getVisionHexes(game, side) : null
    };
  }

  function fxPosVisible(vis, pos) {
    if (!vis || vis.all) return true;
    return vis.visible.has(pos.r + ',' + pos.c);
  }

  function fxSideColor(side) {
    return side === 'workers' ? '#f0b35f' : '#7cc6ff';
  }

  function fxRing(layer, center, radius, color, delay) {
    const ring = fxNode(layer, 'circle', {
      cx: center.x.toFixed(1),
      cy: center.y.toFixed(1),
      r: 8,
      fill: 'none',
      stroke: color,
      'stroke-width': 3.5
    });
    ring.animate([
      { r: (radius * 0.55) + 'px', opacity: 0.9 },
      { r: (radius * 1.35) + 'px', opacity: 0 }
    ], { duration: 620, delay: delay || 0, easing: 'cubic-bezier(.2,.7,.2,1)' });
    fxRemoveLater(ring, 760 + (delay || 0));
    return ring;
  }

  function fxParticles(layer, center, count, color) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i / count) + (Math.random() * 0.5);
      const distance = 22 + Math.random() * 30;
      const dot = fxNode(layer, 'circle', {
        cx: center.x.toFixed(1),
        cy: center.y.toFixed(1),
        r: (2.4 + Math.random() * 2.4).toFixed(1),
        fill: color,
        opacity: 0.95
      });
      dot.animate([
        { transform: 'translate(0px, 0px)', opacity: 0.95 },
        { transform: 'translate(' + (Math.cos(angle) * distance).toFixed(1) + 'px, ' + (Math.sin(angle) * distance).toFixed(1) + 'px)', opacity: 0 }
      ], { duration: 520 + Math.random() * 240, easing: 'cubic-bezier(.15,.7,.2,1)' });
      fxRemoveLater(dot, 850);
    }
  }

  function fxText(layer, center, text, className, yOffset) {
    const el = fxNode(layer, 'text', {
      x: center.x.toFixed(1),
      y: (center.y + (yOffset || 0)).toFixed(1),
      class: 'fx-text ' + (className || '')
    });
    el.textContent = text;
    fxRemoveLater(el, 1100);
    return el;
  }

  function fxHexFlash(layer, pos, color) {
    const center = centerFor(pos.r, pos.c);
    const el = fxNode(layer, 'polygon', {
      points: hexPoints(center.x, center.y),
      class: 'fx-hex-flash',
      stroke: color,
      fill: color
    });
    fxRemoveLater(el, 800);
    return el;
  }

  function fxLine(layer, from, to, className, color) {
    const el = fxNode(layer, 'line', {
      x1: from.x.toFixed(1),
      y1: from.y.toFixed(1),
      x2: to.x.toFixed(1),
      y2: to.y.toFixed(1),
      class: className,
      stroke: color || 'currentColor'
    });
    fxRemoveLater(el, 900);
    return el;
  }

  function fxArrowHead(layer, from, to, color) {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    const size = 11;
    const p1 = { x: to.x - Math.cos(angle) * size - Math.sin(angle) * size * 0.55, y: to.y - Math.sin(angle) * size + Math.cos(angle) * size * 0.55 };
    const p2 = { x: to.x - Math.cos(angle) * size + Math.sin(angle) * size * 0.55, y: to.y - Math.sin(angle) * size - Math.cos(angle) * size * 0.55 };
    const el = fxNode(layer, 'polygon', {
      points: to.x.toFixed(1) + ',' + to.y.toFixed(1) + ' ' + p1.x.toFixed(1) + ',' + p1.y.toFixed(1) + ' ' + p2.x.toFixed(1) + ',' + p2.y.toFixed(1),
      fill: color
    });
    fxRemoveLater(el, 800);
    return el;
  }

  function fxAnimateToken(unitId, from, to, duration) {
    const token = els.board.querySelector('.unit[data-unit="' + unitId + '"]');
    if (!token) return;
    token.animate([
      { transform: 'translate(' + from.x.toFixed(1) + 'px, ' + from.y.toFixed(1) + 'px)' },
      { transform: 'translate(' + to.x.toFixed(1) + 'px, ' + to.y.toFixed(1) + 'px)' }
    ], { duration: duration || 430, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }

  function playMoveEffect(layer, effect, vis) {
    const from = centerFor(effect.from.r, effect.from.c);
    const to = centerFor(effect.to.r, effect.to.c);
    const own = vis.side && effect.side === vis.side;
    if (!vis.all && !own && !(fxPosVisible(vis, effect.from) && fxPosVisible(vis, effect.to))) return;
    const color = fxSideColor(effect.side);
    fxLine(layer, from, to, 'fx-move-trail', color);
    if (vis.all || own || fxPosVisible(vis, effect.to)) fxAnimateToken(effect.unitId, from, to, 430);
    fxRing(layer, to, 24, color);
    fxParticles(layer, from, 3, color);
  }

  function playPushEffect(layer, effect, vis) {
    const from = centerFor(effect.from.r, effect.from.c);
    const to = centerFor(effect.to.r, effect.to.c);
    const own = vis.side && effect.side === vis.side;
    const shown = vis.all || own || fxPosVisible(vis, effect.from) || fxPosVisible(vis, effect.to);
    if (!shown) return;
    const color = '#c7b2ff';
    if (effect.blocked) {
      fxText(layer, from, '击退被挡', 'fx-block');
      fxRing(layer, from, 32, color);
      return;
    }
    fxLine(layer, from, to, 'fx-push-line', color);
    fxArrowHead(layer, from, to, color);
    if (vis.all || own || fxPosVisible(vis, effect.to)) fxAnimateToken(effect.unitId, from, to, 380);
    fxRing(layer, to, 26, color);
  }

  function playAttackEffect(layer, effect, vis) {
    const attackerPos = centerFor(effect.attackerPos.r, effect.attackerPos.c);
    const targetPos = centerFor(effect.targetPos.r, effect.targetPos.c);
    const attackerVisible = fxPosVisible(vis, effect.attackerPos);
    const targetVisible = fxPosVisible(vis, effect.targetPos);
    if (!attackerVisible && !targetVisible) return;

    if (attackerVisible) {
      const style = effect.attackerEffect || (effect.attackerType === 'water' ? 'water' : 'slash');
      if (style === 'water') {
        const mid = {
          x: (attackerPos.x + targetPos.x) / 2,
          y: Math.min(attackerPos.y, targetPos.y) - 38
        };
        const path = fxNode(layer, 'path', {
          d: 'M ' + attackerPos.x.toFixed(1) + ' ' + attackerPos.y.toFixed(1) +
            ' Q ' + mid.x.toFixed(1) + ' ' + mid.y.toFixed(1) + ' ' + targetPos.x.toFixed(1) + ' ' + targetPos.y.toFixed(1),
          class: 'fx-water-jet'
        });
        fxRemoveLater(path, 900);
        for (let i = 0; i < 4; i++) {
          const t = 0.45 + i * 0.12;
          const x = (1 - t) * (1 - t) * attackerPos.x + 2 * (1 - t) * t * mid.x + t * t * targetPos.x;
          const y = (1 - t) * (1 - t) * attackerPos.y + 2 * (1 - t) * t * mid.y + t * t * targetPos.y;
          const drop = fxNode(layer, 'circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 6, fill: '#8cdbff' });
          drop.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 500, delay: i * 80 });
          fxRemoveLater(drop, 800);
        }
      } else if (style === 'beam') {
        fxLine(layer, attackerPos, targetPos, 'fx-lunge', '#8fd6ff');
        fxRing(layer, targetPos, 22, '#8fd6ff');
        fxParticles(layer, targetPos, 4, '#bfe9ff');
      } else if (style === 'shock') {
        fxLine(layer, attackerPos, targetPos, 'fx-lunge', '#ffe37a');
        fxRing(layer, targetPos, 28, '#ffe37a');
        fxParticles(layer, targetPos, 6, '#fff2a8');
        fxText(layer, targetPos, '电击', 'fx-label', -48);
      } else if (style === 'flame') {
        fxLine(layer, attackerPos, targetPos, 'fx-lunge', '#ff8b4a');
        fxRing(layer, targetPos, 30, '#ff8b4a');
        fxParticles(layer, targetPos, 10, '#ffb56b');
        fxText(layer, targetPos, '火焰', 'fx-label', -48);
      } else if (style === 'impact') {
        fxLine(layer, attackerPos, targetPos, 'fx-lunge', '#f6d08a');
        fxRing(layer, targetPos, 32, '#f6d08a');
        fxParticles(layer, targetPos, 9, '#ffe1a6');
        fxText(layer, targetPos, '重击', 'fx-label', -48);
      } else if (style !== 'none') {
        const slash = fxNode(layer, 'path', {
          d: 'M ' + (targetPos.x - 36).toFixed(1) + ' ' + (targetPos.y + 18).toFixed(1) +
            ' Q ' + targetPos.x.toFixed(1) + ' ' + (targetPos.y - 52).toFixed(1) +
            ' ' + (targetPos.x + 36).toFixed(1) + ' ' + (targetPos.y + 18).toFixed(1),
          class: 'fx-slash'
        });
        fxRemoveLater(slash, 850);
        fxLine(layer, attackerPos, targetPos, 'fx-lunge', fxSideColor(effect.attackerSide));
      }
    }

    if (targetVisible) {
      const impactColor = effect.captured ? '#ffd28a' : '#ff7f70';
      fxRing(layer, targetPos, 38, impactColor);
      fxParticles(layer, targetPos, 7, '#ffb38d');
      const label = effect.captured
        ? (effect.wasAir ? '击落' : (effect.targetSide === 'workers' ? '逮捕' : '退出'))
        : ('-' + effect.damage);
      fxText(layer, targetPos, label, effect.captured ? 'fx-capture' : 'fx-damage', -30);
      if (effect.willExhaust) fxText(layer, targetPos, '力竭', 'fx-exhaust', 18);
    }
  }

  function playBalanceEffect(layer, effect, vis) {
    if (!fxPosVisible(vis, effect.organizerPos)) return;
    const center = centerFor(effect.organizerPos.r, effect.organizerPos.c);
    fxRing(layer, center, 42, '#69e5d2');
    fxText(layer, center, '串联', 'fx-label', -36);
    effect.network.forEach(function (member, index) {
      if (!fxPosVisible(vis, member.pos)) return;
      const pos = centerFor(member.pos.r, member.pos.c);
      if (member.id === effect.organizerId) return;
      fxLine(layer, center, pos, 'fx-balance-line', '#69e5d2');
      fxRing(layer, pos, 24, '#9cf5e8', 90 + index * 40);
    });
    if (effect.heal && fxPosVisible(vis, effect.heal.pos)) {
      const healPos = centerFor(effect.heal.pos.r, effect.heal.pos.c);
      fxRing(layer, healPos, 30, '#8df5ad', 170);
      fxText(layer, healPos, '+1', 'fx-heal', -40);
    }
  }

  function playEventEffect(layer, effect, vis) {
    if (effect.playerCard && (effect.effect === 'pressure' || effect.effect === 'pressure_up')) {
      const center = centerFor(Math.floor(game.rows / 2), Math.floor(game.cols / 2));
      const color = effect.effect === 'pressure' ? '#8fd0ff' : '#ffb07a';
      fxRing(layer, center, 120, color);
      fxRing(layer, center, 190, color, 100);
      fxText(layer, center, effect.cardName + ' · 压力 ' + (effect.effect === 'pressure' ? '-' : '+') + effect.amount, 'fx-label', -82);
      return;
    }
    if (effect.side === 'police' && !effect.playerCard) {
      const center = centerFor(Math.floor(game.rows / 2), Math.floor(game.cols / 2));
      fxRing(layer, center, 120, '#8fd0ff');
      fxRing(layer, center, 190, '#8fd0ff', 100);
      fxText(layer, center, '网络公关 · 压力 -' + effect.amount, 'fx-label', -82);
      return;
    }
    (effect.heals || []).forEach(function (heal, index) {
      if (!fxPosVisible(vis, heal.pos)) return;
      const pos = centerFor(heal.pos.r, heal.pos.c);
      fxRing(layer, pos, 28, '#8df5ad', 60 + index * 45);
      fxText(layer, pos, '+1', 'fx-heal', -38);
    });
  }

  function playTerrainEffect(layer, effect, vis, kind) {
    if (!fxPosVisible(vis, effect.target)) return;
    const target = centerFor(effect.target.r, effect.target.c);
    const from = effect.unitPos ? centerFor(effect.unitPos.r, effect.unitPos.c) : null;
    const color = kind === 'breach' ? '#ffb35e' : (kind === 'dismantle' ? '#f29a62' : (kind === 'charger' ? '#79d38d' : '#ffd36f'));
    fxHexFlash(layer, effect.target, color);
    if (from) fxLine(layer, from, target, 'fx-tool-beam', color);
    fxRing(layer, target, 34, color);
    fxParticles(layer, target, 8, color);
    let label = '破障';
    if (kind === 'dismantle') label = '拆除';
    else if (kind === 'charger') label = '充电桩';
    else if (kind === 'buildStart') label = '施工';
    else if (kind === 'buildResult') label = effect.success ? '路障完成' : '施工失败';
    fxText(layer, target, label, kind === 'buildResult' && !effect.success ? 'fx-capture' : 'fx-label', -34);
  }

  function playDeployEffect(layer, effect, vis) {
    const center = centerFor(effect.pos.r, effect.pos.c);
    const own = vis.side && effect.side === vis.side;
    if (!vis.all && !own && !fxPosVisible(vis, effect.pos)) return;
    const color = fxSideColor(effect.side);
    fxRing(layer, center, 26, color);
    fxParticles(layer, center, 4, color);
    const unit = E.getUnit(game, effect.unitId);
    if (unit) fxText(layer, center, '部署', 'fx-label', -28);
  }

  function playInterceptEffect(layer, effect, vis) {
    const center = centerFor(effect.enemyPos.r, effect.enemyPos.c);
    if (!fxPosVisible(vis, effect.enemyPos)) return;
    const color = effect.kind === 'ambush' ? '#ff7165' : '#ffb65c';
    fxRing(layer, center, 34, color);
    fxParticles(layer, center, 5, color);
    fxText(layer, center, effect.kind === 'ambush' ? '伏击' : '拦截', 'fx-label', -42);
  }

  function playJammerEffect(layer, effect, vis) {
    const center = centerFor(effect.pos.r, effect.pos.c);
    if (!fxPosVisible(vis, effect.pos)) return;
    fxRing(layer, center, 80, '#c08cff');
    fxRing(layer, center, 160, '#c08cff', 100);
    fxRing(layer, center, 240, '#c08cff', 200);
    fxText(layer, center, '屏蔽场', 'fx-jam-label', -36);
    (effect.jammedIds || []).forEach(function (id) {
      const target = E.getUnit(game, id);
      if (!target || !target.alive || !target.placed) return;
      if (!fxPosVisible(vis, target)) return;
      const targetPos = centerFor(target.r, target.c);
      fxLine(layer, center, targetPos, 'fx-jam-line', '#c08cff');
      fxRing(layer, targetPos, 22, '#ff8d80', 140);
    });
  }

  function playJamBlockEffect(layer, effect, vis) {
    if (!fxPosVisible(vis, effect.infoPos)) return;
    const infoPos = centerFor(effect.infoPos.r, effect.infoPos.c);
    fxRing(layer, infoPos, 30, '#c08cff');
    fxText(layer, infoPos, '屏蔽 · 压力 +0', 'fx-jam-label', -32);
    (effect.jammers || []).forEach(function (jammer) {
      if (!fxPosVisible(vis, jammer.pos)) return;
      const jPos = centerFor(jammer.pos.r, jammer.pos.c);
      fxLine(layer, jPos, infoPos, 'fx-jam-line', '#c08cff');
    });
  }

  function playEffects(effects) {
    if (!els.board || !effects || !effects.length) return;
    const layer = fxLayer();
    const vis = fxVisibility();
    effects.forEach(function (effect) {
      if (effect.type === 'move') playMoveEffect(layer, effect, vis);
      else if (effect.type === 'attack') playAttackEffect(layer, effect, vis);
      else if (effect.type === 'push') playPushEffect(layer, effect, vis);
      else if (effect.type === 'balance') playBalanceEffect(layer, effect, vis);
      else if (effect.type === 'event') playEventEffect(layer, effect, vis);
      else if (effect.type === 'breach') playTerrainEffect(layer, effect, vis, 'breach');
      else if (effect.type === 'dismantle') playTerrainEffect(layer, effect, vis, 'dismantle');
      else if (effect.type === 'buildStart') playTerrainEffect(layer, effect, vis, 'buildStart');
      else if (effect.type === 'buildResult') playTerrainEffect(layer, effect, vis, 'buildResult');
      else if (effect.type === 'deploy') playDeployEffect(layer, effect, vis);
      else if (effect.type === 'chargerBuild') playTerrainEffect(layer, effect, vis, 'charger');
      else if (effect.type === 'intercept') playInterceptEffect(layer, effect, vis);
      else if (effect.type === 'jammerPulse') playJammerEffect(layer, effect, vis);
      else if (effect.type === 'jamBlock') playJamBlockEffect(layer, effect, vis);
    });
  }

  function consumeEffects() {
    if (!game) return;
    const effects = game.effects || [];
    if (game.fxSeq < lastEffectId) lastEffectId = 0;
    if (!effects.length) return;
    const fresh = effects.filter(function (effect) { return effect.id > lastEffectId; });
    if (!fresh.length) return;
    lastEffectId = fresh[fresh.length - 1].id;
    playEffects(fresh);
  }

  function renderDeploymentSelection() {
    const side = game.phase;
    const allSideUnits = game.units.filter(function (u) { return u.alive && u.side === side; });
    const sideUnits = allSideUnits.filter(function (u) { return canControlUnit(u); });
    const unplaced = sideUnits.filter(function (u) { return !u.placed; });
    const placedCount = sideUnits.length - unplaced.length;
    const aiUnplaced = allSideUnits.some(function (u) { return !u.placed && !canControlUnit(u); });
    const sel = selectedUnit();

    if (unplaced.length === 0 && aiUnplaced) {
      els.selectionKicker.textContent = '等待同阵营部署';
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">你的单位已全部部署</p>' +
          '<p>还有同阵营的其他玩家或 AI 尚未部署，完成后即可继续。</p>' +
          '<div class="empty-tip">部署阶段不能移动、攻击或使用能力。</div>' +
        '</div>';
      return;
    }

    if (unplaced.length === 0) {
      els.selectionKicker.textContent = '部署完成';
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">' + esc(E.getSideName(side)) + '已全部部署</p>' +
          '<p>共部署 ' + placedCount + ' / ' + sideUnits.length + ' 个单位。点击顶栏“完成' + esc(E.getSideName(side)) + '部署”，' + (side === 'police' ? '然后轮到工人方部署。' : '对局正式开始，警察方先行动。') + '</p>' +
          '<div class="empty-tip">部署阶段不能移动、攻击或使用能力。</div>' +
        '</div>';
      return;
    }

    if (!sel || sel.placed || sel.side !== side) {
      els.selectionKicker.textContent = '部署阶段';
      const chips = unplaced.map(function (u) {
        return '<button class="btn btn-small btn-ghost deploy-chip" type="button" data-deploy-unit="' + esc(u.id) + '">' +
          '<span class="deploy-chip-short">' + unitSymbolIcon(u.type, u.side, 'unit-symbol') + '</span>' + esc(u.name) + '</button>';
      }).join('');
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">' + esc(E.getSideName(side)) + '部署</p>' +
          '<p>点击下方单位，再点击棋盘上绿色高亮的己方部署区格子。已部署 ' + placedCount + ' / ' + sideUnits.length + ' 个单位。</p>' +
          '<div class="deploy-list">' + chips + '</div>' +
          '<div class="empty-tip">单位只能部署在己方区域；地面单位不能重叠，无人机可以停在任意己方区域上空。</div>' +
        '</div>';
      return;
    }

    els.selectionKicker.textContent = '选择部署格';
    const def = sel.customDef || E.UNIT_TYPES[sel.type];
    els.selectionPanel.innerHTML =
      '<div class="unit-card">' +
        '<div class="unit-card-head">' +
          '<div class="mini-token ' + sel.side + (isVehicle(sel) ? ' vehicle' : '') + (sel.airborne ? ' air' : '') + '">' + unitSymbolIcon(sel.type, sel.side, 'unit-symbol') + '</div>' +
          '<div class="unit-card-name">' +
            '<h3>' + esc(sel.name) + '</h3>' +
            '<p>尚未部署 · ' + esc(E.getSideName(sel.side)) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="badge-row"><span class="badge badge-' + sel.side + '">' + esc(E.getSideName(sel.side)) + '</span><span class="badge">' + esc(def.label) + (sel.airborne ? ' · 空中单位' : '') + '</span></div>' +
        '<div class="action-list"><button class="btn btn-small btn-ghost" type="button" data-action="cancel-deploy">返回部署列表</button></div>' +
        '<p class="action-note">请点击棋盘上绿色高亮的己方部署区格子。部署后仍可继续选择下一个单位。</p>' +
      '</div>';
  }

  function renderSelection() {
    const sel = selectedUnit();

    if (replay) {
      const snapshot = replay.record.snapshots[replay.index];
      els.selectionKicker.textContent = '战报复盘';
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">第 ' + (replay.index + 1) + ' / ' + replay.record.snapshots.length + ' 步</p>' +
          '<p>' + esc(snapshot.label || '进行中') + '</p>' +
          '<p>' + esc(E.getStatusText(game)) + '</p>' +
          '<div class="empty-tip">使用棋盘上方的复盘工具栏切换步骤、播放或退出复盘。复盘模式下不能操作单位。</div>' +
        '</div>';
      return;
    }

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

    const lock = !canLocalAct() ? generalLockCopy() : null;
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

    if (game.stage === 'deploy') {
      renderDeploymentSelection();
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
      const organizerTotal = game.units.filter(function (u) { return u.side === 'workers' && u.type === 'organizer'; }).length;
      els.selectionPanel.innerHTML =
        '<div class="empty-state">' +
          '<p class="empty-title">' + (isPolice ? '警察阶段' : '工人阶段') + '</p>' +
          '<p>' + (isPolice
            ? '点击一名警员、车辆或无人机开始激活。水炮车负责远程压制但无法实施逮捕，警员可以拆除木制路障，屏蔽车压制信息员，工程车首次破障会触发舆论压力，无人机提供无遮挡视野。'
            : '点击一名罢工工人、组织者或信息员开始激活。警方首次破拆障碍物后，把信息员留在屏蔽范围之外，舆论才会在回合结束时上升；罢工工人可以设立路障。') + '</p>' +
          '<div class="empty-tip">' + (isPolice
            ? '目标：在舆论压力满 ' + game.pressureMax + ' 之前，让 ' + organizerTotal + ' 名组织者都失去自由。你只能看到己方单位视野内的敌人。'
            : '目标：让舆论压力达到 ' + game.pressureMax + '，或至少撑到第 ' + game.roundLimit + ' 回合结束。压力要等警方首次破拆后才会开始累积；你只能看到己方单位视野内的敌人。') + '</div>' +
        '</div>';
      return;
    }

    const def = sel.customDef || E.UNIT_TYPES[sel.type];
    const vehicle = isVehicle(sel);
    const air = !!sel.airborne;
    const jammed = sel.type === 'info' && E.isJammed(game, sel);
    const targets = E.getAttackTargets(game, sel.id);
    const network = sel.type === 'organizer' ? E.getBalanceNetwork(game, sel.id) : [];
    const breachOptions = sel.type === 'engineer' ? E.getBreachOptions(game, sel.id) : [];
    const chargerOptions = sel.type === 'engineer' ? E.getChargerBuildOptions(game, sel.id) : [];
    const dismantleOptions = (sel.side === 'workers' || sel.type === 'officer') ? E.getDismantleOptions(game, sel.id) : [];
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
    if (sel.type === 'engineer') badges.push('<span class="badge">破障不限</span>');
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
      abilityDynamic.push('电量 ' + sel.energy + '/' + sel.energyMax + '。每回合结束停在充电桩地形上则自动充满，否则电量 -1；电量耗尽即坠毁。');
      if (E.getTerrainId(game, sel.r, sel.c) === 'charger') {
        abilityDynamic.push('当前在充电桩上，回合结束会自动充满。');
      } else if (sel.energy <= 1) {
        abilityDynamic.push('电量不足：必须在下一次回合结束前回到充电桩。');
      }
    }
    if (sel.side === 'workers') {
      if (sel.type === 'worker') {
        abilityDynamic.push('相邻可设立路障 ' + buildOptions.length + ' 处。');
      }
    }
    if (sel.side === 'workers' || sel.type === 'officer') {
      abilityDynamic.push('相邻可拆除地形 ' + dismantleOptions.length + ' 处。');
    }

    const skillButtons = [];
    const addSkill = function (icon, label, action, disabled, title, warn) {
      skillButtons.push({
        icon: icon,
        label: label,
        action: action,
        disabled: !!disabled,
        title: (label || action) + (title ? ' · ' + title : ''),
        warn: !!warn
      });
    };
    if (actionMode) {
      const modeName = actionMode === 'breach' ? '破障/破拆' : (actionMode === 'build' ? '设立路障' : (actionMode === 'charger' ? '修建充电桩' : '拆除/破坏'));
      addSkill('✕', '取消', 'cancel-mode', false, '取消' + modeName + '选择（Esc）', true);
    } else {
      if (E.canBoost(game, sel.id)) addSkill('⏩', '强行军', 'boost', false, '−1 耐力 / +1 移动');
      if (E.canUndoForceMarch(game, sel.id)) addSkill('↩', '撤销强行军', 'undo-boost', false, '恢复 1 耐力');
      if (sel.type === 'organizer') {
        addSkill(def.abilityIcon || '🔗', '串联平衡', 'balance', network.length < 2, network.length + ' 人');
      }
      if (sel.type === 'engineer') {
        addSkill('🛠', '破障/破拆', 'breach', breachOptions.length === 0, '相邻 ' + breachOptions.length + ' 处');
        addSkill('🔌', '修建充电桩', 'charger', chargerOptions.length === 0, '相邻 ' + chargerOptions.length + ' 处 / 1 行动');
      }
      if (sel.type === 'worker') {
        addSkill(def.abilityIcon || '🧱', '设立路障', 'build', buildOptions.length === 0, '相邻 ' + buildOptions.length + ' 处 / 准备 1 回合');
      }
      if (sel.side === 'workers' || sel.type === 'officer') {
        addSkill('🧰', '拆除/破坏', 'dismantle', dismantleOptions.length === 0, '相邻 ' + dismantleOptions.length + ' 处');
      }
      addSkill('⏹', '结束激活', 'end-activation', false, '不行动');
    }

    const skillHtml = skillButtons.map(function (skill) {
      return '<button class="skill-btn' + (skill.warn ? ' skill-btn-warn' : '') + '" type="button" data-action="' + esc(skill.action) + '"' +
        (skill.disabled ? ' disabled' : '') + ' title="' + esc(skill.title) + '" aria-label="' + esc(skill.label) + '">' +
        '<span class="skill-icon">' + esc(skill.icon) + '</span>' +
      '</button>';
    }).join('');

    const modeKicker = actionMode === 'breach' ? '选择破障地形' : (actionMode === 'build' ? '选择路障位置' : (actionMode === 'charger' ? '选择充电桩位置' : '选择要拆除的地形'));
    els.selectionKicker.textContent = actionMode ? modeKicker : '已选中';
    els.selectionPanel.innerHTML =
      '<div class="unit-bottom">' +
        '<div class="unit-bottom-identity">' +
          '<div class="bottom-token mini-token ' + sel.side + (vehicle ? ' vehicle' : '') + (air ? ' air' : '') + '">' + unitSymbolIcon(sel.type, sel.side, 'unit-symbol') + '</div>' +
          '<div class="unit-bottom-name">' +
            '<h3>' + esc(sel.name) + '</h3>' +
            '<p>' + esc(E.coordLabel(sel.r, sel.c)) + ' · ' + (air ? '空中单位' : (vehicle ? '车辆' : '人员')) + '</p>' +
          '</div>' +
        '</div>' +
        '<div class="unit-bottom-attrs">' +
          '<div class="badge-row">' + badges.join('') + '</div>' +
          '<div class="stat-grid">' +
            '<div class="stat-cell"><span>移动力</span><strong>' + effectiveMp + (sel.boostUsed ? ' (+1)' : '') + '</strong></div>' +
            '<div class="stat-cell"><span>耐力</span><strong>' + sel.sta + '/' + sel.maxSta + '</strong></div>' +
            '<div class="stat-cell"><span>攻击</span><strong>' + (sel.attack > 0 ? sel.attack : '—') + '</strong></div>' +
            '<div class="stat-cell"><span>射程</span><strong>' + (sel.attack > 0 ? sel.range : '—') + '</strong></div>' +
            '<div class="stat-cell"><span>视野</span><strong>' + sel.vision + '</strong></div>' +
            '<div class="stat-cell"><span>观察力</span><strong>' + (sel.obs || 0) + '</strong></div>' +
            '<div class="stat-cell"><span>隐蔽性</span><strong>' + E.unitStealth(game, sel) + '</strong></div>' +
            '<div class="stat-cell"><span>地块高度</span><strong>' + E.heightAt(game, sel.r, sel.c) + '</strong></div>' +
          '</div>' +
        '</div>' +
        '<div class="unit-bottom-skills">' +
          '<span class="bottom-section-label">单位技能</span>' +
          '<div class="skill-grid">' + skillHtml + '</div>' +
        '</div>' +
      '</div>';
  }

  function renderLog() {
    const all = filterLogEntriesForSide(game.log, viewingSide());
    const shown = all.slice(-90).reverse();
    els.logCount.textContent = all.length + ' 条';
    els.logList.innerHTML = shown.map(function (entry) {
      return '<div class="log-item ' + esc(entry.kind) + '">' +
        '<span class="log-round">R' + entry.round + ' · ' + esc(E.getPhaseName(entry.phase, { stage: entry.stage })) + '</span>' +
        esc(entry.text) +
        '</div>';
    }).join('');
  }

  function renderEventCards() {
    if (!game || !els.eventCardPolice) return;
    const cards = E.ensureEventCards(game);
    if (els.eventCardRule) {
      els.eventCardRule.textContent = '每方 ' + cards.police.maxUses + ' 次 · 每回合 1 次';
    }
    ['police', 'workers'].forEach(function (side) {
      const status = E.getEventCardStatus(game, side);
      const cardEl = side === 'police' ? els.eventCardPolice : els.eventCardWorkers;
      const usesEl = side === 'police' ? els.eventPoliceUses : els.eventWorkersUses;
      const btn = side === 'police' ? els.eventPoliceBtn : els.eventWorkersBtn;
      const statusEl = side === 'police' ? els.eventPoliceStatus : els.eventWorkersStatus;
      const canClick = !replay && canLocalAct() && !status.error;
      let statusText = status.error || (canLocalAct() ? '可用' : '等待当前行动方');
      if (replay) {
        statusText = '复盘模式';
      } else if (!status.error && !canLocalAct()) {
        if (online && online.started) statusText = online.role === 'spectator' ? '观战中' : '等待你的阶段';
        else if (isAISide(game.phase)) statusText = 'AI 行动中';
        else if (game.status !== 'playing') statusText = '对局结束';
        else statusText = '当前不可操作';
      }
      cardEl.classList.toggle('depleted', status.uses <= 0);
      cardEl.classList.toggle('available', canClick);
      usesEl.textContent = status.uses + ' / ' + status.maxUses;
      btn.disabled = !canClick;
      btn.title = canClick ? status.desc : (status.error || statusText);
      statusEl.textContent = statusText;
    });
    renderPlayerEventCards();
  }

  function renderPlayerEventCards() {
    if (!els.playerEventCards) return;
    if (!game) {
      els.playerEventCards.innerHTML = '';
      els.playerEventCards.hidden = true;
      return;
    }
    const players = currentPlayers();
    const localIds = localHumanSeatIds();
    const cardsHtml = [];
    players.forEach(function (player) {
      const statuses = E.getPlayerEventCardStatuses(game, player.id);
      statuses.forEach(function (status) {
        const ownedLocally = localIds.indexOf(player.id) >= 0;
        const canClick = !replay && ownedLocally && canLocalAct() && !status.error;
        let statusText = status.error || '可用';
        if (replay) statusText = '复盘模式';
        else if (!ownedLocally) statusText = '由 P' + playerNumber(player) + ' 控制';
        else if (status.error) statusText = status.error;
        else if (!canLocalAct()) statusText = '等待该玩家阶段';
        cardsHtml.push(
          '<div class="event-card player-card ' + esc(player.side) + (canClick ? ' available' : '') + (status.uses <= 0 ? ' depleted' : '') + '">' +
            '<div class="event-card-head">' +
              '<strong><span class="event-card-icon">' + esc(status.icon || '★') + '</span>' + esc(status.name) + '</strong>' +
              '<span class="event-card-uses">' + status.uses + ' / ' + status.maxUses + '</span>' +
            '</div>' +
            '<p class="event-card-desc">' + esc(status.desc || '') + '</p>' +
            '<div class="event-card-foot">' +
              '<span class="event-card-owner">P' + playerNumber(player) + ' · ' + esc(player.name) + '</span>' +
              '<button class="btn btn-small btn-ghost" type="button" data-player-card="' + esc(status.cardId) + '" data-player-id="' + esc(player.id) + '"' + (canClick ? '' : ' disabled') + ' title="' + esc(canClick ? status.desc : statusText) + '">使用</button>' +
              '<span class="event-card-status">' + esc(statusText) + '</span>' +
            '</div>' +
          '</div>'
        );
      });
    });
    els.playerEventCards.hidden = !cardsHtml.length;
    els.playerEventCards.innerHTML = cardsHtml.length
      ? '<div class="player-event-heading">玩家事件卡 · 绑定玩家</div>' + cardsHtml.join('')
      : '';
  }

  function handleUseEventCard(side) {
    if (replay) {
      setToast('复盘模式下不能使用事件卡。');
      return;
    }
    if (!canLocalAct()) {
      setToast('现在不是你的行动阶段。');
      return;
    }
    const res = E.useEventCard(game, side);
    if (!res.ok) {
      setToast(res.message);
      return;
    }
    actionMode = null;
    hoverAttackId = null;
    sendOnlineState();
    render();
    if (side === 'police') {
      setToast('网络公关：舆论压力降低 ' + res.amount + ' 点。');
    } else {
      setToast('即兴演讲：' + res.healed.length + ' 名串联单位回复 1 点耐力。');
    }
  }

  function renderHint() {
    if (replay) {
      els.hintBar.textContent = '战报复盘：使用棋盘上方工具栏切换步骤；点击“退出复盘”返回当前对局。';
      return;
    }
    if (game.status !== 'playing') {
      els.hintBar.textContent = E.getStatusText(game);
      return;
    }
    if (!canLocalAct()) {
      if (!online && isAISide(game.phase)) {
        els.hintBar.textContent = (aiStepLabel || 'AI 正在行动') + '。每一步会短暂停顿；可点击顶栏“跳过 AI”。';
        return;
      }
      const lock = generalLockCopy();
      els.hintBar.textContent = lock ? lock.title + '：' + lock.body : '等待行动。';
      return;
    }
    if (game.stage === 'deploy') {
      const sel = selectedUnit();
      els.hintBar.textContent = sel && !sel.placed
        ? '部署阶段：点击绿色高亮格放置 ' + sel.name + '。'
        : '部署阶段：从右侧列表选择单位，并在己方区域放置。';
      return;
    }
    if (game.pendingPush) {
      const attacker = E.getUnit(game, game.pendingPush.attackerId);
      els.hintBar.textContent = attacker && !canControlUnit(attacker)
        ? '等待其他玩家或 AI 完成击退方向选择。'
        : '击退方向未定：点击紫色高亮格完成击退。';
      return;
    }
    if (actionMode) {
      let hint;
      if (actionMode === 'breach') hint = '选择相邻的可破障/破拆地形（路障、铁丝网、卷帘门或充电桩）。';
      else if (actionMode === 'build') hint = '选择相邻的空道路、水泥地或草地开始设立路障；下一回合该单位不能激活。';
      else if (actionMode === 'charger') hint = '选择相邻的空道路、水泥地或草地修建充电桩；本回合行动结束。';
      else hint = '选择相邻的可拆除地形（路障或充电桩）。';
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
      els.hintBar.textContent = '已移动。悬停红色描边目标可预览伤害，点击即攻击；也可使用能力或结束激活。';
    } else {
      els.hintBar.textContent = '点击绿色格移动；悬停红色描边目标可预览伤害，点击即攻击；也可以直接在右侧使用能力。';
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
    if (t.dismantlable) facts.push('工人或警员可拆除 → 缺口');
    if (terrainId === 'charger') facts.push('无人机充电桩');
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
      const lock = generalLockCopy();
      setToast(lock ? lock.title : '现在无法操作。');
      return;
    }
    if (game.stage === 'deploy') {
      setToast('部署阶段请从右侧列表选择未部署的单位。');
      return;
    }
    if (game.pendingPush) {
      const pushAttacker = E.getUnit(game, game.pendingPush.attackerId);
      setToast(pushAttacker && !canControlUnit(pushAttacker)
        ? '等待其他玩家或 AI 完成击退方向选择。'
        : '请先选择紫色高亮的击退格。');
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

      if (!canControlUnit(u)) {
        setToast('该单位由其他玩家或 AI 控制。');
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
      setToast('现在是' + E.getPhaseName(game.phase, game) + '。');
      return;
    }
    if (!canControlUnit(u)) {
      setToast('该单位由其他玩家或 AI 控制。');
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
    const attacker = game.pendingPush ? E.getUnit(game, game.pendingPush.attackerId) : null;
    if (!attacker || !canControlUnit(attacker)) {
      setToast('该击退选择属于其他玩家或 AI。');
      return;
    }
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
    const healedUnit = res.healId ? E.getUnit(game, res.healId) : null;
    setToast('串联完成：' + res.network.length + ' 名工人的耐力已重新分配' +
      (healedUnit ? '，' + healedUnit.name + ' 回复 1 点耐力。' : '。'));
  }

  function startMode(mode) {
    if (game.status !== 'playing') return;
    if (!canLocalAct()) {
      setToast('请等待当前行动方结束行动。');
      return;
    }
    if (!selectedId) return;
    let options = [];
    if (mode === 'breach') options = E.getBreachOptions(game, selectedId);
    else if (mode === 'build') options = E.getBuildOptions(game, selectedId);
    else if (mode === 'charger') options = E.getChargerBuildOptions(game, selectedId);
    else options = E.getDismantleOptions(game, selectedId);
    if (!options.length) {
      if (mode === 'breach') setToast('没有相邻的可破障地形。');
      else if (mode === 'build') setToast('没有相邻的空道路、水泥地或草地可以设立路障。');
      else if (mode === 'charger') setToast('没有相邻的空道路、水泥地或草地可以修建充电桩。');
      else setToast('没有相邻的可拆除地形。');
      return;
    }
    actionMode = mode;
    render();
  }

  function doModeAction(r, c) {
    let res;
    if (actionMode === 'breach') res = E.performBreach(game, selectedId, r, c);
    else if (actionMode === 'build') res = E.startBuild(game, selectedId, r, c);
    else if (actionMode === 'charger') res = E.performBuildCharger(game, selectedId, r, c);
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

  function onlineEnsurePhaseReady() {
    if (!online || !game) return;
    if (online.phaseReadySide !== game.phase || online.phaseReadyRound !== game.round) {
      online.phaseReady = {};
      online.phaseReadySide = game.phase;
      online.phaseReadyRound = game.round;
    }
    if (!online.phaseReady) online.phaseReady = {};
  }

  function onlineHumanSidePlayers(side) {
    if (!online) return [];
    return onlineRoster(online).filter(function (player) {
      return player.kind === 'human' && player.side === side;
    });
  }

  function onlineAllHumansReady(side) {
    if (!online) return false;
    const players = onlineHumanSidePlayers(side);
    if (!players.length) return false;
    return players.every(function (player) { return !!online.phaseReady[player.id]; });
  }

  function onlineReadyCount(side) {
    if (!online) return 0;
    onlineEnsurePhaseReady();
    return onlineHumanSidePlayers(side).filter(function (player) {
      return !!online.phaseReady[player.id];
    }).length;
  }

  function onlineSelfReady() {
    if (!online) return false;
    onlineEnsurePhaseReady();
    const id = online.role === 'host' ? online.hostId : online.myId;
    return !!(id && online.phaseReady[id]);
  }

  function broadcastOnlinePhaseReady(targetConn) {
    if (!online || online.role !== 'host' || !game) return;
    onlineEnsurePhaseReady();
    const message = {
      type: 'phase-ready',
      side: game.phase,
      readyIds: Object.keys(online.phaseReady || {})
    };
    if (targetConn) {
      try { targetConn.send(message); } catch (err) {}
    } else {
      sendOnlineMessage(message);
    }
  }

  function maybeEndOnlinePhase() {
    if (!online || online.role !== 'host' || !game || game.status !== 'playing' || game.stage !== 'play') return false;
    onlineEnsurePhaseReady();
    const side = game.phase;
    if (game.pendingPush || !onlineAllHumansReady(side)) return false;
    const aiPending = sideHasAISeat(side) && game.units.some(function (u) {
      return u.alive && u.placed && u.side === side && E.isAIControlledUnit(game, u)
        && E.activationError(game, u) === null;
    });
    if (aiPending) {
      scheduleAIIfNeeded();
      return false;
    }
    const res = E.endPhase(game);
    if (!res.ok) {
      setToast(res.message);
      return false;
    }
    online.phaseReady = {};
    online.phaseReadySide = game.phase;
    online.phaseReadyRound = game.round;
    selectedId = null;
    actionMode = null;
    sendOnlineState();
    broadcastOnlinePhaseReady();
    render();
    return true;
  }

  function handleEndPhase() {
    if (game.status !== 'playing') return;
    if (!canLocalAct()) {
      const lock = generalLockCopy();
      setToast(lock ? lock.title : '现在无法操作。');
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
    if (game.stage === 'play' && sideHasAISeat(game.phase) && !online) {
      const aiPending = game.units.some(function (u) {
        return u.alive && u.placed && u.side === game.phase && E.isAIControlledUnit(game, u)
          && E.activationError(game, u) === null;
      });
      if (aiPending) {
        setToast('AI 尚未完成本阶段行动。');
        return;
      }
    }
    if (online && online.started && game.stage === 'play' && online.role !== 'spectator') {
      onlineEnsurePhaseReady();
      const selfId = online.role === 'host' ? online.hostId : online.myId;
      if (selfId && online.phaseReady[selfId]) {
        setToast(currentLanguage() === 'en' ? 'You have already ended this phase.' : '你已经结束本阶段，等待同阵营其他玩家。');
        return;
      }
      selectedId = null;
      actionMode = null;
      if (selfId) online.phaseReady[selfId] = true;
      if (online.role === 'guest') {
        sendOnlineMessage({ type: 'phase-ready', side: game.phase });
        render();
        setToast(currentLanguage() === 'en' ? 'Ended. Waiting for allied players.' : '已结束本阶段，等待同阵营其他玩家。');
        return;
      }
      broadcastOnlinePhaseReady();
      const ended = maybeEndOnlinePhase();
      if (!ended) {
        render();
        setToast(currentLanguage() === 'en' ? 'Ended. Waiting for allied players.' : '已结束本阶段，等待同阵营其他玩家。');
      }
      return;
    }
    selectedId = null;
    actionMode = null;
    const res = game.stage === 'deploy' ? E.endDeployment(game) : E.endPhase(game);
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
    if (game.stage === 'deploy') {
      const sel = selectedUnit();
      if (!sel || sel.placed || !canControlUnit(sel)) {
        showTerrain(r, c);
        return;
      }
      const allowed = E.getDeploymentOptions(game, sel.id).some(function (p) { return p.r === r && p.c === c; });
      if (!allowed) {
        setToast('该格不在己方部署区，或已经被占用。');
        return;
      }
      const res = E.deployUnit(game, sel.id, r, c);
      if (!res.ok) {
        setToast(res.message);
        return;
      }
      const next = game.units.find(function (u) {
        return u.alive && u.side === game.phase && !u.placed && canControlUnit(u);
      });
      selectedId = next ? next.id : null;
      sendOnlineState();
      render();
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
      if (res.intercepted) setToast(res.message);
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

    const organizerTotal = game.units.filter(function (u) { return u.side === 'workers' && u.type === 'organizer'; }).length;
    const infoTotal = game.units.filter(function (u) { return u.side === 'workers' && u.type === 'info'; }).length;
    const stats = [
      ['最终回合', game.round + ' / ' + game.roundLimit],
      ['舆论压力', Math.min(game.pressure, game.pressureMax) + ' / ' + game.pressureMax],
      ['组织者', '未被捕 ' + organizersAlive + ' / ' + organizerTotal],
      ['信息员', '在场 ' + infosAlive + ' / ' + infoTotal],
      ['工人损失', '被捕 ' + workersLost + ' / ' + workersTotal],
      ['警方损失', '退出 ' + policeLost + ' / ' + policeTotal]
    ];

    els.resultStats.innerHTML = stats.map(function (pair) {
      return '<div class="result-stat"><span>' + esc(pair[0]) + '</span><strong>' + esc(pair[1]) + '</strong></div>';
    }).join('');

    const storyMission = storyState ? storyCurrentMission() : null;
    if (storyMission) {
      const success = (storyMission.success || []).indexOf(game.status) >= 0;
      storyState.success = success;
      if (success) {
        loadStoryProgress();
        if (storyProgress.indexOf(storyMission.id) < 0) {
          storyProgress.push(storyMission.id);
          saveStoryProgress();
        }
      }
      if (els.storyBackBtn) els.storyBackBtn.hidden = false;
      if (els.storyRetryBtn) els.storyRetryBtn.hidden = false;
      const en = currentLanguage() === 'en';
      if (els.storyNextBtn) {
        els.storyNextBtn.hidden = !success;
        els.storyNextBtn.textContent = storyState.index === storyData().missions.length - 1
          ? (en ? 'View Epilogue' : '查看结局')
          : (en ? 'Next Mission' : '下一关');
      }
      if (els.newGameBtn) els.newGameBtn.hidden = true;
      if (els.resultEyebrow) els.resultEyebrow.textContent = success ? 'STORY MISSION CLEAR' : 'STORY MISSION FAILED';
      if (els.resultTitle) els.resultTitle.textContent = storyLocalized(storyMission, 'title') + (success ? (en ? ' · Complete' : ' · 完成') : (en ? ' · Failed' : ' · 失败'));
      if (els.resultText) {
        els.resultText.textContent = E.getStatusText(game) + ' ' +
          (success ? storyLocalized(storyMission, 'outro') : ((en ? 'Mission failed. ' : '任务失败。') + storyLocalized(storyMission, 'objective')));
      }
    } else {
      if (els.storyBackBtn) els.storyBackBtn.hidden = true;
      if (els.storyRetryBtn) els.storyRetryBtn.hidden = true;
      if (els.storyNextBtn) els.storyNextBtn.hidden = true;
      if (els.newGameBtn) els.newGameBtn.hidden = false;
    }

    if (els.newGameBtn) {
      els.newGameBtn.textContent = online && online.role === 'guest'
        ? '请求房主再来一局'
        : (online && online.role === 'spectator' ? '观战模式' : '再来一局');
      els.newGameBtn.disabled = !!(online && online.role === 'spectator');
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
        setToast('等待玩家加入房间。');
        return;
      }
      if (!skipConfirm && game.log.length > 1 && game.status === 'playing') {
        if (!confirmLocalized('重新开始联机对局？当前对局进度会丢失。')) return;
      }
      startOnlineGame(true);
      return;
    }
    if (!skipConfirm && game.status === 'playing' && game.log.length > 1) {
      if (!confirmLocalized('重新开始？当前对局进度会丢失。')) return;
    }
    startLocalGame(Object.assign({}, currentSetup, {
      scenario: currentScenario,
      scenarioId: currentScenario.id
    }));
  }

  function requestLeaveOnline() {
    if (!online) return;
    if (online.started && game.status === 'playing' && game.log.length > 1) {
      if (!confirmLocalized('离开联机房间？当前联机对局会结束。')) return;
    }
    leaveOnline(false);
  }

  function openRules() {
    if (!els.rulesDialog.open) els.rulesDialog.showModal();
  }

  function bindEvents() {
    if (els.colorModeBtn) {
      els.colorModeBtn.addEventListener('click', function () {
        setColorMode(colorMode === 'player' ? 'faction' : 'player');
      });
    }
    if (els.settingsBtn) els.settingsBtn.addEventListener('click', openSettingsDialog);
    if (els.unitRosterCollapseBtn) els.unitRosterCollapseBtn.addEventListener('click', function () {
      setPanelHidden('unitRoster', !hiddenPanels.unitRoster);
    });
    if (els.eventCollapseBtn) els.eventCollapseBtn.addEventListener('click', function () {
      setPanelHidden('eventCards', !hiddenPanels.eventCards);
    });
    if (els.menuCollapseBtn) els.menuCollapseBtn.addEventListener('click', function () {
      setPanelHidden('menu', !hiddenPanels.menu);
    });
    if (els.closeSettingsX) els.closeSettingsX.addEventListener('click', function () { els.settingsDialog.close(); });
    if (els.closeSettingsBtn) els.closeSettingsBtn.addEventListener('click', function () { els.settingsDialog.close(); });
    if (els.settingsDialog) els.settingsDialog.addEventListener('click', function (event) {
      if (event.target === els.settingsDialog) els.settingsDialog.close();
    });
    if (els.themeSelect) els.themeSelect.addEventListener('change', function () { setTheme(els.themeSelect.value); });
    if (els.boardStyleSelect) els.boardStyleSelect.addEventListener('change', function () { setBoardStyle(els.boardStyleSelect.value); });
    if (els.colorModeSelect) els.colorModeSelect.addEventListener('change', function () { setColorMode(els.colorModeSelect.value); });
    if (els.soundEnabledCheckbox) els.soundEnabledCheckbox.addEventListener('change', function () { setSoundEnabled(els.soundEnabledCheckbox.checked); });
    [els.opponentCards, els.ownCards].forEach(function (container) {
      if (!container) return;
      container.addEventListener('click', function (event) {
        const button = event.target.closest('[data-interact]');
        if (!button) return;
        sendPlayerInteraction(button.getAttribute('data-target-id'), button.getAttribute('data-interact'));
      });
    });
    if (els.unitRoster) {
      els.unitRoster.addEventListener('click', function (event) {
        const button = event.target.closest('[data-roster-unit]');
        if (!button || button.disabled || !game) return;
        const unitId = button.getAttribute('data-roster-unit');
        if (game.stage === 'deploy') {
          if (!canLocalAct()) {
            setToast('请等待当前部署方结束部署。');
            return;
          }
          selectedId = unitId;
          actionMode = null;
          render();
          return;
        }
        handleUnitClick(unitId);
      });
    }
    if (els.gameZoomOut) els.gameZoomOut.addEventListener('click', function () { applyGameZoom(gameZoom - 0.25); });
    if (els.gameZoomIn) els.gameZoomIn.addEventListener('click', function () { applyGameZoom(gameZoom + 0.25); });
    if (els.gameZoomReset) els.gameZoomReset.addEventListener('click', function () { applyGameZoom(1); });
    if (els.editorZoomOut) els.editorZoomOut.addEventListener('click', function () { applyEditorZoom(editorZoom - 0.25); });
    if (els.editorZoomIn) els.editorZoomIn.addEventListener('click', function () { applyEditorZoom(editorZoom + 0.25); });
    if (els.editorZoomReset) els.editorZoomReset.addEventListener('click', function () { applyEditorZoom(1); });
    if (els.boardScroll) els.boardScroll.addEventListener('scroll', scheduleMinimaps, { passive: true });
    if (els.editorBoardScroll) els.editorBoardScroll.addEventListener('scroll', scheduleMinimaps, { passive: true });
    setupDragPan(els.boardScroll);
    setupDragPan(els.editorBoardScroll);
    window.addEventListener('resize', function () {
      updatePanCursor(els.boardScroll);
      updatePanCursor(els.editorBoardScroll);
      scheduleMinimaps();
    });
    els.board.addEventListener('click', onBoardClick);
    els.board.addEventListener('mouseover', function (event) {
      const hexEl = event.target.closest('[data-hex]');
      if (!hexEl) {
        clearAttackPreview();
        return;
      }
      const pos = parseHex(hexEl.getAttribute('data-hex'));
      showTerrain(pos.r, pos.c);
      const unitEl = event.target.closest('[data-unit]');
      if (unitEl) setHoverAttack(unitEl.getAttribute('data-unit'));
      else clearAttackPreview();
    });
    els.board.addEventListener('mouseleave', clearAttackPreview);

    els.selectionPanel.addEventListener('click', function (event) {
      const pick = event.target.closest('button[data-deploy-unit]');
      if (pick) {
        if (!canLocalAct()) {
          setToast('请等待当前部署方结束部署。');
          return;
        }
        selectedId = pick.getAttribute('data-deploy-unit');
        actionMode = null;
        render();
        return;
      }
      const btn = event.target.closest('button[data-action]');
      if (!btn || btn.disabled) return;
      if (!canLocalAct()) {
        setToast('请等待当前行动方结束行动。');
        return;
      }
      const action = btn.getAttribute('data-action');
      if (action === 'boost') doBoost();
      else if (action === 'undo-boost') doUndoBoost();
      else if (action === 'balance') doBalance();
      else if (action === 'breach') startMode('breach');
      else if (action === 'build') startMode('build');
      else if (action === 'dismantle') startMode('dismantle');
      else if (action === 'charger') startMode('charger');
      else if (action === 'cancel-mode') {
        actionMode = null;
        render();
      } else if (action === 'cancel-deploy') {
        selectedId = null;
        render();
      } else if (action === 'end-activation') doEndActivation();
    });

    els.endPhaseBtn.addEventListener('click', handleEndPhase);
    if (els.skipAiBtn) els.skipAiBtn.addEventListener('click', skipAI);
    if (els.eventPoliceBtn) els.eventPoliceBtn.addEventListener('click', function () { handleUseEventCard('police'); });
    if (els.eventWorkersBtn) els.eventWorkersBtn.addEventListener('click', function () { handleUseEventCard('workers'); });
    if (els.playerEventCards) els.playerEventCards.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-player-card]');
      if (!btn || !game) return;
      if (replay) {
        setToast('复盘模式下不能使用事件卡。');
        return;
      }
      if (!canLocalAct()) {
        setToast('现在不是你的行动阶段。');
        return;
      }
      const res = E.usePlayerEventCard(game, btn.getAttribute('data-player-id'), btn.getAttribute('data-player-card'));
      if (!res.ok) {
        setToast(res.message);
        return;
      }
      actionMode = null;
      hoverAttackId = null;
      sendOnlineState();
      render();
      setToast('事件卡「' + res.name + '」已使用。');
    });
    if (els.exportReportBtn) els.exportReportBtn.addEventListener('click', function () { exportBattleReport(false); });
    if (els.exportGlobalReportBtn) els.exportGlobalReportBtn.addEventListener('click', function () { exportBattleReport(true); });
    if (els.importReplayBtn) els.importReplayBtn.addEventListener('click', function () {
      if (online && online.started) {
        setToast('联机对局进行中，结束或离开房间后再复盘战报。');
        return;
      }
      if (els.replayFileInput) els.replayFileInput.click();
    });
    if (els.replayFileInput) els.replayFileInput.addEventListener('change', function () {
      importReplayFile(els.replayFileInput.files && els.replayFileInput.files[0]);
    });
    if (els.replayPrevBtn) els.replayPrevBtn.addEventListener('click', function () {
      if (!replay) return;
      stopReplayPlayback();
      applyReplayIndex(replay.index - 1);
    });
    if (els.replayNextBtn) els.replayNextBtn.addEventListener('click', function () {
      if (!replay) return;
      stopReplayPlayback();
      applyReplayIndex(replay.index + 1);
    });
    if (els.replayPlayBtn) els.replayPlayBtn.addEventListener('click', toggleReplayPlay);
    if (els.replayCloseBtn) els.replayCloseBtn.addEventListener('click', exitReplay);
    if (els.replaySlider) els.replaySlider.addEventListener('input', function () {
      if (!replay) return;
      stopReplayPlayback();
      applyReplayIndex(Number(els.replaySlider.value));
    });
    els.rulesBtn.addEventListener('click', openRules);
    els.closeRulesBtn.addEventListener('click', function () { els.rulesDialog.close(); });
    els.closeRulesX.addEventListener('click', function () { els.rulesDialog.close(); });
    els.rulesDialog.addEventListener('click', function (event) {
      if (event.target === els.rulesDialog) els.rulesDialog.close();
    });

    els.startLocalBtn.addEventListener('click', function () { openSetupDialog('local'); });
    if (els.startStoryBtn) els.startStoryBtn.addEventListener('click', openStoryDialog);
    if (els.startSettingsBtn) els.startSettingsBtn.addEventListener('click', openSettingsDialog);
    if (els.startEditorBtn) els.startEditorBtn.addEventListener('click', openEditorDialog);
    els.startTutorialBtn.addEventListener('click', openTutorial);
    els.startOnlineBtn.addEventListener('click', function () { openOnlineDialog('create'); });
    els.startRulesBtn.addEventListener('click', openRules);
    els.startQuickBtn.addEventListener('click', hideStartScreen);
    if (els.startContinueBtn) els.startContinueBtn.addEventListener('click', continueFromMenu);
    if (els.startLoadBtn) els.startLoadBtn.addEventListener('click', openSaveDialog);
    if (els.startQuoteRefreshBtn) els.startQuoteRefreshBtn.addEventListener('click', refreshStartQuote);
    if (els.saveBtn) els.saveBtn.addEventListener('click', openSaveDialog);
    if (els.menuBtn) els.menuBtn.addEventListener('click', returnToMainMenu);
    if (els.closeSaveX) els.closeSaveX.addEventListener('click', function () { if (els.saveDialog.open) els.saveDialog.close(); });
    if (els.saveCloseBtn) els.saveCloseBtn.addEventListener('click', function () { if (els.saveDialog.open) els.saveDialog.close(); });
    if (els.saveDialog) els.saveDialog.addEventListener('click', function (event) {
      if (event.target === els.saveDialog) els.saveDialog.close();
    });
    if (els.saveSlots) els.saveSlots.addEventListener('click', function (event) {
      const saveButton = event.target.closest('[data-save-slot]');
      if (saveButton) {
        saveCurrentGameToSlot(Number(saveButton.getAttribute('data-save-slot')) || 0);
        return;
      }
      const loadButton = event.target.closest('[data-load-slot]');
      if (loadButton) {
        loadGameFromSlot(Number(loadButton.getAttribute('data-load-slot')) || 0);
        return;
      }
      const deleteButton = event.target.closest('[data-delete-slot]');
      if (deleteButton) deleteSaveSlot(Number(deleteButton.getAttribute('data-delete-slot')) || 0);
    });
    if (els.startLanguageSelect) {
      els.startLanguageSelect.addEventListener('change', function () { setUiLanguage(els.startLanguageSelect.value); });
    }
    if (els.topLanguageSelect) {
      els.topLanguageSelect.addEventListener('change', function () { setUiLanguage(els.topLanguageSelect.value); });
    }
    els.tutorialBtn.addEventListener('click', openTutorial);
    els.closeTutorialX.addEventListener('click', closeTutorial);
    els.tutorialCloseBtn.addEventListener('click', closeTutorial);
    els.tutorialPrevBtn.addEventListener('click', function () {
      tutorialIndex -= 1;
      renderTutorial();
    });
    els.tutorialNextBtn.addEventListener('click', function () {
      tutorialIndex += 1;
      renderTutorial();
    });
    els.tutorialPracticeBtn.addEventListener('click', startTutorialPractice);
    els.tutorialProgress.addEventListener('click', function (event) {
      const dot = event.target.closest('[data-tutorial-step]');
      if (!dot) return;
      tutorialIndex = Number(dot.getAttribute('data-tutorial-step')) || 0;
      renderTutorial();
    });
    els.tutorialDialog.addEventListener('click', function (event) {
      if (event.target === els.tutorialDialog) closeTutorial();
    });
    els.restartBtn.addEventListener('click', function () { openSetupDialog(online ? 'online' : 'local'); });
    els.setupMode.addEventListener('change', updateSetupModeFields);
    els.setupHumanSide.addEventListener('change', updateSetupModeFields);
    els.setupDeployment.addEventListener('change', updateSetupModeFields);
    els.setupMapSelect.addEventListener('change', updateSetupDescription);
    els.setupStartBtn.addEventListener('click', startFromSetup);
    if (els.setupAddAiBtn) els.setupAddAiBtn.addEventListener('click', addSetupAiSeat);
    if (els.setupAiList) {
      els.setupAiList.addEventListener('click', function (event) {
        const remove = event.target.closest('[data-ai-remove]');
        if (!remove) return;
        const row = remove.closest('[data-ai-id]');
        if (!row) return;
        const id = row.getAttribute('data-ai-id');
        setupAiSeats = setupAiSeats.filter(function (seat) { return seat.id !== id; });
        renderSetupAiSeats();
      });
      els.setupAiList.addEventListener('change', function (event) {
        const select = event.target.closest('select[data-ai-side]');
        if (!select) return;
        const row = select.closest('[data-ai-id]');
        if (!row) return;
        const seat = setupAiSeats.find(function (item) { return item.id === row.getAttribute('data-ai-id'); });
        if (!seat) return;
        seat.side = select.value === 'workers' ? 'workers' : 'police';
        renderSetupAiSeats();
      });
    }
    els.closeSetupBtn.addEventListener('click', function () { els.setupDialog.close(); });
    els.closeSetupX.addEventListener('click', function () { els.setupDialog.close(); });
    els.setupDialog.addEventListener('click', function (event) {
      if (event.target === els.setupDialog) els.setupDialog.close();
    });
    els.editorCloseX.addEventListener('click', function () { els.editorDialog.close(); });
    els.editorCloseBtn.addEventListener('click', function () { els.editorDialog.close(); });
    els.editorDialog.addEventListener('click', function (event) {
      if (event.target === els.editorDialog) els.editorDialog.close();
    });
    els.editorPalette.addEventListener('click', function (event) {
      const btn = event.target.closest('[data-editor-terrain]');
      if (!btn) return;
      editorPaint = btn.getAttribute('data-editor-terrain');
      editorHeightMode = false;
      editorDeploySide = null;
      if (els.editorHeightMode) els.editorHeightMode.checked = false;
      renderEditorPalette();
      renderEditor();
    });
    els.editorBoard.addEventListener('click', function (event) {
      const hex = event.target.closest('[data-editor-hex]');
      if (!hex || !editorDraft) return;
      readEditorDraftInputs();
      const pos = parseHex(hex.getAttribute('data-editor-hex'));
      if (editorHeightMode) {
        if (!editorDraft.heights) editorDraft.heights = editorDraft.board.map(function (row) { return new Array(row.length).fill(0); });
        const raw = Number(els.editorHeightValue.value);
        editorDraft.heights[pos.r][pos.c] = Math.max(0, Math.min(E.MAX_HEIGHT, Number.isFinite(raw) ? Math.floor(raw) : 0));
      } else if (editorDeploySide) {
        toggleEditorDeployZone(pos);
        return;
      } else {
        editorDraft.board[pos.r][pos.c] = editorPaint;
        const painted = E.TERRAIN[editorPaint];
        if (editorDraft.deployZonesCustom && editorDraft.deployZones && (!painted || !painted.passable)) {
          ['workers', 'police'].forEach(function (side) {
            editorDraft.deployZones[side] = (editorDraft.deployZones[side] || []).filter(function (p) {
              return !(p.r === pos.r && p.c === pos.c);
            });
          });
        }
      }
      renderEditor();
    });
    els.editorApplySize.addEventListener('click', applyEditorSize);
    if (els.editorHeightMode) els.editorHeightMode.addEventListener('change', function () {
      editorHeightMode = els.editorHeightMode.checked;
      if (editorHeightMode) {
        editorDeploySide = null;
        if (els.editorDeployMode) els.editorDeployMode.value = '';
      }
      renderEditor();
    });
    if (els.editorDeployMode) els.editorDeployMode.addEventListener('change', function () {
      editorDeploySide = els.editorDeployMode.value || null;
      if (editorDeploySide) {
        editorHeightMode = false;
        if (els.editorHeightMode) els.editorHeightMode.checked = false;
      }
      renderEditor();
    });
    if (els.editorDeployReset) els.editorDeployReset.addEventListener('click', function () {
      if (!editorDraft) return;
      editorDraft.deployZones = null;
      editorDraft.deployZonesCustom = false;
      editorDeploySide = null;
      if (els.editorDeployMode) els.editorDeployMode.value = '';
      renderEditor();
      setToast('已恢复自动部署区。');
    });
    if (els.editorHeightValue) els.editorHeightValue.addEventListener('change', function () {
      if (!editorDraft) return;
      renderEditor();
    });
    [els.editorName, els.editorPressure, els.editorRounds, els.editorEventCards].forEach(function (input) {
      input.addEventListener('change', function () {
        if (!editorDraft) return;
        readEditorDraftInputs();
        renderEditor();
      });
    });
    els.editorCounts.addEventListener('change', function (event) {
      if (!event.target.closest('[data-editor-count]') || !editorDraft) return;
      readEditorDraftInputs();
      const charger = renderEditorInfo();
      renderEditorBoard(charger);
    });
    if (els.editorUnitSelect) els.editorUnitSelect.addEventListener('change', function () {
      activeEditorUnitId = els.editorUnitSelect.value || null;
      renderEditor();
    });
    if (els.editorAddUnit) els.editorAddUnit.addEventListener('click', function () {
      if (!editorDraft) return;
      if (!Array.isArray(editorDraft.customUnits)) editorDraft.customUnits = [];
      const baseType = 'worker';
      const baseDef = E.UNIT_TYPES[baseType];
      const unit = Object.assign({
        id: nextEditorId('custom-unit', editorDraft.customUnits),
        baseType: baseType,
        abilityEffect: baseType,
        side: baseDef.side,
        name: '自定义单位',
        icon: baseDef.short,
        attackEffect: baseDef.attackEffect || 'slash',
        abilityIcon: baseDef.abilityIcon || '⭐',
        count: 1,
        desc: baseDef.desc || ''
      }, editorUnitDefaults(baseType));
      editorDraft.customUnits.push(unit);
      activeEditorUnitId = unit.id;
      renderEditor();
    });
    if (els.editorDeleteUnit) els.editorDeleteUnit.addEventListener('click', function () {
      if (!editorDraft || !activeEditorUnitId) return;
      const list = editorDraft.customUnits || [];
      const unit = list.find(function (item) { return item.id === activeEditorUnitId; });
      if (!unit) return;
      if (!confirmLocalized('删除自定义单位“' + (unit.name || unit.id) + '”吗？')) return;
      editorDraft.customUnits = list.filter(function (item) { return item.id !== activeEditorUnitId; });
      activeEditorUnitId = null;
      renderEditor();
    });
    if (els.editorUnitForm) els.editorUnitForm.addEventListener('change', function (event) {
      if (!editorDraft) return;
      const unit = editorSelectedUnit();
      if (!unit) return;
      if (event.target.id === 'editorUnitTemplate') {
        readEditorUnitForm();
        const base = E.UNIT_TYPES[unit.baseType] || E.UNIT_TYPES.worker;
        Object.assign(unit, editorUnitDefaults(unit.baseType));
        unit.abilityIcon = base.abilityIcon || unit.abilityIcon;
        unit.attackEffect = base.attackEffect || unit.attackEffect;
        unit.desc = base.desc || unit.desc;
        renderEditor();
        return;
      }
      if (event.target.id === 'editorUnitIconTemplate') {
        unit.icon = event.target.value;
        renderEditor();
        return;
      }
      if (event.target.id === 'editorUnitAbilityIconTemplate') {
        unit.abilityIcon = event.target.value;
        renderEditor();
        return;
      }
      readEditorUnitForm();
      renderEditor();
    });
    if (els.editorAddCard) els.editorAddCard.addEventListener('click', function () {
      if (!editorDraft) return;
      if (!Array.isArray(editorDraft.customEventCards)) editorDraft.customEventCards = [];
      const templateId = els.editorCardTemplate ? els.editorCardTemplate.value : 'tpl-pr';
      const template = EVENT_CARD_TEMPLATES.find(function (item) { return item.id === templateId; }) || EVENT_CARD_TEMPLATES[0];
      const card = Object.assign({
        id: nextEditorId('custom-event', editorDraft.customEventCards),
        uses: editorDraft.eventCardUses === undefined ? 1 : editorDraft.eventCardUses
      }, template);
      card.id = nextEditorId('custom-event', editorDraft.customEventCards);
      editorDraft.customEventCards.push(card);
      activeEditorCardId = card.id;
      renderEditor();
    });
    if (els.editorCardSelect) els.editorCardSelect.addEventListener('change', function () {
      activeEditorCardId = els.editorCardSelect.value || null;
      renderEditor();
    });
    if (els.editorDeleteCard) els.editorDeleteCard.addEventListener('click', function () {
      if (!editorDraft || !activeEditorCardId) return;
      const list = editorDraft.customEventCards || [];
      const card = list.find(function (item) { return item.id === activeEditorCardId; });
      if (!card) return;
      if (!confirmLocalized('删除玩家事件卡“' + (card.name || card.id) + '”吗？')) return;
      editorDraft.customEventCards = list.filter(function (item) { return item.id !== activeEditorCardId; });
      activeEditorCardId = null;
      renderEditor();
    });
    if (els.editorCardForm) els.editorCardForm.addEventListener('change', function (event) {
      if (!editorDraft) return;
      const card = editorSelectedCard();
      if (!card) return;
      if (event.target.id === 'editorCardIconTemplate') {
        card.icon = event.target.value;
        renderEditor();
        return;
      }
      readEditorCardForm();
      renderEditor();
    });
    els.editorLoadSavedBtn.addEventListener('click', loadEditorMap);
    els.editorDeleteSavedBtn.addEventListener('click', deleteEditorMap);
    els.editorSaveBtn.addEventListener('click', saveEditorMap);
    els.editorExportBtn.addEventListener('click', exportEditorMap);
    els.editorImportBtn.addEventListener('click', function () { els.editorImportInput.click(); });
    els.editorImportInput.addEventListener('change', function () {
      importEditorMap(els.editorImportInput.files && els.editorImportInput.files[0]);
    });
    els.editorUseBtn.addEventListener('click', useEditorMap);
    if (els.storyCloseX) els.storyCloseX.addEventListener('click', function () { els.storyDialog.close(); });
    if (els.storyCloseBtn) els.storyCloseBtn.addEventListener('click', function () { els.storyDialog.close(); });
    if (els.storyDialog) els.storyDialog.addEventListener('click', function (event) {
      if (event.target === els.storyDialog) els.storyDialog.close();
    });
    if (els.storyBody) els.storyBody.addEventListener('click', function (event) {
      const button = event.target.closest('[data-story-mission]');
      if (!button || button.disabled) return;
      startStoryMission(button.getAttribute('data-story-mission'));
    });
    if (els.storyUnlockAllBtn) els.storyUnlockAllBtn.addEventListener('click', function () {
      storyAllUnlocked = true;
      storyProgressLoaded = true;
      saveStoryProgress();
      renderStoryDialog();
      setToast('已解锁全部剧情关卡。');
    });
    if (els.storyResetBtn) els.storyResetBtn.addEventListener('click', function () {
      if (!confirmLocalized('重置剧情进度？所有关卡会重新锁定。')) return;
      storyProgress = [];
      storyAllUnlocked = false;
      storyProgressLoaded = true;
      saveStoryProgress();
      renderStoryDialog();
      setToast('剧情进度已重置。');
    });
    if (els.storyBriefingStartBtn) els.storyBriefingStartBtn.addEventListener('click', function () {
      if (!storyPendingMissionId) return;
      const missionId = storyPendingMissionId;
      storyPendingMissionId = null;
      beginStoryMission(missionId);
    });
    if (els.storyBriefingBackBtn) els.storyBriefingBackBtn.addEventListener('click', function () {
      if (els.storyBriefingDialog && els.storyBriefingDialog.open) els.storyBriefingDialog.close();
      storyPendingMissionId = null;
      openStoryDialog();
    });
    if (els.storyBriefingDialog) els.storyBriefingDialog.addEventListener('click', function (event) {
      if (event.target !== els.storyBriefingDialog) return;
      els.storyBriefingDialog.close();
      storyPendingMissionId = null;
      openStoryDialog();
    });
    if (els.storyBackBtn) els.storyBackBtn.addEventListener('click', function () {
      if (els.resultDialog.open) els.resultDialog.close();
      storyState = null;
      openStoryDialog();
    });
    if (els.storyRetryBtn) els.storyRetryBtn.addEventListener('click', function () {
      if (!storyState) return;
      const missionId = storyState.missionId;
      if (els.resultDialog.open) els.resultDialog.close();
      startStoryMission(missionId);
    });
    if (els.storyNextBtn) els.storyNextBtn.addEventListener('click', function () {
      if (!storyState) return;
      const missions = storyData().missions;
      const next = missions[storyState.index + 1];
      if (els.resultDialog.open) els.resultDialog.close();
      if (!next) {
        showStoryEnding();
        return;
      }
      startStoryMission(next.id);
    });
    if (els.storyEndingCloseBtn) els.storyEndingCloseBtn.addEventListener('click', function () {
      if (els.storyEndingDialog.open) els.storyEndingDialog.close();
      storyState = null;
      showStartScreen();
      renderStartQuote();
    });
    els.closeResultBtn.addEventListener('click', function () { els.resultDialog.close(); });
    els.newGameBtn.addEventListener('click', function () {
      if (online) {
        if (online.role === 'host') {
          els.resultDialog.close();
          startOnlineGame(true);
        } else if (online.role === 'guest') {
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

    if (els.chatToggleBtn) els.chatToggleBtn.addEventListener('click', function () { toggleChatPanel(); });
    if (els.chatCloseBtn) els.chatCloseBtn.addEventListener('click', function () { toggleChatPanel(false); });
    if (els.chatForm) els.chatForm.addEventListener('submit', function (event) {
      event.preventDefault();
      sendChatMessage();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && chatOpen && online && !document.querySelector('dialog[open]')) {
        toggleChatPanel(false);
      }
    });
    els.onlineBtn.addEventListener('click', function () {
      openOnlineDialog(online ? (online.role === 'guest' ? 'join' : 'create') : onlineTab);
    });
    if (els.voiceBtn) els.voiceBtn.addEventListener('click', toggleVoiceChat);
    if (els.voiceMuteBtn) els.voiceMuteBtn.addEventListener('click', toggleVoiceMute);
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
    if (els.onlineLobbyRefreshBtn) els.onlineLobbyRefreshBtn.addEventListener('click', function () {
      refreshOnlineLobby();
    });
    if (els.onlineRoomList) {
      els.onlineRoomList.addEventListener('click', function (event) {
        const button = event.target.closest('[data-join-room]');
        if (!button || button.disabled) return;
        const code = button.getAttribute('data-join-room');
        if (!code || (online && online.status !== 'error')) return;
        if (online && online.status === 'error') leaveOnline(true);
        els.onlineJoinCode.value = displayRoomCode(code);
        if (button.getAttribute('data-room-protected') === '1') {
          if (els.onlineJoinPassword) els.onlineJoinPassword.focus();
          setToast(currentLanguage() === 'en' ? 'Enter the room password, then join.' : '请输入房间密码后再加入。');
          return;
        }
        joinOnlineRoom();
      });
    }
    if (els.onlineDialog) {
      els.onlineDialog.addEventListener('close', stopOnlineLobbyPolling);
    }
    window.addEventListener('beforeunload', function () {
      if (online && online.role === 'host') {
        stopOnlineRoomHeartbeat();
        announceOnlineRoomClosed(online);
      }
    });
    els.onlineStartBtn.addEventListener('click', function () { openSetupDialog('online'); });
    els.onlineCopyCodeBtn.addEventListener('click', copyRoomCode);
    els.onlineCopyLinkBtn.addEventListener('click', copyInviteLink);
    els.onlineCopySpectatorLinkBtn.addEventListener('click', copySpectatorLink);
    els.onlineSideSelect.addEventListener('change', function () {
      if (!online || online.role !== 'host' || online.started) return;
      online.hostSide = els.onlineSideSelect.value === 'workers' ? 'workers' : 'police';
      online.mySide = online.hostSide;
      sendOnlineLobby(online);
      updateOnlineUi();
      render();
    });
    if (els.onlineGuestSideSelect) {
      els.onlineGuestSideSelect.addEventListener('change', function () {
        if (!online || online.role !== 'guest' || online.started) return;
        const side = els.onlineGuestSideSelect.value === 'workers' ? 'workers' : 'police';
        online.mySide = side;
        sendOnlineMessage({ type: 'set-side', side: side });
        updateOnlineUi();
        render();
      });
    }
    if (els.onlineAddAiBtn) els.onlineAddAiBtn.addEventListener('click', addOnlineAiSeat);
    if (els.onlineAiList) {
      els.onlineAiList.addEventListener('click', function (event) {
        const remove = event.target.closest('[data-online-ai-remove]');
        if (!remove) return;
        const row = remove.closest('[data-online-ai-id]');
        if (!row) return;
        removeOnlineAiSeat(row.getAttribute('data-online-ai-id'));
      });
      els.onlineAiList.addEventListener('change', function (event) {
        const select = event.target.closest('select[data-online-ai-side]');
        if (!select) return;
        const row = select.closest('[data-online-ai-id]');
        if (!row) return;
        setOnlineAiSide(row.getAttribute('data-online-ai-id'), select.value);
      });
    }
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

  async function init() {
    cacheEls();
    await loadOptionalMaps();
    loadColorMode();
    loadTheme();
    loadBoardStyle();
    loadSoundSetting();
    renderUnitLegend();
    renderStartUnitStrip();
    currentScenario = E.normalizeScenario(currentScenario || currentSetup.scenarioId);
    game = E.createGame({ scenario: currentScenario, deployment: currentSetup.deployment });
    beginBattleRecord(currentSetup.mode || 'hotseat');
    ensurePressureBar();
    els.board.setAttribute('viewBox', boardViewBox(game.cols, game.rows));
    bindEvents();
    initLanguageState();
    loadHiddenPanels();
    render();
    showTerrain(1, 4);
    showStartScreen();
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    if (roomParam) {
      const code = normalizeRoomCode(roomParam);
      if (code.length === ROOM_LENGTH) els.onlineJoinCode.value = displayRoomCode(code);
      if (params.get('spectate') === '1' && els.onlineJoinSpectator) els.onlineJoinSpectator.checked = true;
      selectOnlineTab('join');
      openOnlineDialog('join');
    }
    window.FactoryStandoffApp = {
      getState: function () { return game; },
      getOnline: function () { return online; },
      getScenario: function () { return currentScenario; },
      getLocalMode: function () { return localMode; },
      getBattleRecord: function () { return battleRecord; },
      buildBattleReportData: buildBattleReportData,
      getReplay: function () { return replay; },
      startReplay: startReplay,
      applyReplayIndex: applyReplayIndex,
      exitReplay: exitReplay,
      openEditor: openEditorDialog,
      openSetup: function () { openSetupDialog(online ? 'online' : 'local'); },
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
