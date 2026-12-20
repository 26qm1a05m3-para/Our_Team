// Team website behaviour
/* ================= Scroll reveal ================= */
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("visible"); io.unobserve(e.target); }
  });
}, { threshold: 0.15 });
document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

/* ================= Liquid glass carousel (WebGL) ================= */
const PROJECTS = [
  { title: "Brand Website", src: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900&h=1200&q=85&auto=format&fit=crop" },
  { title: "Restaurant Experience", src: "https://images.unsplash.com/photo-1514906689926-25ba6dcb584b?w=900&h=1200&q=85&auto=format&fit=crop" },
  { title: "Gym Platform", src: "https://images.unsplash.com/photo-1568557412756-7d219873dd11?w=900&h=1200&q=85&auto=format&fit=crop" },
  { title: "Fashion Store", src: "https://images.unsplash.com/photo-1581892805885-73bdd91beff0?w=900&h=1200&q=85&auto=format&fit=crop" },
  { title: "Portfolio", src: "https://images.unsplash.com/photo-1482938289607-e9573fc25ebb?w=900&h=1200&q=85&auto=format&fit=crop" },
  { title: "Mobile App", src: "https://images.unsplash.com/photo-1610846202780-b4d9837371ea?w=900&h=1200&q=85&auto=format&fit=crop" },
];

// Saved content from admin.html (falls back to the defaults above)
// Published content is embedded in the page (#site-data), so every visitor sees the last published version
let SAVED = null;
try { const d = document.getElementById("site-data"); SAVED = d ? JSON.parse(d.textContent || "null") : null; } catch (err) { SAVED = null; }
if (SAVED && SAVED.projects) PROJECTS.splice(0, PROJECTS.length, ...SAVED.projects);

function initCarousel() {
const container = document.getElementById("carousel");
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
camera.position.z = 5;

const ASPECT = 0.75;   // width / height of each panel
const GAP = 28;        // pixels between panels
const loader = new THREE.TextureLoader();
loader.setCrossOrigin("anonymous");
const blankTex = new THREE.DataTexture(new Uint8Array([230, 230, 230, 255]), 1, 1, THREE.RGBAFormat);
blankTex.needsUpdate = true;

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragmentShader = `
  uniform sampler2D uTex;
  uniform float uFocus;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv - 0.5;
    float d = length(p * vec2(1.0, 1.2));
    // Magnify toward the centre, like a glass lens
    float mag = uFocus * (1.0 - smoothstep(0.0, 0.5, d));
    vec2 uv = 0.5 + p * (1.0 - 0.28 * mag);
    vec3 col = texture2D(uTex, uv).rgb;
    // Blue glass rim that shimmers
    float ring = exp(-pow((d - 0.47) / 0.012, 2.0));
    float shimmer = 0.6 + 0.4 * sin(atan(p.y, p.x) * 12.0 + uTime * 3.0);
    col += vec3(0.0, 0.62, 1.0) * ring * uFocus * shimmer;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const geometry = new THREE.PlaneGeometry(1, 1);
const panels = PROJECTS.map((p) => {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: blankTex },
      uFocus: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader,
    fragmentShader,
  });
  const mesh = new THREE.Mesh(geometry, material);
  scene.add(mesh);
  loader.load(p.src, (tex) => {
    tex.needsUpdate = true;
    material.uniforms.uTex.value = tex;
  });
  return { mesh, project: p };
});

let W = 1, H = 1, PH = 400, total = 1;
let scroll = 0, target = 0, dragging = false, lastX = 0, moved = 0, snapTimer = null;

function resize() {
  W = container.clientWidth;
  H = container.clientHeight;
  renderer.setSize(W, H);
  camera.left = -W / 2; camera.right = W / 2;
  camera.top = H / 2; camera.bottom = -H / 2;
  camera.updateProjectionMatrix();
  PH = Math.min(H * 0.6, 440);
  panels.forEach((p) => p.mesh.scale.set(PH * ASPECT, PH, 1));
  total = panels.length * (PH * ASPECT + GAP);
}

function slot() { return PH * ASPECT + GAP; }

function snapToNearest() {
  target = Math.round(target / slot()) * slot();
}

function currentIndex() {
  const n = panels.length;
  return ((Math.round(target / slot()) % n) + n) % n;
}

function openLightbox(index) {
  const p = panels[index].project;
  document.getElementById("boxImg").src = p.src;
  document.getElementById("boxTitle").textContent = p.title;
  document.getElementById("lightbox").classList.add("open");
}

function animate(time) {
  scroll += (target - scroll) * 0.09;
  const s = slot();
  panels.forEach((p, i) => {
    let x = i * s - scroll;
    x = ((x % total) + total) % total;
    if (x > total / 2) x -= total;
    p.mesh.position.set(x, 0, 0);
    const focus = Math.max(0, 1 - Math.abs(x) / (s * 0.5));
    p.mesh.material.uniforms.uFocus.value = focus;
    p.mesh.material.uniforms.uTime.value = time / 1000;
  });
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

container.addEventListener("wheel", (e) => {
  e.preventDefault();
  target += e.deltaY + e.deltaX;
  clearTimeout(snapTimer);
  snapTimer = setTimeout(snapToNearest, 150);
}, { passive: false });

container.addEventListener("pointerdown", (e) => {
  dragging = true; lastX = e.clientX; moved = 0;
  container.setPointerCapture(e.pointerId);
});
container.addEventListener("pointermove", (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  lastX = e.clientX;
  moved += Math.abs(dx);
  target -= dx * 1.4;
  scroll = target;
});
container.addEventListener("pointerup", () => {
  if (!dragging) return;
  dragging = false;
  if (moved < 6) {
    openLightbox(currentIndex());   // a click on the centred panel
  } else {
    snapToNearest();
  }
});

document.getElementById("closeBox").addEventListener("click", () => {
  document.getElementById("lightbox").classList.remove("open");
});

window.addEventListener("resize", resize);
resize();
requestAnimationFrame(animate);

}
try { initCarousel(); } catch (err) { console.error("Carousel could not start:", err); }

/* ================= Lanyard team badges ================= */
const TEAM = [
  { name: "P.SATHWIK", role: "CSE-D", initials: "PS", color: "#E5484D", bio: "Turns messy flows into calm interfaces." },
  { name: "R.AKHIL", role: "CSE-D", initials: "RA", color: "#3E63DD", bio: "React, TypeScript, and a soft spot for spring physics." },
  { name: "TEJITH GOUD", role: "CSE-D", initials: "TG", color: "#12A594", bio: "Ships APIs that stay boring at 3 a.m." },
  { name: "MAHESWARI", role: "CSE-D", initials: "MW", color: "#8E4EC6", bio: "If you do it twice, he builds a workflow for it." },
  { name: "AKSHYA", role: "CSE-D", initials: "AK", color: "#F76B15", bio: "Keeps the team shipping and the standups short." },
];

const GRAVITY = 2600;   // pixels per second squared, tuned for a gentle swing
const DAMPING = 0.9;
const MAX_ANGLE = 1.2;
const BADGE = { event: "SHIP WEEK 26", access: "ALL ACCESS" };
if (SAVED && SAVED.team) TEAM.splice(0, TEAM.length, ...SAVED.team);
if (SAVED && SAVED.badge) Object.assign(BADGE, SAVED.badge);

// Intro (hero) text. Editable from the Intro tab in the editor.
const HERO = {
  eyebrow: "Who we are",
  title: "We build things that feel effortless.",
  subtitle: "A small team of designers, engineers, and automators shipping products end to end.",
  button: "See our work",
  anim: "rise"
};
if (SAVED && SAVED.hero) Object.assign(HERO, SAVED.hero);

function initHero() {
  const title = document.getElementById("heroTitle");
  const inner = document.getElementById("heroInner");
  document.getElementById("heroEyebrow").textContent = HERO.eyebrow;
  document.getElementById("heroText").textContent = HERO.subtitle;
  document.getElementById("heroBtn").textContent = HERO.button;

  // Split the headline into words so each word can animate in turn
  title.dataset.anim = HERO.anim;
  title.textContent = "";
  const words = HERO.title.split(/\s+/).filter(Boolean);
  words.forEach((word, i) => {
    const span = document.createElement("span");
    span.className = "w";
    span.style.setProperty("--d", `${i * 90}ms`);
    span.textContent = word;
    title.appendChild(span);
    if (i < words.length - 1) title.appendChild(document.createTextNode(" "));
  });
  requestAnimationFrame(() => requestAnimationFrame(() => title.classList.add("play")));

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Scroll: the intro gently rises, shrinks and fades as you scroll away
  const onScroll = () => {
    // measured from the headline's own position, so it stays visible when the page is scrolled down to it
    const top = (document.querySelector(".hero") || inner).getBoundingClientRect().top;
    const p = Math.min(1, Math.max(0, -top / (window.innerHeight * 0.8)));
    inner.style.transform = `translateY(${(p * -80).toFixed(1)}px) scale(${(1 - p * 0.08).toFixed(3)})`;
    inner.style.opacity = (1 - p * 0.95).toFixed(3);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Mouse: the headline tilts in 3D toward the pointer
  const hero = document.querySelector(".hero");
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    title.style.transform = `rotateY(${(x * 12).toFixed(2)}deg) rotateX(${(-y * 10).toFixed(2)}deg)`;
  });
  hero.addEventListener("pointerleave", () => { title.style.transform = ""; });
}
try { initHero(); } catch (err) { console.error("Intro could not start:", err); }

// Location card text. Editable from the Intro tab in the editor.
const LOC = { label: "Current location", name: "San Francisco, CA", coords: "37.7749° N, 122.4194° W" };
if (SAVED && SAVED.location) Object.assign(LOC, SAVED.location);

// Problem vs. Solution book. Each page has a problem side (front) and a solution side (back). Edited from the Book tab.
const BOOK_DEFAULT = [
  {
    pTitle: "Problem · Classroom today",
    pText: "A teacher marks 40 papers over a weekend. Students see grades a week later and don't know what to fix.",
    sTitle: "Solution · Our approach",
    sText: "Short concept checks give students instant hints. Teachers see a live class-wide view of what to reteach tomorrow.",
  },
  {
    pTitle: "Problem · Feedback comes too late",
    pText: "By the time marks come back, students have forgotten the question and the thinking behind it.",
    sTitle: "Solution · Feedback while it matters",
    sText: "Feedback appears right after each question, while the thinking is still fresh, so the next attempt improves.",
  },
];
let BOOK = (SAVED && Array.isArray(SAVED.book) && SAVED.book.length)
  ? SAVED.book.filter((s) => s).slice(0, 8)
  : BOOK_DEFAULT.map((s) => ({ ...s }));

function initLocation() {
  const card = document.getElementById("locCard");
  document.getElementById("locLabel").textContent = LOC.label;
  document.getElementById("locName").textContent = LOC.name;
  document.getElementById("locCoords").textContent = LOC.coords;

  // Map: roads, buildings and a pin, all drawn in place and animated by CSS
  const hRoads = [20, 35, 50, 65, 80];
  const vRoads = [15, 30, 45, 55, 70, 85];
  const buildings = [
    { top: 40, left: 10, w: 15, h: 20, d: 0.5 },
    { top: 15, left: 35, w: 12, h: 15, d: 0.6 },
    { top: 70, left: 75, w: 18, h: 18, d: 0.7 },
    { top: 20, left: 80, w: 10, h: 25, d: 0.55 },
    { top: 55, left: 5, w: 8, h: 12, d: 0.65 },
    { top: 8, left: 75, w: 14, h: 10, d: 0.75 }
  ];
  let html = "";
  hRoads.forEach((y, i) => { html += `<div class="road h" style="top:${y}%;--d:${(0.2 + i * 0.1).toFixed(2)}s"></div>`; });
  vRoads.forEach((x, i) => { html += `<div class="road v" style="left:${x}%;--d:${(0.3 + i * 0.08).toFixed(2)}s"></div>`; });
  buildings.forEach((b) => { html += `<div class="bld" style="top:${b.top}%;left:${b.left}%;width:${b.w}%;height:${b.h}%;--d:${b.d}s"></div>`; });
  html += '<div class="pin"><svg width="32" height="32" viewBox="0 0 24 24"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" fill="#34D399"/><circle cx="12" cy="9" r="2.5" fill="#fff"/></svg></div>';
  document.getElementById("locMap").innerHTML = html;

  // Click or press Enter/Space to expand or collapse
  const toggle = () => card.setAttribute("aria-expanded", String(card.classList.toggle("expanded")));
  card.addEventListener("click", toggle);
  card.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); }
  });

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  // Mouse: the card tilts in 3D toward the pointer
  const wrap = card.parentElement;
  let tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  const loop = () => {
    cx += (tx - cx) * 0.15;
    cy += (ty - cy) * 0.15;
    card.style.transform = `rotateX(${cy.toFixed(2)}deg) rotateY(${cx.toFixed(2)}deg)`;
    raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.01 ? requestAnimationFrame(loop) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };
  wrap.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    tx = Math.max(-8, Math.min(8, (dx * 8) / 50));
    ty = Math.max(-8, Math.min(8, (-dy * 8) / 50));
    kick();
  });
  wrap.addEventListener("pointerleave", () => { tx = 0; ty = 0; kick(); });
}
try { initLocation(); } catch (err) { console.error("Location card could not start:", err); }
const lanyardsEl = document.getElementById("lanyards");
const badges = TEAM.map((m, i) => {
  const L = 150 + (i % 3) * 24;   // strap length varies per person
  const el = document.createElement("div");
  el.className = "lanyard";
  el.innerHTML = `
    <div class="hook"></div>
    <div class="swing">
      <div class="strap" style="height:${L}px; background:${m.color};"><span>${BADGE.event}</span></div>
      <div class="badge" style="top:${L}px;">
        <div class="badge-inner">
          <div class="face front">
            <div class="top" style="background:${m.color};">${BADGE.access}</div>
            <div class="avatar" style="background:${m.color};">${m.photo ? `<img src="${m.photo}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;">` : m.initials}</div>
            <h3>${m.name}</h3>
            <div class="role">${m.role}</div>
            <div class="hint">Drag me · click to flip</div>
          </div>
          <div class="face back">
            <h3>${m.name}</h3>
            <div class="role">${m.role}</div>
            <p>${m.bio}</p>
          </div>
        </div>
      </div>
    </div>`;
  lanyardsEl.appendChild(el);
  return {
    el,
    swing: el.querySelector(".swing"),
    wrap: el.querySelector(".swing"),
    badge: el.querySelector(".badge"),
    L,
    th: 0,
    om: 0,
    drag: false,
    moved: 0,
    lastTh: 0,
    lastT: 0,
    flipped: false,
  };
});

function hingeOf(b) {
  const r = b.swing.getBoundingClientRect();
  return { x: r.left, y: r.top };
}

badges.forEach((b) => {
  b.badge.addEventListener("pointerdown", (e) => {
    b.drag = true;
    b.moved = 0;
    b.lastT = performance.now();
    b.badge.setPointerCapture(e.pointerId);
  });
  b.badge.addEventListener("pointermove", (e) => {
    if (!b.drag) return;
    const h = hingeOf(b);
    const dx = e.clientX - h.x;
    const dy = Math.max(8, e.clientY - h.y);
    const th = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.atan2(dx, dy)));
    const now = performance.now();
    const dt = Math.max(8, now - b.lastT) / 1000;
    b.moved += Math.abs(th - b.th) * 100;
    b.om = (th - b.th) / dt * 0.6 + b.om * 0.4;
    b.th = th;
    b.lastT = now;
  });
  const release = () => {
    if (!b.drag) return;
    b.drag = false;
    b.om = Math.max(-9, Math.min(9, b.om));
    if (b.moved < 4) {
      b.flipped = !b.flipped;
      b.badge.classList.toggle("flipped", b.flipped);
    }
  };
  b.badge.addEventListener("pointerup", release);
  b.badge.addEventListener("pointercancel", release);
});

let lastFrame = performance.now();
function swingLoop(now) {
  const dt = Math.min(1 / 30, (now - lastFrame) / 1000);
  lastFrame = now;
  badges.forEach((b) => {
    if (!b.drag) {
      const alpha = -(GRAVITY / b.L) * Math.sin(b.th) - DAMPING * b.om;
      b.om += alpha * dt;
      b.th = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, b.th + b.om * dt));
    }
    b.swing.style.transform = `rotate(${(-b.th).toFixed(4)}rad)`;
  });
  requestAnimationFrame(swingLoop);
}
requestAnimationFrame(swingLoop);

// Gentle breeze so the badges keep moving on their own
setInterval(() => {
  badges.forEach((b, i) => {
    b.om += Math.sin(Date.now() / 900 + i * 1.7) * 0.25;
  });
}, 400);

/* ============ Hidden site editor (Alt+Shift+A) ============ */
const ADMIN_PASSWORD = "admin123";   // Change this before you publish
const ADMIN_KEY = "siteData";        // Same key the site reads on load
let admData = null;
let admTab = "projects";

const admEl = document.createElement("div");
admEl.id = "adm";
admEl.innerHTML = `
  <div class="a-bar">
    <strong>Site editor</strong>
    <div>
      <button data-a="tab" data-tab="projects">Projects</button>
      <button data-a="tab" data-tab="team">Team</button>
      <button data-a="tab" data-tab="hero">Intro</button>
      <button data-a="tab" data-tab="ribbonPics">Ribbon</button>
      <button data-a="tab" data-tab="marquee">Marquee</button>
      <button data-a="tab" data-tab="book">Book</button>
      <button data-a="close">Close (Esc)</button>
    </div>
  </div>
  <div class="a-wrap">
    <div class="a-toolbar">
      <button class="a-primary" data-a="save">Publish to everyone</button>
      <button data-a="add">+ Add</button>
      <button data-a="export">Export JSON</button>
      <button data-a="import">Import JSON</button>
      <input type="file" id="a-importFile" accept="application/json" hidden />
      <button class="a-danger" data-a="reset">Reset to defaults</button>
      <span class="a-msg" id="a-msg"></span>
    </div>
    <div id="a-list"></div>
  </div>`;
document.body.appendChild(admEl);

// On-page password box (browser prompts are blocked in published previews)
const admLogin = document.createElement("div");
admLogin.id = "a-login";
admLogin.innerHTML = `
  <form id="a-loginForm">
    <h3>Editor password</h3>
    <input type="password" id="a-pw" autocomplete="current-password" />
    <div class="a-err" id="a-err"></div>
    <div class="a-row"><button class="a-primary" type="submit">Enter</button><button type="button" id="a-cancel">Cancel</button></div>
  </form>`;
document.body.appendChild(admLogin);
admLogin.addEventListener("click", (e) => { if (e.target.id === "a-cancel") admLogin.classList.remove("open"); });
admLogin.addEventListener("submit", (e) => {
  e.preventDefault();
  if (document.getElementById("a-pw").value === ADMIN_PASSWORD) {
    sessionStorage.setItem("adminOk", "1");
    admLogin.classList.remove("open");
    admShowEditor();
  } else {
    document.getElementById("a-err").textContent = "Wrong password.";
  }
});

function admEsc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function admBadgeBox() {
  const b = admData.badge;
  return `<div class="a-item" style="grid-template-columns:1fr;">
    <div class="a-fields">
      <label>Event name (printed on the lanyard strap)
        <input data-badge="event" value="${admEsc(b.event)}" />
      </label>
      <label>Access label (printed at the top of every badge)
        <input data-badge="access" value="${admEsc(b.access)}" />
      </label>
    </div>
  </div>`;
}

function admLocationBox() {
  const l = admData.location;
  return `<div class="a-item" style="grid-template-columns:1fr;"><div class="a-fields">
    <label class="a-full">Location section: small label
      <input data-loc="label" value="${admEsc(l.label)}" /></label>
    <label>Place name
      <input data-loc="name" value="${admEsc(l.name)}" /></label>
    <label>Coordinates
      <input data-loc="coords" value="${admEsc(l.coords)}" /></label>
  </div></div>`;
}

function admRibbonBox() {
  const b = admData.ribbonBg;
  const col = (k, label) => `<label>${label}<input type="color" data-rbg="${k}" value="${admEsc(b[k])}" /></label>`;
  const opt = (v, t) => `<option value="${v}"${b.preset === v ? " selected" : ""}>${t}</option>`;
  return `<div class="a-item" style="grid-template-columns:1fr;"><div class="a-fields">
    <label class="a-full">Ribbon section background (up to 12 pictures below; 3:2 pictures look best)
      <select data-rbg="preset">${opt("gradflow", "Gradflow blue waves (default)")}${opt("pearl", "Pearl aurora (matches the site)")}${opt("mist", "Soft mist")}${opt("sunset", "Sunset glow")}${opt("midnight", "Midnight aurora (dark)")}${opt("custom", "Custom colours")}</select></label>
    ${col("base", "Base colour")}${col("c1", "Glow 1")}${col("c2", "Glow 2")}${col("c3", "Glow 3")}${col("c4", "Glow 4")}${col("text", "Text colour")}
    <label>Moving glows
      <select data-rbg="anim"><option value="on"${b.anim !== "off" ? " selected" : ""}>On</option><option value="off"${b.anim === "off" ? " selected" : ""}>Off</option></select></label>
    <label class="a-full">Background image (optional, sits under the glows)
      <input type="file" accept="image/*" data-rbgup="1" /></label>
    ${b.image ? '<button data-a="clearbg">Remove background image</button>' : ""}
  </div></div>`;
}

function admConfirm(btn, action) {
  if (btn.dataset.armed === "1") return action();
  btn.dataset.armed = "1";
  const old = btn.textContent;
  btn.textContent = "Click again to confirm";
  setTimeout(() => { btn.dataset.armed = ""; btn.textContent = old; }, 3000);
}

/* ===== Publishing: the edited content is written into the page itself and published as a new version, so every visitor sees it ===== */
// The template is the page's own source, kept once in #site-tpl. Publishing fills #site-data and republishes.
function admBuildPage(data) {
  const tplEl = document.getElementById("site-tpl");
  const dataEl = document.getElementById("site-data");
  if (!tplEl || !dataEl) return null;
  let tpl = "";
  try { tpl = JSON.parse(tplEl.textContent); } catch (err) { return null; }
  if (!tpl) return null;
  const json = (v) => JSON.stringify(v).replace(/</g, "\\u003c");
  const emptyTpl = '<script type="application/json" id="site-tpl"><\/script>';
  const emptyData = '<script type="application/json" id="site-data">null<\/script>';
  return tpl
    .replace(emptyData, () => `<script type="application/json" id="site-data">${data ? json(data) : "null"}<\/script>`)
    .replace(emptyTpl, () => `<script type="application/json" id="site-tpl">${json(tpl)}<\/script>`);
}
async function admPublish(data) {
  admMsg("Publishing…");
  const html = admBuildPage(data);
  if (!html) { admMsg("Publishing works from the published link only. Use Export JSON to keep a backup."); return; }
  let art = null;
  try { art = window.claude && window.claude.use ? await window.claude.use("artifact") : null; } catch (err) { art = null; }
  if (!art) { admMsg("Only the page owner can publish. Open the published link while signed in as the owner."); return; }
  try {
    await art.publish(html);   // every open view, this one included, reloads to the new version
    admMsg("Published. Everyone now sees this version.");
  } catch (err) {
    const code = err && (err.code || err.message);
    admMsg(code === "not_granted" || code === "not_writer" ? "Only the page owner can publish." : "Could not publish. Please try again.");
  }
}

function admMsg(text) {
  document.getElementById("a-msg").textContent = text;
}

function admOpen() {
  if (sessionStorage.getItem("adminOk") === "1") return admShowEditor();
  document.getElementById("a-pw").value = "";
  document.getElementById("a-err").textContent = "";
  admLogin.classList.add("open");
  setTimeout(() => document.getElementById("a-pw").focus(), 50);
}

function admShowEditor() {
  admData = { projects: JSON.parse(JSON.stringify(PROJECTS)), team: JSON.parse(JSON.stringify(TEAM)), badge: { ...BADGE }, hero: { ...HERO }, location: { ...LOC }, ribbonPics: JSON.parse(JSON.stringify(RIBBON_PICS)), marquee: JSON.parse(JSON.stringify(MARQUEE_PICS)), ribbonBg: { ...RIBBON_BG }, book: JSON.parse(JSON.stringify(BOOK)) };
  admEl.classList.add("open");
  admRenderTabs();
  admRenderList();
}

function admClose() {
  admEl.classList.remove("open");
}

function admRenderTabs() {
  admEl.querySelectorAll("button[data-tab]").forEach((b) => b.classList.toggle("on", b.dataset.tab === admTab));
}

function admRenderList() {
  const list = document.getElementById("a-list");
  if (admTab === "hero") {
    const h = admData.hero;
    list.innerHTML = `<div class="a-item" style="grid-template-columns:1fr;"><div class="a-fields">
      <label class="a-full">Small text above the headline
        <input data-hero="eyebrow" value="${admEsc(h.eyebrow)}" /></label>
      <label class="a-full">Big headline
        <textarea data-hero="title">${admEsc(h.title)}</textarea></label>
      <label class="a-full">Subtitle
        <textarea data-hero="subtitle">${admEsc(h.subtitle)}</textarea></label>
      <label>Button text
        <input data-hero="button" value="${admEsc(h.button)}" /></label>
      <label>Headline animation
        <select data-hero="anim">
          <option value="rise">Words rise up</option>
          <option value="blur">Words blur in</option>
          <option value="flip">3D flip</option>
          <option value="off">No animation</option>
        </select></label>
    </div></div>`;
    list.querySelector("select[data-hero='anim']").value = h.anim;
    list.insertAdjacentHTML("beforeend", admLocationBox());
    return;
  }
  const items = admData[admTab];

  if (admTab === "book") {
    list.innerHTML = (items || []).map((s, i) => `
      <div class="a-item">
        <div class="a-fields">
          <label>Problem page title
            <input data-i="${i}" data-f="pTitle" value="${admEsc(s.pTitle)}" />
          </label>
          <label>Solution page title
            <input data-i="${i}" data-f="sTitle" value="${admEsc(s.sTitle)}" />
          </label>
          <label class="a-full">Problem text (front of the page)
            <textarea data-i="${i}" data-f="pText">${admEsc(s.pText)}</textarea>
          </label>
          <label class="a-full">Solution text (back of the page)
            <textarea data-i="${i}" data-f="sText">${admEsc(s.sText)}</textarea>
          </label>
        </div>
        <div class="a-actions">
          <button data-a="move" data-d="-1" data-i="${i}">↑ Up</button>
          <button data-a="move" data-d="1" data-i="${i}">↓ Down</button>
          <button class="a-danger" data-a="del" data-i="${i}">Delete</button>
        </div>
      </div>`).join("") || "<p>No pages. Click + Add.</p>";
    return;
  }

  if (admTab === "projects" || admTab === "ribbonPics" || admTab === "marquee") {
    const isRib = admTab === "ribbonPics";
    list.innerHTML = (isRib ? admRibbonBox() : "") + items.map((p, i) => `
      <div class="a-item">
        <img class="a-thumb" src="${admEsc(p.src)}" alt="" />
        <div class="a-fields">
          <label class="a-full">Project title
            <input data-i="${i}" data-f="title" value="${admEsc(p.title)}" />
          </label>
          <label class="a-full">Image URL (or upload below)
            <input data-i="${i}" data-f="src" value="${p.src.startsWith("data:") ? "(uploaded photo)" : admEsc(p.src)}" />
          </label>
          <label class="a-full">Upload a photo
            <input type="file" accept="image/*" data-i="${i}" data-up="src"${isRib || admTab === "marquee" ? ' data-crop="1"' : ""} />
          </label>
        </div>
        <div class="a-actions">
          <button data-a="move" data-d="-1" data-i="${i}">↑ Up</button>
          <button data-a="move" data-d="1" data-i="${i}">↓ Down</button>
          <button class="a-danger" data-a="del" data-i="${i}">Delete</button>
        </div>
      </div>`).join("") || "<p>No pictures. Click + Add.</p>";
  } else {
    list.innerHTML = admBadgeBox() + items.map((m, i) => `
      <div class="a-item">
        ${m.photo
          ? `<img class="a-thumb circle" src="${admEsc(m.photo)}" alt="" />`
          : `<div class="a-thumb circle" style="background:${admEsc(m.color)};">${admEsc(m.initials)}</div>`}
        <div class="a-fields">
          <label>Name
            <input data-i="${i}" data-f="name" value="${admEsc(m.name)}" />
          </label>
          <label>Role
            <input data-i="${i}" data-f="role" value="${admEsc(m.role)}" />
          </label>
          <label>Initials (shown if no photo)
            <input data-i="${i}" data-f="initials" maxlength="3" value="${admEsc(m.initials)}" />
          </label>
          <label>Badge colour
            <input type="color" data-i="${i}" data-f="color" value="${admEsc(m.color)}" />
          </label>
          <label class="a-full">Short bio (back of badge)
            <textarea data-i="${i}" data-f="bio">${admEsc(m.bio)}</textarea>
          </label>
          <label class="a-full">Upload a photo
            <input type="file" accept="image/*" data-i="${i}" data-up="photo" />
          </label>
        </div>
        <div class="a-actions">
          <button data-a="move" data-d="-1" data-i="${i}">↑ Up</button>
          <button data-a="move" data-d="1" data-i="${i}">↓ Down</button>
          ${m.photo ? `<button data-a="clearphoto" data-i="${i}">Remove photo</button>` : ""}
          <button class="a-danger" data-a="del" data-i="${i}">Delete</button>
        </div>
      </div>`).join("") || "<p>No team members. Click + Add.</p>";
  }
}

function admResizeImage(file, max = 800, ratio = 0) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        if (ratio) {
          // centre-crop to the ratio (3:2 for the ribbon) so pictures are never stretched
          canvas.width = max;
          canvas.height = Math.round(max / ratio);
          let sw = img.width, sh = img.width / ratio;
          if (sh > img.height) { sh = img.height; sw = img.height * ratio; }
          canvas.getContext("2d").drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", 0.82));
          return;
        }
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// Open with Alt+Shift+A (uses the key position, so it works on any keyboard layout). Esc closes.
document.addEventListener("keydown", (e) => {
  if (((e.altKey && e.shiftKey) || (e.ctrlKey && e.altKey)) && e.code === "KeyA") {
    e.preventDefault();
    admEl.classList.contains("open") ? admClose() : admOpen();
  } else if (e.key === "Escape" && admEl.classList.contains("open")) {
    admClose();
  }
});

// Clicks on toolbar and item buttons
admEl.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const a = btn.dataset.a;
  const i = Number(btn.dataset.i);
  const items = admData && admData[admTab];

  if (btn.dataset.tab) { admTab = btn.dataset.tab; admRenderTabs(); admRenderList(); return; }
  if (a === "close") return admClose();
  if (a === "add") {
    if (admTab === "hero") return;
    if (admTab === "book") {
      if (admData.book.length >= 8) { admMsg("The book holds up to 8 pages."); return; }
      admData.book.push({ pTitle: "Problem", pText: "Describe the problem here.", sTitle: "Solution", sText: "Describe the solution here." });
      admRenderList();
      return;
    }
    if (admTab === "marquee") {
      if (admData.marquee.length >= 30) { admMsg("The marquee holds up to 30 pictures."); return; }
      admData.marquee.push({ title: "New picture", src: "" });
      admRenderList();
      return;
    }
    if (admTab === "ribbonPics") {
      if (admData.ribbonPics.length >= 12) { admMsg("The ribbon holds up to 12 pictures."); return; }
      admData.ribbonPics.push({ title: "New picture", src: "" });
    } else if (admTab === "projects") admData.projects.push({ title: "New project", src: "" });
    else admData.team.push({ name: "New person", role: "Role", initials: "NP", color: "#3E63DD", bio: "Short bio.", photo: "" });
    admRenderList();
    return;
  }
  if (a === "move") {
    const j = i + Number(btn.dataset.d);
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    admRenderList();
  }
  if (a === "del") {
    return admConfirm(btn, () => { items.splice(i, 1); admRenderList(); });
  }
  if (a === "clearphoto") { items[i].photo = ""; admRenderList(); }
  if (a === "clearbg") { admData.ribbonBg.image = ""; admRenderList(); }
  if (a === "save") admPublish(admData);
  if (a === "export") {
    const blob = new Blob([JSON.stringify(admData, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "site-data.json";
    link.click();
    URL.revokeObjectURL(link.href);
  }
  if (a === "import") document.getElementById("a-importFile").click();
  if (a === "reset") {
    return admConfirm(btn, () => admPublish(null));
  }
});

// Typing updates the data immediately (no re-render, so focus stays put)
admEl.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.badge && admData) { admData.badge[el.dataset.badge] = el.value; return; }
  if (el.dataset.loc && admData) { admData.location[el.dataset.loc] = el.value; return; }
  if (el.dataset.hero && admData) { admData.hero[el.dataset.hero] = el.value; return; }
  if (el.dataset.rbg && admData) {
    const k = el.dataset.rbg;
    if (k === "preset" || k === "anim") return;   // handled on change
    admData.ribbonBg[k] = el.value;
    admData.ribbonBg.preset = "custom";
    const sel = admEl.querySelector('select[data-rbg="preset"]');
    if (sel) sel.value = "custom";
    return;
  }
  if (!el.dataset.f || !admData) return;
  const i = Number(el.dataset.i);
  admData[admTab][i][el.dataset.f] = el.value;
  if ((admTab === "projects" || admTab === "ribbonPics" || admTab === "marquee") && el.dataset.f === "src") {
    el.closest(".a-item").querySelector(".a-thumb").src = el.value;
  }
});

// Photo uploads, colour picks, and importing a file
admEl.addEventListener("change", async (e) => {
  const el = e.target;
  if (el.dataset.hero && admData) { admData.hero[el.dataset.hero] = el.value; return; }
  if (el.dataset.rbg === "preset" && admData) {
    const k = el.value;
    admData.ribbonBg = { ...admData.ribbonBg, ...(RIBBON_PRESETS[k] || {}), preset: k };
    admRenderList();
    return;
  }
  if (el.dataset.rbg === "anim" && admData) { admData.ribbonBg.anim = el.value; return; }
  if (el.dataset.rbgup && admData) {
    const file = el.files[0];
    if (!file) return;
    try {
      admData.ribbonBg.image = await admResizeImage(file, 1600);
      admRenderList();
      admMsg("Background image added. Click Save and update site.");
    } catch { admMsg("Could not read that image."); }
    return;
  }
  if (el.id === "a-importFile") {
    const file = el.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed.projects) || !Array.isArray(parsed.team)) throw new Error();
      parsed.badge = parsed.badge || { ...BADGE };
      parsed.hero = parsed.hero || { ...HERO };
      parsed.location = parsed.location || { ...LOC };
      parsed.ribbonPics = Array.isArray(parsed.ribbonPics) ? parsed.ribbonPics : JSON.parse(JSON.stringify(RIBBON_PICS));
      parsed.ribbonBg = parsed.ribbonBg || { ...RIBBON_BG };
      parsed.marquee = Array.isArray(parsed.marquee) ? parsed.marquee : JSON.parse(JSON.stringify(MARQUEE_PICS));
      parsed.book = Array.isArray(parsed.book) ? parsed.book : JSON.parse(JSON.stringify(BOOK));
      admData = parsed;
      admRenderList();
      admMsg("Imported. Click Save and update site to keep it.");
    } catch {
      admMsg("That file is not a valid site-data.json.");
    }
    el.value = "";
    return;
  }
  if (el.dataset.up) {
    const file = el.files[0];
    if (!file) return;
    try {
      admData[admTab][Number(el.dataset.i)][el.dataset.up] = el.dataset.crop ? await admResizeImage(file, 1000, 1.5) : await admResizeImage(file);
      admRenderList();
      admMsg("Photo added. Click Save and update site.");
    } catch {
      admMsg("Could not read that image.");
    }
  }
  if (el.dataset.f === "color") {
    admData[admTab][Number(el.dataset.i)].color = el.value;
    admRenderList();
  }
});

  // The Admin link asks for the password, then opens the editor
  document.getElementById("adminLink").addEventListener("click", function (e) {
    e.preventDefault();
    if (typeof admOpen === "function") {
      admOpen();
    } else {
      console.error("The editor could not start. Check the Console for red errors.");
    }
  });


/* ===== Soap-bubble buttons: WebGL thin-film shader ===== */
function bubbleCompile(gl, type, src) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("Bubble shader error:", gl.getShaderInfoLog(shader));
    return null;
  }
  return shader;
}

function bubbleProgram(gl, vs, fs) {
  const a = bubbleCompile(gl, gl.VERTEX_SHADER, vs);
  const b = bubbleCompile(gl, gl.FRAGMENT_SHADER, fs);
  if (!a || !b) return null;
  const prog = gl.createProgram();
  gl.attachShader(prog, a);
  gl.attachShader(prog, b);
  gl.bindAttribLocation(prog, 0, "aPos");
  gl.linkProgram(prog);
  return gl.getProgramParameter(prog, gl.LINK_STATUS) ? prog : null;
}

function initBubbleGL() {
  const probe = document.createElement("canvas");
  const probeGl = probe.getContext("webgl") || probe.getContext("experimental-webgl");
  if (!probeGl) return; // CSS fallback stays
  probeGl.getExtension("WEBGL_lose_context")?.loseContext();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const VS = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }`;

  const FS = `
    precision mediump float;
    varying vec2 vUv;
    uniform vec2 uRes;
    uniform float uTime;
    uniform vec2 uTilt;
    uniform float uHover;
    uniform float uRadius;

    float sdRound(vec2 p, vec2 b, float r) {
      vec2 q = abs(p) - b + r;
      return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
    }
    // Thin-film interference palette
    vec3 film(float t) {
      return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
    }
    void main() {
      vec2 p = (vUv - 0.5) * uRes;
      vec2 b = uRes * 0.5 - 1.0;
      float d = sdRound(p, b, min(uRadius, min(b.x, b.y)));
      float cover = 1.0 - smoothstep(-1.0, 0.8, d);
      if (cover <= 0.0) { gl_FragColor = vec4(0.0); return; }

      float depth = clamp(-d / (min(uRes.x, uRes.y) * 0.42), 0.0, 1.0);
      float rim = 1.0 - depth;
      vec2 n = vUv * 2.0 - 1.0;

      // Swirling film thickness, shifted by time and by the pointer (wobble)
      float swirl = sin(n.x * 2.6 + uTime * 0.7 + uTilt.x * 2.2) * 0.45
                  + sin(n.y * 3.4 - uTime * 0.5 + uTilt.y * 2.2) * 0.35
                  + sin((n.x * 0.7 + n.y) * 5.0 + uTime * 0.35) * 0.2;
      // Gravity drainage: film is thinner at the top, thicker at the bottom
      float drain = 1.0 - vUv.y;
      float t = 0.55 + 0.22 * swirl + 0.28 * drain + 0.2 * rim;

      vec3 iri = film(t * 1.35 + uTime * 0.02);
      float a = 0.22 + 0.3 * rim + 0.12 * uHover;
      vec3 col = mix(vec3(1.0), iri, a);
      col += vec3(0.95) * pow(rim, 3.0) * 0.55;                       // bright edge
      float hl = pow(max(0.0, 1.0 - length((vUv - vec2(0.32, 0.8)) * vec2(1.5, 2.6))), 4.0);
      col += vec3(1.0) * hl * 0.75;                                   // glossy highlight
      col = min(col, vec3(1.0));

      float alpha = clamp(cover * (0.55 + 0.4 * rim + 0.08 * uHover), 0.0, 1.0);
      gl_FragColor = vec4(col * alpha, alpha); // premultiplied
    }`;

  // Each button only holds a WebGL context while it is near the screen. Browsers allow about 16 contexts,
  // and keeping one per button all the time pushed the intro and other effects out.
  const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let active = [];
  const records = [];

  const attach = (rec) => {
    if (rec.gl) return;
    const c = document.createElement("canvas");
    c.className = "bubble-canvas";
    c.setAttribute("aria-hidden", "true");
    const gl = c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
    const prog = gl ? bubbleProgram(gl, VS, FS) : null;
    if (!prog) return;
    rec.el.prepend(c);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, quad, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = {};
    ["uRes", "uTime", "uTilt", "uHover", "uRadius"].forEach((n) => { u[n] = gl.getUniformLocation(prog, n); });
    rec.c = c;
    rec.gl = gl;
    rec.prog = prog;
    rec.u = u;
    rec.radius = 0;
    rec.el.classList.add("bubble-gl");
    sizeRec(rec);
    active.push(rec);
  };

  const detach = (rec) => {
    if (!rec.gl) return;
    rec.gl.getExtension("WEBGL_lose_context")?.loseContext();
    rec.c.remove();
    rec.gl = null;
    rec.c = null;
    active = active.filter((r) => r !== rec);
  };

  const sizeRec = (rec) => {
    if (!rec.gl) return;
    const w = rec.el.offsetWidth, h = rec.el.offsetHeight;
    rec.c.width = Math.max(1, Math.round(w * dpr));
    rec.c.height = Math.max(1, Math.round(h * dpr));
    rec.gl.viewport(0, 0, rec.c.width, rec.c.height);
    rec.radius = (Math.min(w, h) / 2) * dpr;
  };

  const ro = new ResizeObserver((entries) => entries.forEach((entry) => {
    const rec = records.find((r) => r.el === entry.target);
    if (rec) sizeRec(rec);
  }));

  const io = new IntersectionObserver((entries) => entries.forEach((entry) => {
    const rec = records.find((r) => r.el === entry.target);
    if (!rec) return;
    if (entry.isIntersecting) attach(rec);
    else detach(rec);
  }), { rootMargin: "300px 0px" });

  document.querySelectorAll(".bubble").forEach((el) => {
    const rec = { el, c: null, gl: null, prog: null, u: null, radius: 0, tx: 0, ty: 0, tilt: { x: 0, y: 0 }, hoverT: 0, hover: 0 };
    records.push(rec);
    el.addEventListener("pointermove", (e) => {
      if (!rec.gl) return;
      const r = el.getBoundingClientRect();
      rec.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      rec.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
    });
    el.addEventListener("pointerenter", () => { rec.hoverT = 1; });
    el.addEventListener("pointerleave", () => { rec.hoverT = 0; rec.tx = 0; rec.ty = 0; });
    ro.observe(el);
    io.observe(el);
  });

  const start = performance.now();
  const draw = (it, t) => {
    if (!it.c || !it.c.width) return;
    const gl = it.gl;
    gl.useProgram(it.prog);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(it.u.uRes, it.c.width, it.c.height);
    gl.uniform1f(it.u.uTime, t);
    gl.uniform2f(it.u.uTilt, it.tilt.x, it.tilt.y);
    gl.uniform1f(it.u.uHover, it.hover);
    gl.uniform1f(it.u.uRadius, it.radius);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const frame = (now) => {
    const t = (now - start) / 1000;
    active.forEach((it) => {
      it.tilt.x += (it.tx - it.tilt.x) * 0.12;
      it.tilt.y += (it.ty - it.tilt.y) * 0.12;
      it.hover += (it.hoverT - it.hover) * 0.12;
      draw(it, t);
    });
    if (!reduced) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
try { initBubbleGL(); } catch (err) { console.error("Bubble effect could not start:", err); }


/* ===== DTSD sections ===== */
try {
  // DTSD Lab nav link: smooth scroll to the new section
  const dtsdNav = document.getElementById("dtsdNav");
  // Nav scrolling is handled by the general transition below.

  // 1. Design thinking stage tabs
  const STAGES = [
    { t: "Empathize", d: "We spent time in three classrooms and talked to students and faculty. The most repeated frustration: feedback arrives too late to help." },
    { t: "Define", d: "How might we give students timely, specific feedback without adding to teacher workload?" },
    { t: "Ideate", d: "Peer-check circles, short concept checks, and a shared class progress view were the strongest ideas from our sessions." },
    { t: "Prototype", d: "We built a clickable concept check (see below) to test the core idea cheaply before any full build." },
    { t: "Test", d: "We will run the prototype with a small group of students and compare their results and confidence against the current process." }
  ];
  const tabs = document.querySelectorAll(".dtsd-tab");
  const showStage = (i) => {
    tabs.forEach((t, n) => t.setAttribute("aria-selected", String(n === i)));
    document.getElementById("stageTitle").textContent = STAGES[i].t;
    document.getElementById("stageText").textContent = STAGES[i].d;
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => showStage(i));
    tab.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const next = (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus();
      showStage(next);
    });
  });
  showStage(0);

  // 2. Problem vs. Solution book is set up in initBook() (see below)

  // 3. Prototype sandbox: 3-question concept check with instant feedback
  const QUESTIONS = [
    { q: "Which stage comes right after Define?", opts: ["Empathize", "Ideate", "Test"], a: 1, why: "Ideate follows Define: you generate solutions for the problem you defined." },
    { q: "Why build a prototype before a full product?", opts: ["To test the idea cheaply", "To skip testing", "To finish faster"], a: 0, why: "A prototype lets you learn what works before investing heavily." },
    { q: "What makes feedback useful for a student?", opts: ["A grade only", "Specific and immediate", "A summary a week later"], a: 1, why: "Specific, immediate feedback shows exactly what to fix while it still matters." }
  ];
  const quiz = document.getElementById("quiz");
  let current = 0, score = 0;
  const renderQuiz = () => {
    if (current >= QUESTIONS.length) {
      quiz.innerHTML = `<p class="quiz-score">You scored ${score} out of ${QUESTIONS.length}.</p>
        <div><button class="quiz-opt" id="quizReset">Try again</button></div>`;
      document.getElementById("quizReset").addEventListener("click", () => { current = 0; score = 0; renderQuiz(); });
      return;
    }
    const item = QUESTIONS[current];
    quiz.innerHTML = `
      <p class="quiz-q">${current + 1}. ${item.q}</p>
      <div class="quiz-opts">${item.opts.map((o, i) => `<button class="quiz-opt" data-i="${i}">${o}</button>`).join("")}</div>
      <p class="quiz-feedback" id="quizFb"></p>`;
    quiz.querySelectorAll(".quiz-opt").forEach((btn) => {
      btn.addEventListener("click", () => {
        const picked = Number(btn.dataset.i);
        const ok = picked === item.a;
        if (ok) score++;
        quiz.querySelectorAll(".quiz-opt").forEach((b) => {
          b.disabled = true;
          if (Number(b.dataset.i) === item.a) b.classList.add("right");
        });
        if (!ok) btn.classList.add("wrong");
        document.getElementById("quizFb").textContent = (ok ? "Correct. " : "Not quite. ") + item.why;
        setTimeout(() => { current++; renderQuiz(); }, 1800);
      });
    });
  };
  renderQuiz();

  // 4. Empathy wall: draggable notes plus live pinning
  const wall = document.getElementById("wall");
  const NOTES = [
    { text: "\u201CI only check my grade, not the mistakes.\u201D", by: "Grade 9 student" },
    { text: "\u201CBy the time I get my marks back, I've forgotten the question.\u201D", by: "Grade 10 student" },
    { text: "\u201CI can't mark 40 papers and still plan tomorrow's lesson.\u201D", by: "Science teacher" },
    { text: "\u201CA quick check after each topic would help me catch gaps early.\u201D", by: "Maths teacher" },
    { text: "\u201CI'd use a study timer if it kept me focused without distractions.\u201D", by: "Grade 11 student" }
  ];
  const makeNote = (n) => {
    const el = document.createElement("div");
    el.className = "note";
    el.innerHTML = `${n.text}<small>${n.by}</small>`;
    el.style.transform = `rotate(${(Math.random() * 6 - 3).toFixed(2)}deg)`;
    let ox = 0, oy = 0, sx = 0, sy = 0, drag = false;
    el.addEventListener("pointerdown", (e) => {
      drag = true; sx = e.clientX; sy = e.clientY; el.setPointerCapture(e.pointerId);
      el.style.zIndex = 5;
    });
    el.addEventListener("pointermove", (e) => {
      if (!drag) return;
      ox += e.clientX - sx; oy += e.clientY - sy;
      sx = e.clientX; sy = e.clientY;
      el.style.position = "relative";
      el.style.left = ox + "px"; el.style.top = oy + "px";
    });
    const end = () => { drag = false; };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    return el;
  };
  NOTES.forEach((n) => wall.appendChild(makeNote(n)));

  document.getElementById("pinForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("pinInput");
    const text = input.value.trim();
    if (!text) return;
    const note = makeNote({ text: "\u201C" + text.replace(/[<>]/g, "") + "\u201D", by: "Visitor" });
    wall.appendChild(note);
    input.value = "";
  });
} catch (err) {
  console.error("DTSD sections could not start:", err);
}

