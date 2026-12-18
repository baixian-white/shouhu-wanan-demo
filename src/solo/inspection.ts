import { phoneRows } from '../lesson/querySnapshot.ts'
import type { Room } from '../world/scene.ts'

// Each check compares fields from the incident, with one response for the whole comparison.
export const inspections = {
  lobby: {
    task: '对照登录人和查询范围，点选需要核查的记录。',
    rows: [
      ['医保进度查询 · Q17', phoneRows, 1],
    ],
    retry: '市民甲说自己选了「仅本人」。你标出的记录归谁？',
    result: '已标记 F02。接下来要查清系统实际返回了什么、谁有权查看。',
  },
  system: {
    task: '根据原件还原 F02 的去向。点选每一栏，连成一条证据链。',
    rows: [
      ['实际收到 F02 的账号', ['M01', 'M02'], 0],
      ['F02 的登记归属', ['M01', 'M02'], 1],
      ['如果甲要代查乙的记录，谁应授权给谁？', ['M01 给 M02', 'M02 给 M01'], 1],
      ['Q17 发生时，有这样的有效委托吗？', ['无有效委托', '委托有效'], 0],
    ],
    retry: '技术岗请你复核。把回传联上的登录人和登记簿上的记录主人分开看，再检查委托方向。',
    result: 'Q17 仅查本人，M01 却收到了 M02 的 F02。另查登记，乙也未授权甲代查。',
  },
  clinic: {
    task: '家属问「已经受理了吗？」点选受理簿中能核实是否发号的一栏。',
    rows: [
      ['M04 · 17:50 受理簿', ['原提交时间　17:28', '受理号　未填写', '材料状态　齐备'], 1],
    ],
    retry: '家属手上已有提交凭条。哪一栏应该由经办岗在正式受理时填写？',
    result: '17:28 是提交时间。交班时尚未发号。',
  },
  lab: {
    task: '技术岗要分头排查。分别选出能满足这两项要求的措施。',
    rows: [
      ['输入不得改变查询含义', ['归属校验', '参数化查询'], 1],
      ['拦截无权查看的记录', ['归属校验', '参数化查询'], 0],
    ],
    retry: '查看两台设备的说明。哪项约束查询如何执行，哪项决定谁能看记录？',
    result: '参数化查询保持查询含义，归属校验限制访问范围。',
  },
  review: {
    task: '交接演练 · 学校档案室收到三笔代查。对照委托，逐笔决定是否放行。',
    rows: [
      ['09:30　乙代甲查学籍', ['允许', '拒绝'], 0],
      ['09:35　乙代甲查成绩', ['允许', '拒绝'], 1],
      ['10:15　乙代甲查学籍', ['允许', '拒绝'], 1],
    ],
    retry: '档案员请你再核对一次。即使代查人相同，办理事项和委托时段也要同时符合。',
    result: '同一位代查人，也要逐笔核对业务范围和有效时段。',
  },
} as const
export type Inspection = keyof typeof inspections
export function hasInspection(room: Room): room is Inspection {
  return room in inspections
}
export function matches(room: Inspection, marks: number[]) {
  return inspections[room].rows.every((row,i)=>marks[i]===row[2])
}
