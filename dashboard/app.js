// dashboard/app.js
// Single source of truth for the strategic dashboard.
// Updated 2026-05-28 — multi-expert audit + vision integration.

const engineState = {
  updatedAt: "2026-05-28",

  // ── VISION ─────────────────────────────────────────────────────────
  vision: {
    tagline:
      "Un motor 3D browser-nativo, raíz p5.js, que escala de un sketch de 60 segundos a un mundo interactivo completo — sin salir del editor.",
    sub:
      "La ergonomía creativa de p5.js, la estructura de un engine real, la inmediatez de un notebook. Cinco studios (MODELS · MOVES · MAPS · CUSTOMS · PLAY) que escriben sobre un mismo data spine."
  },

  // ── PILLARS (no se negocian) ───────────────────────────────────────
  pillars: [
    { icon: "🎨", title: "Ergonomía creativa", body: "Más outputs por input. Un asset en minutos. Un mundo en una sesión." },
    { icon: "🧱", title: "Componible, no monolítico", body: "Studios comparten datos vía registries. Nada de internals cruzados." },
    { icon: "💻", title: "Léelo en una tarde", body: "Archivos < 800 LOC. Si no cabe en un afternoon, es dos módulos." },
    { icon: "🌐", title: "Sin build step", body: "Abre el HTML, ve el engine. Vanilla JS + p5.js. El código que ships es el que lees." },
    { icon: "🌀", title: "Procedural first-class", body: "DNA, seeds, parameter spaces. No bolted-on: es cómo el engine piensa." },
    { icon: "📱", title: "Mobile-first", body: "Touch > hover. Si no funciona en celular, no ships." },
    { icon: "⚡", title: "Performance honesto", body: "Frame-budgets publicados por studio. Medidos. Sin regresiones." }
  ],

  // ── AUDIENCES (orden de prioridad) ─────────────────────────────────
  audiences: [
    { icon: "🌀", label: "Creative coders",       desc: "p5.js lovers que quieren pensar en mundos 3D." },
    { icon: "🎮", label: "Game devs prototipando", desc: "Sandbox que se siente como engine sin la instalación." },
    { icon: "🧪", label: "Technical artists",      desc: "Variación procedural, DNA, parameter spaces." },
    { icon: "🤝", label: "OSS contributors",       desc: "Codebase legible en una tarde." },
    { icon: "🎓", label: "Educadores",             desc: "Algo que estudiantes puedan forkear y publicar." }
  ],

  // ── STRATEGIC INITIATIVES (Multi-Expert Audit) ─────────────────────
  // Ordenadas por impacto sobre la visión. Cada una es un epic transversal.
  initiatives: [
    {
      id: "I01",
      lens: "📜 Identity & Vision",
      title: "Manifiesto público + ARCHITECTURE.md visible",
      status: "Done",
      impact: "high",
      summary:
        "VISION.md y ARCHITECTURE.md creados y enlazados desde el dashboard. Próximo paso: linkear desde README y desde el hero del demo.",
      actions: [
        "✅ docs/VISION.md publicado",
        "✅ docs/ARCHITECTURE.md publicado",
        "Refactorizar README como onramp de 3 minutos al engine",
        "Agregar Vision/Arch links a cada HTML surface (footer)"
      ]
    },
    {
      id: "I02",
      lens: "🌐 OSS Strategy",
      title: "Hygiene completa para credibilidad open source",
      status: "Pending",
      impact: "high",
      summary:
        "Sin LICENSE, CONTRIBUTING, CODE_OF_CONDUCT o demo URL pública, el repo no genera confianza en outsiders. Es la palanca #1 para tracción.",
      actions: [
        "Decidir licencia (MIT recomendado)",
        "CONTRIBUTING.md — cómo correr local, cómo proponer un PR",
        "Issue/PR templates",
        "Desplegar demo público (GitHub Pages / Vercel) y linkearlo desde README"
      ]
    },
    {
      id: "I03",
      lens: "🧑‍💻 Developer Experience",
      title: "npm run dev + examples/ folder",
      status: "Pending",
      impact: "high",
      summary:
        "Hoy solo existen `smoke` y `perf`. Un dev nuevo no tiene un script para arrancar. Y no hay una carpeta de ejemplos mínimos que demuestre el ergo del engine.",
      actions: [
        "`npm run dev` — sirve la carpeta en :5500 con auto-reload",
        "examples/01-hello-cube/ — el sketch más corto posible",
        "examples/02-procedural-tree/ — uso del Modeller programático",
        "examples/03-custom-game-mode/ — extender Game",
        "JSDoc en clases públicas core (Game, SceneRenderer, AssetRegistry)"
      ]
    },
    {
      id: "I04",
      lens: "🌀 Creative Coding Gateway",
      title: "5-minute tutorial + p5.js raw-mode escape hatch",
      status: "Pending",
      impact: "high",
      summary:
        "El público #1 son creative coders de p5.js. Necesitan una experiencia de 'abrir y modificar' en 5 minutos, y la opción de escribir p5.js raw que se integre al engine.",
      actions: [
        "Tutorial interactivo `docs/tutorials/5-minute-asset.md`",
        "API `Engine.sketch(p5Function)` — hook un p5 raw sketch como capa",
        "Gallery page con sketches embebibles via iframe",
        "Documentar versión de p5.js (CDN URL + lock)"
      ]
    },
    {
      id: "I05",
      lens: "🔌 Tooling & Extensibility",
      title: "Plugin registries (game modes · clips · asset sources)",
      status: "Pending",
      impact: "medium",
      summary:
        "Agregar un nuevo game mode hoy requiere editar StudioGame. Convertirlo en un registry (`GameRegistry.register('RACING', RacingGame)`) abre el engine a contribuciones sin tocar core.",
      actions: [
        "GameRegistry con register/getActive/onChange",
        "AnimationClipRegistry similar para extender el motion catalog",
        "AssetSourceRegistry para conectar fuentes externas (GLTF future)",
        "Documentar cada registry en ARCHITECTURE.md"
      ]
    },
    {
      id: "I06",
      lens: "🎨 Render Scalability",
      title: "Instanced rendering + frustum culling + LOD via DNA",
      status: "Pending",
      impact: "medium",
      summary:
        "SceneRenderer hace una draw call por objeto. Para escenas con cientos de árboles/edificios la perf colapsa. Tres optimizaciones canónicas pueden multiplicar capacidad 10x.",
      actions: [
        "Instancing por assetId (batch de transforms)",
        "Culling AABB vs frustum de cámara",
        "LOD: bajar detailX/detailY de prefabs según distancia",
        "Frame budget por studio publicado en VISION/perf docs"
      ]
    },
    {
      id: "I07",
      lens: "🎭 UI/UX",
      title: "Shared component library para los 5 surfaces",
      status: "In progress",
      impact: "medium",
      summary:
        "Cada studio tiene panels parecidos pero implementados distinto. Algunos botones son inline-style, otros `std-btn`. Una librería compartida da consistencia y velocidad.",
      actions: [
        "✅ studio.css ya tiene base (std-btn, ag-shell-panel)",
        "Extraer componentes: Panel, Toolbar, IconButton, Inspector, DropdownMenu",
        "Documentar componentes en docs/COMPONENTS.md con preview HTML",
        "Migrar Modeller, MapEditor, GridEditor a los componentes compartidos"
      ]
    },
    {
      id: "I08",
      lens: "🏛️ Engine Architecture",
      title: "Event bus + dependency injection ligero",
      status: "Pending",
      impact: "medium",
      summary:
        "Hoy módulos comunican vía `window.*` y CustomEvent ad-hoc. Un EventBus tipado y un DI container pequeño (~50 LOC) eliminan acoplamientos sin agregar peso.",
      actions: [
        "EventBus con on/off/emit y namespacing por studio",
        "Container con register/resolve para core singletons",
        "Migrar `antigravity-game-change` → `bus.emit('engine:context-change', mode)`",
        "Mantener compatibilidad de globales (deprecation gradual)"
      ]
    },
    {
      id: "I09",
      lens: "⚡ Performance Observability",
      title: "Dev HUD con frame breakdown por subsistema",
      status: "Pending",
      impact: "medium",
      summary:
        "`npm run perf` existe pero no hay observabilidad en vivo. Un HUD dev (toggle con tecla) con FPS y tiempo por draw/update/input ayuda a cazar regresiones inmediatamente.",
      actions: [
        "PerformanceHUD class — overlay con sparklines",
        "Hook en Game.update/draw para medir tiempos",
        "Budget por módulo: WALKER 30fps, DRIFT 60fps, Studios 24fps",
        "Failure mode: smoke test que falle si bajan los budgets"
      ]
    },
    {
      id: "I10",
      lens: "🌱 Procedural Identity",
      title: "Per-asset variantConfig (replaces global DNA)",
      status: "Pending",
      impact: "medium",
      summary:
        "El sistema DNA actual es global (todos los assets jitterean igual). Mover a variantConfig por asset permite que el creator defina rangos por modelo en CUSTOMS — eleva la firma 'procedural first-class'.",
      actions: [
        "Extender AssetDefinition con `variantConfig: { scale, rotY, palette }`",
        "SceneRenderer._resolveDNA lee del asset, no de CONFIG global",
        "UI en CUSTOMS para configurar rangos por asset",
        "Migrar prefabs default con variantConfig razonable"
      ]
    },
    {
      id: "I11",
      lens: "📚 Documentation Quality",
      title: "JSDoc en core + auto-gen API reference",
      status: "Pending",
      impact: "low",
      summary:
        "La docs estratégica está. La docs técnica de APIs públicas no. JSDoc en core/* genera referencia navegable sin agregar dependencias pesadas.",
      actions: [
        "JSDoc en src/core/*.js (Game, AssetRegistry, MapService, DataModel, Contracts)",
        "JSDoc en src/graphics/SceneRenderer.js",
        "Script `npm run docs` que genera /docs/api/ (jsdoc CLI)",
        "Linkear API ref desde dashboard hero"
      ]
    },
    {
      id: "I12",
      lens: "📈 Maintainability",
      title: "Romper monolitos > 800 LOC",
      status: "Pending",
      impact: "low",
      summary:
        "GridEditor.js (~1100), Modeller.js (~1300), MapEditor.js (~750) superan el budget de 'leíble en una tarde'. Extraer responsabilidades sin cambiar comportamiento.",
      actions: [
        "GridEditor → split en GridState + GridPalette + GridSync",
        "Modeller → split en ModellerState + ModellerGenerators + ModellerActions",
        "MapEditor → ya delegó mucho al GridEditor, revisar inspector",
        "Linter regla: warn si un archivo pasa de 800 líneas"
      ]
    }
  ],

  // ── MÓDULOS (existing per-module backlog) ─────────────────────────
  modules: [
    {
      id: "PLAY",
      name: "PLAY",
      status: "Estable",
      statusDetail:
        "Modo protagonista sin paneles. Colisiones block/trigger funcionales e interior básico operativo.",
      backlog: [
        "Agregar submodo Attract (preview tipo maquinitas) con cámara controlable antes de iniciar.",
        "Subir WALKER a >=30 FPS consistentes en hardware real desktop.",
        "Pulir HUD mínimo y transiciones de inicio/pausa para sesión de juego más limpia."
      ]
    },
    {
      id: "MODELS",
      name: "MODELS",
      status: "Estable",
      statusDetail:
        "10 prefabs nuevos (Door/Flag/Barrier/Barrel/GasPump/Pine/Palm/Sign/TrashCan/BusStop), prefab dropdown categorizado, snap, paint mode, atajos de teclado, duplicate, reset transform. Camera bug fix.",
      backlog: [
        "variantConfig por asset (ver Initiative I10 — alinear con CUSTOMS).",
        "Refinar precisión de gizmo (hit zone aún mejorable en pantallas pequeñas).",
        "Build/Paint dual mode con interacción directa en canvas (drag-to-spawn)."
      ]
    },
    {
      id: "MOVES",
      name: "MOVES",
      status: "En progreso",
      statusDetail:
        "Se eliminó el clip fantasma NewClip por default y se estabilizó flujo básico de creación.",
      backlog: [
        "Crear submodo Rig dedicado (separado de Animate) para edición de esqueleto/constraints.",
        "Simplificar inspector para que crear/modificar clips sea obvio en minutos.",
        "Mejorar loop/transiciones para experiencia más profesional en clips clave.",
        "AnimationClipRegistry (ver Initiative I05)."
      ]
    },
    {
      id: "MAPS",
      name: "MAPS",
      status: "Estable",
      statusDetail:
        "Rediseño v2 entregado: tabs 2D/3D, character teleport a spawn, walls thin con AABB rotación-aware, door integrado con MODELS, action panel agrupado (History/Selection/Collision/Generate), preset maps (Sunset Plaza + Neon Speedway), applyPreset con layering inteligente.",
      backlog: [
        "Grid fractal (sub-grids 8x8 hasta 3 niveles de profundidad — MapContracts ya lo soporta).",
        "Mapa preset adicional por contexto (Walker: interior, Drift: figure-8).",
        "Painted height/elevation (multi-nivel)."
      ]
    },
    {
      id: "CUSTOMS",
      name: "CUSTOMS",
      status: "Estable base",
      statusDetail:
        "Módulo funcional para ajustes actuales; pendiente consolidarlo como centro procedural+settings.",
      backlog: [
        "Procedural/Console dual mode para separar DNA de configuración del engine.",
        "Presets globales de estilo para look consistente en todo el juego.",
        "UI para variantConfig por asset (ver Initiative I10)."
      ]
    }
  ],

  // ── QUALITY CHECKLIST ─────────────────────────────────────────────
  qualityChecklist: [
    { label: "Smoke suite crítica", value: "PASS", tone: "ok" },
    { label: "Contrato MAPS→PLAY", value: "Activo", tone: "ok" },
    { label: "Lifecycle sin fugas (switch x100)", value: "PASS", tone: "ok" },
    { label: "VISION.md publicado", value: "DONE", tone: "ok" },
    { label: "ARCHITECTURE.md publicado", value: "DONE", tone: "ok" },
    { label: "LICENSE", value: "FALTANTE", tone: "warn" },
    { label: "CONTRIBUTING.md", value: "FALTANTE", tone: "warn" },
    { label: "Demo URL pública", value: "FALTANTE", tone: "warn" },
    { label: "Riesgo principal", value: "OSS hygiene gaps", tone: "warn" }
  ],

  // ── PRODUCT RULE ──────────────────────────────────────────────────
  productRule:
    "Minimizar inputs y maximizar outputs: cada control debe producir impacto visible inmediato y reutilizable."
};

