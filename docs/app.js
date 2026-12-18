(() => {
  "use strict";

  const REPO_OWNER = "mr-duyms";
  const REPO_NAME = "Project-Forgotten-Testament";
  const ISSUE_BASE = `https://github.com/${REPO_OWNER}/${REPO_NAME}/issues/new`;

  const PLATES = {
    hero: {
      src: "assets/hero_portrait.png",
      alt: "Hero — The Mute Stoic Older Brother concept art",
      title: "Hero — The Mute Stoic Older Brother",
      quote: "[Silent] Adjusts Sidekick's crooked bronze rim with two fingers, gives a single calm nod, and steps toward the cliff edge.",
    },
    sidekick: {
      src: "assets/sidekick_portrait.png",
      alt: "Sidekick — Loyal Watcher inside Wayfinder-Lantern concept art",
      title: "Sidekick — Loyal Watcher in Wayfinder-Lantern",
      quote: "\"I walked the cloud-battlements of the firmament, and now I have wooden knees and a dish-rag scarf. Stop nodding like that—we are NOT jumping over lava!\"",
    },
    "hero-sheet": {
      src: "assets/hero_turnaround.jpg",
      alt: "Hero full 4-view turnaround sheet",
      title: "Hero — Full Production Turnaround Sheet",
      quote: "Lean 5-head sunlit Firstborn silhouette: swept elfin ears, terracotta tunic, hammered-bronze back harness ring, and open-toed strapped leather sandals.",
    },
    "sidekick-sheet": {
      src: "assets/sidekick_turnaround.jpg",
      alt: "Sidekick full 4-view turnaround sheet",
      title: "Sidekick — Wayfinder-Lantern Turnaround Sheet",
      quote: "Carved alabaster ceramic & hammered bronze housing a swirling turquoise-gold celestial core, knotted deep-teal scarf, and carved cedarwood limbs.",
    },
  };

  // Lightbox & Mobile Menu State
  const menuToggle = document.getElementById("menu-toggle");
  const mobileDrawer = document.getElementById("mobile-drawer");
  const navBackdrop = document.getElementById("nav-backdrop");
  const lightbox = document.getElementById("lightbox");
  let mobileMenuOpen = false;

  function syncBodyScrollLock() {
    const lbOpen = lightbox ? lightbox.classList.contains("open") : false;
    document.body.style.overflow = mobileMenuOpen || lbOpen ? "hidden" : "";
  }

  function setMobileMenuOpen(open, { returnFocus = false } = {}) {
    if (!menuToggle || !mobileDrawer) return;
    mobileMenuOpen = Boolean(open);
    mobileDrawer.classList.toggle("open", mobileMenuOpen);
    menuToggle.classList.toggle("is-open", mobileMenuOpen);
    menuToggle.setAttribute("aria-expanded", String(mobileMenuOpen));
    menuToggle.setAttribute(
      "aria-label",
      mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"
    );
    if (navBackdrop) {
      navBackdrop.hidden = !mobileMenuOpen;
    }
    syncBodyScrollLock();
    if (!mobileMenuOpen && returnFocus) {
      menuToggle.focus();
    }
  }

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener("click", () => {
      setMobileMenuOpen(!mobileMenuOpen);
    });
    if (navBackdrop) {
      navBackdrop.addEventListener("click", () => setMobileMenuOpen(false));
    }
    mobileDrawer.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setMobileMenuOpen(false));
    });
    const desktopMq = window.matchMedia("(min-width: 861px)");
    const handleDesktopChange = (e) => {
      if (e.matches && mobileMenuOpen) {
        setMobileMenuOpen(false);
      }
    };
    if (desktopMq.addEventListener) {
      desktopMq.addEventListener("change", handleDesktopChange);
    } else if (desktopMq.addListener) {
      desktopMq.addListener(handleDesktopChange);
    }
  }

  // Character Plate Switcher
  const plateTabs = document.querySelectorAll(".plate-tab");
  const plateImg = document.getElementById("plate-img");
  const plateTitle = document.getElementById("plate-title");
  const plateQuote = document.getElementById("plate-quote");
  const plateStage = document.getElementById("plate-stage");
  let currentPlate = "hero";

  plateTabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.plate;
      if (!PLATES[key]) return;
      currentPlate = key;
      plateTabs.forEach((b) => b.classList.toggle("active", b === btn));
      plateImg.src = PLATES[key].src;
      plateImg.alt = PLATES[key].alt;
      plateTitle.textContent = PLATES[key].title;
      plateQuote.textContent = PLATES[key].quote;
    });
  });

  // Lightbox
  const lightboxImg = document.getElementById("lightbox-img");
  const lightboxTitle = document.getElementById("lightbox-title");
  const lightboxClose = document.getElementById("lightbox-close");

  function openLightbox(src, title) {
    lightboxImg.src = src;
    lightboxImg.alt = title;
    lightboxTitle.textContent = title;
    lightbox.classList.add("open");
    syncBodyScrollLock();
  }

  function closeLightbox() {
    lightbox.classList.remove("open");
    lightboxImg.src = "";
    syncBodyScrollLock();
  }

  if (plateStage) {
    plateStage.addEventListener("click", () => {
      const p = PLATES[currentPlate];
      openLightbox(p.src, p.title);
    });
  }

  const worldMapImg = document.getElementById("world-map-img");
  const zoomMapBtn = document.getElementById("zoom-map-btn");
  if (worldMapImg) {
    worldMapImg.addEventListener("click", () => openLightbox(worldMapImg.src, "First-Age Overworld Cartography (17 Regions)"));
  }
  if (zoomMapBtn && worldMapImg) {
    zoomMapBtn.addEventListener("click", () => openLightbox(worldMapImg.src, "First-Age Overworld Cartography (17 Regions)"));
  }

  document.querySelectorAll("[data-lightbox-src]").forEach((el) => {
    el.addEventListener("click", () => openLightbox(el.dataset.lightboxSrc, el.dataset.lightboxTitle || "Screenshot"));
  });

  if (lightboxClose) lightboxClose.addEventListener("click", closeLightbox);
  if (lightbox) {
    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (lightbox && lightbox.classList.contains("open")) {
      closeLightbox();
    } else if (mobileMenuOpen) {
      setMobileMenuOpen(false, { returnFocus: true });
    }
  });

  // Load Codex JSON Data for World Atlas & Live Counts
  async function loadCodexHighlights() {
    try {
      const [chars, beats, world, lore, meta] = await Promise.all([
        fetch("./codex/data/characters.json").then((r) => r.json()),
        fetch("./codex/data/story_beats.json").then((r) => r.json()),
        fetch("./codex/data/world.json").then((r) => r.json()),
        fetch("./codex/data/lore.json").then((r) => r.json()),
        fetch("./codex/data/meta.json").then((r) => r.json()),
      ]);

      const totalEntries = chars.length + beats.length + world.length + lore.length;
      const statCodex = document.getElementById("stat-codex");
      if (statCodex) statCodex.textContent = `${totalEntries} Entries`;

      const setCount = (id, label) => {
        const el = document.getElementById(id);
        if (el) el.textContent = label;
      };
      setCount("kb-count-characters", `${chars.length} Profiles`);
      setCount("kb-count-beats", `${beats.length} Beats`);
      setCount("kb-count-world", `${world.length} Story Zones`);
      setCount("kb-count-lore", `${lore.length} Entries`);
      setCount("kb-count-threads", `${(meta.openQuestions || []).length} Open Threads`);

      const sortedWorld = [...world].sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
      renderBiomeSelector(sortedWorld);
    } catch (err) {
      console.warn("Could not load Codex JSON highlights:", err);
    }
  }

  function renderBiomeSelector(zones) {
    const pillsEl = document.getElementById("biome-pills");
    if (!pillsEl || !zones.length) return;

    const selectZone = (zone) => {
      document.getElementById("biome-type").textContent = zone.biomeType || "";
      document.getElementById("biome-name").textContent = zone.name || "";
      document.getElementById("biome-summary").textContent = zone.summary || "";
      document.getElementById("biome-sightlines").textContent = zone.sightlines || "";
      document.getElementById("biome-gameplay").textContent = zone.gameplayFocus || "";
      document.getElementById("biome-residents").textContent = zone.residentsOrThreats || "";

      pillsEl.querySelectorAll(".biome-pill").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.zoneId === zone.id);
      });
    };

    pillsEl.innerHTML = "";
    zones.forEach((z, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "biome-pill" + (idx === 0 ? " active" : "");
      btn.dataset.zoneId = z.id;
      btn.textContent = z.name;
      btn.addEventListener("click", () => selectZone(z));
      pillsEl.appendChild(btn);
    });
    selectZone(zones[0]);
  }

  // Live Playtest Waitlist Counter via GitHub Issues API
  async function loadWaitlistCount() {
    const statEl = document.getElementById("stat-waitlist");
    if (!statEl) return;
    try {
      const res = await fetch(
        `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/issues?labels=playtest-waitlist&state=all&per_page=100`
      );
      if (!res.ok) return;
      const issues = await res.json();
      if (Array.isArray(issues)) {
        const count = issues.length;
        statEl.textContent = count > 0 ? `${count} Registered` : "Open Now";
      }
    } catch {
      // Keep graceful default
    }
  }

  // Waitlist Form -> Pre-filled GitHub Issue URL
  const waitlistForm = document.getElementById("waitlist-form");
  if (waitlistForm) {
    waitlistForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const platform = document.getElementById("wl-platform").value;
      const controller = document.getElementById("wl-controller").value;
      const gpu = document.getElementById("wl-gpu").value;
      const handle = document.getElementById("wl-handle").value.trim();
      const favorites = document.getElementById("wl-favorites").value.trim();
      const focuses = Array.from(document.querySelectorAll('input[name="wl-focus"]:checked')).map((i) => i.value);
      const wantAlerts = document.getElementById("wl-launch-alert").checked;

      const title = `[Playtest Waitlist] ${platform} — ${controller}`;
      const lines = [
        `### Playtester Application`,
        `- **Platform / OS:** ${platform}`,
        `- **Preferred Input:** ${controller}`,
        `- **GPU / Hardware Tier:** ${gpu}`,
        favorites ? `- **Favorite 3D Platformers:** ${favorites}` : null,
        focuses.length ? `- **Testing Focus:** ${focuses.join(", ")}` : null,
        `- **Steam / Demo / Kickstarter Alerts:** ${wantAlerts ? "Yes, notify me" : "Playtest only"}`,
        handle ? `- **Optional Handle:** ${handle}` : null,
      ].filter(Boolean);

      const url = new URL(ISSUE_BASE);
      url.searchParams.set("template", "playtest_waitlist.yml");
      url.searchParams.set("title", title);
      url.searchParams.set("body", lines.join("\n"));
      window.open(url.toString(), "_blank", "noopener");
    });
  }

  loadCodexHighlights();
  loadWaitlistCount();
})();