/* ===== Always open at the top, even after a refresh ===== */
try {
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  window.scrollTo(0, 0);
  window.addEventListener("load", () => window.scrollTo(0, 0));
  window.addEventListener("pageshow", (e) => { if (e.persisted) window.scrollTo(0, 0); });
} catch (err) {
  console.error("Scroll reset could not start:", err);
}


/* ===== DTSD opening effect: WebGL iridescent field with pointer ripples ===== */
try {
  const fx = document.getElementById("dtsdFx");
  const canvas = fx ? fx.querySelector("canvas") : null;
  const gl = canvas ? canvas.getContext("webgl", { antialias: false, alpha: false }) : null;
  if (gl) {
    const VS = "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }";
    const FS = `
      precision mediump float;
      varying vec2 vUv;
      uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uHover;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a*noise(p); p = p*2.02 + vec2(1.7, 9.2); a *= 0.5; }
        return v;
      }
      vec3 pal(float t){ return 0.5 + 0.5*cos(6.28318*(t + vec3(0.0, 0.33, 0.67))); }
      void main(){
        vec2 uv = vUv;
        vec2 p = (uv - 0.5); p.x *= uRes.x / uRes.y;
        vec2 m = (uMouse - 0.5); m.x *= uRes.x / uRes.y;
        float md = length(p - m);
        vec2 push = normalize(p - m + 1e-4) * exp(-md*4.0) * 0.25 * uHover;
        vec2 q = p*1.7 + push;
        vec2 r = vec2(fbm(q + vec2(0.0, uTime*0.05)), fbm(q + vec2(5.2,1.3) - uTime*0.04));
        float f = fbm(q + 1.8*r + uTime*0.03);
        vec3 col = pal(f*0.9 + r.x*0.6 + uTime*0.02);
        col = mix(vec3(0.97,0.97,0.99), col, 0.42 + 0.3*f);
        float band = exp(-pow((uv.y - 0.5 + 0.18*sin(uTime*0.4 + uv.x*3.0)) * 6.0, 2.0));
        col += band * 0.14;
        col += vec3(1.0) * exp(-md*6.0) * 0.28 * uHover;
        gl_FragColor = vec4(col, 1.0);
      }`;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null; }
      return s;
    };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    const prog = vs && fs ? gl.createProgram() : null;
    if (prog) {
      gl.attachShader(prog, vs); gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, "aPos");
      gl.linkProgram(prog);
      gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const U = {};
      ["uRes", "uTime", "uMouse", "uHover"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const resize = () => {
        canvas.width = Math.round(fx.clientWidth * dpr);
        canvas.height = Math.round(fx.clientHeight * dpr);
        gl.viewport(0, 0, canvas.width, canvas.height);
      };
      new ResizeObserver(resize).observe(fx);
      resize();

      let mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5, hover = 0, hoverT = 0;
      fx.addEventListener("pointermove", (e) => {
        const r = fx.getBoundingClientRect();
        tx = (e.clientX - r.left) / r.width;
        ty = 1 - (e.clientY - r.top) / r.height;
        hoverT = 1;
      });
      fx.addEventListener("pointerleave", () => { hoverT = 0; });

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const start = performance.now();
      let visible = true;
      const draw = (now) => {
        mx += (tx - mx) * 0.08; my += (ty - my) * 0.08; hover += (hoverT - hover) * 0.08;
        gl.uniform2f(U.uRes, canvas.width, canvas.height);
        gl.uniform1f(U.uTime, reduced ? 0 : (now - start) / 1000);
        gl.uniform2f(U.uMouse, mx, my);
        gl.uniform1f(U.uHover, hover);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (!reduced && visible) requestAnimationFrame(draw);
      };
      new IntersectionObserver((entries) => {
        entries.forEach((en) => {
          const was = visible;
          visible = en.isIntersecting;
          if (visible && !was) requestAnimationFrame(draw);
        });
      }).observe(fx);
      requestAnimationFrame(draw);
    }
  }
} catch (err) {
  console.error("DTSD opening effect could not start:", err);
}