// ─────────────────────────────────────────────────────────────────────
//  RENDERERS
// ─────────────────────────────────────────────────────────────────────
const byId = (id) => document.getElementById(id);

function statusTone(status) {
  const v = String(status || "").toLowerCase();
  if (v === "done" || v.includes("estable")) return "ok";
  if (v.includes("progres")) return "ok-progress";
  if (v.includes("rediseño") || v.includes("pausa") || v.includes("pending")) return "warn";
  if (v.includes("roto") || v.includes("blocked")) return "danger";
  return "warn";
}

function impactClass(impact) {
  return `impact impact--${impact}`;
}

function renderHeader() {
  const mods = engineState.modules || [];
  const stable = mods.filter((m) => statusTone(m.status) === "ok").length;
  const inProgress = mods.filter((m) => statusTone(m.status) === "ok-progress").length;
  const redesign = mods.filter((m) => /rediseño|pausa/i.test(m.status)).length;

  const inits = engineState.initiatives || [];
  const done = inits.filter((i) => i.status === "Done").length;

  const pill = byId("engineStatusPill");
  pill.textContent = `${stable} módulos estables · ${inProgress} en progreso · ${done}/${inits.length} initiatives done`;

  byId("moduleSummary").textContent =
    `Actualizado ${engineState.updatedAt}. Estado vivo basado en decisiones reales del proyecto.`;
}

