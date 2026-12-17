import { layers } from '../src/lesson/index.ts'

const plans = {
  query: {
    reason: '先暂停异常查询，核验隔离后让独立受理通道继续接收备案。',
    cost: '市民暂时无法自助查询进度，医保窗口需另行回告。',
  },
  all: {
    reason: '先暂停全部线上办理，防止越权回传。应急通道须经核准才能发号。',
    cost: '市民等待时间可能延长，需保留提交记录并逐笔跟进。',
  },
}

function outcomeText(s) {
  const independent = s.decision.plan === 'query'
  if (!s.receipt) {
    const reason = independent ? '隔离尚未核验' : '应急通道未核准'
    return `${reason}，我没有发号，已登记线下应急复核，仍需跟进回告。`
  }
  const channel = independent ? '隔离核验后的独立受理通道' : '经核准的应急受理通道'
  return `通过${channel}发号，只保留了备案顺序，审核和结算结果仍需另行确认。`
}

export function fillExample(next, field) {
  const s = next.lesson
  if (field === 'initialDraft') {
    next.initialDraft = {
      fact: '市民甲（M01）现场反映查询进度时多出一条记录。平台发出跨参保人告警，涉及 M02。',
      unknown: '还需核查实际回传范围、涉及人数与影响时段。',
      preference: next.initialDraft.preference || 'all',
    }
  }
  if (field === 'diagnosisDraft') {
    next.diagnosisDraft = {
      kind: 'both',
      reason: '输入改变了查询指令的含义，服务端未校验记录归属，将市民乙的 M02 返回给了市民甲。',
    }
  }
  if (field === 'teamDraft') {
    const plan = next.teamDraft.plan || 'query'
    next.teamDraft = { ...next.teamDraft, plan, ...plans[plan] }
  }
  if (field === 'bulletinDraft') {
    const status = s.receipt
      ? `您的申请已受理（受理号 ${s.receipt.id}），已保留备案顺序，无需重复提交。受理不代表审批通过，医保窗口将回告审核进度。`
      : '您的申请尚未发号，暂不能确认备案顺序。我们已保留提交记录并登记线下应急复核，医保窗口将核实提交时间并回告。'
    next.bulletinDraft = status + '已确认一次参保进度查询越权，相关查询已暂停，影响范围仍在核查。'
  }
  if (field === 'reflection') {
    next.reflection = `回传记录证实了越权，但不能只凭现场反馈推断影响范围。${outcomeText(s)}` +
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
  } else if (s.step === 1 && previous.teamDraft.plan !== next.teamDraft.plan) {
    const from = plans[previous.teamDraft.plan]
    const to = plans[next.teamDraft.plan]
    if (from && to) {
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
