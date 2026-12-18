import { createServer, preview } from 'vite'
import { once } from 'node:events'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { classroom } from './classroom.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))

export async function startClassroom({
  studentPort = 5337,
  teacherPort = 5338,
  storePath = join(root, '.classroom', 'round-demo-v3.json'),
  production = false,
} = {}) {
  const room = classroom(storePath)
  const servers = []
  let studentUrl
  async function open(role, port) {
    const attach = (server) => {
      server.middlewares.use(room.middleware(role, role === 'teacher' ? studentUrl : undefined))
    }
    const listen = { host: '127.0.0.1', port, strictPort: true, cors: false }
    const config = {
      root,
      configFile: false,
      logLevel: 'warn',
      cacheDir: `node_modules/.vite-demo-${role}${port === 0 ? '-test' : ''}`,
      plugins: [{ name: `classroom:${role}`, configureServer: attach, configurePreviewServer: attach }],
      server: {
        ...listen,
        watch: port === 0 ? null : { ignored: ['**/.classroom/**', '**/output/**'] },
        fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.classroom/**', '**/server/demo.mjs', '**/server/ai.mjs', '**/server/civic.mjs'] },
      },
      preview: listen,
    }
    const server = production ? await preview(config) : await createServer(config)
    servers.push(server)
    if (!production) {
      if (port === 0) {
        const listening = once(server.httpServer, 'listening')
        server.httpServer.listen(0, listen.host)
        await listening
      } else await server.listen()
    }
    return `http://${listen.host}:${server.httpServer.address().port}/`
  }
  async function close() {
    room.close()
    await Promise.all(servers.map((s) => s.close()))
  }
  try {
    studentUrl = await open('student', studentPort)
    const teacherUrl = await open('teacher', teacherPort)
    return { studentUrl, teacherUrl, close }
  } catch (error) {
    await close()
    throw error
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // A second local presentation must not share files with a running class.
  const offset = Number(process.argv.find(arg => arg.startsWith('--offset='))?.slice(9) ?? 0)
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 60187)
    throw new Error('端口偏移应为 0 至 60187 的整数')
  const studentPort = 5337 + offset
  const service = await startClassroom({
    production: process.argv.includes('--preview'),
    studentPort, teacherPort: studentPort + 1,
    storePath: offset ? join(root, '.classroom', `round-demo-v3-${studentPort}.json`) : undefined,
  })
  console.log(`守护皖安 · 演示版\n同屏演示 ${service.teacherUrl}#stage\n学生端 ${service.studentUrl}\n教师端 ${service.teacherUrl}`)
}
