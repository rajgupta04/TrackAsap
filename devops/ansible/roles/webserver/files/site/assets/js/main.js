/* ==========================================================================
   TrackAsap CloudOps — main.js
   Vanilla JS: draggable nodes + live wires, server-info fill, scrollspy,
   scroll-reveal, parallax, mobile stacking. No dependencies.
   ========================================================================== */
(() => {
  'use strict';

  const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MOBILE_MQ = window.matchMedia('(max-width: 768px)');

  /* ------------------------------------------------------------------ */
  /* 1. Live Server Details card (populated by Ansible from server-info.js)
     Falls back to sample values for local preview when the file is absent.
  ------------------------------------------------------------------ */
  function fillServerDetails() {
    const root = document.getElementById('serverDetails');
    if (!root) return;

    // No fabricated values: missing SERVER_INFO or empty fields render as N/A.
    const info = window.SERVER_INFO || {};

    const fmtDate = (v) => {
      const d = new Date(v);
      return isNaN(d) ? String(v) : d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
    };

    root.querySelectorAll('[data-field]').forEach((dd) => {
      const key = dd.dataset.field;
      const val = info[key];
      if (key === 'deployedAt') {
        dd.textContent = val ? fmtDate(val) : 'Local preview';
      } else {
        dd.textContent = val || 'N/A';
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /* 2. Node graph: positions, dragging, wire drawing
  ------------------------------------------------------------------ */
  const canvas = document.getElementById('canvas');
  const wiresSvg = document.getElementById('wires');

  // Links between node output ports and input ports (left → right flow)
  const LINKS = [
    { from: 'terraform', to: 'ansible' },
    { from: 'ansible',   to: 'nagios'  },
    { from: 'nagios',    to: 'result'  },
  ];

  // Default layout as fractions of the canvas size (desktop only)
  const DEFAULT_POS = {
    terraform: { fx: 0.03,  fy: 0.10 },
    ansible:   { fx: 0.28,  fy: 0.42 },
    nagios:    { fx: 0.52,  fy: 0.06 },
    result:    { fx: 0.74,  fy: 0.24 },
  };

  const nodes = {};
  const dragged = {}; // node -> {x, y} once the user moves it

  function initNodes() {
    document.querySelectorAll('.node[data-node]').forEach((el) => {
      nodes[el.dataset.node] = el;
    });
    layoutNodes();
    drawWires();
  }

  function layoutNodes() {
    if (MOBILE_MQ.matches || !canvas) return;
    const cw = canvas.clientWidth;
    const ch = canvas.clientHeight;
    Object.entries(DEFAULT_POS).forEach(([key, p]) => {
      const el = nodes[key];
      if (!el) return;
      const pos = dragged[key] || {
        x: p.fx * cw,
        y: p.fy * ch,
      };
      el.style.left = pos.x + 'px';
      el.style.top = pos.y + 'px';
    });
  }

  function portPoint(nodeKey, dir) {
    const el = nodes[nodeKey];
    const port = el && el.querySelector(dir === 'out' ? '.port--out' : '.port--in');
    const rect = canvas.getBoundingClientRect();
    if (port) {
      const pr = port.getBoundingClientRect();
      return {
        x: pr.left + pr.width / 2 - rect.left,
        y: pr.top + pr.height / 2 - rect.top,
      };
    }
    // Fallback: node edge midpoint
    const nr = el.getBoundingClientRect();
    return {
      x: dir === 'out' ? nr.right - rect.left : nr.left - rect.left,
      y: nr.top + nr.height / 2 - rect.top,
    };
  }

  function drawWires() {
    if (!canvas || !wiresSvg) return;
    const mobile = MOBILE_MQ.matches;
    wiresSvg.innerHTML = '';
    const NS = 'http://www.w3.org/2000/svg';

    LINKS.forEach(({ from, to }, i) => {
      let p1, p2;
      if (mobile) {
        // Vertical flow: bottom-centre of upper node → top-centre of lower node
        const r1 = nodes[from].getBoundingClientRect();
        const r2 = nodes[to].getBoundingClientRect();
        const c = canvas.getBoundingClientRect();
        p1 = { x: r1.left + r1.width / 2 - c.left, y: r1.bottom - c.top };
        p2 = { x: r2.left + r2.width / 2 - c.left, y: r2.top - c.top };
      } else {
        p1 = portPoint(from, 'out');
        p2 = portPoint(to, 'in');
      }

      // Smooth cubic bezier — horizontal bias on desktop, vertical on mobile
      const dx = Math.max(40, Math.abs(p2.x - p1.x) * 0.5);
      const c1 = mobile
        ? { x: p1.x, y: p1.y + (p2.y - p1.y) * 0.55 }
        : { x: p1.x + dx, y: p1.y };
      const c2 = mobile
        ? { x: p2.x, y: p2.y - (p2.y - p1.y) * 0.55 }
        : { x: p2.x - dx, y: p2.y };
      const d = `M ${p1.x} ${p1.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${p2.x} ${p2.y}`;

      const glow = document.createElementNS(NS, 'path');
      glow.setAttribute('class', 'wire-glow');
      glow.setAttribute('d', d);
      glow.setAttribute('stroke', 'rgba(255,255,255,.5)');

      const flow = document.createElementNS(NS, 'path');
      flow.setAttribute('class', 'wire-path wire-path--flow');
      flow.setAttribute('d', d);
      flow.setAttribute('stroke', i === 1 ? 'rgba(96,165,250,.9)' : 'rgba(167,139,250,.9)');

      const base = document.createElementNS(NS, 'path');
      base.setAttribute('class', 'wire-path');
      base.setAttribute('d', d);
      base.setAttribute('stroke', 'rgba(255,255,255,.22)');

      wiresSvg.appendChild(glow);
      wiresSvg.appendChild(base);
      wiresSvg.appendChild(flow);
    });
  }

  /* Dragging (desktop only) */
  let rafId = null;
  function enableDragging() {
    Object.values(nodes).forEach((el) => {
      el.addEventListener('pointerdown', onPointerDown);
    });
  }

  function onPointerDown(e) {
    if (MOBILE_MQ.matches || e.button !== 0) return;
    const el = e.currentTarget;
    const key = el.dataset.node;
    const rect = el.getBoundingClientRect();
    const grab = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
      moved: false,
      sx: e.clientX, sy: e.clientY,
    };
    el.classList.add('is-dragging');
    el.setPointerCapture(e.pointerId);

    const move = (ev) => {
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      let x = ev.clientX - canvas.getBoundingClientRect().left - grab.dx;
      let y = ev.clientY - canvas.getBoundingClientRect().top - grab.dy;
      x = Math.min(Math.max(0, x), cw - el.offsetWidth);
      y = Math.min(Math.max(0, y), ch - el.offsetHeight);
      if (Math.abs(ev.clientX - grab.sx) + Math.abs(ev.clientY - grab.sy) > 4) grab.moved = true;
      dragged[key] = { x, y };
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(drawWires);
    };

    const up = (ev) => {
      el.classList.remove('is-dragging');
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      // Treat tiny movements as clicks → scroll to detail section
      if (!grab.moved) scrollToSection(key);
    };

    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }

  /* Node click / Enter → smooth-scroll to its detail section */
  const NODE_TARGETS = {
    terraform: '#architecture',
    ansible:   '#architecture',
    nagios:    '#monitoring',
    result:    '#testing',
  };
  function scrollToSection(key) {
    const target = NODE_TARGETS[key];
    const sec = target && document.querySelector(target);
    if (sec) sec.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'start' });
  }
  function bindNodeKeys() {
    Object.values(nodes).forEach((el) => {
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          scrollToSection(el.dataset.node);
        }
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* 3. Scrollspy — highlight active toolbar tab
  ------------------------------------------------------------------ */
  function initScrollSpy() {
    const tabs = document.querySelectorAll('.tab[data-spy]');
    const map = {};
    tabs.forEach((t) => { map[t.dataset.spy] = t; });
    const sections = ['overview', 'architecture', 'monitoring', 'testing']
      .map((id) => document.getElementById(id)).filter(Boolean);

    const spy = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          tabs.forEach((t) => t.classList.remove('is-active'));
          const tab = map[en.target.id];
          if (tab) tab.classList.add('is-active');
        }
      });
    }, { rootMargin: '-40% 0px -55% 0px' });

    sections.forEach((s) => spy.observe(s));
  }

  /* ------------------------------------------------------------------ */
  /* 4. Scroll-reveal animations
  ------------------------------------------------------------------ */
  function initReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window) || REDUCED) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) {
          en.target.classList.add('is-visible');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    els.forEach((el) => io.observe(el));
  }

  /* ------------------------------------------------------------------ */
  /* 5. Parallax on hero glows (disabled for reduced motion)
  ------------------------------------------------------------------ */
  function initParallax() {
    if (REDUCED || MOBILE_MQ.matches) return;
    const hero = document.querySelector('.hero');
    const glows = hero.querySelectorAll('[data-parallax]');
    hero.addEventListener('mousemove', (e) => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      glows.forEach((g) => {
        const f = parseFloat(g.dataset.parallax) || 0.04;
        g.style.transform = `translate(${nx * f * 600}px, ${ny * f * 600}px)`;
      });
    });
    hero.addEventListener('mouseleave', () => {
      glows.forEach((g) => { g.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------------ */
  /* 6. Floating cursor-tag positions
  ------------------------------------------------------------------ */
  function initCursorTags() {
    // Anchored just outside each node's corners so they never cover
    // titles, subtitles or row content.
    const spots = {
      1: { top: '1.5%', left: '23%' },   // Terraform — top-right corner
      2: { top: '78%',  left: '25%' },   // Ansible — below bottom-left corner
      3: { top: '46%',  left: '66%' },   // Nagios — below bottom-right corner
    };
    document.querySelectorAll('.cursor-tag[data-drift]').forEach((tag) => {
      const s = spots[tag.dataset.drift];
      if (s) { tag.style.top = s.top; tag.style.left = s.left; }
    });
  }

  /* ------------------------------------------------------------------ */
  /* 7. Small toast for Report button + resize handling
  ------------------------------------------------------------------ */
  function initMisc() {
    const reportBtn = document.getElementById('reportBtn');
    if (reportBtn) {
      reportBtn.addEventListener('click', () => {
        showToast('Nagios telemetry active on port 8085 (/nagios).');
      });
    }
    const githubBtn = document.getElementById('githubBtn');
    if (githubBtn) githubBtn.setAttribute('aria-label', 'View TrackAsap DevOps on GitHub');
  }

  let toastEl = null;
  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add('toast--show');
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(() => toastEl.classList.remove('toast--show'), 2600);
  }

  /* ------------------------------------------------------------------ */
  /* 8. Architecture diagram: phase filter + component details
  ------------------------------------------------------------------ */
  const ARCH_INFO = {
    dev:     { title: 'Developer machine',
               text: 'Single control node. Terraform and Ansible both run from here against the AWS API and the instances respectively.' },
    tf:      { title: 'Terraform',
               text: 'Provisions the VPC, two EC2 instances, security groups and the key pair — then writes the dynamic Ansible inventory used by the next phase.' },
    ansible: { title: 'Ansible',
               text: 'Pushes Nginx, the NRPE agent, Nagios config and Jinja2 templates to both instances. Fully idempotent — a second run reports changed=0.' },
    ec2mon:  { title: 'Monitoring EC2',
               text: 'Hosts Nagios Core 4 and the check configuration for all five services. Receives NRPE metric data from the web server over TCP 5666.' },
    ec2web:  { title: 'Web EC2',
               text: 'Serves the site via Nginx on port 80. The NRPE agent exposes disk, CPU and load metrics to Nagios on port 5666.' },
  };

  function initArchitecture() {
    const svg = document.getElementById('archSvg');
    if (!svg) return;

    // SMIL packets are decorative — strip them entirely for reduced motion
    if (REDUCED) {
      svg.querySelectorAll('.packets').forEach((g) => g.remove());
    }

    // Component → detail card
    const titleEl = document.getElementById('archDetailTitle');
    const textEl = document.getElementById('archDetailText');
    const nodes = svg.querySelectorAll('.arch-node[data-el]');

    function select(el) {
      nodes.forEach((n) => n.classList.toggle('is-selected', n === el));
      const info = ARCH_INFO[el.dataset.el];
      if (info && titleEl && textEl) {
        titleEl.textContent = info.title;
        textEl.textContent = info.text;
      }
    }

    nodes.forEach((el) => {
      el.addEventListener('click', () => select(el));
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          select(el);
        }
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Boot
  ------------------------------------------------------------------ */
  function boot() {
    fillServerDetails();
    initNodes();
    bindNodeKeys();
    enableDragging();
    initScrollSpy();
    initReveal();
    initParallax();
    initCursorTags();
    initMisc();
    initArchitecture();

    window.addEventListener('load', () => { layoutNodes(); drawWires(); });

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        layoutNodes();
        drawWires();
      }, 120);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
