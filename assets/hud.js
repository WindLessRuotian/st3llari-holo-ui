/* 战术终端式的小窗、角标和数据带。只放在空的地方，不盖正文；显示的都是真实数据。 */
(function () {
  'use strict'
  /** 星系的四种颜色连成一圈，取其中一点 */
  const GALAXY = [[79, 163, 255], [150, 112, 255], [255, 108, 171], [255, 217, 176]], tone = x => { const f = ((x % 1) + 1) % 1 * 4, i = Math.floor(f), k = f - i, a = GALAXY[i], b = GALAXY[(i + 1) % 4]; return `rgb(${a.map((v, n) => Math.round(v + (b[n] - v) * k)).join()})` }
  const NOISE = '▚▞▙▟░▒▓/\\<>[]{}#%&*+=01アカサタナハマヤラワ', pick = text => text[Math.floor(Math.random() * text.length)]
  /** 乱码一个个定下来变成正文 */
  function decode(node, text, ms = 420) {
    const begin = performance.now(), key = node.__decode = {}
    const step = now => { if (node.__decode !== key) return; const done = Math.floor((now - begin) / ms * text.length); node.textContent = text.slice(0, done) + [...text.slice(done, done + 6)].map(c => c === ' ' ? ' ' : pick(NOISE)).join(''); if (done < text.length) requestAnimationFrame(step); else node.textContent = text }
    requestAnimationFrame(step)
  }
  /** 群星自己的文字也解码一次；中途只要它被群星改过，就立刻停手 */
  function decodeTheirs(node) {
    const text = node?.nodeValue; if (!text || text.length > 40) return
    const begin = performance.now(); let wrote = text
    const step = now => { if (node.nodeValue !== wrote || !node.isConnected) return; const done = Math.floor((now - begin) / 480 * text.length); wrote = done >= text.length ? text : text.slice(0, done) + [...text.slice(done)].map(c => /\s/.test(c) ? c : pick(NOISE)).join(''); node.nodeValue = wrote; if (done < text.length) requestAnimationFrame(step) }
    requestAnimationFrame(step)
  }

  function create(root, t) {
    const make = (cls, parent = root, tag = 'div') => { const node = document.createElement(tag); node.className = cls; parent.append(node); return node }
    let sky = null, edge = '#8fb6ff', hot = '#ff86bd', soft = '#8f96b6', task = null, calls = [], totals = { steps: 0, calls: 0, tokens: 0 }, last = performance.now(), cursor = 0, turn = 0, blips = []
    const gaps = [], events = []

    // ---- 小窗 ----
    const windows = {}
    function add(key, code, title, height, fill) {
      const el = make('hud-win'), head = make('hud-head', el); el.style.height = height + 'px'
      const id = make('id', head, 'b'), name = make('name', head, 'span'); make('stripe', head, 'i'); id.textContent = code
      const body = make('hud-body', el); make('foot', el, 'i')
      windows[key] = { key, el, name, title, height, body, open: false, tick: fill(body) }
    }
    const board = (body, h) => { const canvas = make('', body, 'canvas'); canvas.width = 412; canvas.height = h * 2; canvas.style.height = h + 'px'; const pen = canvas.getContext('2d'); pen.scale(2, 2); return pen }

    add('stream', 'DS-01', 'stream', 178, body => { // 星表：真实星星的位置和亮度，一行行往上滚
      const lines = Array.from({ length: 11 }, () => make('row', body)); let n = 0
      return () => { if (!sky || n++ % 2) return; for (let i = 0; i < lines.length - 1; i++) lines[i].innerHTML = lines[i + 1].innerHTML; const [index, r, th, lum] = sky.sample(), hex = Math.floor(lum * 65535 % 65536).toString(16).toUpperCase().padStart(4, '0'); lines.at(-1).innerHTML = `<u>${String(index).padStart(6, '0')}</u> ${r.toFixed(4)} ${(((th / Math.PI * 180) % 360 + 360) % 360).toFixed(2).padStart(6, '0')}° <em>${hex}</em>` }
    })
    add('meter', 'TM-02', 'meter', 148, body => { // 遥测：每一帧实际用了多久
      const pen = board(body, 58), info = make('grid', body); let n = 0
      return () => {
        pen.clearRect(0, 0, 206, 58); pen.strokeStyle = soft; pen.globalAlpha = .25; pen.lineWidth = .5; for (let y = 10; y < 58; y += 12) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(206, y); pen.stroke() }
        pen.globalAlpha = 1; const top = Math.max(20, ...gaps); gaps.forEach((gap, i) => { const h = Math.max(1.5, gap / top * 52); pen.fillStyle = gap > 25 ? '#ff4a36' : tone(i / 68 * 0.75 + performance.now() / 24000); pen.globalAlpha = .35 + i / gaps.length * .65; pen.fillRect(i * 3, 58 - h, 2, h) }); pen.globalAlpha = 1
        if (n++ % 6) return; const mean = gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length), heap = performance.memory?.usedJSHeapSize
        info.innerHTML = `<span>${t('gap')}</span><b>${mean.toFixed(1)} ms</b><span>${t('heap')}</span><b>${heap ? (heap / 1048576).toFixed(0) + ' MB' : '—'}</b><span>${t('stars')}</span><b>${sky ? sky.facts.stars.toLocaleString('en-US') : 0}</b>`
      }
    })
    add('radar', 'RD-03', 'radar', 236, body => { // 雷达：正在飞的流星、核心、伴星系
      const pen = board(body, 176), info = make('row wide', body); let n = 0
      return () => {
        const c = 88, R = 84; turn += .055; pen.clearRect(0, 0, 206, 176); pen.save(); pen.translate(103, c); pen.lineWidth = .8; pen.strokeStyle = edge
        for (const k of [1, .66, .33]) { pen.globalAlpha = .4; pen.strokeStyle = tone(k * 0.7 + performance.now() / 20000); pen.beginPath(); pen.arc(0, 0, R * k, 0, 7); pen.stroke() } pen.globalAlpha = .25; pen.beginPath(); pen.moveTo(-R, 0); pen.lineTo(R, 0); pen.moveTo(0, -R); pen.lineTo(0, R); pen.stroke()
        for (let i = 0; i < 72; i++) { const a = i / 36 * Math.PI, k = i % 6 ? .96 : .91; pen.strokeStyle = tone(i / 72); pen.globalAlpha = .5; pen.beginPath(); pen.moveTo(R * k * Math.cos(a), R * k * Math.sin(a)); pen.lineTo(R * Math.cos(a), R * Math.sin(a)); pen.stroke() }
        const sweep = pen.createConicGradient(turn, 0, 0); sweep.addColorStop(0, 'transparent'); sweep.addColorStop(.72, 'transparent'); sweep.addColorStop(.86, '#4fa3ff'); sweep.addColorStop(.95, '#a874ff'); sweep.addColorStop(1, '#ff6cab'); pen.globalAlpha = .45; pen.fillStyle = sweep; pen.beginPath(); pen.arc(0, 0, R, 0, 7); pen.fill()
        const seen = sky ? sky.facts.meteors : []; for (const [x, y] of seen) blips.push({ x: (x - .5) * 2, y: (y - .5) * 2, age: 0 }); blips = blips.filter(one => (one.age += .05) < 1).slice(-160)
        for (const one of blips) { const d = Math.hypot(one.x, one.y); if (d > 1.3) continue; const k = Math.min(1, .97 / Math.max(d, .01)); pen.globalAlpha = 1 - one.age; pen.fillStyle = '#fff'; pen.fillRect(one.x * R * Math.min(1, k) - 1.2, one.y * R * Math.min(1, k) - 1.2, 2.4, 2.4) }
        if (sky) for (const [r, th, z, color] of [[0, 0, 0, hot], [1.177, -.365, .1, edge]]) { let [x, y] = sky.where(r, th, z); x = (x - .5) * 2; y = (y - .5) * 2; const d = Math.max(1, Math.hypot(x, y) / .95); pen.globalAlpha = 1; pen.strokeStyle = color; pen.strokeRect(x / d * R - 4, y / d * R - 4, 8, 8) }
        pen.restore(); if (n++ % 4 === 0) info.innerHTML = `<u>${t('track')}</u> ${String(seen.length).padStart(2, '0')} <u>AZ</u> ${String(Math.floor(turn / Math.PI * 180 % 360)).padStart(3, '0')}°`
      }
    })
    add('log', 'EV-04', 'log', 150, body => { const lines = Array.from({ length: 8 }, () => make('row', body)); let shown = -1; return () => { if (shown === cursor) return; const fresh = shown >= 0; shown = cursor; const tail = events.slice(-8); lines.forEach((line, i) => { const one = tail[i]; line.innerHTML = one ? `<u>${one.time}</u> <span></span>` : ''; if (one) { const at = line.lastChild; i === tail.length - 1 && fresh ? decode(at, one.text) : at.textContent = one.text } }) } })
    add('task', 'OP-99', 'task', 178, body => { // 任务：AI 从开始到现在的真实用时和已经写出的字
      const big = make('big', body), info = make('grid', body), bar = make('bars', body); for (let i = 0; i < 26; i++) make('', bar, 'i'); let n = 0, rate = []
      return () => {
        if (!task) return; const now = task.end || performance.now(), sec = (now - task.begin) / 1000; big.textContent = sec.toFixed(1).padStart(5, '0') + ' s'
        if (n++ % 4 === 0) { if (!task.end) { const words = [...document.querySelectorAll('[data-conversation-scroll] [class*="_markdown"]')].map(one => one.textContent).join(' ').length; if (task.from === undefined) task.from = words; task.words = Math.max(0, words - task.from); rate.push(task.words); if (rate.length > 26) rate.shift() } info.innerHTML = `<span>${t('words')}</span><b>${task.words ?? 0}</b><span>${t('steps')}</span><b>${totals.steps} / ${totals.calls}</b><span>${t('used')}</span><b>${totals.tokens.toLocaleString('en-US')}</b><span>${t('state')}</span><b class="${task.end ? '' : 'hot'}">${t(task.end ? 'done' : 'busy')}</b>`
          const steps = rate.map((v, i) => Math.max(0, v - (rate[i - 1] ?? v))), top = Math.max(1, ...steps); [...bar.children].forEach((one, i) => { one.style.height = 12 + (steps[i] ?? 0) / top * 88 + '%' }) }
        if (task.end && performance.now() - task.end > 3200) { task = null; rate = []; arrange() }
      }
    })

    add('tools', 'TL-05', 'tools', 178, body => { const lines = Array.from({ length: 11 }, () => make('row', body)); let shown = ''; return () => { const list = calls.slice(-11), key = list.map(one => one.id + (one.ms ?? '')).join(); if (key === shown) return; const fresh = shown !== ''; shown = key; lines.forEach((line, i) => { const one = list[i]; line.replaceChildren(); if (!one) return; const name = make('', line, 'em'), hint = make('', line, 'span'), time = make('time', line, 'u'); name.textContent = one.name.slice(0, 9).padEnd(10); hint.textContent = (one.hint || '').slice(0, 15).padEnd(16); time.textContent = one.ms === undefined ? '···' : one.ok === false ? 'ERR' : one.ms + 'ms'; if (one.ok === false) time.className = 'time hot'; if (fresh && i === list.length - 1 && one.ms === undefined) decode(hint, hint.textContent, 300) }) } })

    function show(one, x, y, wait) {
      const move = () => { one.el.style.left = x + 'px'; one.el.style.top = y + 'px' }
      if (one.open) { move(); return } one.open = true; move(); clearTimeout(one.wait)
      one.wait = setTimeout(() => { one.el.classList.remove('out'); one.el.classList.add('in'); decode(one.name, t(one.title), 520) }, wait)
    }
    function hide(one) { if (!one.open) return; one.open = false; clearTimeout(one.wait); one.el.classList.remove('in'); one.el.classList.add('out') }

    // ---- 面板的角标、编号、刻度 ----
    const frames = ['NAV//01', 'MAIN//02'].map((code, i) => { const el = make('hud-frame' + (i ? '' : ' nav')); el.innerHTML = '<i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span></span><s></s><u></u>'; el.querySelector('span').textContent = code; return el })
    const band = make('hud-band'); band.innerHTML = '<b></b><div><p></p></div><i></i>'
    const track = band.querySelector('p')

    // ---- 找空位：输入框、标题、群星小挂件、群星右上角的信息板都要让开 ----
    let state = { on: false }
    function arrange(next = state) {
      state = next
      const room = document.querySelector('[class*="_centerCol"]')?.getBoundingClientRect(), side = document.querySelector('[class*="_sidebarCol"] [class*="_root"]:has(> [class*="_logoRow"])')?.getBoundingClientRect(), card = document.querySelector('[data-composer-card]')?.getBoundingClientRect(), W = 216, wide = innerWidth, high = innerHeight
      frames.forEach((el, i) => { const box = i ? room : side, live = state.on && box && box.width > 120 && !(i && state.home); el.classList.toggle('on', Boolean(live)); if (live) Object.assign(el.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' }) })
      band.classList.toggle('on', state.on && wide > 760); band.style.right = '160px'
      if (!state.on || !room || (!state.home && !state.talk)) { Object.values(windows).forEach(hide); return }
      const walls = [...document.querySelectorAll('.dshwv-root .dshwv-img, [class*="_headline"] > *, [data-composer-card]' + (state.home ? ', .holo-card' : ''))].map(node => node.getBoundingClientRect()).filter(box => box.width)
      const lanes = state.home ? [[room.left + 22, 212], [wide - 56 - W, 172]] : [[room.left + 24, 136]]
      const order = [task ? windows.task : null, ...(state.home ? [windows.stream, windows.radar, windows.meter, windows.log] : [calls.length ? windows.tools : null, windows.log, windows.stream, windows.meter])].filter(Boolean), left = new Set(Object.values(windows))
      // 对话里只有正文两边够宽才放
      const fits = (x, y, h) => y + h < high - 26 && !(!state.home && (!card || x + W + 26 > card.left)) && !walls.some(wall => x < wall.right + 14 && x + W > wall.left - 14 && y < wall.bottom + 12 && y + h > wall.top - 12)
      let count = 0
      for (const one of order) { const lane = lanes.slice().sort((a, b) => a[1] - b[1]).find(at => fits(at[0], at[1], one.height)); if (!lane) continue; show(one, lane[0], lane[1], 260 + count++ * 170); lane[1] += one.height + 12; left.delete(one) }
      left.forEach(hide)
    }

    const beat = setInterval(() => {
      if (document.hidden || !state.on) return
      for (const one of Object.values(windows)) if (one.open || one.key === 'task') one.tick()
    }, 50)
    // 隔一阵随机一块窗自己闪一下、重新解码
    const flick = setInterval(() => { const live = Object.values(windows).filter(one => one.open); if (!live.length || document.hidden) return; const one = pick(live); one.el.classList.remove('jolt'); void one.el.offsetWidth; one.el.classList.add('jolt'); decode(one.name, t(one.title), 380) }, 4200)
    let raf = requestAnimationFrame(function frame(now) { raf = requestAnimationFrame(frame); if (now - last > .5) gaps.push(Math.min(80, now - last)); if (gaps.length > 68) gaps.shift(); last = now })

    const api = {
      arrange,
      sky(next) { sky = next },
      tools(list, sum) { const had = calls.length > 0; calls = list; totals = sum; if (had !== list.length > 0) arrange() },
      paint() { const css = getComputedStyle(document.body); edge = css.getPropertyValue('--edge').trim() || edge; hot = css.getPropertyValue('--hot').trim() || hot; soft = css.getPropertyValue('--dsw-alias-label-tertiary').trim() || soft },
      log(text) { const time = new Date().toLocaleTimeString('zh-CN', { hour12: false }); events.push({ time, text }); if (events.length > 40) events.shift(); cursor++; const line = events.slice(-9).map(one => `<em>${one.time}</em> ${one.text.replace(/[<&]/g, ' ')}`).join('<i>///</i>'); track.innerHTML = line + '<i>///</i>' + line + '<i>///</i>' },
      busy(on) { if (on) { task = { begin: performance.now() }; band.classList.add('hot') } else if (task && !task.end) { task.end = performance.now(); band.classList.remove('hot') } decode(band.querySelector('b'), t(on ? 'busy' : 'idle')); return task?.end ? (task.end - task.begin) / 1000 : 0 },
      decodeTheirs,
      stop() { clearInterval(beat); clearInterval(flick); cancelAnimationFrame(raf); Object.values(windows).forEach(one => clearTimeout(one.wait)) },
    }
    band.querySelector('b').textContent = t('idle')
    return api
  }
  globalThis.HoloHud = { create }
})()
