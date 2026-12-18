import type { Plan } from './index.ts'

// A channel can be confirmed before the clerk actually issues a number.
export const familyRequest = '“爸一直问，材料是不是白交了？17:45 我要陪他进去做检查，不能接电话。进去前能告诉我，今天还有窗口能接这单吗？”'
export const windowRequest = '“还有两个人在等。陈师傅六点进车间，手机要锁柜里。吴阿姨走前叮嘱我，短信上的字她看不清，能不能念给她听。”'
export const options = {
  query: '17:48 隔离核验通过可接三件',
  all: '17:43 核准后只接急件',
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
