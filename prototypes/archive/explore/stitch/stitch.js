import { person, projects, experience, contact, copy } from '../../../shared/content.js';

// ---------- DOM first: everything is readable without WebGL ----------
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(Boolean));
  return n;
};
const main = document.querySelector('main');
const fig = ref => copy.numbers.filter(n => n.ref === ref);
const byId = id => projects.find(p => p.id === id) || experience.find(e => e.id === id);
const big = (value, note) => [el('div', { className: value.length > 9 ? 'fig long' : 'fig', textContent: value }), el('p', { className: 'note', textContent: note })];
const list = items => el('ul', {}, ...items.map(t => el('li', { textContent: t })));
const links = pairs => el('div', { className: 'links' }, ...pairs.map(([t, href]) => el('a', { textContent: t, href })));

const stops = [{ id: 'hero', label: person.name }];
const section = (id, label, ...kids) => {
  main.append(el('section', { id: 's-' + id, tabIndex: -1 }, ...kids));
};

const [first, ...rest] = person.name.split(' ');
const readout = el('b', { textContent: '1.07x' });
section('hero', person.name,
  el('h1', {}, el('span', { textContent: first + ' ' }), el('span', { textContent: rest.join(' ') })),
  el('p', { className: 'lead', textContent: copy.person.short }),
  el('p', { className: 'readout' }, 'seam error between chunks  74x \u2192 ', readout));

function work(id, title, lead, { figure, extra = [] } = {}) {
  const d = byId(id), url = d.url;
  stops.push({ id, label: title });
  section(id, title,
    el('p', { className: 'kicker', textContent: [d.role || d.tag, d.dates].filter(Boolean).join('  /  ') }),
    ...(figure ? big(...figure) : []),
    el('h2', { textContent: title }),
    el('p', { className: 'lead', textContent: lead }),
    extra.length ? list(extra) : null,
    url ? links([[copy.site.links.repo, url]]) : null);
}
const nf = (ref, i = 0) => { const n = fig(ref)[i]; return n && [n.figure, n.line]; };

const os = byId('opensight'), al = byId('algae'), se = byId('serenade'), wf = byId('wildfire');
work('opensight', os.name, copy.projects.opensight.line, { figure: ['< 60 s', os.facts[2]], extra: [os.facts[0]] });
work('comsail', 'CoMSAIL', copy.experience.comsail.line, { figure: ['1.07x', fig('comsail')[0]?.line || 'Seam error between generated chunks relative to real data, down from 74x.'] });
work('stealth-edtech', 'Stealth EdTech', copy.experience['stealth-edtech'].line, { figure: nf('stealth-edtech') });
work('vt-nlp', 'Virginia Tech NLP', copy.experience['vt-nlp'].line, { figure: nf('vt-nlp') });
work('nomic', 'Nomic AI', copy.experience.nomic.line, { figure: nf('nomic') });
work('algae', al.name, copy.projects.algae.line, { figure: ['0.58\u20130.64', 'Cross-state AUC. Modest, above chance.'], extra: [al.facts[1], al.facts[2]] });
work('wildfire', wf.name, copy.projects.wildfire.line, { figure: ['100K+', 'NASA VIIRS and MODIS datapoints.'] });
work('serenade', se.name, copy.projects.serenade.line, { extra: [se.facts[1]] });
work('rebase', 'Rebase Labs', copy.experience.rebase.line);
work('armada', 'Armada', copy.experience.armada.line);

stops.push({ id: 'impact', label: 'Public impact' });
section('impact', 'Public impact',
  el('p', { className: 'kicker', textContent: 'Public impact  /  the base layer' }),
  ...big('$1.7M+', 'Distributed by the STEM+C Competition Grant, which I authored.'),
  el('h2', { textContent: 'STEM+C and VSAS' }),
  el('p', { className: 'lead', textContent: copy.leadership['stem-c'].line }),
  list([copy.leadership.vsas.line]));

stops.push({ id: 'contact', label: 'Contact' });
section('contact', 'Contact',
  el('p', { className: 'kicker', textContent: 'Contact' }),
  el('h2', { textContent: 'One solid piece' }),
  el('p', { className: 'lead', textContent: person.line }),
  el('a', { className: 'mail', href: 'mailto:' + contact.email, textContent: contact.email }),
  links([['GitHub', contact.github], ['LinkedIn', contact.linkedin]]));

