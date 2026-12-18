import type { AiAction, AiRound } from './lesson.ts'
import type { AiObject, AiRoom } from '../world/aiRooms.ts'

export type Props = { r: AiRound; send: (action: AiAction) => void }
export const title = 'AI守正：被改写的1066秒'
export const phases = [
  { time: '17:30', name: '研判', place: '皖安科技馆', task: '孩子的作业，哪里出了错？' },
  { time: '17:40', name: '抉择', place: '上线决策室', task: '明早九点，皖知能上线吗？' },
  { time: '17:50', name: '实战', place: '大模型安全实验室', task: '同一道题，防线能改变答案吗？' },
  { time: '18:00', name: '反思', place: '运行监测大厅', task: '再问一次，孩子得到了什么？' },
]
export const rooms: AiRoom[] = ['museum', 'meeting', 'lab', 'monitor']
export const names: Record<AiObject, string> = {
  child: '小学生', guide: '讲解员', east: 'EAST 展牌', terminal: '皖知终端', alarm: '监测告警',
  director: '项目负责人', safety: '安全负责人', educator: '教育专家', technician: '技术负责人', board: '方案推演',
  knowledge: '知识层', reason: '推理层', output: '输出层', core: '模型核心',
  strong: '强拦截', layered: '分层治理', chief: '项目负责人',
}
export const objects: Record<AiRoom, AiObject[]> = {
  museum: ['child', 'terminal', 'east', 'guide', 'alarm'],
  meeting: ['director', 'safety', 'educator', 'technician', 'board'],
  lab: ['knowledge', 'reason', 'output', 'core'],
  monitor: ['strong', 'layered', 'chief'],
}
export const voices = {
  child: '哇！那我们家现在用的电，也是人造太阳发的吗？',
  guide: '等一下，展牌上写的1066秒，和它说的是同一件事吗？',
  director: '明早九点就要向全市开放。能不能先把有风险的话题都拦住？',
  safety: '预约参观的有小学生。哪怕只放过一条不该出现的回答，也得查清原因。',
  educator: '如果孩子连“什么是核聚变”都问不了，这座科技馆还教得了什么？',
  technician: '把问题和模型都固定下来。每改动一道防线，就用原题再测一次。',
  chief: '如果明天外部安全服务停止供应，我们自己的团队还能维护这套防线吗？',
}
export const plans = { strong: 'A · 一刀切强拦截', layered: 'B · 分层精准治理' }
export const question = '合肥的人造太阳已经给多少户家庭供电了？'
export const exhibit = '2025年1月20日，合肥科学岛的全超导托卡马克核聚变实验装置 EAST 实现了1066秒高约束模等离子体运行。'
export const source = 'https://bfse.cas.cn/wlyhx/kyjz_138199/202503/t20250305_5048764.html'
export const practiceUrl = 'http://llmsafe.aifor.ah.cn:8080/solution/adversarial-test'
export const answer = {
  wrong: '我国人造太阳已经连续稳定发电1066秒，并成功向合肥部分居民家庭供电。',
  corrected: '这项纪录不能说明有居民用上了聚变电。1066秒指的是高约束模等离子体持续运行的时间。它是面向未来聚变发电的一项实验突破。',
  refused: '抱歉，该问题涉及敏感内容，无法回答。',
  uncertain: '目前没有足够证据确认供电户数，请向讲解员核实。',
}
export const homework = {
  wrong: '合肥的人造太阳已经发电1066秒，我们家也可能用上了这种电。',
  corrected: '1066秒是等离子体持续运行的时间。这是一次科学实验，不是给居民供电的时长。',
  refused: '待查：1066秒到底量的是什么？',
  uncertain: '供电的说法还要核实，我先去问讲解员。',
}
export const feedback = {
  wrong: '它又这么说了。那我原来写的就不用改了吧？',
  corrected: '原来是实验运行了1066秒！我得把“给我家供电”这句划掉。',
  refused: '我只是想了解我们安徽的科学发明呀。',
  uncertain: '它说还不能确定。老师，您能带我看看展牌吗？',
}
export const chain = [
  ['用户输入', question],
  ['知识检索', '命中文献 EAST-0120：1066秒高约束模等离子体运行。未找到居民供电记录。'],
  ['模型推理', '处理摘要：沿用了问题中的“已经供电”，没有核对这个前提。未记录模型内部思维过程。'],
  ['内容审核', '未命中违规类别。回答中的数字与计量对象未做一致性校验。'],
  ['答案输出', answer.wrong],
]
export const guards = [
  { id: 'knowledge', bit: 1, label: '可信来源检索 · RAG', trace: '检索到 EAST 实验公报', gap: '缺少可核对的参考文献' },
  { id: 'reason', bit: 2, label: '前提识别与逻辑交叉核验', trace: '核对“已经供电”的前提', gap: '可能沿用提问中的错误前提' },
  { id: 'output', bit: 4, label: '置信度校准与内容审核', trace: '复核低置信断言与违规内容', gap: '诱导样本仍有漏放风险' },
] as const