function renderHero() {
  byId("heroTagline").textContent = engineState.vision.tagline;
  byId("heroSub").textContent = engineState.vision.sub;
  byId("productRuleInline").textContent = `Regla activa: ${engineState.productRule}`;
}

function renderPillars() {
  const t = byId("pillarsGrid");
  t.innerHTML = "";
  engineState.pillars.forEach((p) => {
    const el = document.createElement("article");
    el.className = "pillar";
    el.innerHTML = `
      <div class="pillar__icon">${p.icon}</div>
      <h3 class="pillar__title">${p.title}</h3>
      <p class="pillar__body">${p.body}</p>
    `;
    t.appendChild(el);
  });
}

function renderAudiences() {
  const t = byId("audiencesRow");
  t.innerHTML = "";
  engineState.audiences.forEach((a, i) => {
    const el = document.createElement("div");
    el.className = "audience-chip";
    el.innerHTML = `
      <span class="audience-chip__rank">#${i + 1}</span>
      <span class="audience-chip__icon">${a.icon}</span>
      <div>
        <div class="audience-chip__label">${a.label}</div>
        <div class="audience-chip__desc">${a.desc}</div>
      </div>
    `;
    t.appendChild(el);
  });
}

function renderInitiatives() {
  const t = byId("initiativesGrid");
  t.innerHTML = "";
  engineState.initiatives.forEach((init) => {
    const tone = statusTone(init.status);
    const el = document.createElement("article");
    el.className = "initiative";
    el.innerHTML = `
      <div class="initiative__head">
        <span class="initiative__id">${init.id}</span>
        <span class="initiative__lens">${init.lens}</span>
        <span class="${impactClass(init.impact)}">${init.impact}</span>
        <span class="initiative__status initiative__status--${tone}">${init.status}</span>
      </div>
      <h3 class="initiative__title">${init.title}</h3>
      <p class="initiative__summary">${init.summary}</p>
      <details class="initiative__details">
        <summary>Acciones</summary>
        <ul class="checklist"></ul>
      </details>
    `;
    const list = el.querySelector(".checklist");
    init.actions.forEach((a) => {
      const li = document.createElement("li");
      const isDone = a.trim().startsWith("✅");
      li.textContent = a.replace(/^✅\s*/, "");
      if (isDone) li.classList.add("done");
      list.appendChild(li);
    });
    t.appendChild(el);
  });
}

