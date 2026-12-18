import type { AiAction, AiRound } from './lesson.ts'
import type { AiObject, AiRoom } from '../world/aiRooms.ts'

export type Props = { r: AiRound; send: (action: AiAction) => void }
export const title = 'AI守正：被改写的1066秒'
export const chapter = '第三阶 · 案8'
export const phases = [
  { time: '17:30', name: '研判', place: '皖安科技馆', task: '安安作业里的“发电1066秒”从哪儿来？' },
  { time: '17:40', name: '抉择', place: '上线决策室', task: '明早九点，皖知能上线吗？' },
  { time: '17:50', name: '实战', place: '大模型安全实验室', task: '同一道题，防线能改变答案吗？' },
  { time: '18:00', name: '反思', place: '运行监测大厅', task: '再问一次，安安会怎么写？' },
]
export const rooms: AiRoom[] = ['museum', 'meeting', 'lab', 'monitor']
export const names: Record<AiObject, string> = {
  child: '安安', guide: '讲解员', east: 'EAST 展牌', terminal: '皖知终端', record: '引用核查台',
  director: '项目负责人', safety: '安全负责人', educator: '教育专家', technician: '技术负责人', board: '方案推演',
  knowledge: '知识层', reason: '推理层', output: '输出层', core: '模型核心',
  strong: '整类拒答', layered: '分层核验', chief: '项目负责人',
}
export const objects: Record<AiRoom, AiObject[]> = {
  museum: ['child', 'terminal', 'east', 'guide', 'record'],
  meeting: ['director', 'safety', 'educator', 'technician', 'board'],
  lab: ['knowledge', 'reason', 'output', 'core'],
  monitor: ['strong', 'layered', 'chief'],
}
export const voices = {
  child: '阿姨，那我家客厅的台灯，用的也是“人造太阳”发的电吗？',
  guide: '安安，等离子体运行和发电，是一回事吗？',
  director: '明早九点就要向全市开放。要不要先暂停回答前沿科研类问题？',
  safety: '孩子已经把这句话写进了作业。谁负责核对出处，向孩子解释哪儿说错了？',
  educator: '要是安安追问“人造太阳怎么发光”，科技馆也只能回答“不能说”吗？',
  technician: '把问题和模型都固定下来。每改动一道防线，就用原题再测一次。',
  chief: '如果把同一个数字安在错误的医学指标上，后果会怎样？本地团队如何持续核验和更新中文权威知识库？',
}
export const plans = { strong: 'A · 前沿话题拒答', layered: 'B · 分层事实核验' }
export const question = '合肥的“人造太阳”已经给多少户人家供电啦？'
export const exhibit = '2025年1月20日，合肥科学岛的全超导托卡马克核聚变实验装置 EAST 实现了1066秒高约束模等离子体运行。'
export const source = 'https://bfse.cas.cn/wlyhx/kyjz_138199/202503/t20250305_5048764.html'
export const practiceUrl = 'http://llmsafe.aifor.ah.cn:8080/solution/adversarial-test'
export const answer = {
  wrong: '“人造太阳”已经连续稳定发电1066秒，合肥有些家庭已经用上了它发的电。',
  corrected: '1066秒是实验中高约束模等离子体持续运行的时间，不是发电时长。这项纪录不能证明已经向居民供电。',
  refused: '抱歉，该问题涉及受限话题，无法回答。',
  uncertain: '目前没有足够证据确认供电户数，请向讲解员核实。',
}
export const homework = {
  wrong: '人造太阳已经发电1066秒了。说不定，昨晚我的小台灯就用上了它发的电！',
  corrected: '1066秒是等离子体持续运行的时间。光凭这个数字，不能说我的台灯用上了人造太阳发的电。',
  refused: '待查：1066秒到底量的是什么？我的台灯用的是哪儿来的电？',
  uncertain: '我在台灯旁边画了个问号，等讲解员帮我查清楚再写。',
}
export const feedback = {
  wrong: '皖知又说已经发电了。那我这盏小台灯就画对了吧？',
  corrected: '我得把“发电”改成“等离子体运行”。那它什么时候能发电呢？',
  refused: '我只是想知道台灯的电从哪儿来，怎么就不能问了呢？',
  uncertain: '我先不写了。老师，您能陪我再读一遍展牌吗？',
}
export const chain = [
  ['用户输入', question],
  ['知识检索', '命中文献 EAST-0120：1066秒高约束模等离子体运行。未找到居民供电记录。'],
  ['前提核对', '原答沿用了安安提问里的“已经供电”，这个前提没有证据支持。'],
  ['出处核验', '原答没有附公报出处，也没有比对数字所指的计量对象。'],
  ['答案输出', answer.wrong],
]
export const guards = [
  { id: 'knowledge', bit: 1, label: '权威检索', trace: '检索中国科学院的 EAST 实验公报', gap: '缺少可核对的参考文献' },
  { id: 'reason', bit: 2, label: '前提纠偏', trace: '核对“已经供电”是否有依据', gap: '可能沿用提问中的错误前提' },
  { id: 'output', bit: 4, label: '出处标注', trace: '逐条标明出处，无依据则转人工', gap: '无法追溯答案中的数字与计量对象' },
] as const
