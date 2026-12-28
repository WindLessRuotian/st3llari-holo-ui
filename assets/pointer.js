/* 鼠标样式：群星哪里写了手形、文字、拖动，就在同样的地方换成全息的图案。
 * 做法是把群星样式里跟鼠标有关的规则照抄一份，只换图案，排在最后面。关掉时整份拿走。 */
(function () {
  'use strict'
  const GRAD = '<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="3" x2="26" y2="28"><stop stop-color="#d8efff"/><stop offset=".45" stop-color="#b79aff"/><stop offset="1" stop-color="#ff7fb8"/></linearGradient>'
  const icon = body => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><defs>${GRAD}</defs>${body}</svg>`)}")`
  /** 先描一圈黑边，放在浅色网页或图片上也看得清 */
  const line = (d, width = 1.8, extra = '') => `<path d="${d}" fill="none" stroke="#05050c" stroke-opacity=".85" stroke-width="${width + 2.2}" stroke-linejoin="miter"/><path d="${d}" fill="none" stroke="url(#g)" stroke-width="${width}" stroke-linejoin="miter" ${extra}/>`
  const DART = 'M3 3L23.5 11.5L14.6 14.6L11.5 23.5Z', TAIL = 'M18.5 24.5L24.5 24.5L24.5 18.5'
  const turn = (angle, body) => `<g transform="rotate(${angle} 16 16)">${body}</g>`
  const stretch = line('M9.5 10.5L4 16L9.5 21.5M22.5 10.5L28 16L22.5 21.5') + line('M16 8V24', 2)
  const SHAPE = {
    default: [`<path d="${DART}" fill="#0b0b18" fill-opacity=".82"/>` + line(DART, 2.1) + line(TAIL, 1.8), 3, 3],
    pointer: [line(DART) + `<path d="${DART}" fill="url(#g)"/><path d="M6.4 6.4L18 11.3L12.9 12.9Z" fill="#fff" fill-opacity=".85"/>` + line(TAIL, 1.6) + line('M18 29H29V18', 1.4), 3, 3],
    text: [line('M11 4H14.5L16 5.5L17.5 4H21M11 28H14.5L16 26.5L17.5 28H21M16 5.5V26.5', 1.7), 16, 16],
    grab: [line('M16 3.5L20 7.5M16 3.5L12 7.5M16 28.5L20 24.5M16 28.5L12 24.5M3.5 16L7.5 12M3.5 16L7.5 20M28.5 16L24.5 12M28.5 16L24.5 20') + line('M16 11.5L20.5 16L16 20.5L11.5 16Z'), 16, 16],
    grabbing: [line('M16 9L23 16L16 23L9 16Z') + '<path d="M16 12.5L19.5 16L16 19.5L12.5 16Z" fill="url(#g)"/>', 16, 16],
    'col-resize': [stretch, 16, 16], 'row-resize': [turn(90, stretch), 16, 16], 'nwse-resize': [turn(45, stretch), 16, 16], 'nesw-resize': [turn(-45, stretch), 16, 16],
    'not-allowed': [line('M11 4H21L28 11V21L21 28H11L4 21V11Z') + line('M8.5 8.5L23.5 23.5'), 16, 16],
  }
  const SAME = { move: 'grab', 'ew-resize': 'col-resize', 'ns-resize': 'row-resize', 'no-drop': 'not-allowed', 'nw-resize': 'nwse-resize', 'se-resize': 'nwse-resize', 'ne-resize': 'nesw-resize', 'sw-resize': 'nesw-resize', 'e-resize': 'col-resize', 'w-resize': 'col-resize', 'n-resize': 'row-resize', 's-resize': 'row-resize' }
  const value = word => { const one = SHAPE[SAME[word] ?? word]; return one && `${one.css ??= icon(one[0])} ${one[1]} ${one[2]}, ${word}` }
  const BASE = [['html', 'default'], [':where(input, button, select, summary, label)', 'default'], [':where(a[href], [role="button"], [role="menuitem"], input[type="range"])', 'pointer'], [':where(input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="color"], [type="file"]), textarea, [contenteditable="true"]), :where([class*="_markdown"])', 'text']]

  function create() {
    const own = document.createElement('style'); own.dataset.holoPointer = ''
    let seen = '', checked = 0
    /** 收集一张样式表里写了鼠标样式的规则；外面套着的条件（窗口宽度之类）一起带上 */
    function gather(rules, out) {
      for (const rule of rules) {
        if (rule.selectorText !== undefined) { const word = rule.style.getPropertyValue('cursor').trim(), next = word && value(word); if (next) out.push(`${rule.selectorText}{cursor:${next}${rule.style.getPropertyPriority('cursor') ? '!important' : ''}}`) }
        else if (rule.cssRules && (rule instanceof CSSMediaRule || rule instanceof CSSSupportsRule)) { const inside = []; gather(rule.cssRules, inside); if (inside.length) out.push(`${rule instanceof CSSMediaRule ? '@media' : '@supports'} ${rule.conditionText}{${inside.join('')}}`) }
      }
    }
    return {
      /** 样式表多了或少了才重新收集 */
      set(on) {
        if (!on) { own.remove(); seen = ''; return }
        const now = performance.now(); if (own.isConnected && now - checked < 900) return; checked = now
        const sheets = [...document.styleSheets].filter(sheet => sheet.ownerNode !== own), key = sheets.length + ':' + sheets.reduce((sum, sheet) => { try { return sum + sheet.cssRules.length } catch { return sum } }, 0)
        if (key === seen && own.isConnected) return
        seen = key; const out = BASE.map(([where, word]) => `${where}{cursor:${value(word)}}`).concat(`html[data-holo-aim],html[data-holo-aim] *{cursor:${value('pointer')}!important}`)
        for (const sheet of sheets) try { gather(sheet.cssRules, out) } catch { /* 别处来的样式读不了，跳过 */ }
        own.textContent = out.join('\n'); document.head.append(own)
      },
      stop() { own.remove() },
    }
  }
  globalThis.HoloPointer = { create }
})()
