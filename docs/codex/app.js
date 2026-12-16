(() => {
  "use strict";

  const VALID_TABS = new Set(["characters", "storybook", "world", "lore", "relationships", "threads"]);

  const state = {
    data: {
      meta: {},
      characters: [],
      story_beats: [],
      world: [],
      lore: [],
    },
    activeTab: "characters",
    selectedId: {
      characters: "char_hero",
      storybook: "beat_g1_01",
      world: "zone_cradle_isle",
      lore: "lore_fading_grace",
      relationships: "char_hero",
      threads: null,
    },
    showTurnaround: false,
    search: "",
    gameFilter: "All",
    statusFilter: "All",
  };

  const els = {
    codexTitle: document.getElementById("codex-title"),
    codexSubtitle: document.getElementById("codex-subtitle"),
    worldBlurb: document.getElementById("world-setting-blurb"),
    searchInput: document.getElementById("search-input"),
    statusFilter: document.getElementById("status-filter"),
    browserPane: document.getElementById("browser-pane"),
    detailPane: document.getElementById("detail-pane"),
    btnExportMd: document.getElementById("btn-export-md"),
  };

  const CHARACTER_GROUPS = [
    "Core Duo",
    "The First Vale",
    "Mentors & Prophets",
    "Antagonists",
    "Trilogy",
  ];

  function esc(val) {
    return String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function initials(name) {
    return String(name || "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0].toUpperCase())
      .join("");
  }

  function statusBadge(status) {
    const s = (status || "Draft").toLowerCase();
    const cls = s === "locked" ? "badge-locked" : s === "proposal" ? "badge-proposal" : "badge-draft";
    return `<span class="badge ${cls}">${esc(status || "Draft")}</span>`;
  }

  function avatarClass(charObj) {
    if (charObj.group === "Antagonists") return "avatar antagonist";
    if (charObj.group === "The First Vale") return "avatar vale";
    return "avatar";
  }

  function byId(collection, id) {
    return (state.data[collection] || []).find((x) => x.id === id) || null;
  }

  function resolveUnlockChip(unlockId) {
    const c = byId("characters", unlockId);
    if (c) return { type: "characters", id: c.id, label: c.name };
    const z = byId("world", unlockId);
    if (z) return { type: "world", id: z.id, label: z.name };
    const l = byId("lore", unlockId);
    if (l) return { type: "lore", id: l.id, label: l.title };
    return { type: null, id: unlockId, label: unlockId };
  }

  async function loadCodex() {
    try {
      const [meta, characters, story_beats, world, lore] = await Promise.all([
        fetch("./data/meta.json", { cache: "no-store" }).then((r) => r.json()),
        fetch("./data/characters.json", { cache: "no-store" }).then((r) => r.json()),
        fetch("./data/story_beats.json", { cache: "no-store" }).then((r) => r.json()),
        fetch("./data/world.json", { cache: "no-store" }).then((r) => r.json()),
        fetch("./data/lore.json", { cache: "no-store" }).then((r) => r.json()),
      ]);
      state.data = { meta, characters, story_beats, world, lore };
    } catch (err) {
      console.error("Failed to load Codex JSON files:", err);
      els.browserPane.innerHTML = `<p class="detail-subtitle">Unable to load Codex data files.</p>`;
      return;
    }

    const hashTab = window.location.hash.replace(/^#/, "");
    if (VALID_TABS.has(hashTab)) {
      state.activeTab = hashTab;
    }
    syncHeaderMeta();
    jumpTo(state.activeTab, null, false);
  }

  function syncHeaderMeta() {
    const m = state.data.meta || {};
    if (m.title) els.codexTitle.textContent = m.title;
    if (m.subtitle) els.codexSubtitle.textContent = `${m.subtitle} • v${m.version || "0.9"}`;
    if (m.worldSetting) els.worldBlurb.textContent = m.worldSetting;
  }

  function updateCounts() {
    document.getElementById("count-characters").textContent = state.data.characters.length;
    document.getElementById("count-storybook").textContent = state.data.story_beats.length;
    document.getElementById("count-world").textContent = state.data.world.length;
    document.getElementById("count-lore").textContent = state.data.lore.length;
    const relTotal = state.data.characters.reduce((acc, c) => acc + (c.relationships || []).length, 0);
    document.getElementById("count-relationships").textContent = relTotal;
    document.getElementById("count-threads").textContent = (state.data.meta.openQuestions || []).length;
  }

  function matchesFilters(item, { textFields = [], gameField = null } = {}) {
    if (state.statusFilter !== "All" && (item.status || "Draft") !== state.statusFilter) {
      return false;
    }
    if (state.gameFilter !== "All" && gameField) {
      const val = item[gameField];
      if (val && val !== state.gameFilter) return false;
    }
    const q = state.search.trim().toLowerCase();
    if (!q) return true;
    return textFields.some((v) => String(v || "").toLowerCase().includes(q));
  }

  function jumpTo(tab, id, updateHash = true) {
    state.activeTab = VALID_TABS.has(tab) ? tab : "characters";
    state.showTurnaround = false;
    if (id) state.selectedId[state.activeTab] = id;
    if (updateHash) {
      history.replaceState(null, "", `#${state.activeTab}`);
    }
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === state.activeTab);
    });
    renderAll();
  }

  function renderAll() {
    updateCounts();
    renderBrowser();
    renderDetail();
  }

  /* ---------------- BROWSER PANE ---------------- */

  function renderBrowser() {
    const tab = state.activeTab;
    if (tab === "characters") return renderCharactersBrowser();
    if (tab === "storybook") return renderStorybookBrowser();
    if (tab === "world") return renderWorldBrowser();
    if (tab === "lore") return renderLoreBrowser();
    if (tab === "relationships") return renderRelationshipWeb();
    if (tab === "threads") return renderThreadsBrowser();
  }

  function renderCharactersBrowser() {
    const filtered = state.data.characters.filter((c) => {
      const gameArcText = c.trilogyArc ? `${c.trilogyArc.game1} ${c.trilogyArc.game2} ${c.trilogyArc.game3}` : "";
      const matchSearchAndStatus = matchesFilters(c, {
        textFields: [
          c.name,
          c.workingTitle,
          c.archetype,
          c.tagline,
          c.summary,
          c.personality,
          (c.shortlistNames || []).join(" "),
          (c.tags || []).join(" "),
          (c.sampleLines || []).join(" "),
          gameArcText,
        ],
      });
      if (!matchSearchAndStatus) return false;
      if (state.gameFilter === "Game 1") return c.group !== "Trilogy" || (c.tags || []).includes("Game 1");
      if (state.gameFilter === "Game 2") return Boolean(c.trilogyArc && c.trilogyArc.game2);
      if (state.gameFilter === "Game 3") return Boolean(c.trilogyArc && c.trilogyArc.game3);
      return true;
    });

    const groupsPresent = [...new Set([...CHARACTER_GROUPS, ...filtered.map((c) => c.group || "Other")])];
    let html = `
      <div class="section-header">
        <h2>Characters &amp; Cast</h2>
        <span>${filtered.length} of ${state.data.characters.length} shown</span>
      </div>
    `;

    for (const grp of groupsPresent) {
      const items = filtered.filter((c) => (c.group || "Other") === grp);
      if (!items.length) continue;
      html += `<div class="group-block"><h3 class="group-title">${esc(grp)}</h3><div class="card-grid">`;
      for (const c of items) {
        const selected = state.selectedId.characters === c.id ? "selected" : "";
        const avatarInner = c.portrait
          ? `<img src="${esc(c.portrait)}" alt="${esc(c.name)} portrait" />`
          : esc(initials(c.name));
        html += `
          <article class="char-card ${selected}" data-select="characters:${esc(c.id)}">
            <div class="${avatarClass(c)}">${avatarInner}</div>
            <div class="char-card-meta">
              <div class="char-card-top">
                <h4>${esc(c.name)}</h4>
                ${statusBadge(c.status)}
              </div>
              <div class="char-role">${esc(c.archetype)}</div>
              <p class="char-tagline">${esc(c.tagline)}</p>
            </div>
          </article>
        `;
      }
      html += `</div></div>`;
    }

    if (!filtered.length) {
      html += `<p class="detail-subtitle">No characters match the current filters.</p>`;
    }
    els.browserPane.innerHTML = html;
  }

  function renderStorybookBrowser() {
    const beats = [...state.data.story_beats]
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .filter((b) =>
        matchesFilters(b, {
          gameField: "game",
          textFields: [b.title, b.act, b.summary, b.emotionalTurn, b.gameplayHook, b.setupsAndPayoffs],
        })
      );

    let html = `
      <div class="section-header">
        <h2>Storybook &amp; Beat Board</h2>
        <span>${beats.length} story beats</span>
      </div>
    `;

    let currentAct = null;
    for (const b of beats) {
      if (b.act !== currentAct) {
        if (currentAct !== null) html += `</div></div>`;
        currentAct = b.act;
        html += `<div class="group-block"><h3 class="group-title">${esc(currentAct)}</h3><div class="stack-list">`;
      }
      const selected = state.selectedId.storybook === b.id ? "selected" : "";
      const zone = byId("world", b.biomeId);
      const castChips = (b.characters || [])
        .map((cid) => {
          const ch = byId("characters", cid);
          return ch ? `<span class="chip">${esc(ch.name)}</span>` : "";
        })
        .join("");
      html += `
        <article class="list-card ${selected}" data-select="storybook:${esc(b.id)}">
          <div class="list-card-head">
            <h4 class="list-card-title">${esc(b.order)}. ${esc(b.title)}</h4>
            ${statusBadge(b.status)}
          </div>
          <div class="list-card-sub">${esc(b.game)} • ${esc(zone ? zone.name : b.biomeId || "TBD")}</div>
          <p>${esc(b.summary)}</p>
          <div class="chip-row">${castChips}</div>
        </article>
      `;
    }
    if (currentAct !== null) html += `</div></div>`;
    if (!beats.length) html += `<p class="detail-subtitle">No story beats match the current filters.</p>`;
    els.browserPane.innerHTML = html;
  }

  function renderWorldBrowser() {
    const zones = [...state.data.world]
      .sort((a, b) => (a.order ?? 999) - (b.order ?? 999))
      .filter((z) =>
        matchesFilters(z, {
          textFields: [z.name, z.biomeType, z.summary, z.sightlines, z.gameplayFocus, z.residentsOrThreats],
        })
      );

    let html = `
      <div class="section-header">
        <h2>World &amp; Open Corridors</h2>
        <span>${zones.length} core zones (Cradle Isle &rarr; Cloud Spire)</span>
      </div>
      <div class="stack-list">
    `;

    for (const z of zones) {
      const selected = state.selectedId.world === z.id ? "selected" : "";
      const beat = byId("story_beats", z.unlockBeat);
      html += `
        <article class="list-card ${selected}" data-select="world:${esc(z.id)}">
          <div class="list-card-head">
            <h4 class="list-card-title">${esc(z.order)}. ${esc(z.name)}</h4>
            ${statusBadge(z.status)}
          </div>
          <div class="list-card-sub">${esc(z.biomeType)}${beat ? ` • Unlocks at Beat ${esc(beat.order)}: ${esc(beat.title)}` : ""}</div>
          <p>${esc(z.summary)}</p>
        </article>
      `;
    }
    html += `</div>`;
    els.browserPane.innerHTML = html;
  }

  function renderLoreBrowser() {
    const entries = state.data.lore.filter((l) =>
      matchesFilters(l, {
        textFields: [l.title, l.category, l.summary, l.body],
      })
    );

    const cats = [...new Set(entries.map((e) => e.category || "General"))];
    let html = `
      <div class="section-header">
        <h2>Lore &amp; Creatures</h2>
        <span>${entries.length} knowledge entries</span>
      </div>
    `;
    for (const cat of cats) {
      html += `<div class="group-block"><h3 class="group-title">${esc(cat)}</h3><div class="stack-list">`;
      for (const l of entries.filter((e) => (e.category || "General") === cat)) {
        const selected = state.selectedId.lore === l.id ? "selected" : "";
        html += `
          <article class="list-card ${selected}" data-select="lore:${esc(l.id)}">
            <div class="list-card-head">
              <h4 class="list-card-title">${esc(l.title)}</h4>
              ${statusBadge(l.status)}
            </div>
            <p>${esc(l.summary)}</p>
          </article>
        `;
      }
      html += `</div></div>`;
    }
    if (!entries.length) html += `<p class="detail-subtitle">No lore entries match the current filters.</p>`;
    els.browserPane.innerHTML = html;
  }

  function renderRelationshipWeb() {
    const chars = state.data.characters;
    const positions = {
      char_hero: [340, 250],
      char_sidekick: [220, 175],
      char_brother: [460, 165],
      char_love_interest: [195, 340],
      char_oldest_elder: [105, 255],
      char_scribe_prophet: [340, 80],
      char_fallen_watcher_g1: [535, 275],
      char_arvad: [575, 145],
      char_village_scout: [110, 425],
      char_relic_trader: [275, 455],
      char_ark_builder: [470, 430],
      char_forge_herald: [565, 375],
      char_loyal_fairy_lead: [145, 130],
    };

    const fallbackCircle = (idx, total) => {
      const ang = (idx / Math.max(total, 1)) * Math.PI * 2;
      return [340 + Math.cos(ang) * 210, 270 + Math.sin(ang) * 185];
    };

    const nodePos = {};
    chars.forEach((c, i) => {
      nodePos[c.id] = positions[c.id] || fallbackCircle(i, chars.length);
    });

    const activeId = state.selectedId.relationships || "char_hero";
    let edgesSvg = "";

    chars.forEach((c) => {
      const [x1, y1] = nodePos[c.id];
      (c.relationships || []).forEach((rel) => {
        if (!nodePos[rel.targetId]) return;
        const [x2, y2] = nodePos[rel.targetId];
        const isHighlighted = c.id === activeId || rel.targetId === activeId;
        const isAntagonistEdge = c.group === "Antagonists" || byId("characters", rel.targetId)?.group === "Antagonists";
        const stroke = isHighlighted
          ? isAntagonistEdge
            ? "#6B3F7B"
            : "#B84D27"
          : "rgba(155, 107, 47, 0.25)";
        const width = isHighlighted ? 2.6 : 1.2;
        const opacity = isHighlighted ? 0.92 : 0.48;
        edgesSvg += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-opacity="${opacity}" />`;
      });
    });

    let nodesSvg = "";
    chars.forEach((c) => {
      const [x, y] = nodePos[c.id];
      const isSelected = c.id === activeId;
      let fill = "#F1E8D8";
      let stroke = "#9B6B2F";
      if (c.group === "Core Duo") {
        fill = "#E3F1EF";
        stroke = "#1A6B66";
      } else if (c.group === "Antagonists") {
        fill = "#F3EBF7";
        stroke = "#6B3F7B";
      } else if (c.group === "The First Vale") {
        fill = "#E8F0E8";
        stroke = "#3D5A3F";
      }
      const r = isSelected ? 26 : 21;
      nodesSvg += `
        <g class="web-node" data-web-node="${esc(c.id)}">
          <circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${isSelected ? "#B84D27" : stroke}" stroke-width="${isSelected ? 3.2 : 2}" />
          <text x="${x}" y="${y + 4}" text-anchor="middle" fill="#1E1813" font-size="11" font-weight="700">${esc(initials(c.name))}</text>
          <text x="${x}" y="${y + r + 15}" text-anchor="middle" fill="#3B3128" font-size="11" font-weight="600">${esc(c.name)}</text>
        </g>
      `;
    });

    els.browserPane.innerHTML = `
      <div class="section-header">
        <h2>Character Relationship Web</h2>
        <span>Click any character node to inspect bonds</span>
      </div>
      <div class="web-canvas-wrap">
        <svg class="web-svg" viewBox="0 0 680 520" role="img" aria-label="Character relationship graph">
          ${edgesSvg}
          ${nodesSvg}
        </svg>
        <div class="web-legend">
          <span><i class="legend-dot" style="background:#1A6B66"></i>Core Duo &amp; Allies</span>
          <span><i class="legend-dot" style="background:#3D5A3F"></i>The First Vale</span>
          <span><i class="legend-dot" style="background:#9B6B2F"></i>Mentors &amp; Trilogy</span>
          <span><i class="legend-dot" style="background:#6B3F7B"></i>Antagonists</span>
        </div>
      </div>
    `;
  }

  function renderThreadsBrowser() {
    const meta = state.data.meta || {};
    const rulesHtml = (meta.namingRules || []).map((r) => `<li>${esc(r)}</li>`).join("");
    const shortlists = meta.shortlists || {};
    const questions = meta.openQuestions || [];

    let html = `
      <div class="section-header">
        <h2>Naming Shortlist &amp; Open Threads</h2>
        <span>${questions.length} open items</span>
      </div>

      <div class="detail-block">
        <h3>Duo Naming Guidelines</h3>
        <ul style="margin:0;padding-left:18px;color:var(--umber);font-size:0.9rem;">${rulesHtml}</ul>
        <div class="kv-grid" style="margin-top:12px;">
          <div class="kv-item"><h4>Hero Shortlist (1 Syllable)</h4><p>${esc((shortlists.hero || []).join(", "))}</p></div>
          <div class="kv-item"><h4>Sidekick (2 Syllables)</h4><p>${esc((shortlists.sidekick || []).join(", "))}</p></div>
          <div class="kv-item"><h4>Working Titles</h4><p>${esc((shortlists.titles || []).join(" | "))}</p></div>
        </div>
      </div>

      <div class="stack-list">
    `;

    questions.forEach((q) => {
      const selected = state.selectedId.threads === q.id ? "selected" : "";
      html += `
        <article class="list-card ${selected}" data-select="threads:${esc(q.id)}">
          <div class="list-card-head">
            <h4 class="list-card-title">${esc(q.topic)}</h4>
            <span class="badge badge-draft">${esc(q.priority || "Open")}</span>
          </div>
          <p>${esc(q.question)}</p>
        </article>
      `;
    });
    html += `</div>`;
    els.browserPane.innerHTML = html;
  }

  /* ---------------- DETAIL INSPECTOR ---------------- */

  function renderDetail() {
    const tab = state.activeTab;
    if (tab === "characters") return renderCharacterDetail(state.selectedId.characters);
    if (tab === "storybook") return renderBeatDetail(state.selectedId.storybook);
    if (tab === "world") return renderWorldDetail(state.selectedId.world);
    if (tab === "lore") return renderLoreDetail(state.selectedId.lore);
    if (tab === "relationships") return renderRelationshipInspector(state.selectedId.relationships);
    if (tab === "threads") return renderThreadInspector();
  }

  function renderCharacterDetail(id) {
    const c = byId("characters", id) || state.data.characters[0];
    if (!c) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No character selected.</p>`;
      return;
    }
    state.selectedId.characters = c.id;

    const beat = byId("story_beats", c.unlockBeat);
    const activeImg = state.showTurnaround && c.turnaround ? c.turnaround : c.portrait;

    const mediaBlock = activeImg
      ? `<div class="showcase-img-box"><img src="${esc(activeImg)}" alt="${esc(c.name)} art" /></div>`
      : `<div class="showcase-placeholder"><strong>${esc(initials(c.name))}</strong><span>Concept Art Pending<br/>${esc(c.promptRef || "")}</span></div>`;

    const turnaroundBtn = c.turnaround
      ? `<button class="btn btn-teal" data-action="toggle-turnaround">${state.showTurnaround ? "Show Portrait" : "View 4-View Turnaround"}</button>`
      : "";

    const shortlistChips = (c.shortlistNames || []).length
      ? `<div class="chip-row">${c.shortlistNames.map((n) => `<span class="chip grace">Shortlist: ${esc(n)}</span>`).join("")}</div>`
      : "";

    const vp = c.voiceProfile || null;
    const isMute = vp && String(vp.vocalType || "").trim().startsWith("Mute");
    const sampleHeading = isMute ? "Silent Acting Beats" : "Sample Voice &amp; Banter";

    const voiceBlock = vp
      ? `
      <div class="detail-block">
        <h3>Voice &amp; Performance Direction</h3>
        <div class="kv-grid">
          <div class="kv-item"><h4>Vocal Type</h4><p>${esc(vp.vocalType || "TBD")}</p></div>
          <div class="kv-item"><h4>Cadence &amp; Tone</h4><p>${esc(vp.cadenceAndTone || "TBD")}</p></div>
          <div class="kv-item"><h4>Sound Palette</h4><p>${esc(vp.soundPalette || "TBD")}</p></div>
          <div class="kv-item"><h4>Acting Notes</h4><p>${esc(vp.actingNotes || "TBD")}</p></div>
        </div>
      </div>`
      : "";

    const sampleQuotes = (c.sampleLines || [])
      .map((line) => `<blockquote class="quote-item">${isMute ? esc(line) : `"${esc(line)}"`}</blockquote>`)
      .join("");

    const relCards = (c.relationships || [])
      .map((r) => {
        const target = byId("characters", r.targetId);
        return `
          <div class="rel-card" data-jump="characters:${esc(r.targetId)}">
            <div class="rel-card-head">
              <strong>&rarr; ${esc(target ? target.name : r.targetId)}</strong>
              <span>${esc(r.label)}</span>
            </div>
            <p>${esc(r.detail)}</p>
          </div>
        `;
      })
      .join("");

    const arc = c.trilogyArc || {};
    const appearBeats = state.data.story_beats
      .filter((b) => (b.characters || []).includes(c.id))
      .map((b) => `<span class="chip clickable" data-jump="storybook:${esc(b.id)}">Beat ${esc(b.order)}: ${esc(b.title)}</span>`)
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            ${statusBadge(c.status)}
            <span class="chip">${esc(c.group)}</span>
            ${beat ? `<span class="chip clickable" data-jump="storybook:${esc(beat.id)}">Unlocks: ${esc(beat.title)}</span>` : ""}
          </div>
          <h2>${esc(c.name)}</h2>
          <p class="detail-subtitle">${esc(c.workingTitle || c.archetype)}</p>
          ${shortlistChips}
        </div>
        <div>${turnaroundBtn}</div>
      </div>

      <div class="hero-showcase ${state.showTurnaround && c.turnaround ? "full-turnaround" : ""}">
        ${mediaBlock}
        <div>
          <p style="margin-top:0;color:var(--terracotta);font-weight:700;">${esc(c.tagline)}</p>
          <p style="font-size:0.9rem;color:var(--umber);">${esc(c.summary)}</p>
          <div class="chip-row">${(c.tags || []).map((t) => `<span class="chip">${esc(t)}</span>`).join("")}</div>
        </div>
      </div>

      <div class="detail-block">
        <div class="kv-grid">
          <div class="kv-item"><h4>Archetype</h4><p>${esc(c.archetype)}</p></div>
          <div class="kv-item"><h4>Core Want</h4><p>${esc(c.coreWant)}</p></div>
          <div class="kv-item"><h4>Tension / Flaw</h4><p>${esc(c.flawOrTension)}</p></div>
          <div class="kv-item"><h4>Personality</h4><p>${esc(c.personality)}</p></div>
        </div>
      </div>

      <div class="detail-block">
        <h3>Visual Hooks &amp; Design Status</h3>
        <p>${esc(c.visualHooks)}</p>
        <p style="margin-top:8px;font-size:0.82rem;color:var(--bronze);"><strong>Status Note:</strong> ${esc(c.promptRef)}</p>
      </div>

      <div class="detail-block">
        <h3>Gameplay Role</h3>
        <p>${esc(c.gameplayRole)}</p>
      </div>

      ${voiceBlock}

      ${sampleQuotes ? `<div class="detail-block"><h3>${sampleHeading}</h3><div class="quote-list">${sampleQuotes}</div></div>` : ""}

      <div class="detail-block">
        <h3>Trilogy Arc</h3>
        <div class="trilogy-grid">
          <div class="trilogy-col"><h4>Game 1</h4><p>${esc(arc.game1 || "TBD")}</p></div>
          <div class="trilogy-col"><h4>Game 2</h4><p>${esc(arc.game2 || "TBD")}</p></div>
          <div class="trilogy-col"><h4>Game 3</h4><p>${esc(arc.game3 || "TBD")}</p></div>
        </div>
      </div>

      <div class="detail-block">
        <h3>Relationships (${(c.relationships || []).length})</h3>
        ${relCards || `<p class="detail-subtitle">No relationships mapped yet.</p>`}
      </div>

      <div class="detail-block">
        <h3>Storybook Appearances</h3>
        <div class="chip-row">${appearBeats || `<span class="detail-subtitle">Not attached to a beat yet.</span>`}</div>
      </div>
    `;
  }

  function renderBeatDetail(id) {
    const b = byId("story_beats", id) || state.data.story_beats[0];
    if (!b) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No beat selected.</p>`;
      return;
    }
    state.selectedId.storybook = b.id;

    const zone = byId("world", b.biomeId);
    const castChips = (b.characters || [])
      .map((cid) => {
        const c = byId("characters", cid);
        return c ? `<span class="chip clickable" data-jump="characters:${esc(c.id)}">${esc(c.name)}</span>` : "";
      })
      .join("");
    const unlockChips = (b.unlocks || [])
      .map((uid) => {
        const u = resolveUnlockChip(uid);
        return u.type
          ? `<span class="chip grace clickable" data-jump="${esc(u.type)}:${esc(u.id)}">${esc(u.label)}</span>`
          : `<span class="chip">${esc(u.label)}</span>`;
      })
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            ${statusBadge(b.status)}
            <span class="chip">${esc(b.game)}</span>
            <span class="chip">${esc(b.act)}</span>
          </div>
          <h2>Beat ${esc(b.order)}: ${esc(b.title)}</h2>
          <p class="detail-subtitle">
            Location: ${zone ? `<span class="chip clickable" data-jump="world:${esc(zone.id)}">${esc(zone.name)}</span>` : esc(b.biomeId || "TBD")}
          </p>
        </div>
      </div>

      <div class="detail-block"><h3>Story Summary</h3><p>${esc(b.summary)}</p></div>
      <div class="detail-block">
        <div class="kv-grid">
          <div class="kv-item"><h4>Emotional Turn</h4><p>${esc(b.emotionalTurn)}</p></div>
          <div class="kv-item"><h4>Setups &amp; Payoffs</h4><p>${esc(b.setupsAndPayoffs)}</p></div>
        </div>
      </div>
      <div class="detail-block"><h3>Gameplay Hook</h3><p>${esc(b.gameplayHook)}</p></div>
      <div class="detail-block"><h3>Cast in This Beat</h3><div class="chip-row">${castChips || `<span class="detail-subtitle">None listed</span>`}</div></div>
      <div class="detail-block"><h3>Unlocks in Codex</h3><div class="chip-row">${unlockChips || `<span class="detail-subtitle">No new unlocks flagged</span>`}</div></div>
    `;
  }

  function renderWorldDetail(id) {
    const z = byId("world", id) || state.data.world[0];
    if (!z) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No region selected.</p>`;
      return;
    }
    state.selectedId.world = z.id;

    const beat = byId("story_beats", z.unlockBeat);
    const linkedBeats = state.data.story_beats
      .filter((b) => b.biomeId === z.id)
      .map((b) => `<span class="chip clickable" data-jump="storybook:${esc(b.id)}">Beat ${esc(b.order)}: ${esc(b.title)}</span>`)
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            ${statusBadge(z.status)}
            <span class="chip">${esc(z.biomeType)}</span>
            ${beat ? `<span class="chip grace clickable" data-jump="storybook:${esc(beat.id)}">Unlocks: Beat ${esc(beat.order)}</span>` : ""}
          </div>
          <h2>${esc(z.order)}. ${esc(z.name)}</h2>
          <p class="detail-subtitle">${esc(z.biomeType)}</p>
        </div>
      </div>

      <div class="detail-block"><h3>Overview</h3><p>${esc(z.summary)}</p></div>
      <div class="detail-block"><h3>Horizon &amp; Sightlines</h3><p>${esc(z.sightlines)}</p></div>
      <div class="detail-block"><h3>Gameplay &amp; Open Corridor Focus</h3><p>${esc(z.gameplayFocus)}</p></div>
      <div class="detail-block"><h3>Residents &amp; Threats</h3><p>${esc(z.residentsOrThreats)}</p></div>
      <div class="detail-block"><h3>Story Beats Here</h3><div class="chip-row">${linkedBeats || `<span class="detail-subtitle">None linked yet.</span>`}</div></div>
    `;
  }

  function renderLoreDetail(id) {
    const l = byId("lore", id) || state.data.lore[0];
    if (!l) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No lore entry selected.</p>`;
      return;
    }
    state.selectedId.lore = l.id;

    const beat = byId("story_beats", l.unlockBeat);
    const charChips = (l.relatedCharacters || [])
      .map((cid) => {
        const c = byId("characters", cid);
        return c ? `<span class="chip clickable" data-jump="characters:${esc(c.id)}">${esc(c.name)}</span>` : "";
      })
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            ${statusBadge(l.status)}
            <span class="chip">${esc(l.category)}</span>
            ${beat ? `<span class="chip grace clickable" data-jump="storybook:${esc(beat.id)}">Unlocks: ${esc(beat.title)}</span>` : ""}
          </div>
          <h2>${esc(l.title)}</h2>
          <p class="detail-subtitle">${esc(l.summary)}</p>
        </div>
      </div>

      <div class="detail-block">
        <h3>Knowledge Entry</h3>
        <p style="white-space:pre-line;">${esc(l.body)}</p>
      </div>

      <div class="detail-block">
        <h3>Related Cast</h3>
        <div class="chip-row">${charChips || `<span class="detail-subtitle">None linked</span>`}</div>
      </div>
    `;
  }

  function renderRelationshipInspector(id) {
    const c = byId("characters", id) || state.data.characters[0];
    if (!c) return;
    state.selectedId.relationships = c.id;

    const outgoing = (c.relationships || [])
      .map((r) => {
        const t = byId("characters", r.targetId);
        return `
          <div class="rel-card" data-web-node="${esc(r.targetId)}">
            <div class="rel-card-head"><strong>${esc(c.name)} &rarr; ${esc(t ? t.name : r.targetId)}</strong><span>${esc(r.label)}</span></div>
            <p>${esc(r.detail)}</p>
          </div>
        `;
      })
      .join("");

    const incoming = [];
    state.data.characters.forEach((other) => {
      if (other.id === c.id) return;
      (other.relationships || []).forEach((r) => {
        if (r.targetId === c.id) {
          incoming.push({ from: other, rel: r });
        }
      });
    });

    const incomingHtml = incoming
      .map(
        ({ from, rel }) => `
        <div class="rel-card" data-web-node="${esc(from.id)}">
          <div class="rel-card-head"><strong>${esc(from.name)} &rarr; ${esc(c.name)}</strong><span>${esc(rel.label)}</span></div>
          <p>${esc(rel.detail)}</p>
        </div>
      `
      )
      .join("");

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div>
          <h2>${esc(c.name)} — Bond Explorer</h2>
          <p class="detail-subtitle">${esc(c.archetype)}</p>
        </div>
        <button class="btn btn-primary" data-jump="characters:${esc(c.id)}">Open Character Sheet</button>
      </div>
      <div class="detail-block">
        <h3>Outgoing Bonds (${(c.relationships || []).length})</h3>
        ${outgoing || `<p class="detail-subtitle">None listed.</p>`}
      </div>
      <div class="detail-block">
        <h3>Incoming Views (${incoming.length})</h3>
        ${incomingHtml || `<p class="detail-subtitle">No other characters reference this one yet.</p>`}
      </div>
    `;
  }

  function renderThreadInspector() {
    const questions = state.data.meta.openQuestions || [];
    const q = questions.find((x) => x.id === state.selectedId.threads) || questions[0];
    if (!q) {
      els.detailPane.innerHTML = `<p class="detail-subtitle">No open questions.</p>`;
      return;
    }
    state.selectedId.threads = q.id;
    const feedbackUrl = `https://github.com/mr-duyms/Project-Forgotten-Testament/issues/new?template=community_feedback.yml&title=${encodeURIComponent("[Feedback] " + q.topic)}`;

    els.detailPane.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="chip-row" style="margin-top:0;margin-bottom:6px;">
            <span class="badge badge-draft">${esc(q.priority || "Open")}</span>
          </div>
          <h2>${esc(q.topic)}</h2>
          <p class="detail-subtitle">Open Community &amp; Design Thread</p>
        </div>
        <a class="btn btn-primary" href="${esc(feedbackUrl)}" target="_blank" rel="noopener">Share Input on GitHub →</a>
      </div>
      <div class="detail-block"><h3>Question</h3><p>${esc(q.question)}</p></div>
      <div class="detail-block"><h3>Context &amp; Notes</h3><p>${esc(q.notes || "No extra notes.")}</p></div>
    `;
  }

  /* ---------------- CLIENT-SIDE MARKDOWN EXPORT ---------------- */

  function exportMarkdown() {
    const { meta, characters, story_beats, world, lore } = state.data;
    const charById = Object.fromEntries(characters.map((c) => [c.id, c]));
    const zoneById = Object.fromEntries(world.map((z) => [z.id, z]));
    const sortedBeats = [...story_beats].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const sortedWorld = [...world].sort((a, b) => (a.order ?? 999) - (b.order ?? 999));

    const lines = [
      `# ${meta.title || "Project Forgotten Testament — Lore Codex & Storybook"}`,
      "",
      `*${meta.subtitle || ""}*  `,
      `**Version:** ${meta.version || ""} | **Last Updated:** ${meta.lastUpdated || ""}`,
      "",
      `> ${meta.worldSetting || ""}`,
      "",
      "---",
      "",
      "## 1. Cast & Character Profiles",
      "",
    ];

    for (const c of characters) {
      lines.push(`### ${c.name} — *${c.workingTitle || ""}*`);
      lines.push(`- **Group:** ${c.group || ""} | **Archetype:** ${c.archetype || ""} | **Status:** ${c.status || ""}`);
      if (c.shortlistNames?.length) lines.push(`- **Name Shortlist:** ${c.shortlistNames.join(", ")}`);
      lines.push(`- **Tagline:** ${c.tagline || ""}`, "", c.summary || "", "");
      lines.push(`- **Visual Hooks:** ${c.visualHooks || ""}`);
      lines.push(`- **Personality:** ${c.personality || ""}`);
      lines.push(`- **Core Want:** ${c.coreWant || ""}`);
      lines.push(`- **Tension / Flaw:** ${c.flawOrTension || ""}`);
      lines.push(`- **Gameplay Role:** ${c.gameplayRole || ""}`);
      if (c.trilogyArc) {
        lines.push(`- **Game 1 Arc:** ${c.trilogyArc.game1 || ""}`);
        lines.push(`- **Game 2 Arc:** ${c.trilogyArc.game2 || ""}`);
        lines.push(`- **Game 3 Arc:** ${c.trilogyArc.game3 || ""}`);
      }
      lines.push("");
    }

    lines.push("---", "", "## 2. Storybook & Beat Sheet", "");
    for (const b of sortedBeats) {
      const zone = zoneById[b.biomeId];
      lines.push(`### ${b.order}. ${b.title} (${b.game} — ${b.act})`);
      lines.push(`- **Setting:** ${zone ? zone.name : b.biomeId || "TBD"}`);
      lines.push("", b.summary || "", "");
      lines.push(`- **Emotional Turn:** ${b.emotionalTurn || ""}`);
      lines.push(`- **Gameplay Hook:** ${b.gameplayHook || ""}`);
      lines.push("");
    }

    lines.push("---", "", "## 3. World & Biomes", "");
    for (const z of sortedWorld) {
      lines.push(`### ${z.order}. ${z.name} — *${z.biomeType || ""}*`, "", z.summary || "", "");
      lines.push(`- **Sightlines:** ${z.sightlines || ""}`);
      lines.push(`- **Gameplay Focus:** ${z.gameplayFocus || ""}`);
      lines.push(`- **Residents & Threats:** ${z.residentsOrThreats || ""}`, "");
    }

    lines.push("---", "", "## 4. Lore & Creatures", "");
    for (const l of lore) {
      lines.push(`### ${l.title} (${l.category || ""})`, "", `*${l.summary || ""}*`, "", l.body || "", "");
    }

    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Forgotten_Testament_Storybook.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* ---------------- EVENT WIRING ---------------- */

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      jumpTo(btn.dataset.tab, null);
    });
  });

  document.querySelectorAll("[data-game-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.gameFilter = btn.dataset.gameFilter;
      document.querySelectorAll("[data-game-filter]").forEach((b) => b.classList.toggle("active", b === btn));
      renderAll();
    });
  });

  els.statusFilter.addEventListener("change", (e) => {
    state.statusFilter = e.target.value;
    renderAll();
  });

  els.searchInput.addEventListener("input", (e) => {
    state.search = e.target.value;
    renderBrowser();
  });

  if (els.btnExportMd) {
    els.btnExportMd.addEventListener("click", exportMarkdown);
  }

  document.body.addEventListener("click", (e) => {
    const selectEl = e.target.closest("[data-select]");
    if (selectEl) {
      const [tab, id] = selectEl.dataset.select.split(":");
      state.selectedId[tab] = id;
      state.showTurnaround = false;
      renderAll();
      return;
    }

    const jumpEl = e.target.closest("[data-jump]");
    if (jumpEl) {
      const [tab, id] = jumpEl.dataset.jump.split(":");
      jumpTo(tab, id);
      return;
    }

    const webNode = e.target.closest("[data-web-node]");
    if (webNode) {
      state.selectedId.relationships = webNode.dataset.webNode;
      renderAll();
      return;
    }

    const actionEl = e.target.closest("[data-action]");
    if (actionEl && actionEl.dataset.action === "toggle-turnaround") {
      state.showTurnaround = !state.showTurnaround;
      renderDetail();
    }
  });

  window.addEventListener("hashchange", () => {
    const hashTab = window.location.hash.replace(/^#/, "");
    if (VALID_TABS.has(hashTab) && hashTab !== state.activeTab) {
      jumpTo(hashTab, null, false);
    }
  });

  loadCodex();
})();