/* ===== Navigation transition: minimize the page, then pop the new page up ===== */
// All page sections are gathered into one stage so the whole page can be minimized as a unit.
const pageStage = (() => {
  const el = document.createElement("div");
  el.id = "stage";
  const nodes = Array.from(document.body.children).filter((n) => n.matches("section, footer, header.hero"));
  nodes.forEach((n) => el.appendChild(n));
  document.querySelector("nav").after(el);
  return el;
})();

const navTransition = (() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const EASE_IN = "cubic-bezier(.4,0,.2,1)";
  const EASE_OUT = "cubic-bezier(.16,1,.3,1)";

  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, { position: "fixed", inset: "0", pointerEvents: "none", zIndex: "45", overflow: "hidden" });
  document.body.appendChild(layer);

  // Soft iridescent tint that appears behind the minimized page
  const tint = document.createElement("div");
  Object.assign(tint.style, {
    position: "absolute", inset: "0", opacity: "0",
    background: "radial-gradient(ellipse at center, rgba(224,231,255,.85), rgba(250,236,255,.7) 45%, rgba(236,253,245,.6))",
  });
  layer.appendChild(tint);

  // Ripple from the clicked tab
  const ripple = document.createElement("div");
  Object.assign(ripple.style, {
    position: "absolute", width: "44px", height: "44px", marginLeft: "-22px", marginTop: "-22px",
    borderRadius: "50%", opacity: "0", transform: "scale(0)",
    border: "2px solid rgba(255,255,255,.95)",
    background: "radial-gradient(circle, rgba(255,255,255,0) 55%, rgba(255,255,255,.6) 70%, rgba(255,255,255,0) 72%)",
    boxShadow: "0 0 30px 6px rgba(180,220,255,.6), inset 0 0 18px rgba(255,255,255,.8)",
  });
  layer.appendChild(ripple);

  // Transform origin = the centre of the screen, measured in the stage's own coordinates
  const originFromScreenCentre = () => {
    pageStage.style.transform = "none";
    const r = pageStage.getBoundingClientRect();
    return `${window.innerWidth / 2 - r.left}px ${window.innerHeight / 2 - r.top}px`;
  };

  return {
    run(fromEl, scrollFn) {
      if (reduced) { scrollFn(0); return; }
      const r = fromEl.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy));
      ripple.style.left = cx + "px";
      ripple.style.top = cy + "px";
      ripple.animate(
        [{ transform: "scale(0)", opacity: 1 }, { transform: `scale(${(far / 22) * 1.05})`, opacity: 0 }],
        { duration: 1300, easing: EASE_OUT, fill: "forwards" }
      );

      // 1) the page minimizes: shrinks, blurs and fades, with the tint rising behind it
      pageStage.style.transformOrigin = originFromScreenCentre();
      tint.animate(
        [{ opacity: 0 }, { opacity: 0.55, offset: 0.5 }, { opacity: 0.45 }],
        { duration: 900, easing: EASE_IN, fill: "forwards" }
      );
      pageStage.animate(
        [
          { transform: "scale(1)", filter: "blur(0px) saturate(100%)", opacity: 1 },
          { transform: "scale(.92)", filter: "blur(9px) saturate(120%)", opacity: 0.75, offset: 0.4 },
          { transform: "scale(.84)", filter: "blur(16px) saturate(130%)", opacity: 0.5, offset: 0.75 },
          { transform: "scale(.8)", filter: "blur(20px) saturate(140%)", opacity: 0 },
        ],
        { duration: 900, easing: EASE_IN, fill: "forwards" }
      ).finished.then(() => {
        pageStage.getAnimations().forEach((a) => a.cancel());
        pageStage.style.transform = "scale(.8)";
        pageStage.style.filter = "blur(20px) saturate(140%)";
        pageStage.style.opacity = "0";

        // 2) the new section is placed while the page is hidden
        scrollFn(0);
        pageStage.style.transform = "";
        pageStage.style.filter = "";
        pageStage.style.opacity = "";
        pageStage.style.transformOrigin = originFromScreenCentre();

        // 3) the page pops up from the minimized size, the blur clears, and the tint fades out
        pageStage.animate(
          [
            { transform: "scale(.8)", filter: "blur(20px) saturate(140%)", opacity: 0 },
            { transform: "scale(1.02)", filter: "blur(0px) saturate(100%)", opacity: 1, offset: 0.7 },
            { transform: "scale(1)", filter: "blur(0px) saturate(100%)", opacity: 1 },
          ],
          { duration: 1100, easing: EASE_OUT, fill: "none" }
        );
        tint.animate(
          [{ opacity: 0.45 }, { opacity: 0 }],
          { duration: 1000, easing: EASE_OUT, fill: "forwards" }
        );
      });
    },
  };
})();

const smoothScrollTo = (targetY, duration = 1100) => {
  const startY = window.scrollY, distance = targetY - startY, t0 = performance.now();
  const ease = (p) => (p < 0.5 ? 16 * Math.pow(p, 5) : 1 - Math.pow(-2 * p + 2, 5) / 2);
  const step = (now) => {
    const p = Math.min(1, (now - t0) / duration);
    window.scrollTo(0, startY + distance * ease(p));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};

try {
  document.querySelectorAll('nav a[href^="#"]').forEach((link) => {
    const id = link.getAttribute("href").slice(1);
    if (!id) return; // Admin has no section; its own handler opens the login
    link.addEventListener("click", (e) => {
      const target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      // Measure the destination now, before the page starts to minimize
      const navH = document.querySelector("nav").offsetHeight;
      const y = target.getBoundingClientRect().top + window.scrollY - navH - 8;
      const maxY = document.documentElement.scrollHeight - window.innerHeight;
      const goal = Math.max(0, Math.min(maxY, y));
      navTransition.run(link, (duration) => {
        if (duration) smoothScrollTo(goal, duration); else window.scrollTo(0, goal);
      });
      history.replaceState(null, "", "#" + id);
    });
  });
} catch (err) {
  console.error("Navigation transition could not start:", err);
}

/* ===== Entry intro: shown on every open and refresh ===== */
(function entryIntro() {
  return; // retired: the scroll-driven THINKORA portal (#tk-intro) replaces this overlay
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const BRAND = "THINKORA";
  const ov = document.createElement("div");
  ov.id = "intro";
  ov.setAttribute("aria-hidden", "true");
  ov.innerHTML = `
    <canvas></canvas>
    <div class="intro-core">
      <div class="intro-ring"></div>
      <div class="intro-word">${[...BRAND].map((ch) => `<span>${ch === " " ? "&nbsp;" : ch}</span>`).join("")}</div>
      <div class="intro-sub">Designing for effortless</div>
    </div>`;
  document.body.appendChild(ov);
  document.body.style.overflow = "hidden";

  const canvas = ov.querySelector("canvas");
  const core = ov.querySelector(".intro-core");
  const ring = ov.querySelector(".intro-ring");
  const sub = ov.querySelector(".intro-sub");
  const letters = Array.from(ov.querySelectorAll(".intro-word span"));
  const EASE = "cubic-bezier(.16,1,.3,1)";

  // Liquid iridescent backdrop (WebGL), fading in and out with the sequence
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  let prog = null, U = {};
  if (gl) {
    const VS = "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }";
    const FS = `
      precision mediump float;
      varying vec2 vUv;
      uniform vec2 uRes; uniform float uTime; uniform float uFade;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a*noise(p); p = p*2.02 + vec2(1.7, 9.2); a *= 0.5; }
        return v;
      }
      vec3 pal(float t){ return 0.5 + 0.5*cos(6.28318*(t + vec3(0.0, 0.33, 0.67))); }
      void main(){
        vec2 p = (vUv - 0.5); p.x *= uRes.x / uRes.y;
        vec2 q = p*1.5;
        vec2 r = vec2(fbm(q + vec2(0.0, uTime*0.08)), fbm(q + vec2(5.2,1.3) - uTime*0.06));
        float f = fbm(q + 1.8*r + uTime*0.05);
        vec3 col = pal(f*0.9 + r.x*0.6 + uTime*0.03);
        col = mix(vec3(0.97,0.97,0.99), col, clamp((0.6 + 0.5*f) * uFade, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (vs && fs) {
      prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, "aPos"); gl.linkProgram(prog); gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ["uRes", "uTime", "uFade"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    }
  }
  const resize = () => {
    // Half resolution: the backdrop is soft by design, and this keeps the motion smooth
    canvas.width = Math.max(1, Math.round(window.innerWidth * 0.5));
    canvas.height = Math.max(1, Math.round(window.innerHeight * 0.5));
    if (gl) gl.viewport(0, 0, canvas.width, canvas.height);
  };
  resize();
  window.addEventListener("resize", resize);

  // Choreography: letters form, ring spins out, subtitle appears, then the zoom-dissolve
  letters.forEach((el, i) => el.animate(
    [
      { opacity: 0, transform: "translateY(60px) rotateX(-80deg)", filter: "blur(14px)" },
      { opacity: 1, transform: "translateY(0) rotateX(0deg)", filter: "blur(0px)" },
    ],
    { duration: 950, delay: 350 + i * 70, easing: EASE, fill: "both" }
  ));
  ring.animate(
    [
      { opacity: 0, transform: "scale(.3) rotate(0deg)" },
      { opacity: 1, transform: "scale(1) rotate(200deg)", offset: 0.45 },
      { opacity: 0.6, transform: "scale(1.15) rotate(300deg)", offset: 0.75 },
      { opacity: 0, transform: "scale(1.4) rotate(360deg)" },
    ],
    { duration: 2300, delay: 800, easing: "cubic-bezier(.22,1,.36,1)", fill: "both" }
  );
  sub.animate(
    [{ opacity: 0, letterSpacing: ".6em" }, { opacity: 1, letterSpacing: ".35em" }],
    { duration: 1100, delay: 1200, easing: EASE, fill: "both" }
  );
  core.animate(
    [
      { opacity: 1, transform: "scale(1)", filter: "blur(0px)" },
      { opacity: 0, transform: "scale(1.2)", filter: "blur(18px)" },
    ],
    { duration: 1300, delay: 2750, easing: "cubic-bezier(.45,0,.2,1)", fill: "both" }
  );

  const t0 = performance.now();
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    document.body.style.overflow = "";
    ov.remove();
  };
  const tick = (now) => {
    if (done) return;
    const t = now - t0;
    if (gl && prog) {
      const fade = smooth(0, 700, t) * (1 - smooth(2800, 4000, t));
      gl.useProgram(prog);
      gl.uniform2f(U.uRes, canvas.width, canvas.height);
      gl.uniform1f(U.uTime, t / 1000);
      gl.uniform1f(U.uFade, fade);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (t < 4000) requestAnimationFrame(tick);
    else ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).finished.then(finish);
  };
  requestAnimationFrame(tick);

  // Click or key press skips the intro
  const skip = () => {
    ov.style.pointerEvents = "none";
    ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: "forwards" }).finished.then(finish);
  };
  ov.addEventListener("click", skip);
  window.addEventListener("keydown", skip, { once: true });
})();


/* ===== Closing title: back to top ===== */
try {
  const backTop = document.getElementById("backTop");
  if (backTop) backTop.addEventListener("click", (e) => {
    e.preventDefault();
    smoothScrollTo(0, 1200);
    history.replaceState(null, "", "#");
  });
} catch (err) {
  console.error("Back to top could not start:", err);
}

/* ===== First page background: live liquid field behind the headline ===== */
try {
  const hero = document.querySelector("header.hero");
  const canvas = document.createElement("canvas");
  canvas.className = "hero-fx";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false });
  if (gl) {
    const VS = "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }";
    const FS = `
      precision mediump float;
      varying vec2 vUv;
      uniform vec2 uRes; uniform float uTime; uniform vec2 uMouse; uniform float uHover;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a*noise(p); p = p*2.02 + vec2(1.7, 9.2); a *= 0.5; }
        return v;
      }
      vec3 pal(float t){ return 0.5 + 0.5*cos(6.28318*(t + vec3(0.0, 0.33, 0.67))); }
      void main(){
        vec2 p = (vUv - 0.5); p.x *= uRes.x / uRes.y;
        vec2 m = (uMouse - 0.5); m.x *= uRes.x / uRes.y;
        float md = length(p - m);
        vec2 push = normalize(p - m + 1e-4) * exp(-md*3.5) * 0.18 * uHover;
        float t = uTime * 0.06;
        vec2 q = p*1.4 + push;
        vec2 w = vec2(fbm(q + vec2(0.0, t)), fbm(q + vec2(4.1, 1.7) - t));
        float f = fbm(q + 1.6*w + vec2(t*0.7, -t*0.4));
        float ridge = 1.0 - abs(sin(f*6.0 + uTime*0.2));           // thin-film bands
        vec3 col = pal(f*1.1 + w.x*0.5 + uTime*0.015);
        col = mix(col, vec3(1.0), ridge*0.25);
        col = mix(vec3(0.98,0.98,1.0), col, 0.5 + 0.25*f);         // veil keeps the text readable
        float vig = smoothstep(1.1, 0.2, length(p));
        col = mix(vec3(0.98), col, vig*0.9 + 0.1);
        col += vec3(1.0) * exp(-md*5.0) * 0.15 * uHover;           // glow follows the pointer
        gl_FragColor = vec4(col, 1.0);
      }`;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (vs && fs) {
      const prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, "aPos"); gl.linkProgram(prog); gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const U = {};
      ["uRes", "uTime", "uMouse", "uHover"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

      const resize = () => {
        canvas.width = Math.max(1, Math.round(hero.clientWidth * 0.6));
        canvas.height = Math.max(1, Math.round(hero.clientHeight * 0.6));
        gl.viewport(0, 0, canvas.width, canvas.height);
      };
      new ResizeObserver(resize).observe(hero);
      resize();

      let mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5, hover = 0, hoverT = 0;
      hero.addEventListener("pointermove", (e) => {
        const r = hero.getBoundingClientRect();
        tx = (e.clientX - r.left) / r.width;
        ty = 1 - (e.clientY - r.top) / r.height;
        hoverT = 1;
      });
      hero.addEventListener("pointerleave", () => { hoverT = 0; });

      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const start = performance.now();
      let visible = true, running = false;
      const draw = (now) => {
        mx += (tx - mx) * 0.06; my += (ty - my) * 0.06; hover += (hoverT - hover) * 0.06;
        gl.uniform2f(U.uRes, canvas.width, canvas.height);
        gl.uniform1f(U.uTime, reduced ? 0 : (now - start) / 1000);
        gl.uniform2f(U.uMouse, mx, my);
        gl.uniform1f(U.uHover, hover);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (!reduced && visible) requestAnimationFrame(draw); else running = false;
      };
      const kick = () => { if (!running) { running = true; requestAnimationFrame(draw); } };
      new IntersectionObserver((entries) => {
        entries.forEach((en) => { visible = en.isIntersecting; if (visible) kick(); });
      }).observe(hero);
      kick();
    }
  }
} catch (err) {
  console.error("First page background could not start:", err);
}

/* ===== Closing title: FluidType liquid glass lettering (port of the original component) ===== */
(function fluidTypeTitle() {
  const box = document.getElementById("fluidTitle");
  if (!box) return;
  const S = { colors: ["#0a45ff", "#22d3ee", "#e8321f", "#ff8a1f"], spill: 0.16, linger: 1, swirl: 1, aberration: 50, outline: "rgba(255,255,255,0.2)" };
  const lines = ["THINKORA"];
  const el = document.createElement("canvas");
  el.setAttribute("aria-hidden", "true");
  box.prepend(el);
  const gl = el.getContext("webgl2", { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) {
    box.innerHTML = '<span class="fallback">THINKORA</span><span class="sr-only">THINKORA</span>';
    return;
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const float = gl.getExtension("EXT_color_buffer_float");
  const still = reduced || !float;
  const words = lines.join("\n").split("\n");

  const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

  const head = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 o;
`;

  const COPY = `${head}
uniform sampler2D uTexture;
void main() { o = texture(uTexture, vUv); }`;

  // A 9-tap gaussian, one direction per pass.
  const BLUR = `${head}
uniform sampler2D uTexture;
uniform vec2 uDelta;
void main() {
  vec4 c = texture(uTexture, vUv) * 0.1633;
  vec2 d = uDelta;
  c += (texture(uTexture, vUv - d) + texture(uTexture, vUv + d)) * 0.1531; d += uDelta;
  c += (texture(uTexture, vUv - d) + texture(uTexture, vUv + d)) * 0.12245; d += uDelta;
  c += (texture(uTexture, vUv - d) + texture(uTexture, vUv + d)) * 0.0918; d += uDelta;
  c += (texture(uTexture, vUv - d) + texture(uTexture, vUv + d)) * 0.051;
  o = c;
}`;

  // The paint: a quarter-size texture that remembers the trail. xy is its velocity (0.5 is still), z and w two weights
  // that fade at different rates. Each frame the pointer is drawn as a capsule from its last position to this one, so a
  // fast flick stays one stroke, and a blurred copy pushes the paint along its own flow, so it drifts like liquid.
  const PAINT = `${head}
uniform sampler2D uLow, uPrev;
uniform vec2 uTexel;
uniform vec4 uFrom, uTo; // xy: pixels, z: radius, w: weight
uniform float uPush;
uniform vec3 uFade; // velocity, weight 1, weight 2
uniform vec2 uVel;
vec2 segment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return vec2(length(pa - ba * h), h);
}
void main() {
  vec2 s = segment(gl_FragCoord.xy, uFrom.xy, uTo.xy);
  vec2 rw = mix(uFrom.zw, uTo.zw, s.y);
  float d = (1.0 - smoothstep(-0.01, max(rw.x, 1e-4), s.x)) * step(1e-4, rw.x);
  vec2 push = (0.5 - texture(uLow, vUv).xy) * uPush;
  vec4 data = texture(uPrev, vUv + push * uTexel);
  data.xy -= 0.5;
  vec4 delta = (uFade.xxyz - 1.0) * data;
  delta += vec4(uVel * d, rw.yy * d);
  delta.zw = sign(delta.zw) * max(vec2(0.004), abs(delta.zw));
  data += delta;
  data.xy += 0.5;
  o = clamp(data, 0.0, 1.0);
}`;

  // The lens: the trail is glass over a dark, streaky field of colour. The light is smeared along the motion in nine
  // taps, each colour channel bent a different amount (the aberration), with a rainbow shift on the thin, fast parts of
  // the trail and a highlight from the trail's slope. It shows in full inside the letters and faintly outside. The
  // outline is traced from the edge of the filled letters, so overlapping contours inside the font never show.
  const DISPLAY = `${head}
uniform sampler2D uPaint, uMask, uLow;
uniform vec2 uPaintTexel, uMaskTexel;
uniform float uDisp, uSeed, uTime, spill, still;
uniform vec3 outline, c0, c1, c2, c3;
// A chrome ramp: black, into the deep colour, up to the light one, and a white highlight at the top.
vec3 ramp(vec3 deep, vec3 light, float x) {
  vec3 c = mix(vec3(0.0), deep, smoothstep(0.08, 0.42, x));
  c = mix(c, light, smoothstep(0.42, 0.78, x));
  return mix(c, vec3(1.0), smoothstep(0.93, 1.0, x));
}
// Under reduced motion there's no paint, only the resting sweep, held still.
vec4 paint(vec2 uv) {
  if (still > 0.5) return vec4(0.5, 0.5, 0.0, 0.0);
  return texture(uPaint, uv);
}
float weightAt(vec2 p) { vec4 d = paint(p); return (d.z + d.w) * 0.5; }
// What sits behind the glass: a dark chrome, like a lit scene seen through liquid. Curved streaks of light, each one
// either cool (c0 to c1) or warm (c2 to c3) and changing only in the dark between them, so it never runs through a
// rainbow. The streaks drift slowly.
vec3 scene(vec2 p) {
  vec2 q = p * vec2(4.2, 2.6);
  q += 0.5 * sin(q.yx * 1.1 + vec2(uTime * 0.16, -uTime * 0.12));
  q += 0.22 * sin(q.yx * 2.7 - uTime * 0.1);
  // Streaks alternate warm and cool, so colours only change in the dark between them and any stroke crosses both.
  float phase = q.x * 2.6 + 1.7 * sin(q.y * 1.3 + q.x * 0.4);
  float v = 0.5 + 0.5 * sin(phase);
  float k = floor((phase - 1.5708) / 6.2832 + 0.5);
  float warm = mod(k, 2.0);
  float light = pow(v, 2.4);
  return mix(ramp(c0, c1, light), ramp(c2, c3, light), warm);
}
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// How much of a letter edge there is at a point: where the filled letters change from in to out.
float edgeAt(vec2 p) {
  vec2 t = uMaskTexel * 1.5;
  float ex = texture(uMask, p + vec2(t.x, 0.0)).r - texture(uMask, p - vec2(t.x, 0.0)).r;
  float ey = texture(uMask, p + vec2(0.0, t.y)).r - texture(uMask, p - vec2(0.0, t.y)).r;
  return smoothstep(0.15, 0.8, length(vec2(ex, ey)));
}
void main() {
  float inside = texture(uMask, vUv).r;
  float ex = texture(uMask, vUv + vec2(uMaskTexel.x, 0.0)).r - texture(uMask, vUv - vec2(uMaskTexel.x, 0.0)).r;
  float ey = texture(uMask, vUv + vec2(0.0, uMaskTexel.y)).r - texture(uMask, vUv - vec2(0.0, uMaskTexel.y)).r;
  float edge = smoothstep(0.2, 0.8, length(vec2(ex, ey)));
  vec4 data = paint(vUv);
  float weight = (data.z + data.w) * 0.5;
  vec3 rgb = vec3(0.0);
  vec3 rim = vec3(0.0);
  float a = 0.0;
  float cover = smoothstep(0.004, 0.12, weight);
  if (weight > 0.004) {
    vec2 vel = (0.5 - data.xy - 0.001) * 2.0 * weight;
    float bn = hash(gl_FragCoord.xy + uSeed);
    // The glass body: a normal from the trail's thickness.
    vec2 e = uPaintTexel * 2.5;
    vec2 g = vec2(weightAt(vUv + vec2(e.x, 0.0)) - weightAt(vUv - vec2(e.x, 0.0)), weightAt(vUv + vec2(0.0, e.y)) - weightAt(vUv - vec2(0.0, e.y)));
    vec3 n = normalize(vec3(-g * 10.0, 1.0));
    float body = smoothstep(0.0, 0.5, weight);
    vec2 refr = n.xy * 0.09 * body;
    // Where the glass looks into the colour depends mostly on the trail itself and only a little on where it is on
    // screen: its slope, the way it's flowing, how thick it is, and how old each part of it is (the two weights fade
    // at different rates, so their difference grows from the head of a stroke to its tail). So the colours aren't
    // pinned in place: every stroke, anywhere and in any direction, runs through warm and cool along its length.
    // These are read from the paint's blurred copy, not the sharp one, so near the cursor (where the sharp paint
    // changes within a few pixels) the colour turns in soft bands instead of a knot of contour lines.
    vec4 soft = still > 0.5 ? vec4(0.5, 0.5, 0.0, 0.0) : texture(uLow, vUv);
    float softWeight = (soft.z + soft.w) * 0.5;
    float age = clamp(soft.z - soft.w, 0.0, 1.0);
    vec2 look = vUv * 0.3 + n.xy * 0.6 * body + (0.5 - soft.xy) * 2.2 + vec2(0.9, -0.5) * softWeight + vec2(age * 1.8, age * 0.45);
    // Nine taps along the motion, jittered so they never band, long enough that the colour smears in the direction
    // you moved; the channels split apart by the aberration.
    vec2 velocity = vel * 6.0 * uPaintTexel;
    vec2 p = look + bn * velocity;
    // The split grows with the trail's thickness, so a thin, slow trail never tears into separate red, green and blue.
    vec2 disp = (refr * uDisp * 4.0 + velocity * uDisp * 2.0 + n.xy * uDisp * 0.04) * mix(0.2, 1.0, body);
    vec3 col = vec3(0.0);
    for (int i = 0; i < 9; i++) {
      vec2 q = p + velocity * 2.0 * float(i);
      col.r += scene(q + disp).r;
      col.g += scene(q).g;
      col.b += scene(q - disp).b;
    }
    col /= 9.0;
    // Dark where you look straight through the glass, brighter towards its edges.
    float fres = pow(1.0 - n.z, 1.2);
    col *= 0.42 + fres * 2.2;
    // The glass itself: a dark gunmetal body wherever the trail is thick, so the letter reads as solid glass even
    // between the streaks of light.
    col += vec3(0.13, 0.15, 0.18) * body * (0.7 + fres) * (1.0 - min(1.0, max(col.r, max(col.g, col.b))));
    // A thin colour fringe where the trail is thin and fast, kept faint so it never turns into a rainbow.
    col += sin(vec3(vel.x + vel.y) * 40.0 + vec3(0.0, 2.0, 4.0) * 0.5 + bn * 0.6) * (1.0 - smoothstep(-0.9, 0.4, weight)) * max(abs(vel.x), abs(vel.y)) * 0.6;
    float spec = pow(max(dot(n, normalize(vec3(-0.45, 0.6, 0.9))), 0.0), 28.0);
    col += vec3(1.0, 0.98, 0.95) * spec * 1.0 * body;
    col = max(col, 0.0);
    // The bevel: the letter outlines seen through the same lens, each channel bent a different amount, so the edges
    // under the glass catch a bright rim with red and blue fringes.
    // Kept to a few pixels, so the rim stays on the real edge, and fading with the trail.
    vec2 rq = vUv - n.xy * uMaskTexel * 3.0;
    vec2 rd = (n.xy * 2.0 + normalize(vel + 1e-5) * 1.5) * uMaskTexel * (0.5 + uDisp * 10.0) * mix(0.3, 1.0, body);
    vec3 rgbRim = vec3(edgeAt(rq + rd), edgeAt(rq), edgeAt(rq - rd));
    rim = mix(vec3(dot(rgbRim, vec3(0.333))), rgbRim, 0.6) * smoothstep(0.03, 0.3, weight) * (0.5 + fres);
    // Inside the letters the glass shows in full; outside it's a dark, tinted smoke (the same light, mostly drained of
    // colour) that thins out towards its edges.
    float show = mix(spill * smoothstep(0.02, 0.45, weight), 1.0, inside);
    col = mix(mix(vec3(dot(col, vec3(0.3, 0.59, 0.11))), col, 0.45) * 0.7, col, inside);
    rgb = col * cover * show;
    // A little darkening under the glass, so it has a body even where it catches no light.
    a = clamp(max(max(rgb.r, rgb.g), rgb.b) + cover * 0.3 * show, 0.0, 1.0);
  }
  // At rest a band of light travels right to left across the words, measured from the original: half the width
  // wide, a quarter of the width a second, a new band every six seconds. Inside it the outline is lit, with a warm
  // tint on its soft edges; outside it the outline all but disappears.
  float w = fract((vUv.x + uTime * 0.25) / 1.5);
  float sweep = smoothstep(0.0, 0.14, w) * (1.0 - smoothstep(0.44, 0.6, w));
  vec3 tint = mix(vec3(1.0, 0.8, 0.74), vec3(1.0), sweep);
  float lineK = mix(0.1, 1.0, sweep);
  vec3 line = outline * tint * lineK;
  rgb += line * edge * (1.0 - cover);
  // Under the glass the outline becomes a lit bevel.
  rgb += rim * 0.85;
  float fill = (1.0 - sweep) * 0.004 * inside * (1.0 - cover);
  rgb += vec3(fill);
  a = max(a, max(max(line.r, line.g), line.b) * edge);
  a = max(a, fill);
  a = max(a, max(rim.r, max(rim.g, rim.b)) * 0.85);
  o = vec4(rgb, a);
}`;

  const hex = (h) => {
    const v = parseInt(h.replace("#", ""), 16);
    return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
  };

  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("FluidType shader:", gl.getShaderInfoLog(s));
    return s;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const shaders = [vs];
  const program = (src) => {
    const fs = compile(gl.FRAGMENT_SHADER, src);
    shaders.push(fs);
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, "aPos");
    gl.linkProgram(p);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const name = gl.getActiveUniform(p, i).name;
      u[name] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };
  const P = { copy: program(COPY), blur: program(BLUR), paint: program(PAINT), display: program(DISPLAY) };

  // One triangle that covers the screen.
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const vbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const made = [];
  // Paint targets start still: velocity 0.5, no weight.
  const target = (w, h) => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0.5, 0.5, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const t = { tex, fbo, w, h };
    made.push(t);
    return t;
  };
  const freeTargets = () => {
    made.forEach((t) => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); });
    made.length = 0;
  };

  let W = 0, H = 0, dpr = 1;
  let curr = null, prevT = null, low = null, lowTmp = null;
  const mask = gl.createTexture();

  const draw = (dest) => {
    if (dest) {
      gl.viewport(0, 0, dest.w, dest.h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, dest.fbo);
    } else {
      gl.viewport(0, 0, el.width, el.height);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const bind = (unit, t) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    return unit;
  };

  // The words as a texture, filled, at the screen's own size. The shader traces the outline from its edge.
  const paintMask = () => {
    const c = document.createElement("canvas");
    c.width = el.width;
    c.height = el.height;
    const g = c.getContext("2d");
    const cs = getComputedStyle(box);
    const family = cs.fontFamily, weight = cs.fontWeight;
    const track = parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) || 0;
    const font = (px) => {
      g.font = `${weight} ${px}px ${family}`;
      if ("letterSpacing" in g) g.letterSpacing = `${track * px}px`;
    };
    const widthAt = (px, i) => { font(px); return g.measureText(words[i]).width; };
    const widest = Math.max(...words.map((_, i) => widthAt(100, i)));
    const size = Math.min((c.width * 0.92 * 100) / Math.max(1, widest), (c.height * 0.86) / (words.length * 0.86));
    font(size);
    const cap = g.measureText("H").actualBoundingBoxAscent;
    const lead = size * 0.86;
    const top = c.height / 2 - (lead * (words.length - 1)) / 2;
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.fillStyle = "rgb(255,0,0)";
    words.forEach((w, i) => {
      const mid = top + i * lead;
      font(size);
      const x = c.width / 2 - widthAt(size, i) / 2;
      g.fillText(w, x, mid + cap / 2);
    });
    gl.bindTexture(gl.TEXTURE_2D, mask);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };

  // The pointer, in CSS pixels from the host's corner.
  const mouse = { x: 0, y: 0 }, prevMouse = { x: 0, y: 0 };
  let seen = false, fresh = true, idle = 0;
  const from = [0, 0, 0, 0], to = [0, 0, 0, 0], vel = [0, 0];

  const layout = () => {
    W = box.clientWidth;
    H = box.clientHeight;
    dpr = Math.min(1.5, window.devicePixelRatio || 1);
    el.width = Math.max(1, Math.round(W * dpr));
    el.height = Math.max(1, Math.round(H * dpr));
    if (!still) {
      freeTargets();
      curr = target(Math.max(16, Math.round(W / 4)), Math.max(16, Math.round(H / 4)));
      prevT = target(Math.max(16, Math.round(W / 4)), Math.max(16, Math.round(H / 4)));
      low = target(Math.max(8, Math.round(W / 8)), Math.max(8, Math.round(H / 8)));
      lowTmp = target(Math.max(8, Math.round(W / 8)), Math.max(8, Math.round(H / 8)));
      vel[0] = vel[1] = 0;
      fresh = true;
    }
    paintMask();
  };

  // One step of the paint: the brush grows with speed, the trail fades faster once the pointer rests, and a blurred
  // copy steers the next step.
  const step = (dt) => {
    if (!curr || !prevT || !low || !lowTmp) return;
    const f = dt * 60;
    const moved = Math.hypot(mouse.x - prevMouse.x, mouse.y - prevMouse.y);
    idle = moved > 0.5 ? 0 : idle + dt;
    let radius = 70 * Math.min(moved / 90, 1);
    if (!seen) radius = 0;
    radius = (radius / Math.max(1, H)) * curr.h;
    const fade = Math.min(Math.max((idle - 0.25) * 2, 0), 1);
    const keep = 1 / Math.max(0.2, S.linger);
    from[0] = to[0]; from[1] = to[1]; from[2] = to[2]; from[3] = to[3];
    to[0] = (mouse.x / Math.max(1, W)) * curr.w;
    to[1] = (1 - mouse.y / Math.max(1, H)) * curr.h;
    to[2] = radius;
    to[3] = 1;
    if (fresh && seen) {
      // The first stroke starts where the pointer is, not at the corner.
      from[0] = to[0]; from[1] = to[1]; from[2] = to[2]; from[3] = to[3];
      fresh = false;
    }
    const damp = Math.pow(0.8, f);
    vel[0] = vel[0] * damp + (to[0] - from[0]) * dt * 0.8;
    vel[1] = vel[1] * damp + (to[1] - from[1]) * dt * 0.8;
    prevMouse.x = mouse.x;
    prevMouse.y = mouse.y;

    [curr, prevT] = [prevT, curr];
    gl.useProgram(P.paint.p);
    const u = P.paint.u;
    gl.uniform1i(u.uPrev, bind(0, prevT));
    gl.uniform1i(u.uLow, bind(1, low));
    gl.uniform2f(u.uTexel, 1 / curr.w, 1 / curr.h);
    gl.uniform4f(u.uFrom, from[0], from[1], from[2], from[3]);
    gl.uniform4f(u.uTo, to[0], to[1], to[2], to[3]);
    gl.uniform1f(u.uPush, 22 * S.swirl);
    gl.uniform3f(u.uFade, Math.pow(0.96 - fade * 0.06, f), Math.pow(0.92 - fade * 0.1, f * keep), Math.pow(0.75 - fade * 0.1, f * keep));
    gl.uniform2f(u.uVel, vel[0], vel[1]);
    draw(curr);

    gl.useProgram(P.copy.p);
    gl.uniform1i(P.copy.u.uTexture, bind(0, curr));
    draw(low);
    gl.useProgram(P.blur.p);
    for (let i = 0; i < 2; i++) {
      gl.uniform1i(P.blur.u.uTexture, bind(0, low));
      gl.uniform2f(P.blur.u.uDelta, 1 / low.w, 0);
      draw(lowTmp);
      gl.uniform1i(P.blur.u.uTexture, bind(0, lowTmp));
      gl.uniform2f(P.blur.u.uDelta, 0, 1 / low.h);
      draw(low);
    }
  };

  const probe = document.createElement("canvas").getContext("2d");
  const parsed = new Map();
  const parseColor = (c) => {
    if (parsed.has(c)) return parsed.get(c);
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = c;
    probe.fillRect(0, 0, 1, 1);
    const d = probe.getImageData(0, 0, 1, 1).data;
    const v = [d[0] / 255, d[1] / 255, d[2] / 255, d[3] / 255];
    parsed.set(c, v);
    return v;
  };

  const show = () => {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, el.width, el.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const u = P.display.u;
    gl.useProgram(P.display.p);
    if (curr) {
      gl.uniform1i(u.uPaint, bind(0, curr));
      gl.uniform2f(u.uPaintTexel, 1 / curr.w, 1 / curr.h);
      if (low) gl.uniform1i(u.uLow, bind(3, low));
    } else gl.uniform2f(u.uPaintTexel, 4 / Math.max(1, W), 4 / Math.max(1, H));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, mask);
    gl.uniform1i(u.uMask, 1);
    gl.uniform2f(u.uMaskTexel, 1 / el.width, 1 / el.height);
    gl.uniform1f(u.spill, S.spill);
    gl.uniform1f(u.uDisp, (S.aberration / 100) * 0.2);
    gl.uniform1f(u.uSeed, still ? 0 : Math.random() * 100);
    gl.uniform1f(u.still, still ? 1 : 0);
    gl.uniform1f(u.uTime, still ? 2 : (performance.now() - born) / 1000);
    const o = parseColor(S.outline);
    gl.uniform3f(u.outline, o[0] * o[3], o[1] * o[3], o[2] * o[3]);
    const cs = S.colors.map(hex);
    gl.uniform3fv(u.c0, cs[0]);
    gl.uniform3fv(u.c1, cs[1 % cs.length]);
    gl.uniform3fv(u.c2, cs[2 % cs.length]);
    gl.uniform3fv(u.c3, cs[3 % cs.length]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
  };

  // The loop runs only while the title is on screen. The paint steps only while the trail is still fading.
  let raf = 0, then = performance.now(), running = false, visible = false, busyUntil = 0, intro = -1, pointing = false;
  const born = performance.now();
  const frame = (now) => {
    const dt = Math.min(1 / 20, Math.max(1 / 240, (now - then) / 1000));
    then = now;
    if (!still) {
      // The opening sweep: a loose figure across the words, so the effect shows before anyone touches it.
      if (intro >= 0 && !pointing) {
        const t = (now - intro) / 2600;
        if (t <= 1) {
          mouse.x = W * (0.14 + 0.72 * t);
          mouse.y = H * (0.5 + Math.sin(t * Math.PI * 2.5) * 0.12);
          if (!seen) { prevMouse.x = mouse.x; prevMouse.y = mouse.y; seen = true; fresh = true; }
          busyUntil = now + 3000;
        } else {
          intro = -2;
          seen = false;
        }
      }
      if (now < busyUntil) step(dt);
    }
    show();
    if (visible && !still) raf = requestAnimationFrame(frame);
    else running = false;
  };
  const wake = (redraw = false) => {
    if (running) return;
    if (!visible && !redraw) return;
    running = true;
    then = performance.now();
    raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && intro === -1 && !still) intro = performance.now();
    wake();
  }, { threshold: 0.25 });
  io.observe(box);

  const onMove = (e) => {
    const b = box.getBoundingClientRect();
    mouse.x = e.clientX - b.left;
    mouse.y = e.clientY - b.top;
    if (!seen || !pointing) { prevMouse.x = mouse.x; prevMouse.y = mouse.y; seen = true; fresh = true; }
    pointing = true;
    busyUntil = performance.now() + 3000;
    wake();
  };
  // Leaving lifts the brush, so coming back in elsewhere doesn't draw a line across.
  const onLeave = () => { pointing = false; seen = false; };
  box.addEventListener("pointermove", onMove);
  box.addEventListener("pointerleave", onLeave);

  let timer = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => { layout(); wake(true); }, 100);
  });
  ro.observe(box);
  document.fonts.ready.then(() => { paintMask(); wake(true); });
  layout();
})();

