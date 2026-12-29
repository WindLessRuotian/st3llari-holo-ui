/* 星系上的标注：平时什么都不显示。鼠标移到核心、旋臂、星团这些地方，出现一个聚焦框；点一下才显示标注。
 * 点别的目标就换过去，点空白处、再点一次或按 Esc 收起。标注点由 galaxy.js 给出，跟着星系一起转。 */
(function () {
  'use strict'
  // 每一种目标：编号、名字、一句说明、多大算碰到（像素）
  const zh = {
    core: ['核心', '老恒星最密的地方，整个星系都绕着它转。'], bar: ['核球短棒', '穿过核心的一条老恒星带，两条主旋臂从它的两头伸出来。'],
    arm: ['主旋臂', '年轻的蓝星和气体沿着它成团排开，是星系里最亮的一道。'], spur: ['细旋臂', '夹在主旋臂中间，星星少一些，也淡一些。'],
    dust: ['尘埃带', '贴在旋臂内侧的暗纹，把后面的星光挡住了。'], birth: ['恒星诞生区', '粉色的是被新恒星照亮的氢气，新的星星正在里面形成。'],
    cluster: ['年轻星团', '同一片气体里一起出生的蓝星，还没来得及散开。'], giant: ['蓝巨星', '又大又热，亮得带出十字光芒，寿命也短。'],
    mate: ['伴星系', '旁边的小星系，被引力牵着绕着主星系走。'], stream: ['星流', '从伴星系身上被拉出来的一串恒星。'],
    jet: ['核心喷流', '从核心两极喷出去的高速粒子。'], nova: ['超新星', '一颗大质量恒星刚刚爆炸，几秒后就暗下去。'],
    far: '离核心', turn: '方位', many: '成员星',
  }
  const en = {
    core: ['CORE', 'Where the old stars crowd together. Everything turns around it.'], bar: ['CENTRAL BAR', 'A band of old stars through the core. The main arms start at its ends.'],
    arm: ['MAIN ARM', 'Young blue stars and gas in clumps, the brightest lane of the galaxy.'], spur: ['MINOR ARM', 'Runs between the main arms, with fewer and fainter stars.'],
    dust: ['DUST LANE', 'Dark streaks on the inside of an arm that block the light behind.'], birth: ['STAR NURSERY', 'Hydrogen lit pink by new stars, with more still forming inside.'],
    cluster: ['YOUNG CLUSTER', 'Blue stars born from one cloud that have not drifted apart yet.'], giant: ['BLUE GIANT', 'Large, hot and short-lived, bright enough to show a cross of light.'],
    mate: ['COMPANION', 'A small galaxy held in orbit by the large one.'], stream: ['STELLAR STREAM', 'A trail of stars pulled out of the companion.'],
    jet: ['CORE JET', 'Fast particles leaving the poles of the core.'], nova: ['SUPERNOVA', 'A massive star has just exploded. It fades within seconds.'],
    far: 'RADIUS', turn: 'BEARING', many: 'STARS',
  }
  const CODE = { core: 'GC', bar: 'BR', arm: 'AM', spur: 'AS', dust: 'DL', birth: 'SF', cluster: 'YC', giant: 'BG', mate: 'CG', stream: 'SS', jet: 'JT', nova: 'SN' }
  const REACH = { core: 46, bar: 26, arm: 38, spur: 34, dust: 32, mate: 44, stream: 32, jet: 32, nova: 40 }
  // 聚焦框多大
  const SIZE = { core: 74, mate: 78, arm: 58, spur: 54 }
  // 这些地方的点击和悬浮归群星自己
  const THEIRS = 'button, a, input, textarea, select, label, summary, [contenteditable], [data-composer-card], [class*="_sidebarCol"], [class*="_headline"] > *, [data-sidebar-right-panel], .dshwv-root, ' + ['button', 'menu', 'menuitem', 'dialog', 'alertdialog', 'listbox', 'option', 'tab', 'switch', 'textbox', 'tooltip'].map(role => `[role="${role}"]`).join(', ')
  const BOX = [236, 104], ARM = 34

  /** root 放在哪一层；sky() 给出正在画的星系；live() 说明现在该不该出现；decode 是文字解码的效果 */
  function create(root, { sky, live, decode }) {
    const page = document.documentElement, words = () => (page.lang || navigator.language).startsWith('zh') ? zh : en
    const aim = document.createElement('div'), note = document.createElement('div'); aim.className = 'holo-aim'; aim.innerHTML = '<i></i><u></u>'; note.className = 'holo-note'
    note.innerHTML = '<svg><path/><circle r="3.5"/></svg><section><header><b></b><span></span></header><p></p><footer></footer></section>'; root.append(aim, note)
    const [line, dot, code, name, story, data] = ['path', 'circle', 'b', 'span', 'p', 'footer'].map(tag => note.querySelector(tag))
    let mouse = null, near = null, open = null, side = 0, raf = 0
    const at = spot => { const [x, y] = sky().where(spot.r, spot.th, spot.h ?? 0); return [x * innerWidth, y * innerHeight] }
    const inside = ([x, y], room) => x > room.left + 6 && x < innerWidth - 6 && y > 50 && y < innerHeight - 10
    /** 离鼠标最近、又够得着的那个。已经锁住的不容易丢：星系会跟着鼠标错开一点，还在转 */
    function find(room) {
      let best = null, least = 1
      for (const spot of sky().spots) { const p = at(spot); if (!inside(p, room)) continue; const d = Math.hypot(p[0] - mouse[0], p[1] - mouse[1]) / (REACH[spot.key] ?? 32) / (spot === near ? 1.6 : 1); if (d < least) { least = d; best = spot } }
      return best
    }
    function focus(spot) {
      if (spot === near) return
      near = spot; const room = document.querySelector('[class*="_centerCol"]'); room?.toggleAttribute('data-holo-aim', spot !== null); aim.classList.remove('on')
      if (spot) { aim.style.setProperty('--size', (SIZE[spot.key] ?? 42) + 'px'); void aim.offsetWidth; aim.classList.add('on') }
    }
    function show(spot) {
      open = spot; note.classList.remove('on'); if (!spot) return
      const say = words(), [title, text] = say[spot.key]; side = -1; void note.offsetWidth; note.classList.add('on')
      code.textContent = CODE[spot.key] + '-' + String(spot.no ?? 1).padStart(2, '0'); decode(name, title); story.textContent = text
    }
    /** 标注放在哪边：右上、左上、右下、左下，先放得下的；原来那边还放得下就不换 */
    function sit([x, y], room) {
      const walls = [...document.querySelectorAll('[data-composer-card], [class*="_headline"] > *, .holo-card, .dshwv-root .dshwv-img')].map(node => node.getBoundingClientRect()).filter(box => box.width)
      const place = i => { const left = i % 2 ? x - ARM - BOX[0] : x + ARM, top = i < 2 ? y - ARM - BOX[1] : y + ARM; return [left, top] }
      const fits = i => { const [left, top] = place(i); return left > room.left + 10 && left + BOX[0] < innerWidth - 10 && top > 50 && top + BOX[1] < innerHeight - 10 && !walls.some(wall => left < wall.right + 8 && left + BOX[0] > wall.left - 8 && top < wall.bottom + 8 && top + BOX[1] > wall.top - 8) }
      if (side < 0 || !fits(side)) side = [0, 1, 2, 3].find(fits) ?? Math.max(side, 0)
      return place(side)
    }
    const blocked = event => !(event.target instanceof Element) || event.target.closest(THEIRS) !== null
    const move = event => { mouse = blocked(event) ? null : [event.clientX, event.clientY] }
    const leave = () => { mouse = null }
    const click = event => { if (!live() || blocked(event)) return; mouse = [event.clientX, event.clientY]; const room = middle(), spot = room ? find(room) : null; show(spot === open ? null : spot) }
    const key = event => { if (event.key === 'Escape' && open) show(null) }
    const middle = () => document.querySelector('[class*="_centerCol"]')?.getBoundingClientRect()
    addEventListener('pointermove', move, { passive: true }); addEventListener('click', click); addEventListener('keydown', key); page.addEventListener('pointerleave', leave)
    raf = requestAnimationFrame(function frame() {
      raf = requestAnimationFrame(frame)
      const room = live() && !document.hidden ? middle() : null
      if (!room || !sky()) { if (near) focus(null); if (open) show(null); return }
      focus(mouse ? find(room) : null)
      if (near) { const [x, y] = at(near); aim.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)` }
      if (!open) return
      if (open.key === 'nova' && !sky().spots.includes(open)) { show(null); return }
      const p = at(open), seen = inside(p, room); note.classList.toggle('away', !seen); if (!seen) return
      const [left, top] = sit(p, room), sx = side % 2 ? -1 : 1, sy = side < 2 ? -1 : 1, say = words()
      note.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`; note.lastChild.style.transform = `translate(${left - p[0]}px,${top - p[1]}px)`
      line.setAttribute('d', `M${sx * 4} ${sy * 4}L${sx * ARM} ${sy * ARM}`); dot.setAttribute('cx', 0)
      const turn = ((open.th + sky().spin) / Math.PI * 180 % 360 + 360) % 360, text = `${say.far} ${open.r.toFixed(2)}   ${say.turn} ${turn.toFixed(1)}°${open.many ? `   ${say.many} ${open.many}` : ''}`
      if (data.textContent !== text) data.textContent = text
    })
    return { stop() { cancelAnimationFrame(raf); removeEventListener('pointermove', move); removeEventListener('click', click); removeEventListener('keydown', key); page.removeEventListener('pointerleave', leave); aim.remove(); note.remove(); document.querySelector('[data-holo-aim]')?.removeAttribute('data-holo-aim') } }
  }
  globalThis.HoloChart = { create }
})()
