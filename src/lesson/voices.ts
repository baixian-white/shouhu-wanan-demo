import type { Decision, Plan } from './index.ts'

// A channel can be confirmed before the clerk actually issues a number.
export const familyRequest = '“爸怕我明天又得请假，催我先回大厅排队。17:45 就叫他进去检查了。你们能在那之前告诉我，今天还有窗口能接吗？”'
export const windowRequest = '“还有两个人在等。赵师傅六点进车间，手机要锁柜里。吴阿姨问了两回，短信上的字看不清，能不能念给她听。”'
export const urgentRule = '按本中心当班预案，人工席只接医院确认的当日急诊备案。联络席已核实，三份申请里只有陈建国这件符合。'
export const handoff = '王姐：“五点五十我接医院联络席。你帮我核对通道，跟家属说说进度。受理和发号我来办。”'

export function meetingResult({plan,verified}: Pick<Decision,'plan'|'verified'>) {
  if(plan==='query')return verified
    ? '17:44 王姐说好检查后再联系。17:48 医保专岗独立核验通过，三件都能接。陈晓雨已进检查室，王姐给她留了短信。'
    : '17:44 王姐答应检查后回告。17:48 李工来电：“综合门户接件还得调取查询进度。查询一停，接件也卡住了。”赶不上再开人工席，三份材料留档待复核。'
  return verified
    ? '17:43 医保岗核准急件。17:44 王姐拨通了电话：“03 能接你爸这单，检查后拿回执去医院联络席。”陈晓雨喊了一声：“爸，不用再回大厅了！”'
    : '17:44 王姐告诉陈晓雨，三份材料都保留提交时间，今天暂缓发号。赵师傅看了看表，把工包背了起来。'
}

export const options = {
  query: '17:48 隔离核验通过可接三件',
  all: '三件保留提交时间，等窗口回告',
} as const

export function familyVoice(path: Plan | 'hold', issued: boolean) {
  if (path === 'hold') return '“我把提交时间记在凭条背面了。明天等你们的电话，我就不用带着爸再来排一次了吧？”'
  if (!issued) return '“我跟爸说有窗口能办，他就把凭条收起来了。现在没拿到号，我该怎么跟他解释？”'
  return path === 'query'
    ? '“号拿到了。刚才在检查室，爸问了我三遍，出来还要不要再去排队。那时候我真不知道怎么答。”'
    : '“进去前电话就到了。我跟爸说，有人接手了。他这才把一直攥着的凭条递给我。现在我知道，拿到号还要等审核。”'
}

export function reflectionPrompt(path: Plan | 'hold', issued: boolean) {
  if (path === 'hold') return '没能发号，今晚你能向家属兑现什么承诺？'
  if (!issued) return '通道已经核准，却没赶上发号。重来一次，你会把哪件事提前？'
  return path === 'query'
    ? '17:45 前能说些什么，既让家属安心，又不提前承诺？'
    : '另外两位今天没办成，你能替他们少跑哪一趟？'
}
