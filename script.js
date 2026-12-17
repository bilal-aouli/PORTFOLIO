(() => {
  const yearSpan = document.getElementById("currentYear");
  if (yearSpan) yearSpan.textContent = String(new Date().getFullYear());

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const swarmLayer = document.getElementById("white-swarm-layer");
  const buildItems = Array.from(document.querySelectorAll("[data-build]"));
  const sections = Array.from(document.querySelectorAll("[data-section-group]"));
  const footerEl = document.getElementById("siteFooter");
  const mouseAura = document.getElementById("mouse-aura");

  // Halo lumineux discret qui suit la souris (comme la 2e vidéo)
  if (mouseAura && !prefersReducedMotion) {
    window.addEventListener(
      "mousemove",
      (e) => {
        mouseAura.style.left = `${e.clientX}px`;
        mouseAura.style.top = `${e.clientY}px`;
      },
      { passive: true }
    );
  }

  // Injecter l'interface Blueprint sur chaque bloc
  buildItems.forEach((el) => {
    const label = el.getAttribute("data-build") || "BLOCK";
    const hud = document.createElement("span");
    hud.className = "bp-hud";
    hud.textContent = label;

    const handles = document.createElement("span");
    handles.className = "bp-handles";
    handles.innerHTML = "<span></span><span></span><span></span><span></span>";

    const bars = document.createElement("span");
    bars.className = "bp-bars";
    bars.innerHTML = "<i></i><i></i><i></i>";

    el.appendChild(hud);
    el.appendChild(handles);
    el.appendChild(bars);
  });

  // Créer 16 curseurs blancs unifiés identiques (#FFFFFF)
  const CURSOR_COUNT = 16;
  const cursors = [];

  for (let i = 0; i < CURSOR_COUNT; i += 1) {
    const node = document.createElement("div");
    node.className = "mono-cursor";
    node.innerHTML = `
      <svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4.5 3L19.5 11.4L12.3 13.7L9.3 20.6L4.5 3Z" fill="#FFFFFF" stroke="#0A0A0A" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>
    `;
    swarmLayer.appendChild(node);
    cursors.push({
      el: node,
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight
    });
  }

  let isAssembling = false;
  let isDockedAtBottom = false;
  let ambientTimer = null;
  let scheduledIds = [];
  let typingIntervals = [];
  const builtSections = new Set();

  function clearScheduled() {
    scheduledIds.forEach((id) => clearTimeout(id));
    scheduledIds = [];
    typingIntervals.forEach((id) => clearInterval(id));
    typingIntervals = [];
    document.querySelectorAll(".typing-caret").forEach((c) => c.remove());
  }

  function later(fn, delay) {
    const id = setTimeout(fn, delay);
    scheduledIds.push(id);
    return id;
  }

  function hideCursors() {
    cursors.forEach((c) => {
      c.el.classList.remove("active");
      c.el.classList.remove("tap");
    });
  }

  function moveCursor(cursor, x, y, tap = false) {
    if (isDockedAtBottom) return;
    const clampedX = Math.max(12, Math.min(window.innerWidth - 28, x));
    const clampedY = Math.max(66, Math.min(window.innerHeight - 28, y));
    cursor.x = clampedX;
    cursor.y = clampedY;
    cursor.el.classList.add("active");
    cursor.el.style.transform = `translate3d(${clampedX}px, ${clampedY}px, 0)`;
    if (tap) {
      cursor.el.classList.add("tap");
      later(() => cursor.el.classList.remove("tap"), 140);
    }
  }

  function typeTextInElement(containerEl, cursor) {
    const typeTargets = Array.from(containerEl.querySelectorAll("[data-type]"));
    if (typeTargets.length === 0) return;

    typeTargets.forEach((target, idx) => {
      const fullText = target.getAttribute("data-type") || "";
      if (!fullText) return;

      later(() => {
        target.textContent = "";
        const caret = document.createElement("span");
        caret.className = "typing-caret";
        target.appendChild(caret);

        let charIndex = 0;
        const stepSize = Math.max(1, Math.ceil(fullText.length / 24));
        const iv = setInterval(() => {
          if (isDockedAtBottom) {
            clearInterval(iv);
            target.textContent = fullText;
            return;
          }
          charIndex = Math.min(fullText.length, charIndex + stepSize);
          target.textContent = fullText.slice(0, charIndex);
          target.appendChild(caret);

          const r = target.getBoundingClientRect();
          if (cursor && r.width > 0 && r.top > 50 && r.bottom < window.innerHeight) {
            const progressRatio = charIndex / fullText.length;
            const cx = r.left + Math.min(r.width, r.width * progressRatio + 8);
            const cy = r.top + r.height * 0.55;
            moveCursor(cursor, cx, cy, false);
          }

          if (charIndex >= fullText.length) {
            clearInterval(iv);
            later(() => caret.remove(), 220);
          }
        }, 22);
        typingIntervals.push(iv);
      }, idx * 130);
    });
  }

  function startAmbientDrift() {
    clearInterval(ambientTimer);
    if (prefersReducedMotion) return;

    ambientTimer = setInterval(() => {
      if (isAssembling || isDockedAtBottom) return;

      const visibleItems = buildItems.filter((item) => {
        const r = item.getBoundingClientRect();
        return r.bottom > 80 && r.top < window.innerHeight - 40;
      });

      if (visibleItems.length === 0) return;

      cursors.forEach((c, idx) => {
        if (idx % 2 !== 0 && Math.random() > 0.45) return;
        const target = visibleItems[(idx + Math.floor(Math.random() * visibleItems.length)) % visibleItems.length];
        const rect = target.getBoundingClientRect();
        const rx = rect.left + 16 + Math.random() * Math.max(20, rect.width - 36);
        const ry = rect.top + 14 + Math.random() * Math.max(16, rect.height - 28);
        moveCursor(c, rx, ry, Math.random() > 0.78);
      });
    }, 1350);
  }

  function runSectionAssembly(items) {
    if (prefersReducedMotion || items.length === 0 || isDockedAtBottom) {
      items.forEach((el) => {
        el.classList.remove("is-skeleton");
        el.querySelectorAll("[data-type]").forEach((t) => {
          t.textContent = t.getAttribute("data-type") || t.textContent;
        });
      });
      return;
    }

    clearScheduled();
    isAssembling = true;

    items.forEach((el) => {
      el.classList.add("is-skeleton");
      el.classList.remove("just-built");
    });

    cursors.forEach((c, idx) => {
      const anchor = items[idx % items.length].getBoundingClientRect();
      const entryX = anchor.left + ((idx * 53) % Math.max(60, anchor.width));
      const entryY = anchor.top + ((idx * 31) % Math.max(40, anchor.height));
      moveCursor(c, entryX, entryY, false);
    });

    const stepDelay = 300;
    items.forEach((el, stepIdx) => {
      later(() => {
        if (isDockedAtBottom) return;
        const rect = el.getBoundingClientRect();
        const leadCursor = cursors[(stepIdx * 3) % cursors.length];

        for (let k = 0; k < 4; k += 1) {
          const c = cursors[(stepIdx * 3 + k) % cursors.length];
          const tx = rect.left + rect.width * (0.16 + k * 0.21);
          const ty = rect.top + rect.height * (0.28 + (k % 2) * 0.34);
          moveCursor(c, tx, ty, k === 0);
        }

        later(() => {
          el.classList.remove("is-skeleton");
          el.classList.add("just-built");
          typeTextInElement(el, leadCursor);
          later(() => el.classList.remove("just-built"), 400);
        }, 150);
      }, 240 + stepIdx * stepDelay);
    });

    later(() => {
      isAssembling = false;
    }, 240 + items.length * stepDelay + 340);
  }

  // Entrée Tunnel 3D inspirée de la 2e vidéo au chargement
  if (!prefersReducedMotion) {
    document.body.classList.add("tunnel-intro");
    window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      setTimeout(() => {
        document.body.classList.remove("tunnel-intro");
        const heroItems = Array.from(document.querySelectorAll("#profil [data-build]"));
        builtSections.add("profil");
        runSectionAssembly(heroItems);
      }, 140);
    });
  }

  function checkScrollBottomState() {
    const scrollBottom = window.scrollY + window.innerHeight;
    const docHeight = document.documentElement.scrollHeight;
    const footerRect = footerEl ? footerEl.getBoundingClientRect() : null;
    const reachedBottom =
      scrollBottom >= docHeight - 90 ||
      (footerRect && footerRect.top < window.innerHeight - 60);

    if (reachedBottom && !isDockedAtBottom) {
      isDockedAtBottom = true;
      isAssembling = false;
      clearScheduled();
      buildItems.forEach((el) => {
        el.classList.remove("is-skeleton", "just-built");
        el.querySelectorAll("[data-type]").forEach((t) => {
          t.textContent = t.getAttribute("data-type") || t.textContent;
        });
      });
      hideCursors();
    } else if (!reachedBottom && isDockedAtBottom && window.scrollY < docHeight - window.innerHeight - 160) {
      isDockedAtBottom = false;
      builtSections.clear();
      const visibleItems = buildItems.filter((item) => {
        const r = item.getBoundingClientRect();
        return r.bottom > 80 && r.top < window.innerHeight - 40;
      });
      if (visibleItems.length > 0) {
        runSectionAssembly(visibleItems);
      }
    }
  }

  window.addEventListener("scroll", checkScrollBottomState, { passive: true });

  // Observer pour sections + grille 3D des compétences
  const skillsGrid = document.querySelector(".skills-3d-grid");
  if (!prefersReducedMotion && "IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target === skillsGrid) {
            skillsGrid.classList.add("in-view");
            return;
          }
          if (isDockedAtBottom) return;
          const secId = entry.target.getAttribute("data-section-group") || entry.target.id;
          if (builtSections.has(secId)) return;
          builtSections.add(secId);

          const secItems = Array.from(entry.target.querySelectorAll("[data-build]"));
          runSectionAssembly(secItems);
        });
      },
      { threshold: 0.16 }
    );

    sections.forEach((sec) => observer.observe(sec));
    if (skillsGrid) observer.observe(skillsGrid);
    startAmbientDrift();
  } else if (skillsGrid) {
    skillsGrid.classList.add("in-view");
  }

  // Chargement instantané de la photo depuis l'appareil
  const portraitFileInput = document.getElementById("portraitFileInput");
  const heroPortraitImg = document.getElementById("heroPortraitImg");
  const heroPortraitFrame = document.getElementById("heroPortraitFrame");
  if (portraitFileInput && heroPortraitImg) {
    portraitFileInput.addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      const objectUrl = URL.createObjectURL(file);
      heroPortraitImg.src = objectUrl;
      heroPortraitImg.style.display = "block";
      if (heroPortraitFrame) heroPortraitFrame.classList.remove("no-photo");
    });
  }

  // ========================================================================
  // GALERIE 3D COVERFLOW / ÉVENTAIL DES PROJETS (00:11 - 00:14 DE LA 2E VIDÉO)
  // ========================================================================
  const cfCards = Array.from(document.querySelectorAll("[data-cf-card]"));
  const cfTabs = Array.from(document.querySelectorAll("[data-cf-index]"));
  const cfPrevBtn = document.getElementById("cfPrevBtn");
  const cfNextBtn = document.getElementById("cfNextBtn");
  let activeProjectIndex = 0;

  function renderCoverflow(centerIdx) {
    const total = cfCards.length;
    if (total === 0) return;
    activeProjectIndex = ((centerIdx % total) + total) % total;

    cfTabs.forEach((tab) => {
      tab.classList.toggle("active", Number(tab.getAttribute("data-cf-index")) === activeProjectIndex);
    });

    cfCards.forEach((card, idx) => {
      card.classList.remove("is-center", "is-left", "is-right");
      card.style.transform = "";
      if (idx === activeProjectIndex) {
        card.classList.add("is-center");
      } else if (idx === (activeProjectIndex + 1) % total) {
        card.classList.add("is-right");
      } else {
        if (idx === (activeProjectIndex - 1 + total) % total) card.classList.add("is-left");
      }
    });
  }

  cfCards.forEach((card, idx) => {
    card.addEventListener("click", (e) => {
      if (idx !== activeProjectIndex) {
        e.preventDefault();
        renderCoverflow(idx);
      }
    });

    // Inclinaison 3D fine au mouvement de la souris sur la carte centrale
    if (!prefersReducedMotion) {
      card.addEventListener("mousemove", (e) => {
        if (!card.classList.contains("is-center") || window.innerWidth <= 720) return;
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `translate3d(0, 0, 70px) rotateY(${px * 8}deg) rotateX(${-py * 8}deg) scale(1.03)`;
      });
      card.addEventListener("mouseleave", () => {
        if (card.classList.contains("is-center")) {
          card.style.transform = "";
        }
      });
    }
  });

  cfTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      renderCoverflow(Number(tab.getAttribute("data-cf-index")));
    });
  });

  if (cfPrevBtn) {
    cfPrevBtn.addEventListener("click", () => renderCoverflow(activeProjectIndex - 1));
  }
  if (cfNextBtn) {
    cfNextBtn.addEventListener("click", () => renderCoverflow(activeProjectIndex + 1));
  }

  renderCoverflow(0);

  // Retour visuel lors de l'envoi du formulaire
  const contactForm = document.getElementById("contactForm");
  const formFeedback = document.getElementById("formFeedback");
  if (contactForm && formFeedback) {
    contactForm.addEventListener("submit", () => {
      formFeedback.textContent = "Préparation de l’envoi vers bilalaouli217@gmail.com…";
    });
  }

  // Modale d'exploration des pages et fichiers des projets
  const PROJECTS_DATA = {
    khdma: {
      kicker: "PROJET 01",
      title: "Khdma AGRI",
      desc: "Pages en ligne du projet :",
      launch: "https://bilal-aouli.github.io/khdmAGRI/index.html#how",
      files: [
        { name: "index.html", role: "Accueil", href: "https://bilal-aouli.github.io/khdmAGRI/index.html" },
        { name: "jobs.html", role: "Offres d’emploi", href: "https://bilal-aouli.github.io/khdmAGRI/jobs.html" },
        { name: "job-details.html", role: "Détails de l’offre", href: "https://bilal-aouli.github.io/khdmAGRI/job-details.html" },
        { name: "worker-dashboard.html", role: "Espace ouvrier", href: "https://bilal-aouli.github.io/khdmAGRI/worker-dashboard.html" },
        { name: "company-dashboard.html", role: "Espace entreprise", href: "https://bilal-aouli.github.io/khdmAGRI/company-dashboard.html" }
      ]
    },
    blaste: {
      kicker: "PROJET 02",
      title: "Blaste — Site Vitrine Café",
      desc: "Pages en ligne du projet :",
      launch: "https://bilal-aouli.github.io/cafeblaste/",
      files: [
        { name: "index.html", role: "Accueil", href: "https://bilal-aouli.github.io/cafeblaste/index.html" },
        { name: "Produits.html", role: "Produits", href: "https://bilal-aouli.github.io/cafeblaste/Produits.html" },
        { name: "Contact.html", role: "Contact", href: "https://bilal-aouli.github.io/cafeblaste/Contact.html" }
      ]
    },
    mathafi: {
      kicker: "PROJET 03",
      title: "Mathafi",
      desc: "Pages en ligne du projet :",
      launch: "https://bilal-aouli.github.io/mathafi/mathafi-pro/",
      files: [
        { name: "index.html", role: "Accueil", href: "https://bilal-aouli.github.io/mathafi/mathafi-pro/index.html" },
        { name: "museum-3d.html", role: "Musée 3D", href: "https://bilal-aouli.github.io/mathafi/mathafi-pro/museum-3d.html" },
        { name: "object-viewer.html", role: "Visionneuse de pièces", href: "https://bilal-aouli.github.io/mathafi/mathafi-pro/object-viewer.html" },
        { name: "game.html", role: "Jeu des trésors", href: "https://bilal-aouli.github.io/mathafi/mathafi-pro/game.html" }
      ]
    },
    agrilist: {
      kicker: "PROJET 04",
      title: "AgriLink",
      desc: "Pages en ligne du projet :",
      launch: "https://bilal-aouli.github.io/AgriList/",
      files: [
        { name: "index.html", role: "Accueil", href: "https://bilal-aouli.github.io/AgriList/index.html" },
        { name: "produits.html", role: "Produits", href: "https://bilal-aouli.github.io/AgriList/produits.html" },
        { name: "about.html", role: "À propos", href: "https://bilal-aouli.github.io/AgriList/about.html" },
        { name: "contact.html", role: "Contact", href: "https://bilal-aouli.github.io/AgriList/contact.html" },
        { name: "coop/espace.html", role: "Espace coopérative", href: "https://bilal-aouli.github.io/AgriList/coop/espace.html" }
      ]
    }
  };

  const modalBackdrop = document.getElementById("projectModalBackdrop");
  const modalKicker = document.getElementById("projectModalKicker");
  const modalTitle = document.getElementById("projectModalTitle");
  const modalDesc = document.getElementById("projectModalDesc");
  const modalFiles = document.getElementById("projectModalFiles");
  const modalLaunch = document.getElementById("projectModalLaunch");
  const closeModalBtn = document.getElementById("closeProjectModal");

  function openProjectModal(key) {
    const data = PROJECTS_DATA[key];
    if (!data || !modalBackdrop) return;
    modalKicker.textContent = data.kicker;
    modalTitle.textContent = data.title;
    modalDesc.textContent = data.desc;
    modalLaunch.href = data.launch;
    modalFiles.innerHTML = data.files
      .map(
        (f) => `
          <li class="modal-file-row">
            <div>
              <div class="modal-file-name">${f.name}</div>
              <div class="modal-file-role">${f.role}</div>
            </div>
            <a href="${f.href}" target="_blank" rel="noopener noreferrer" class="modal-file-link">Ouvrir ↗</a>
          </li>
        `
      )
      .join("");
    modalBackdrop.classList.add("open");
  }

  document.querySelectorAll("[data-open-project]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      openProjectModal(btn.getAttribute("data-open-project"));
    });
  });

  if (closeModalBtn && modalBackdrop) {
    closeModalBtn.addEventListener("click", () => modalBackdrop.classList.remove("open"));
    modalBackdrop.addEventListener("click", (e) => {
      if (e.target === modalBackdrop) modalBackdrop.classList.remove("open");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") modalBackdrop.classList.remove("open");
    });
  }
})();
