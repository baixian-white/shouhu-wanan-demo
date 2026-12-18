export const plots = [
  {
    id: 'civic',
    x: 0,
    z: 0,
    h: 10,
    name: '政务服务中心',
    chapter: '第五幕',
    title: '数字为民',
    phase: '使命担当',
    term: '第11章 · 重点实演',
    summary: '政务“一网通办”医保线上办理出现异常。市民看到了他人的记录，是否发生越权？本中心即将停止发号，怎样为急需就医结算的市民保留安全的备案通道？',
  },
  {
    id: 'security',
    x: -30,
    z: -26,
    h: 18,
    name: '数字安全保障中心',
    chapter: '第一幕',
    title: '初入皖安',
    phase: '职业启蒙',
    term: '第1—2章 · 隔离实验与书面授权',
    summary:
      '搭建隔离实验环境，对照书面授权划定对象、时段和操作边界。委托不清时先停下核实，守住法治红线。',
  },
  {
    id: 'university',
    x: -60,
    z: 0,
    h: 12,
    name: '皖安大学',
    chapter: '第二幕',
    title: '无声的边界',
    phase: '职业启蒙',
    term: '第3—4章 · 校园通信保护',
    summary:
      '排查校园网络暴露面与明文嗅探风险。如何在不查看师生通信内容的前提下核实风险，守住个人隐私与通信秘密？',
  },
  {
    id: 'hospital',
    x: 30,
    z: -26,
    h: 11,
    name: '皖安智慧医院',
    chapter: '第三幕',
    title: '生命的托付',
    phase: '职业历练',
    term: '第5—6章 · 边界防护与服务连续',
    summary: '医院网络遭遇协议攻击与拥塞。部署边界防护，优先保障急诊、挂号与结算通道，让患者的就医服务不断档。',
  },
  {
    id: 'ev',
    x: -30,
    z: 56,
    h: 6,
    name: '新能源汽车产业园',
    chapter: '第四幕',
    title: '智造的底线',
    phase: '职业历练',
    term: '第7—10章 · 系统加固与软件审查',
    summary: '为新能源车企加固系统，排查恶意代码并开展软件漏洞审查。交付前验证修复与恢复能力，守住质量红线，保障本地自主运维。',
  },
  {
    id: 'ai',
    x: 60,
    z: 0,
    h: 10,
    name: '人工智能产业园',
    chapter: '第六幕',
    title: '智启未来',
    phase: '使命担当',
    term: '第12章及综合实践 · 大模型安全治理',
    summary:
      '“皖知”明早面向公众开放。公测中，科普问答把合肥“人造太阳”的实验纪录写成了供电时长，监测中心又发现一条违规响应。如何拦住风险，又让孩子问得到科学答案？',
  },
] as const
export type Site = (typeof plots)[number]
export type SiteId = Site['id']
export const river = (x: number) => 28 - 2.4 * Math.sin(x / 19) + 1.4 * Math.cos(x / 11)
export const shore = (x: number) => 7.7 + 0.65 * Math.cos(x / 8)
export const crossesRiver = (x: number) => (x - 15) % 60 === 0
export const actOrder: SiteId[] = ['security', 'university', 'hospital', 'ev', 'civic', 'ai']

type Mark = { id: string; x: number; y: number; width: number }
export function visibleLabels(labels: Mark[], width: number, height: number) {
  const shown: Mark[] = []
  const priority = (id: string) => Number(id === 'civic' || id === 'ai')
  for (const p of [...labels].sort((a, b) => priority(b.id) - priority(a.id))) {
    const half = p.width / 2 + 5
    if (p.x < half || p.x + half > width || p.y < 27 || p.y > height - 42) continue
    if (shown.some((q) => Math.abs(q.x - p.x) < half + q.width / 2 && Math.abs(q.y - p.y) < 53)) continue
    shown.push(p)
  }
  return shown.map((p) => p.id)
}