/* ================= Ribbon data (shared with the admin editor) ================= */
const RIBBON_IMG = "https://kedhar-components.pages.dev/helix-ribbon-hero/";
const RIBBON_PRESETS = {
  gradflow: { base: "#070f2b", c1: "#1d4ed8", c2: "#38bdf8", c3: "#1e3a8a", c4: "#0b1a44", text: "#eaf4ff" },
  pearl:    { base: "#f7f5fb", c1: "#ffb3de", c2: "#9fe8ff", c3: "#c8b6ff", c4: "#ffe2ae", text: "#15151c" },
  mist:     { base: "#eef3f8", c1: "#bcd6ff", c2: "#d4f1ea", c3: "#e2dbff", c4: "#ffffff", text: "#101827" },
  sunset:   { base: "#fff3ea", c1: "#ff9a8b", c2: "#ffd36e", c3: "#ff7eb3", c4: "#b69cff", text: "#2a1410" },
  midnight: { base: "#0b0b14", c1: "#6a3cff", c2: "#00c2ff", c3: "#ff3cac", c4: "#2b0a6b", text: "#f4f2ff" },
};
const RIBBON_DEFAULT_PICS = [
  ["client-01", "Client 01"], ["client-02", "Client 02"], ["client-03", "Client 03"], ["client-04", "Client 04"],
  ["client-05", "Client 05"], ["client-06", "Client 06"], ["client-07", "Client 07"], ["client-08", "Client 08"],
  ["client-09", "Index"], ["client-10", "Journal"], ["client-11", "Studio"], ["client-12", "Archive"],
].map(([f, title]) => ({ src: RIBBON_IMG + f + ".webp", title }));
const RIBBON_PICS = (SAVED && Array.isArray(SAVED.ribbonPics) && SAVED.ribbonPics.some((p) => p && p.src))
  ? SAVED.ribbonPics.filter((p) => p && p.src).slice(0, 12)
  : RIBBON_DEFAULT_PICS;
const MARQUEE_PICS = (SAVED && Array.isArray(SAVED.marquee) && SAVED.marquee.some((p) => p && p.src))
  ? SAVED.marquee.filter((p) => p && p.src).slice(0, 30)
  : RIBBON_DEFAULT_PICS.map((p) => ({ src: p.src, title: p.title }));
const RIBBON_BG = Object.assign({ preset: "gradflow", anim: "on", image: "assets/gradflow-fold.png" }, RIBBON_PRESETS.gradflow, (SAVED && SAVED.ribbonBg) || {});

/* ================= Helix ribbon projects (vanilla port of HelixRibbonHero) ================= */
(() => {
  const root = document.getElementById("helix-hero");
  if (!root) return;

  const IMG = RIBBON_IMG;
  // Pictures and background come from the admin editor ("Ribbon" tab). Edit the text here.
  const CFG = {
    height: "100svh",
    screens: 5,
    greeting: "Hey, I'm",
    name: "Kedhar\u2019",
    portrait: IMG + "portrait.webp",
    portraitAlt: "Portrait of Kedhareswer",
    projects: RIBBON_PICS,
    count: "( " + RIBBON_PICS.length + " projects )",
    bio: "Kedhareswer is a designer and front-end developer making interfaces, identities and motion for Client 1, Client 2 and Client 3.",
    scrollHint: "Scroll down",
  };

  // ---- motion maths (unchanged from the component) ----
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const seg = (p, a, b) => clamp01((p - a) / (b - a));
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const easeSine = (t) => 0.5 - 0.5 * Math.cos(Math.PI * t);
  const PHASE = {
    bio: [0, 0.06], split: [0.08, 0.36], helix: [0.02, 0.62], grid: [0.53, 0.63], gridStagger: 0.026,
    gridScroll: [0.8, 1], calmOut: [0.04, 0.2], calmIn: [0.42, 0.58],
  };
  const HELIX = { perTurn: 7, slices: 4, pitch: 1.34, tiltZ: -17, tiltX: -9 };
  const headline = (p) => { const t = easeInOut(seg(p, PHASE.split[0], PHASE.split[1])); return { l1: t, l2: -t, gone: t >= 1 }; };
  const helixAt = (p) => {
    const t = seg(p, PHASE.helix[0], PHASE.helix[1]);
    return { rise: easeSine(t) * 0.35 + t * 0.65, spin: -0.85 * Math.PI + t * 2.1 * Math.PI, t };
  };
  const gridCard = (p, i) => { const a = PHASE.grid[0] + i * PHASE.gridStagger; return easeOut(seg(p, a, a + (PHASE.grid[1] - PHASE.grid[0]))); };
  const gridScroll = (p) => easeInOut(seg(p, PHASE.gridScroll[0], PHASE.gridScroll[1]));
  const px = (v) => v.toFixed(2) + "px";
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // ---- build DOM ----
  const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const letters = (text, d0) => Array.from(text).map((c, i) =>
    `<span class="hrh-ch" style="animation-delay:${(d0 + i * 0.045).toFixed(3)}s">${c === " " ? '<span style="display:inline-block;width:0.12em"></span>' : esc(c)}</span>`).join("");
  const ribbon = CFG.projects.slice(0, 12).reverse();
  const tiles = CFG.projects.slice(0, 6);
  const firstWord = CFG.greeting.split(" ")[0];
  const restWords = CFG.greeting.slice(firstWord.length).trimStart();
  const full = CFG.greeting + " " + CFG.name;

  root.style.height = `calc(${CFG.height} * ${CFG.screens + 1})`;
  root.style.setProperty("--hrh-bg", RIBBON_BG.base);
  root.style.setProperty("--hrh-fg", RIBBON_BG.text);
  ["c1", "c2", "c3", "c4"].forEach((k) => root.style.setProperty("--hrh-" + k, RIBBON_BG[k]));
  root.dataset.anim = RIBBON_BG.anim === "off" ? "off" : "on";
  root.dataset.live = "0";
  root.setAttribute("aria-label", full);

  let slicesHTML = "";
  ribbon.forEach((pr, idx) => { for (let j = 0; j < HELIX.slices * 2; j++) slicesHTML += `<div class="hrh-slice hrh-s${idx}"></div>`; });
  const sliceCSS = ribbon.map((pr, idx) => `.hrh-s${idx}{background-image:url(${JSON.stringify(pr.src)})}`).join("");
  const bgImg = RIBBON_BG.image ? ` style="background-image:url(${esc(JSON.stringify(RIBBON_BG.image))})" data-img="1"` : "";

  root.innerHTML = `
    <style>${sliceCSS}</style>
    <div class="hrh-stage" style="height:${CFG.height};width:100%">
      <div class="hrh-bg" aria-hidden="true"${bgImg}><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i></div>
      <div class="hrh-view">
        <div class="hrh-scene">
          <h1 class="hrh-line" aria-label="${esc(full)}"><span data-lead style="display:inline-block">${letters(firstWord + " ", 0.08)}</span>${letters(restWords, 0.08 + (firstWord.length + 1) * 0.045)}</h1>
          <div class="hrh-port"><img src="${CFG.portrait}" alt="${esc(CFG.portraitAlt)}" width="480" height="600" draggable="false" /></div>
          <div class="hrh-line" aria-hidden="true">${letters(CFG.name, 0.3)}</div>
          <div class="hrh-group" aria-hidden="true" style="visibility:hidden"><div class="hrh-screw">${slicesHTML}</div></div>
        </div>
      </div>
      <div class="hrh-count"><span class="hrh-fade" style="display:block">${esc(CFG.count)}</span></div>
      <div class="hrh-grid">${tiles.map((pr, i) => `
        <div class="hrh-card"><div class="hrh-card-img"><img src="${pr.src}" alt="${esc(pr.title)}" width="720" height="480" loading="lazy" decoding="async" draggable="false" /></div>
        <div class="hrh-cap" style="opacity:0"><span>${esc(pr.title)}</span><span>${i + 1}/${tiles.length}</span></div></div>`).join("")}</div>
      <div class="hrh-foot"><p class="hrh-bio hrh-fade">${esc(CFG.bio)}</p><span class="hrh-hint hrh-fade">${esc(CFG.scrollHint)}</span></div>
    </div>`;

  const stage = root.querySelector(".hrh-stage");
  const view = root.querySelector(".hrh-view");
  const group = root.querySelector(".hrh-group");
  const screw = root.querySelector(".hrh-screw");
  const l1 = root.querySelector("h1.hrh-line");
  const l2 = root.querySelector("div.hrh-line");
  const port = root.querySelector(".hrh-port");
  const countEl = root.querySelector(".hrh-count");
  const foot = root.querySelector(".hrh-foot");
  const grid = root.querySelector(".hrh-grid");
  const slices = Array.from(screw.children);
  const cards = Array.from(grid.children);
  const n = ribbon.length;
  const S = HELIX.slices;

  // ---- layout (on resize / font load) ----
  const L = { W: 0, H: 0, R: 0, cw: 0, ch: 0, pitch: 0, dTheta: 0, persp: 0, zHead: 0, cols: 3, slot: [], tw: 0, th: 0, gridH: 0, top: 0, g: 0 };
  let cur = 0, goal = 0;
  const shade = new Float32Array(slices.length).fill(-1);

  function layout() {
    // sit the pinned stage just under the site's own sticky nav so nothing is hidden behind it
    const siteNav = document.querySelector("body > nav");
    const off = siteNav ? Math.round(siteNav.getBoundingClientRect().height) : 0;
    stage.style.top = off + "px";
    stage.style.height = "calc(" + CFG.height + " - " + off + "px)";
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;
    L.W = W; L.H = H;
    const mobile = W < 720;
    const g = parseFloat(getComputedStyle(foot).paddingLeft) || 24;
    L.g = g;
    const U = Math.max(Math.min(W, H * 1.6), H * 0.62);
    L.cw = U * 0.4; L.ch = L.cw / 1.5;
    L.dTheta = (Math.PI * 2) / HELIX.perTurn;
    L.R = L.cw / L.dTheta;
    L.pitch = L.ch * HELIX.pitch;
    L.persp = U * 1.05;
    view.style.perspective = px(L.persp);
    const sw = 2 * L.R * Math.sin(L.dTheta / S / 2);
    const dy = (L.pitch * (L.dTheta / S)) / (Math.PI * 2);
    const skew = (Math.atan2(dy, sw) * 180) / Math.PI;
    for (let k = 0; k < slices.length; k++) {
      const back = k % 2;
      const i = Math.floor(k / (2 * S));
      const j = Math.floor(k / 2) % S;
      const a = i * L.dTheta + (j + 0.5) * (L.dTheta / S);
      const y = -(L.pitch * a) / (Math.PI * 2);
      const el = slices[k];
      el.style.width = px(sw + 2);
      el.style.height = px(L.ch);
      el.style.backgroundSize = px(sw * S) + " " + px(L.ch);
      el.style.backgroundPosition = px(1 - (back ? S - 1 - j : j) * sw) + " 0px";
      el.style.transform = "rotateY(" + ((a * 180) / Math.PI).toFixed(3) + "deg) translate3d(" + px(-sw / 2 - 1) + "," + px(y - L.ch / 2 + dy / 2) + "," + px(L.R) + ") skewY(" + (-skew).toFixed(3) + "deg)" + (back ? " translateX(" + px(sw + 2) + ") rotateY(180deg)" : "");
    }
    L.zHead = -L.R * 0.45;
    const s = L.persp / (L.persp - L.zHead);
    l1.style.fontSize = "100px"; l2.style.fontSize = "100px";
    const w1 = l1.offsetWidth, w2 = l2.offsetWidth;
    const cap = 0.86, base = 0.925;
    const lead1 = l1.querySelector("[data-lead]");
    const o2 = lead1 ? lead1.offsetWidth / 100 : 0.5;
    const pw = cap * 0.8, gap = 0.06, lg = cap * 0.1;
    const bw = Math.max(w1 / 100 + gap + pw, o2 + w2 / 100);
    const bh = cap * 2 + lg;
    const f = Math.min((mobile ? 0.9 : 0.8) * W / bw, (mobile ? 0.36 : 0.47) * H / bh);
    const capH = cap * f;
    const left = -(bw * f) / 2 + (mobile ? 0 : W * 0.015);
    const topY = H * (mobile ? -0.08 : -0.06) - (bh * f) / 2;
    const place = (el, x, capTop) => {
      el.style.fontSize = px(f / s);
      el.dataset.x = String(x / s);
      el.dataset.y = String((capTop - base * f + capH) / s);
    };
    place(l1, left, topY);
    place(l2, left + o2 * f, topY + capH + lg * f);
    port.style.width = px((pw * f) / s);
    port.style.height = px(capH / s);
    port.dataset.x = String((left + (w1 / 100 + gap) * f) / s);
    port.dataset.y = String(topY / s);
    const chh = countEl.offsetHeight;
    const baseline2 = topY + capH * 2 + lg * f;
    countEl.style.left = px(W / 2 + left);
    countEl.style.top = px(H / 2 + (mobile ? baseline2 + 22 : baseline2 - chh));

    const cols = mobile ? 2 : 3;
    const gx = mobile ? 12 : Math.round(g * 0.9);
    const gy = mobile ? 22 : Math.round(g * 1.2);
    L.cols = cols;
    L.tw = (W - 2 * g - (cols - 1) * gx) / cols;
    L.th = L.tw / 1.5;
    const capRow = 22;
    const rows = Math.ceil(tiles.length / cols);
    L.gridH = rows * (L.th + capRow) + (rows - 1) * gy;
    L.top = mobile ? 16 : g * 1.2;
    L.slot = tiles.map((_, i) => ({ x: g + (i % cols) * (L.tw + gx), y: Math.floor(i / cols) * (L.th + capRow + gy) }));
    cards.forEach((c) => {
      const img = c.firstElementChild;
      img.style.width = px(L.tw); img.style.height = px(L.th); c.style.width = px(L.tw);
    });
    draw(true);
  }

  // ---- per frame ----
  function draw(force) {
    const p = cur;
    const { W, H } = L;
    if (!W) return;
    const calm = reduced;
    const hd = headline(p);
    const out = calm ? 1 - seg(p, PHASE.calmOut[0], PHASE.calmOut[1]) : 1;
    const shift = W * 0.95;
    const z = L.zHead;
    const s = L.persp / (L.persp - z);
    const setHead = (el, dx) => {
      el.style.transform = "translate3d(" + px(Number(el.dataset.x) + dx / s) + "," + px(Number(el.dataset.y)) + "," + px(z) + ")";
      el.style.opacity = calm ? String(out) : hd.gone ? "0" : "1";
    };
    setHead(l1, calm ? 0 : hd.l1 * shift);
    setHead(port, calm ? 0 : hd.l1 * shift);
    setHead(l2, calm ? 0 : hd.l2 * shift);
    const bioT = calm ? 1 - out : seg(p, PHASE.bio[0], PHASE.bio[1]);
    foot.style.opacity = String(1 - bioT);
    foot.style.transform = "translateY(" + px(bioT * 40) + ")";
    const cT = calm ? 1 - out : seg(p, PHASE.split[0], PHASE.split[0] + 0.08);
    countEl.style.opacity = String(1 - cT);
    countEl.style.transform = "translateX(" + px(-cT * 30) + ")";

    const hx = helixAt(p);
    if (calm || hx.t <= 0 || hx.t >= 1) {
      group.style.visibility = "hidden";
    } else {
      group.style.visibility = "visible";
      const span = (L.pitch * ((n - 1) * L.dTheta)) / (Math.PI * 2);
      const reach = H / 2 + span / 2 + L.ch * 1.6;
      const rise = reach - hx.rise * 2 * reach;
      const phi = hx.spin;
      const screwY = -(L.pitch * phi) / (Math.PI * 2);
      const centre = -(span / 2) + screwY;
      group.style.transform = "translate3d(" + px(-W * 0.04) + "," + px(rise - centre) + "," + px(-L.R) + ") rotateZ(" + HELIX.tiltZ + "deg) rotateX(" + HELIX.tiltX + "deg)";
      screw.style.transform = "rotateY(" + ((phi * 180) / Math.PI).toFixed(3) + "deg) translateY(" + px(screwY) + ")";
      for (let k = 0; k < slices.length; k++) {
        const i = Math.floor(k / (2 * S));
        const j = Math.floor(k / 2) % S;
        const a = i * L.dTheta + (j + 0.5) * (L.dTheta / S) + phi;
        const c = k % 2 ? -Math.cos(a) : Math.cos(a);
        if (c < -0.05) continue;
        const b = 0.66 + 0.34 * Math.max(0, c);
        if (force || Math.abs(b - shade[k]) > 0.015) { shade[k] = b; slices[k].style.filter = "brightness(" + b.toFixed(3) + ")"; }
      }
    }

    const scrollY = gridScroll(p);
    const avail = H - L.top - L.g;
    const landY = H * 0.4;
    const endY = L.gridH <= avail ? L.top + (avail - L.gridH) / 2 : H - L.g - L.gridH;
    const baseY = landY + (endY - landY) * scrollY;
    for (let i = 0; i < cards.length; i++) {
      const el = cards[i];
      const slot = L.slot[i];
      const t = calm ? seg(p, PHASE.calmIn[0], PHASE.calmIn[1]) : gridCard(p, i);
      if (t <= 0) { if (el.style.opacity !== "0") el.style.opacity = "0"; continue; }
      const img = el.firstElementChild;
      const cap = el.lastElementChild;
      if (calm) {
        el.style.opacity = String(t);
        el.style.transform = "translate(" + px(slot.x) + "," + px(baseY + slot.y) + ")";
        img.style.width = px(L.tw); img.style.height = px(L.th);
        cap.style.opacity = "1";
        continue;
      }
      const k = 1 - t;
      const grow = 1 + 0.4 * k;
      const w = L.tw * grow, h = L.th * grow;
      const row = Math.floor(i / L.cols), col = i % L.cols;
      const sx = slot.x - (w - L.tw) / 2;
      const sy = baseY + slot.y;
      let fromX = sx, fromY = sy;
      if (row > 0) fromY = H + h * 0.1;
      else if (col === 0) fromX = -w * 1.05;
      else if (col === L.cols - 1) fromX = W + w * 0.05;
      else fromY = -h * 1.05;
      const x = sx + (fromX - sx) * k;
      const y = sy + (fromY - sy) * k;
      img.style.width = px(w); img.style.height = px(h); el.style.width = px(w);
      el.style.opacity = String(Math.min(1, t * 3));
      img.style.filter = k > 0.01 ? "blur(" + (k * 7).toFixed(2) + "px)" : "";
      el.style.transform = "translate(" + px(x) + "," + px(y) + ") perspective(" + px(L.persp) + ") rotateX(" + (k * 16).toFixed(2) + "deg)";
      cap.style.opacity = String(seg(t, 0.8, 1));
    }
  }

  // ---- scroll loop (sleeps while off screen) ----
  const target = () => {
    const r = root.getBoundingClientRect();
    const run = r.height - stage.offsetHeight;
    return run > 0 ? clamp01(-r.top / run) : 0;
  };
  let raf = 0, last = performance.now(), visible = false;
  const tick = (now) => {
    const dt = Math.min(64, now - last);
    last = now;
    goal = target();
    if (reduced) cur = goal;
    else {
      cur += (goal - cur) * (1 - Math.exp(-dt / 110));
      if (Math.abs(goal - cur) < 0.00005) cur = goal;
    }
    draw();
    raf = visible ? requestAnimationFrame(tick) : 0;
  };
  const io = new IntersectionObserver((es) => {
    visible = es[es.length - 1].isIntersecting;
    root.dataset.live = visible ? "1" : "0";
    if (visible && !raf) { last = performance.now(); cur = target(); raf = requestAnimationFrame(tick); }
  }, { rootMargin: "100px 0px" });

  const start = () => {
    layout();
    cur = target();
    draw(true);
    root.setAttribute("data-ready", "true");
    io.observe(root);
    new ResizeObserver(() => layout()).observe(stage);
  };

  // Wait for the fonts and the ribbon images (max 2.5 s) so the first scroll doesn't stutter.
  let started = false;
  const go = () => { if (!started) { started = true; start(); } };
  const preload = (src) => new Promise((res) => {
    const im = new Image(); im.decoding = "async"; im.onload = im.onerror = () => res();
    im.src = src;
    if (im.decode) im.decode().then(res, res);
  });
  setTimeout(go, 2500);
  const fontsP = document.fonts
    ? Promise.all([document.fonts.load("400 100px Anton"), document.fonts.load("700 13px 'Inter Tight'")]).catch(() => {})
    : Promise.resolve();
  Promise.all([fontsP, ...ribbon.map((p) => preload(p.src)), preload(CFG.portrait)]).then(go);
})();

