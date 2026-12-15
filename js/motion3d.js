// Motor de física 3D em Canvas, tilt tátil com brilho especular,
// observador de revelação 3D e indicador deslizante de navegação.
window.Motion3D = (function () {
  "use strict";

  const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedSysQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  function isReducedMotion() {
    return (
      reducedSysQuery.matches ||
      document.documentElement.getAttribute("data-motion") === "reduced"
    );
  }

  // ---------- 1. Canvas Orbital 3D do Hero ----------
  function initHeroCanvas(canvas) {
    if (!canvas) {
      return { setActive() {}, redraw() {} };
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return { setActive() {}, redraw() {} };
    }

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = null;
    let isActive = true;
    let lastTime = 0;
    let elapsed = 0;

    // Alvos de câmera controlados pelo ponteiro
    let targetYaw = 0;
    let targetPitch = 0;
    let currentYaw = 0;
    let currentPitch = 0;

    const RINGS = [
      {
        rx: 210,
        ry: 92,
        tiltX: 0.92,
        tiltY: -0.36,
        tiltZ: 0.42,
        speed: 0.42,
        color: "rgba(251, 191, 36, 0.46)",
        glow: "#fbbf24",
        particles: [0, Math.PI],
      },
      {
        rx: 185,
        ry: 78,
        tiltX: -0.82,
        tiltY: 0.52,
        tiltZ: -0.68,
        speed: -0.34,
        color: "rgba(45, 212, 191, 0.42)",
        glow: "#2dd4bf",
        particles: [1.1, 4.24],
      },
      {
        rx: 238,
        ry: 105,
        tiltX: 0.45,
        tiltY: 0.88,
        tiltZ: 1.05,
        speed: 0.24,
        color: "rgba(226, 232, 240, 0.28)",
        glow: "#f8fafc",
        particles: [2.4],
      },
    ];

    // Campo sutil de partículas em profundidade
    const DUST = Array.from({ length: 34 }, (_, i) => ({
      x: ((i * 197) % 100) / 100,
      y: ((i * 313) % 100) / 100,
      z: 0.25 + ((i * 53) % 75) / 100,
      r: 1 + (i % 3) * 0.65,
      phase: i * 0.7,
    }));

    function resize() {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (isReducedMotion()) {
        drawFrame(0);
      }
    }

    function rotate3D(x, y, z, ax, ay, az) {
      // Rotação em X
      let cos = Math.cos(ax);
      let sin = Math.sin(ax);
      let y1 = y * cos - z * sin;
      let z1 = y * sin + z * cos;
      let x1 = x;

      // Rotação em Y
      cos = Math.cos(ay);
      sin = Math.sin(ay);
      let x2 = x1 * cos + z1 * sin;
      let z2 = -x1 * sin + z1 * cos;
      let y2 = y1;

      // Rotação em Z
      cos = Math.cos(az);
      sin = Math.sin(az);
      return {
        x: x2 * cos - y2 * sin,
        y: x2 * sin + y2 * cos,
        z: z2,
      };
    }

    function project(pt, cx, cy, focal) {
      const scale = focal / (focal + pt.z);
      return {
        x: cx + pt.x * scale,
        y: cy + pt.y * scale,
        z: pt.z,
        scale,
      };
    }

    function drawFrame(t) {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);

      // Suaviza rotação da câmera
      currentYaw += (targetYaw - currentYaw) * 0.08;
      currentPitch += (targetPitch - currentPitch) * 0.08;

      const autoYaw = isReducedMotion() ? 0 : Math.sin(t * 0.28) * 0.08;
      const autoPitch = isReducedMotion() ? 0 : Math.cos(t * 0.22) * 0.06;
      const camYaw = currentYaw + autoYaw;
      const camPitch = currentPitch + autoPitch;

      const isMobile = width < 760;
      const cx = isMobile ? width * 0.5 : width * 0.72;
      const cy = isMobile ? height * 0.56 : height * 0.5;
      const radiusScale = isMobile ? Math.min(width / 460, 0.78) : Math.min(width / 1200, 1.08);
      const focal = 680;

      // 1. Partículas ambientais
      for (let i = 0; i < DUST.length; i++) {
        const d = DUST[i];
        const driftX = isReducedMotion() ? 0 : Math.sin(t * 0.4 + d.phase) * 14 * d.z;
        const driftY = isReducedMotion() ? 0 : Math.cos(t * 0.35 + d.phase) * 10 * d.z;
        const px = d.x * width + driftX + currentYaw * 48 * d.z;
        const py = d.y * height + driftY + currentPitch * 36 * d.z;
        const alpha = 0.14 + d.z * 0.25;
        ctx.beginPath();
        ctx.arc(px, py, d.r, 0, Math.PI * 2);
        ctx.fillStyle = i % 3 === 0 ? `rgba(251, 191, 36, ${alpha})` : `rgba(203, 213, 225, ${alpha * 0.75})`;
        ctx.fill();
      }

      // 2. Desenha anéis orbitais 3D e coleta partículas para ordenação por profundidade
      const electronSprites = [];
      const segments = 68;

      for (let rIdx = 0; rIdx < RINGS.length; rIdx++) {
        const ring = RINGS[rIdx];
        const spin = isReducedMotion() ? 0 : t * ring.speed * 0.25;
        const rx = ring.rx * radiusScale;
        const ry = ring.ry * radiusScale;

        ctx.beginPath();
        for (let s = 0; s <= segments; s++) {
          const theta = (s / segments) * Math.PI * 2;
          const lx = Math.cos(theta) * rx;
          const ly = Math.sin(theta) * ry;
          const p3 = rotate3D(lx, ly, 0, ring.tiltX + camPitch, ring.tiltY + camYaw, ring.tiltZ + spin);
          const p2 = project(p3, cx, cy, focal);
          if (s === 0) ctx.moveTo(p2.x, p2.y);
          else ctx.lineTo(p2.x, p2.y);
        }
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = isMobile ? 1.15 : 1.5;
        ctx.stroke();

        // Partículas orbitando ao longo do anel
        for (let p = 0; p < ring.particles.length; p++) {
          const baseAng = ring.particles[p];
          const ang = baseAng + (isReducedMotion() ? 0 : t * ring.speed * 1.9);
          const lx = Math.cos(ang) * rx;
          const ly = Math.sin(ang) * ry;
          const p3 = rotate3D(lx, ly, 0, ring.tiltX + camPitch, ring.tiltY + camYaw, ring.tiltZ + spin);
          const p2 = project(p3, cx, cy, focal);
          electronSprites.push({
            x: p2.x,
            y: p2.y,
            z: p2.z,
            scale: p2.scale,
            color: ring.glow,
          });
        }
      }

      // 3. Ordena partículas do fundo para frente e desenha brilho suave
      electronSprites.sort((a, b) => b.z - a.z);
      for (let i = 0; i < electronSprites.length; i++) {
        const e = electronSprites[i];
        const r = Math.max(2.2, 4.2 * e.scale * radiusScale);
        const halo = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, r * 3.8);
        halo.addColorStop(0, e.color);
        halo.addColorStop(0.35, e.color + "88");
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.beginPath();
        ctx.arc(e.x, e.y, r * 3.8, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(e.x, e.y, r, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }
    }

    function tick(now) {
      if (!isActive || document.hidden || isReducedMotion()) {
        rafId = null;
        return;
      }
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;
      drawFrame(elapsed);
      rafId = requestAnimationFrame(tick);
    }

    function start() {
      if (isReducedMotion()) {
        drawFrame(0);
        return;
      }
      if (!rafId && isActive && !document.hidden) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    }

    function stop() {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    // Interação de ponteiro na seção do Hero
    const heroSection = canvas.closest(".hero") || canvas.parentElement;
    if (heroSection && finePointerQuery.matches) {
      heroSection.addEventListener("pointermove", (ev) => {
        if (isReducedMotion()) return;
        const rect = heroSection.getBoundingClientRect();
        const nx = (ev.clientX - rect.left) / rect.width - 0.5;
        const ny = (ev.clientY - rect.top) / rect.height - 0.5;
        targetYaw = nx * 0.42;
        targetPitch = -ny * 0.32;
      });
      heroSection.addEventListener("pointerleave", () => {
        targetYaw = 0;
        targetPitch = 0;
      });
    }

    if ("ResizeObserver" in window && heroSection) {
      const ro = new ResizeObserver(resize);
      ro.observe(heroSection);
    } else {
      window.addEventListener("resize", resize);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else if (isActive) start();
    });

    resize();
    start();

    return {
      setActive(active) {
        isActive = Boolean(active);
        if (isActive) {
          resize();
          start();
        } else {
          stop();
        }
      },
      redraw() {
        resize();
        if (isReducedMotion()) {
          stop();
          drawFrame(0);
        } else if (isActive) {
          start();
        }
      },
    };
  }

  // ---------- 2. Tilt 3D Tátil com Brilho Especular ----------
  function attachTilt(container, options = {}) {
    const root = typeof container === "string" ? document.querySelector(container) : container;
    if (!root || !finePointerQuery.matches) return;
    if (root.dataset.tiltBound === "true") return;
    root.dataset.tiltBound = "true";

    const selector = options.selector || ".tilt-card";
    const maxDeg = typeof options.maxDeg === "number" ? options.maxDeg : 7;

    let pendingCard = null;
    let pendingEvent = null;
    let raf = 0;

    function resetCard(card) {
      if (!card) return;
      card.style.setProperty("--rx", "0deg");
      card.style.setProperty("--ry", "0deg");
      card.style.setProperty("--glare-o", "0");
      card.classList.remove("is-tilting");
    }

    function updateTilt() {
      raf = 0;
      if (!pendingCard || !pendingEvent || isReducedMotion()) return;
      const rect = pendingCard.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = Math.min(Math.max((pendingEvent.clientX - rect.left) / rect.width, 0), 1);
      const py = Math.min(Math.max((pendingEvent.clientY - rect.top) / rect.height, 0), 1);
      const rx = ((0.5 - py) * 2 * maxDeg).toFixed(2);
      const ry = ((px - 0.5) * 2 * maxDeg).toFixed(2);

      pendingCard.classList.add("is-tilting");
      pendingCard.style.setProperty("--rx", `${rx}deg`);
      pendingCard.style.setProperty("--ry", `${ry}deg`);
      pendingCard.style.setProperty("--glare-x", `${(px * 100).toFixed(1)}%`);
      pendingCard.style.setProperty("--glare-y", `${(py * 100).toFixed(1)}%`);
      pendingCard.style.setProperty("--glare-o", "1");
    }

    root.addEventListener("pointermove", (ev) => {
      if (isReducedMotion()) return;
      const card = root.matches(selector) ? root : ev.target.closest(selector);
      if (!card || !root.contains(card)) return;
      if (pendingCard && pendingCard !== card) {
        resetCard(pendingCard);
      }
      pendingCard = card;
      pendingEvent = ev;
      if (!raf) raf = requestAnimationFrame(updateTilt);
    });

    root.addEventListener("pointerout", (ev) => {
      const card = root.matches(selector) ? root : ev.target.closest(selector);
      if (!card) return;
      const next = ev.relatedTarget;
      if (!next || !card.contains(next)) {
        resetCard(card);
        if (pendingCard === card) pendingCard = null;
      }
    });

    root.addEventListener("pointerleave", () => {
      if (pendingCard) {
        resetCard(pendingCard);
        pendingCard = null;
      }
    });
  }

  // ---------- 3. Observador de Revelação 3D ----------
  let revealObserver = null;
  function observeReveals(container = document) {
    const items = Array.from(container.querySelectorAll(".reveal-3d"));
    if (!items.length) return;

    if (isReducedMotion() || !("IntersectionObserver" in window)) {
      items.forEach((el) => el.classList.add("is-revealed"));
      return;
    }

    if (!revealObserver) {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-revealed");
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
      );
    }

    items.forEach((el, idx) => {
      el.style.setProperty("--stagger-i", String(idx % 12));
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
        el.classList.add("is-revealed");
      } else {
        revealObserver.observe(el);
      }
    });
  }

  // ---------- 4. Indicador Deslizante de Navegação ----------
  function updateNavIndicator(navEl, activeEl) {
    if (!navEl) return;
    let indicator = navEl.querySelector(".nav-sliding-indicator");
    if (!indicator) {
      indicator = document.createElement("span");
      indicator.className = "nav-sliding-indicator";
      indicator.setAttribute("aria-hidden", "true");
      navEl.appendChild(indicator);
    }
    if (!activeEl || activeEl.offsetWidth === 0) {
      indicator.style.opacity = "0";
      return;
    }
    const left = activeEl.offsetLeft;
    const width = activeEl.offsetWidth;
    indicator.style.opacity = "1";
    indicator.style.width = `${width}px`;
    indicator.style.transform = `translate3d(${left}px, 0, 0)`;
  }

  // ---------- 5. Animação de Contadores ----------
  function animateCounters(root = document) {
    const nodes = root.querySelectorAll("[data-count-to]");
    nodes.forEach((el) => {
      const target = Number(el.getAttribute("data-count-to") || "0");
      const suffix = el.getAttribute("data-count-suffix") || "";
      if (!target || isReducedMotion()) {
        el.textContent = `${target}${suffix}`;
        return;
      }
      const duration = 680;
      const start = performance.now();
      function step(now) {
        const p = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        const val = Math.round(eased * target);
        el.textContent = `${val}${suffix}`;
        if (p < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  return {
    isReducedMotion,
    initHeroCanvas,
    attachTilt,
    observeReveals,
    updateNavIndicator,
    animateCounters,
  };
})();
