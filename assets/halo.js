/* 对话页的运算光环：正文外面套一圈转动的数据环，AI 每派一件活，就有一道光从环的这头沿线跑到那头。
 * 平时也一直在动。鼠标靠近会亮、会从那里派线，划动和滚动能带着它转，点一下有波纹，打字会弹跳。
 * 环上的字和格子都来自真实的回答、工具调用和用量。
 * 画面构思受 HALOFLUX 启发（作者 Ryder191，https://github.com/Ryder191/haloflux），代码是另写的。 */
(function () {
  'use strict'
  const TAU = Math.PI * 2, BAND = 124, ROWS = 4096, K = 2, NET = 230, LIVE = 90, SEG = 44
  const FULL = '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}'
  const FIELD = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec2 uRes,uC,uCol;uniform vec2 uTilt,uMouse;uniform vec3 uRip[6];uniform float uIn,uOut,uSpin,uT,uPow,uPx,uFlash,uNear,uHop;uniform vec3 uHit[10];uniform sampler2D uTape;
vec3 spec(float x){x=fract(x)*4.;vec3 a=vec3(.24,.58,1.),b=vec3(.54,.38,1.),c=vec3(1.,.36,.64),d=vec3(1.,.82,.62);float k=smoothstep(0.,1.,fract(x));return x<1.?mix(a,b,k):x<2.?mix(b,c,k):x<3.?mix(c,d,k):mix(d,a,k);}
void main(){vec2 f=vec2(uv.x,1.-uv.y)*uRes,p=f-uC;float wave=0.;for(int i=0;i<6;i++){if(uRip[i].z<0.)continue;vec2 q=f-uRip[i].xy;float d=length(q),g=(d-uRip[i].z*980.)/46.;float w=exp(-g*g)*exp(-uRip[i].z*2.1);wave+=w;p-=q/max(d,1.)*w*26.;}
 p/=max(.35,1.+dot(p,uTilt)/1500.);p/=1.+uHop*.03;float r=length(p),a=atan(p.y,p.x);vec3 c=vec3(0);float hit=0.;for(int i=0;i<10;i++){float d=abs(a-uHit[i].x);d=min(d,6.2831853-d);hit+=uHit[i].z*smoothstep(uHit[i].y+.012,uHit[i].y,d);}
 float near=exp(-dot(f-uMouse,f-uMouse)/(190.*190.))*uNear;
 vec3 white=vec3(1.),gold=spec(a/6.2831853*2.+uT*.035-r*.0006);
 if(r>uIn-6.&&r<uOut+10.){float v=(r-uIn)/(uOut-uIn);bool right=p.x>0.;
  float y=right?a:3.14159265-a;y=fract((y+(right?-uSpin:uSpin))/6.2831853);
  if(v>0.&&v<1.){vec4 t=texture(uTape,vec2(right?v:1.-v,y));float edge=smoothstep(0.,.05,v)*smoothstep(1.,.95,v);float lum=max(t.r,max(t.g,t.b));vec3 ink=t.r-t.b>.3?t.rgb:lum*mix(gold*1.15,white,smoothstep(.72,1.,lum)*.72);c+=ink*edge*(.32+.85*uPow+uFlash*.8+near*1.5+wave*1.6+hit*1.5);c+=gold*edge*(near*.1+wave*.16+hit*.17);c+=gold*.012*(.4+uPow);}
  float s=(a-uSpin)*r;float tooth=step(.5,fract(s/7.))*smoothstep(1.5,.0,abs(r-uOut-3.)-2.);float mark=step(.93,fract(s/84.))*step(abs(r-uIn+3.),4.);
  float rim=exp(-abs(r-uOut)*.9)+exp(-abs(r-uIn)*1.1)*.7;float glint=pow(.5+.5*cos(a*2.-uT*.7+uSpin*2.),10.);
  c+=mix(gold,white,glint)*(rim*(.3+.8*uPow+near*1.3+wave*1.4+hit*2.2)+tooth*.34*(.4+uPow)+mark*.7*(.4+uPow));}
 if(r>uOut)c+=gold*exp(-(r-uOut)/34.)*(.05+.1*uPow+uFlash*.2+near*.25);
 c+=gold*wave*.2;
 // 正文那一列不画
 float text=smoothstep(uCol.x-46.,uCol.x+6.,f.x)*smoothstep(uCol.y+46.,uCol.y-6.,f.x);c*=1.-text*.96;
 o=vec4(1.-exp(-c*1.35),0.);}`
  // 圈里的连线：两头钉在环上，中间弯过去。from 到 to 是已经接通的一段，head 是正在跑的光点
  const LINE = [`#version 300 es
precision highp float;layout(location=0)in vec4 aEnds;layout(location=1)in vec4 aForm;layout(location=2)in vec4 aRun;uniform vec2 uRes,uC,uTilt;uniform float uIn,uHop;out float t,side,wide;out vec2 at;flat out vec4 run;flat out vec2 span;flat out float base;
vec2 bend(float u){vec2 a=vec2(cos(aEnds.x),sin(aEnds.x))*uIn*aEnds.y,b=vec2(cos(aEnds.z),sin(aEnds.z))*uIn*aEnds.w,d=b-a;vec2 m=(a+b)*.5*.55+vec2(-d.y,d.x)*aForm.x;return mix(mix(a,m,u),mix(m,b,u),u);}
void main(){t=float(gl_VertexID>>1)/${SEG}.;side=float(gl_VertexID&1)*2.-1.;vec2 p=bend(t),n=normalize(bend(min(1.,t+.01))-bend(max(0.,t-.01)));wide=aForm.y;p+=vec2(-n.y,n.x)*side*(wide+5.);p*=1.+uHop*.03;p/=max(.35,1.-dot(p,uTilt)/1500.);p+=uC;at=p;run=aRun;span=aForm.zw;base=aEnds.x*.21+aEnds.z*.13;gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0,1);}`, `#version 300 es
precision highp float;in float t,side,wide;in vec2 at;flat in vec4 run;flat in vec2 span;flat in float base;out vec4 o;uniform vec2 uCol;uniform float uT;
vec3 spec(float x){x=fract(x)*4.;vec3 a=vec3(.24,.58,1.),b=vec3(.54,.38,1.),c=vec3(1.,.36,.64),d=vec3(1.,.82,.62);float k=smoothstep(0.,1.,fract(x));return x<1.?mix(a,b,k):x<2.?mix(b,c,k):x<3.?mix(c,d,k):mix(d,a,k);}
void main(){float d=abs(side)*(wide+5.);float core=smoothstep(wide*.5+.9,wide*.5-.2,d),glow=exp(-d*d/(wide*wide*2.+6.));
 vec3 white=vec3(1.),red=vec3(1.,.13,.07),gold=spec(base+t*.5+uT*.05);vec3 c=run.z<.5?gold:run.z<1.5?mix(gold,white,.18):red;
 float on=smoothstep(span.x-.004,span.x+.004,t)*smoothstep(span.y+.004,span.y-.004,t);float flow=run.w>0.?.45+.55*smoothstep(.35,.5,fract(t*16.-uT*run.w)):1.;
 vec3 l=c*core*on*flow*run.y;
 if(run.x>-.5){float back=run.x>2.?-1.:1.,h=run.x>2.?run.x-3.:run.x;float k=(h-t)*back;float tail=k>0.?exp(-k*11.):exp(k*160.);l+=mix(c,white,tail*tail*.75)*(core*1.7+glow*.7)*tail*(.35+run.y*1.6);l+=mix(c,white,.7)*glow*exp(-k*k*5200.)*(.5+run.y*2.);}
 float text=smoothstep(uCol.x-50.,uCol.x+16.,at.x)*smoothstep(uCol.y+50.,uCol.y-16.,at.x);o=vec4(1.-exp(-l*(1.-text*.86)*1.4),0.);}`]

  function create(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true }); if (!gl) throw new Error('显卡不支持')
    const build = (vertex, fragment) => { const program = gl.createProgram(); for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader)); gl.attachShader(program, shader) } gl.linkProgram(program); const at = {}; for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name } = gl.getActiveUniform(program, i); at[name] = gl.getUniformLocation(program, name) } return { program, at } }
    const field = build(FULL, FIELD), lines = build(...LINE), blank = gl.createVertexArray()
    const texture = (slot, w, h, format, kind, type, wrap) => { const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, kind, type, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); return tex }
    const tape = texture(0, BAND * K, ROWS * K, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.CLAMP_TO_EDGE)
    const threads = gl.createVertexArray(), packed = new Float32Array((NET + LIVE) * 12), store = gl.createBuffer(); gl.bindVertexArray(threads); gl.bindBuffer(gl.ARRAY_BUFFER, store); gl.bufferData(gl.ARRAY_BUFFER, packed.byteLength, gl.DYNAMIC_DRAW)
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1) }

    // ---- 环上的小块：每块占一段，各画各的，画完只换那一段 ----
    const paper = document.createElement('canvas'), pen = paper.getContext('2d', { willReadFrequently: true }); paper.width = BAND * K; paper.height = 128 * K
    const GOLD = '#c4c4c8', WHITE = '#ffffff', RED = '#ff3a26', DIM = '#7e7e84'
    let facts = { text: '', tools: [], rate: [], steps: 0, calls: 0, tokens: 0, stars: () => null }, cursor = 0
    const say = (text, x, y, size, color = WHITE, weight = 400) => { pen.font = `${weight} ${size}px "Cascadia Mono",Consolas,"Microsoft YaHei UI",monospace`; pen.fillStyle = color; pen.fillText(text, x, y) }
    /** 从真实的回答里接着往下取一段，读到头就从头来 */
    const words = n => { const text = facts.text; if (!text) return ''; if (cursor >= text.length) cursor = 0; const part = text.slice(cursor, cursor + n); cursor += n; return part }
    const KIND = {
      text: [74, h => { for (let y = 10; y < h - 4; y += 9) { const line = words(18); if (line) say(line, 8, y, 7.5, y < 14 ? GOLD : WHITE) } }],
      tool: [46, h => { const one = facts.tools[Math.floor(Math.random() * facts.tools.length)]; if (!one) { KIND.code[1](h); return } pen.fillStyle = one.ok === false ? RED : GOLD; pen.fillRect(8, 5, 108, 15); say(one.name.toUpperCase().slice(0, 15), 12, 16, 10, '#050508', 700); say((one.hint || '—').slice(0, 24), 8, 30, 7.5); say(one.ms === undefined ? '…' : one.ms + ' ms', 8, 41, 7.5, DIM) }],
      heat: [62, h => { const text = words(170); let i = 0; for (let y = 4; y < h - 8; y += 7) for (let x = 8; x < 114; x += 7) { const code = text.charCodeAt(i++ % Math.max(1, text.length)) || 0, v = code * 37 % 100; pen.fillStyle = v > 90 ? WHITE : v > 74 ? '#dadade' : v > 48 ? GOLD : '#46464c'; pen.globalAlpha = v > 48 ? 1 : 0.55 + v / 150; pen.fillRect(x, y, 5.6, 5.6) } pen.globalAlpha = 1 }],
      bars: [44, h => { const list = facts.rate.slice(-26), top = Math.max(1, ...list); list.forEach((v, i) => { const t = v / top * (h - 12); pen.fillStyle = v === top ? WHITE : GOLD; pen.fillRect(8 + i * 4.1, h - 5 - t, 2.8, Math.max(1, t)) }) }],
      stat: [50, () => { const [name, value] = [['STEP', facts.steps], ['CALL', facts.calls], ['TOKEN', facts.tokens]][Math.floor(Math.random() * 3)]; say(name, 8, 12, 8, DIM); say(String(value), 8, 38, 26, WHITE, 300) }],
      code: [34, h => { const text = words(54); for (let i = 0, x = 8; x < 114; i++) { const w = 1 + (text.charCodeAt(i % Math.max(1, text.length)) || i) % 4; if (i % 2 === 0) { pen.fillStyle = i % 14 === 0 ? GOLD : WHITE; pen.fillRect(x, 5, w, h - 11) } x += w + 0.8 } }],
      star: [66, h => { for (let y = 11; y < h - 3; y += 9) { const one = facts.stars(); if (one) say(`${String(one[0]).padStart(5, '0')} ${one[1].toFixed(3)} ${Math.floor(one[3] * 65535 % 65536).toString(16).toUpperCase().padStart(4, '0')}`, 8, y, 7.5, y < 14 ? GOLD : DIM) } }],
      wave: [40, h => { const text = words(60); pen.strokeStyle = GOLD; pen.lineWidth = 1; pen.beginPath(); for (let i = 0; i < 54; i++) { const v = ((text.charCodeAt(i % Math.max(1, text.length)) || 0) * 29 % 100) / 100; pen.lineTo(8 + i * 2, h / 2 + (v - 0.5) * (h - 14)) } pen.stroke() }],
    }
    /** 接到活的那一块换成工具的名片 */
    function drawCard(one, h) { pen.fillStyle = one.ok === false ? RED : one.ms === undefined ? WHITE : GOLD; pen.fillRect(0, 0, BAND, h); say(one.name.toUpperCase().slice(0, 14), 8, 15, 11.5, '#050508', 700); if (h > 30) say((one.hint || '').slice(0, 26), 8, 27, 7.5, '#17171c'); if (h > 40) say(one.ms === undefined ? '>>> RUNNING' : one.ok === false ? 'ERROR' : one.ms + ' ms', 8, 38, 8, '#17171c', 700) }
    const slots = []; { const order = ['text', 'tool', 'heat', 'bars', 'star', 'code', 'text', 'stat', 'wave', 'tool', 'heat', 'text', 'code', 'star', 'stat', 'tool']; let y = 0, i = 0; while (y < ROWS) { const kind = order[i++ % order.length], h = Math.min(KIND[kind][0] + 8, ROWS - y); slots.push({ kind, y, h }); y += h } }
    function redraw(slot, card) {
      pen.setTransform(K, 0, 0, K, 0, 0); pen.clearRect(0, 0, BAND, 128); pen.fillStyle = '#040406'; pen.fillRect(0, 0, BAND, slot.h); pen.save(); pen.beginPath(); pen.rect(0, 0, BAND, slot.h - 4); pen.clip(); if (slot.h > 24) card ? drawCard(card, slot.h) : KIND[slot.kind][1](slot.h - 6); pen.restore()
      pen.fillStyle = DIM; pen.fillRect(4, slot.h - 3, 116, 0.6); pen.fillRect(4, slot.h - 5, 5, 2)
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tape); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, slot.y * K, BAND * K, slot.h * K, gl.RGBA, gl.UNSIGNED_BYTE, pen.getImageData(0, 0, BAND * K, slot.h * K))
    }

    // ---- 不匀速的节拍：急停、冲刺、慢漂、倒退一下 ----
    let W = 0, H = 0, box = { x: 0, y: 0, half: 400, k: 1 }, clock = 0, spin = Math.random() * TAU, speed = 0, target = 0, until = 0, power = 0, busy = false, flash = 0, wait = 0, sweep = 0, push = 0, hop = 0, spark = 0, live = [], hits = [], pending = new Map(), mouse = { x: -9999, y: -9999, near: 0, want: 0, last: null }, tilt = [0, 0], ripples = Array.from({ length: 6 }, () => [0, 0, -1]), nextRipple = 0
    const pace = [['stop', 0, 0.22, 0.5], ['sprint', 2.1, 0.2, 0.45], ['drift', 0.12, 0.8, 1.9], ['drift', 0.2, 0.6, 1.4], ['back', -0.5, 0.12, 0.26], ['run', 0.7, 0.35, 0.9]]
    // 环是左右对称的：同一块在右边和左边各露一次
    const angle = (slot, left) => { const y = (slot.y + slot.h / 2) / ROWS * TAU; return left ? Math.PI - y + spin : y + spin }, half = slot => slot.h / ROWS * Math.PI
    const near = a => Math.atan2(Math.sin(a), Math.cos(a))
    /** 在左边或右边挑一块看得见的，离正中 lean 弧度以内 */
    function choose(left, lean = 0.72, seed) { const list = slots.filter(slot => slot.h > 40 && Math.abs(near(angle(slot, left) - (left ? Math.PI : 0))) < lean); return list.length ? { slot: list[Math.floor((seed ?? Math.random()) * list.length) % list.length], left } : { slot: slots[0], left } }
    const DOOR = { door: true } // 输入框：任务从这里进来
    const place = end => end.door ? [Math.PI / 2, 0.93] : [angle(end.slot, end.left), 0.992]
    /** 拉一条线，光点从 a 跑到 b。hold 是到了以后一直连着，直到有结果 */
    function send(a, b, { kind = 0, fast = 1.5, wide = 1, bright = 0.5, hold = false, card, id } = {}) {
      if (live.length >= LIVE) live.splice(live.findIndex(one => !one.hold), 1)
      const one = { a, b, k: (Math.random() - 0.5) * 0.55, kind, fast, wide, bright, hold, card, id, age: 0, gone: 0, back: null, landed: false }; live.push(one); return one
    }
    const touchDown = (end, strength, card) => { if (end.door) return; hits.push({ end, strength, age: 0 }); if (hits.length > 10) hits.shift(); redraw(end.slot, card); if (card) end.slot.keep = clock + 6 }
    const net = Array.from({ length: NET }, () => ({ a: null, b: null, k: (Math.random() - 0.5) * 0.7, head: -1, fast: 0.3 + Math.random() * 0.6, dim: 0.35 + Math.random() * 0.65, kind: Math.random() < 0.2 ? 1 : 0 }))
    /** 平时的小活：从一边派到另一边，偶尔就近 */
    function chatter(strong) { const left = Math.random() < 0.5, cross = Math.random() < 0.72; send(choose(left, 0.85), choose(cross ? !left : left, 0.85), { kind: Math.random() < 0.2 ? 1 : 0, fast: 0.9 + Math.random() * 0.9, wide: strong ? 1.1 : 0.7, bright: strong ? 0.5 : 0.24 }) }

    /** 某个方向上露着的那一块 */
    const pickAt = a => { const left = Math.cos(a) < 0; let best = slots[0], gap = 9; for (const slot of slots) { const d = Math.abs(near(angle(slot, left) - a)); if (d < gap) { gap = d; best = slot } } return { slot: best, left } }
    const radius = () => Math.max(box.half + 34, Math.min(H * 0.52, box.half + 150))
    return {
      resize(w, h, place) { const k = place.k; if (canvas.width !== Math.round(w * k) || canvas.height !== Math.round(h * k)) { canvas.width = Math.round(w * k); canvas.height = Math.round(h * k) } W = w; H = h; box = place },
      facts(next) { Object.assign(facts, next) },
      fill() { slots.forEach(redraw) },
      busy(on) { busy = on; if (on) { flash = 1; for (let i = 0; i < 9; i++) send(DOOR, choose(i % 2 === 0, 0.8), { kind: i % 3 ? 0 : 1, fast: 1.1 + i * 0.07, wide: 1.3, bright: 0.7 }) } else { for (const one of live) one.hold = false; pending.clear(); flash = 0.5; for (let i = 0; i < 6; i++) send(choose(i % 2 === 0, 0.8), DOOR, { kind: 1, fast: 1.3, wide: 1.2, bright: 0.6 }) } },
      /** 派出一次工具调用：左边 → 右边固定的那一段（同一个工具总去差不多的地方） */
      call(tool) { let seed = 0; for (const c of tool.name) seed = (seed * 31 + c.charCodeAt(0)) % 997; pending.set(tool.id, send(choose(true, 0.5), choose(false, 0.62, (seed / 997 + Math.random() * 0.12) % 1), { kind: 1, fast: 1.9, wide: 2.2, bright: 1, hold: true, card: tool, id: tool.id })); flash = Math.max(flash, 0.35) },
      /** 有结果了：光沿原路跑回来，出错是红的 */
      result(tool) { const one = pending.get(tool.id); pending.delete(tool.id); if (one) { one.back = 0; one.kind = tool.ok === false ? 2 : 0; one.card = tool; if (one.landed) touchDown(one.b, 1, tool) } },
      step() { for (let i = 0; i < 3; i++) chatter(true) },
      /** 写出来的字：右边的数据一小包一小包送到左边 */
      stream(n) { for (let i = 0; i < Math.min(4, 1 + n / 14); i++) send(choose(false, 0.8), choose(true, 0.8), { kind: i % 2, fast: 1.2 + Math.random() * 0.8, wide: 0.9, bright: 0.45 }) },
      agent() { for (let i = 0; i < 6; i++) send(choose(true, 0.4), choose(false, 0.85), { kind: 1, fast: 1.5, wide: 1.8, bright: 0.9 }); flash = 0.8 },
      flash(v) { flash = Math.max(flash, v) },
      swing() { sweep = TAU; flash = 0.6 },
      /** 鼠标在画布里的位置。离环越近反应越大；绕着环划动会带着它转 */
      mouse(x, y) {
        const dx = x - box.x, dy = y - box.y, r = Math.hypot(dx, dy), mid = radius() + BAND / 2, a = Math.atan2(dy, dx); mouse.want = Math.exp(-(((r - mid) / 210) ** 2))
        if (mouse.last !== null && mouse.want > 0.12) { let d = a - mouse.last; d -= Math.round(d / TAU) * TAU; push += Math.max(-0.5, Math.min(0.5, d)) * mouse.want * 5.5 }
        mouse.last = a; mouse.x = x; mouse.y = y
      },
      away() { mouse.want = 0; mouse.last = null },
      click(x, y) { ripples[nextRipple++ % 6] = [x, y, 0]; const a = Math.atan2(y - box.y, x - box.x); const from = pickAt(a); for (let i = 0; i < 8; i++) send(from, choose(from.left ? i > 1 : i < 2, 0.9), { kind: i % 2, fast: 1.3 + i * 0.08, wide: 1.4, bright: 0.75 }); touchDown(from, 1); hop = 1; flash = Math.max(flash, 0.5) },
      push(v) { push = Math.max(-7, Math.min(7, push + v)) },
      tap() { hop = Math.min(1, hop + 0.55); send(DOOR, choose(Math.random() < 0.5, 0.9), { fast: 2, wide: 1, bright: 0.5 }) },
      draw(dt) {
        clock += dt; power += ((busy ? 1 : 0.42) - power) * Math.min(1, dt * (busy ? 2.4 : 0.75)); flash *= Math.exp(-dt * 3)
        if (clock > until) { const [, v, a, b] = pace[Math.floor(Math.random() * pace.length)]; target = v; until = clock + a + Math.random() * (b - a); if (v > 1) chatter(busy) }
        speed += (target - speed) * Math.min(1, dt * 11); const turn = sweep * Math.min(1, dt * 3.4); sweep -= turn; push *= Math.exp(-dt * 1.35); spin += dt * (speed * power * 0.5 + 0.03 + push) + turn; hop *= Math.exp(-dt * 7); mouse.near += (mouse.want - mouse.near) * Math.min(1, dt * 9)
        const lean = mouse.last === null ? [0, 0] : [(mouse.x - box.x) / W * 0.85, (mouse.y - box.y) / H * 0.6]; tilt = tilt.map((v, i) => v + (lean[i] - v) * Math.min(1, dt * 4)); for (const one of ripples) if (one[2] >= 0) { one[2] += dt; if (one[2] > 2.4) one[2] = -1 }
        if (!busy && clock > spark) { spark = clock + 0.16 + Math.random() * 0.5; chatter(false) }
        if (busy && clock > spark) { spark = clock + 0.08 + Math.random() * 0.2; chatter(Math.random() < 0.3) }
        if (mouse.near > 0.35 && Math.random() < dt * 7) { const from = pickAt(Math.atan2(mouse.y - box.y, mouse.x - box.x)); send(from, choose(!from.left, 0.9), { kind: 1, fast: 1.7, wide: 1.2, bright: 0.65 }) }
        if (Math.abs(push) > 1.6 && Math.random() < dt * 14) chatter(true)
        if (clock > wait) { wait = clock + (busy ? 0.05 + Math.random() * 0.12 : 0.14 + Math.random() * 0.22); const slot = slots[Math.floor(Math.random() * slots.length)]; if (!(slot.keep > clock)) redraw(slot) }
        // ---- 推进每条线 ----
        let count = 0; const put = (a, b, k, wide, from, to, head, bright, kind, flow) => { if (count < NET + LIVE) packed.set([a[0], a[1], b[0], b[1], k, wide, from, to, head, bright, kind, flow], count++ * 12) }
        for (const one of net) { if (!one.a || (one.head < 0 && Math.random() < dt * 0.05)) { const left = Math.random() < 0.5; one.a = choose(left, 1.1); one.b = choose(Math.random() < 0.7 ? !left : left, 1.1) } if (one.head < 0 && Math.random() < dt * (0.1 + power * 0.32)) one.head = 0; if (one.head >= 0) { one.head += dt * one.fast * (0.35 + power * 0.8); if (one.head > 1.25) one.head = -1 } put(place(one.a), place(one.b), one.k, 0.45, 0, 1, one.head < 0 ? -1 : one.head, (0.05 + 0.09 * power) * one.dim, one.kind, 0) }
        live = live.filter(one => {
          one.age += dt; const head = one.age * one.fast
          if (!one.landed && head >= 1) { one.landed = true; touchDown(one.b, one.card ? 1 : one.bright * 0.55, one.card) }
          if (one.landed && one.back !== null) { one.back += dt * one.fast; if (one.back >= 1 && !one.home) { one.home = true; touchDown(one.a, 0.7); one.hold = false } }
          if (one.landed && !one.hold && (one.back === null || one.home)) one.gone += dt * 2.6; if (one.gone >= 1) return false
          const fade = 1 - one.gone, run = one.back !== null && one.landed ? (one.back < 1.2 ? 3 + 1 - one.back : -1) : head < 1.15 ? head : -1
          put(place(one.a), place(one.b), one.k, one.wide, one.hold || one.card ? 0 : Math.max(0, head - 0.75), Math.min(1, head), run, one.bright * fade * (one.hold && one.landed ? 0.75 : 0.6), one.kind, one.hold && one.landed ? 2.4 : 0); return true
        })
        hits = hits.filter(one => (one.age += dt) < 1.5); const marks = new Float32Array(30); hits.forEach((one, i) => { const a = near(angle(one.end.slot, one.end.left)); marks.set([a, half(one.end.slot), one.strength * (1 - one.age / 1.5) ** 1.5], i * 3) }); for (const one of pending.values()) if (one.landed && hits.length < 10) { const i = Math.min(9, hits.length); marks.set([near(angle(one.b.slot, one.b.left)), half(one.b.slot), 0.6 + 0.3 * Math.sin(clock * 9)], i * 3) }
        const inner = radius(); gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND)
        const set = (at, all) => { for (const [name, value] of Object.entries(all)) if (at[name]) Array.isArray(value) ? gl.uniform2f(at[name], ...value) : gl.uniform1f(at[name], value) }, shared = { uRes: [W, H], uC: [box.x - tilt[0] * 34, box.y - tilt[1] * 26], uTilt: tilt, uMouse: [mouse.x, mouse.y], uNear: mouse.near, uHop: hop, uCol: [box.x - box.half, box.x + box.half], uIn: inner, uOut: inner + BAND, uSpin: spin, uT: clock, uPow: power }
        gl.useProgram(field.program); set(field.at, { ...shared, uFlash: flash }); gl.uniform3fv(field.at['uHit[0]'], marks); gl.uniform3fv(field.at['uRip[0]'], ripples.flat()); gl.uniform1i(field.at.uTape, 0); gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(lines.program); set(lines.at, shared); gl.bindVertexArray(threads); gl.bindBuffer(gl.ARRAY_BUFFER, store); gl.bufferSubData(gl.ARRAY_BUFFER, 0, packed.subarray(0, count * 12)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, SEG * 2 + 2, count)
      },
      free() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
    }
  }
  globalThis.HoloHalo = { create }
})()