/* ===== Top bar: hide on scroll down, show on scroll up ===== */
(() => {
  const bar = document.querySelector("body > nav");
  if (!bar) return;
  const TOP = 120;        // always visible near the top of the page
  const DOWN = 12;        // px of downward scroll before the bar hides
  const UP = 6;           // px of upward scroll before the bar returns
  let acc = 0;            // running scroll in the current direction
  const lastY = new WeakMap();   // last position seen for each scrolling element
  lastY.set(window, window.scrollY || 0);

  const show = () => bar.classList.remove("nav-hide");
  const hide = () => bar.classList.add("nav-hide");

  const onScroll = (e) => {
    // works whether the page scrolls the window or a wrapper element
    const t = e.target;
    const isDoc = t === document || t === document.documentElement || t === document.body;
    const y = isDoc ? Math.max(0, window.scrollY || document.documentElement.scrollTop) : t.scrollTop;
    const prev = isDoc ? (lastY.get(window) ?? 0) : (lastY.get(t) ?? 0);
    lastY.set(isDoc ? window : t, y);
    const delta = y - prev;
    // keyboard users tabbing through the bar keep it visible; a mouse click does not
    if (document.getElementById("adm")?.classList.contains("open") || bar.querySelector(":focus-visible")) return show();
    if (y <= TOP) { acc = 0; return show(); }
    if (delta === 0) return;
    if (Math.sign(delta) !== Math.sign(acc)) acc = 0;
    acc += delta;
    if (acc > DOWN) { hide(); acc = 0; }
    else if (acc < -UP) { show(); acc = 0; }
  };
  // capture on the document catches scroll from any element, not only the window
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });
})();

/* ===== Liquid background for the Selected work section (same effect as the liquid-effect reference) ===== */
(() => {
  const canvas = document.getElementById("work-liquid-canvas");
  if (!canvas) return;
  let started = false;
  const start = () => {
    import("https://cdn.jsdelivr.net/npm/threejs-components@0.0.22/build/backgrounds/liquid1.min.js")
      .then((m) => {
        const app = m.default(canvas);
        app.loadImage("https://cdn.21st.dev/assets/mirror/95/95e97d22cb2df434400243c60803fb89a5e25a46dad13c4a6d5cb27246173cf0.png");
        app.liquidPlane.material.metalness = 0.75;
        app.liquidPlane.material.roughness = 0.25;
        app.liquidPlane.uniforms.displacementScale.value = 5;
        app.setRain(false);
      })
      .catch((err) => console.error("Liquid background could not load:", err));
  };
  // start when the section gets close to the screen, not on page load
  const io = new IntersectionObserver((es) => {
    if (es[0].isIntersecting && !started) { started = true; io.disconnect(); start(); }
  }, { rootMargin: "300px 0px" });
  io.observe(document.getElementById("work"));
})();

/* ===== Helix hero background: floating waves that bend toward the cursor ===== */
(() => {
  const root = document.getElementById("helix-hero");
  if (!root) return;
  const bg = root.querySelector(".hrh-bg");
  if (!bg) return;
  const imgSrc = RIBBON_BG.image || "assets/gradflow-fold.png";

  const canvas = document.createElement("canvas");
  canvas.className = "hrh-wave";
  canvas.setAttribute("aria-hidden", "true");
  bg.appendChild(canvas);
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) return;              // no WebGL: the static image in .hrh-bg stays
  bg.classList.add("gl");

  const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;
  const FS = `
    precision mediump float;
    varying vec2 v;
    uniform sampler2D tex;
    uniform vec2 res;      // canvas size in px
    uniform vec2 texRes;   // image size in px
    uniform float time;
    uniform vec2 mouse;    // 0..1, y up
    uniform float hover;   // 0..1, pointer inside the hero
    void main(){
      float ca = res.x / res.y, ia = texRes.x / texRes.y;
      // cover-fit the image to the canvas
      vec2 uv = v;
      if (ca > ia) uv.y = (v.y - 0.5) * (ia / ca) + 0.5;
      else uv.x = (v.x - 0.5) * (ca / ia) + 0.5;
      // gentle floating waves
      float w1 = sin(uv.x * 5.0 + time * 0.55 + sin(uv.y * 3.5 - time * 0.4) * 1.3);
      float w2 = sin(uv.y * 4.5 - time * 0.45 + cos(uv.x * 2.6 + time * 0.3));
      uv += vec2(w1, w2) * 0.011;
      uv += 0.005 * vec2(sin(time * 0.37), cos(time * 0.29));
      // cursor: a soft lens that bends the waves toward the pointer
      vec2 d = uv - mouse;
      d.x *= ca;
      float dist = length(d);
      float infl = exp(-dist * dist / 0.035) * hover;
      uv -= (uv - mouse) * infl * 0.28;
      uv += vec2(sin(dist * 38.0 - time * 5.0), cos(dist * 38.0 - time * 5.0)) * infl * 0.0045;
      vec3 col = texture2D(tex, clamp(uv, 0.001, 0.999)).rgb;
      // a little extra glow where the cursor is
      col += vec3(0.10, 0.18, 0.30) * infl;
      gl_FragColor = vec4(col, 1.0);
    }`;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
    return sh;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (err) { console.error("Hero wave shader failed:", err); bg.classList.remove("gl"); return; }
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const U = {
    res: gl.getUniformLocation(prog, "res"), texRes: gl.getUniformLocation(prog, "texRes"),
    time: gl.getUniformLocation(prog, "time"), mouse: gl.getUniformLocation(prog, "mouse"),
    hover: gl.getUniformLocation(prog, "hover"),
  };
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // texture
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([7, 15, 43]));
  gl.uniform1i(gl.getUniformLocation(prog, "tex"), 0);
  let texW = 1, texH = 1, texReady = false;
  const img = new Image();
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    texW = img.naturalWidth; texH = img.naturalHeight; texReady = true;
  };
  img.onerror = () => console.error("Hero background image not found:", imgSrc);
  img.src = imgSrc;

  // size
  const fit = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.max(2, Math.round(bg.clientWidth * dpr));
    canvas.height = Math.max(2, Math.round(bg.clientHeight * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  new ResizeObserver(fit).observe(bg);
  fit();

  // pointer: smoothed so the wave follows the cursor gently
  let mx = 0.5, my = 0.5, tx = 0.5, ty = 0.5, hv = 0, hvT = 0;
  window.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    tx = (e.clientX - r.left) / r.width;
    ty = 1 - (e.clientY - r.top) / r.height;
    hvT = tx >= 0 && tx <= 1 && ty >= 0 && ty <= 1 ? 1 : 0;
  }, { passive: true });
  window.addEventListener("pointerleave", () => { hvT = 0; });
  document.addEventListener("mouseleave", () => { hvT = 0; });

  // run only while the hero is on screen
  let visible = false, raf = 0, t0 = performance.now(), elapsed = 0, last = t0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    elapsed += reduced ? 0 : dt;
    mx += (tx - mx) * (1 - Math.exp(-dt * 6));
    my += (ty - my) * (1 - Math.exp(-dt * 6));
    hv += (hvT - hv) * (1 - Math.exp(-dt * 4));
    gl.uniform2f(U.res, canvas.width, canvas.height);
    gl.uniform2f(U.texRes, texW, texH);
    gl.uniform1f(U.time, elapsed);
    gl.uniform2f(U.mouse, mx, my);
    gl.uniform1f(U.hover, hv);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    raf = visible ? requestAnimationFrame(frame) : 0;
  };
  const io = new IntersectionObserver((es) => {
    visible = es[es.length - 1].isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });
  io.observe(root);
  frame(performance.now());
})();

/* ===== Edge-blur marquee (vanilla port of the EdgeBlurMarqueeHero component) ===== */
(() => {
  const root = document.getElementById("marquee-hero");
  if (!root) return;
  const canvas = root.querySelector(".mh-canvas");
  const flatBox = root.querySelector(".mh-flat");
  const CFG = {
    rows: 3, dirs: ["ltr", "rtl", "ltr"], speed: 36,
    cardW: 360, cardH: 270, pCardW: 170, pCardH: 130,
    gap: 28, rowGap: 28, radius: 22,
    sharp: 52, curve: 90, depth: 70, blur: 18, stretch: 140, smear: 55, rainbow: 75, wobble: 20,
    sideFade: 4, edgeFade: 6,
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const mod = (n, m) => ((n % m) + m) % m;
  const rotate = (list, by) => { if (!list.length) return list; const k = mod(by, list.length); return list.slice(k).concat(list.slice(0, k)); };
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  // rows: pictures are dealt out one row after another (1, 4, 7 / 2, 5, 8 / 3, 6, 9)
  const all = MARQUEE_PICS.filter((p) => p && p.src);
  const rowLists = [];
  for (let r = 0; r < CFG.rows; r++) {
    const l = all.filter((_, i) => i % CFG.rows === r);
    rowLists.push(l.length ? l : rotate(all, r));
  }
  const counts = rowLists.map((l) => l.length);
  const offsets = []; let total = 0;
  rowLists.forEach((l) => { offsets.push(total); total += l.length; });
  const allSrcs = rowLists.reduce((acc, l) => acc.concat(l.map((p) => p.src)), []);

  // ---- shader (same as the component) ----
  const VERT = "attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }";
  const FRAG = `
precision highp float;
uniform vec2 uRes; uniform vec2 uCard; uniform vec2 uGrid;
uniform vec4 uPos; uniform vec4 uCnt; uniform vec4 uOff;
uniform float uRows; uniform float uPitch; uniform float uStep; uniform float uRadius;
uniform float uBlur; uniform float uStretch; uniform float uSmear; uniform float uRainbow;
uniform float uFade; uniform float uFadeY; uniform float uTime; uniform float uWobble;
uniform float uEdge; uniform float uStart; uniform float uDepth; uniform float uCurve; uniform float uRepeat;
uniform sampler2D uTex;
float pick(vec4 v, float r) { return r < 0.5 ? v.x : (r < 1.5 ? v.y : (r < 2.5 ? v.z : v.w)); }
float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 card(vec2 q) {
  vec2 c = uRes * 0.5;
  float dy = q.y - c.y;
  float rr = floor(dy / uPitch + uRows * 0.5);
  if (uRepeat < 0.5 && (rr < 0.0 || rr > uRows - 1.0)) return vec4(0.0);
  float rc = (rr - (uRows - 1.0) * 0.5) * uPitch;
  float r = rr - uRows * floor((rr + 0.5) / uRows);
  float f = (q.x - c.x) / uStep + pick(uPos, r);
  float s = floor(f + 0.5);
  vec2 l = vec2((f - s) * uStep, dy - rc);
  float a = clamp(0.5 - box(l, uCard * 0.5, uRadius), 0.0, 1.0);
  if (a <= 0.0) return vec4(0.0);
  float cnt = max(pick(uCnt, r), 1.0);
  float idx = floor(mod(s + 0.5, cnt)) + pick(uOff, r);
  float col = floor(mod(idx + 0.5, uGrid.x));
  float row = floor((idx + 0.5) / uGrid.x);
  vec2 uv = clamp(l / uCard + 0.5, 0.002, 0.998);
  vec3 rgb = texture2D(uTex, (vec2(col, row) + uv) / uGrid).rgb;
  return vec4(rgb * a, a);
}
vec2 warp(vec2 d, float k, float e) {
  float e2 = e * e;
  float ny = min(abs(d.y) / max(1.0, uRes.y * 0.5), 1.2);
  float z = 1.0 + uDepth * e2 * k;
  float sy = d.y / (z * (1.0 + uStretch * e2 * k * (0.55 + 0.45 * ny)));
  float sx = d.x * (1.0 - uSmear * e2 * k * 0.35) / z;
  sx += uWobble * e * uCard.x * 0.05 * sin(d.y * 6.0 / uCard.y + uTime * 1.3);
  sy += uWobble * e * uCard.y * 0.03 * sin(d.x * 4.0 / uCard.x - uTime * 1.1);
  return uRes * 0.5 + vec2(sx, sy);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 d0 = p - uRes * 0.5;
  float xn = d0.x / uEdge;
  vec2 d = vec2(d0.x, d0.y / (1.0 + uCurve * xn * xn));
  float e = smoothstep(uStart, 1.1, abs(d.x) / uEdge);
  vec4 col;
  if (e < 0.003) {
    col = card(uRes * 0.5 + d);
  } else {
    vec3 acc = vec3(0.0); vec3 ws = vec3(0.0); float aSum = 0.0;
    float dir = d.x < 0.0 ? -1.0 : 1.0;
    for (int i = 0; i < 12; i++) {
      float t = float(i) / 11.0;
      float k = 1.0 + (t - 0.5) * uRainbow * 0.9;
      vec2 j = vec2((t - 0.5) * uBlur * e * 2.0 * dir, (fract(t * 7.13) - 0.5) * uBlur * e * 0.7);
      vec4 sm = card(warp(d + j, k, e));
      vec3 w = vec3(1.0 - smoothstep(0.0, 0.55, t), 1.0 - abs(t - 0.5) * 1.8, smoothstep(0.45, 1.0, t));
      w = mix(vec3(1.0), max(w, 0.0), clamp(uRainbow, 0.0, 1.0));
      acc += sm.rgb * w; ws += w; aSum += sm.a;
    }
    col = vec4(acc / max(ws, vec3(0.0001)), aSum / 12.0);
  }
  float fx = p.x / uRes.x;
  float fy = p.y / uRes.y;
  float fd = max(uFade, 0.0001);
  float fe = max(uFadeY, 0.0001);
  col *= smoothstep(0.0, fd, fx) * smoothstep(0.0, fd, 1.0 - fx);
  col *= smoothstep(0.0, fe, fy) * smoothstep(0.0, fe, 1.0 - fy);
  gl_FragColor = col;
}`;
  const UNI = ["uRes","uCard","uGrid","uPos","uCnt","uOff","uRows","uPitch","uStep","uRadius","uBlur","uStretch","uSmear","uRainbow","uFade","uFadeY","uTime","uWobble","uEdge","uStart","uDepth","uCurve","uRepeat","uTex"];

  // ---- WebGL setup ----
  let gl = null, prog = null, tex = null, u = {}, maxTex = 2048, glOk = false;
  const compile = (type, src) => { const sh = gl.createShader(type); gl.shaderSource(sh, src); gl.compileShader(sh); return gl.getShaderParameter(sh, gl.COMPILE_STATUS) ? sh : null; };
  try {
    gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: false, alpha: true });
    if (gl) {
      const vs = compile(gl.VERTEX_SHADER, VERT), fs = compile(gl.FRAGMENT_SHADER, FRAG);
      prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
      if (vs && fs && gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        gl.useProgram(prog);
        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, "aPos");
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
        tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        UNI.forEach((n) => (u[n] = gl.getUniformLocation(prog, n)));
        maxTex = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048);
        glOk = true;
      }
    }
  } catch (err) { glOk = false; }
  if (!glOk) { root.classList.add("mh-flat-only"); }

  // ---- atlas: every picture cropped to the card shape, packed in one canvas ----
  let atlas = null;
  const loadImg = (src) => new Promise((res) => {
    const im = new Image(); im.crossOrigin = "anonymous"; im.decoding = "async";
    im.onload = () => res(im); im.onerror = () => res(null); im.src = src;
  });
  const buildAtlas = async (ratio) => {
    const n = Math.max(1, allSrcs.length);
    const cols = Math.ceil(Math.sqrt(n)), rowsN = Math.ceil(n / cols);
    let cw = Math.min(720, Math.floor(maxTex / cols)), ch = Math.round(cw / ratio);
    if (ch * rowsN > maxTex) { ch = Math.floor(maxTex / rowsN); cw = Math.round(ch * ratio); }
    const c = document.createElement("canvas");
    c.width = cols * cw; c.height = rowsN * ch;
    const ctx = c.getContext("2d");
    const imgs = await Promise.all(allSrcs.map(loadImg));
    imgs.forEach((img, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      if (!img || !img.naturalWidth) { ctx.fillStyle = "#808080"; ctx.fillRect(x, y, cw, ch); return; }
      const s = Math.max(cw / img.naturalWidth, ch / img.naturalHeight);
      const w = img.naturalWidth * s, h = img.naturalHeight * s;
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, cw, ch); ctx.clip();
      ctx.drawImage(img, x + (cw - w) / 2, y + (ch - h) / 2, w, h); ctx.restore();
    });
    return { canvas: c, cols, rows: rowsN };
  };

  // ---- layout ----
  const L = { W: 0, H: 0, small: false, cardW: 360, cardH: 270, step: 388, pitch: 298, edgeSpan: 600, ratio: 1.33 };
  const layout = () => {
    const r = root.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    L.W = r.width; L.H = r.height;
    L.small = L.W < 810;
    const gapX = L.small ? Math.round(CFG.gap * 0.6) : CFG.gap;
    const gapY = L.small ? Math.round(CFG.rowGap * 0.6) : CFG.rowGap;
    L.cardW = L.small ? CFG.pCardW : CFG.cardW;
    L.cardH = L.small ? CFG.pCardH : CFG.cardH;
    L.step = L.cardW + gapX;
    L.pitch = L.cardH + gapY;
    L.edgeSpan = Math.max(L.W / 2, 300);
    L.ratio = Math.round(clamp(L.cardW / L.cardH, 0.2, 5) * 50) / 50;
    canvas.width = Math.max(1, Math.round(L.W * dpr()));
    canvas.height = Math.max(1, Math.round(L.H * dpr()));
    buildFlat();
    return true;
  };
  const dpr = () => Math.min(window.devicePixelRatio || 1, 1.5);

  // ---- flat fallback (no WebGL or images blocked): plain images sliding in rows ----
  const flatRows = [];
  const buildFlat = () => {
    if (glOk) return;
    flatBox.innerHTML = "";
    flatRows.length = 0;
    rowLists.forEach((list, r) => {
      const n = list.length || 1;
      const c0 = Math.ceil(L.W / (2 * n * L.step)) + 1;
      const row = document.createElement("div");
      row.className = "mh-row";
      row.style.top = (L.H / 2 + (r - (CFG.rows - 1) / 2) * L.pitch - L.cardH / 2) + "px";
      row.style.height = L.cardH + "px";
      for (let c = 0; c < c0 * 2 + 1; c++) list.forEach((p, i) => {
        const j = c * n + i;
        const im = document.createElement("img");
        im.src = p.src; im.alt = ""; im.draggable = false;
        im.style.left = (j * L.step) + "px";
        im.style.width = L.cardW + "px"; im.style.height = L.cardH + "px";
        im.style.borderRadius = Math.min(CFG.radius, L.cardW / 2, L.cardH / 2) + "px";
        row.appendChild(im);
      });
      flatBox.appendChild(row);
      flatRows.push({ el: row, n, c0 });
    });
    const fx = `linear-gradient(to right, transparent 0%, #000 ${CFG.sideFade}%, #000 ${100 - CFG.sideFade}%, transparent 100%)`;
    const fy = `linear-gradient(to bottom, transparent 0%, #000 ${CFG.edgeFade}%, #000 ${100 - CFG.edgeFade}%, transparent 100%)`;
    flatBox.style.webkitMaskImage = flatBox.style.maskImage = `${fx}, ${fy}`;
    flatBox.style.webkitMaskComposite = "source-in"; flatBox.style.maskComposite = "intersect";
  };
  const drawFlat = () => {
    flatRows.forEach((f, r) => {
      const t = L.W / 2 - L.cardW / 2 - (mod(pos[r], f.n) + f.c0 * f.n) * L.step;
      f.el.style.transform = `translateX(${t.toFixed(2)}px)`;
    });
  };

  // ---- state ----
  const pos = [0.15, 0.55, 0.35, 0];
  const vel = [0, 0, 0, 0];
  let hovered = false, inView = false, dirty = true;
  const drag = { active: false, rows: [], x: 0, starts: [], lastX: 0, lastT: 0, v: 0 };
  const speed = reduced ? 0 : CFG.speed;
  const wobble = reduced ? 0 : CFG.wobble / 100;

  const drawGL = (time) => {
    if (!glOk || !atlas || !L.W) return;
    const W = Math.max(1, Math.round(L.W * dpr())), H = Math.max(1, Math.round(L.H * dpr()));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.useProgram(prog);
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform2f(u.uRes, W, H);
    gl.uniform2f(u.uCard, L.cardW * dpr(), L.cardH * dpr());
    gl.uniform2f(u.uGrid, atlas.cols, atlas.rows);
    gl.uniform4f(u.uPos, pos[0], pos[1], pos[2], pos[3]);
    gl.uniform4f(u.uCnt, counts[0] || 1, counts[1] || 1, counts[2] || 1, 1);
    gl.uniform4f(u.uOff, offsets[0] || 0, offsets[1] || 0, offsets[2] || 0, 0);
    gl.uniform1f(u.uRows, CFG.rows);
    gl.uniform1f(u.uPitch, L.pitch * dpr());
    gl.uniform1f(u.uStep, L.step * dpr());
    gl.uniform1f(u.uRadius, Math.min(CFG.radius, L.cardW / 2, L.cardH / 2) * dpr());
    gl.uniform1f(u.uBlur, CFG.blur * dpr());
    gl.uniform1f(u.uStretch, CFG.stretch / 100);
    gl.uniform1f(u.uDepth, CFG.depth / 100);
    gl.uniform1f(u.uCurve, CFG.curve / 100);
    gl.uniform1f(u.uRepeat, 0);
    gl.uniform1f(u.uSmear, CFG.smear / 100);
    gl.uniform1f(u.uRainbow, CFG.rainbow / 100);
    gl.uniform1f(u.uFade, CFG.sideFade / 100);
    gl.uniform1f(u.uFadeY, CFG.edgeFade / 100);
    gl.uniform1f(u.uTime, time / 1000);
    gl.uniform1f(u.uWobble, wobble);
    gl.uniform1f(u.uEdge, L.edgeSpan * dpr());
    gl.uniform1f(u.uStart, clamp(CFG.sharp / 100, 0, 0.95));
    gl.uniform1i(u.uTex, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  let last = 0, raf = 0, elapsed = 0;
  const frame = (now) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    elapsed += dt;
    const ease = 1 - Math.exp(-dt * 2.5);
    let moving = drag.active;
    for (let r = 0; r < CFG.rows; r++) {
      if (drag.active && drag.rows.indexOf(r) >= 0) continue;
      const sign = CFG.dirs[r] === "rtl" ? 1 : -1;
      const target = (sign * speed) / Math.max(1, L.step);
      vel[r] += (target - vel[r]) * ease;
      if (Math.abs(vel[r]) > 0.00001) { pos[r] += vel[r] * dt; moving = true; }
    }
    if (glOk) { if (moving || dirty || wobble > 0) { drawGL(elapsed * 1000); dirty = false; } }
    else drawFlat();
    raf = inView ? requestAnimationFrame(frame) : 0; // loop while on screen, stop off screen
  };
  const wake = () => { if (inView && !raf) { last = 0; raf = requestAnimationFrame(frame); } else dirty = true; };

  // ---- drag / swipe ----
  const rowAt = (clientY) => {
    const r = root.getBoundingClientRect();
    const y = clientY - r.top - r.height / 2;
    return clamp(Math.floor(y / L.pitch + CFG.rows / 2), 0, CFG.rows - 1);
  };
  root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    drag.active = true;
    drag.rows = [rowAt(e.clientY)];
    drag.x = e.clientX; drag.starts = pos.slice(); drag.lastX = e.clientX; drag.lastT = performance.now(); drag.v = 0;
    root.classList.add("is-dragging");
    root.setPointerCapture(e.pointerId);
    wake();
  });
  root.addEventListener("pointermove", (e) => {
    if (!drag.active) return;
    const now = performance.now();
    drag.v = drag.v * 0.4 + ((e.clientX - drag.lastX) / Math.max(1, now - drag.lastT)) * 0.6;
    drag.lastX = e.clientX; drag.lastT = now;
    drag.rows.forEach((r) => { pos[r] = drag.starts[r] - (e.clientX - drag.x) / L.step; });
    dirty = true; wake();
  });
  const endDrag = () => {
    if (!drag.active) return;
    const fling = clamp((-drag.v * 1000) / L.step, -25, 25);
    const stale = performance.now() - drag.lastT > 80;
    drag.rows.forEach((r) => { vel[r] = stale ? 0 : fling; });
    drag.active = false;
    root.classList.remove("is-dragging");
    wake();
  };
  root.addEventListener("pointerup", endDrag);
  root.addEventListener("pointercancel", endDrag);
  root.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const push = e.key === "ArrowRight" ? 4 : -4;
    for (let r = 0; r < CFG.rows; r++) vel[r] += push;
    wake();
  });

  // ---- start: when on screen; pictures load first (or the flat version runs) ----
  const io = new IntersectionObserver((es) => {
    inView = es[es.length - 1].isIntersecting;
    if (inView) { last = 0; wake(); }
  }, { threshold: 0.05 });
  io.observe(root);
  new ResizeObserver(() => { if (layout()) { dirty = true; if (glOk && atlas) drawGL(elapsed * 1000); else drawFlat(); } }).observe(root);
  layout();
  if (glOk) {
    buildAtlas(L.ratio).then((a) => {
      try {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, a.canvas);
        atlas = { cols: a.cols, rows: a.rows };
        dirty = true; wake();
      } catch (err) {
        // an image without CORS blocks the GPU upload: show the plain version instead
        console.warn("Marquee: images are not CORS-enabled, showing the simple version.");
        root.classList.add("mh-flat-only");
        glOk = false;
        layout(); wake();
      }
    });
  } else {
    layout(); wake();
  }
})();

