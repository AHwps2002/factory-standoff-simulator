(function () {
  'use strict';

  window.FactoryStoryData = {
  "title": "欠薪与罢工",
  "intro": "厂主以订单减少为由扣发工资。工人代表去申请法律援助，却被要求先证明劳动关系；他们又去了劳动仲裁和街道办，得到的答复都是“再等等”。于是，工厂工人决定用罢工争取权益。",
  "chapters": [
    {
      "id": "early",
      "title": "第一章 · 欠薪与碰壁",
      "summary": "没有信息员，警方也没有水炮车和工程车。只要组织者没有被全部抓捕，回合结束时的结果就总是僵局。",
      "quote": {
        "zh": "法律若只在围栏外生效，它就只是另一道路障。",
        "en": "If the law only applies outside the fence, it is just another barricade.",
        "sourceZh": "《厂区通讯》评论",
        "sourceEn": "Factory Dispatch, commentary"
      },
      "story": [
        "厂主以订单减少为由扣发工资。工人代表拿着考勤表和工资条去申请法律援助，却被要求先证明劳动关系。",
        "《厂区通讯》写道：“法律若只在围栏外生效，它就只是另一道路障。”当法律援助的门一次次关上，工人决定把路障立在厂门口。",
        "没有信息员，警方也没有水炮车和工程车。只要组织者没有被全部抓捕，回合结束时的结果就是僵局。"
      ]
    },
    {
      "id": "mid",
      "title": "第二章 · 清场",
      "summary": "警方增设了工程车和水炮车，几个厂区的罢工被逐个清场。你站在警方一边，负责抓捕组织者。",
      "quote": {
        "zh": "制服的分量，在于它站在谁的前面。",
        "en": "The weight of a uniform lies in whom it stands in front of.",
        "sourceZh": "巡警值勤手册·边注",
        "sourceEn": "Patrol Officer's Field Manual, marginal note"
      },
      "story": [
        "警方增设了工程车和水炮车。工程车撞开路障，水炮车压住人群，几个厂区的罢工被逐个清场。",
        "《巡警值勤手册》的边注写着：“制服的分量，在于它站在谁的前面。”当制服站到工人面前，清场变成了另一种秩序。",
        "工人没有信息员。你站在警方一边，负责抓捕组织者。"
      ]
    },
    {
      "id": "late",
      "title": "第三章 · 舆论与无人机",
      "summary": "信息员把消息传出厂外，工人开始对警方施加舆论压力；警方则获得无人机，用来搜寻隐匿在树林和楼房中的工人。",
      "quote": {
        "zh": "秩序不是让所有人沉默，而是让每一种声音都能被听见。",
        "en": "Order is not making everyone silent; it is making every voice heard.",
        "sourceZh": "《哈兰工人报》创刊号社论",
        "sourceEn": "Harlan Workers' Gazette, inaugural editorial"
      },
      "story": [
        "信息员加入，把厂区里的消息带出厂外。舆论压力开始向警方回流；警方则让无人机升空，搜寻隐匿在树林和楼房中的工人。",
        "《哈兰工人报》创刊号写道：“秩序不是让所有人沉默，而是让每一种声音都能被听见。”但在中等纵深的厂区里，声音和无人机同时升高。",
        "双方互有胜负。你这一关操控的阵营，决定了这场拉锯从哪一边开始。"
      ]
    },
    {
      "id": "final",
      "title": "终章 · 最后一栋楼",
      "summary": "后期的故事都发生在有中等纵深的厂区。双方互有胜负，直到最后一栋楼里的喊话结束。",
      "quote": {
        "zh": "权力需要边界，诉求需要出口。",
        "en": "Power needs limits; grievances need an exit.",
        "sourceZh": "独立观察员报告",
        "sourceEn": "Independent observer report"
      },
      "story": [
        "最后一栋楼还亮着灯。信息员在楼里，无人机在楼外，工人和警察都没有离开。",
        "独立观察员报告写道：“权力需要边界，诉求需要出口。”但在这栋楼里，边界是楼梯，出口被双方堵住。",
        "最后，双方隔着楼梯互相喊话。厂主始终没有出现，欠薪的账本也不在现场。"
      ]
    }
  ],
  "missions": [
    {
      "id": "early-1",
      "chapter": "early",
      "title": "一月的工资",
      "description": "春节前，厂主宣布“订单减少”，一月份工资只发一半。工人代表第一次走进法律援助中心。",
      "objective": "保护组织者。只要还有组织者未被抓捕，回合结束就是僵局。",
      "playerSide": "workers",
      "mapId": "compact-7x6",
      "deployment": false,
      "unitCounts": {
        "workers": {
          "worker": 5,
          "organizer": 2,
          "info": 0
        },
        "police": {
          "officer": 7,
          "water": 0,
          "jammer": 0,
          "engineer": 0,
          "drone": 0
        }
      },
      "initialPositions": {
        "workers": [
          {
            "type": "organizer",
            "r": 1,
            "c": 1
          },
          {
            "type": "organizer",
            "r": 1,
            "c": 5
          },
          {
            "type": "worker",
            "r": 2,
            "c": 1
          },
          {
            "type": "worker",
            "r": 2,
            "c": 2
          },
          {
            "type": "worker",
            "r": 2,
            "c": 3
          },
          {
            "type": "worker",
            "r": 2,
            "c": 4
          },
          {
            "type": "worker",
            "r": 2,
            "c": 5
          }
        ],
        "police": [
          {
            "type": "officer",
            "r": 4,
            "c": 1
          },
          {
            "type": "officer",
            "r": 4,
            "c": 2
          },
          {
            "type": "officer",
            "r": 4,
            "c": 3
          },
          {
            "type": "officer",
            "r": 4,
            "c": 4
          },
          {
            "type": "officer",
            "r": 5,
            "c": 2
          },
          {
            "type": "officer",
            "r": 5,
            "c": 3
          },
          {
            "type": "officer",
            "r": 5,
            "c": 4
          }
        ]
      },
      "success": [
        "compromise"
      ],
      "intro": "没有信息员，警方也没有水炮车和工程车。只要组织者还在，罢工就还没有结束。",
      "outro": "回合结束，双方都没有退让。没有信息员把消息传出去，也没有水炮车和工程车把路彻底撞开。工厂暂时僵住。"
    },
    {
      "id": "early-2",
      "chapter": "early",
      "title": "法律援助",
      "description": "工人代表拿着考勤表和工资条去申请法律援助，被告知“先去证明劳动关系”。窗口里的答复很客气，门却始终没有打开。",
      "objective": "保护组织者。只要还有组织者未被抓捕，回合结束就是僵局。",
      "playerSide": "workers",
      "mapId": "standard-9x8",
      "deployment": false,
      "unitCounts": {
        "workers": {
          "worker": 6,
          "organizer": 2,
          "info": 0
        },
        "police": {
          "officer": 8,
          "water": 0,
          "jammer": 0,
          "engineer": 0,
          "drone": 0
        }
      },
      "initialPositions": {
        "workers": [
          {
            "type": "organizer",
            "r": 2,
            "c": 1
          },
          {
            "type": "organizer",
            "r": 2,
            "c": 7
          },
          {
            "type": "worker",
            "r": 3,
            "c": 1
          },
          {
            "type": "worker",
            "r": 3,
            "c": 2
          },
          {
            "type": "worker",
            "r": 3,
            "c": 3
          },
          {
            "type": "worker",
            "r": 3,
            "c": 4
          },
          {
            "type": "worker",
            "r": 3,
            "c": 5
          },
          {
            "type": "worker",
            "r": 3,
            "c": 6
          }
        ],
        "police": [
          {
            "type": "officer",
            "r": 5,
            "c": 2
          },
          {
            "type": "officer",
            "r": 5,
            "c": 3
          },
          {
            "type": "officer",
            "r": 5,
            "c": 4
          },
          {
            "type": "officer",
            "r": 5,
            "c": 5
          },
          {
            "type": "officer",
            "r": 5,
            "c": 6
          },
          {
            "type": "officer",
            "r": 5,
            "c": 7
          },
          {
            "type": "officer",
            "r": 6,
            "c": 2
          },
          {
            "type": "officer",
            "r": 6,
            "c": 6
          }
        ]
      },
      "success": [
        "compromise"
      ],
      "intro": "法律援助没有结果，工人只能回到厂区。没有信息员，外面的舆论还听不到他们的声音。",
      "outro": "组织者没有被全部带走，警方也没能恢复生产。双方在围栏两侧僵持，欠薪的账本仍然锁在办公室里。"
    },
    {
      "id": "early-3",
      "chapter": "early",
      "title": "第一次罢工",
      "description": "工人把厂门堵住，要求厂主当面答复。警方只带着警员到场，没有水炮车，也没有工程车。",
      "objective": "保护组织者。只要还有组织者未被抓捕，回合结束就是僵局。",
      "playerSide": "workers",
      "mapId": "twin-courtyard",
      "deployment": false,
      "unitCounts": {
        "workers": {
          "worker": 6,
          "organizer": 2,
          "info": 0
        },
        "police": {
          "officer": 7,
          "water": 0,
          "jammer": 0,
          "engineer": 0,
          "drone": 0
        }
      },
      "initialPositions": {
        "workers": [
          {
            "type": "organizer",
            "r": 2,
            "c": 1
          },
          {
            "type": "organizer",
            "r": 2,
            "c": 7
          },
          {
            "type": "worker",
            "r": 5,
            "c": 1
          },
          {
            "type": "worker",
            "r": 5,
            "c": 2
          },
          {
            "type": "worker",
            "r": 5,
            "c": 3
          },
          {
            "type": "worker",
            "r": 5,
            "c": 4
          },
          {
            "type": "worker",
            "r": 5,
            "c": 5
          },
          {
            "type": "worker",
            "r": 5,
            "c": 6
          }
        ],
        "police": [
          {
            "type": "officer",
            "r": 7,
            "c": 1
          },
          {
            "type": "officer",
            "r": 7,
            "c": 3
          },
          {
            "type": "officer",
            "r": 7,
            "c": 5
          },
          {
            "type": "officer",
            "r": 7,
            "c": 7
          },
          {
            "type": "officer",
            "r": 8,
            "c": 2
          },
          {
            "type": "officer",
            "r": 8,
            "c": 5
          },
          {
            "type": "officer",
            "r": 8,
            "c": 7
          }
        ]
      },
      "success": [
        "compromise"
      ],
      "intro": "第一次罢工没有扩音器，也没有媒体。只要组织者还在，警方就无法宣布罢工结束。",
      "outro": "第一次罢工以僵局收场。工人没有拿到工资，但组织者也没有被全部抓捕。厂主开始联系其他厂区。"
    },
    {
      "id": "mid-1",
      "chapter": "mid",
      "title": "清场",
      "description": "警方调来工程车和水炮车。路障被撞开，水柱压住人群，罢工者第一次感到清场的速度。",
      "objective": "作为警方，抓捕全部组织者，完成清场。",
      "playerSide": "police",
      "mapId": "deep-warehouse",
      "deployment": false,
      "unitCounts": {
        "workers": {
          "worker": 7,
          "organizer": 2,
          "info": 0
        },
        "police": {
          "officer": 8,
          "water": 1,
          "jammer": 1,
          "engineer": 1,
          "drone": 0
        }
      },
      "initialPositions": {
        "workers": [
          {
            "type": "organizer",
            "r": 2,
            "c": 1
          },
          {
            "type": "organizer",
            "r": 2,
            "c": 8
          },
          {
            "type": "worker",
            "r": 6,
            "c": 2
          },
          {
            "type": "worker",
            "r": 6,
            "c": 3
          },
          {
            "type": "worker",
            "r": 6,
            "c": 4
          },
          {
            "type": "worker",
            "r": 6,
            "c": 5
          },
          {
            "type": "worker",
            "r": 6,
            "c": 6
          },
          {
            "type": "worker",
            "r": 5,
            "c": 2
          },
          {
            "type": "worker",
            "r": 5,
            "c": 3
          }
        ],
        "police": [
          {
            "type": "officer",
            "r": 8,
            "c": 2
          },
          {
            "type": "officer",
            "r": 8,
            "c": 3
          },
          {
            "type": "officer",
            "r": 8,
            "c": 4
          },
          {
            "type": "officer",
            "r": 8,
            "c": 5
          },
          {
            "type": "officer",
            "r": 8,
            "c": 6
          },
          {
            "type": "officer",
            "r": 8,
            "c": 7
          },
          {
            "type": "officer",
            "r": 8,
            "c": 8
          },
          {
            "type": "officer",
            "r": 8,
            "c": 9
          },
          {
            "type": "water",
            "r": 9,
            "c": 3
          },
          {
            "type": "engineer",
            "r": 9,
            "c": 6
          },
          {
            "type": "jammer",
            "r": 9,
            "c": 8
          }
        ]
      },
      "success": [
        "police_win"
      ],
      "intro": "你是警方指挥官。工人没有信息员，但组织者仍然在厂房里串联。抓不到组织者，清场就只是把人群赶来赶去。",
      "outro": "工程车撞开了仓库通道，水炮车压住了最后一排工人。组织者被逐个带走，厂区的生产暂时恢复。"
    },
    {
      "id": "mid-2",
      "chapter": "mid",
      "title": "几个厂区",
      "description": "同样的清场在几个厂区重复。厂房、楼房和树林成为工人最后的掩体，警方则继续向里推进。",
      "objective": "作为警方，抓捕全部组织者，结束这次罢工。",
      "playerSide": "police",
      "mapId": "hillside-depot",
      "deployment": false,
      "unitCounts": {
        "workers": {
          "worker": 7,
          "organizer": 2,
          "info": 0
        },
        "police": {
          "officer": 8,
          "water": 1,
          "jammer": 1,
          "engineer": 1,
          "drone": 0
        }
      },
      "initialPositions": {
        "workers": [
          {
            "type": "organizer",
            "r": 2,
            "c": 1
          },
          {
            "type": "organizer",
            "r": 2,
            "c": 9
          },
          {
            "type": "worker",
            "r": 5,
            "c": 2
          },
          {
            "type": "worker",
            "r": 5,
            "c": 3
          },
          {
            "type": "worker",
            "r": 5,
            "c": 5
          },
          {
            "type": "worker",
            "r": 5,
            "c": 6
          },
          {
            "type": "worker",
            "r": 4,
            "c": 2
          },
          {
            "type": "worker",
            "r": 4,
            "c": 3
          },
          {
            "type": "worker",
            "r": 4,
            "c": 4
          }
        ],
        "police": [
          {
            "type": "officer",
            "r": 7,
            "c": 2
          },
          {
            "type": "officer",
            "r": 7,
            "c": 3
          },
          {
            "type": "officer",
            "r": 7,
            "c": 4
          },
          {
            "type": "officer",
            "r": 7,
            "c": 5
          },
          {
            "type": "officer",
            "r": 7,
            "c": 6
          },
          {
            "type": "officer",
            "r": 7,
            "c": 7
          },
          {
            "type": "officer",
            "r": 7,
            "c": 8
          },
          {
            "type": "officer",
            "r": 7,
            "c": 9
          },
          {
            "type": "water",
            "r": 8,
            "c": 2
          },
          {
            "type": "engineer",
            "r": 8,
            "c": 6
          },
          {
            "type": "jammer",
            "r": 8,
            "c": 8
          }
        ]
      },
      "success": [
        "police_win"
      ],
      "intro": "几个厂区的罢工互相呼应。你必须在他们重新串联之前，把组织者抓出来。",
      "outro": "清场完成。厂区的工人被驱散，组织者被带走，但厂主仍然没有结清工资。"
    },
    {
      "id": "late-1",
      "chapter": "late",
      "title": "信息员",
      "description": "信息员加入罢工。他们不再只是守住厂房，而是把消息带出厂区，让舆论压力一点点累积。",
      "objective": "作为工人，保护信息员，让舆论压力达到上限。",
      "playerSide": "workers",
      "mapId": "medium-depth",
      "deployment": false,
      "unitCounts": {
        "workers": {
          "worker": 8,
          "organizer": 2,
          "info": 2
        },
        "police": {
          "officer": 10,
          "water": 1,
          "jammer": 1,
          "engineer": 1,
          "drone": 0
        }
      },
      "initialPositions": {
        "workers": [
          {
            "type": "organizer",
            "r": 2,
            "c": 1
          },
          {
            "type": "organizer",
            "r": 2,
            "c": 7
          },
          {
            "type": "info",
            "r": 5,
            "c": 1
          },
          {
            "type": "info",
            "r": 5,
            "c": 6
          },
          {
            "type": "worker",
            "r": 7,
            "c": 2
          },
          {
            "type": "worker",
            "r": 7,
            "c": 1
          },
          {
            "type": "worker",
            "r": 7,
            "c": 5
          },
          {
            "type": "worker",
            "r": 7,
            "c": 6
          },
          {
            "type": "worker",
            "r": 6,
            "c": 2
          },
          {
            "type": "worker",
            "r": 6,
            "c": 6
          },
          {
            "type": "worker",
            "r": 4,
            "c": 2
          },
          {
            "type": "worker",
            "r": 4,
            "c": 3
          }
        ],
        "police": [
          {
            "type": "officer",
            "r": 9,
            "c": 2
          },
          {
            "type": "officer",
            "r": 9,
            "c": 3
          },
          {
            "type": "officer",
            "r": 9,
            "c": 4
          },
          {
            "type": "officer",
            "r": 9,
            "c": 5
          },
          {
            "type": "officer",
            "r": 9,
            "c": 6
          },
          {
            "type": "officer",
            "r": 9,
            "c": 7
          },
          {
            "type": "officer",
            "r": 9,
            "c": 8
          },
          {
            "type": "officer",
            "r": 9,
            "c": 1
          },
          {
            "type": "officer",
            "r": 10,
            "c": 2
          },
          {
            "type": "officer",
            "r": 10,
            "c": 6
          },
          {
            "type": "water",
            "r": 11,
            "c": 3
          },
          {
            "type": "engineer",
            "r": 11,
            "c": 5
          },
          {
            "type": "jammer",
            "r": 11,
            "c": 7
          }
        ]
      },
      "success": [
        "workers_win"
      ],
      "intro": "这是有中等纵深的厂区。信息员能把消息传出去，但警方仍可以用屏蔽车压制他们。",
      "outro": "信息员把厂区里的消息传了出去。舆论压力开始反转，警方第一次被迫停下清场。"
    },
    {
      "id": "late-2",
      "chapter": "late",
      "title": "无人机",
      "description": "警方获得无人机。树林、灌木和楼房不再能完全藏住工人，清场重新开始。",
      "objective": "作为警方，抓捕组织者，阻止工人把舆论压力推满。",
      "playerSide": "police",
      "mapId": "medium-depth",
      "deployment": false,
      "unitCounts": {
        "workers": {
          "worker": 8,
          "organizer": 2,
          "info": 2
        },
        "police": {
          "officer": 10,
          "water": 1,
          "jammer": 1,
          "engineer": 1,
          "drone": 1
        }
      },
      "initialPositions": {
        "workers": [
          {
            "type": "organizer",
            "r": 2,
            "c": 1
          },
          {
            "type": "organizer",
            "r": 2,
            "c": 7
          },
          {
            "type": "info",
            "r": 5,
            "c": 1
          },
          {
            "type": "info",
            "r": 5,
            "c": 6
          },
          {
            "type": "worker",
            "r": 7,
            "c": 2
          },
          {
            "type": "worker",
            "r": 7,
            "c": 1
          },
          {
            "type": "worker",
            "r": 7,
            "c": 5
          },
          {
            "type": "worker",
            "r": 7,
            "c": 6
          },
          {
            "type": "worker",
            "r": 6,
            "c": 2
          },
          {
            "type": "worker",
            "r": 6,
            "c": 6
          },
          {
            "type": "worker",
            "r": 4,
            "c": 2
          },
          {
            "type": "worker",
            "r": 4,
            "c": 3
          }
        ],
        "police": [
          {
            "type": "officer",
            "r": 9,
            "c": 2
          },
          {
            "type": "officer",
            "r": 9,
            "c": 3
          },
          {
            "type": "officer",
            "r": 9,
            "c": 4
          },
          {
            "type": "officer",
            "r": 9,
            "c": 5
          },
          {
            "type": "officer",
            "r": 9,
            "c": 6
          },
          {
            "type": "officer",
            "r": 9,
            "c": 7
          },
          {
            "type": "officer",
            "r": 9,
            "c": 8
          },
          {
            "type": "officer",
            "r": 9,
            "c": 1
          },
          {
            "type": "officer",
            "r": 10,
            "c": 2
          },
          {
            "type": "officer",
            "r": 10,
            "c": 6
          },
          {
            "type": "water",
            "r": 11,
            "c": 3
          },
          {
            "type": "engineer",
            "r": 11,
            "c": 5
          },
          {
            "type": "jammer",
            "r": 11,
            "c": 7
          },
          {
            "type": "drone",
            "r": 10,
            "c": 5
          }
        ]
      },
      "success": [
        "police_win"
      ],
      "intro": "无人机升空，树林和楼房里的工人不再完全隐蔽。你必须在舆论压力达到上限前抓住组织者。",
      "outro": "无人机找到了隐藏在树林里的信息员。清场完成，但厂区外的议论并没有停止。"
    },
    {
      "id": "final",
      "chapter": "final",
      "title": "最后一栋楼",
      "description": "中等纵深的厂区里，双方互有胜负。最后一栋楼还亮着灯，工人和警察都没有离开。",
      "objective": "在最后一栋楼中坚持到最后。无论胜负，故事都会走向同一个未解决的结局。",
      "playerSide": "workers",
      "mapId": "medium-depth",
      "deployment": false,
      "unitCounts": {
        "workers": {
          "worker": 8,
          "organizer": 2,
          "info": 2
        },
        "police": {
          "officer": 12,
          "water": 2,
          "jammer": 2,
          "engineer": 2,
          "drone": 1
        }
      },
      "initialPositions": {
        "workers": [
          {
            "type": "organizer",
            "r": 2,
            "c": 1
          },
          {
            "type": "organizer",
            "r": 2,
            "c": 7
          },
          {
            "type": "info",
            "r": 5,
            "c": 1
          },
          {
            "type": "info",
            "r": 5,
            "c": 6
          },
          {
            "type": "worker",
            "r": 7,
            "c": 2
          },
          {
            "type": "worker",
            "r": 7,
            "c": 1
          },
          {
            "type": "worker",
            "r": 7,
            "c": 5
          },
          {
            "type": "worker",
            "r": 7,
            "c": 6
          },
          {
            "type": "worker",
            "r": 6,
            "c": 2
          },
          {
            "type": "worker",
            "r": 6,
            "c": 6
          },
          {
            "type": "worker",
            "r": 4,
            "c": 2
          },
          {
            "type": "worker",
            "r": 4,
            "c": 3
          }
        ],
        "police": [
          {
            "type": "officer",
            "r": 9,
            "c": 2
          },
          {
            "type": "officer",
            "r": 9,
            "c": 3
          },
          {
            "type": "officer",
            "r": 9,
            "c": 4
          },
          {
            "type": "officer",
            "r": 9,
            "c": 5
          },
          {
            "type": "officer",
            "r": 9,
            "c": 6
          },
          {
            "type": "officer",
            "r": 9,
            "c": 7
          },
          {
            "type": "officer",
            "r": 9,
            "c": 8
          },
          {
            "type": "officer",
            "r": 9,
            "c": 1
          },
          {
            "type": "officer",
            "r": 10,
            "c": 2
          },
          {
            "type": "officer",
            "r": 10,
            "c": 3
          },
          {
            "type": "officer",
            "r": 10,
            "c": 6
          },
          {
            "type": "officer",
            "r": 10,
            "c": 7
          },
          {
            "type": "water",
            "r": 11,
            "c": 2
          },
          {
            "type": "water",
            "r": 11,
            "c": 7
          },
          {
            "type": "engineer",
            "r": 11,
            "c": 3
          },
          {
            "type": "engineer",
            "r": 11,
            "c": 6
          },
          {
            "type": "jammer",
            "r": 12,
            "c": 2
          },
          {
            "type": "jammer",
            "r": 12,
            "c": 7
          },
          {
            "type": "drone",
            "r": 10,
            "c": 5
          }
        ]
      },
      "success": [
        "workers_win",
        "police_win",
        "compromise"
      ],
      "intro": "这是最后一场对峙。信息员在楼里，无人机在楼外，双方都已经没有退路。",
      "outro": "最后一栋楼的灯还亮着。楼上和楼下的人开始互相喊话。"
    }
  ],
  "ending": {
    "title": "最后一栋楼",
    "kicker": "EPILOGUE",
    "lines": [
      "最后一栋楼里，工人和警察隔着楼梯互相喊话。",
      "“把欠的工资结清！”",
      "“先停止破坏，跟我们回去！”",
      "“我们去过法律援助，没人愿意听！”",
      "“我们接到的命令是恢复秩序！”",
      "双方都没有退让。厂主始终没有出现，欠薪的账本也不在现场。",
      "罢工暂时平息，问题却回到了原点。"
    ]
  }
};
})();
