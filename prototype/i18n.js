/* global FactoryI18nData */
(function () {
  'use strict';

  const DATA = window.FactoryI18nData || { exact: {}, phrases: [] };
  const OVERRIDES = {
    '部署阶段': 'Deployment Phase',
    '部署完成': 'Deployment complete',
    '预设地图': 'Preset Maps',
    '阻挡视线': 'Blocks line of sight',
    '重新生成地形。': 'Regenerate terrain.',
    '重新开始联机对局？当前对局进度会丢失。': 'Restart the online game? Current progress will be lost.',
    '重新开始？当前对局进度会丢失。': 'Restart? Current progress will be lost.',
    '部署阶段：从右侧列表选择单位，并在己方区域放置。': 'Deployment: select a unit from the right list and place it in your deployment zone.',
    '部署区': 'Deployment Zones',
    '自定义单位': 'Custom Units',
    '玩家事件卡': 'Player Event Cards',
    '新建': 'New',
    '删除': 'Delete',
    '自定义单位使用现有技能效果模板，可编辑名称、图标、攻击特效、技能图标和全部基础属性；数量计入双方部署区容量。': 'Custom units use existing ability-effect templates. You can edit their name, icon, attack effect, ability icon, and all base stats. Their counts count toward deployment capacity.',
    '点击“新建”创建第一个自定义单位。可用的图标、特效和技能模板会显示在表单中。': 'Click “New” to create the first custom unit. Available icon, effect, and ability templates appear in the form.',
    '名称': 'Name',
    '数量': 'Count',
    '图标模板': 'Icon template',
    '单位图标': 'Unit icon',
    '攻击特效': 'Attack effect',
    '技能图标模板': 'Ability icon template',
    '技能图标': 'Ability icon',
    '耐力': 'Stamina',
    '移动力': 'Movement',
    '攻击': 'Attack',
    '射程': 'Range',
    '视野': 'Vision',
    '观察力': 'Observation',
    '隐蔽性': 'Stealth',
    '描述': 'Description',
    '阵营': 'Side',
    '技能效果模板': 'Ability-effect template',
    '图标': 'Icon',
    '效果': 'Effect',
    '数值': 'Amount',
    '绑定玩家编号': 'Bound player number',
    '可用次数': 'Uses',
    '玩家事件卡绑定到玩家编号，而不是阵营；只有该编号的玩家在自己的阶段可以使用。图标、效果、数值和可用次数都可编辑，也可以从模板添加。': 'Player event cards are bound to a player number, not a side. Only that player can use them during their own side’s phase. Icon, effect, amount, and uses are editable, and templates can be added.',
    '先从模板添加一张事件卡，再编辑名称、图标、效果、目标和次数。': 'Add an event card from a template first, then edit its name, icon, effect, target, and uses.',
    '添加模板': 'Add template',
    '添加事件卡模板': 'Add event-card template',
    '网络公关': 'Network PR',
    '即兴演讲': 'Impromptu Speech',
    '全体休整': 'Full Rest',
    '紧急降温': 'Emergency Cooling',
    '谣言扩散': 'Rumor Spread',
    '玩家事件卡 · 绑定玩家': 'Player Event Cards · Player-bound',
    '自定义': 'Custom',
    '适应': 'Fit',
    '缩小地图': 'Zoom out',
    '放大地图': 'Zoom in',
    '小地图': 'Minimap',
    '地图编辑器小地图': 'Map editor minimap',
    '斩击': 'Slash',
    '重击': 'Impact',
    '水柱': 'Water Jet',
    '电击': 'Shock',
    '火焰': 'Flame',
    '光束': 'Beam',
    '无特效': 'No effect',
    '部署区绘制': 'Deployment-zone painting',
    '关闭（绘制地形）': 'Off (paint terrain)',
    '绘制工人部署区': 'Paint Worker deployment zone',
    '绘制警察部署区': 'Paint Police deployment zone',
    '恢复自动部署区': 'Restore automatic deployment zones',
    '不可通行地形不能设为部署区。': 'Impassable terrain cannot be part of a deployment zone.',
    '每方部署区至少需要保留一格。': 'Each side must keep at least one deployment-zone hex.',
    '已恢复自动部署区。': 'Automatic deployment zones restored.',
    '部署区绘制模式：点击格子切换工人方部署区；再次点击可移除。': 'Deployment-zone painting: click a hex to toggle it in the Worker deployment zone; click again to remove it.',
    '部署区绘制模式：点击格子切换警察方部署区；再次点击可移除。': 'Deployment-zone painting: click a hex to toggle it in the Police deployment zone; click again to remove it.',
    '部署区数据缺少': 'Deployment-zone data is missing',
    '部署区包含无效坐标。': 'The deployment zone contains invalid coordinates.',
    '部署区包含不可通行地形：': 'The deployment zone contains impassable terrain: ',
    '工人方与警察方部署区不能重叠：': 'Worker and Police deployment zones cannot overlap: ',
    '至少需要一格部署区。': ' needs at least one deployment-zone hex.',
    '部署阶段：点击绿色高亮格放置': 'Deployment: click a green highlighted hex to place',
    '信息员 · 舆论：': 'Info Officer · Pressure:',
    '组织者 · 串联：': 'Organizer · Link:',
    '工程车 · 破障：': 'Engineer Vehicle · Breach:',
    '工程车 · 修建充电桩：': 'Engineer Vehicle · Build Charger:',
    '工人 / 警员 · 拆除地形：': 'Worker / Officer · Dismantle Terrain:',
    '修建充电桩': 'Build Charger',
    '破障/破拆': 'Breach/Demolish',
    '拆除/破坏': 'Dismantle/Destroy',
    '选择充电桩位置': 'Select Charger Location',
    '选择要拆除的地形': 'Select Terrain to Dismantle',
    '没有相邻的可拆除地形。': 'There is no adjacent terrain to dismantle.',
    '没有相邻的空道路、水泥地或草地可以修建充电桩。': 'There is no adjacent empty road, concrete, or grass on which to build a charger.',
    '只能在该单位相邻的空道路、水泥地或草地上修建充电桩。': 'A charger can only be built on an empty road, concrete, or grass tile adjacent to this unit.',
    '只有工程车可以修建充电桩。': 'Only the engineer vehicle can build a charger.',
    '只有工人方或警员可以拆除地形。': 'Only workers or officers can dismantle terrain.',
    '只能拆除相邻的地形。': 'Only adjacent terrain can be dismantled.',
    '该地形不能被该方拆除。': 'This side cannot dismantle that terrain.',
    '选择相邻的可破障/破拆地形（路障、铁丝网、卷帘门或充电桩）。': 'Select adjacent terrain to breach or demolish (barricade, wire, shutter, or charger).',
    '选择相邻的空道路、水泥地或草地修建充电桩；本回合行动结束。': 'Select an adjacent empty road, concrete, or grass tile to build a charger; this unit’s action ends.',
    '选择相邻的可拆除地形（路障或充电桩）。': 'Select adjacent terrain to dismantle (barricade or charger).',
    '屏蔽车 · 屏蔽：': 'Jammer · Jam:',
    '组织者、信息员和屏蔽车': 'Organizer, Info Officer and Jammer',
    '警察方视野': 'Police Vision',
    '全局观战视角': 'Spectator View',
    '网络公关：舆论压力降低': 'Network PR: public pressure reduced',
    '警方 · 网络公关：': 'Police · Network PR:',
    '工人 · 即兴演讲：': 'Workers · Impromptu Speech:',
    '警察方获胜': 'Police win',
    '工人方获胜': 'Workers win',
    '警察方：': 'Police:',
    '工人方：': 'Workers:',
    '组织者、信息员和屏蔽车': 'Organizer, Info Officer and Jammer',
    '导出视角战报': 'Export View Report',
    '导出全局战报': 'Export Global Report',
    '主菜单': 'Main Menu',
    '存档': 'Saves',
    '继续当前对局': 'Resume Current Game',
    '读取存档': 'Load Game',
    '游戏存档': 'Game Saves',
    '关闭存档': 'Close Saves',
    '存档保存在当前浏览器，每个存档包含地图、阵营、回合、单位、地形和当前日志；联机对局与复盘模式下不能使用本地存档。': 'Saves are stored in this browser. Each save contains the map, sides, round, units, terrain and current log. Local saves are unavailable during online games and replays.',
    '离开联机房间并返回主菜单？当前联机对局会结束。': 'Leave the online room and return to the main menu? The current online match will end.',
    '复盘模式下不能使用本地存档，请先退出复盘。': 'Local saves are unavailable during replay. Exit replay first.',
    '联机对局中不能使用本地存档，请先离开房间。': 'Local saves are unavailable during online play. Leave the room first.',
    '复盘模式下不能保存游戏。': 'Cannot save during replay.',
    '联机对局中不能使用本地存档。': 'Local saves are unavailable during online play.',
    '当前没有可保存的对局。': 'There is no game to save.',
    '请先完成击退方向的选择，再保存游戏。': 'Finish choosing the push direction before saving.',
    '覆盖这个存档？': 'Overwrite this save?',
    '无法保存当前对局。': 'Unable to save the current game.',
    '复盘模式下不能读取存档，请先退出复盘。': 'Cannot load a save during replay. Exit replay first.',
    '读取存档会覆盖当前对局，继续吗？': 'Loading a save will overwrite the current game. Continue?',
    '存档数据损坏，无法读取。': 'The save data is corrupted and cannot be loaded.',
    '读取存档失败：': 'Failed to load save:',
    '删除这个存档？': 'Delete this save?',
    '政治格言 · 随机摘录': 'POLITICAL MAXIM · RANDOM EXCERPT',
    '房间玩家': 'Room Players',
    '最多 12 名玩家；同一阵营的玩家共享该阵营的行动权。观战者不占玩家名额。': 'Up to 12 players; players on the same side share that side’s actions. Spectators do not use player slots.',
    '你的阵营': 'Your Side',
    '玩家': 'Player',
    '房主': 'Host',
    '观战者': 'Spectator',
    '观察力': 'Observation',
    '隐蔽性': 'Stealth',
    '地块高度': 'Tile Height',
    '高度绘制模式': 'Height painting mode',
    '高度（0–9）': 'Height (0–9)',
    '高度绘制模式：点击格子写入当前高度；数值范围 0–9。': 'Height painting mode: click a hex to set its height; range 0–9.',
    '丘陵厂区（12×10）': 'Hilly Factory (12×10)',
    '可选地图': 'Optional Maps',
    '剧情模式': 'Story Mode',
    '可部署单位': 'Deployable Units',
    '单位属性': 'Unit Attributes',
    '单位技能': 'Unit Skills',
    '当前阵营单位': 'Faction Units',
    '设置': 'Settings',
    '交互音效': 'Interaction Sounds',
    '砸蛋、送花时播放音效。': 'Play sounds for egg and flower interactions.',
    '开启': 'On',
    '语音：关': 'Voice: Off',
    '语音：开': 'Voice: On',
    '静音': 'Mute',
    '取消静音': 'Unmute',
    '语音聊天已开启。': 'Voice chat enabled.',
    '语音聊天已关闭。': 'Voice chat disabled.',
    '麦克风已静音。': 'Microphone muted.',
    '麦克风已取消静音。': 'Microphone unmuted.',
    '请等待联机连接完成后再开启语音。': 'Wait for the online connection before enabling voice.',
    '当前浏览器或 WebView2 环境不支持麦克风语音。': 'This browser or WebView2 environment does not support microphone voice.',
    '无法使用麦克风：请检查浏览器权限或设备。': 'Unable to use the microphone. Check browser permissions or your device.',
    '配色主题': 'Color Theme',
    '修改游戏界面的整体配色，不影响玩家阵营识别。': 'Change the overall interface colors without changing faction identification.',
    '深色': 'Dark',
    '浅色': 'Light',
    '档案黄': 'Archive Sepia',
    '高对比': 'High Contrast',
    '房间密码（可选）': 'Room Password (Optional)',
    '房间密码': 'Room Password',
    '留空表示不设密码': 'Leave empty for an open room',
    '没有密码可留空': 'Leave empty if the room has no password',
    '设置密码后，玩家和观战者都需要输入密码才能加入；房间列表只会显示“需密码”，不会显示密码本身。': 'When a password is set, players and spectators must enter it to join. The room list only shows “Password”; it never shows the password itself.',
    '可加入房间': 'Joinable Rooms',
    '刷新': 'Refresh',
    '公共房间列表通过公共 MQTT 信令主题发布，只显示最近一分钟内有心跳且尚未开始的房间；房间码会公开显示。': 'The public room list is published through a public MQTT signaling topic. Only rooms with a heartbeat in the last minute that have not started are shown; room codes are public.',
    '正在读取公共房间列表…': 'Loading public rooms…',
    '当前没有可加入的房间。': 'No joinable rooms right now.',
    '无法读取公共房间列表。': 'Could not load the public room list.',
    '菜单': 'Menu',
    '收起': 'Hide',
    '展开': 'Show',
    '地图显示': 'Board View',
    '平面俯视或 2.5D 斜视角；对局和地图工坊同步生效。': 'Top-down or 2.5D perspective view; applies to games and the map workshop.',
    '平面': 'Flat',
    '单位与玩家配色': 'Unit and player colors',
    '按阵营固定配色，或按玩家编号分配独立颜色。': 'Use fixed faction colors or separate colors per player number.',
    '按阵营': 'By faction',
    '按玩家编号': 'By player number',
    '欠薪与罢工': 'Withheld Wages and Strikes',
    '最后一栋楼': 'The Last Building',
    '欠薪、法律援助于罢工的八个阶段': 'Eight stages of withheld wages, legal aid, and strikes',
    '解锁全部关卡': 'Unlock all missions',
    '已解锁全部关卡': 'All missions unlocked',
    '已解锁全部剧情关卡。': 'All story missions unlocked.',
    '进入关卡': 'Enter mission',
    '本关：': 'Mission: ',
    '你的阵营：': 'Your side: ',
    '目标：': 'Objective: ',
    '重置剧情进度': 'Reset story progress',
    '重置剧情进度？所有关卡会重新锁定。': 'Reset story progress? All missions will be locked again.',
    '重试本关': 'Retry mission',
    '下一关': 'Next mission',
    '返回剧情': 'Back to story',
    '查看结局': 'View ending',
    '已完成': 'Completed',
    '可挑战': 'Available',
    '未解锁': 'Locked',
    '剧情进度已重置。': 'Story progress reset.',
    '请先完成上一关。': 'Complete the previous mission first.',
    '关闭': 'Close',
    '创建地图、单位、事件卡与部署区': 'Create maps, units, event cards and deployment zones',
    '中等纵深': 'Medium Depth',
    '纵深仓库': 'Deep Warehouse',
    '双庭院': 'Twin Courtyards',
    '山坡库区': 'Hillside Depot',
    '密林工厂': 'Woodland Factory',
    '9×16 的纵深工厂：多进院落、树林与房屋交错，双方各有较深的后排；警察方 19 个单位，工人方 12 个单位。': 'A 9×16 depth-oriented factory: successive courtyards, forest and houses interleave, with deep rear areas for both sides; 19 Police units and 12 Worker units.',
    '11×14 的多层仓库区：两排楼房夹出纵向通道，树林和灌木提供侧翼掩护，后方有高地与充电桩。': 'An 11×14 multi-storey warehouse area: two rows of buildings frame a longitudinal corridor, while forest and bushes provide flank cover, with high ground and a charger in the rear.',
    '9×12 的双庭院：中央窄巷与两侧房屋形成多条接近路线，灌木、草地和低矮高地适合小队绕行。': 'A 9×12 twin-courtyard map: a central lane and houses on both sides create multiple approaches; bushes, grass, and low hills favor squad flanking.',
    '11×12 的山坡库区：中央厂房与两侧树林夹出坡道，房屋和高地控制两侧入口，适合利用高度视野。': 'An 11×12 hillside depot: the central factory and forest on both sides frame a slope, while houses and high ground control the flank entrances; good for using elevation vision.',
    '11×16 的密林工厂：前后两片树林夹着厂房和仓库，中央围栏有多个缺口，纵深路线多但视野受限。': 'An 11×16 woodland factory: forest patches front and rear surround factory and warehouse buildings, with several gaps in the central perimeter; many depth routes but limited vision.',
    '带楼房、灌木、树林与 0–3 层高地的郊区厂区；高地会影响视野、视线与攀爬。': 'A suburban factory with buildings, bushes, forest and 0–3 elevation hills; elevation affects vision, line of sight and climbing.',
    '单位有观察力和隐蔽性。有效观察力 = 观察力 − max(0, 距离 − 1)；只有目标隐蔽性小于等于有效观察力时，才能发现该敌方单位。': 'Units have Observation and Stealth. Effective Observation = Observation − max(0, distance − 1). An enemy can be detected only when its Stealth is less than or equal to the effective Observation.',
    '灌木提高隐蔽性 +1；树林和楼房提高隐蔽性 +2，并且会遮挡视线。无人机等空中单位不享受地形隐蔽加成。': 'Bushes grant +1 Stealth; forest and buildings grant +2 Stealth and block line of sight. Air units such as drones do not receive terrain stealth bonuses.',
    '处于较高地块上的地面单位能看到更远的较低地块，但观察力本身不会提高。站在高处的单位仍受障碍物阻挡视线。': 'Ground units on higher tiles can see farther across lower tiles, but their Observation does not increase. Units on high ground are still blocked by obstacles.',
    '中间的不可通行地形、树林和楼房会阻挡视线；此外，比观察者所在格高 2 层及以上的中间地块，也会阻挡低处地面单位的视线。': 'Impassable terrain, forest, and buildings block line of sight; in addition, an intermediate tile at least 2 elevations higher than the observer also blocks the vision of ground units below.',
    '近战单位从较低地块攀爬高度差 2 的较高地块，或攻击高度差 2 的较高目标，会消耗 1 点耐力。高度差 3 及以上时，地面单位不能攀爬或攻击（水炮车除外）。水炮车和工程车不能攀爬高度差 2 及以上的地块；水炮车攻击不受高度差限制。': 'A melee unit climbing a tile 2 elevations higher, or attacking a target 2 elevations higher, spends 1 Stamina. At a height difference of 3 or more, ground units cannot climb or attack (the water cannon is exempt). Water cannons and engineer vehicles cannot climb across a height difference of 2 or more; water cannon attacks ignore height differences.',
    '移动时，未被发现的敌军不再阻挡寻路：如果敌军位于前进路径上，移动单位会遭到伏击；如果敌军位于路径相邻格，移动单位会被拦截。两种情况都会让移动单位停在敌军面前并揭示该敌军。': 'Unseen enemies no longer block pathfinding: an unseen enemy on the movement path causes an ambush, while one adjacent to the path causes an interception. In both cases the moving unit stops in front of that enemy and reveals it.',
    '玩家已离开': 'Player left',
    '有玩家已断开连接。可以等待玩家重新加入，或离开房间。': 'A player has disconnected. You can wait for them to rejoin or leave the room.',
    '玩家已加入': 'Player joined',
    '等待玩家加入': 'Waiting for players to join',
    '玩家已连接到房间。请点击“开始对局”开始联机对局。': 'A player has connected to the room. Click “Start Game” to begin the online match.',
    '房间已创建，正在等待玩家输入房间码加入。你可以复制邀请链接发给朋友。': 'The room has been created. Waiting for players to join with the room code. You can copy the invite link and send it to friends.',
    '有玩家已断开连接。可以等待该玩家重新加入，或离开房间。': 'A player has disconnected. You can wait for that player to rejoin or leave the room.',
    '等待另一阵营部署': 'Waiting for the other side to deploy',
    '等待另一阵营行动': 'Waiting for the other side to act',
    '联机对局由房主选择地图与部署规则；开始后，所有玩家会收到同一张地图与当前状态。观战位可以同时观看全局。': 'The host chooses the map and deployment rules; all players receive the same map and current state when the game starts. Spectators can watch the whole board.',
    '等待玩家加入房间。': 'Waiting for players to join the room.',
    '你已创建房间，正在等待玩家加入。': 'You have created a room and are waiting for players to join.',
    '有玩家请求再来一局。': 'A player has requested another game.',
    '玩家已加入，点击“开始对局”。': 'A player has joined. Click “Start Game”.',
    '有玩家已断开，等待重新连接…': 'A player has disconnected. Waiting for reconnect…',
    '玩家已离开房间。': 'A player has left the room.',
    '请等待当前行动方结束行动。': 'Please wait for the current side to finish its action.',
    '请等待当前部署方结束部署。': 'Please wait for the current side to finish deployment.',
    'AI 玩家': 'AI Players',
    '添加 AI': 'Add AI',
    'AI 阵营': 'AI Side',
    '最多 12 名玩家或 AI；同一阵营的玩家各自操作自己的单位。观战者不占玩家名额。': 'Up to 12 players or AI; players on the same side each control their own units. Spectators do not use player slots.',
    '房主可添加 AI 并为其选择阵营；AI 会占用玩家名额。': 'The host can add AI and choose its side; AI uses a player slot.',
    '最多 12 名玩家或 AI。': 'Up to 12 players or AI.',
    'AI 可加入任意阵营；同一阵营的人类与 AI 会分配该阵营的单位。': 'AI can join either side; humans and AI on the same side share that side’s units.',
    '需要工人方和警察方各至少有一名玩家或 AI 才能开始。': 'Each side needs at least one human player or AI to start.',
    '需要工人方和警察方各至少有一名玩家或 AI。': 'Each side needs at least one human player or AI.',
    '该单位由其他玩家或 AI 控制。': 'This unit is controlled by another player or AI.',
    '该击退选择属于其他玩家或 AI。': 'This push selection belongs to another player or AI.',
    '等待其他玩家或 AI 完成击退方向选择。': 'Waiting for another player or AI to choose the push direction.',
    '等待 AI 部署': 'Waiting for AI deployment',
    '等待同阵营部署': 'Waiting for same-side deployment',
    '等待同阵营其他玩家/AI部署': 'Waiting for other players or AI on your side to deploy',
    '你的单位已全部部署': 'All of your units are deployed',
    '还有 AI 控制的单位正在部署，完成后即可继续。': 'AI-controlled units are still deploying. Please continue when they finish.',
    '还有同阵营的其他玩家或 AI 尚未部署，完成后即可继续。': 'Other players or AI on your side are still deploying. Please continue when they finish.',
    'AI 已行动其控制的单位，等待人类玩家。': 'AI has acted with its units and is waiting for human players.',
    '操控者': 'Controller',
    '砸蛋': 'Throw Egg',
    '送花': 'Send Flowers',
    '主菜单和顶栏都可以进入<strong>联机对战</strong>。房主创建房间，其他玩家用房码加入，最多 12 人；房主也可以添加 AI 玩家并选择阵营，还可以把观战链接发给朋友。': 'Open <strong>Multiplayer</strong> from the main menu or the top bar. The host creates a room; other players join with the room code, up to 12 players. The host can also add AI players and choose their side, and can share a spectator link.',
    '玩家、AI 与人物卡': 'Players, AI, and Character Cards',
    '人机对战和观战模式可以添加多个 AI，并为每个 AI 选择阵营；AI 只操作分配给它的单位。': 'Player-vs-AI and AI-vs-AI modes can add multiple AI players and choose a side for each; AI only controls the units assigned to it.',
    '联机房间中房主可以添加 AI 并选择阵营；AI 占用 12 个玩家名额之一。': 'In an online room, the host can add AI and choose its side; AI takes one of the 12 player slots.',
    '每个玩家和 AI 在开局时按阵营轮流获得单位；同一阵营的玩家各自操作自己的单位。': 'Each player and AI receives units round-robin by side at game start; players on the same side each control their own units.',
    '每个玩家和 AI 在开局时按阵营轮流获得单位；每个玩家只能操作分配给自己的单位，即使阵营相同也不能操作其他玩家或 AI 的单位。': 'Each player and AI receives units round-robin by side at game start. Each player can only control their own units—even players on the same side cannot control another player’s or AI’s units.',
    '棋盘边缘显示玩家与 AI 的人物卡，包含编号、阵营和人物剪影。顶栏“配色”可在按阵营和按玩家编号之间切换，单位与人物卡会同步变色。': 'Character cards for players and AI are shown along the board edge with a number, side, and silhouette. Use “Colors” in the top bar to switch between faction colors and player-number colors; units and cards change together.',
    '联机对局中，点击其他玩家人物卡上的“砸蛋”或“送花”可以发送互动特效。': 'During an online game, click “Throw Egg” or “Send Flowers” on another player’s character card to send an interaction effect.',
    '聊天': 'Chat',
    '联机聊天': 'Online Chat',
    '打开联机聊天': 'Open online chat',
    '关闭聊天': 'Close chat',
    '输入消息…': 'Type a message…',
    '输入消息': 'Message',
    '发送': 'Send',
    '暂无消息': 'No messages yet.',
    '聊天仅限当前联机房间。': 'Chat is limited to the current online room.',
    '等待连接后可发送消息。': 'Waiting for a connection before you can send messages.',
    '刷新格言': 'New Quote',
    '随机换一条政治格言': 'Show another random political maxim',
    '本回合尚未结束激活': 'Activation not ended this round',
    '−1 耐力 / +1 移动': '−1 Stamina / +1 Movement',
    '准备 1 回合': '1 round to prepare',
    '选择对战模式、地图与开局规则。地图与单位数量可在主菜单的“地图工坊”中继续调整。': 'Select battle mode, map and starting rules. The map and unit counts can be adjusted further in the Map Workshop on the main menu.',
    '关闭自由部署时，双方使用该地图的默认开局位置，第 1 回合由警察方先行动。': "When Free Deployment is off, both sides use the map's default starting positions. Police act first in Round 1.",
    '空中单位与路障：': 'Air units and barricades:',
    '无人机不占据地面格，不会阻止工人设立路障，也不会阻止路障施工完成；只有地面单位会阻止施工。': 'A drone does not occupy a ground hex. It does not prevent Workers from starting a barricade or completing construction; only ground units block construction.',
    '空中单位与路障：无人机不占据地面格，不会阻止工人设立路障，也不会阻止路障施工完成；只有地面单位会阻止施工。': 'Air units and barricades: a drone does not occupy a ground hex. It does not prevent Workers from starting a barricade or completing construction; only ground units block construction.',
    '当前相邻可破障地形': 'Currently adjacent destructible terrain',
    '相邻可设立路障': 'Adjacent buildable barricade spots',
    '相邻可拆除地形': 'Adjacent terrain to dismantle',
    '（没有本地地图）': '(No local maps)',
    '充': 'C',
    '处。': ' locations.',
    '工程车破障': 'Engineer Breach',
    '能力': 'Ability',
    '射程': 'Range',
    '不行动': 'No action',
    '本回合': 'this round',
    '激活': 'activation',
    '尚未': 'not yet',
    '移动': 'Movement',
    '相邻': 'Adjacent',
    '部署阶段：警察方先在己方区域放置全部单位，然后工人方部署；部署完成后第 1 回合由警察方先行动。': 'Deployment: Police place all units in their zone first, then Workers deploy; after deployment, Round 1 begins with Police acting first.',
    '点击绘制': 'Click to paint',
    '导出当前视角的战报和复盘步骤': 'Export the current-view battle report and review steps',
    '导出包含全部迷雾信息与复盘步骤的全局战报': 'Export a global battle report including all fog-of-war information and review steps',
    '当前复盘是视角战报，无法恢复视野外的信息。请从对局中导出全局战报。': 'This replay is a view report and cannot recover hidden information. Export a global report from the match instead.',
    '全局战报已导出。': 'Global battle report exported.',
    '开始人机练习': 'Start AI Practice',
    '单位': 'Unit',
    '个': '',
    '鞋带': 'Shoelace'
  };
  Object.keys(OVERRIDES).forEach(function (zh) {
    DATA.exact[zh] = OVERRIDES[zh];
    const existing = DATA.phrases.find(function (pair) { return pair.zh === zh; });
    if (existing) existing.en = OVERRIDES[zh];
    else DATA.phrases.push({ zh: zh, en: OVERRIDES[zh] });
  });
  DATA.phrases.sort(function (a, b) { return b.zh.length - a.zh.length; });
  const STORAGE_KEY = 'factoryStandoffLanguage';
  const SUPPORTED = ['zh', 'en'];
  const SKIP_TAGS = { SCRIPT: true, STYLE: true, TEXTAREA: true, CODE: true, PRE: true };
  const ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];

  let language = (function () {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return SUPPORTED.indexOf(saved) >= 0 ? saved : 'zh';
    } catch (e) {
      return 'zh';
    }
  })();
  let observer = null;
  let applying = false;
  const listeners = [];
  const originalText = new WeakMap();
  const originalAttrs = new WeakMap();

  const UNIT_NAMES = [
    ['罢工工人', 'Striking Worker'],
    ['组织者', 'Organizer'],
    ['信息员', 'Info Officer'],
    ['警员', 'Officer'],
    ['水炮车', 'Water Cannon'],
    ['屏蔽车', 'Jammer'],
    ['工程车', 'Engineer Vehicle'],
    ['无人机', 'Drone']
  ];

  const TERRAIN_NAMES = [
    ['卷帘门', 'Shutter door'],
    ['充电桩', 'Charger'],
    ['厂门', 'Factory gate'],
    ['铁丝网', 'Wire'],
    ['路障', 'Barricade'],
    ['缺口', 'Gap'],
    ['厂房', 'Factory building'],
    ['水泥地', 'Concrete'],
    ['草地', 'Grass'],
    ['灌木', 'Bushes'],
    ['树林', 'Forest'],
    ['楼房', 'Building'],
    ['道路', 'Road'],
    ['墙', 'Wall'],
    ['建筑', 'Building']
  ];

  function hasChinese(text) {
    return /[\u3400-\u9fff]/.test(text || '');
  }

  function translateUnitName(text) {
    let result = String(text || '');
    UNIT_NAMES.forEach(function (entry) {
      result = result.split(entry[0]).join(entry[1]);
    });
    return result;
  }

  function translateTerrainName(text) {
    let result = String(text || '');
    TERRAIN_NAMES.forEach(function (entry) {
      result = result.split(entry[0]).join(entry[1]);
    });
    return result;
  }

  function translateBonus(text) {
    return String(text || '')
      .replace(/夹击/g, 'flanked')
      .replace(/围攻/g, 'surrounded')
      .replace(/，/g, ', ');
  }

  function translateNamesInText(text) {
    let result = translateUnitName(text);
    for (let i = 0; i < DATA.phrases.length; i++) {
      const pair = DATA.phrases[i];
      if (pair.zh.length < 2) continue;
      result = result.split(pair.zh).join(pair.en);
    }
    return result;
  }

  function translateLogText(text) {
    if (!hasChinese(text)) return text;
    let m;

    m = text.match(/^(.+?) 移动到 ([A-Z]\d+)。$/);
    if (m) return translateUnitName(m[1]) + ' moves to ' + m[2] + '.';

    m = text.match(/^(.+?) 攻击 (.+?)(（.*?）)?：耐力 (\d+)→(\d+)。$/);
    if (m) {
      return translateUnitName(m[1]) + ' attacks ' + translateUnitName(m[2]) +
        (m[3] ? ' (' + translateBonus(m[3].slice(1, -1)) + ')' : '') +
        ': stamina ' + m[4] + '→' + m[5] + '.';
    }

    m = text.match(/^(.+?) 的击退被阻挡，留在原地。$/);
    if (m) return translateUnitName(m[1]) + "'s push is blocked; stays in place.";

    m = text.match(/^(.+?) 被击退到 ([A-Z]\d+)。$/);
    if (m) return translateUnitName(m[1]) + ' is pushed to ' + m[2] + '.';

    m = text.match(/^(.+?) 可以被击退到多个方向，等待攻击方选择。$/);
    if (m) return translateUnitName(m[1]) + ' can be pushed in several directions; waiting for the attacker to choose.';

    m = text.match(/^(.+?) 在力竭状态下遭到近战攻击，被捕！$/);
    if (m) return translateUnitName(m[1]) + ' is arrested by a melee attack while exhausted!';

    m = text.match(/^(.+?) 在力竭状态下遭到近战攻击，退出战斗。$/);
    if (m) return translateUnitName(m[1]) + ' is removed by a melee attack while exhausted.';

    m = text.match(/^(.+?) 在力竭状态下遭到正下方攻击，被击落！$/);
    if (m) return translateUnitName(m[1]) + ' is shot down from directly below while exhausted!';

    m = text.match(/^(.+?) 结束激活。$/);
    if (m) return translateUnitName(m[1]) + ' ends activation.';

    m = text.match(/^(.+?) 强行军：耐力 (\d+)→(\d+)，本回合移动力 \+1。$/);
    if (m) return translateUnitName(m[1]) + ' uses Forced March: stamina ' + m[2] + '→' + m[3] + ', +1 movement this turn.';

    m = text.match(/^(.+?) 撤销强行军：耐力恢复为 (\d+)。$/);
    if (m) return translateUnitName(m[1]) + ' cancels Forced March: stamina restored to ' + m[2] + '.';

    m = text.match(/^(.+?) 破障（([A-Z]\d+)）：(.+?) → (.+?)。$/);
    if (m) return translateUnitName(m[1]) + ' breaches ' + m[2] + ': ' + translateTerrainName(m[3]) + ' → ' + translateTerrainName(m[4]) + '.';

    m = text.match(/^(.+?) 拆除(.+?)（([A-Z]\d+)）：(.+?) → (.+?)。$/);
    if (m) return translateUnitName(m[1]) + ' dismantles the ' + translateTerrainName(m[2]) + ' at ' + m[3] + ': ' + translateTerrainName(m[4]) + ' → ' + translateTerrainName(m[5]) + '.';

    m = text.match(/^(.+?) 修建充电桩（([A-Z]\d+)）：(.+?) → 充电桩。$/);
    if (m) return translateUnitName(m[1]) + ' builds a charger at ' + m[2] + ': ' + translateTerrainName(m[3]) + ' → Charger.';

    m = text.match(/^(.+?) 遭到 (.+?) 伏击，停在 ([A-Z]\d+)。$/);
    if (m) return translateUnitName(m[1]) + ' is ambushed by ' + translateUnitName(m[2]) + ' and stops at ' + m[3] + '.';

    m = text.match(/^(.+?) 被 (.+?) 拦截，停在 ([A-Z]\d+)。$/);
    if (m) return translateUnitName(m[1]) + ' is intercepted by ' + translateUnitName(m[2]) + ' and stops at ' + m[3] + '.';

    m = text.match(/^(.+?) 开始在 ([A-Z]\d+) 设立路障。下一回合该单位不能激活；若被击退，施工失败。$/);
    if (m) return translateUnitName(m[1]) + ' starts building a barricade at ' + m[2] + '. This unit cannot activate next round; if pushed, construction fails.';

    m = text.match(/^(.+?) 处于屏蔽范围内，未增加舆论压力。$/);
    if (m) return translateUnitName(m[1]) + " is inside a jammer's range and does not increase pressure.";

    m = text.match(/^(.+?) 在充电桩充电，电量恢复至 (\d+)\/(\d+)。$/);
    if (m) return translateUnitName(m[1]) + ' charges at the station: charge restored to ' + m[2] + '/' + m[3] + '.';

    m = text.match(/^(.+?) 电量耗尽，坠毁。$/);
    if (m) return translateUnitName(m[1]) + ' runs out of charge and crashes.';

    m = text.match(/^(.+?) 电量下降至 (\d+)\/(\d+)。$/);
    if (m) return translateUnitName(m[1]) + ' charge drops to ' + m[2] + '/' + m[3] + '.';

    m = text.match(/^回合结束休整：(.+) 各回复 1 点耐力。$/);
    if (m) {
      const names = m[1].split('、').map(function (name) {
        const inner = name.match(/^(.+?)（(\d+)\/(\d+)）$/);
        return inner ? translateUnitName(inner[1]) + ' (' + inner[2] + '/' + inner[3] + ')' : translateUnitName(name);
      }).join(', ');
      return 'End-of-round rest: ' + names + ' each recover 1 stamina.';
    }

    m = text.match(/^(.+?) 发动串联平衡（(\d+) 人，总耐力 (\d+)）：(.*?)(；回复最低者 (.+?) (\d+) 点耐力)?。$/);
    if (m) {
      const summary = m[4].split(/[，、]/).map(function (entry) {
        const inner = entry.match(/^(.+?) (\d+)\/(\d+)$/);
        return inner ? translateUnitName(inner[1]) + ' ' + inner[2] + '/' + inner[3] : translateUnitName(entry);
      }).join(', ');
      const heal = m[5] ? '; heals lowest-unit ' + translateUnitName(m[6]) + ' by ' + m[7] + ' stamina' : '';
      return translateUnitName(m[1]) + ' uses Coordinated Balance (' + m[2] + ' units, total stamina ' + m[3] + '): ' + summary + heal + '.';
    }

    m = text.match(/^警方使用事件卡「(.+?)」：舆论压力 (\d+)→(\d+)。$/);
    if (m) return 'Police use Event Card "' + m[1] + '": public pressure ' + m[2] + '→' + m[3] + '.';

    m = text.match(/^工人方使用事件卡「(.+?)」：所有被串联单位回复 1 点耐力。$/);
    if (m) return 'Workers use Event Card "' + m[1] + '": all linked units recover 1 stamina.';

    m = text.match(/^舆论结算：(\d+) 名信息员未被屏蔽，压力 \+(\d+)（(\d+)\/(\d+)）。$/);
    if (m) return 'Pressure: ' + m[1] + ' Info Officer(s) unjammed, pressure +' + m[2] + ' (' + m[3] + '/' + m[4] + ').';

    m = text.match(/^第 (\d+) 回合开始。警察方先行动。$/);
    if (m) return 'Round ' + m[1] + ' begins. Police move first.';

    m = text.match(/^第 (\d+) 回合结束，舆论压力未满 (\d+)。双方接受妥协，对局结束。$/);
    if (m) return 'Round ' + m[1] + ' ends with pressure below ' + m[2] + '. Both sides accept a compromise; the game ends.';

    m = text.match(/^警察阶段结束，工人阶段开始。$/);
    if (m) return 'Police phase ends. Workers\' phase begins.';

    m = text.match(/^双方部署完成。第 1 回合开始，警察方先行动。$/);
    if (m) return 'Deployment complete. Round 1 begins. Police move first.';

    m = text.match(/^路障施工完成：(.+?) 变为路障。$/);
    if (m) return 'Barricade complete: ' + m[1] + ' is now a barricade.';

    m = text.match(/^路障施工受阻：(.+?) 被单位占据，未能成功设立路障。$/);
    if (m) return 'Barricade blocked: ' + m[1] + ' is occupied by a unit.';

    m = text.match(/^路障施工失败：(.+?) 的地形已经改变。$/);
    if (m) return 'Barricade failed: the terrain at ' + m[1] + ' has changed.';

    m = text.match(/^路障施工失败：(.+?) 已不在目标格旁。$/);
    if (m) return 'Barricade failed: ' + translateUnitName(m[1]) + ' is no longer adjacent to the target tile.';

    m = text.match(/^(.+?) 被移除，正在准备的路障施工中止。$/);
    if (m) return translateUnitName(m[1]) + ' is removed; barricade construction is cancelled.';

    m = text.match(/^(.+?) 被击退，正在准备的路障施工失败。$/);
    if (m) return translateUnitName(m[1]) + ' is pushed; barricade construction fails.';

    m = text.match(/^(.+?) 失去自由。工人方失败。$/);
    if (m) return 'All organizers are in custody. Workers lose.';

    return null;
  }

  function translateText(text) {
    if (language === 'zh') return text;
    if (!text || !hasChinese(text)) return text;
    const trimmed = String(text).replace(/\s+/g, ' ').trim();
    if (!trimmed) return text;
    let countMatch = trimmed.match(/^(\d+) 条$/);
    if (countMatch) return countMatch[1] + (countMatch[1] === '1' ? ' item' : ' items');
    countMatch = trimmed.match(/^(\d+) 人$/);
    if (countMatch) return countMatch[1] + ' people';
    countMatch = trimmed.match(/^(\d+) 个$/);
    if (countMatch) return countMatch[1] + ' units';
    if (Object.prototype.hasOwnProperty.call(DATA.exact, trimmed)) return DATA.exact[trimmed];
    let playerMatch = trimmed.match(/^由 P(\d+) 控制$/);
    if (playerMatch) return 'Controlled by P' + playerMatch[1];
    playerMatch = trimmed.match(/^事件卡「(.+?)」已使用。$/);
    if (playerMatch) return 'Event card “' + playerMatch[1] + '” used.';
    countMatch = trimmed.match(/^当前充电桩 (\d+) 个；充电桩已作为可编辑地形，可用地形刷放置或移除。工程车可耗费 1 个行动修建或破拆。$/);
    if (countMatch) return 'Chargers: ' + countMatch[1] + '. Chargers are now editable terrain; paint or erase them with the terrain brush. The engineer vehicle can build or demolish one in 1 action.';
    countMatch = trimmed.match(/^工人部署区 (\d+) 格；警察部署区 (\d+) 格。当前为(自动|自定义)部署区。$/);
    if (countMatch) return 'Worker deployment zone: ' + countMatch[1] + ' hexes; Police deployment zone: ' + countMatch[2] + ' hexes. Currently ' + (countMatch[3] === '自动' ? 'automatic' : 'custom') + '.';
    countMatch = trimmed.match(/^部署区容量：工人 (\d+) \/ (\d+)，警察 (\d+) \/ (\d+)。$/);
    if (countMatch) return 'Deployment capacity: Workers ' + countMatch[1] + ' / ' + countMatch[2] + ', Police ' + countMatch[3] + ' / ' + countMatch[4] + '.';
    const log = translateLogText(trimmed);
    if (log) return log;
    let result = text;
    for (let i = 0; i < DATA.phrases.length; i++) {
      const pair = DATA.phrases[i];
      if (pair.zh.length < 2) continue;
      if (result.indexOf(pair.zh) >= 0) result = result.split(pair.zh).join(pair.en);
    }
    return result;
  }

  function shouldSkipElement(element) {
    if (!element || element.nodeType !== 1) return false;
    if (SKIP_TAGS[element.tagName]) return true;
    if (element.hasAttribute && element.hasAttribute('data-no-i18n')) return true;
    return false;
  }

  function translateTextNode(node) {
    if (!node || node.nodeType !== 3) return;
    const parent = node.parentNode;
    if (parent && parent.nodeType === 1 && shouldSkipElement(parent)) return;
    const value = node.nodeValue;
    if (!value || !hasChinese(value)) return;
    const leading = value.match(/^\s*/)[0];
    const trailing = value.match(/\s*$/)[0];
    const core = value.slice(leading.length, value.length - trailing.length);
    if (!core) return;
    const translated = translateText(core);
    if (!translated || translated === core) return;
    const next = leading + translated + trailing;
    if (next === value) return;
    originalText.set(node, { zh: value, en: next });
    node.nodeValue = next;
  }

  function translateAttrs(element) {
    if (!element || element.nodeType !== 1 || shouldSkipElement(element)) return;
    if (element.closest && element.closest('[data-no-i18n]')) return;
    let map = originalAttrs.get(element);
    for (let i = 0; i < ATTRS.length; i++) {
      const name = ATTRS[i];
      const value = element.getAttribute(name);
      if (!value || !hasChinese(value)) continue;
      const translated = translateText(value);
      if (!translated || translated === value) continue;
      if (!map) { map = {}; originalAttrs.set(element, map); }
      map[name] = { zh: value, en: translated };
      element.setAttribute(name, translated);
    }
  }

  function walkElement(element) {
    if (!element || element.nodeType !== 1 || shouldSkipElement(element)) return;
    translateAttrs(element);
    for (let child = element.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 3) translateTextNode(child);
      else if (child.nodeType === 1) walkElement(child);
    }
  }

  function walkRestore(element) {
    if (!element) return;
    if (element.nodeType === 3) {
      const data = originalText.get(element);
      if (data && element.nodeValue === data.en) element.nodeValue = data.zh;
      return;
    }
    if (element.nodeType !== 1) return;
    for (let child = element.firstChild; child; child = child.nextSibling) walkRestore(child);
    const map = originalAttrs.get(element);
    if (map) {
      Object.keys(map).forEach(function (name) {
        const data = map[name];
        if (element.getAttribute(name) === data.en) element.setAttribute(name, data.zh);
      });
    }
  }

  function applyDom(root) {
    if (language !== 'en') return;
    walkElement(root || document.body);
  }

  function restoreDom(root) {
    walkRestore(root || document.body);
  }

  function startObserver() {
    if (observer || !document.body || typeof MutationObserver === 'undefined') return;
    observer = new MutationObserver(function (mutations) {
      if (language !== 'en' || applying) return;
      applying = true;
      try {
        mutations.forEach(function (mutation) {
          if (mutation.type === 'characterData') translateTextNode(mutation.target);
          else if (mutation.type === 'attributes') translateAttrs(mutation.target);
          else if (mutation.type === 'childList') {
            mutation.addedNodes.forEach(function (node) {
              if (node.nodeType === 3) translateTextNode(node);
              else if (node.nodeType === 1) walkElement(node);
            });
          }
        });
      } finally {
        applying = false;
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function notify() {
    listeners.slice().forEach(function (fn) {
      try { fn(language); } catch (e) {}
    });
  }

  function updateDocumentLanguage() {
    document.documentElement.lang = language === 'en' ? 'en' : 'zh-CN';
    document.title = language === 'en'
      ? 'Factory Standoff Simulator · Hex Wargame Prototype'
      : '工厂对峙模拟器 · 六边形兵棋原型';
  }

  function setLanguage(next) {
    next = SUPPORTED.indexOf(next) >= 0 ? next : 'zh';
    if (next === language) {
      updateDocumentLanguage();
      return;
    }
    stopObserver();
    if (next === 'zh') {
      language = 'zh';
      restoreDom();
      updateDocumentLanguage();
      notify();
    } else {
      language = 'en';
      updateDocumentLanguage();
      notify();
      applyDom();
    }
    try { window.localStorage.setItem(STORAGE_KEY, language); } catch (e) {}
    startObserver();
  }

  function init() {
    updateDocumentLanguage();
    if (language === 'en') applyDom();
    startObserver();
  }

  window.FactoryI18n = {
    getLanguage: function () { return language; },
    setLanguage: setLanguage,
    t: translateText,
    translateText: translateText,
    translateUnitName: translateUnitName,
    translateLogText: translateLogText,
    applyDom: applyDom,
    restoreDom: restoreDom,
    onChange: function (fn) {
      if (typeof fn === 'function') listeners.push(fn);
    }
  };

  init();
})();
