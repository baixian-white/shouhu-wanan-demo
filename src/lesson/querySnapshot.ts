// The opening and the incident review show the same two people and filing statuses.
export const queryTime = '17:29'
export const citizenQuestion = '“我明明选了「仅本人」，怎么连别人的医保记录都出来了？那别人查的时候，能看见我的吗？”'
export const progressRecords = [
  { filing: 'F01', member: 'M01', name: '周明', status: '审核中' },
  { filing: 'F02', member: 'M02', name: '陈建国', status: '待补材料' },
] as const
export const phoneRows = progressRecords.map(r => `${r.filing}　${r.name} ${r.member}　${r.status}`)