/* ===== THINKORA intro: cinematic opening, then the scroll-driven letter zoom ===== */
(() => {
  const section = document.getElementById("tk-intro");
  if (!section) return;
  const stage = section.querySelector(".tk-stage");
  const cam = document.getElementById("tk-cam");
  const liquidCanvas = document.getElementById("tk-liquid");
  const ring1 = section.querySelector(".tk-ring");
  const ring2 = section.querySelector(".tk-ring2");
  const sub = section.querySelector(".tk-sub");
  const hint = section.querySelector(".tk-hint");
  const barTop = section.querySelector(".tk-bar-top");
  const glow = section.querySelector(".tk-glow");
  const sparkCanvas = section.querySelector(".tk-spark");
  const sctx = sparkCanvas.getContext("2d");
  const grad = section.querySelector("#tk-grad");
  let subSpans = [], particles = [];
  const barBot = section.querySelector(".tk-bar-bot");
  const word = "THINKORA";
  const N = word.length;
  const FS = 300;
  const FONT = `400 ${FS}px Anton, Impact, sans-serif`;
  const SVGNS = "http://www.w3.org/2000/svg";
  const reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const svgEl = (name, attrs) => {
    const el = document.createElementNS(SVGNS, name);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return el;
  };

  // ---- measurements (glyph units, font size 300) ----
  const solidSquare = (ch) => {
    const canvas = ctx.canvas;
    ctx.font = FONT;
    const m = ctx.measureText(ch);
    const pad = 8;
    const left = Math.ceil(m.actualBoundingBoxLeft);
    const ascent = Math.ceil(m.actualBoundingBoxAscent);
    canvas.width = Math.max(1, Math.ceil(m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + pad * 2);
    canvas.height = Math.max(1, Math.ceil(m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + pad * 2);
    ctx.font = FONT;
    ctx.fillText(ch, pad + left, pad + ascent);
    const { width, height } = canvas;
    const px = ctx.getImageData(0, 0, width, height).data;
    const rows = new Uint16Array(width + 1);
    let size = 0, bx = 0, by = 0;
    for (let y = 0; y < height; y++) {
      let diagonal = 0;
      for (let x = 0; x < width; x++) {
        const above = rows[x + 1];
        rows[x + 1] = px[(y * width + x) * 4 + 3] > 245 ? Math.min(above, rows[x], diagonal) + 1 : 0;
        diagonal = above;
        if (rows[x + 1] > size) { size = rows[x + 1]; bx = x; by = y; }
      }
    }
    if (size < 3) return null;
    return { x: bx + 1 - size / 2 - pad - left, y: by + 1 - size / 2 - pad - ascent, r: size / 2 - 1 };
  };

  let S = null, adv = [], widths = [], focus = 0;
  const measure = () => {
    ctx.font = FONT;
    const full = ctx.measureText(word);
    const x0 = -full.actualBoundingBoxLeft, x1 = full.actualBoundingBoxRight;
    const y0 = -full.actualBoundingBoxAscent, y1 = full.actualBoundingBoxDescent;
    adv = []; widths = [];
    let best = null, bestI = 0;
    for (let i = 0; i < N; i++) {
      ctx.font = FONT;
      const a = ctx.measureText(word.slice(0, i)).width;
      adv.push(a);
      widths.push(ctx.measureText(word[i]).width);
      const sq = solidSquare(word[i]);
      if (sq && (!best || sq.r > best.r)) { best = { x: sq.x + a, y: sq.y, r: sq.r }; bestI = i; }
    }
    focus = bestI;
    S = { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, target: best || { x: (x0 + x1) / 2, y: 0, r: 40 } };
  };

  // ---- scene: one group per letter (its own gradient fill, clipped to its glyph), plus a light sweep ----
  const L = [];
  let shine = null;
  const build = () => {
    const defs = section.querySelector(".tk-svg defs");
    cam.replaceChildren();
    for (let i = 0; i < N; i++) {
      const clip = svgEl("clipPath", { id: "tk-c" + i, clipPathUnits: "userSpaceOnUse" });
      const t = svgEl("text", { x: adv[i], y: 0, "font-family": "Anton, Impact, sans-serif", "font-size": FS });
      t.textContent = word[i];
      clip.appendChild(t);
      defs.appendChild(clip);
      const g = svgEl("g", {});
      const rect = svgEl("rect", { x: -6000, y: -6000, width: 12000, height: 12000, fill: "url(#tk-grad)", "clip-path": "url(#tk-c" + i + ")" });
      g.appendChild(rect);
      cam.appendChild(g);
      L.push({ g, rect, cx: adv[i] + widths[i] / 2, cy: S.cy });
    }
    shine = svgEl("rect", { x: -500, y: -700, width: 300, height: 1400, fill: "url(#tk-shine-grad)", "clip-path": "url(#tk-clip)", opacity: 0 });
    cam.appendChild(shine);
    // subtitle: one span per letter, so it can write itself in
    sub.textContent = "";
    subSpans = [...sub.dataset.text || "Designing for effortless"].map((ch) => {
      const sp = document.createElement("span");
      sp.textContent = ch === " " ? "\u00a0" : ch;
      sp.style.opacity = "0";
      sub.appendChild(sp);
      return sp;
    });
    // particles: seeded so every visit is the same, scattered far out and drawn in
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    particles = Array.from({ length: 120 }, () => ({
      a: rnd() * Math.PI * 2, d: 0.5 + rnd() * 0.6, r: 0.8 + rnd() * 1.8,
      dl: rnd() * 700, c: Math.floor(rnd() * 4), ring: 0.16 + rnd() * 0.14,
    }));
  };
  const letterT = (l, s, dy, rot) =>
    `translate(${l.cx.toFixed(2)} ${l.cy.toFixed(2)}) translate(0 ${dy.toFixed(2)}) rotate(${rot.toFixed(3)}) scale(${s.toFixed(4)}) translate(${(-l.cx).toFixed(2)} ${(-l.cy).toFixed(2)})`;

  // ---- liquid backdrop ----
  const gl = liquidCanvas.getContext("webgl", { antialias: false, alpha: false });
  let prog = null, U = {};
  if (gl) {
    const VS = "attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*0.5+0.5; gl_Position = vec4(aPos,0.0,1.0); }";
    const FS = `
      precision mediump float;
      varying vec2 vUv;
      uniform vec2 uRes; uniform float uTime; uniform float uFade;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float noise(vec2 p){
        vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        float a = hash(i), b = hash(i+vec2(1.0,0.0)), c = hash(i+vec2(0.0,1.0)), d = hash(i+vec2(1.0,1.0));
        return mix(mix(a,b,f.x), mix(c,d,f.x), f.y);
      }
      float fbm(vec2 p){
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) { v += a*noise(p); p = p*2.02 + vec2(1.7, 9.2); a *= 0.5; }
        return v;
      }
      vec3 pal(float t){ return 0.5 + 0.5*cos(6.28318*(t + vec3(0.0, 0.33, 0.67))); }
      void main(){
        vec2 p = (vUv - 0.5); p.x *= uRes.x / uRes.y;
        vec2 q = p*1.5;
        vec2 r = vec2(fbm(q + vec2(0.0, uTime*0.08)), fbm(q + vec2(5.2,1.3) - uTime*0.06));
        float f = fbm(q + 1.8*r + uTime*0.05);
        vec3 col = pal(f*0.9 + r.x*0.6 + uTime*0.03);
        col = mix(vec3(1.0,1.0,1.0), col, clamp((0.28 + 0.22*f) * uFade, 0.0, 1.0));
        gl_FragColor = vec4(col, 1.0);
      }`;
    const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VS), fs = sh(gl.FRAGMENT_SHADER, FS);
    if (vs && fs) {
      prog = gl.createProgram();
      gl.attachShader(prog, vs); gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, "aPos"); gl.linkProgram(prog); gl.useProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ["uRes", "uTime", "uFade"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
    }
  }
  if (!prog) liquidCanvas.style.display = "none";

  // ---- layout and camera ----
  let W = 1, H = 1, s0 = 1, sEnd = 1, travel = 1;
  const layout = () => {
    W = stage.clientWidth || window.innerWidth;
    H = stage.clientHeight || window.innerHeight;
    s0 = Math.min((0.84 * W) / S.w, (0.4 * H) / S.h);
    sEnd = (0.9 * Math.max(W, H)) / S.target.r;
    travel = Math.max(1, section.offsetHeight - H);
    // lift the intro so its stage starts at the very top of the screen (a relative offset, no layout change)
    section.style.marginTop = "0px";
    section.style.top = "0px";
    const docTop = section.getBoundingClientRect().top + window.scrollY;
    section.style.top = (-docTop).toFixed(2) + "px";
    liquidCanvas.width = Math.max(1, Math.round(W * 0.5));
    liquidCanvas.height = Math.max(1, Math.round(H * 0.5));
    if (gl) gl.viewport(0, 0, liquidCanvas.width, liquidCanvas.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    sparkCanvas.width = Math.max(1, Math.round(W * dpr));
    sparkCanvas.height = Math.max(1, Math.round(H * dpr));
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  const setCamera = (scale, fx, fy, roll = 0) => {
    cam.setAttribute("transform", `rotate(${roll.toFixed(3)} ${(W / 2).toFixed(2)} ${(H * 0.46).toFixed(2)}) translate(${(W / 2).toFixed(2)} ${(H * 0.46).toFixed(2)}) scale(${scale.toFixed(5)}) translate(${(-fx).toFixed(2)} ${(-fy).toFixed(2)})`);
  };

  // particles gather into a ring, then burst outward and fade
  const drawSpark = (t) => {
    const maxD = Math.max(W, H);
    const fade = smooth(150, 450, t) * (1 - smooth(2900, 4300, t));
    sctx.clearRect(0, 0, W, H);
    if (fade <= 0.001) return;
    const cx = W / 2, cy = H * 0.46;
    const cols = ["62,99,221", "143,168,255", "199,184,255", "159,232,255"];
    sctx.globalAlpha = fade;
    for (const p of particles) {
      const cu = clamp((t - 200 - p.dl) / 1300, 0, 1);
      const e = 1 - Math.pow(1 - cu, 3);
      const ang = p.a + (1 - e) * 1.4;
      const endR = p.ring * H;
      let r = p.d * maxD + (endR - p.d * maxD) * e;
      r += easeOut(clamp((t - 2900) / 1400, 0, 1)) * maxD * 0.35 * p.d;
      sctx.fillStyle = "rgb(" + cols[p.c] + ")";
      sctx.beginPath();
      sctx.arc(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, p.r, 0, Math.PI * 2);
      sctx.fill();
    }
    sctx.globalAlpha = 1;
  };

  // ---- automatic opening (about 4.8 s) ----
  const LEN = 5000;
  let autoDone = reduced, t0 = 0, rafAuto = 0;
  const lockScroll = (on) => {
    document.documentElement.style.overflow = on ? "hidden" : "";
    document.body.style.overflow = on ? "hidden" : "";
  };
  const autoScene = (t) => {
    const ease = easeOut(clamp(t / LEN, 0, 1));
    // letterbox bars slide in, then out
    const bar = smooth(0, 700, t) * (1 - smooth(4300, 4900, t));
    barTop.style.transform = `scaleY(${bar.toFixed(4)})`;
    barBot.style.transform = `scaleY(${bar.toFixed(4)})`;
    // a soft glow breathes behind the word
    glow.style.opacity = (smooth(900, 1800, t) * (1 - smooth(3900, 4500, t)) * (0.8 + 0.2 * Math.sin(t / 260))).toFixed(3);
    // letters arrive one after another, from in front of the camera
    for (let i = 0; i < N; i++) {
      const u = clamp((t - (700 + i * 120)) / 1150, 0, 1);
      const e = 1 - Math.pow(1 - u, 4);
      L[i].g.setAttribute("transform", letterT(L[i], 1.9 - 0.9 * e, (1 - e) * 140, (1 - e) * -16));
      L[i].g.setAttribute("opacity", smooth(0, 0.45, u).toFixed(3));
    }
    // the blue-lilac-aqua gradient drifts softly while the opening plays
    const amp = 1 - smooth(4000, 4900, t);
    const sh = Math.sin(t / 700) * 120 * amp;
    grad.setAttribute("x1", sh.toFixed(1));
    grad.setAttribute("x2", (1300 + sh).toFixed(1));
    // a light sweep crosses the word
    shine.setAttribute("x", (-500 + 2400 * smooth(2300, 3500, t)).toFixed(1));
    shine.setAttribute("opacity", (smooth(2250, 2450, t) * (1 - smooth(3500, 3800, t))).toFixed(3));
    // two rings expand and spin in opposite directions
    const k1 = clamp((t - 500) / 2600, 0, 1), k2 = clamp((t - 950) / 2600, 0, 1);
    ring1.style.opacity = (Math.sin(Math.PI * k1) * 0.85).toFixed(3);
    ring1.style.transform = `scale(${(0.35 + 1.05 * easeOut(k1)).toFixed(3)}) rotate(${(360 * k1).toFixed(1)}deg)`;
    ring2.style.opacity = (Math.sin(Math.PI * k2) * 0.7).toFixed(3);
    ring2.style.transform = `scale(${(0.5 + 1.2 * easeOut(k2)).toFixed(3)}) rotate(${(-300 * k2).toFixed(1)}deg)`;
    // the subtitle writes itself in, letter by letter
    subSpans.forEach((sp, j) => { sp.style.opacity = smooth(2600 + j * 45, 2860 + j * 45, t).toFixed(3); });
    sub.style.opacity = (1 - smooth(3900, 4400, t)).toFixed(3);
    // a slow dolly-in with a settling roll, landing exactly on the resting camera
    setCamera(s0 * (1.1 - 0.1 * ease), S.cx, S.cy, 4 * (1 - ease));
    drawSpark(t);
    // liquid backdrop: in, then out to white
    if (gl && prog) {
      const f = smooth(0, 900, t) * (1 - smooth(3000, 4200, t));
      gl.useProgram(prog);
      gl.uniform2f(U.uRes, liquidCanvas.width, liquidCanvas.height);
      gl.uniform1f(U.uTime, t / 1000);
      gl.uniform1f(U.uFade, f);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
  const finishAuto = () => {
    if (autoDone) return;
    autoDone = true;
    cancelAnimationFrame(rafAuto);
    autoScene(LEN);
    ring1.style.display = "none";
    ring2.style.display = "none";
    glow.style.display = "none";
    sparkCanvas.style.display = "none";
    sub.style.display = "none";
    liquidCanvas.style.display = "none";
    document.body.classList.remove("tk-opening");
    lockScroll(false);
    section.classList.add("is-ready");
    frame();
  };
  const autoLoop = (now) => {
    const t = now - t0;
    if (t >= LEN) return finishAuto();
    autoScene(t);
    rafAuto = requestAnimationFrame(autoLoop);
  };
  const skipAuto = () => { if (!autoDone) finishAuto(); };

  // ---- scroll-driven sequence: other letters lift away in turn, the camera dives into the focus letter ----
  const manualScene = (p, scale, fx, fy, t) => {
    for (let i = 0; i < N; i++) {
      const l = L[i];
      if (i === focus) {
        l.g.removeAttribute("transform");
        l.g.setAttribute("opacity", "1");
        if (t >= 1) l.rect.removeAttribute("clip-path"); else l.rect.setAttribute("clip-path", "url(#tk-c" + i + ")");
        continue;
      }
      const u = clamp((p - 0.02 - i * 0.018) / 0.32, 0, 1);
      const e = easeOut(u);
      const dy = -e * 0.45 * H / scale;
      const rot = e * (i % 2 ? 12 : -12);
      l.g.setAttribute("transform", letterT(l, 1 + 0.5 * e, dy, rot));
      l.g.setAttribute("opacity", (1 - e).toFixed(3));
    }
    shine.setAttribute("opacity", "0");
  };

  let lastP = -1, raf = 0;
  const paint = (p) => {
    const t = clamp(p / 0.8, 0, 1);
    const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    const scale = Math.exp(Math.log(s0) + (Math.log(sEnd) - Math.log(s0)) * e);
    const blend = sEnd === s0 ? 0 : clamp((1 / scale - 1 / s0) / (1 / sEnd - 1 / s0), 0, 1);
    const fx = S.cx + (S.target.x - S.cx) * blend;
    const fy = S.cy + (S.target.y - S.cy) * blend;
    setCamera(scale, fx, fy);
    manualScene(p, scale, fx, fy, t);
    hint.style.opacity = String(1 - smooth(0.01, 0.12, p));
    section.classList.toggle("is-entered", p >= 0.9);
  };
  const frame = () => {
    raf = 0;
    if (!autoDone) return;
    const top = section.getBoundingClientRect().top;
    const p = clamp(-top / travel, 0, 1);
    if (p !== lastP) { lastP = p; paint(p); }
  };
  const request = () => { if (!raf) raf = requestAnimationFrame(frame); };

  const start = () => {
    measure();
    build();
    layout();
    if (reduced) {
      autoScene(LEN);
      ring1.style.display = "none";
      ring2.style.display = "none";
      liquidCanvas.style.display = "none";
      finishAuto();
      return;
    }
    lockScroll(true);
    document.body.classList.add("tk-opening");
    autoScene(0);
    t0 = performance.now();
    rafAuto = requestAnimationFrame(autoLoop);
    window.addEventListener("keydown", skipAuto, { once: true });
    section.addEventListener("click", skipAuto, { once: true });
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", () => { layout(); lastP = -1; request(); });
  };
  const fontReady = document.fonts && document.fonts.load ? document.fonts.load(FONT, word) : Promise.resolve();
  Promise.race([fontReady.catch(() => {}), new Promise((r) => setTimeout(r, 1500))]).then(start);
})();

/* ===== Location: frosted glass field behind the map (the map itself is unchanged) ===== */
(() => {
  const sec = document.getElementById("location");
  if (!sec) return;
  const layer = document.createElement("div");
  layer.className = "loc-glass";
  layer.setAttribute("aria-hidden", "true");
  const canvas = document.createElement("canvas");
  layer.appendChild(canvas);
  sec.insertBefore(layer, sec.firstChild);
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) { layer.remove(); return; }

  const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
  const FRAG = `precision highp float;
uniform vec2 resolution;uniform vec2 center;uniform float scale;
vec3 background(vec2 p){
 vec2 v=(p-center)/scale;float d=length(v*vec2(.96,1.));
 float blob=1.-smoothstep(155.,218.,d);
 float light=smoothstep(-165.,140.,v.x*.62-v.y*.82);
 vec3 pigment=mix(vec3(.3,.05,.15),vec3(1.,.1,.6),light);
 float lemon=exp(-dot((v-vec2(65.,-66.))/170.,(v-vec2(65.,-66.))/170.));
 pigment=mix(pigment,vec3(1.,.2,.7),lemon*.64);
 return mix(vec3(.812),pigment,blob);
}
void main(){vec2 p=vec2(gl_FragCoord.x,resolution.y-gl_FragCoord.y);float cell=132.*scale;vec2 q=mod(p-vec2(-3.,54.)*scale,cell)-cell*.5;vec2 tileCenter=p-q;
 float distanceToCenter=length((tileCenter-center)/scale);
 float reveal=1.-smoothstep(175.,315.,distanceToCenter);
 float halfSize=cell*.497,corner=cell*.19;vec2 b=abs(q)-vec2(halfSize-corner);
 float sdf=length(max(b,0.))+min(max(b.x,b.y),0.)-corner;float depth=max(-sdf,0.);
 float coverage=1.-smoothstep(-.65*scale,.65*scale,sdf);
 vec2 normal=normalize(max(b,vec2(.001)))*sign(q);
 if(b.x<0.&&b.y<0.)normal=abs(q.x)>abs(q.y)?vec2(sign(q.x),0.):vec2(0.,sign(q.y));
 float bevel=exp(-depth/(cell*.085));
 vec2 refracted=tileCenter+q*.78-normal*bevel*cell*.13;
 vec3 frosted=vec3(0.);float weight=0.;
 for(int i=0;i<40;i++){float t=(float(i)+.5)/40.,angle=float(i)*2.39996323;
 float w=exp(-t*2.8);vec2 disk=vec2(cos(angle),sin(angle))*sqrt(t)*cell*.44;
 frosted+=background(refracted+disk)*w;weight+=w;}
 frosted/=weight;
 vec2 light=normalize(vec2(-.7,-1.));float highlight=max(0.,dot(normal,light)),shadow=max(0.,dot(normal,-light));
 float satin=exp(-pow((q.y/cell+.30)*3.2,2.))*.12+exp(-pow((q.x/cell+.34)*4.,2.))*.065;
 frosted=mix(frosted,vec3(.86),.035+satin);
 frosted+=highlight*bevel*.085;frosted*=1.-shadow*bevel*.15;
 frosted+=exp(-abs(sdf+1.0*scale)/(1.0*scale))*.022;
 vec3 base=background(p);float contact=exp(-abs(sdf-.8*scale)/(1.5*scale))*.018*reveal;base*=1.-contact;
 vec3 color=mix(base,frosted,coverage*reveal);gl_FragColor=vec4(color,1.);
}`;
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let program;
  try {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  } catch (err) { console.error("Location glass could not start:", err); layer.remove(); return; }
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, -1,1, 1,-1, 1,1]), gl.STATIC_DRAW);
  const attr = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(attr);
  gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
  const uRes = gl.getUniformLocation(program, "resolution");
  const uCenter = gl.getUniformLocation(program, "center");
  const uScale = gl.getUniformLocation(program, "scale");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  let x = 0.64, y = 0.36, tx = x, ty = y, raf = 0, last = 0, visible = false, lost = false;
  const draw = (now) => {
    raf = 0;
    if (lost || document.hidden || !visible) return;
    const w0 = sec.clientWidth, h0 = sec.clientHeight;
    if (!w0 || !h0) return;
    const dt = Math.min(50, now - (last || now));
    last = now;
    const ease = reduced.matches ? 1 : 1 - Math.exp(-dt / 185);
    x += (tx - x) * ease;
    y += (ty - y) * ease;
    const ratio = Math.min(devicePixelRatio, 2);
    const w = Math.round(w0 * ratio), h = Math.round(h0 * ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    gl.uniform2f(uRes, w, h);
    gl.uniform2f(uCenter, x * w, y * h);
    gl.uniform1f(uScale, Math.max(w0 / 1280, h0 / 720) * ratio);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    if (Math.abs(tx - x) + Math.abs(ty - y) > 0.00005) raf = requestAnimationFrame(draw);
  };
  const schedule = () => { if (!raf && visible && !lost && !document.hidden) raf = requestAnimationFrame(draw); };
  sec.addEventListener("pointermove", (e) => {
    const box = sec.getBoundingClientRect();
    if (!box.width || !box.height) return;
    tx = (e.clientX - box.left) / box.width;
    ty = (e.clientY - box.top) / box.height;
    schedule();
  }, { passive: true });
  new IntersectionObserver((es) => { visible = es[es.length - 1].isIntersecting; if (visible) { last = 0; schedule(); } }, { threshold: 0 }).observe(sec);
  new ResizeObserver(schedule).observe(sec);
  document.addEventListener("visibilitychange", () => { last = 0; if (!document.hidden) schedule(); });
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; cancelAnimationFrame(raf); raf = 0; layer.remove(); });
  schedule();
})();

