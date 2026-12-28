/* 群星全息界面：后台部分。提供样式和画面文件，保存几个开关，再把 AI 正在做的事（工具调用、步骤、用量）整理成一串给界面看。
 * 这串内容只留在内存里最近的几十条，不写文件、不联网。 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import z from '@st3llari/schemastery'

export const name = 'st3llari-holo-ui'

const ASSETS = fileURLToPath(new URL('../assets/', import.meta.url))
const FILES = { '/ui.css': 'text/css; charset=utf-8', '/galaxy.js': 'text/javascript; charset=utf-8', '/hud.js': 'text/javascript; charset=utf-8', '/halo.js': 'text/javascript; charset=utf-8', '/pointer.js': 'text/javascript; charset=utf-8', '/chart.js': 'text/javascript; charset=utf-8' }

/** 改了立即生效。 */
export const Config = z.object({
  galaxy: z.boolean().default(true).volatile(),
  fine: z.boolean().default(true).volatile(),
  halo: z.boolean().default(true).volatile(),
  scan: z.boolean().default(true).volatile(),
  data: z.boolean().default(true).volatile(),
})

/** 从工具参数里挑一小段最能说明在干什么的 */
function hintOf(raw) {
  let input = raw
  try { if (typeof raw === 'string') input = JSON.parse(raw) } catch { return '' }
  if (input === null || typeof input !== 'object') return ''
  for (const key of ['file_path', 'pattern', 'query', 'path', 'url', 'command', 'description', 'prompt', 'name']) if (typeof input[key] === 'string' && input[key] !== '') return (key.endsWith('path') ? input[key].split(/[\\/]/).slice(-2).join('/') : input[key]).replace(/\s+/g, ' ').slice(0, 48)
  return ''
}

/** 最近发生的事，编号一直往上涨，界面按编号取新的 */
function follow(ctx) {
  const feed = [], open = new Map(), agents = new Set(), boot = Date.now().toString(36)
  let n = 0
  const add = one => { feed.push({ n: ++n, at: Date.now(), ...one }); if (feed.length > 80) feed.shift() }
  ctx.on('subagent/start', info => { if (info?.id) { agents.add(String(info.id)); add({ kind: 'agent', session: String(info.id), name: String(info.provider ?? '') }) } })
  ctx.on('session/event', (session, event) => {
    const id = String(session?.id ?? ''), data = event?.data ?? {}, base = { session: id, ...(agents.has(id) ? { sub: true } : {}) }
    if (event.type === 'turn/start' || event.type === 'turn/end') add({ ...base, kind: event.type === 'turn/start' ? 'turn' : 'end' })
    else if (event.type === 'step/start') add({ ...base, kind: 'step' })
    else if (event.type === 'tool/call') { open.set(data.callId, { name: String(data.name), at: Date.now() }); if (open.size > 200) open.delete(open.keys().next().value); add({ ...base, kind: 'tool', id: String(data.callId), name: String(data.name), hint: hintOf(data.arguments) }) }
    else if (event.type === 'tool/result' && open.has(data.message?.toolCallId)) { const call = open.get(data.message.toolCallId); open.delete(data.message.toolCallId); add({ ...base, kind: 'result', id: String(data.message.toolCallId), name: call.name, ms: Date.now() - call.at, ok: data.message.isError !== true }) }
    else if (event.type === 'assistant/message' && data.usage) add({ ...base, kind: 'usage', input: Number(data.usage.inputTokens) || 0, output: Number(data.usage.outputTokens) || 0 })
  })
  return after => ({ boot, n, events: feed.filter(one => one.n > after) })
}

export function apply(ctx) {
  const recent = follow(ctx)
  ctx.inject(['webServer'], (child) => {
    child.effect(() => child.webServer.register({
      kind: 'prefix', path: '/holo-ui',
      handler(request, response) {
        const url = new URL(request.url ?? '/', 'http://localhost'), path = url.pathname.slice('/holo-ui'.length)
        if (path === '/feed') {
          // 里面有文件名和命令。没带令牌的请求群星已经统一挡掉（401），这里再挡住别的网站发来的
          if (request.headers['sec-fetch-site'] === 'cross-site') { response.writeHead(403).end(); return }
          response.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }).end(JSON.stringify(recent(Number(url.searchParams.get('after')) || 0))); return
        }
        if (!Object.hasOwn(FILES, path)) { response.writeHead(404).end(); return }
        response.writeHead(200, { 'content-type': FILES[path], 'cache-control': 'no-store' }).end(readFileSync(join(ASSETS, path)))
      },
    }), 'holo-ui: files')
  })
}
