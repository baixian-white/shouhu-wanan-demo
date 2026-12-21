import type { Decision, Lesson, Plan } from './index.ts'

// A channel can be confirmed before the clerk actually issues a number.
export const familyRequest = '“我爸催我回大厅排队，他怕我明天又得请假。可他五点四十五就要做检查了。进去之前，能不能告诉我今天还办不办得了？”'
export const windowRequest = '“赵师傅六点就得进车间，进去就接不了电话了。吴阿姨还坐在那儿，手机拿近拿远的，说是看不清那条短信。”'
export const urgentRule = '按本中心当班预案，人工席只接医院确认的当日急诊备案。联络席已核实，三份申请里只有陈建国这件符合。'
export const handoff = '王姐：“五点五十我去医院联络席。你帮我查查晓雨她爸那张回执，跟他们说说办到哪儿了。发号的事交给我。”'

export function meetingResult({plan,verified}: Pick<Decision,'plan'|'verified'>) {
  if(plan==='query')return verified
    ? '17:48 医保专岗复验通过，三件都能办。王姐给晓雨发了条短信。“窗口能收材料了。检查完带上回执，来医院联络席找我。”'
    : '17:48 李工来电。“我和王姐试过了，综合门户得先查进度，查不了就没法收材料。”人工窗口也来不及开了，三份材料留档待复核。王姐给晓雨发了短信。'
  return verified
    ? '17:43 医保岗核准了急件。17:44 电话那头，晓雨喊住正要起身的父亲。“爸，不用再回大厅了！回执我带着呢。”'
    : '17:44 晓雨挂了电话，陪父亲进了检查室。王姐把三份申请的提交时间记进交班簿，挨个安排回电。'
}

export function meetingHint(hall: Lesson['hall']) {
  if(hall?.heardLedger)return '王姐：“吴阿姨说的蓝皮本子，会不会还在最右边那个窗口？”'
  if(hall?.readNotice&&hall.bookedCall)return '王姐：“我记得上回停机也办过急件。要不去大厅翻翻那天的交接簿？”'
  if(hall?.heardShift&&!hall.bookedCall)return '王姐：“赵师傅一进车间就接不了电话了。要不趁他还在，跟他约个时间？”'
  if(hall?.readNotice)return '王姐：“赵师傅一直在看表。咱们还没问过他，最晚能等到几点。”'
  if(hall?.bookedCall)return '王姐：“赵师傅的回电约好了。吴阿姨还在看手机，她看清那条短信了吗？”'
  return '王姐：“还有两个人一直在大厅等着呢。回去问问，看他俩有没有什么难处？”'
}

export function clinicRequest(decision: Lesson['decision']) {
  if(!decision)return '“我爸刚做完检查。您帮我看看，手里有这张回执，这就算受理了吗？”'
  if(decision.plan==='query')return decision.verified
    ? '“王姐发短信说能办了。我把回执带来了，您帮我看看，号出来了吗？”'
    : '“刚收到短信，说今天办不了了。那我爸的材料还在吗？明天还得重新交一遍吗？”'
  return decision.verified
    ? '“电话里说 03 号窗口能办，让我带回执来找您。您看，是这张吧？我爸的号出来了吗？”'
    : '“电话里说今天发不了号。我爸就怕白排了半天。我们刚才交的材料，您这儿还查得到吗？”'
}

export const options = {
  query: '17:48 隔离核验通过可接三件',
  all: '三件保留提交时间，等窗口回告',
} as const

export function familyVoice(path: Plan | 'hold', issued: boolean) {
  if (path === 'hold') return '“我把时间记在回执背面了。那我明天等电话就行，不用再带爸来排队了吧？”'
  if (!issued) return '“我跟爸说今天能办，他才肯去检查。现在没拿到号，我回去怎么跟他说啊？”'
  return path === 'query'
    ? '“号拿到了。刚才在检查室，爸问了我三遍，出来还要不要再去排队。那时候我真不知道怎么答。”'
    : '“进去前电话就来了。我跟爸说，这回有人帮咱们办了。他这才松手。您看，这张回执都让他攥皱了。”'
}

export function reflectionPrompt(path: Plan | 'hold', issued: boolean) {
  if (path === 'hold') return '没能发号，今晚你能向家属兑现什么承诺？'
  if (!issued) return '通道已经核准，却没赶上发号。重来一次，你会把哪件事提前？'
  return path === 'query'
    ? '17:45 前能说些什么，既让家属安心，又不提前承诺？'
    : '另外两位今天没办成，你能替他们少跑哪一趟？'
}
