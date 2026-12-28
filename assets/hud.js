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
    // ---- 面板的角标、编号、刻度 ----
    const frames = ['NAV//01', 'MAIN//02', 'SIDE//03'].map((code, i) => { const el = make('hud-frame' + ['', ' nav', ' side'][[1, 0, 2][i]], i === 2 ? document.body : root); el.innerHTML = '<i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span></span><s></s><u></u>'; el.querySelector('span').textContent = code; return el })
    const band = make('hud-band'); band.innerHTML = '<b></b><div><p></p></div><i></i>'
    band.querySelector('p').innerHTML = MOTTO.map(line => line + '<i>///</i>').join('').repeat(16)

    /** 量好各块面板的位置，把角标套上去 */
    function arrange(state) {
      const room = document.querySelector('[class*="_centerCol"]')?.getBoundingClientRect(), side = document.querySelector('[class*="_sidebarCol"] [class*="_root"]:has(> [class*="_logoRow"])')?.getBoundingClientRect()
      // 右边栏的玻璃比它占的地方小一圈，量的时候扣掉；打开、收起都是整块滑动，外框的位置不变
      const dock = [...document.querySelectorAll('[data-sidebar-right-panel][data-sidebar-right-open]')].map(node => node.getBoundingClientRect()).find(one => one.width > 0), tray = dock && { left: dock.left + 2, top: dock.top + 2, width: dock.width - 12, height: dock.height - 12 }
      frames.forEach((el, i) => { const box = [side, room, tray][i], live = state.on && box && box.width > 120 && !(i === 1 && state.home); el.classList.toggle('on', Boolean(live)); if (live) Object.assign(el.style, { left: box.left + 'px', top: box.top + 'px', width: box.width + 'px', height: box.height + 'px' }) })
      band.classList.toggle('on', state.on && innerWidth > 760); band.style.right = '160px'
    }

    const api = {
      arrange,
      busy(on) { band.classList.toggle('hot', on); decode(band.querySelector('b'), t(on ? 'busy' : 'idle')) },
      decode, decodeTheirs,
      stop() { frames[2].remove() },
    }
    band.querySelector('b').textContent = t('idle')
    return api
  }
  globalThis.HoloHud = { create }
})()
