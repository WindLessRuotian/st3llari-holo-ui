/* 主页的星系：实时三维粒子。旋臂、尘埃带、星云、星团、伴星系、流星、偶尔的超新星，最后加辉光。
 * 所有东西都由代码算出来，没有用图片。 */
(function () {
  'use strict'
  const TAU = Math.PI * 2
  function random(seed) { return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

  const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){return vec2(h21(p),h21(p+17.17));}
float n2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}`
  const FULL = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}`
  // 粒子在星系盘上的位置 → 屏幕。uIn 从 0 到 1 时，星系从核心旋开
  const PLACE = `
uniform vec2 uRes,uCenter;uniform float uSpin,uTilt,uYaw,uRoll,uScale,uIn,uT;
vec3 place(float r,float th,float h){
 float open=clamp(uIn*1.7-r*.7,0.,1.);open=1.-pow(1.-open,3.);
 float a=th+uSpin-(1.-open)*(3.2-r);float q=r*mix(.02,1.,open);
 vec3 p=vec3(q*cos(a),h*open,q*sin(a));
 float cy=cos(uYaw),sy=sin(uYaw);p.xz=mat2(cy,-sy,sy,cy)*p.xz;
 float c=cos(uTilt),s=sin(uTilt);p=vec3(p.x,p.y*c+p.z*s,-p.y*s+p.z*c);
 float k=3./(3.+p.z);float cr=cos(uRoll),sr=sin(uRoll);
 return vec3(mat2(cr,sr,-sr,cr)*p.xy*k*uScale,k);}
vec4 clip(vec2 px){return vec4((uCenter+px)/uRes*2.-1.,0,1);}`

  const STAR = `#version 300 es
precision highp float;in vec3 col;in float big;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);if(d>1.)discard;
 float a=exp(-d*3.4)-.033;if(big>.5){float r=sqrt(d);vec2 q=abs(p);a=exp(-d*60.)*1.6+exp(-d*9.)*.16+(exp(-q.x*110.)*exp(-q.y*5.)+exp(-q.y*110.)*exp(-q.x*5.))*.55*(1.-r);}o=vec4(col*max(a,0.),1);}`
  const SRC = {
    // 远处的深空：缓缓流动的星云。本来就糊，用四分之一分辨率每帧重画
    deep: [FULL, `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform vec2 uRes;uniform float uT;${NOISE}
void main(){vec2 p=(uv-.5)*uRes/uRes.y;vec3 c=mix(vec3(.0025,.004,.012),vec3(.004,.009,.022),uv.y);
 vec2 w=vec2(fbm(p*1.5+2.+uT*.006),fbm(p*1.5+9.-uT*.005));float n=fbm(p*2.1+w*1.7),m=fbm(p*3.4-w*2.2+5.+uT*.004);
 float a=smoothstep(1.25,.0,length(p-vec2(-.85,.42))),b=smoothstep(1.2,.0,length(p-vec2(.95,-.4))),d=smoothstep(.9,.0,length(p-vec2(.75,.5)));
 c+=vec3(.015,.11,.17)*a*pow(n,2.4)*(.35+m);c+=vec3(.12,.035,.15)*b*pow(m,2.2)*(.3+n);c+=vec3(.02,.05,.16)*d*pow(n,2.)*m;
 o=vec4(c,1);}`],
    // 背景星：一颗颗单独的，各闪各的；越近的跟着鼠标和时间移动得越多
    far: [`#version 300 es
precision highp float;layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;out vec3 col;out float big;uniform vec2 uRes,uMove;uniform float uT,uPx;
void main(){float near=aP.z;vec2 p=aP.xy+uMove*near+vec2(uT*.0011,uT*.00022)*near;p=fract(p)*1.08-.04;
 float a=sin(uT*(.7+aC.a*2.9)+aC.a*170.),b=sin(uT*(3.1+aC.a*5.)+aC.a*77.);float tw=.62+.38*a+.22*a*b;float flash=pow(max(0.,sin(uT*(.13+aC.a*.21)+aC.a*311.)),60.)*2.2;
 float w=aP.w*uPx*(1.+flash*.25),shown=max(w,1.3);col=aC.rgb*(tw+flash)*min(1.,w*w/(shown*shown));big=step(2.6,aP.w)*step(aP.w,6.);gl_PointSize=shown*mix(2.2,8.,big);gl_Position=vec4(p*2.-1.,0,1);}`, STAR],
    // 星星：小的只有一两个像素，亮的有十字光芒
    star: [`#version 300 es
precision highp float;layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;out vec3 col;out float big;uniform float uPx,uGain;${PLACE}
void main(){vec3 s=place(aP.x,aP.y,aP.z);gl_Position=clip(s.xy);float w=aP.w*uPx*s.z;float tw=1.+.35*sin(uT*(1.+aC.a*3.)+aC.a*90.)*step(1.8,aP.w);
 float shown=max(w,1.35);col=aC.rgb*uGain*tw*min(1.,w*w/(shown*shown))*smoothstep(0.,.35,uIn)*mix(.34,1.,smoothstep(.0,.2,aP.x));big=step(3.6,aP.w);gl_PointSize=shown*mix(1.6,7.,big);}`, STAR],
    // 气体和尘埃：一团团带纹理的软云
    puff: [`#version 300 es
precision highp float;layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;out vec3 col;out float sd;uniform float uGain;${PLACE}
void main(){vec3 s=place(aP.x,aP.y,aP.z);gl_Position=clip(s.xy);col=aC.rgb*uGain*smoothstep(.05,.7,uIn)*mix(.42,1.,smoothstep(.0,.26,aP.x));sd=aC.a;gl_PointSize=clamp(aP.w*uScale*s.z*2.,2.,900.);}`, `#version 300 es
precision highp float;in vec3 col;in float sd;out vec4 o;uniform float uTilt,uT;${NOISE}
void main(){vec2 p=gl_PointCoord*2.-1.;p.y/=.42+.58*cos(uTilt)+.12;float d=dot(p,p);if(d>1.)discard;float a=sd*TAU_;mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
 vec2 q=m*p*1.7+sd*57.+uT*vec2(.05,.03)*(sd-.5);float n=n2(q*1.6)*.55+n2(q*3.7+4.)*.3+n2(q*8.1+9.)*.15;float f=(1.-d);f*=f;o=vec4(col*f*pow(smoothstep(.24,.8,n+f*.12),1.5)*1.7,1);}`.replace('TAU_', '6.2831853')],
    // 投影用的刻度圆环，和星系在同一个平面上
    ring: [`#version 300 es
precision highp float;layout(location=0)in vec4 aP;out float at;uniform float uTurn,uGrow;${PLACE}
void main(){vec3 s=place(aP.x*uGrow,aP.y+uTurn-uSpin,aP.z);gl_Position=clip(s.xy);at=aP.y;}`, `#version 300 es
precision highp float;in float at;out vec4 o;uniform vec4 uCol;uniform float uDash;void main(){float a=uDash>0.?step(.42,fract(at/6.2831853*uDash)):1.;float bright=.45+.55*pow(.5+.5*cos(at),6.);o=vec4(uCol.rgb*uCol.a*a*bright,1);}`],
    // 流星：头亮尾长
    meteor: [`#version 300 es
precision highp float;uniform vec2 uRes,uHead,uDir;uniform float uLen,uWide;out vec2 q;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 n=vec2(-uDir.y,uDir.x);float back=mix(-uWide*3.,uLen,c.x);
 vec2 p=uHead-uDir*back+n*(c.y*2.-1.)*uWide*3.;q=vec2(back,(c.y*2.-1.)*3.);gl_Position=vec4(p/uRes*2.-1.,0,1);}`, `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform float uLen,uWide,uLife;void main(){float u=clamp(q.x/uLen,0.,1.);float tail=pow(1.-u,2.4)*step(0.,q.x);float w=mix(.55,.12,u);float line=exp(-q.y*q.y/(w*w));
 vec2 h=vec2(q.x/uWide,q.y);float head=exp(-dot(h,h)*1.5);vec3 c=mix(vec3(.75,.95,1.),vec3(.1,.45,1.),smoothstep(0.,.55,u));o=vec4((c*line*tail*3.2+vec3(1.,.98,.92)*head*7.)*uLife,1);}`],
    // 从核心沿转轴喷出的两道光束，里面有往外涌的团块和绕着转的亮丝
    jet: [`#version 300 es
precision highp float;uniform vec2 uRes,uFrom,uDir;uniform float uLen,uWide;out vec2 q;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 n=vec2(-uDir.y,uDir.x);q=vec2(c.x,c.y*2.-1.);vec2 p=uFrom+uDir*uLen*c.x+n*q.y*uWide;gl_Position=vec4(p/uRes*2.-1.,0,1);}`, `#version 300 es
precision highp float;in vec2 q;out vec4 o;uniform float uT,uPower;${NOISE}
void main(){float x=q.x,w=mix(.02,.3,pow(x,.8));float y=q.y/w;float body=exp(-y*y*1.6);float flow=n2(vec2(x*7.-uT*1.5,y*.8+3.))*.6+n2(vec2(x*19.-uT*2.7,y*1.7))*.4;
 float strand=0.;for(int i=0;i<3;i++){float a=x*17.-uT*2.6+float(i)*2.094;strand+=exp(-pow((y-sin(a)*.85)*8.,2.))*(.55+.45*cos(a));}
 float fade=pow(1.-x,1.7)*smoothstep(0.,.012,x);vec3 c=mix(vec3(.75,.97,1.),mix(vec3(.12,.62,1.),vec3(.5,.28,1.),x),smoothstep(0.,.35,x));
 float knot=exp(-pow((fract(x*2.2-uT*.42)-.5)*7.,2.));o=vec4(c*fade*uPower*(body*flow*flow*.42+strand*body*(.35+flow*.5)+knot*body*.22+exp(-y*y*60.)*.75*(1.-x)),1);}`],
    // 超新星：闪一下，再扩散出一圈光
    nova: [`#version 300 es
precision highp float;uniform vec2 uAt;uniform float uSize;${PLACE}
void main(){vec3 s=place(uAt.x,uAt.y,0.);gl_Position=clip(s.xy);gl_PointSize=uSize;}`, `#version 300 es
precision highp float;out vec4 o;uniform float uAge;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;vec2 q=abs(p);float flash=exp(-uAge*2.2)*smoothstep(0.,.08,uAge);
 float core=exp(-r*r*140.)*14.+(exp(-q.x*150.)*exp(-q.y*4.)+exp(-q.y*150.)*exp(-q.x*4.))*3.*(1.-r);float e=1.-exp(-uAge*.7);float ring=exp(-pow((r-e*.8)*22.,2.))*exp(-uAge*.75)*.9;
 o=vec4(vec3(1.,.93,.85)*core*flash+mix(vec3(.3,.85,1.),vec3(1.,.4,.7),r)*ring,1);}`],
    copy: [FULL, `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec4 uMul;uniform vec2 uMove;uniform float uZoom;void main(){o=texture(uA,(uv-.5)*uZoom+.5+uMove)*uMul;}`],
    down: [FULL, `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uStep;uniform float uCut;vec3 s(vec2 d){vec3 c=min(texture(uA,uv+d*uStep).rgb,vec3(24.));float l=max(c.r,max(c.g,c.b));return c*(uCut>0.?smoothstep(uCut*.3,uCut*2.2,l):1.);}
void main(){vec3 c=s(vec2(0))*4.;c+=s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));o=vec4(c/8.,1);}`],
    up: [FULL, `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA;uniform vec2 uStep;uniform float uGain;vec3 s(vec2 d){return texture(uA,uv+d*uStep).rgb;}
void main(){vec3 c=s(vec2(-1,0))+s(vec2(1,0))+s(vec2(0,-1))+s(vec2(0,1));c+=2.*(s(vec2(-.5,.5))+s(vec2(.5,.5))+s(vec2(.5,-.5))+s(vec2(-.5,-.5)));o=vec4(c/12.*uGain,1);}`],
    // 收尾：辉光、色调、暗角
    end: [FULL, `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D uA,uB,uC;uniform float uGlow,uT,uRays;uniform vec2 uRes,uCore;
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 d=uv-.5;float ab=dot(d,d)*.005;vec3 c=vec3(texture(uA,uv+d*ab).r,texture(uA,uv).g,texture(uA,uv-d*ab).b)+texture(uB,uv).rgb*uGlow;
 vec2 go=(uCore-uv)/30.;vec2 at=uv+go*fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec3 ray=vec3(0);float keep=1.;for(int i=0;i<30;i++){vec3 b=texture(uC,at).rgb;ray+=min(max(b-.6,0.),vec3(3.))*keep;keep*=.955;at+=go;}c+=ray/30.*uRays*vec3(.75,.92,1.15);
 vec2 e=(uv-uCore)*vec2(uRes.x/uRes.y,1.);c+=vec3(.25,.7,1.)*exp(-abs(e.y)*95.)*exp(-abs(e.x)*2.6)*.34;
 float v=1.-dot(d,d)*.75;float g=fract(sin(dot(gl_FragCoord.xy+uT,vec2(12.9898,78.233)))*43758.5453)-.5;
 o=vec4(film(c*1.05)*v+g/255.,1);}`],
  }

  /** 按旋臂撒点。两条主臂、两条细臂，带一点不规则。 */
  function scatter(level) {
    const next = random(20261228), gauss = () => Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(TAU * next())
    const wobble = (r, k) => 0.22 * Math.sin(r * 9 + k * 2.1) + 0.11 * Math.sin(r * 21 + k * 5.3)
    const arm = (r, k) => 3.7 * Math.log(r / 0.1) + k * Math.PI / 2 + wobble(r, k)
    const pickArm = () => { const n = next(); return n < 0.4 ? 0 : n < 0.8 ? 2 : n < 0.9 ? 1 : 3 }
    const radius = scale => { let r; do r = -scale * Math.log(1 - next()); while (r > 1.08 || r < 0.02); return r }
    const old = [], young = [], gas = [], dust = [], groups = [], stars = [], n = count => Math.round(count * level)
    // 核球和短棒：偏黄的老恒星
    for (let i = 0; i < n(46000); i++) { const bar = next() < 0.4, far = 0.5 + next() ** 2 * 1.5, x = gauss() * (bar ? 0.12 : 0.05) * far, y = gauss() * (bar ? 0.024 : 0.05) * far, z = gauss() * 0.03 * far, r = Math.hypot(x, y), heat = Math.min(1, r * 5); const b = 0.045 + next() ** 3 * 0.26; old.push(r, Math.atan2(y, x) + 0.5, z, 0.7 + next() ** 6 * 1.6, b * 1.15, b * (0.8 - heat * 0.1), b * (0.46 + heat * 0.08), next()) }
    // 盘上的普通恒星
    for (let i = 0; i < n(190000); i++) { const r = radius(0.36), k = pickArm(), loose = next() < 0.34, th = loose ? next() * TAU : arm(Math.max(r, 0.1), k) + gauss() * (0.44 - r * 0.12), b = (0.07 + next() ** 3 * 0.5) * (loose ? 0.85 : 1), cold = Math.min(1, r * 1.6); old.push(r, th, gauss() * 0.012, 0.6 + next() ** 9 * 2.2, b * (1.05 - cold * 0.42), b * (0.88 - cold * 0.08), b * (0.66 + cold * 0.5), next()) }
    // 旋臂里的年轻蓝星，成团出现
    for (let c = 0; c < n(620); c++) {
      const r = 0.13 + next() ** 0.8 * 0.9, k = pickArm(), th = arm(r, k) - 0.03 + gauss() * 0.09, size = 0.004 + next() * 0.018, many = 8 + Math.floor(next() ** 2 * 60), pink = next() < 0.16; groups.push({ key: pink ? 'birth' : 'cluster', r, th, many })
      for (let i = 0; i < many; i++) { const dr = gauss() * size, dt = gauss() * size / r, b = 0.25 + next() ** 4 * 2.2; young.push(Math.max(0.03, r + dr), th + dt, gauss() * 0.006, 0.7 + next() ** 7 * 2.4, b * (pink ? 1 : 0.42), b * (pink ? 0.42 : 0.7), b * (pink ? 0.62 : 1.2), next()) }
      if (pink) for (let i = 0; i < 5; i++) gas.push(r + gauss() * 0.009, th + gauss() * 0.012 / r, 0, 0.005 + next() ** 2 * 0.02, 0.34, 0.06, 0.15, next()) // 粉色的恒星诞生区
      else if (next() < 0.35) gas.push(r, th, 0, 0.012 + next() * 0.022, 0.03, 0.1, 0.24, next())
    }
    // 几十颗特别亮、带光芒的
    for (let i = 0; i < 46; i++) { const r = 0.2 + next() * 0.85, b = 0.9 + next() * 1.6, th = arm(r, pickArm()) + gauss() * 0.2; stars.push({ key: 'giant', r, th, many: b }); young.push(r, th, 0, 3.7 + next() * 2, b * 0.7, b * 0.88, b * 1.15, next()) }
    // 气体：沿着旋臂的蓝光，靠里偏暖
    for (let i = 0; i < n(4200); i++) { const r = 0.06 + next() ** 0.75 * 1.0, warm = Math.max(0, 1 - r * 3.4), b = (0.006 + next() ** 2 * 0.026) * (1.3 - r * 0.8); gas.push(r, arm(Math.max(0.1, r), pickArm()) + gauss() * (0.09 + next() * 0.16), 0, 0.014 + next() ** 2 * 0.085, b * (0.34 + warm * 1.5), b * (0.72 + warm * 0.55), b * (1.65 - warm * 0.7), next()) }
    // 铺满整个盘的微光，旋臂之间不至于全黑
    for (let i = 0; i < n(1300); i++) { const r = 0.05 + next() ** 0.8 * 0.95, b = 0.0066 * (1.15 - r) ** 1.1; gas.push(r, next() * TAU, 0, 0.06 + next() * 0.12, b * (1.1 - r * 0.5), b * 0.95, b * (1.05 + r * 0.9), next()) }
    // 旁边的小伴星系，被一道淡淡的星流牵着
    { const at = [1.1, -0.42], put = (list, x, y, z, ...rest) => { x += at[0]; y += at[1]; list.push(Math.hypot(x, y), Math.atan2(y, x), z + 0.1, ...rest) }
      for (let i = 0; i < n(7000); i++) { const q = 0.09 * next() ** 1.5, a = next() < 0.75 ? 4.2 * Math.log(q / 0.008 + 0.2) + (next() < 0.5 ? 0 : Math.PI) + gauss() * 0.35 : next() * TAU, b = 0.1 + next() ** 3 * 0.55; put(old, q * Math.cos(a), q * Math.sin(a) * 0.7, gauss() * 0.006, 0.6 + next() ** 8 * 1.6, b * (1 - q * 4), b * 0.82, b * (0.7 + q * 5), next()) }
      for (let i = 0; i < 30; i++) { const q = next() * 0.06, a = next() * TAU, b = 0.03 * (1 - q * 13); put(gas, q * Math.cos(a), q * Math.sin(a), 0, 0.02 + next() * 0.04, b * 1.1, b * 0.9, b * 0.85, next()) }
      for (let i = 0; i < n(5000); i++) { const t = next(), a = 0.35 - t * 0.72, q = 0.98 + 0.18 * t; old.push(q + gauss() * 0.02, a + gauss() * 0.02, 0.1 * t + gauss() * 0.01, 0.6 + next() ** 9, 0.1, 0.15, 0.26, next()) } }
    for (let i = 0; i < 90; i++) { const r = next() ** 1.6 * 0.13, b = 0.008 * (1 - r * 5); gas.push(r, next() * TAU, 0, 0.08 + next() * 0.13, b * 1.3, b * 0.86, b * 0.46, next()) }
    // 尘埃带：贴着旋臂内侧，把后面的光吃掉
    for (let i = 0; i < n(12000); i++) { const r = 0.05 + next() ** 0.9 * 0.86, b = 0.03 + next() ** 3 * 0.17, side = next() < 0.86 ? (next() < 0.5 ? 0 : 2) : 1, spur = next() < 0.35 ? next() * 0.6 : 0; dust.push(r + spur * 0.06, arm(Math.max(0.1, r), side) + 0.17 - spur * (0.6 + 0.4 * Math.sin(r * 60 + side)) + gauss() * (0.035 + r * 0.05), 0, 0.006 + next() ** 2 * 0.03, b * 0.62, b * 0.84, b, next()) }
    // 背景星：远的又小又多，近的少而亮
    const far = []
    for (let i = 0; i < n(5200); i++) { const near = next() ** 3, bright = 0.1 + next() ** 5 * 1.5 + near * 0.25, warm = next() < 0.24; far.push(next(), next(), 0.15 + near, 0.75 + next() ** 12 * 2.6 + near * 0.35, bright * (warm ? 1.1 : 0.66), bright * (warm ? 0.84 : 0.84), bright * (warm ? 0.6 : 1.15), next()) }
    for (let i = 0; i < 70; i++) { const b = 0.012 + next() * 0.03; far.push(next(), next(), 3 + next() * 4, 7 + next() * 15, b * 0.45, b * 0.85, b * 1.3, next()) }
    // 能标注的地方，位置都取自上面真实画出来的东西。同类的挑最显眼的几个，彼此隔开一点
    const spots = [{ key: 'core', r: 0, th: 0 }, { key: 'bar', r: 0.13, th: 0.5 }, { key: 'arm', no: 1, r: 0.72, th: arm(0.72, 0) }, { key: 'arm', no: 2, r: 0.62, th: arm(0.62, 2) }, { key: 'spur', no: 1, r: 0.56, th: arm(0.56, 1) }, { key: 'spur', no: 2, r: 0.8, th: arm(0.8, 3) }, { key: 'dust', no: 1, r: 0.36, th: arm(0.36, 0) + 0.17 }, { key: 'dust', no: 2, r: 0.46, th: arm(0.46, 2) + 0.17 },
      { key: 'mate', r: Math.hypot(1.1, 0.42), th: Math.atan2(-0.42, 1.1), h: 0.1 }, { key: 'stream', r: 1.06, th: 0.04, h: 0.045 }, { key: 'jet', no: 1, r: 0, th: 0, h: 0.5 }, { key: 'jet', no: 2, r: 0, th: 0, h: -0.5 }]
    const away = (a, b) => Math.hypot(a.r * Math.cos(a.th) - b.r * Math.cos(b.th), a.r * Math.sin(a.th) - b.r * Math.sin(b.th))
    const pick = (list, most) => { let no = 0; for (const one of list.sort((a, b) => b.many - a.many)) { if (no >= most) break; if (one.r < 0.24 || one.r > 1 || spots.some(spot => away(spot, one) < 0.12)) continue; spots.push({ ...one, no: ++no }) } }
    pick(groups.filter(one => one.key === 'birth'), 7); pick(groups.filter(one => one.key === 'cluster'), 6); pick(stars, 5); for (const spot of spots) if (spot.key === 'giant') delete spot.many
    return { spots, sets: { old, young, gas, dust, far } }
  }

  function create(canvas) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('显卡不支持')
    gl.getExtension('OES_texture_float_linear')
    const programs = {}
    for (const [name, [vertex, fragment]] of Object.entries(SRC)) {
      const program = gl.createProgram()
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) { const shader = gl.createShader(type); gl.shaderSource(shader, source); gl.compileShader(shader); if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(name + ' ' + gl.getShaderInfoLog(shader)); gl.attachShader(program, shader) }
      gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(name + ' ' + gl.getProgramInfoLog(program))
      const at = {}; for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const { name: key } = gl.getActiveUniform(program, i); at[key] = gl.getUniformLocation(program, key) }
      programs[name] = { program, at }
    }
    const blank = gl.createVertexArray(), sets = {}
    let spots = [], level = 0, quality = 1, W = 0, H = 0, main, low, shade, deep, chain = [], clock = 0, spin = 0, open = 0, hurry = false, rush = 0, row = 0, meteors = [], nextMeteor = 1.2, shower = 7, nova = null, fallen = 0, nextNova = 9, now = { x: 0, y: 0 }, aim = { x: 0, y: 0 }
    const view = { x: 0.5, y: 0.6, size: 0.47 }, eye = { ...view }

    function load(next) {
      if (next === level) return
      level = next
      const made = scatter(level); spots = made.spots
      for (const [name, list] of Object.entries(made.sets)) {
        if (sets[name]) { gl.deleteBuffer(sets[name].buffer); gl.deleteVertexArray(sets[name].vao) }
        const vao = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.STATIC_DRAW)
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16)
        sets[name] = { vao, buffer, count: list.length / 8, list: name === 'young' ? list : null }
      }
    }
    { // 圆环
      const list = []; for (let i = 0; i <= 360; i++) list.push(1, i / 360 * TAU, 0, 0)
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); const rings = [0.62, 0.98, 1.16, 1.2]; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(rings.flatMap(r => list.map((v, i) => i % 4 === 0 ? r : v))), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); sets.ring = { vao }
    }
    const target = (w, h) => { const tex = gl.createTexture(), fbo = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const [key, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, key, value); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fbo, w, h } }
    const drop = one => { if (one) { gl.deleteTexture(one.tex); gl.deleteFramebuffer(one.fbo) } }
    const use = (name, to) => { const { program, at } = programs[name]; gl.useProgram(program); gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null); gl.viewport(0, 0, to?.w ?? canvas.width, to?.h ?? canvas.height); if (at.uRes) gl.uniform2f(at.uRes, to?.w ?? canvas.width, to?.h ?? canvas.height); return at }
    const read = (slot, at, one) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, one.tex); gl.uniform1i(at, slot) }
    const fill = () => { gl.bindVertexArray(blank); gl.drawArrays(gl.TRIANGLES, 0, 3) }

    function resize(width, height) {
      const w = Math.max(2, Math.round(width * quality)), h = Math.max(2, Math.round(height * quality))
      if (w === W && h === H) return
      W = canvas.width = w; H = canvas.height = h
      for (const one of [main, low, shade, deep, ...chain]) drop(one)
      main = target(W, H); low = target(W >> 1, H >> 1); shade = target(W >> 1, H >> 1); deep = target(W >> 2, H >> 2); chain = []
      for (let i = 1; i <= 6; i++) chain.push(target(Math.max(2, W >> i), Math.max(2, H >> i)))
    }
    const shift = () => ({ x: -now.x * W * 0.018, y: -now.y * H * 0.02 }), tiltNow = () => 0.74 + now.y * 0.17, rollNow = () => -0.3 + now.x * 0.035
    function camera(at, k = 1) {
      gl.uniform2f(at.uCenter, (eye.x * W + shift().x) * k, (eye.y * H + shift().y) * k); gl.uniform1f(at.uScale, eye.size * Math.min(W, H * 1.55) * k)
      gl.uniform1f(at.uSpin, spin); gl.uniform1f(at.uTilt, tiltNow()); gl.uniform1f(at.uYaw, now.x * 0.26); gl.uniform1f(at.uRoll, rollNow()); gl.uniform1f(at.uIn, open); if (at.uT) gl.uniform1f(at.uT, clock)
    }
    const points = (name, set, to, k, gain) => { const at = use(name, to); camera(at, k); gl.uniform1f(at.uGain, gain); if (at.uPx) gl.uniform1f(at.uPx, Math.max(0.8, H / 1000)); gl.bindVertexArray(sets[set].vao); gl.drawArrays(gl.POINTS, 0, sets[set].count) }

    function spawn() { // 流星多数从上方斜着划下来
      const left = Math.random() < 0.5, angle = (left ? -1 : 1) * (0.35 + Math.random() * 0.45), dir = [Math.sin(-angle) , -Math.cos(angle)], fire = Math.random() < 0.07, long = fire ? 2.1 : Math.random()
      if (Math.random() < 0.6) { dir[0] *= 1.9; const l = Math.hypot(...dir); dir[0] /= l; dir[1] /= l }
      meteors.push({ x: (0.05 + Math.random() * 0.9) * W - dir[0] * H * 0.25, y: H * (0.8 + Math.random() * 0.3), dir, speed: H * (fire ? 0.62 : 0.75 + Math.random() * 0.7), len: H * (0.16 + long * 0.34), wide: H / 1000 * (1.5 + long * 1.6), age: 0, life: fire ? 1.9 : 0.75 + Math.random() * 0.7 }); fallen++
    }

    function draw(dt) {
      rush += ((hurry ? 1 : 0) - rush) * Math.min(1, dt * 1.2); clock += dt; spin -= dt * (0.022 + rush * 0.2); open = Math.min(1, open + dt / 3.2)
      for (const key of ['x', 'y', 'size']) eye[key] += (view[key] - eye[key]) * Math.min(1, dt * 3)
      now.x += (aim.x - now.x) * Math.min(1, dt * 2.2); now.y += (aim.y - now.y) * Math.min(1, dt * 2.2)
      // 气体和尘埃本来就糊，用一半分辨率
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      use('puff', low); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); points('puff', 'gas', low, 0.5, 1.25)
      gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_COLOR); use('puff', shade); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT); points('puff', 'dust', shade, 0.5, 1)
      const paste = (one, mul, x = 0, y = 0) => { const at = use('copy', main); read(0, at.uA, one); gl.uniform4f(at.uMul, ...mul); gl.uniform2f(at.uMove, x, y); gl.uniform1f(at.uZoom, 0.97); fill() }
      const overlay = one => { const at = use('copy', main); read(0, at.uA, one); gl.uniform4f(at.uMul, 1, 1, 1, 1); gl.uniform2f(at.uMove, 0, 0); gl.uniform1f(at.uZoom, 1); fill() }
      gl.disable(gl.BLEND); { const at = use('deep', deep); gl.uniform1f(at.uT, clock); fill() } paste(deep, [1, 1, 1, 1], now.x * 0.004, now.y * 0.004)
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      { const at = use('far', main); gl.uniform2f(at.uMove, -now.x * 0.03, -now.y * 0.03); gl.uniform1f(at.uT, clock); gl.uniform1f(at.uPx, Math.max(0.8, H / 1000)); gl.bindVertexArray(sets.far.vao); gl.drawArrays(gl.POINTS, 0, sets.far.count) }
      overlay(low)
      const fair = Math.max(0.4, Math.min(1.25, (eye.size * Math.min(W, H * 1.55) / 655) ** 2 / Math.max(0.8, H / 1000) ** 1.2)) / Math.max(0.35, level) ** 0.6
      points('star', 'old', main, 1, fair)
      { const scale = eye.size * Math.min(W, H * 1.55), up = Math.cos(tiltNow()), roll = rollNow(), dir = [Math.sin(roll) * -1 * -1, Math.cos(roll)], core = [eye.x * W + shift().x, eye.y * H + shift().y], grow = Math.max(0, Math.min(1, open * 2.4 - 1)), at = use('jet', main); gl.bindVertexArray(blank); gl.uniform1f(at.uT, clock)
        for (const side of [1, -1]) { gl.uniform2f(at.uFrom, ...core); gl.uniform2f(at.uDir, dir[0] * side, dir[1] * side); gl.uniform1f(at.uLen, scale * up * 1.25 * grow); gl.uniform1f(at.uWide, scale * 0.24); gl.uniform1f(at.uPower, (side > 0 ? 1 : 0.55) * grow * (1.25 + rush * 0.7)); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) } }
      gl.blendFunc(gl.ZERO, gl.SRC_COLOR); overlay(shade)
      gl.blendFunc(gl.ONE, gl.ONE); points('star', 'young', main, 1, Math.sqrt(fair))
      { const at = use('ring', main); camera(at); gl.bindVertexArray(sets.ring.vao); const show = Math.max(0, open * 2 - 1); [[0.1, 0, 0.03], [0.16, 90, -0.02], [0.3, 0, 0.012], [0.3, 180, 0.012]].forEach(([a, dash, turn], i) => { gl.uniform4f(at.uCol, 0.16, 0.85, 1, a * show); gl.uniform1f(at.uDash, dash); gl.uniform1f(at.uTurn, clock * turn); gl.uniform1f(at.uGrow, 1); gl.drawArrays(gl.LINE_STRIP, i * 361, 361) }) }
      // 流星，隔一阵来一小阵流星雨
      nextMeteor -= dt * (1 + rush * 4); shower -= dt
      if (nextMeteor < 0 && open > 0.6) { spawn(); nextMeteor = shower < 0 && shower > -3 ? 0.07 + Math.random() * 0.16 : 0.5 + Math.random() * 1.5; if (shower < -3) shower = 13 + Math.random() * 14 }
      meteors = meteors.filter(one => (one.age += dt) < one.life)
      if (meteors.length) { const at = use('meteor', main); gl.bindVertexArray(blank); for (const one of meteors) { const t = one.age / one.life, go = one.age * one.speed; gl.uniform2f(at.uHead, one.x + one.dir[0] * go, one.y + one.dir[1] * go); gl.uniform2f(at.uDir, ...one.dir); gl.uniform1f(at.uLen, one.len * Math.min(1, t * 3)); gl.uniform1f(at.uWide, one.wide); gl.uniform1f(at.uLife, Math.min(1, t * 6) * (1 - t) ** 0.7); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) } }
      nextNova -= dt; if (nextNova < 0) { nova = { r: 0.3 + Math.random() * 0.6, a: Math.random() * TAU, age: 0 }; nova.spot = { key: 'nova', r: nova.r, th: nova.a }; nextNova = 8 + Math.random() * 11 }
      if (nova) { nova.age += dt; if (nova.age > 5) nova = null; else { const at = use('nova', main); camera(at); gl.uniform2f(at.uAt, nova.r, nova.a); gl.uniform1f(at.uSize, H * 0.17); gl.uniform1f(at.uAge, nova.age); gl.bindVertexArray(blank); gl.drawArrays(gl.POINTS, 0, 1) } }
      // 辉光：一层层缩小，再一层层叠回来
      gl.disable(gl.BLEND)
      let from = main; chain.forEach((to, i) => { const at = use('down', to); read(0, at.uA, from); gl.uniform2f(at.uStep, 0.5 / to.w, 0.5 / to.h); gl.uniform1f(at.uCut, i === 0 ? 0.46 : 0); fill(); from = to })
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      for (let i = chain.length - 1; i > 0; i--) { const at = use('up', chain[i - 1]); read(0, at.uA, chain[i]); gl.uniform2f(at.uStep, 1 / chain[i].w, 1 / chain[i].h); gl.uniform1f(at.uGain, 0.82); fill() }
      gl.disable(gl.BLEND); const at = use('end', null); read(0, at.uA, main); read(1, at.uB, chain[0]); read(2, at.uC, chain[2]); gl.uniform1f(at.uGlow, 0.6 + rush * 0.35); gl.uniform1f(at.uRays, 0.8 + rush * 0.3); gl.uniform2f(at.uCore, eye.x + shift().x / W, eye.y + shift().y / H); gl.uniform1f(at.uT, clock % 10); fill()
    }
    return {
      canvas, view, resize, draw,
      get size() { return [W, H] },
      detail(points_, sharp) { load(points_); if (sharp !== quality) { quality = sharp; W = 0 } },
      busy(on) { hurry = on }, look(x, y) { aim = { x, y } }, replay() { open = 0; nextMeteor = 1.6 }, /** 马上来一阵流星雨 */ rain() { shower = -0.01; nextMeteor = 0.3 },
      /** 星系上某一点现在在屏幕的哪里（0 到 1，左上角为原点），标注用 */
      where(r, th, h = 0) { const a = th + spin, yaw = now.x * 0.26, roll = rollNow(), tilt = tiltNow(); let x = r * Math.cos(a), z = r * Math.sin(a); [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)]; const y = h * Math.cos(tilt) + z * Math.sin(tilt), k = 3 / (3 - h * Math.sin(tilt) + z * Math.cos(tilt)) * eye.size * Math.min(W, H * 1.55); return [(eye.x * W + shift().x + (x * Math.cos(roll) - y * Math.sin(roll)) * k) / W, 1 - (eye.y * H + shift().y + (x * Math.sin(roll) + y * Math.cos(roll)) * k) / H] },
      /** 下一颗星：编号、离核心多远、方位、亮度 */
      sample() { const list = sets.young?.list; if (!list) return [0, 0, 0, 0]; row = (row + 97) % (list.length / 8); const i = row * 8; return [row, list[i], list[i + 1] + spin, (list[i + 4] + list[i + 5] + list[i + 6]) / 3] },
      /** 星系旋开了多少，0 到 1 */
      get open() { return open }, get spin() { return spin },
      /** 能标注的地方；超新星只在亮着的那几秒里有 */
      get spots() { return nova ? [...spots, nova.spot] : spots },
      finish() { gl.finish() },
      free() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
    }
  }
  globalThis.HoloGalaxy = { create }
})()
