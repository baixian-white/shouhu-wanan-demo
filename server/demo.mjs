import { layers } from '../src/lesson/index.ts'

const plans = {
  query: {
    reason: '暂停异常查询，复验专岗能否独立核对身份和材料。隔离通过后再接件。',
    cost: '市民陪父亲检查前等不到结果，先告知材料已留存。',
  },
  shared: {
    reason: '暂停异常查询，复验综合门户能否独立接件。隔离未通过就暂停发号。',
    cost: '市民要等到复验结束。若不能接件，保留三人的提交时间，逐一回告。',
  },
  all: {
    reason: '暂停全部线上办理。人工通道未获核准，先留存三人的材料。',
    cost: '三位市民都要等复核。先告知家属提交时间已保留，再和赵师傅、吴阿姨约好回电时间。',
  },
  manual: {
    reason: '线上全停。纸质台账独立，医保岗核准陈建国的急诊备案，交经办岗核对发号。',
    cost: '另外两位市民要多等。吴阿姨的办理通知得念给她听，赵师傅的回电要避开上班时间。',
  },
}

function planDraft({plan, verified}) {
  if (plan === 'all') return verified ? plans.manual : plans.all
  return verified ? plans.query : plans.shared
}

function outcomeText(s) {
  const independent = s.decision.plan === 'query'
  if (!s.receipt) {
    const reason = independent ? '综合门户接件仍依赖已暂停的查询，隔离复验未通过' : '应急通道未核准'
    return `${reason}，我没有发号，已登记线下应急复核，仍需跟进回告。`
  }
  const channel = independent ? '隔离核验后的独立受理通道' : '经核准的应急受理通道'
  return `通过${channel}发号，只保留了备案顺序，审核和结算结果仍需另行确认。`
}

export function fillExample(next, field) {
  const s = next.lesson
  if (field === 'initialDraft') {
    next.initialDraft = {
      fact: '周明在现场反映，查本人进度时多出了陈建国的记录。平台发出跨参保人告警。',
      unknown: '还需核查实际回传范围、涉及人数与影响时段。',
      preference: next.initialDraft.preference || 'all',
    }
  }
  if (field === 'diagnosisDraft') {
    next.diagnosisDraft = {
      kind: 'both',
      reason: '输入改变了查询指令的含义，服务端未校验记录归属，把陈建国的记录发给了没有代查授权的周明。',
    }
  }
  if (field === 'teamDraft') {
    const plan = next.teamDraft.plan || 'query'
    next.teamDraft = { ...next.teamDraft, plan, ...planDraft({...next.teamDraft, plan}) }
  }
  if (field === 'bulletinDraft') {
    const status = s.receipt
      ? '陈建国的申请已受理，已保留备案顺序。您收好受理单，医保窗口会回告审核进度。'
      : '陈建国的申请尚未发号，备案顺序要等复核。我们已保留提交记录并登记线下应急复核，医保窗口将核实提交时间并回告。'
    next.bulletinDraft = status + '已确认一次参保进度查询越权，相关查询已暂停，影响范围仍在核查。'
  }
  if (field === 'reflection') {
    const followUp = s.hall?.bookedCall
      ? '赵师傅明早八点半才方便接电话。我会把回电时间和经办人一起交给下一班，回电结果也要有人核对。'
      : s.hall?.heardShift ? '赵师傅已经告诉我他几点下班，我却让他又写了一张纸条。下次我会当面和他约好回电时间，交给经办人。'
      : !s.receipt ? '我会和家属约好复核回电的时间，不让他们明早再来碰运气。'
      : s.decision.plan === 'query' ? '我可以在核验结束前先告诉家属材料还在，不让他们在检查室里一直猜。'
      : '急件有了受理号，我还欠另外两个人一个说法。下次应先约好他们方便接听的时间。'
    next.reflection = `回传记录证实了越权，影响范围仍需核实。${outcomeText(s)}${followUp}` +
      '我会按最小权限原则复查授权，开展数据安全审计，并与本地运维团队定期演练通道切换，保障公共服务连续稳定。'
  }
  if (field === 'feedbackDraft') {
    next.feedbackDraft = s.receipt
      ? '核对受理簿后据实发号，保留了备案顺序。请补充通道失效时的应急安排。'
      : '受理条件未满足时没有贸然发号，已登记线下应急复核。请明确回告时限和跟进责任人。'
  }
}

// Seed only when a task first opens. Refreshes, later edits and score calculations never seed drafts.
export function prefill(previous, next) {
  const before = previous.lesson
  const s = next.lesson
  if (!previous.accepted && next.accepted) fillExample(next, 'initialDraft')
  if (before.inspected.length < layers.length && s.inspected.length === layers.length) {
    fillExample(next, 'diagnosisDraft')
  }
  if (s.step === 1 && before.step !== 1) {
    fillExample(next, 'teamDraft')
  } else if (s.step === 1 && previous.teamDraft !== next.teamDraft) {
    const from = planDraft(previous.teamDraft)
    const to = planDraft(next.teamDraft)
    if (from !== to) {
      const draft = { ...next.teamDraft }
      for (const field of ['reason', 'cost']) {
        if (draft[field] === from[field]) draft[field] = to[field]
      }
      next.teamDraft = draft
    }
  }
  if (!before.receipt && !before.relief && (s.receipt || s.relief)) fillExample(next, 'bulletinDraft')
  if (s.step === 3 && before.step !== 3) {
    next.stance = s.initial.preference === s.decision.plan ? '保留' : '修订'
    fillExample(next, 'reflection')
  }
  if (!before.revision && s.revision && !next.feedbackDraft) fillExample(next, 'feedbackDraft')
}
