// One masked snapshot for the classroom, independent case and simulated status check.
export const queryTime = '17:29'
export const citizenQuestion = '“我用自己的账号，选了「仅本人」，怎么还能看到别人的医保记录？我的信息别人也能看到吗？”'
export const progressRecords = [
  { filing: 'F01', member: 'M01', name: '市民甲', status: '审核中' },
  { filing: 'F02', member: 'M02', name: '市民乙', status: '待补材料' },
] as const
export const phoneRows = progressRecords.map(r => `${r.filing}　${r.name} ${r.member}　${r.status}`)