const sections = [...main.children];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

start().catch(e => console.warn('WebGL view unavailable', e));

async function start() {
  const THREE = await import('three');
  const canvas = document.querySelector('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setClearColor(0x070a10);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, .05, 80);
  const V = (...a) => new THREE.Vector3(...a);

  const small = innerWidth < 700;
  const [nx, ny, nz] = small ? [2, 2, 2] : [4, 3, 2];
  const homes = [];
  for (let k = nz - 1; k >= 0; k--) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    homes.push(V(i - (nx - 1) / 2, (ny - 1) / 2 - j, k - (nz - 1) / 2));
  // which chunk holds which stop (front layer first, then back)
  const slot = small
    ? { opensight: 0, comsail: 1, 'stealth-edtech': 2, 'vt-nlp': 3, nomic: 4, algae: 5, wildfire: 6, serenade: 7, rebase: 4, armada: 5 }
    : { opensight: 1, comsail: 2, 'stealth-edtech': 0, 'vt-nlp': 3, nomic: 4, algae: 5, wildfire: 6, serenade: 7, rebase: 13, armada: 14 };

  const vert = `
    uniform vec3 uHome; varying vec3 vLocal, vN, vW, vLat;
    void main(){
      vLocal = position; vLat = uHome + position;
      vN = normalize(mat3(modelMatrix)*normal);
      vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz;
      gl_Position = projectionMatrix*viewMatrix*w;
    }`;
  const frag = `
    precision highp float;
    uniform float uStitch, uOpen, uHot, uTime, uDim; uniform vec3 uSeed; uniform vec2 uRes;
    varying vec3 vLocal, vN, vW, vLat;
    float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
      return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+1.),f.x),f.y),f.z); }
    float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
    void main(){
      float loose = 1.-uStitch;
      vec3 p = vLat*.85 + uSeed*loose*2.5;
      vec3 rd = normalize(vW-cameraPosition);
      vec3 warp = vec3(fbm(p), fbm(p+4.2), fbm(p+9.7));
      vec3 q = p + warp*1.9;
      // surface veins: broad river plus hairlines
      float f = fbm(q*1.15);
      float vein = pow(1.-abs(sin((q.x*.9+q.y*1.4+q.z*.7+f*3.2)*2.1)),7.);
      float hair = pow(1.-abs(fbm(q*2.3)*2.-1.),18.);
      // translucency: clouds and veins sampled below the surface
      float deep=0., glint=0.;
      for(int i=1;i<=4;i++){
        float t=float(i)*.13; vec3 s=q+rd*t;
        float c=fbm(s*1.5);
        deep += smoothstep(.42,.72,c)*(1.-t*1.3);
        glint += pow(1.-abs(sin((s.x*.9+s.y*1.4+s.z*.7+c*3.2)*2.1)),10.)*(1.-t*1.5);
      }
      vec3 stone=vec3(.045,.065,.105), marble=vec3(.62,.70,.79), glow=vec3(.424,.949,.761);
      vec3 col = mix(stone*.55, stone*1.9, smoothstep(.3,.75,f));
      col = mix(col, vec3(.20,.29,.40), clamp(deep*.34,0.,1.));
      col += vec3(.20,.36,.42)*glint*.22;
      col = mix(col, marble, clamp(vein*.82*smoothstep(.3,.6,f)+hair*.4,0.,1.));
      col *= 1.+loose*(uSeed.x-.5)*.9;
      // light
      vec3 N=normalize(vN), L=normalize(vec3(-.5,.75,.55));
      float dif=max(dot(N,L),0.);
      float spec=pow(max(dot(reflect(rd,N),L),0.),22.);
      float fres=pow(1.-abs(dot(rd,N)),3.);
      col = col*(.7+1.05*dif) + vec3(.55,.68,.8)*spec*.45 + vec3(.18,.32,.45)*fres*.6;
      // edges: a polished arris when whole, a lit seam when loose
      vec3 a=abs(vLocal); float mx=max(a.x,max(a.y,a.z)), mn=min(a.x,min(a.y,a.z)), mid=a.x+a.y+a.z-mx-mn;
      float e=.5-mid;
      col += glow*(exp(-e*90.)*1.1+exp(-e*14.)*.22)*clamp(loose*1.6+uHot*.35,0.,1.);
      // the face dissolves into a dark page as the camera arrives
      float d = fbm(vLat*2.6+3.);
      float th = uOpen*.9;
      float gone = 1.-smoothstep(th-.02,th+.02, d*.75+.12);
      // keep the stone alive where no text sits
      vec2 sc = gl_FragCoord.xy/uRes;
      float clear = uRes.x>uRes.y ? smoothstep(.28,.85,sc.x) : smoothstep(.55,.95,sc.y);
      vec3 page = vec3(.02,.03,.052) + col*mix(.16,1.35,clear);
      col = mix(col, page, gone*step(.001,uOpen));
      col += glow*exp(-abs(d*.75+.12-th)*55.)*.55*step(.02,uOpen)*(1.-smoothstep(.8,1.,uOpen));
      col *= uDim;
      col += (h(vec3(gl_FragCoord.xy,uTime))-.5)*.022;
      gl_FragColor=vec4(col,1.);
    }`;

  const res = new THREE.Vector2();
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const rnd = (i, k) => { const x = Math.sin(i * 91.7 + k * 47.3) * 43758.5; return x - Math.floor(x); };
  const make = (home, i) => {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag,
      uniforms: {
        uHome: { value: home.clone() }, uSeed: { value: V(rnd(i, 1), rnd(i, 2), rnd(i, 3)) },
        uStitch: { value: 1 }, uOpen: { value: 0 }, uHot: { value: 0 }, uTime: { value: 0 }, uDim: { value: 1 }, uRes: { value: res }
      }
    }));
    m.userData = { home, i, jit: V(rnd(i, 4) - .5, rnd(i, 5) - .5, rnd(i, 6) - .5) };
    scene.add(m);
    return m;
  };
  const chunks = homes.map(make);
  const solidHome = small ? V(2.6, -1.2, -3) : V(5.2, -1, -3.2);
  const solid = make(solidHome, 40);
  solid.position.copy(solidHome);

  // dust in the void
  const dust = new Float32Array(500 * 3).map((_, i) => (rnd(i, 7) - .5) * 26);
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dust, 3));
  scene.add(new THREE.Points(dg, new THREE.PointsMaterial({ color: 0x9fb3c8, size: .022, transparent: true, opacity: .45 })));

  // ---------- camera poses, one per stop ----------
  let W = 1, H = 1, aspect = 1, poses = [];
  const fov = 32, tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  function buildPoses() {
    const portrait = aspect < .8;
    poses = stops.map(({ id }) => {
      if (id === 'hero') {
        const dist = portrait ? (nx + 1.1) / (2 * tan * aspect) : Math.max(ny * 3.6, (nx + 2) / (2 * tan * aspect) * 1.42);
        return { t: V(0, 0, 0), yaw: -.5, pitch: .3, dist, sx: portrait ? 0 : -.26, sy: portrait ? .17 : -.02 };
      }
      if (id === 'impact') {
        const y = -(ny - 1) / 2;
        return { t: V(0, y, nz / 2 + .35), yaw: -.42, pitch: .3, dist: portrait ? (nx + 1.4) / (2 * tan * aspect) : (nx + 2) / (2 * tan * aspect) * 1.7, sx: portrait ? 0 : -.3, sy: portrait ? .22 : .1, focus: 'base', open: 0 };
      }
      if (id === 'contact') return { t: solidHome.clone(), yaw: .55, pitch: .26, dist: portrait ? 2.6 / (2 * tan * aspect) : 5, sx: portrait ? 0 : -.2, sy: portrait ? .22 : .06, open: 0 };
      const c = slot[id], home = homes[c], s = home.z > 0 ? 1 : -1;
      // just close enough that the popped face covers the frame
      const cover = .5 / (tan * Math.max(1, aspect)) * (portrait ? .96 : .97);
      return { t: home.clone().add(V(0, 0, s * 1.6)), yaw: s > 0 ? 0 : Math.PI, pitch: 0, dist: cover, sx: 0, sy: 0, focus: c, open: 1 };
    });
  }
  function resize() {
    W = innerWidth; H = canvas.clientHeight || innerHeight; aspect = W / H;
    renderer.setSize(W, H, false);
    camera.aspect = aspect;
    renderer.getDrawingBufferSize(res);
    buildPoses();
  }

  const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  function blend(a, b, x) {
    const e = ease(x), bump = Math.sin(Math.PI * e);
    const far = Math.max(6.5, a.t.distanceTo(b.t) * 2) / Math.sqrt(Math.min(1, aspect));
    const same = a.t.equals(b.t);
    return {
      // leave the face first, then travel, then dive
      t: a.t.clone().lerp(b.t, smooth(e, .12, .88)),
      yaw: lerp(a.yaw, b.yaw, e) - bump * .5,
      pitch: lerp(a.pitch, b.pitch, e) + bump * .28,
      dist: lerp(a.dist, b.dist, e) + (same ? 0 : bump * Math.max(0, far - (a.dist + b.dist) * .35)),
      sx: lerp(a.sx, b.sx, e), sy: lerp(a.sy, b.sy, e), bump
    };
  }

  // ---------- scroll, jumps, input ----------
  const scrollStop = () => {
    const y = scrollY;
    let i = 0;
    while (i < sections.length - 1 && sections[i + 1].offsetTop <= y) i++;
    if (i === sections.length - 1) return i;
    const a = sections[i].offsetTop, b = sections[i + 1].offsetTop;
    // hold at each stop, fly in the middle of the gap
    return i + clamp(((y - a) / (b - a) - .12) / .76, 0, 1);
  };
  let s = 0, jump = null, pose = null, introAt = performance.now(), hover = null;
  const go = i => {
    i = clamp(i, 0, stops.length - 1);
    if (reduced) return sections[i].scrollIntoView();
    jump = { from: pose, to: i, at: performance.now() };
    s = i;
    scrollTo({ top: sections[i].offsetTop, behavior: 'instant' });
    sections[i].focus({ preventScroll: true });
  };

  const map = document.querySelector('.map'), where = document.querySelector('.where');
  map.style.setProperty('--cols', nx);
  const buttons = [];
  const btn = (i, cls) => {
    const b = el('button', { type: 'button', className: cls || '', ariaLabel: 'Fly to ' + stops[i].label, onclick: () => go(i) });
    buttons[i] = b; map.append(b);
  };
  // silhouette: front face of the volume, then the back-layer and end pieces
  const front = [...Array(nx * ny).keys()];
  const taken = new Set();
  front.forEach(c => {
    const i = stops.findIndex((st, k) => !taken.has(k) && slot[st.id] === c);
    if (i > 0) { taken.add(i); btn(i); }
    else btn(stops.findIndex(st => st.id === 'impact'), '');
  });
  stops.forEach((st, i) => { if (st.id in slot && !taken.has(i)) btn(i, 'back'); });
  btn(stops.length - 1, 'end');

  const home = document.querySelector('.home');
  home.onclick = () => go(0);
  const near = () => Math.round(s);
  addEventListener('keydown', e => {
    if (e.key === 'Escape') go(0);
    else if (e.key === 'Enter' && near() === 0 && !e.target.closest('a,button')) go(1);
  });
  const ray = new THREE.Raycaster();
  const pick = e => {
    if (near() !== 0 || e.target.closest('a,button,nav')) return null;
    ray.setFromCamera({ x: e.clientX / W * 2 - 1, y: 1 - e.clientY / H * 2 }, camera);
    const hit = ray.intersectObjects([...chunks, solid])[0];
    if (!hit) return null;
    if (hit.object === solid) return stops.length - 1;
    const i = stops.findIndex(st => slot[st.id] === hit.object.userData.i);
    return i > 0 ? i : stops.findIndex(st => st.id === 'impact');
  };
  addEventListener('pointermove', e => { hover = pick(e); document.body.style.cursor = hover == null ? '' : 'pointer'; });
  addEventListener('click', e => { const i = pick(e); if (i != null) go(i); });
  addEventListener('resize', () => { resize(); if (reduced) draw(performance.now()); });

  // ---------- frame ----------
  let last = performance.now(), current = -1;
  function draw(now) {
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    const intro = reduced ? 1 : clamp((now - introAt - 500) / 2400, 0, 1);
    const ie = ease(intro);
    if (jump) {
      const x = clamp((now - jump.at) / 1500, 0, 1);
      pose = blend(jump.from, poses[jump.to], x);
      s = jump.to;
      if (x === 1) jump = null;
    } else {
      s = reduced ? 0 : s + (scrollStop() - s) * (1 - Math.exp(-dt * 7));
      const i = Math.min(Math.floor(s), poses.length - 2);
      pose = blend(poses[i], poses[i + 1], clamp(s - i, 0, 1));
    }
    const at = near(), arrive = jump ? smooth((now - jump.at) / 1500, .6, 1) : 1 - clamp(Math.abs(s - at) * 2.6, 0, 1);
    const target = poses[at];

    const still = 1 - clamp(s, 0, 1), sway = reduced ? 0 : still;
    const yaw = pose.yaw + Math.sin(now / 5200) * .07 * sway, pitch = pose.pitch + Math.sin(now / 6900) * .025 * sway;
    const dist = pose.dist * (1 + (1 - ie) * .12);
    camera.position.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(pose.t);
    camera.lookAt(pose.t);
    camera.fov = fov + (pose.bump || 0) * 9;
    camera.setViewOffset(W, H, pose.sx * W, pose.sy * H, W, H);

    for (const m of chunks) {
      const { home: h, i, jit } = m.userData, u = m.material.uniforms;
      const mine = target.focus === i && at > 0;
      const base = target.focus === 'base' && h.y === -(ny - 1) / 2 && h.z > 0;
      // the approached chunk comes loose on the way and reseals on arrival
      const approach = mine || base ? 1 - clamp(Math.abs(s - at) * 2, 0, 1) : 0;
      let pop = mine ? (jump ? arrive : smooth(1 - Math.abs(s - at), .15, .85)) : 0;
      const basePop = base ? (jump ? arrive : smooth(1 - Math.abs(s - at), .15, .85)) : 0;
      const loosen = mine ? (jump ? Math.sin(Math.PI * clamp((now - jump.at) / 1500, 0, 1)) : Math.sin(Math.PI * approach)) * .4 : 0;
      // intro: the lattice closes. leaving the hero, it stays whole
      const st = Math.min(ie, 1 - loosen);
      const loose = 1 - st;
      const lift = hover != null && slot[stops[hover].id] === i ? .08 : 0;
      m.position.copy(h).multiplyScalar(1 + .24 * (1 - ie)).addScaledVector(jit, (1 - ie) * .5);
      m.position.z += (h.z > 0 ? 1 : -1) * (pop * 1.6 + basePop * .55 + lift);
      m.position.y += basePop * -.12;
      m.rotation.set(jit.y * (1 - ie) * .35, jit.x * (1 - ie) * .45, jit.z * (1 - ie) * .25);
      u.uStitch.value = st;
      u.uHot.value = lift * 10 + (base ? basePop * 2.4 : 0) + (mine ? loose : 0);
      u.uOpen.value = mine ? smooth(arrive, .15, 1) : 0;
      const others = at > 0 ? (target.focus === 'base' ? (base ? 1 : .45) : mine ? 1 : lerp(1, .5, arrive)) : 1;
      u.uDim.value += (others - u.uDim.value) * Math.min(1, dt * 8 + (reduced ? 1 : 0));
      u.uTime.value = reduced ? 0 : (now % 1000) / 1000;
    }
    solid.rotation.y = stops[at].id === 'contact' && !reduced ? Math.sin(now / 4000) * .08 : 0;

    readout.textContent = intro >= 1 ? '1.07x' : (74 * Math.pow(1.07 / 74, ie)).toFixed(ie > .7 ? 2 : 1) + 'x';
    if (!reduced) sections.forEach((sec, i) => {
      const o = jump ? (i === jump.to ? smooth((now - jump.at) / 1500, .7, 1) : 0) : 1 - smooth(Math.abs(s - i), .12, .42);
      sec.style.setProperty('--o', o.toFixed(3));
      sec.style.pointerEvents = o < .3 ? 'none' : '';
    });
    if (at !== current) {
      current = at;
      buttons.forEach((b, i) => i === at ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'));
      // small screens share chunks between stops
      if (!buttons[at] && stops[at].id in slot) buttons.find((b, i) => b && slot[stops[i].id] === slot[stops[at].id])?.setAttribute('aria-current', 'step');
      where.textContent = at ? stops[at].label : '';
      home.classList.toggle('on', at > 0);
    }
    renderer.render(scene, camera);
  }

  resize();
  root.classList.add('gl');
  if (reduced) {
    draw(performance.now());
    addEventListener('scroll', () => canvas.style.visibility = scrollY > innerHeight ? 'hidden' : '', { passive: true });
    return;
  }
  root.classList.add('motion');
  renderer.setAnimationLoop(draw);
}