/* ===== Full screen: the whole website, no on-screen exit control (Esc leaves full screen) ===== */
(() => {
  const btn = document.getElementById("fullscreenBtn");
  if (!btn) return;
  const root = document.documentElement;
  const canRequest = !!(root.requestFullscreen || root.webkitRequestFullscreen);
  if (!canRequest) { btn.hidden = true; return; }
  const inFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  // Plays the opening (THINKORA) from the top, then stops at the hero so the visitor carries on as usual.
  // Any scroll, touch, click or key press hands control back at once.
  const playIntro = () => {
    const start = document.getElementById("start");
    if (!start || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    const events = ["wheel", "touchstart", "keydown", "pointerdown"];
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      events.forEach((ev) => window.removeEventListener(ev, finish, true));
    };
    events.forEach((ev) => window.addEventListener(ev, finish, { capture: true, passive: true }));
    window.scrollTo(0, 0);
    const target = start.getBoundingClientRect().top + window.scrollY;
    const dur = 4200, t0 = performance.now();
    const step = (now) => {
      if (done) return;
      const p = Math.min(1, (now - t0) / dur);
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;   // ease in-out
      window.scrollTo(0, target * e);
      if (p < 1) requestAnimationFrame(step); else finish();
    };
    requestAnimationFrame(step);
  };
  btn.addEventListener("click", () => {
    if (inFullscreen()) return;   // Esc is the way out, as requested
    playIntro();
    try {
      const req = root.requestFullscreen ? root.requestFullscreen({ navigationUI: "hide" }) : root.webkitRequestFullscreen();
      if (req && req.catch) req.catch(() => {});
    } catch (err) { /* not allowed here: the button simply does nothing */ }
  });
  const sync = () => root.classList.toggle("is-fullscreen", inFullscreen());
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  sync();
})();


/* ===== Problem vs. Solution: story book (the camera dives in, the book spins, the cover opens, then the pages turn) ===== */
(() => {
  const scroller = document.getElementById("bookScroll");
  const book = document.getElementById("book");
  const counter = document.getElementById("bkCount");
  const stageLabel = document.getElementById("bkStage");
  const storyEl = document.getElementById("bkStory");
  const stage = scroller ? scroller.querySelector(".book-stage") : null;
  if (!scroller || !book || !stage || !storyEl) return;
  const spreads = BOOK.filter((s) => s);
  const N = Math.max(1, spreads.length);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad2 = (n) => String(n).padStart(2, "0");
  const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Story beats, by position through the whole scroll
  const BEATS = [
    { at: 0.0, text: "A teacher. Forty papers. One weekend." },
    { at: 0.3, text: "Turn it over. Look closer." },
    { at: 0.5, text: "The cover opens." },
    { at: 0.62, text: "Each page: the problem, then the fix." },
  ];
  const T_SPIN = 0.3, T_OPEN = 0.5, T_PAGES = 0.62;

  // A long scroll gives the story room to breathe
  scroller.style.height = (N * 100 + 300) + "vh";
  const range = () => Math.max(1, scroller.offsetHeight - window.innerHeight);
  const progress = () => clamp(-scroller.getBoundingClientRect().top / range(), 0, 1);

  // A page: a small label, a headline, and the text. "Label · Headline" in the editor splits into both.
  const face = (cls, raw, text) => {
    const str = String(raw || "");
    const parts = str.split("·");
    const tagText = parts.length > 1 ? parts[0].trim() : (cls === "bk-problem" ? "Problem" : "Solution");
    const headline = parts.length > 1 ? parts.slice(1).join("·").trim() : str;
    const f = document.createElement("div");
    f.className = "bk-face " + cls;
    const shade = document.createElement("i");
    shade.className = "bk-shade";
    const tag = document.createElement("span");
    tag.className = "bk-tag";
    tag.textContent = tagText;
    const h = document.createElement("h3");
    h.className = "bk-title";
    h.textContent = headline;
    const p = document.createElement("p");
    p.textContent = text;
    f.append(shade, tag, h, p);
    return f;
  };

  // The cover: navy cloth board with the title; its inside is the first sheet
  const cover = document.createElement("div");
  cover.className = "bk-leaf bk-cover";
  const coverFront = document.createElement("div");
  coverFront.className = "bk-face bk-cover-front";
  coverFront.innerHTML = '<i class="bk-shade"></i><span class="bk-tag">Classroom study · Vol. 1</span><h3 class="bk-title">Problem<br>/ Solution</h3><span class="bk-cover-band" aria-hidden="true"></span>';
  const coverBack = document.createElement("div");
  coverBack.className = "bk-face bk-cover-back";
  coverBack.innerHTML = '<i class="bk-shade"></i><span class="bk-tag">Inside cover</span><p>Read the margin. Red marks the problem. Green marks the fix.</p>';
  cover.append(coverFront, coverBack);

  book.textContent = "";
  const stack = document.createElement("div");
  stack.className = "bk-stack";
  book.appendChild(stack);
  book.appendChild(cover);
  const pageLeaves = spreads.map((s) => {
    const leaf = document.createElement("div");
    leaf.className = "bk-leaf";
    leaf.append(
      face("bk-problem", s.pTitle || "Problem", s.pText || ""),
      face("bk-solution", s.sTitle || "Solution", s.sText || "")
    );
    book.appendChild(leaf);
    return leaf;
  });
  const all = [cover, ...pageLeaves];
  const state = all.map(() => ({ a: 0, v: 0 }));
  const K = reduced ? 2000 : 110;   // how hard each leaf is pulled to its place
  const C = reduced ? 90 : 15;      // how fast the overshoot dies away

  let last = 0, raf = 0, lastBeat = null, lastCount = "", lastLabel = "";
  const tick = (now) => {
    raf = 0;
    const dt = Math.min(0.033, last ? (now - last) / 1000 : 1 / 60);
    last = now;
    const p = progress();
    const zoomT = easeIO(clamp(p / T_SPIN, 0, 1));
    const spinT = easeIO(clamp((p - T_SPIN) / (T_OPEN - T_SPIN), 0, 1));
    const openT = easeOut(clamp((p - T_OPEN) / (T_PAGES - T_OPEN), 0, 1));
    const xPages = clamp((p - T_PAGES) / (1 - T_PAGES), 0, 1) * N;

    // Springs: the cover and each page are pulled toward where the story has put them
    let busy = false, vmax = 0;
    const h = dt / 4;
    all.forEach((_, k) => {
      const s = state[k];
      const target = k === 0 ? -165 * openT : -180 * clamp(xPages - (k - 1), 0, 1);
      for (let j = 0; j < 4; j++) {
        s.v += (K * (target - s.a) - C * s.v) * h;
        s.a += s.v * h;
      }
      if (Math.abs(target - s.a) > 0.05 || Math.abs(s.v) > 0.5) busy = true;
      vmax = Math.max(vmax, Math.abs(s.v));
    });

    all.forEach((leaf, k) => {
      const s = state[k];
      const inFlight = clamp(-s.a / 180, 0, 1);
      const turned = s.a < -90;
      // Each sheet sits at its own depth, so sheets never share a plane and merge
      const base = turned ? (k + 1) * 0.8 : (all.length - k) * 0.8;
      const lift = Math.sin(Math.PI * inFlight) * (k === 0 ? 60 : 110);
      const flutter = clamp(s.v / 600, -1, 1) * 10;
      leaf.style.transform = `rotateY(${s.a.toFixed(2)}deg) rotateX(${flutter.toFixed(2)}deg) translateZ(${(base + lift).toFixed(1)}px)`;
      leaf.style.zIndex = String(-s.a > 90 ? k + 1 : all.length - k);
      leaf.style.setProperty("--s", (Math.sin(Math.PI * inFlight) * 0.55).toFixed(3));
    });

    // The camera dives in (zoom), then the whole book spins a full turn, then settles level
    // Closed, the book is one centred board; as the cover opens it widens into a full spread
    const z = -1800 * (1 - zoomT);
    const shiftX = -25 * (1 - openT);
    book.style.setProperty("--open", openT.toFixed(3));
    book.style.transform = `translate3d(${shiftX.toFixed(2)}%, 0, ${z.toFixed(1)}px) rotateY(${(360 * spinT).toFixed(2)}deg) rotateX(${(5 * (1 - openT)).toFixed(2)}deg)`;

    // Story captions
    let beat = BEATS[0];
    BEATS.forEach((b) => { if (p >= b.at) beat = b; });
    if (beat !== lastBeat) {
      lastBeat = beat;
      storyEl.textContent = beat.text;
      storyEl.classList.remove("bk-story-in");
      void storyEl.offsetWidth;
      storyEl.classList.add("bk-story-in");
    }

    // Counter and label
    const started = p >= T_PAGES;
    const count = started ? `${pad2(Math.min(N, Math.floor(xPages) + 1))} / ${pad2(N)}` : `-- / ${pad2(N)}`;
    if (count !== lastCount) { counter.textContent = count; lastCount = count; }
    const label = started ? (xPages - Math.floor(xPages) < 0.5 ? "Problem" : "Solution") : "Cover";
    if (label !== lastLabel) { stageLabel.textContent = label; lastLabel = label; }

    if (busy) raf = requestAnimationFrame(tick);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);

  // Click the right half to go forward, the left half to go back
  book.addEventListener("click", (e) => {
    const r = book.getBoundingClientRect();
    const forward = e.clientX > r.left + r.width / 2;
    const p = progress();
    const current = p < T_PAGES ? 0 : Math.round(clamp((p - T_PAGES) / (1 - T_PAGES), 0, 1) * N);
    const next = clamp(current + (forward ? 1 : -1), 0, N);
    const target = next === 0 ? (forward ? T_PAGES : T_OPEN) : T_PAGES + (next / N) * (1 - T_PAGES);
    window.scrollTo({ top: scroller.offsetTop + target * range(), behavior: "smooth" });
  });

  kick();
})();

