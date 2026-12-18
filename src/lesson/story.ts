import { familyRequest } from './voices.ts'
import { citizenQuestion } from './querySnapshot.ts'
import type { Lesson } from './index.ts'

export const events = [
  {
    time: '17:30',
    phase: '溯源',
    title: '医保查询异常告警',
    source: '市民甲 · M01 现场反馈',
    body: citizenQuestion,
    note: '一网通办平台发出跨参保人告警。实际返回了哪些记录？影响范围有多大？',
  },
  {
    time: '17:40',
    phase: '抉择',
    title: '暂停查询，还是暂停全部线上办理？',
    source: '患者家属 · 请在 17:45 前回电',
    body: familyRequest,
    note: '17:50 交班前只能核验一条通道，结果出来就回电。',
  },
  {
    time: '17:50',
    phase: '践行',
    title: '政务大厅人工窗口已关闭',
    source: '患者家属 · 急诊备案 M04',
    body: '“陪爸做完检查了。17:28 提交的备案还显示‘已提交、待核验’。这就算受理了吗？”',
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
    normal: '市民甲查询自己的参保进度，登录人 M01 只应看到 F01。',
    observed: 'Q17 登录人 M01，脱敏页面出现 F01 和 F02 两行。只看快照，无法判断第二行来自哪里。',
    badge: '页面显示 2 条',
  },
  {
    title: '应用服务',
    duty: '核对身份、用途与授权',
    normal: '本次登录身份是市民甲，服务端只应返回甲本人的参保进度。',
    observed: 'Q17 服务回传清单包含 F01 和 F02。前台显示的两行都来自这次回传。',
    badge: '回传 F01、F02',
  },
  {
    title: '数据存储',
    duty: '核对参保记录归属',
    normal: '仅核对记录编号和参保人代号，无需查看诊疗详情。',
    observed: 'F01 属于市民甲 M01，F02 属于市民乙 M02。乙未授权甲代查，F02 不在本次授权范围内。',
    badge: 'F01 属甲 · F02 属乙',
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
  pending: { title: '正在办理', next: '核对受理簿，确认 M04 是否已取得受理号。' },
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
  return 'SQL 注入与服务端鉴权缺陷。输入改变了查询含义，服务端未校验记录归属，越权返回市民乙的记录 F02。须同时落实参数化查询和服务端权限隔离。'
}
