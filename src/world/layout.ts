export const plots = [
  {
    id: 'civic',
    x: 0,
    z: 0,
    h: 10,
    name: '政务服务中心',
    title: '数字为民',
    term: '第11章 · 重点实演',
    summary: '政务“一网通办”医保线上办理出现异常。市民看到了他人的记录，是否发生越权？本中心即将停止发号，怎样为急需就医结算的市民保留安全的备案通道？',
  },
  {
    id: 'security',
    x: -30,
    z: -26,
    h: 18,
    name: '数字安全保障中心',
    title: '初入皖安',
    term: '第1—2章 · 书面授权与核查边界',
    summary:
      '预约平台明早放号，委托书只写了隔离副本。面对加急来电，怎样核实书面授权的对象和时段，守住法治红线？',
  },
  {
    id: 'university',
    x: -60,
    z: 0,
    h: 12,
    name: '皖安大学',
    title: '无声的边界',
    term: '第3—4章 · 校园公示与通信保护',
    summary:
      '助学金公示删掉了姓名，小周却仍被认出。核查公示字段组合、校园网络暴露面和明文嗅探风险，兼顾公开监督、个人隐私与通信秘密。',
  },
  {
    id: 'hospital',
    x: 30,
    z: -26,
    h: 11,
    name: '皖安智慧医院',
    title: '生命的托付',
    term: '第5—6章、第9章 · 就医服务连续',
    summary: '协议攻击与拥塞让报告回传超时，病历终端锁屏又威胁影像服务。怎样用边界防护、离线备份与人工交接保障就医？',
  },
  {
    id: 'ev',
    x: -30,
    z: 56,
    h: 6,
    name: '新能源汽车产业园',
    title: '智造的底线',
    term: '第7—8章、第10章 · 系统加固与软件审查',
    summary: '从工控站蓝屏到 500 台出口车复检，系统加固、恶意代码排查与软件漏洞审查都关系交付质量。如何守住质量红线，保障本地自主运维？',
  },
  {
    id: 'ai',
    x: 60,
    z: 0,
    h: 10,
    name: '人工智能产业园',
    title: '智启未来',
    term: '第12章及综合实践 · 大模型安全治理',
    summary:
      '“皖知”把“人造太阳”的实验运行说成了家庭供电，开放版又放行了违规响应。科技馆核查安安的科学答案，评测中心复核小苏的正常提问为何被拒。',
  },
] as const
export type Site = (typeof plots)[number]
export type SiteId = Site['id']
export const river = (x: number) => 28 - 2.4 * Math.sin(x / 19) + 1.4 * Math.cos(x / 11)
export const shore = (x: number) => 7.7 + 0.65 * Math.cos(x / 8)
export const crossesRiver = (x: number) => (x - 15) % 60 === 0
export const actOrder: SiteId[] = ['security', 'university', 'hospital', 'ev', 'civic', 'ai']

type Mark = { id: string; x: number; y: number; width: number; current?: boolean }
export function visibleLabels(labels: Mark[], width: number, height: number) {
  const shown: Mark[] = []
  const priority = (mark: Mark) => Number(mark.current ?? (mark.id === 'civic' || mark.id === 'ai'))
  for (const p of [...labels].sort((a, b) => priority(b) - priority(a))) {
    const half = p.width / 2 + 5
    if (p.x < half || p.x + half > width || p.y < 27 || p.y > height - 42) continue
    if (shown.some((q) => Math.abs(q.x - p.x) < half + q.width / 2 && Math.abs(q.y - p.y) < (width <= 740 ? 43 : 53))) continue
    shown.push(p)
  }
  return shown.map((p) => p.id)
}
