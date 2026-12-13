/* Lunela · site cinematográfico — filme no canvas controlado pelo scroll (GSAP ScrollTrigger + Lenis) */
(() => {
  "use strict";

  // Número do WhatsApp da loja (só dígitos, com DDI 55). Vazio = abre o WhatsApp pra escolher o contato.
  const WHATSAPP = "";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mouseFino = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const mobile = () => innerWidth <= 880;

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  scrollTo(0, 0);

  /* ---------- WhatsApp ---------- */
  $$("a.wa").forEach(a => {
    const txt = encodeURIComponent(a.dataset.msg || "Olá! Quero fazer um pedido na Lunela.");
    a.href = WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${txt}` : `https://wa.me/?text=${txt}`;
    a.target = "_blank"; a.rel = "noopener";
  });

  /* ---------- Scroll suave (Lenis) ---------- */
  let lenis = null;
  if (!reduz) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  $$("[data-scroll-to]").forEach(a => a.addEventListener("click", e => {
    e.preventDefault();
    lenis ? lenis.scrollTo(0, { duration: 2 }) : scrollTo({ top: 0, behavior: "smooth" });
  }));

  /* ---------- Neve em canvas (3 camadas) ---------- */
  (() => {
    const cv = $("#neve"), ctx = cv.getContext("2d");
    let W = 0, H = 0, flocos = [], raf = 0, ativo = true, t = 0;
    const camadas = [
      { r: [0.6, 1.2], v: [0.25, 0.5], a: 0.4, peso: 0.5, drift: 0.25 },
      { r: [1.2, 2.0], v: [0.5, 0.9], a: 0.6, peso: 0.32, drift: 0.45 },
      { r: [2.2, 3.2], v: [0.9, 1.4], a: 0.8, peso: 0.18, drift: 0.7 }
    ];
    const rnd = (a, b) => a + Math.random() * (b - a);
    const novo = (c, topo) => ({ c, x: rnd(0, W), y: topo ? rnd(-H * 0.2, 0) : rnd(0, H), r: rnd(...c.r), v: rnd(...c.v), fase: rnd(0, 6.28), amp: rnd(0.3, 1) * c.drift });
    function resize() {
      const dpr = Math.min(devicePixelRatio || 1, mobile() ? 1.25 : 1.5);
      W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const base = Math.min(Math.round((W * H) / (mobile() ? 11000 : 9500)), mobile() ? 55 : 130);
      const total = reduz ? Math.round(base * 0.3) : base;
      flocos = [];
      camadas.forEach(c => { for (let i = 0; i < Math.round(total * c.peso); i++) flocos.push(novo(c, false)); });
    }
    function frame() {
      t += 0.012;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = "#fff";
      for (const f of flocos) {
        f.y += f.v * (reduz ? 0.3 : 1);
        f.x += Math.sin(t + f.fase) * f.amp;
        if (f.y > H + 6) Object.assign(f, novo(f.c, true));
        if (f.x > W + 6) f.x = -6; else if (f.x < -6) f.x = W + 6;
        ctx.globalAlpha = f.c.a;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
        if (f.r > 1.1) { ctx.lineWidth = 0.6; ctx.strokeStyle = "rgba(140,110,80,.25)"; ctx.stroke(); }
      }
      ctx.globalAlpha = 1;
      if (ativo) raf = requestAnimationFrame(frame);
    }
    resize();
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 150); });
    document.addEventListener("visibilitychange", () => { ativo = !document.hidden; cancelAnimationFrame(raf); if (ativo) raf = requestAnimationFrame(frame); });
    raf = requestAnimationFrame(frame);
  })();

  /* ---------- Filme: sequência de frames no canvas ---------- */
  const F = window.LUNELA_FRAMES; // { d:{n,w,h,dir}, m:{n,w,h,dir} }
  const conj = (mobile() && innerHeight > innerWidth) ? F.m : F.d;
  const filme = $("#filme"), fctx = filme.getContext("2d", { alpha: false });
  const imgs = new Array(conj.n);
  let frameAtual = -1, frameAlvo = 0, framePos = 0;
  const srcDe = i => `${conj.dir}/${String(i + 1).padStart(4, "0")}.webp`;

  function ajustaFilme() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const cw = filme.clientWidth, ch = filme.clientHeight;
    // não passa muito da resolução do frame: economiza preenchimento no celular
    const esc = Math.min(dpr, Math.max(1, (conj.h * 1.35) / ch));
    filme.width = Math.round(cw * esc); filme.height = Math.round(ch * esc);
    frameAtual = -1; desenha(Math.round(framePos));
  }
  function desenha(i) {
    let img = imgs[i];
    if (!img || !img.complete || !img.naturalWidth) { // usa o frame carregado mais próximo
      for (let d = 1; d < conj.n && !(img && img.complete && img.naturalWidth); d++) img = imgs[i - d] || imgs[i + d];
      if (!img || !img.complete || !img.naturalWidth) return;
    } else if (i === frameAtual) return;
    frameAtual = i;
    const cw = filme.width, ch = filme.height, iw = img.naturalWidth, ih = img.naturalHeight;
    const s = Math.max(cw / iw, ch / ih), w = iw * s, h = ih * s;
    fctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
  }
  gsap.ticker.add(() => {
    const d = frameAlvo - framePos;
    if (Math.abs(d) < 0.01) return;
    framePos += d * (reduz ? 1 : 0.22);
    desenha(Math.max(0, Math.min(conj.n - 1, Math.round(framePos))));
  });
  let rf; addEventListener("resize", () => { clearTimeout(rf); rf = setTimeout(ajustaFilme, 120); });

  /* ---------- Carregamento com porcentagem ---------- */
  const loader = $("#loader"), pct = $("#pct"), pctBar = $("#pctBar");
  let carregados = 0, mostrado = 0;
  const pronto = new Promise(resolve => {
    let fila = 0;
    const paralelos = mobile() ? 6 : 10;
    const fim = () => { carregados++; if (carregados >= conj.n) resolve(); else proximo(); };
    function proximo() {
      if (fila >= conj.n) return;
      const i = fila++, img = new Image();
      img.decoding = "async";
      img.onload = () => { if (i === 0) ajustaFilme(); fim(); };
      img.onerror = fim;
      img.src = srcDe(i);
      imgs[i] = img;
    }
    for (let k = 0; k < paralelos; k++) proximo();
  });
  const tickPct = () => {
    const alvo = (carregados / conj.n) * 100;
    mostrado += (alvo - mostrado) * 0.18;
    if (alvo - mostrado < 0.4) mostrado = alvo;
    pct.textContent = Math.round(mostrado);
    pctBar.style.transform = `scaleX(${mostrado / 100})`;
  };
  gsap.ticker.add(tickPct);

  /* ---------- Capítulos + pin ---------- */
  const cine = $("#cine"), caps = $$(".cap"), prog = $$(".cine-prog li"), topo = $(".topo");
  // janelas (em fração do scroll do hero) em que cada capítulo fica na tela
  const JAN = [[0, 0.13], [0.22, 0.39], [0.45, 0.59], [0.64, 0.78], [0.87, 1]];
  gsap.set(caps, { autoAlpha: 0, y: 50 });
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: {
      trigger: cine, start: "top top", end: () => "+=" + Math.round(innerHeight * (mobile() ? 5 : 6)),
      pin: true, scrub: true, anticipatePin: 1, invalidateOnRefresh: true,
      onUpdate: self => {
        frameAlvo = self.progress * (conj.n - 1);
        let idx = 0; JAN.forEach((j, i) => { if (self.progress >= j[0] - 0.04) idx = i; });
        prog.forEach((li, i) => li.classList.toggle("on", i === idx));
      }
    }
  });
  const FADE = 0.045;
  caps.forEach((c, i) => {
    const [a, b] = JAN[i];
    if (i > 0) tl.fromTo(c, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: FADE, ease: "power2.out" }, a);
    if (i < caps.length - 1) tl.fromTo(c, { autoAlpha: 1, y: 0 }, { autoAlpha: 0, y: -50, duration: FADE, ease: "power2.in", immediateRender: false }, b);
  });
  tl.to(".cine-hint", { autoAlpha: 0, duration: 0.04 }, 0.01);
  tl.set({}, {}, 1);

  const aoRolar = () => topo.classList.toggle("solid", scrollY > innerHeight * 0.5);
  addEventListener("scroll", aoRolar, { passive: true });

  /* ---------- Vídeo do Papai Noel no celular ---------- */
  const video = $("#noelVideo"), somBtn = $("#somBtn"), somTxt = $(".som-txt", somBtn);
  const play = () => { const p = video.play(); if (p && p.catch) p.catch(() => {}); };
  somBtn.addEventListener("click", () => {
    video.muted = !video.muted;
    if (!video.muted) { video.volume = 1; play(); }
    somBtn.setAttribute("aria-pressed", String(!video.muted));
    somTxt.textContent = video.muted ? "Ligar som" : "Desligar som";
  });
  ScrollTrigger.create({ trigger: "#phone", start: "top 75%", end: "bottom 15%",
    onEnter: play, onEnterBack: play, onLeave: () => video.pause(), onLeaveBack: () => video.pause() });
  document.addEventListener("visibilitychange", () => { if (document.hidden) video.pause(); });
  gsap.from("#phone", { scrollTrigger: { trigger: "#recado", start: "top 75%", once: true },
    y: 90, rotation: 5, autoAlpha: 0, duration: 1.3, ease: "power3.out" });
  if (!reduz) gsap.to("#phone", { yPercent: -5, ease: "none", scrollTrigger: { trigger: "#recado", start: "top bottom", end: "bottom top", scrub: true } });

  /* ---------- Botão flutuante ---------- */
  const flut = $(".flutuante");
  let flutVisivel = false;
  const tPassou = ScrollTrigger.create({ trigger: "#presentes", start: "top 85%", endTrigger: "footer", end: "bottom top", onToggle: () => atualizaFlut() });
  const tCtas = ["#presentes", ".faixa .box"].map(sel => ScrollTrigger.create({ trigger: sel, start: "top 70%", end: "bottom 30%", onToggle: () => atualizaFlut() }));
  function atualizaFlut() {
    const mostra = tPassou.isActive && !tCtas.some(t => t.isActive);
    if (mostra === flutVisivel) return;
    flutVisivel = mostra;
    gsap.to(flut, mostra ? { y: 0, opacity: 1, duration: 0.6, ease: "back.out(1.6)", overwrite: true }
                         : { y: "140%", opacity: 0, duration: 0.4, ease: "power2.in", overwrite: true });
    flut.style.pointerEvents = mostra ? "auto" : "none";
  }

  /* ---------- Textos que entram com o scroll ---------- */
  const reveals = $$("[data-reveal]");
  gsap.set(reveals, { autoAlpha: 0, y: 36 });
  ScrollTrigger.batch(reveals, { start: "top 88%", once: true,
    onEnter: batch => gsap.to(batch, { autoAlpha: 1, y: 0, duration: 1, ease: "power3.out", stagger: 0.1 }) });

  /* ---------- Produtos: entrada em sequência, inclinação 3D, carrossel ---------- */
  const cards = $$(".card");
  const brilhoPassa = (el, delay = 0) => gsap.fromTo(el, { backgroundPosition: "150% 0" }, { backgroundPosition: "-60% 0", duration: 1.3, ease: "power2.inOut", delay });
  gsap.set(cards, { autoAlpha: 0, y: 90, rotationX: mobile() ? 0 : -14, transformPerspective: 1000, transformOrigin: "50% 100%" });
  ScrollTrigger.create({ trigger: "#grid", start: "top 82%", once: true, onEnter: () => {
    gsap.to(cards, { autoAlpha: 1, y: 0, rotationX: 0, duration: 1.1, ease: "power3.out", stagger: 0.16 });
    cards.forEach((c, i) => brilhoPassa($(".brilho", c), 0.6 + i * 0.16));
  } });
  if (mouseFino && !reduz) {
    cards.forEach(c => {
      const inner = $(".card-in", c), brilho = $(".brilho", c);
      gsap.set(inner, { transformPerspective: 900 });
      const rx = gsap.quickTo(inner, "rotationX", { duration: 0.5, ease: "power3.out" });
      const ry = gsap.quickTo(inner, "rotationY", { duration: 0.5, ease: "power3.out" });
      c.addEventListener("pointermove", e => {
        if (mobile()) return;
        const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
        ry((px - 0.5) * 16); rx(-(py - 0.5) * 12);
        brilho.style.setProperty("--mx", px * 100 + "%"); brilho.style.setProperty("--my", py * 100 + "%");
      });
      c.addEventListener("pointerenter", () => { if (!mobile()) brilhoPassa(brilho); });
      c.addEventListener("pointerleave", () => { rx(0); ry(0); });
    });
  }
  const car = $("#carrossel"), dots = $$("#dots i");
  car.addEventListener("scroll", () => {
    const meio = car.scrollLeft + car.clientWidth / 2;
    let idx = 0, menor = Infinity;
    cards.forEach((c, i) => { const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - meio); if (d < menor) { menor = d; idx = i; } });
    dots.forEach((d, i) => d.classList.toggle("on", i === idx));
  }, { passive: true });

  /* ---------- Contagem regressiva flip clock ---------- */
  const alvoNatal = (() => {
    const ano = new Date().getUTCFullYear();
    let t = Date.parse(`${ano}-12-25T00:00:00-03:00`);
    if (Date.now() >= t + 86400000) t = Date.parse(`${ano + 1}-12-25T00:00:00-03:00`);
    return t;
  })();
  function criaFlip() {
    const f = document.createElement("div");
    f.className = "flip";
    f.innerHTML = '<div class="half t"><b>0</b></div><div class="half b"><b>0</b></div><div class="half ft"><b>0</b></div><div class="half fb"><b>0</b></div>';
    f.dataset.v = "0";
    return f;
  }
  function viraFlip(f, v, anima) {
    if (f.dataset.v === v) return;
    const [t, b, ft, fb] = $$(".half b", f), velho = f.dataset.v, pft = ft.parentNode, pfb = fb.parentNode;
    f.dataset.v = v;
    gsap.killTweensOf([pft, pfb]);
    gsap.set(pft, { rotationX: 0 }); gsap.set(pfb, { rotationX: 90 });
    if (!anima || reduz) { t.textContent = b.textContent = ft.textContent = fb.textContent = v; return; }
    t.textContent = v; b.textContent = velho; ft.textContent = velho; fb.textContent = v;
    gsap.timeline()
      .to(pft, { rotationX: -90, duration: 0.28, ease: "power2.in" })
      .to(pfb, { rotationX: 0, duration: 0.32, ease: "bounce.out" })
      .add(() => { b.textContent = v; ft.textContent = v; gsap.set(pft, { rotationX: 0 }); gsap.set(pfb, { rotationX: 90 }); });
  }
  const unidades = {};
  $$("#relogio .unid").forEach(u => { unidades[u.dataset.unit] = { el: $(".digits", u), flips: [] }; });
  const tituloCont = $("#cont-titulo");
  let relogioAnima = false;
  function atualizaRelogio() {
    const diff = Math.max(0, alvoNatal - Date.now()), s = Math.floor(diff / 1000);
    const vals = { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
    for (const k in vals) {
      const txt = String(vals[k]).padStart(2, "0"), u = unidades[k];
      while (u.flips.length < txt.length) { const f = criaFlip(); u.el.appendChild(f); u.flips.push(f); }
      txt.split("").forEach((ch, i) => viraFlip(u.flips[i], ch, relogioAnima));
    }
    tituloCont.textContent = diff <= 0 ? "Feliz Natal!" : (vals.d === 1 ? "Falta 1 dia pro Natal" : `Faltam ${vals.d} dias pro Natal`);
  }
  atualizaRelogio(); relogioAnima = true;
  setInterval(atualizaRelogio, 1000);
  gsap.from("#relogio .unid, #relogio .sep", { scrollTrigger: { trigger: "#relogio", start: "top 88%", once: true },
    autoAlpha: 0, y: 30, rotationX: -60, transformPerspective: 600, stagger: 0.08, duration: 0.9, ease: "back.out(1.5)" });

  /* ---------- Abertura ---------- */
  gsap.set(topo, { yPercent: -100 });
  gsap.set(".cine-prog, .cine-hint", { autoAlpha: 0 });
  const minimo = new Promise(r => setTimeout(r, 1100));
  const fontes = Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(r => setTimeout(r, 1500))]);
  Promise.all([pronto, minimo, fontes]).then(() => new Promise(r => setTimeout(r, 350))).then(() => {
    gsap.ticker.remove(tickPct);
    pct.textContent = "100"; pctBar.style.transform = "scaleX(1)";
    ajustaFilme();
    ScrollTrigger.refresh();
    gsap.timeline()
      .to(loader, { yPercent: -100, duration: 1, ease: "power4.inOut" })
      .add(() => {
        loader.remove();
        document.documentElement.classList.remove("is-loading");
        if (lenis) lenis.start();
      })
      .fromTo(caps[0], { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 1.2, ease: "power4.out" }, "-=0.45")
      .to(topo, { yPercent: 0, duration: 0.9, ease: "power4.out" }, "<0.1")
      .to(".cine-prog, .cine-hint", { autoAlpha: 1, duration: 0.8 }, "<0.2");
  });

  addEventListener("load", () => ScrollTrigger.refresh());
})();
