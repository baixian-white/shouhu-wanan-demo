import type { Lesson } from './index.ts'

export function eveningMessage({hall,receipt}: Lesson){
  return {
    message:(receipt?'我爸一路上都攥着那张受理单。':'我爸把复核单收好了，说回家等电话。')+
      '他刚才问我，下午给我让位置的那个叔叔，他的事办好了吗？我走得急，连声谢谢都没来得及说。',
    clerk:hall?.bookedCall?'赵师傅啊。咱们跟他约好了，明早八点半打给他。你帮我看一眼，交班簿上写了谁来打吗？':
      hall?.heardShift?'他跟你说过下夜班才接得了电话，对吧？我翻了两遍，簿子上没写几点打。他走之前，给咱们留话了吗？':
      '你说刚才一直看表的那位？我记得他还说了句“我不急”。我这一忙……他什么时候走的？',
    neighbor:hall?.bookedCall?'他赶班车去了。临走还说，明早一下班就开机，等着你们呢。':
      hall?.heardShift?'留了。他怕你们换了班记不住，特意写下来了。给，字在背面。':
      '你们找赵师傅啊？他赶班车去了。这张纸条，他折了两折，托我交给你。'
  }
}

// The closing scene recalls one moment. The review asks for a change the student could make.
const endings = {
  fairPriority: {
    moment: '赵师傅让了位。即使他没有让，陈建国也符合急件条件。',
    reflection: '救急要有说得清的依据，等候也要有靠得住的安排。一个人的正当权益，不该靠另一个人的退让来兑现。',
    question: '如果赵师傅也急着办，你会依据什么决定先后，又怎样保障暂时等候的人不吃亏？',
  },
  sharedDuty: {
    moment: '你替吴阿姨念了短信，也记下了赵师傅下夜班的时间。明天，窗口前会换一位值班员。',
    reflection: '办一件关系生计的事，不该靠碰巧遇上一位热心人。把你今天多问的那一句，写进每个窗口的办事流程，善意才有了制度的保障。',
    question: '明天你不在岗，怎样让下一班知道该用什么方式、在什么时候联系每一位办事人？',
  },
  handoff: {
    moment: '赵师傅已经说过，进了车间就接不到电话。临走前，他又留了一张纸条。',
    reflection: '窗口可以换人，接下的责任要有人接着担。群众为同一件事说过的难处，不该每换一班人就得从头讲一遍。',
    question: '你会在交班簿里留下哪几项必要信息，让下一班能接着办，又不多记个人隐私？',
  },
  access: {
    moment: '你把回电约在赵师傅下班以后。吴阿姨直到窗口关了，才弄明白短信里写了什么。',
    reflection: '给每个人发同一条短信很容易。让看不清字的人也能独立办成事，才见得出数字时代的公平。',
    question: '如果吴阿姨不愿把手机递给陌生人，你会怎样让她自己听清通知，又不让旁人听见？',
  },
  quiet: {
    moment: '你停下来替吴阿姨念了短信。赵师傅也停了一下，把自己的位置让给了别人。',
    reflection: '一个人愿意退后一步，是他的善意。公共服务的公平，就看他退后这一步，还有没有人替他守住原来的位置。',
    question: '赵师傅让出了位置。怎样安排排队和回告，才能保留他的办理顺序，又让急件及时受理？',
  },
  listened: {
    moment: '你向吴阿姨打听上回停机的事。直到窗口关了，她才听清自己那条短信。',
    reflection: '吴阿姨说“我看不清”，和工程师说“测试通过”，在决定这套系统是否合格时，应当有同样的分量。',
    question: '如果吴阿姨也来参加系统验收，你会请她亲手试哪一步？怎样才算通过？',
  },
  urgent: {
    moment: '陈晓雨在父亲检查前接到了电话。赵师傅赶着上夜班，把自己的难处写在了纸背上。',
    reflection: '一座城市怎样回应最急切的呼声，考验它的办事能力。它怎样对待那些始终没有催促的人，考验它的公平。',
    question: '急件只有一个名额。你会怎样向另两位解释依据，并让他们知道谁会继续跟进？',
  },
  received: {
    moment: '三份材料都接下了。吴阿姨却还在等，想弄清明早要不要赶头班车。',
    reflection: '窗口算的是办一件事用了几分钟，吴阿姨算的是还要坐几趟车。从哪一头算这笔账，决定了技术在为谁服务。',
    question: '如果由你验收这套系统，除了窗口办得多快，你还会怎样看出群众少跑了几趟？',
  },
  trust: {
    moment: '老周走到门口，又折了回来。他想知道，假如自己不再追问，查清以后还会不会有人告诉他。',
    reflection: '群众把个人信息交给政府办事，也交出了一份信任。即使老周没有折回来，我们守护这份信任的责任也一分不少。',
    question: '如果老周没有折回来，你会怎样安排核查和告知，让他能得知结果，又不泄露别人的信息？',
  },
} as const

export function shiftReflection({hall,decision,receipt}: Lesson) {
  const urgent=decision?.plan==='all' && !!receipt
  if (hall?.bookedCall && hall.readNotice) return urgent ? endings.fairPriority : endings.sharedDuty
  if (hall?.heardShift && !hall.bookedCall) return endings.handoff
  if (hall?.bookedCall) return endings.access
  if (hall?.readNotice) return endings.quiet
  if (hall?.heardLedger) return endings.listened
  if (urgent) return endings.urgent
  if (decision?.plan==='query' && decision.verified) return endings.received
  return endings.trust
}
