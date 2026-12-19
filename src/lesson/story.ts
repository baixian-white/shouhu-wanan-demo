import { familyRequest } from './voices.ts'
import { citizenQuestion } from './querySnapshot.ts'
import type { Lesson } from './index.ts'

export const events = [
  {
    time: '17:30',
    phase: '溯源',
    title: '医保查询异常告警',
    source: '周明 · 现场反馈',
    body: citizenQuestion,
    note: '一网通办平台发出跨参保人告警。实际返回了哪些记录？影响范围有多大？',
  },
  {
    time: '17:40',
    phase: '抉择',
    title: '查询已停，三件申请怎么办？',
    source: '患者家属 · 请在 17:45 前回电',
    body: familyRequest,
    note: '17:50 大厅交班，医院联络席接手，18:00 停止发号。',
  },
  {
    time: '17:50',
    phase: '践行',
    title: '政务大厅人工窗口已关闭',
    source: '陈晓雨 · 患者家属',
    body: '“我爸刚做完检查，让我陪他一起听。我们手上只有 17:28 补交材料的回执，这就算受理了吗？”',
    note: '发号前须核实受理通道。恢复查询前，两项防护都须通过验收。',
  },
  {
    time: '18:00',
    phase: '反思',
    title: '当日受理截止，核对处置结果',
    source: '政务服务中心 · 值班交接',
    body: '受理簿已封存。请核对急诊备案的处置记录，确认由谁跟进回告。',
    note: '查询服务仍暂停。交接时须列明待核影响范围和恢复服务的条件。',
  },
] as const

export const layers = [
  {
    title: '浏览器前台',
    duty: '显示本次查询结果',
    normal: '周明选择“仅本人”，应当只看到自己的记录。',
    observed: '周明本人登录，选择了“仅本人”。屏幕上却出现了周明和陈＊国两个人的记录。',
    badge: '页面显示 2 条',
  },
  {
    title: '应用服务',
    duty: '核对身份、用途与授权',
    normal: '服务端只应返回周明本人的参保进度。',
    observed: '服务端把周明和陈＊国两个人的记录都发给了周明。',
    badge: '回传两人记录',
  },
  {
    title: '数据存储',
    duty: '核对参保记录归属',
    normal: '逐条核对申请人和代查授权。',
    observed: '第一条属于周明，第二条属于陈建国。陈建国没有授权周明代查。',
    badge: '陈先生未授权',
  },
] as const

export const summaryText =
  '本次登录身份未变。输入被当作查询指令的一部分，改变了原定查询的含义。服务端未校验记录归属。其他查询是否受影响仍待核实。'

export const diagnoses = {
  display: '前台显示异常',
  auth: '仅服务端权限隔离失效',
  sql: '仅 SQL 注入',
  both: 'SQL 注入与服务端权限隔离失效',
} as const

export const designs = {
  parameters: '只做参数化查询',
  authorization: '只做服务端权限隔离',
  both: '参数化查询与服务端权限隔离',
} as const

export const scopes = {
  none: '尚未选择',
  denied: '申请完整病历与参保档案，超出委托，未获准',
  limited: '只调阅本次查询的脱敏摘要',
  narrowed: '先申请完整档案，未获准后改用本次脱敏摘要',
} as const

export const verification = {
  query: {
    title: '暂停异常查询',
    condition: '不调用异常查询，独立核验身份和记录归属。',
    cost: '市民暂不能自助查进度。隔离证据失效时，独立受理也必须暂停。',
  },
  all: {
    title: '暂停全部线上办理',
    condition: '医保岗核准席位，专人核对材料、登记时间并回告。',
    cost: '应急处理能力有限，等待时间变长。常规渠道恢复前，须逐笔对账。',
  },
} as const

export const outcomeDetails = {
  pending: { title: '正在办理', next: '核对受理簿，确认陈建国是否已取得受理号。' },
  review: { title: '受理状态待核', next: '保留提交记录，核验通道状态后再决定发号或登记复核。' },
  retained: {
    title: '备案顺序已保留',
    next: '市民无需重复提交。医保窗口须回告后续审核进度，受理号不代表审批通过。',
  },
  relief: {
    title: '未取得有效受理号',
    next: '已登记线下应急复核，由医保窗口核实提交时间并回告。不得倒签时间或承诺已保留备案顺序。',
  },
} as const

export function getFinding(state: Lesson) {
  if (!state.revealed || !state.diagnosis) return null
  return 'SQL 注入与服务端鉴权缺陷。输入改变了查询含义，服务端未校验记录归属，把陈建国的记录越权发给了周明。须同时落实参数化查询和服务端权限隔离。'
}
