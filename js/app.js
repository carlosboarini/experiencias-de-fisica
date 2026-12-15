(function () {
  "use strict";

  const catalog = window.EXPERIMENTS_CATALOG;
  if (!catalog) {
    console.error("EXPERIMENTS_CATALOG não encontrado.");
    return;
  }

  const CATEGORIES = catalog.categories;
  const EXPERIMENTS = catalog.experiments;
  const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));
  const EXPERIMENT_BY_CODE = Object.fromEntries(EXPERIMENTS.map((e) => [e.code, e]));
  const EXPERIMENT_BY_SLUG = Object.fromEntries(EXPERIMENTS.map((e) => [e.slug, e]));

  const STORAGE_THEME = "ef_theme";
  const STORAGE_CHECKS = "ef_material_checks_v1";

  const state = {
    area: "all",
    subtopic: "all",
    query: "",
    noHeat: false,
    sort: "course",
    activeExp: null,
    activeTab: "guide",
    lastFocusedEl: null,
  };

  // Elementos DOM
  const els = {
    areasGrid: document.getElementById("areas-grid"),
    areaTabs: document.getElementById("area-tabs"),
    subtopicRow: document.getElementById("subtopic-row"),
    subtopicChips: document.getElementById("subtopic-chips"),
    experimentsGrid: document.getElementById("experiments-grid"),
    emptyState: document.getElementById("empty-state"),
    catalogCounter: document.getElementById("catalog-counter"),
    heroSearchForm: document.getElementById("hero-search-form"),
    heroSearchInput: document.getElementById("hero-search-input"),
    catalogSearchInput: document.getElementById("catalog-search-input"),
    clearSearchBtn: document.getElementById("clear-search-btn"),
    safeHeatToggle: document.getElementById("safe-heat-toggle"),
    sortSelect: document.getElementById("sort-select"),
    resetFiltersBtn: document.getElementById("reset-filters-btn"),
    emptyResetBtn: document.getElementById("empty-reset-btn"),
    headerSearchBtn: document.getElementById("header-search-btn"),
    themeToggleBtn: document.getElementById("theme-toggle-btn"),
    themeIcon: document.getElementById("theme-icon"),
    mobileMenuOpen: document.getElementById("mobile-menu-open"),
    mobileMenuClose: document.getElementById("mobile-menu-close"),
    mobileDrawer: document.getElementById("mobile-drawer"),
    mobileDrawerBackdrop: document.getElementById("mobile-drawer-backdrop"),
    modalBackdrop: document.getElementById("exp-modal-backdrop"),
    modal: document.getElementById("exp-modal"),
    modalCloseBtn: document.getElementById("modal-close-btn"),
    modalCopyLinkBtn: document.getElementById("modal-copy-link-btn"),
    copyLinkLabel: document.getElementById("copy-link-label"),
    modalCode: document.getElementById("modal-code"),
    modalArea: document.getElementById("modal-area"),
    modalSubtopic: document.getElementById("modal-subtopic"),
    modalTitle: document.getElementById("modal-title"),
    modalSafetyBanner: document.getElementById("modal-safety-banner"),
    modalObjective: document.getElementById("modal-objective"),
    modalMaterials: document.getElementById("modal-materials"),
    clearChecklistBtn: document.getElementById("clear-checklist-btn"),
    modalIdea: document.getElementById("modal-idea"),
    modalSteps: document.getElementById("modal-steps"),
    modalStepsFallback: document.getElementById("modal-steps-fallback"),
    modalCommentsSection: document.getElementById("modal-comments-section"),
    modalComments: document.getElementById("modal-comments"),
    modalAnnexAccordion: document.getElementById("modal-annex-accordion"),
    modalAnnexSummary: document.getElementById("modal-annex-summary"),
    modalAnnexBody: document.getElementById("modal-annex-body"),
    modalContextAccordion: document.getElementById("modal-context-accordion"),
    modalContext: document.getElementById("modal-context"),
    tabBtnGuide: document.getElementById("tab-btn-guide"),
    tabBtnPdf: document.getElementById("tab-btn-pdf"),
    tabPanelGuide: document.getElementById("tab-panel-guide"),
    tabPanelPdf: document.getElementById("tab-panel-pdf"),
    pdfIframe: document.getElementById("pdf-iframe"),
    pdfLoading: document.getElementById("pdf-loading"),
    pdfInlineFallback: document.getElementById("pdf-inline-fallback"),
    modalDriveLink: document.getElementById("modal-drive-link"),
    modalDownloadLink: document.getElementById("modal-download-link"),
    modalPrintBtn: document.getElementById("modal-print-btn"),
    toast: document.getElementById("toast"),
  };

  function fold(str) {
    return (str || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Pré-indexa campo de busca normalizado por experimento
  EXPERIMENTS.forEach((exp, idx) => {
    exp._order = idx;
    const cat = CATEGORY_BY_ID[exp.categoryId];
    const mats = exp.materials.map((m) => `${m.item} ${m.note}`).join(" ");
    exp._searchBlob = fold(
      [
        exp.code,
        exp.title,
        cat ? cat.name : "",
        exp.subtopic,
        exp.objective,
        mats,
        exp.idea.join(" "),
        exp.context.join(" "),
      ].join(" ")
    );
  });

  // ---------- Tema Claro / Escuro ----------
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const isDark = theme === "dark";
    els.themeToggleBtn.setAttribute("aria-pressed", String(isDark));
    els.themeToggleBtn.setAttribute(
      "title",
      isDark ? "Mudar para tema claro" : "Mudar para tema escuro"
    );
    els.themeIcon.innerHTML = isDark
      ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path></svg>`
      : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>`;
  }

  function initTheme() {
    let saved = null;
    try {
      saved = localStorage.getItem(STORAGE_THEME);
    } catch (_) {}
    applyTheme(saved === "dark" ? "dark" : "light");
  }

  // ---------- Checklist persistido ----------
  function loadChecks() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_CHECKS) || "{}");
    } catch (_) {
      return {};
    }
  }

  function saveChecks(map) {
    try {
      localStorage.setItem(STORAGE_CHECKS, JSON.stringify(map));
    } catch (_) {}
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.hidden = true;
    }, 2400);
  }

  // ---------- Renderização das 6 Áreas ----------
  function renderAreas() {
    els.areasGrid.innerHTML = CATEGORIES.map(
      (cat) => `
        <button
          type="button"
          class="area-card"
          data-area-card="${escapeHtml(cat.id)}"
          aria-label="Ver ${cat.count} experimentos de ${escapeHtml(cat.name)}"
        >
          <div class="area-card-media">
            <img
              src="${escapeHtml(cat.image)}"
              alt="Ilustração de laboratório para ${escapeHtml(cat.name)}"
              width="960"
              height="720"
              loading="lazy"
            />
            <span class="area-count-badge">${cat.count} experimentos</span>
          </div>
          <div class="area-card-body">
            <h3 class="area-card-title">${escapeHtml(cat.name)}</h3>
            <p class="area-card-desc">${escapeHtml(cat.shortDescription)}</p>
            <span class="area-card-cta">
              Explorar experimentos
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M5 12h14"></path>
                <path d="m12 5 7 7-7 7"></path>
              </svg>
            </span>
          </div>
        </button>
      `
    ).join("");
  }

  // ---------- Abas de Área ----------
  function renderAreaTabs() {
    const tabs = [
      { id: "all", name: "Todos", count: EXPERIMENTS.length },
      ...CATEGORIES.map((c) => ({ id: c.id, name: c.name, count: c.count })),
    ];

    els.areaTabs.innerHTML = tabs
      .map((t) => {
        const active = state.area === t.id;
        return `
          <button
            type="button"
            role="tab"
            class="area-tab ${active ? "is-active" : ""}"
            aria-selected="${active}"
            data-area-tab="${escapeHtml(t.id)}"
          >
            <span>${escapeHtml(t.name)}</span>
            <span class="tab-count">${t.count}</span>
          </button>
        `;
      })
      .join("");
  }

  // ---------- Subtemas dinâmicos ----------
  function renderSubtopics() {
    if (state.area === "all") {
      els.subtopicRow.hidden = true;
      els.subtopicChips.innerHTML = "";
      return;
    }

    const inArea = EXPERIMENTS.filter((e) => e.categoryId === state.area);
    const counts = new Map();
    inArea.forEach((e) => counts.set(e.subtopic, (counts.get(e.subtopic) || 0) + 1));

    const chips = [
      { label: "Todos os subtemas", value: "all", count: inArea.length },
      ...Array.from(counts.entries()).map(([sub, count]) => ({
        label: sub,
        value: sub,
        count,
      })),
    ];

    els.subtopicRow.hidden = false;
    els.subtopicChips.innerHTML = chips
      .map((ch) => {
        const active = state.subtopic === ch.value;
        return `
          <button
            type="button"
            class="subtopic-chip ${active ? "is-active" : ""}"
            aria-pressed="${active}"
            data-subtopic="${escapeHtml(ch.value)}"
          >
            ${escapeHtml(ch.label)} (${ch.count})
          </button>
        `;
      })
      .join("");
  }

  // ---------- Filtragem & Cards ----------
  function getFilteredExperiments() {
    const tokens = fold(state.query.trim()).split(/\s+/).filter(Boolean);

    const list = EXPERIMENTS.filter((exp) => {
      if (state.area !== "all" && exp.categoryId !== state.area) return false;
      if (state.subtopic !== "all" && exp.subtopic !== state.subtopic) return false;
      if (state.noHeat && exp.safetyFlags.includes("heat")) return false;
      if (tokens.length > 0 && !tokens.every((t) => exp._searchBlob.includes(t))) {
        return false;
      }
      return true;
    });

    if (state.sort === "alpha") {
      list.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    } else {
      list.sort((a, b) => a._order - b._order);
    }

    return list;
  }

  function renderCatalog() {
    const list = getFilteredExperiments();
    const hasActiveFilter =
      state.area !== "all" ||
      state.subtopic !== "all" ||
      state.query.trim() !== "" ||
      state.noHeat;

    els.resetFiltersBtn.hidden = !hasActiveFilter;
    els.clearSearchBtn.hidden = state.query.trim() === "";

    const areaLabel =
      state.area === "all"
        ? "todas as áreas"
        : CATEGORY_BY_ID[state.area]?.name || state.area;

    els.catalogCounter.textContent =
      list.length === 1
        ? `1 experimento exibido em ${areaLabel}`
        : `${list.length} experimentos exibidos em ${areaLabel}`;

    // Destaca link ativo no cabeçalho
    document.querySelectorAll("[data-area-nav]").forEach((el) => {
      const target = el.getAttribute("data-area-nav");
      el.classList.toggle("is-active", state.area !== "all" && target === state.area);
    });

    if (list.length === 0) {
      els.experimentsGrid.innerHTML = "";
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.experimentsGrid.innerHTML = list
      .map((exp) => {
        const cat = CATEGORY_BY_ID[exp.categoryId];
        const previewMats = exp.materials.slice(0, 3);
        const extraMats = exp.materials.length - previewMats.length;

        const safetyBadges = [];
        if (exp.safetyFlags.includes("heat")) {
          safetyBadges.push(
            `<span class="safety-pill safety-pill-heat" title="Usa calor ou chama">Calor/chama</span>`
          );
        } else if (exp.safetyFlags.includes("sharp")) {
          safetyBadges.push(
            `<span class="safety-pill safety-pill-sharp" title="Usa objeto cortante ou vidro">Corte/vidro</span>`
          );
        }

        return `
          <button
            type="button"
            class="exp-card"
            data-exp-code="${escapeHtml(exp.code)}"
            aria-label="Abrir roteiro de ${escapeHtml(exp.title)} (${escapeHtml(exp.code)})"
          >
            <div class="exp-card-top">
              <div class="exp-card-id-group">
                <span class="exp-icon-box" aria-hidden="true">${window.PhysicsIcons.get(exp.icon)}</span>
                <span class="exp-code">${escapeHtml(exp.code)}</span>
              </div>
              <span class="exp-area-tag">${escapeHtml(cat ? cat.name : "")}</span>
            </div>

            <h3 class="exp-title">${escapeHtml(exp.title)}</h3>
            <p class="exp-subtopic">${escapeHtml(exp.subtopic)}</p>
            <p class="exp-objective">${escapeHtml(exp.objective)}</p>

            <div class="exp-materials" aria-label="Principais materiais">
              ${previewMats
                .map((m) => `<span class="material-pill">${escapeHtml(m.item)}</span>`)
                .join("")}
              ${
                extraMats > 0
                  ? `<span class="material-pill material-pill-more">+${extraMats}</span>`
                  : ""
              }
            </div>

            <div class="exp-card-foot">
              <div class="safety-badges">${safetyBadges.join("")}</div>
              <span class="exp-cta">Ver roteiro e PDF →</span>
            </div>
          </button>
        `;
      })
      .join("");
  }

  // ---------- Atualização de filtros ----------
  function setArea(areaId, options = { scroll: false, updateHash: true }) {
    if (areaId !== "all" && !CATEGORY_BY_ID[areaId]) {
      areaId = "all";
    }
    state.area = areaId;
    state.subtopic = "all";
    renderAreaTabs();
    renderSubtopics();
    renderCatalog();

    if (options.updateHash && !state.activeExp) {
      if (areaId === "all") {
        history.replaceState(null, "", "#catalogo");
      } else {
        history.replaceState(null, "", `#area/${areaId}`);
      }
    }

    if (options.scroll) {
      document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
    }
  }

  function resetAllFilters() {
    state.area = "all";
    state.subtopic = "all";
    state.query = "";
    state.noHeat = false;
    state.sort = "course";
    els.catalogSearchInput.value = "";
    els.heroSearchInput.value = "";
    els.safeHeatToggle.checked = false;
    els.sortSelect.value = "course";
    renderAreaTabs();
    renderSubtopics();
    renderCatalog();
    if (!state.activeExp) {
      history.replaceState(null, "", "#catalogo");
    }
  }

  // ---------- Modal de Detalhes ----------
  function switchModalTab(tabName) {
    state.activeTab = tabName;
    const isGuide = tabName === "guide";

    els.tabBtnGuide.classList.toggle("is-active", isGuide);
    els.tabBtnGuide.setAttribute("aria-selected", String(isGuide));
    els.tabPanelGuide.hidden = !isGuide;

    els.tabBtnPdf.classList.toggle("is-active", !isGuide);
    els.tabBtnPdf.setAttribute("aria-selected", String(!isGuide));
    els.tabPanelPdf.hidden = isGuide;

    if (!isGuide && state.activeExp) {
      const wantedSrc = state.activeExp.drivePreviewUrl;
      if (els.pdfIframe.getAttribute("data-loaded-src") !== wantedSrc) {
        els.pdfLoading.hidden = false;
        els.pdfIframe.src = wantedSrc;
        els.pdfIframe.setAttribute("data-loaded-src", wantedSrc);
      }
    }
  }

  function renderModalMaterials(exp) {
    const allChecks = loadChecks();
    const expChecks = allChecks[exp.code] || {};
    const anyChecked = Object.values(expChecks).some(Boolean);
    els.clearChecklistBtn.hidden = !anyChecked;

    els.modalMaterials.innerHTML = exp.materials
      .map((m, idx) => {
        const checked = Boolean(expChecks[idx]);
        return `
          <li class="material-check-item ${checked ? "is-checked" : ""}">
            <label>
              <input
                type="checkbox"
                data-mat-idx="${idx}"
                ${checked ? "checked" : ""}
              />
              <span>
                <span class="material-name">${escapeHtml(m.item)}</span>
                ${
                  m.note
                    ? `<span class="material-note">${escapeHtml(m.note)}</span>`
                    : ""
                }
              </span>
            </label>
          </li>
        `;
      })
      .join("");
  }

  function renderStepHtml(stepText) {
    const m = stepText.match(/^\[(Montagem[^\]]+)\]\s*(.+)$/i);
    if (m) {
      return `<li><span class="step-group-tag">${escapeHtml(m[1])}</span>${escapeHtml(m[2])}</li>`;
    }
    return `<li>${escapeHtml(stepText)}</li>`;
  }

  function openExperimentModal(exp, options = { updateHash: true }) {
    if (!exp) return;
    state.lastFocusedEl = document.activeElement;
    state.activeExp = exp;

    const cat = CATEGORY_BY_ID[exp.categoryId];
    els.modalCode.textContent = exp.code;
    els.modalArea.textContent = cat ? cat.name : "";
    els.modalSubtopic.textContent = exp.subtopic;
    els.modalTitle.textContent = exp.title;

    // Banner de segurança contextual
    const safetyNotes = [];
    if (exp.safetyFlags.includes("heat")) {
      safetyNotes.push("Envolve chama, vela ou água quente: realize sob supervisão adulta.");
    }
    if (exp.safetyFlags.includes("sharp")) {
      safetyNotes.push("Utiliza objeto cortante, vidro ou metal recortado: manuseie com cuidado.");
    }
    if (exp.safetyFlags.includes("electric")) {
      safetyNotes.push("Use apenas pilhas de baixa tensão (nunca ligue na rede elétrica).");
    }
    if (safetyNotes.length > 0) {
      els.modalSafetyBanner.textContent = `Atenção de segurança: ${safetyNotes.join(" ")}`;
      els.modalSafetyBanner.hidden = false;
    } else {
      els.modalSafetyBanner.hidden = true;
    }

    els.modalObjective.textContent = exp.objective;
    renderModalMaterials(exp);

    els.modalIdea.innerHTML = exp.idea
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");

    if (exp.steps.length > 0) {
      els.modalSteps.innerHTML = exp.steps.map(renderStepHtml).join("");
      els.modalSteps.hidden = false;
      els.modalStepsFallback.hidden = true;
    } else {
      els.modalSteps.innerHTML = "";
      els.modalSteps.hidden = true;
      els.modalStepsFallback.hidden = false;
    }

    if (exp.comments && exp.comments.length > 0) {
      els.modalCommentsSection.hidden = false;
      els.modalComments.innerHTML = exp.comments
        .map((c) => `<li>${escapeHtml(c)}</li>`)
        .join("");
    } else {
      els.modalCommentsSection.hidden = true;
      els.modalComments.innerHTML = "";
    }

    if (exp.annex) {
      els.modalAnnexAccordion.hidden = false;
      els.modalAnnexAccordion.open = false;
      els.modalAnnexSummary.textContent = `Anexo: ${exp.annex.title}`;
      const annexMats = (exp.annex.materials || [])
        .map(
          (m) =>
            `<li><strong>${escapeHtml(m.item)}</strong>${
              m.note ? ` — ${escapeHtml(m.note)}` : ""
            }</li>`
        )
        .join("");
      const annexSteps = (exp.annex.steps || [])
        .map((s) => `<li>${escapeHtml(s)}</li>`)
        .join("");
      els.modalAnnexBody.innerHTML = `
        ${exp.annex.intro ? `<p>${escapeHtml(exp.annex.intro)}</p>` : ""}
        ${annexMats ? `<p><strong>Materiais do anexo:</strong></p><ul>${annexMats}</ul>` : ""}
        ${annexSteps ? `<p><strong>Montagem do anexo:</strong></p><ol>${annexSteps}</ol>` : ""}
      `;
    } else {
      els.modalAnnexAccordion.hidden = true;
      els.modalAnnexBody.innerHTML = "";
    }

    els.modalContextAccordion.open = false;
    els.modalContext.innerHTML = exp.context
      .map((p) => `<p>${escapeHtml(p)}</p>`)
      .join("");

    // Links do PDF / Drive
    els.modalDriveLink.href = exp.driveViewUrl;
    els.modalDownloadLink.href = exp.driveDownloadUrl;
    els.pdfInlineFallback.href = exp.driveViewUrl;
    els.pdfIframe.removeAttribute("src");
    els.pdfIframe.removeAttribute("data-loaded-src");

    switchModalTab("guide");
    els.modalBackdrop.hidden = false;
    document.body.style.overflow = "hidden";
    els.modal.scrollTop = 0;
    els.modalCloseBtn.focus();

    if (options.updateHash) {
      history.replaceState(null, "", `#experimento/${exp.slug}`);
    }
  }

  function closeExperimentModal(options = { updateHash: true }) {
    if (!state.activeExp) return;
    state.activeExp = null;
    els.modalBackdrop.hidden = true;
    document.body.style.overflow = "";
    els.pdfIframe.removeAttribute("src");
    els.pdfIframe.removeAttribute("data-loaded-src");

    if (options.updateHash) {
      const targetHash = state.area === "all" ? "#catalogo" : `#area/${state.area}`;
      history.replaceState(null, "", targetHash);
    }

    if (state.lastFocusedEl && typeof state.lastFocusedEl.focus === "function") {
      state.lastFocusedEl.focus();
    }
  }

  // ---------- Drawer móvel ----------
  function openMobileDrawer() {
    els.mobileDrawerBackdrop.hidden = false;
    els.mobileDrawer.classList.add("is-open");
    els.mobileDrawer.setAttribute("aria-hidden", "false");
    els.mobileMenuOpen.setAttribute("aria-expanded", "true");
    els.mobileMenuClose.focus();
  }

  function closeMobileDrawer() {
    els.mobileDrawerBackdrop.hidden = true;
    els.mobileDrawer.classList.remove("is-open");
    els.mobileDrawer.setAttribute("aria-hidden", "true");
    els.mobileMenuOpen.setAttribute("aria-expanded", "false");
  }

  // ---------- Deep-linking por Hash ----------
  function syncFromHash() {
    const hash = window.location.hash || "";
    if (hash.startsWith("#experimento/")) {
      const key = hash.slice("#experimento/".length);
      const exp =
        EXPERIMENT_BY_SLUG[key] ||
        EXPERIMENT_BY_CODE[key.toUpperCase()];
      if (exp) {
        if (state.area !== exp.categoryId) {
          setArea(exp.categoryId, { scroll: false, updateHash: false });
        }
        openExperimentModal(exp, { updateHash: false });
        return;
      }
    }

    if (state.activeExp) {
      closeExperimentModal({ updateHash: false });
    }

    if (hash.startsWith("#area/")) {
      const areaId = hash.slice("#area/".length);
      if (CATEGORY_BY_ID[areaId]) {
        setArea(areaId, { scroll: true, updateHash: false });
      }
    }
  }

  // ---------- Eventos ----------
  function bindEvents() {
    // Alternância de tema
    els.themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        localStorage.setItem(STORAGE_THEME, next);
      } catch (_) {}
    });

    // Busca no cabeçalho (atalho e clique)
    els.headerSearchBtn.addEventListener("click", () => {
      document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
      setTimeout(() => els.catalogSearchInput.focus(), 250);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "/" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        const tag = (document.activeElement?.tagName || "").toLowerCase();
        if (tag !== "input" && tag !== "textarea" && tag !== "select" && !state.activeExp) {
          e.preventDefault();
          document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
          setTimeout(() => els.catalogSearchInput.focus(), 180);
        }
      } else if (e.key === "Escape") {
        if (state.activeExp) {
          closeExperimentModal();
        } else if (els.mobileDrawer.classList.contains("is-open")) {
          closeMobileDrawer();
        }
      }
    });

    // Busca do Hero
    els.heroSearchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      state.query = els.heroSearchInput.value;
      els.catalogSearchInput.value = state.query;
      renderCatalog();
      document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
    });

    // Chips de sugestão no Hero
    document.querySelectorAll("[data-suggest]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const term = btn.getAttribute("data-suggest") || "";
        state.query = term;
        state.area = "all";
        state.subtopic = "all";
        els.heroSearchInput.value = term;
        els.catalogSearchInput.value = term;
        renderAreaTabs();
        renderSubtopics();
        renderCatalog();
        document.getElementById("catalogo").scrollIntoView({ behavior: "smooth" });
      });
    });

    // Navegação por área (cards da home, menu desktop, drawer, rodapé)
    els.areasGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-area-card]");
      if (!card) return;
      setArea(card.getAttribute("data-area-card"), { scroll: true, updateHash: true });
    });

    document.querySelectorAll("[data-area-nav]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const targetArea = link.getAttribute("data-area-nav");
        closeMobileDrawer();
        setArea(targetArea, { scroll: true, updateHash: true });
      });
    });

    // Abas e subtemas no catálogo
    els.areaTabs.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-area-tab]");
      if (!tab) return;
      setArea(tab.getAttribute("data-area-tab"), { scroll: false, updateHash: true });
    });

    els.subtopicChips.addEventListener("click", (e) => {
      const chip = e.target.closest("[data-subtopic]");
      if (!chip) return;
      state.subtopic = chip.getAttribute("data-subtopic");
      renderSubtopics();
      renderCatalog();
    });

    // Busca em tempo real no catálogo
    els.catalogSearchInput.addEventListener("input", () => {
      state.query = els.catalogSearchInput.value;
      els.heroSearchInput.value = state.query;
      renderCatalog();
    });

    els.clearSearchBtn.addEventListener("click", () => {
      state.query = "";
      els.catalogSearchInput.value = "";
      els.heroSearchInput.value = "";
      renderCatalog();
      els.catalogSearchInput.focus();
    });

    els.safeHeatToggle.addEventListener("change", () => {
      state.noHeat = els.safeHeatToggle.checked;
      renderCatalog();
    });

    els.sortSelect.addEventListener("change", () => {
      state.sort = els.sortSelect.value;
      renderCatalog();
    });

    els.resetFiltersBtn.addEventListener("click", resetAllFilters);
    els.emptyResetBtn.addEventListener("click", resetAllFilters);

    // Abrir modal ao clicar no card do experimento
    els.experimentsGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-exp-code]");
      if (!card) return;
      const exp = EXPERIMENT_BY_CODE[card.getAttribute("data-exp-code")];
      openExperimentModal(exp);
    });

    // Eventos do modal
    els.modalCloseBtn.addEventListener("click", () => closeExperimentModal());
    els.modalBackdrop.addEventListener("click", (e) => {
      if (e.target === els.modalBackdrop) {
        closeExperimentModal();
      }
    });

    els.tabBtnGuide.addEventListener("click", () => switchModalTab("guide"));
    els.tabBtnPdf.addEventListener("click", () => switchModalTab("pdf"));

    els.pdfIframe.addEventListener("load", () => {
      els.pdfLoading.hidden = true;
    });

    // Checklist interativo de materiais
    els.modalMaterials.addEventListener("change", (e) => {
      const input = e.target.closest("input[data-mat-idx]");
      if (!input || !state.activeExp) return;
      const idx = input.getAttribute("data-mat-idx");
      const allChecks = loadChecks();
      const current = allChecks[state.activeExp.code] || {};
      current[idx] = input.checked;
      allChecks[state.activeExp.code] = current;
      saveChecks(allChecks);

      const li = input.closest(".material-check-item");
      if (li) li.classList.toggle("is-checked", input.checked);
      els.clearChecklistBtn.hidden = !Object.values(current).some(Boolean);
    });

    els.clearChecklistBtn.addEventListener("click", () => {
      if (!state.activeExp) return;
      const allChecks = loadChecks();
      delete allChecks[state.activeExp.code];
      saveChecks(allChecks);
      renderModalMaterials(state.activeExp);
    });

    // Copiar link direto
    els.modalCopyLinkBtn.addEventListener("click", async () => {
      const url = window.location.href;
      try {
        await navigator.clipboard.writeText(url);
        els.copyLinkLabel.textContent = "Link copiado!";
        showToast("Link direto do experimento copiado.");
        setTimeout(() => {
          els.copyLinkLabel.textContent = "Copiar link";
        }, 2000);
      } catch (_) {
        showToast("Copie o endereço na barra do navegador.");
      }
    });

    // Imprimir roteiro
    els.modalPrintBtn.addEventListener("click", () => {
      switchModalTab("guide");
      window.print();
    });

    // Drawer móvel
    els.mobileMenuOpen.addEventListener("click", openMobileDrawer);
    els.mobileMenuClose.addEventListener("click", closeMobileDrawer);
    els.mobileDrawerBackdrop.addEventListener("click", closeMobileDrawer);
    els.mobileDrawer.querySelectorAll('a[href^="#seguranca"], a[href^="#sobre"]').forEach((a) => {
      a.addEventListener("click", closeMobileDrawer);
    });

    window.addEventListener("hashchange", syncFromHash);
  }

  // Inicialização
  initTheme();
  renderAreas();
  renderAreaTabs();
  renderSubtopics();
  renderCatalog();
  bindEvents();
  syncFromHash();
})();