/* ===== Liquid text: vanilla port of the LiquidText component. The type is rasterised into a signed distance field and a WebGL shader unions it with a sprung trail of metaballs that follows the pointer, so dragging through a letter pulls a bead of ink off it. Used on the Problem vs. Solution heading and story line only. ===== */
(() => {
  const MAX_TRAIL = 10;
  const INF = 1e20;
  const clampN = (v, a, b) => Math.min(b, Math.max(a, v));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  let webgl2Ok = null;
  function supportsWebGL2() {
    if (webgl2Ok === null) {
      try {
        const probe = document.createElement("canvas");
        const ctx = probe.getContext("webgl2");
        webgl2Ok = !!ctx;
        ctx?.getExtension("WEBGL_lose_context")?.loseContext();
      } catch (e) { webgl2Ok = false; }
    }
    return webgl2Ok;
  }

  let scratchCtx = null;
  function scratch() {
    if (!scratchCtx) scratchCtx = document.createElement("canvas").getContext("2d");
    return scratchCtx;
  }

  function parseColor(input, fallback) {
    const ctx = scratch();
    if (!ctx) return [...fallback, 1];
    ctx.fillStyle = "#000";
    ctx.fillStyle = input;
    const v = String(ctx.fillStyle);
    if (v.startsWith("#")) {
      const n = parseInt(v.slice(1, 7), 16);
      return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, 1];
    }
    const m = v.match(/[\d.]+/g);
    if (!m || m.length < 3) return [...fallback, 1];
    return [+m[0] / 255, +m[1] / 255, +m[2] / 255, m[3] !== undefined ? +m[3] : 1];
  }

  // Multi-line layout for big headings that wrap (opt-in via the `flow` option; the single-line path below is unchanged)
  function flowLayout(width, text, family, weight, size) {
    const ctx = scratch();
    if (!ctx || width < 8) return null;
    const setFont = (px) => {
      ctx.font = `${weight} ${px}px ${family}`;
      if ("letterSpacing" in ctx) ctx.letterSpacing = `${-0.025 * px}px`;
    };
    const words = text.split(" ").filter(Boolean);
    if (!words.length) return null;
    const maxW = width * 0.94;
    let fs = Math.max(14, size);
    setFont(fs);
    const widest = Math.max(...words.map((w) => ctx.measureText(w).width));
    if (widest > maxW) { fs = Math.max(14, (fs * maxW) / widest); setFont(fs); }
    const wrapAt = (limit) => {
      const out = [];
      let cur = "";
      for (const w of words) {
        const t = cur ? cur + " " + w : w;
        if (cur && ctx.measureText(t).width > limit) { out.push(cur); cur = w; } else cur = t;
      }
      if (cur) out.push(cur);
      return out;
    };
    let lines = wrapAt(maxW);
    if (lines.length > 1) {
      // Balance the lines so the last one is not a lonely word
      const count = lines.length;
      let lo = Math.max(widest, 1), hi = maxW;
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2;
        if (wrapAt(mid).length <= count) hi = mid; else lo = mid;
      }
      lines = wrapAt(hi);
    }
    const m = ctx.measureText(text);
    const asc = m.actualBoundingBoxAscent || fs * 0.72;
    const desc = m.actualBoundingBoxDescent || 0;
    const lineH = fs * 1.08;
    const pad = fs * 0.34;
    const n = lines.length;
    const height = Math.round((n - 1) * lineH + asc + desc + pad * 2);
    const baselines = lines.map((_, i) => pad + asc + i * lineH);
    const lineW = lines.map((l) => ctx.measureText(l).width);
    return {
      width, height, fontSize: fs, align: "center", textX: width / 2,
      font: `${weight} ${fs}px ${family}`, tracking: -0.025 * fs,
      baseline: baselines[0], textWidth: Math.max(...lineW),
      inkTop: baselines[0] - asc, inkBottom: baselines[n - 1] + desc,
      lines, baselines, lineW,
      lineInk: baselines.map((b) => ({ top: b - asc, bottom: b + desc })),
    };
  }

  function computeLayout(width, text, family, weight, maxFont, align, flowSize) {
    if (flowSize) return flowLayout(width, text, family, weight, flowSize);
    const ctx = scratch();
    if (!ctx || width < 8) return null;
    const setFont = (px) => {
      ctx.font = `${weight} ${px}px ${family}`;
      if ("letterSpacing" in ctx) ctx.letterSpacing = `${-0.025 * px}px`;
    };
    setFont(100);
    const w100 = Math.max(1, ctx.measureText(text).width);
    const fontSize = Math.max(14, Math.min(maxFont, (width * 0.82 * 100) / w100));
    setFont(fontSize);
    const m = ctx.measureText(text);
    const asc = m.actualBoundingBoxAscent || fontSize * 0.72;
    const desc = m.actualBoundingBoxDescent || 0;
    const height = Math.round(fontSize * 1.6);
    const baseline = height * 0.53 + (asc - desc) / 2;
    const left = align === "left";
    return {
      width, height, fontSize,
      align: left ? "left" : "center",
      textX: left ? Math.max(2, width * 0.01) : width / 2,
      font: `${weight} ${fontSize}px ${family}`,
      tracking: -0.025 * fontSize,
      baseline,
      textWidth: m.width,
      inkTop: baseline - asc,
      inkBottom: baseline + desc,
    };
  }

  // Signed distance field (TinySDF style, anti-aliased seed)
  function edt1d(grid, offset, stride, length, f, v, z) {
    v[0] = 0;
    z[0] = -INF;
    z[1] = INF;
    f[0] = grid[offset];
    for (let q = 1, k = 0, s = 0; q < length; q++) {
      f[q] = grid[offset + q * stride];
      const q2 = q * q;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q2 - r * r) / (q - r) / 2;
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = INF;
    }
    for (let q = 0, k = 0; q < length; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      const qr = q - r;
      grid[offset + q * stride] = f[r] + qr * qr;
    }
  }

  function edt(grid, w, h, f, v, z) {
    for (let x = 0; x < w; x++) edt1d(grid, x, w, h, f, v, z);
    for (let y = 0; y < h; y++) edt1d(grid, y * w, 1, w, f, v, z);
  }

  function boxBlur(src, dst, len, lines, r, step, stride) {
    const span = 2 * r + 1;
    for (let line = 0; line < lines; line++) {
      const base = line * stride;
      let acc = 0;
      for (let k = -r; k <= r; k++) acc += src[base + Math.min(len - 1, Math.max(0, k)) * step];
      for (let i = 0; i < len; i++) {
        dst[base + i * step] = acc / span;
        const out = Math.max(0, i - r);
        const inn = Math.min(len - 1, i + r + 1);
        acc += src[base + inn * step] - src[base + out * step];
      }
    }
  }

  function buildField(lay, text) {
    const scale = Math.min(1.25, 1800 / lay.width);
    const w = Math.max(2, Math.round(lay.width * scale));
    const h = Math.max(2, Math.round(lay.height * scale));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.scale(scale, scale);
    ctx.font = lay.font;
    if ("letterSpacing" in ctx) ctx.letterSpacing = `${lay.tracking}px`;
    ctx.textAlign = lay.align;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#fff";
    if (lay.lines) lay.lines.forEach((ln, i) => ctx.fillText(ln, lay.textX, lay.baselines[i]));
    else ctx.fillText(text, lay.textX, lay.baseline);
    const img = ctx.getImageData(0, 0, w, h).data;

    const n = w * h;
    const outer = new Float64Array(n);
    const inner = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const a = img[i * 4 + 3] / 255;
      if (a >= 1) { outer[i] = 0; inner[i] = INF; }
      else if (a <= 0) { outer[i] = INF; inner[i] = 0; }
      else {
        const d = 0.5 - a;
        outer[i] = d > 0 ? d * d : 0;
        inner[i] = d < 0 ? d * d : 0;
      }
    }
    const len = Math.max(w, h);
    const f = new Float64Array(len);
    const v = new Uint32Array(len);
    const z = new Float64Array(len + 1);
    edt(outer, w, h, f, v, z);
    edt(inner, w, h, f, v, z);
    const data = new Float32Array(n);
    for (let i = 0; i < n; i++) data[i] = (Math.sqrt(outer[i]) - Math.sqrt(inner[i])) / scale;
    // Softened copy rounds off the medial-axis ridges so the surface shades like a bead, not a bevel
    const soft = Float32Array.from(data);
    const tmp = new Float32Array(n);
    const radius = Math.max(1, Math.round(lay.fontSize * 0.035 * scale));
    for (let pass = 0; pass < 3; pass++) {
      boxBlur(soft, tmp, w, h, radius, 1, w);
      boxBlur(tmp, soft, h, w, radius, w, 1);
    }
    const packed = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      packed[i * 2] = data[i];
      packed[i * 2 + 1] = soft[i];
    }
    return { data, packed, w, h, scale };
  }

  function sampleField(field, x, y) {
    const fx = Math.min(field.w - 1, Math.max(0, Math.round(x * field.scale)));
    const fy = Math.min(field.h - 1, Math.max(0, Math.round(y * field.scale)));
    return field.data[fy * field.w + fx];
  }

  // Walks a point onto the letter surface (slightly inside) along the field gradient
  function nearestInside(field, x, y, inset) {
    let px = x;
    let py = y;
    for (let i = 0; i < 10; i++) {
      const d = sampleField(field, px, py) + inset;
      if (Math.abs(d) < 0.5) break;
      const e = 1.5;
      const gx = (sampleField(field, px + e, py) - sampleField(field, px - e, py)) / (2 * e);
      const gy = (sampleField(field, px, py + e) - sampleField(field, px, py - e)) / (2 * e);
      const gl = Math.hypot(gx, gy) || 1;
      px -= (gx / gl) * d;
      py -= (gy / gl) * d;
    }
    return [px, py];
  }

  // Shaders
  const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FRAG = `#version 300 es
precision highp float;
uniform sampler2D uSdf;
uniform vec2 uSize;
uniform float uDpr;
uniform float uCanvasH;
uniform vec4 uBlob[${MAX_TRAIL}];
uniform vec2 uWarp[${MAX_TRAIL}];
uniform int uCount;
uniform float uSigma;
uniform float uBevel;
uniform vec3 uInk;
uniform vec3 uHi;
uniform vec4 uAccent;
uniform float uSpec;
uniform float uShade;
out vec4 outColor;

float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}

float glyph(vec2 p, float soft) {
  vec2 t = texture(uSdf, p / uSize).rg;
  return mix(t.r, t.g, soft);
}

float field(vec2 p, float soft, out float g0) {
  vec2 warp = vec2(0.0);
  float wsum = 0.0;
  for (int i = 0; i < ${MAX_TRAIL}; i++) {
    if (i >= uCount) break;
    vec2 d = p - uBlob[i].xy;
    float g = exp(-dot(d, d) / (uSigma * uSigma));
    warp += uWarp[i] * g;
    wsum += g;
  }
  warp /= max(1.0, wsum);
  float f = glyph(p - warp, soft);
  g0 = f;
  for (int i = 0; i < ${MAX_TRAIL}; i++) {
    if (i >= uCount) break;
    float r = uBlob[i].z;
    if (r < 0.05) continue;
    float b = length(p - uBlob[i].xy) - r;
    f = smin(f, b, r * 1.45);
  }
  return f;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvasH - gl_FragCoord.y) / uDpr;
  float g0;
  float f = field(p, 0.0, g0);
  float fw = max(fwidth(f), 1e-4);
  float alpha = clamp(0.5 - f / fw, 0.0, 1.0);
  if (alpha <= 0.0) { outColor = vec4(0.0); return; }

  float e = 1.0;
  float tmp;
  vec2 grad = vec2(
    field(p + vec2(e, 0.0), 1.0, tmp) - field(p - vec2(e, 0.0), 1.0, tmp),
    field(p + vec2(0.0, e), 1.0, tmp) - field(p - vec2(0.0, e), 1.0, tmp)
  ) / (2.0 * e);
  float fs = field(p, 1.0, tmp);
  float gl = length(grad);
  vec2 n2 = gl > 1e-4 ? grad / gl : vec2(0.0);

  // Circular cross-section: steep at the rim, flat in the middle of thick strokes
  float s = 1.0 - clamp(-min(fs, f + 0.5) / uBevel, 0.0, 1.0);
  s = pow(s, 1.6);
  vec3 N = normalize(vec3(n2 * s, sqrt(max(0.0, 1.0 - s * s))));
  vec3 L = normalize(vec3(-0.45, -0.7, 0.62));
  float diff = clamp(dot(N, L), 0.0, 1.0);
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(N, H), 0.0), 48.0);

  vec3 col = uInk * mix(1.0 - uShade, 1.0, diff);
  float pulled = clamp((g0 - f) / (uBevel * 1.4), 0.0, 1.0);
  col = mix(col, uAccent.rgb, pulled * uAccent.a);
  col += uHi * spec * uSpec;
  outColor = vec4(col * alpha, alpha);
}`;

  const UNIFORMS = ["uSdf", "uSize", "uDpr", "uCanvasH", "uBlob", "uWarp", "uCount", "uSigma", "uBevel", "uInk", "uHi", "uAccent", "uSpec", "uShade"];

  function compile(gl, type, src) {
    const sh = gl.createShader(type);
    if (!sh) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      console.warn("LiquidText shader:", gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  // Simulation
  function createSim() {
    return {
      n: 8,
      x: new Float32Array(MAX_TRAIL),
      y: new Float32Array(MAX_TRAIL),
      vx: new Float32Array(MAX_TRAIL),
      vy: new Float32Array(MAX_TRAIL),
      mass: 0, massV: 0, load: 0.5,
      mode: "idle",
      tx: 0, ty: 0, homeX: 0, homeY: 0,
      releaseT: 0, idleBlend: 1, clock: 0, seeded: false,
      anchorX: 0, anchorY: 0, tether: 0,
    };
  }

  function idlePoint(lay, t) {
    const cx = lay.width / 2;
    if (lay.lineInk) {
      const k = lay.lineInk.length;
      const idx = Math.floor(Math.max(0, t) * 0.09) % k;
      const li = lay.lineInk[idx];
      const h = li.bottom - li.top;
      const yy = li.top + h * (0.04 + 0.2 * Math.sin(t * 0.53 + 1.1) + 0.08 * Math.sin(t * 1.27));
      return [cx + lay.lineW[idx] * 0.44 * Math.sin(t * 0.21), yy];
    }
    const capH = lay.inkBottom - lay.inkTop;
    const ax = lay.textWidth * 0.44;
    // Rides the top line of the word, dipping into the letters and lifting beads off them
    const y = lay.inkTop + capH * (0.04 + 0.2 * Math.sin(t * 0.53 + 1.1) + 0.08 * Math.sin(t * 1.27));
    return [cx + ax * Math.sin(t * 0.21), y];
  }

  function stepSim(sim, dt, lay, field, params) {
    const n = clampN(Math.round(params.trail), 2, MAX_TRAIL);
    sim.n = n;
    const visc = clampN(params.viscosity, 0, 1);
    if (!sim.seeded) {
      const [ix, iy] = idlePoint(lay, sim.clock);
      for (let i = 0; i < MAX_TRAIL; i++) { sim.x[i] = ix; sim.y[i] = iy; }
      sim.seeded = true;
    }

    let massTarget = 0;
    let gx = sim.tx;
    let gy = sim.ty;
    if (sim.mode === "pointer") {
      massTarget = 1;
    } else if (sim.mode === "release") {
      sim.releaseT += dt;
      gx = sim.homeX;
      gy = sim.homeY;
      if (sim.releaseT > 2.2 && params.autoplay) { sim.mode = "idle"; sim.idleBlend = 0; }
    }
    if (sim.mode === "idle") {
      if (!params.autoplay) {
        gx = sim.homeX;
        gy = sim.homeY;
      } else {
        sim.clock += dt;
        sim.idleBlend = Math.min(1, sim.idleBlend + dt / 2.4);
        const b = sim.idleBlend * sim.idleBlend * (3 - 2 * sim.idleBlend);
        const [ix, iy] = idlePoint(lay, sim.clock);
        gx = sim.homeX + (ix - sim.homeX) * b;
        gy = sim.homeY + (iy - sim.homeY) * b;
        massTarget = 0.55 * b;
      }
    }

    const k = 330 - 270 * visc;
    const c = 2 * 0.62 * Math.sqrt(k);
    const kf = k * 1.25;
    const cf = 2 * 0.48 * Math.sqrt(kf);
    const km = 70;
    const cm = 2 * 0.3 * Math.sqrt(km);

    // Surface tension: a head that leaves a stroke stays tethered to it until the neck stretches past its break length
    const headD = sampleField(field, sim.x[0], sim.y[0]);
    if (sim.mode === "pointer" || (sim.mode === "idle" && params.autoplay)) {
      if (headD < 0) {
        sim.tether = Math.min(1, sim.tether + dt * 8);
        const [ax, ay] = nearestInside(field, sim.x[0], sim.y[0], lay.fontSize * 0.04);
        sim.anchorX = ax;
        sim.anchorY = ay;
      } else if (sim.tether > 0) {
        const stretch = Math.hypot(sim.x[0] - sim.anchorX, sim.y[0] - sim.anchorY);
        const breakLen = lay.fontSize * (0.42 + 0.4 * visc);
        if (stretch > breakLen) sim.tether = 0;
      }
    } else {
      sim.tether = Math.max(0, sim.tether - dt * 3);
    }

    const steps = Math.max(1, Math.ceil(dt / (1 / 120)));
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < n; i++) {
        const tx = i === 0 ? gx : sim.x[i - 1];
        const ty = i === 0 ? gy : sim.y[i - 1];
        const kk = i === 0 ? k : kf;
        const cc = i === 0 ? c : cf;
        let fx = (tx - sim.x[i]) * kk;
        let fy = (ty - sim.y[i]) * kk;
        if (i > 0 && sim.tether > 0) {
          const w = sim.tether * Math.pow(i / (n - 1), 1.3) * 1.6;
          fx += (sim.anchorX - sim.x[i]) * kk * w;
          fy += (sim.anchorY - sim.y[i]) * kk * w;
        }
        sim.vx[i] += (fx - sim.vx[i] * cc) * h;
        sim.vy[i] += (fy - sim.vy[i] * cc) * h;
        sim.x[i] += sim.vx[i] * h;
        sim.y[i] += sim.vy[i] * h;
      }
      sim.massV += ((massTarget - sim.mass) * km - sim.massV * cm) * h;
      sim.mass += sim.massV * h;
    }
    // Trail points beyond the active length sit on the tail
    for (let i = n; i < MAX_TRAIL; i++) {
      sim.x[i] = sim.x[n - 1];
      sim.y[i] = sim.y[n - 1];
      sim.vx[i] = 0;
      sim.vy[i] = 0;
    }

    // Dragging through a letter loads the blob with ink; open air slowly thins it
    const inside = sampleField(field, sim.x[0], sim.y[0]) < lay.fontSize * 0.02;
    sim.load = inside ? Math.min(1, sim.load + dt * 5) : Math.max(0.4, sim.load - dt * 0.35);
  }

  class LiquidText {
    constructor(host, opts) {
      this.host = host;
      this.opts = Object.assign({ maxFont: 96, viscosity: 0.55, trail: 8, absolute: false, transform: null, fontFamily: null }, opts);
      this.wrap = document.createElement("div");
      this.wrap.className = "lt-wrap" + (this.opts.absolute ? " lt-abs" : "");
      this.wrap.setAttribute("role", "img");
      this.canvas = document.createElement("canvas");
      this.canvas.setAttribute("aria-hidden", "true");
      this.wrap.appendChild(this.canvas);
      this.sim = createSim();
      this.lay = null;
      this.field = null;
      this.ready = false;
      this.gen = 0;
      this.pending = 0;
      this.raf = 0;
      this.running = false;
      this.visible = true;
      this.last = 0;
      this.lastText = null;
      this.ink = [0.93, 0.93, 0.93];
      this.spec = 0.55;
      this.shade = 0.3;
      this.dpr = 1;
      this.blob = new Float32Array(MAX_TRAIL * 4);
      this.warp = new Float32Array(MAX_TRAIL * 2);
      if (!supportsWebGL2()) return;
      if (this.opts.flow) {
        // Big headings: keep the real text visible until the liquid version is ready, then swap with no gap
        this.wrap.classList.add("lt-x");
        if (this.opts.cls) this.wrap.classList.add(...this.opts.cls.split(" "));
        host.classList.add("lt-pre");
        setTimeout(() => { if (!this.ready) host.classList.remove("lt-pre"); }, 6000);
      }
      host.after(this.wrap);
      this.observe();
    }

    observe() {
      this.resizeObs = new ResizeObserver(() => this.schedule());
      this.resizeObs.observe(this.wrap);
      this.mutObs = new MutationObserver(() => this.schedule());
      this.mutObs.observe(this.host, { childList: true, characterData: true, subtree: true });
      // A WebGL context is only held while the text is near the screen (browsers allow about 16)
      this.interObs = new IntersectionObserver(([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible) this.acquire();
        else this.release();
      }, { rootMargin: "300px 0px" });
      this.interObs.observe(this.wrap);
      if (finePointer && !reducedMotion) this.bindPointer();
      if (document.fonts) document.fonts.ready.then(() => this.schedule());
    }

    acquire() {
      if (this.dead || this.gl) return;
      const canvas = document.createElement("canvas");
      canvas.setAttribute("aria-hidden", "true");
      const gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false, alpha: true });
      const vs = gl ? compile(gl, gl.VERTEX_SHADER, VERT) : null;
      const fs = gl ? compile(gl, gl.FRAGMENT_SHADER, FRAG) : null;
      const prog = vs && fs ? gl.createProgram() : null;
      if (!prog) {
        // No WebGL here: leave the plain text in place
        this.dead = true;
        this.host.classList.remove("lt-pre");
        this.wrap.remove();
        this.interObs.disconnect();
        return;
      }
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.bindAttribLocation(prog, 0, "aPos");
      gl.linkProgram(prog);
      const buf = gl.createBuffer();
      const tex = gl.createTexture();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const u = {};
      for (const name of UNIFORMS) u[name] = gl.getUniformLocation(prog, name);
      this.wrap.style.minHeight = "";
      if (this.lay) { canvas.style.width = this.lay.width + "px"; canvas.style.height = this.lay.height + "px"; }
      // The new headings drop the empty placeholder canvas so they take exactly the space of the heading they replace
      if (this.opts.flow && this.canvas && this.canvas.parentNode === this.wrap) this.canvas.remove();
      this.canvas = canvas;
      this.wrap.appendChild(canvas);
      this.gl = gl;
      this.prog = prog;
      this.buf = buf;
      this.tex = tex;
      this.u = u;
      this.schedule();
    }

    release() {
      if (!this.gl) return;
      cancelAnimationFrame(this.raf);
      this.running = false;
      // Keep the space the text takes so the page does not jump
      if (this.lay) this.wrap.style.minHeight = this.lay.height + "px";
      this.gl.getExtension("WEBGL_lose_context")?.loseContext();
      this.canvas.remove();
      this.gl = null;
    }

    bindPointer() {
      const wrap = this.wrap;
      const toLocal = (e) => {
        const lay = this.lay;
        if (!lay) return null;
        const r = wrap.getBoundingClientRect();
        const sx = r.width > 0 ? lay.width / r.width : 1;
        const sy = r.height > 0 ? lay.height / r.height : 1;
        return [(e.clientX - r.left) * sx, (e.clientY - r.top) * sy];
      };
      const onMove = (e) => {
        const pt = toLocal(e);
        const lay = this.lay;
        if (!pt || !lay) return;
        const sim = this.sim;
        sim.mode = "pointer";
        const m = lay.fontSize * 0.1;
        sim.tx = clampN(pt[0], m, lay.width - m);
        sim.ty = clampN(pt[1], m, lay.height - m);
      };
      const onLeave = () => {
        const sim = this.sim;
        const field = this.field;
        const lay = this.lay;
        if (sim.mode !== "pointer" || !field || !lay) return;
        const [hx, hy] = nearestInside(field, sim.x[0], sim.y[0], lay.fontSize * 0.03);
        sim.homeX = hx;
        sim.homeY = hy;
        sim.mode = "release";
        sim.releaseT = 0;
      };
      const onDown = (e) => {
        if (e.button === 0) {
          try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* best-effort */ }
        }
        onMove(e);
      };
      const onUp = (e) => {
        if (wrap.hasPointerCapture(e.pointerId)) wrap.releasePointerCapture(e.pointerId);
        const r = wrap.getBoundingClientRect();
        const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        if (e.pointerType !== "mouse" || outside) onLeave();
      };
      wrap.addEventListener("pointermove", onMove);
      wrap.addEventListener("pointerdown", onDown);
      wrap.addEventListener("pointerleave", onLeave);
      wrap.addEventListener("pointercancel", onLeave);
      wrap.addEventListener("pointerup", onUp);
    }

    schedule() {
      if (this.pending) return;
      this.pending = requestAnimationFrame(() => {
        this.pending = 0;
        this.rebuild();
      });
    }

    rebuild() {
      if (!this.gl) return;
      const width = Math.round(this.wrap.clientWidth);
      if (width < 8) return;
      let text = this.host.textContent.replace(/\s+/g, " ").trim();
      if (this.opts.transform) text = this.opts.transform(text);
      if (!text) return;
      const cs = getComputedStyle(this.host);
      const family = this.opts.fontFamily || cs.fontFamily || "sans-serif";
      const weight = cs.fontWeight || "700";
      const color = cs.color;
      const gen = ++this.gen;
      const flowSize = this.opts.flow ? Math.max(16, (parseFloat(cs.fontSize) || 32) * (this.opts.scale || 1)) : 0;
      const go = () => { if (gen === this.gen) this.build(width, text, family, weight, color, flowSize); };
      const loading = document.fonts ? document.fonts.load(`${weight} 100px ${family}`, text) : Promise.resolve();
      loading.then(go, go);
    }

    build(width, text, family, weight, color, flowSize) {
      const lay = computeLayout(width, text, family, weight, this.opts.maxFont, this.opts.align, flowSize);
      if (!lay) return;
      const field = buildField(lay, text);
      if (!field) return;
      const gl = this.gl;
      this.lay = lay;
      this.field = field;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.dpr = dpr;
      this.canvas.style.width = lay.width + "px";
      this.canvas.style.height = lay.height + "px";
      this.canvas.width = Math.round(lay.width * dpr);
      this.canvas.height = Math.round(lay.height * dpr);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, field.w, field.h, 0, gl.RG, gl.FLOAT, field.packed);

      const [r, g, b] = parseColor(color, [0.93, 0.93, 0.93]);
      const lightInk = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5;
      this.ink = [r, g, b];
      this.spec = lightInk ? 0.55 : 0.75;
      this.shade = lightInk ? 0.32 : 0;

      const sim = this.sim;
      const [hx, hy] = nearestInside(field, lay.width / 2, (lay.inkTop + lay.inkBottom) / 2, lay.fontSize * 0.03);
      sim.homeX = hx;
      sim.homeY = hy;
      if (reducedMotion) { sim.mass = 0; sim.massV = 0; }

      if (!this.ready) {
        this.ready = true;
        this.host.classList.add("lt-src");
        this.host.classList.remove("lt-pre");
        this.wrap.classList.add("lt-ready");
        if (this.opts.flow) this.wrap.classList.add("lt-in");
      } else if (text !== this.lastText) {
        this.wrap.classList.remove("lt-in");
        void this.wrap.offsetWidth;
        this.wrap.classList.add("lt-in");
      }
      this.lastText = text;
      this.draw();
      this.syncLoop();
    }

    syncLoop() {
      const want = this.ready && this.visible && !reducedMotion;
      if (want && !this.running) {
        this.running = true;
        this.last = 0;
        this.raf = requestAnimationFrame((t) => this.frame(t));
      } else if (!want && this.running) {
        this.running = false;
        cancelAnimationFrame(this.raf);
      }
    }

    frame(t) {
      if (!this.running) return;
      const dt = this.last ? clampN((t - this.last) / 1000, 0, 1 / 30) : 1 / 60;
      this.last = t;
      if (this.lay && this.field) {
        stepSim(this.sim, dt, this.lay, this.field, {
          viscosity: this.opts.viscosity,
          trail: this.opts.trail,
          autoplay: true,
        });
        this.draw();
      }
      this.raf = requestAnimationFrame((tt) => this.frame(tt));
    }

    draw() {
      const gl = this.gl;
      const lay = this.lay;
      if (!gl || !lay || !this.field) return;
      const sim = this.sim;
      const visc = clampN(this.opts.viscosity, 0, 1);
      const R = lay.fontSize * 0.13;
      const n = sim.n;
      const blob = this.blob;
      const warp = this.warp;
      const maxWarp = lay.fontSize * 0.05;
      const warpTime = 0.028 - visc * 0.01;
      const mass = Math.max(0, sim.mass);
      for (let i = 0; i < MAX_TRAIL; i++) {
        const taper = i === 0 ? 1 : 0.62 - 0.34 * (1 - 0.6 * sim.tether) * ((i - 1) / Math.max(1, n - 2));
        blob[i * 4] = sim.x[i];
        blob[i * 4 + 1] = sim.y[i];
        blob[i * 4 + 2] = i < n ? R * mass * (0.45 + 0.55 * sim.load) * taper : 0;
        blob[i * 4 + 3] = 0;
        let wx = sim.vx[i] * warpTime * Math.min(1, mass * 1.4);
        let wy = sim.vy[i] * warpTime * Math.min(1, mass * 1.4);
        const wl = Math.hypot(wx, wy);
        if (wl > maxWarp) { wx *= maxWarp / wl; wy *= maxWarp / wl; }
        warp[i * 2] = wx;
        warp[i * 2 + 1] = wy;
      }
      const u = this.u;
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.prog);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.uniform1i(u.uSdf, 0);
      gl.uniform2f(u.uSize, lay.width, lay.height);
      gl.uniform1f(u.uDpr, this.dpr);
      gl.uniform1f(u.uCanvasH, this.canvas.height);
      gl.uniform4fv(u.uBlob, blob);
      gl.uniform2fv(u.uWarp, warp);
      gl.uniform1i(u.uCount, n);
      gl.uniform1f(u.uSigma, R * 1.8);
      gl.uniform1f(u.uBevel, Math.max(2, lay.fontSize * 0.085));
      gl.uniform3f(u.uInk, this.ink[0], this.ink[1], this.ink[2]);
      gl.uniform3f(u.uHi, 1, 1, 1);
      gl.uniform4f(u.uAccent, 0, 0, 0, 0);
      gl.uniform1f(u.uSpec, this.spec);
      gl.uniform1f(u.uShade, this.shade);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }

  // Each instance holds a WebGL context, so they are only created when their section is about to be seen
  const whenNear = (el, fn) => {
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      fn();
    }, { rootMargin: "400px 0px" });
    io.observe(el);
  };
  const start = () => {
    const heading = document.querySelector("#dtsd-process .dtsd-sub");
    whenNear(heading, () => new LiquidText(heading, { maxFont: 64, viscosity: 0.55, trail: 8 }));
    // Same liquid effect on the hero headline, the team heading and the Design Thinking Journey heading
    const liquidHeads = [
      [document.getElementById("heroTitle"), { scale: 1.15, cls: "lt-hero" }],
      [document.querySelector("#team .wrap h2"), { scale: 1.5, cls: "lt-h2" }],
      [document.querySelector("#dtsd-process .dtsd-fx h2"), { scale: 1.5, cls: "lt-h2" }],
    ];
    liquidHeads.forEach(([el, o]) => {
      try {
        whenNear(el, () => new LiquidText(el, Object.assign({ flow: true, viscosity: 0.55, trail: 8 }, o)));
      } catch (err) { console.warn("Liquid heading skipped:", err); }
    });
    whenNear(document.getElementById("bookScroll"), () => {
      const story = document.getElementById("bkStory");
      if (story) new LiquidText(story, { maxFont: 26, absolute: true, viscosity: 0.5, trail: 6, transform: (t) => t.toUpperCase() });
      // Page headlines inside the book (the cover is left as printed type). Capped to keep the WebGL context count down.
      let budget = 10;
      document.querySelectorAll("#book .bk-leaf:not(.bk-cover) .bk-title").forEach((h) => {
        if (budget-- > 0) new LiquidText(h, { maxFont: 72, viscosity: 0.5, trail: 6, align: "left", transform: (t) => t.toUpperCase() });
      });
    });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();

/* ===== Aurora background behind the book: vanilla port of the AetherHero shader. The field bends toward the cursor and lights up where it is. ===== */
(() => {
  const anchor = document.getElementById("bookScroll");
  if (!anchor) return;
  const io = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    io.disconnect();
    setupAurora();
  }, { rootMargin: "400px 0px" });
  io.observe(anchor);

  function setupAurora() {
  const stage = document.querySelector("#bookScroll .book-stage");
  if (!stage) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const canvas = document.createElement("canvas");
  canvas.className = "bk-aurora";
  canvas.setAttribute("aria-hidden", "true");
  const shade = document.createElement("div");
  shade.className = "bk-aurora-shade";
  shade.setAttribute("aria-hidden", "true");
  stage.prepend(shade);
  stage.prepend(canvas);
  const fail = () => { canvas.remove(); shade.remove(); };

  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false });
  if (!gl) { fail(); return; }

  const VERT = `#version 300 es
precision highp float;
in vec2 position;
void main(){ gl_Position = vec4(position, 0.0, 1.0); }`;

  const FRAG = `#version 300 es
precision highp float;
out vec4 O;
uniform float time;
uniform vec2 resolution;
uniform vec2 mouse;
#define FC gl_FragCoord.xy
#define R resolution
#define T time
#define MN min(R.x,R.y)
float pattern(vec2 uv) {
  float d=.0;
  for (float i=.0; i<3.; i++) {
    uv.x+=sin(T*(1.+i)+uv.y*1.5)*.2;
    d+=.005/abs(uv.x);
  }
  return d;
}
vec3 scene(vec2 uv) {
  vec3 col=vec3(0);
  uv=vec2(atan(uv.x,uv.y)*2./6.28318,-log(length(uv))+T);
  for (float i=.0; i<3.; i++) {
    int k=int(mod(i,3.));
    col[k]+=pattern(uv+i*6./MN);
  }
  return col;
}
void main() {
  vec2 uv=(FC-.5*R)/MN;
  // The cursor is a soft lens: the field bends toward it and it glows where it sits
  vec2 mUV=(mouse*R-.5*R)/MN;
  float md=length(uv-mUV);
  float pull=exp(-md*md*5.);
  uv+=(mUV-uv)*pull*.3;
  vec3 col=vec3(0);
  float s=12., e=9e-4;
  col+=e/(sin(uv.x*s)*cos(uv.y*s));
  uv.y+=R.x>R.y?.5:.5*(R.y/R.x);
  col+=scene(uv);
  col+=vec3(.3,.6,1.)*pull*.8;
  O=vec4(col,1.);
}`;

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) { console.warn(gl.getShaderInfoLog(sh)); return null; }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, VERT);
  const fs = compile(gl.FRAGMENT_SHADER, FRAG);
  if (!vs || !fs) { fail(); return; }
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { fail(); return; }
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 1, -1, -1, 1, 1, 1, -1]), gl.STATIC_DRAW);
  gl.useProgram(prog);
  const pos = gl.getAttribLocation(prog, "position");
  gl.enableVertexAttribArray(pos);
  gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
  const uTime = gl.getUniformLocation(prog, "time");
  const uRes = gl.getUniformLocation(prog, "resolution");
  const uMouse = gl.getUniformLocation(prog, "mouse");

  const target = { x: 0.5, y: 0.5 };
  const cur = { x: 0.5, y: 0.5 };
  stage.addEventListener("pointermove", (e) => {
    const r = stage.getBoundingClientRect();
    target.x = (e.clientX - r.left) / r.width;
    target.y = 1 - (e.clientY - r.top) / r.height;
  });
  stage.addEventListener("pointerleave", () => { target.x = 0.5; target.y = 0.5; });

  const t0 = performance.now();
  const draw = (now) => {
    cur.x += (target.x - cur.x) * 0.08;
    cur.y += (target.y - cur.y) * 0.08;
    gl.uniform1f(uTime, (now - t0) * 1e-3);
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uMouse, cur.x, cur.y);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const fit = () => {
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
    const r = canvas.getBoundingClientRect();
    const W = Math.max(1, Math.floor(r.width * dpr));
    const H = Math.max(1, Math.floor(r.height * dpr));
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    if (!running) draw(performance.now());
  };

  let running = false;
  let visible = true;
  let raf = 0;
  const frame = (now) => {
    if (!running) return;
    draw(now);
    raf = requestAnimationFrame(frame);
  };
  const sync = () => {
    const want = visible && !reduce;
    if (want && !running) { running = true; raf = requestAnimationFrame(frame); }
    else if (!want && running) { running = false; cancelAnimationFrame(raf); }
  };
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(stage);
  new ResizeObserver(fit).observe(canvas);
  fit();
  }
})();


/* ===== Content protection: the site's text and pictures cannot be copied, dragged or right-clicked. Editor fields still work. ===== */
(() => {
  const editable = (t) => !!(t && t.closest && t.closest("input, textarea, select, [contenteditable='true'], #adm, #a-login"));
  ["contextmenu", "copy", "cut", "dragstart", "selectstart"].forEach((ev) => {
    document.addEventListener(ev, (e) => { if (!editable(e.target)) e.preventDefault(); }, true);
  });
  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || editable(e.target)) return;
    if (["c", "x", "a", "u", "s"].includes(e.key.toLowerCase())) e.preventDefault();
  }, true);
})();
