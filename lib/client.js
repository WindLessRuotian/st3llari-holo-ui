/* 群星全息界面：换样式、开星系、弹小窗。停用时全部收走。 */
window.__ModuleLoader__.load({ id: 'st3llari-holo-ui', factory: (require) => {
  const { createElement: h, useState, useSyncExternalStore } = require('react')
  const { Switch } = require('@st3llari/client-ui-primitives/client')
  const FIELDS = ['galaxy', 'fine', 'halo', 'scan', 'data'], DEFAULTS = { galaxy: true, fine: true, halo: true, scan: true, data: true }
  const WORDS = {
    zh: { galaxy: '星系背景', galaxyHint: '实时转动的星系、流星和闪烁的星星。进到对话里会变暗，不影响看字。全息界面只有深色，切回浅色时不生效。', fine: '高画质', fineHint: '觉得卡或风扇响就关掉。开着时如果跟不上，也会自动降一档。', scan: '面板特效', scanHint: '跑动的光边、扫描光，主页面板跟着鼠标倾斜，切换页面时展开。', data: '数据小窗', dataHint: '两侧弹出的数据流、雷达、遥测、日志，和星系上的标注。只放在空的地方，放不下就不出现。',
      halo: '运算光环', haloHint: '对话里套在正文外面的数据环。环上是真实的回答和工具调用，AI 每派一次活，就有一道光从这头沿线跑到那头；会跟着鼠标、滚轮和打字动。', tools: '工具调用', steps: '步骤 / 工具', used: '词元',
      core: '星系核心', arm: '主旋臂', mate: '伴星系', map: '星图', stream: '星表数据流', meter: '渲染遥测', radar: '近空雷达', log: '事件日志', task: '任务执行', gap: '帧间隔', heap: '内存', track: '目标', words: '已写出字数', state: '状态', done: '完成', online: '全息界面上线', sent: '收到任务，开始运算', finish: '运算完成，用时', goto: '切换到', pulse: '核心搏动', home: '主页', talk: '对话', stars: '星星', turn: '已自转', fallen: '流星', idle: '待命', busy: '运算中', unavailable: '插件没有在运行，暂时不能设置。', failed: '没有保存成功，请再试一次。' },
    en: { galaxy: 'Galaxy background', galaxyHint: 'A live galaxy with meteors and twinkling stars. It dims inside a conversation. The holographic look is dark only and steps aside in light mode.', fine: 'High quality', fineHint: 'Turn off if it feels slow. It also steps down by itself when it cannot keep up.', scan: 'Panel effects', scanHint: 'Running edges, scan light, tilt that follows the pointer, and pages that unfold.', data: 'Data windows', dataHint: 'Streams, radar, telemetry, the log and labels on the galaxy. They only use empty space.',
      halo: 'Working halo', haloHint: 'A ring of data around the conversation. It carries the real answer and tool calls, and sends a light across for every call.', tools: 'TOOL CALLS', steps: 'STEPS / TOOLS', used: 'TOKENS',
      core: 'CORE', arm: 'MAIN ARM', mate: 'COMPANION', map: 'STAR CHART', stream: 'STAR CATALOG', meter: 'TELEMETRY', radar: 'NEAR RADAR', log: 'EVENT LOG', task: 'TASK', gap: 'FRAME', heap: 'MEMORY', track: 'TRACKS', words: 'CHARS WRITTEN', state: 'STATE', done: 'DONE', online: 'interface online', sent: 'task received', finish: 'finished in', goto: 'switched to', pulse: 'core pulse', home: 'home', talk: 'conversation', stars: 'STARS', turn: 'ROTATION', fallen: 'METEORS', idle: 'STANDBY', busy: 'COMPUTING', unavailable: 'The plugin is not running, so it cannot be configured now.', failed: 'That was not saved. Please try again.' },
  }
  const t = key => WORDS[(document.documentElement.lang || navigator.language).startsWith('zh') ? 'zh' : 'en'][key]

  function Settings({ form }) {
    const state = useSyncExternalStore(form.subscribe.bind(form), form.getSnapshot.bind(form)), [failed, setFailed] = useState(false)
    const soft = { fontSize: 12, lineHeight: '18px', color: 'var(--dsw-alias-label-tertiary)' }
    if (state.status !== 'ready') return state.status === 'loading' ? null : h('p', { style: soft }, t('unavailable'))
    const save = field => next => { form.set(field, next).then(ok => setFailed(!ok), () => setFailed(true)) }
    return h('div', null, FIELDS.map(field => h('div', { key: field, style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '12px 0', borderBottom: '1px solid var(--dsw-alias-border-l2)' } },
      h('div', null, h('div', { style: { fontSize: 14, lineHeight: '22px', color: 'var(--dsw-alias-label-primary)' } }, t(field)), h('div', { style: soft }, t(field + 'Hint'))),
      h(Switch, { checked: state.value[field], disabled: !state.writable || (field === 'fine' && !state.value.galaxy), label: t(field), onChange: save(field) }))), failed && h('p', { style: soft }, t('failed')))
  }

  // 画质分档：[星星的比例, 清晰度]。显卡跟不上就往下降一档
  const TIERS = [[1, 1], [0.6, 0.8], [0.35, 0.6], [0.2, 0.45]]

  /** 让星系一直动着：主页满帧，对话里每秒三十帧，窗口不在前面时更慢，看不见就停。 */
  function engine(host) {
    const canvas = document.createElement('canvas'); canvas.className = 'holo-galaxy'; host.prepend(canvas)
    const sky = HoloGalaxy.create(canvas)
    let raf = 0, last = 0, tier = 0, floor = 0, slow = 0, count = 0, want = { on: false, home: true, busy: false }
    const fit = () => { const [points, sharp] = TIERS[Math.max(tier, floor)]; sky.detail(points, sharp); const k = Math.min(devicePixelRatio, 1.25); sky.resize(innerWidth * k, innerHeight * k) }
    const frame = now => {
      raf = requestAnimationFrame(frame)
      const gap = document.hasFocus() ? (want.home ? 16 : 32) : 48
      if (now - last < gap - 3) return
      const dt = (now - last) / 1000; last = now
      if (dt > 0.5) return
      // 主页连续两秒都跟不上，就降一档
      if (want.home && document.hasFocus()) { count++; if (dt > 0.026) slow++; if (count >= 120) { if (slow > 70 && tier < TIERS.length - 1) { tier++; fit() } count = slow = 0 } }
      sky.draw(Math.min(dt, 0.1))
    }
    const point = event => sky.look(event.clientX / innerWidth * 2 - 1, 1 - event.clientY / innerHeight * 2)
    addEventListener('resize', fit); addEventListener('pointermove', point, { passive: true })
    return {
      set(next) {
        const begin = next.on && !want.on
        if (next.on && next.home && (!want.home || begin)) sky.replay()
        // 发出消息：一次能量爆发；干完再轻轻一下
        if (next.on && next.busy !== want.busy && !begin) sky.burst(next.busy ? 1.15 : 0.5)
        floor = next.fine ? 0 : 2; sky.busy(next.busy); if (next.at) Object.assign(sky.view, next.at)
        want = next; if (next.on) fit()
        const run = next.on && !document.hidden
        if (run && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) }
        if (!run && raf) { cancelAnimationFrame(raf); raf = 0 }
      },
      sample: () => sky.sample(), where: (r, th, h) => sky.where(r, th, h), get facts() { return sky.facts },
      stop() { cancelAnimationFrame(raf); removeEventListener('resize', fit); removeEventListener('pointermove', point); sky.free() },
    }
  }

  return {
    inject: ['slots', 'configForms'],
    apply(ctx) {
      const form = ctx.configForms.get('holo-ui')
      ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({ name: 'plugins.bundle.config', key: 'st3llari-holo-ui' }, () => h(Settings, { form })))
      // 开启插件时切到深色，记下原来的外观；之后用户自己改成什么都不管。停用时，如果还是深色就换回去
      ctx.effect(() => {
        const theme = ctx.configForms.get('ui-theme'), KEEP = 'holo-ui-theme-before'
        let drop
        const begin = () => { const { status, value } = theme.getSnapshot(); if (status !== 'ready') return; drop?.(); drop = undefined; if (localStorage.getItem(KEEP) !== null) return; localStorage.setItem(KEEP, value.preference); if (value.preference !== 'dark') theme.set('preference', 'dark') }
        drop = theme.subscribe(begin); begin()
        return () => { drop?.(); const old = localStorage.getItem(KEEP); localStorage.removeItem(KEEP); if (old !== null && old !== 'dark' && theme.getSnapshot().value?.preference === 'dark') theme.set('preference', old) }
      }, 'holo-ui: appearance')
      ctx.effect(() => {
        const page = document.documentElement, style = document.createElement('link'), script = document.createElement('script'), more = document.createElement('script'), third = document.createElement('script'), back = document.createElement('div')
        style.rel = 'stylesheet'; style.href = '/holo-ui/ui.css'; script.src = '/holo-ui/galaxy.js'; more.src = '/holo-ui/hud.js'; third.src = '/holo-ui/halo.js'; back.className = 'holo-back'
        // 前面一层：主页的标注和数据，还有发消息时扫过全屏的光圈
        const front = document.createElement('div'); front.className = 'holo-front'
        front.innerHTML = '<div class="holo-card left"><b></b><dl><dt></dt><dd></dd><dt></dt><dd></dd><dt></dt><dd></dd></dl><canvas width="180" height="34"></canvas></div><div class="holo-card right"><time></time><span></span><em></em></div>' + '<div class="holo-pin"><i></i><span></span><small></small></div>'.repeat(3) + '<div class="holo-ring"></div>'
        const cards = front.querySelectorAll('.holo-card'), pins = [...front.querySelectorAll('.holo-pin')], digits = front.querySelectorAll('dd'), names = front.querySelectorAll('dt'), chart = front.querySelector('canvas').getContext('2d'), trace = []
        document.head.append(style, script, more, third); document.body.prepend(back); document.body.append(front)
        let hud = null, wasHalo = false, seenWaves = 0, sky = null, before = '', place = '', shifting = 0, wasBusy = false, labels = 0, mouse = 0, aim = [0, 0]
        // 鼠标：主页面板朝它倾斜，玻璃上有一块反光跟着走
        const follow = event => { aim = [event.clientX, event.clientY]; mouse ||= requestAnimationFrame(() => { mouse = 0; const [x, y] = aim; page.style.setProperty('--holo-mx', x + 'px'); page.style.setProperty('--holo-my', y + 'px'); page.style.setProperty('--holo-tx', ((x / innerWidth - 0.5) * 9).toFixed(2) + 'deg'); page.style.setProperty('--holo-ty', ((0.5 - y / innerHeight) * 7).toFixed(2) + 'deg') }) }
        addEventListener('pointermove', follow, { passive: true })
        // 标注跟着星系转，每秒十几次就够顺
        const draw = () => {
          if (!page.hasAttribute('data-holo-data') || !sky || document.hidden) return
          const facts = sky.facts, now = new Date()
          cards[0].querySelector('b').textContent = t('map'); ['stars', 'turn', 'fallen'].forEach((key, i) => { names[i].textContent = t(key) }); digits[0].textContent = facts.stars.toLocaleString('en-US'); digits[1].textContent = facts.turn.toFixed(2) + '°'; digits[2].textContent = String(facts.fallen).padStart(3, '0')
          cards[1].querySelector('time').textContent = now.toLocaleTimeString('zh-CN', { hour12: false }); cards[1].querySelector('span').textContent = now.toLocaleDateString(document.documentElement.lang || undefined, { year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short' }); cards[1].querySelector('em').textContent = t(page.hasAttribute('data-holo-busy') ? 'busy' : 'idle')
          // 曲线是核心此刻的亮度起伏
          trace.push(facts.pulse); if (trace.length > 90) trace.shift()
          chart.clearRect(0, 0, 180, 34); chart.beginPath(); trace.forEach((v, i) => chart.lineTo(i * 2, 30 - Math.min(1, v) * 26)); const shade = chart.createLinearGradient(0, 0, 180, 0); ['#4fa3ff', '#a874ff', '#ff6cab', '#ffd9b0'].forEach((color, i) => shade.addColorStop(i / 3, color)); chart.strokeStyle = shade; chart.lineWidth = 1.4; chart.stroke()
          const free = document.querySelector('[data-composer-card]')?.getBoundingClientRect(), head = document.querySelector('[class*="_headline"]')?.getBoundingClientRect(), room = document.querySelector('[class*="_centerCol"]')?.getBoundingClientRect(), walls = [free, head, ...[...cards].map(card => card.getBoundingClientRect())].filter(Boolean)
          ;[['core', 0.0, 0], ['arm', 0.74, 7.5], ['mate', 1.177, -0.365, 0.1]].forEach(([key, r, th, h], i) => {
            const [x, y] = sky.where(r, th, h), px = x * innerWidth, py = y * innerHeight, side = px > innerWidth * 0.62 ? -1 : 1, box = { left: side > 0 ? px : px - 190, right: side > 0 ? px + 190 : px, top: py - 70, bottom: py + 6 }
            const clear = room && box.left > room.left + 8 && box.right < innerWidth - 8 && box.top > 50 && box.bottom < innerHeight - 60 && facts.open > 0.95 && !walls.some(wall => box.left < wall.right + 6 && box.right > wall.left - 6 && box.top < wall.bottom + 6 && box.bottom > wall.top - 6)
            pins[i].classList.toggle('on', clear); pins[i].classList.toggle('back', side < 0); pins[i].style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`
            pins[i].children[1].textContent = t(key); pins[i].children[2].textContent = `X ${(x * 100).toFixed(1)}  Y ${(y * 100).toFixed(1)}`
          })
        }
        labels = setInterval(draw, 60)
        // ---- 对话页的运算光环 ----
        const ring = document.createElement('canvas'); ring.className = 'holo-halo'
        let halo = null, haloOn = false, haloRaf = 0, haloLast = 0, haloHome = null, session = '', feedAt = 0, feedBoot = '', feeding = 0, count = { steps: 0, calls: 0, tokens: 0 }, tools = [], rate = [], length = 0, filled = false
        third.onload = () => { try { halo = HoloHalo.create(ring); halo.facts({ stars: () => sky?.sample() ?? null }) } catch (error) { console.warn('[全息界面] 光环开不起来：' + error.message) } look() }
        const haloFrame = now => {
          haloRaf = requestAnimationFrame(haloFrame)
          if (now - haloLast < (document.hasFocus() ? 13 : 45)) return
          const dt = Math.min(0.1, (now - haloLast) / 1000); haloLast = now; halo.draw(dt)
        }
        // 和鼠标、滚轮、键盘互动。只是跟着看，不拦任何操作
        const inRing = event => { const space = ring.getBoundingClientRect(); return [event.clientX - space.left, event.clientY - space.top] }
        const touch = { pointermove: event => { if (haloOn) halo.mouse(...inRing(event)) }, pointerdown: event => { if (haloOn && haloHome?.contains(event.target)) halo.click(...inRing(event)) }, wheel: event => { if (haloOn && haloHome?.contains(event.target)) halo.push(Math.sign(event.deltaY) * Math.min(1.1, Math.abs(event.deltaY) / 160)) }, input: event => { if (haloOn && event.target?.closest?.('[data-composer-card]')) halo.tap() }, blur: () => halo?.away() }
        for (const [name, act] of Object.entries(touch)) addEventListener(name, act, { passive: true, capture: true })
        /** 正文在哪、有多宽，环就套在它外面 */
        const seat = value => {
          const room = document.querySelector('[class*="_centerCol"]'), card = document.querySelector('[data-composer-card]')?.getBoundingClientRect()
          const on = Boolean(halo && value.halo && room && card && page.hasAttribute('data-holo') && !page.hasAttribute('data-holo-home') && document.querySelector('[data-global-panel]') === null)
          if (on) {
            if (haloHome !== room || ring.parentElement !== room) { haloHome = room; room.append(ring) }
            const space = room.getBoundingClientRect(); halo.resize(room.clientWidth, room.clientHeight, { x: (card.left + card.right) / 2 - space.left, y: space.height * 0.47, half: card.width / 2, k: value.fine ? 1 : 0.6 })
            const id = document.querySelector('[data-conversation-session]')?.dataset.conversationSession ?? ''
            if (id !== session) { session = id; count = { steps: 0, calls: 0, tokens: 0 }; tools = []; rate = []; filled = false; halo.swing() }
          }
          if (on !== haloOn) { haloOn = on; if (!on) { cancelAnimationFrame(haloRaf); haloRaf = 0; ring.remove(); haloHome = null } }
          const run = on && !document.hidden; if (run && !haloRaf) { haloLast = performance.now(); haloRaf = requestAnimationFrame(haloFrame) } if (!run && haloRaf) { cancelAnimationFrame(haloRaf); haloRaf = 0 }
        }
        /** 每隔一会儿取后台新发生的事，和正文里新写出来的字 */
        const gather = async () => {
          clearTimeout(feeding); const working = page.hasAttribute('data-holo-busy')
          try {
            if (!document.hidden && page.hasAttribute('data-holo')) {
              const reply = await fetch('/holo-ui/feed?after=' + feedAt, { cache: 'no-store' })
              if (reply.ok) {
                const { boot, n, events } = await reply.json(); if (boot !== feedBoot) { feedBoot = boot; if (feedAt > n) feedAt = 0 } const first = feedAt === 0; feedAt = n
                for (const one of events) {
                  if (one.session !== session && !one.sub && one.kind !== 'agent') continue
                  if (one.kind === 'step') { count.steps++; if (!first) halo?.step() }
                  if (one.kind === 'agent') { if (!first) { halo?.agent(); hud?.log('AGENT ' + one.name) } }
                  if (one.kind === 'tool') { count.calls++; tools.push({ id: one.id, name: one.name, hint: one.hint, at: performance.now() }); if (tools.length > 40) tools.shift(); if (!first) halo?.call(tools.at(-1)) }
                  if (one.kind === 'result') { const call = tools.find(tool => tool.id === one.id); if (call) { call.ms = one.ms; call.ok = one.ok; if (!first) halo?.result(call) } }
                  if (one.kind === 'usage') count.tokens += one.input + one.output
                }
                hud?.tools(tools, count)
              }
            }
            if (haloOn && halo) {
              const text = [...document.querySelectorAll('[data-conversation-scroll] [class*="_markdown"]')].map(one => one.textContent).join(' ').replace(/\s+/g, ' '), grown = Math.max(0, text.length - length); length = text.length
              if (working) { rate.push(grown); if (rate.length > 60) rate.shift(); if (grown > 0) halo.stream(grown) }
              halo.facts({ text: text.slice(-2400), tools, rate, ...count }); if (!filled && text) { filled = true; halo.fill() }
            }
          } catch { /* 后台没回应就等下一次 */ }
          if (!gone) feeding = setTimeout(gather, working ? 320 : 1500)
        }
        let gone = false
        feeding = setTimeout(gather, 800)
        more.onload = () => { hud = HoloHud.create(front, t); hud.sky(sky); hud.log(t('online')); setTimeout(() => hud?.paint(), 300); before = ''; look() }
        script.onload = () => { try { sky = engine(back); hud?.sky(sky) } catch (error) { console.warn('[全息界面] 星系开不起来，只显示面板：' + error.message) } look() }
        function look() {
          const value = form.getSnapshot().value ?? DEFAULTS, dark = document.body.hasAttribute('data-ds-dark-theme')
          // 输入框右边出现“停止”按钮，就是有 AI 在干活
          const busy = document.querySelector('[data-composer-card] [class*="_primary"] svg > rect, [data-holo-test-busy]') !== null
          const home = document.querySelector('[data-conversation-variant="main"]')?.dataset.contentPhase === 'hero' && document.querySelector('[data-global-panel]') === null
          const card = home ? document.querySelector('[data-content-phase="hero"] [data-composer-card]')?.getBoundingClientRect() : undefined
          // 浅色外观：全部收起来，群星是原来的样子
          if (!dark) { queueMicrotask(() => seat(value)); for (const { name } of [...page.attributes]) if (name.startsWith('data-holo')) page.removeAttribute(name); hud?.arrange({ on: false }); if (sky && before !== 'light') { before = 'light'; sky.set({ on: false, home: false, busy: false, fine: value.fine }) } return }
          page.dataset.holo = ''
          page.toggleAttribute('data-holo-galaxy', value.galaxy && sky !== null); page.toggleAttribute('data-holo-scan', value.scan); page.toggleAttribute('data-holo-busy', busy); page.toggleAttribute('data-holo-home', home && card !== undefined); page.toggleAttribute('data-holo-data', value.data && value.galaxy && sky !== null && home && card !== undefined && innerWidth >= 1000)
          // 换了页面：整块内容像投影一样展开
          const here = home ? 'home' : (document.querySelector('[data-global-panel] > *')?.className ?? document.querySelector('[data-conversation-session]')?.dataset.conversationSession ?? '')
          if (here !== place) { if (place !== '' && value.scan) { page.removeAttribute('data-holo-shift'); void page.offsetWidth; page.setAttribute('data-holo-shift', ''); clearTimeout(shifting); shifting = setTimeout(() => page.removeAttribute('data-holo-shift'), 620) } place = here
            const title = document.querySelector('[data-global-panel] [class*="_pageTitle"]') ?? document.querySelector('[data-home-greeting]')
            if (hud) { hud.log(t('goto') + ' ' + (home ? t('home') : title?.closest('[data-global-panel]') ? title.textContent : t('talk'))); if (value.scan) hud.decodeTheirs(title?.firstChild?.nodeType === 3 ? title.firstChild : title?.firstChild?.firstChild) } }
          if (busy && !wasBusy && value.scan) { const from = document.querySelector('[data-composer-card]')?.getBoundingClientRect(), ring = front.querySelector('.holo-ring'); if (from) { ring.style.left = (from.left + from.right) / 2 + 'px'; ring.style.top = (from.top + from.bottom) / 2 + 'px' } ring.classList.remove('go'); void ring.offsetWidth; ring.classList.add('go') }
          if (hud) {
            if (busy !== wasBusy) { const used = hud.busy(busy); hud.log(busy ? t('sent') : t('finish') + ' ' + used.toFixed(1) + ' s') }
            if (sky && sky.facts.waves !== seenWaves) { seenWaves = sky.facts.waves; hud.log(t('pulse') + ' #' + seenWaves) }
            hud.arrange({ on: value.data, home: home && card !== undefined, talk: !home && document.querySelector('[data-global-panel]') === null })
          }
          wasBusy = busy
          const at = card && card.width > 0 ? { x: (card.left + card.right) / 2 / innerWidth, y: 1 - Math.max(0.24, (card.top - 330) / innerHeight), size: 0.44 } : null
          if (card) for (const [name, px] of [['room', document.querySelector('[class*="_centerCol"]')?.getBoundingClientRect().left ?? 0]]) page.style.setProperty('--holo-' + name, px + 'px')
          const next = { on: value.galaxy, home, fine: value.fine, busy, at }, key = JSON.stringify(next) + document.hidden
          seat(value); halo && busy !== wasHalo && (wasHalo = busy, halo.busy(busy), busy && gather())
          if (sky && key !== before) { before = key; sky.set(next) }
        }
        let soon = 0
        const poke = () => { soon ||= requestAnimationFrame(() => { soon = 0; look() }) }
        // 只看结构变化，不看每个字；AI 出字时最多每帧查一次
        const watch = new MutationObserver(poke); watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-ds-dark-theme', 'data-content-phase', 'data-holo-test-busy'] })
        const drop = form.subscribe(poke), tick = setInterval(look, 1000)
        addEventListener('resize', poke); document.addEventListener('visibilitychange', look); look()
        return () => {
          watch.disconnect(); drop?.(); clearInterval(tick); clearInterval(labels); clearTimeout(shifting); cancelAnimationFrame(soon); cancelAnimationFrame(mouse); removeEventListener('pointermove', follow); removeEventListener('resize', poke); document.removeEventListener('visibilitychange', look); gone = true; for (const [name, act] of Object.entries(touch)) removeEventListener(name, act, { capture: true }); clearTimeout(feeding); cancelAnimationFrame(haloRaf); ring.remove(); halo?.free(); delete globalThis.HoloHalo; script.onload = more.onload = third.onload = null; hud?.stop(); sky?.stop(); delete globalThis.HoloHud
          for (const node of [style, script, more, third, back, front]) node.remove()
          for (const name of [...page.attributes].map(one => one.name).filter(name => name.startsWith('data-holo'))) page.removeAttribute(name)
          for (const name of ['room', 'mx', 'my', 'tx', 'ty']) page.style.removeProperty('--holo-' + name)
          delete globalThis.HoloGalaxy
        }
      }, 'holo-ui: look')
    },
  }
} })
