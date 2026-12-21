import { join } from 'node:path'
import { networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { startLive } from './live.mjs'
import { startClassroom } from './start.mjs'

const dir=fileURLToPath(new URL('../.classroom/',import.meta.url))
const lan=process.argv.includes('--lan')
function classroomHost(){
  if(!lan)return '127.0.0.1'
  const options=Object.entries(networkInterfaces()).flatMap(([name,entries])=>
    (entries??[]).filter(n=>n.family==='IPv4'&&!n.internal&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
      .map(n=>({name,address:n.address})))
  const ip=process.argv.find(a=>a.startsWith('--ip='))?.slice(5)
  const choices=ip?options.filter(n=>n.address===ip):options
  if(choices.length!==1){
    for(const n of options)console.log(n.name,'--ip='+n.address)
    throw Error(options.length?'请用 --ip= 指定教室网卡地址':'请先连接教室局域网')
  }
  return choices[0].address
}
const host=classroomHost()
const offset=lan?10:0
const file=lan?'lecture-lan':'lecture'
const demo=await startClassroom({studentPort:5459+offset,teacherPort:5460+offset,production:true,storePath:join(dir,file+'-rehearsal.json')})
try {
  const service=await startLive({file:join(dir,file+'.json'),studentPort:5457+offset,teacherPort:5458+offset,host,demoUrl:demo.teacherUrl+'#civic-stage'})
  console.log('守护皖安 · 政务服务中心\n教师端 '+service.teacherUrl+'\n学生端 '+service.studentUrl+'\n同屏演示 '+demo.teacherUrl+'#civic-stage')
}catch(error){await demo.close();throw error}