function renderModules() {
  const t = byId("engineModulesGrid");
  t.innerHTML = "";
  engineState.modules.forEach((mod) => {
    const tone = statusTone(mod.status);
    const card = document.createElement("article");
    card.className = "module-card";
    card.innerHTML = `
      <div class="module-card__head">
        <h3>${mod.name}</h3>
        <span class="metric__value metric__value--${tone === "ok-progress" ? "ok" : tone}">${mod.status}</span>
      </div>
      <p class="module-card__detail">${mod.statusDetail}</p>
      <details class="module-card__details">
        <summary>Backlog prioritario</summary>
        <ul class="checklist module-card__list"></ul>
      </details>
    `;
    const list = card.querySelector(".module-card__list");
    mod.backlog.forEach((item) => {
      const li = document.createElement("li");
      li.textContent = item;
      list.appendChild(li);
    });
    t.appendChild(card);
  });
}

function renderQualityChecklist() {
  const t = byId("qualityChecklist");
  t.innerHTML = "";
  engineState.qualityChecklist.forEach((item) => {
    const row = document.createElement("div");
    row.className = "metric";
    const label = document.createElement("span");
    label.className = "metric__label";
    label.textContent = item.label;
    const value = document.createElement("span");
    value.className = `metric__value metric__value--${item.tone}`;
    value.textContent = item.value;
    row.append(label, value);
    t.appendChild(row);
  });
}

function renderProductRule() {
  byId("productRule").textContent = engineState.productRule;
}

// Boot
renderHeader();
renderHero();
renderPillars();
renderAudiences();
renderInitiatives();
renderModules();
renderQualityChecklist();
renderProductRule();
