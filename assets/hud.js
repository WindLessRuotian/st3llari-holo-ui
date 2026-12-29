/* 面板的角标和编号，标题栏里的滚动标语，还有文字解码的效果。 */
(function () {
  'use strict'
  const MOTTO = ['<em>THE UNIVERSE IS INFINITE</em>', 'EXPLORATION NEVER ENDS']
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
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, runners = []
    /** 让一道光沿着方框的边一圈圈跑。只移动位置，不重画，所以很省；方框大小变了才重算路线 */
    function runner(el, seconds) {
      let run = null, size = ''
      return {
        el,
        set(w, h) {
          const key = Math.round(w) + 'x' + Math.round(h); if (calm || key === size || w < 40 || h < 20) return
          size = key; const long = el.offsetWidth || 150, all = 2 * (w + h), turn = 6 / all, at = (x, y, angle) => `translate(${x - long}px,${y - 1.5}px) rotate(${angle}deg)`, done = run?.effect.getComputedTiming().progress ?? 0
          const stops = [[0, 0, 0, 0], [w, 0, 0, w / all], [w, 0, 90, w / all + turn], [w, h, 90, (w + h) / all], [w, h, 180, (w + h) / all + turn], [0, h, 180, (2 * w + h) / all], [0, h, 270, (2 * w + h) / all + turn], [0, 0, 270, 1 - turn], [0, 0, 360, 1]]
          run?.cancel(); run = el.animate(stops.map(([x, y, angle, offset]) => ({ transform: at(x, y, angle), offset })), { duration: seconds * 1000, iterations: Infinity }); run.currentTime = done * seconds * 1000
        },
        speed(rate) { run?.updatePlaybackRate(rate) },
        stop() { run?.cancel(); run = null; size = '' },
      }
    }
    // 输入框外面那道光，AI 干活时才有
    const hem = runner(make('hud-light'), 3); hem.el.style.display = 'none'
    // ---- 面板的角标、编号、刻度 ----
    const frames = ['NAV//01', 'MAIN//02', 'SIDE//03'].map((code, i) => { const el = make('hud-frame' + ['', ' nav', ' side'][[1, 0, 2][i]], i === 2 ? document.body : root); el.innerHTML = '<div class="beam"><p></p></div><div class="mark"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span></span><s></s><u></u></div>'; if (i < 2) runners.push(runner(make(i ? 'hud-light long' : 'hud-light', el), i ? 13 : 9)); el.querySelector('span').textContent = code; return el })
    let busy = false
    const band = make('hud-band'); band.innerHTML = '<b></b><div><p></p></div><i></i>'
    band.querySelector('p').innerHTML = MOTTO.map(line => line + '<i>///</i>').join('').repeat(16)

    /** 量好各块面板的位置，把角标套上去 */
    function arrange(state) {
      const room = document.querySelector('[class*="_centerCol"]')?.getBoundingClientRect(), side = document.querySelector('[class*="_sidebarCol"] [class*="_root"]:has(> [class*="_logoRow"])')?.getBoundingClientRect()
      // 右边栏的玻璃比它占的地方小一圈，量的时候扣掉；打开、收起都是整块滑动，外框的位置不变
      const dock = [...document.querySelectorAll('[data-sidebar-right-panel][data-sidebar-right-open]')].map(node => node.getBoundingClientRect()).find(one => one.width > 0), tray = dock && { left: dock.left + 2, top: dock.top + 2, width: dock.width - 12, height: dock.height - 12 }
      frames.forEach((el, i) => { const box = [side, room, tray][i], live = state.on && box && box.width > 120 && !(i === 1 && state.home); el.classList.toggle('on', Boolean(live)); el.classList.toggle('bare', !state.marks); if (live) runners[i]?.set(box.width, box.height); else runners[i]?.stop(); if (live) Object.assign(el.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' }) })
      band.classList.toggle('on', state.on && state.marks && innerWidth > 760); band.style.right = '160px'
      const card = busy && state.on && !state.home ? document.querySelector('[data-composer-card]')?.getBoundingClientRect() : null
      hem.el.style.display = card ? '' : 'none'; if (card) { hem.el.style.left = card.left + 'px'; hem.el.style.top = card.top + 'px'; hem.set(card.width, card.height) } else hem.stop()
    }

    const api = {
      arrange,
      busy(on) { busy = on; runners[1].speed(on ? 3.2 : 1); band.classList.toggle('hot', on); decode(band.querySelector('b'), t(on ? 'busy' : 'idle')) },
      decode, decodeTheirs,
      stop() { for (const one of [...runners, hem]) one.stop(); frames[2].remove() },
    }
    band.querySelector('b').textContent = t('idle')
    return api
  }
  globalThis.HoloHud = { create }
})()
