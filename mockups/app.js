(function () {
  "use strict";

  /* ==================== UNIFIED 1.5PX INLINE SVG ICON SET ==================== */
  var ICONS = {
    star:
      '<svg class="star-svg" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">' +
      '<path d="M8 1.75l1.85 3.76 4.15.6-3 2.93.71 4.13L8 11.22l-3.71 1.95.71-4.13-3-2.93 4.15-.6L8 1.75Z"/>' +
      "</svg>",
    heartOutline:
      '<svg class="ui-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M8 13.4s-4.75-3.1-5.65-6.05a3.35 3.35 0 0 1 5.65-3.3 3.35 3.35 0 0 1 5.65 3.3C12.75 10.3 8 13.4 8 13.4Z"/>' +
      "</svg>",
    heartFilled:
      '<svg class="ui-icon" viewBox="0 0 16 16" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M8 13.4s-4.75-3.1-5.65-6.05a3.35 3.35 0 0 1 5.65-3.3 3.35 3.35 0 0 1 5.65 3.3C12.75 10.3 8 13.4 8 13.4Z"/>' +
      "</svg>",
    poll:
      '<svg class="ui-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3 13V8.5M8 13V3.5M13 13V6.5"/>' +
      "</svg>",
    inviteCard:
      '<svg class="ui-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="2" y="3.25" width="12" height="9.5" rx="1.75"/>' +
      '<path d="m2.75 4.5 5.25 4 5.25-4"/>' +
      "</svg>",
    check:
      '<svg class="ui-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3.5 8.25 6.5 11.25 12.5 5"/>' +
      "</svg>",
    dualRings:
      '<svg class="stationery-emblem" viewBox="0 0 28 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<circle cx="10.5" cy="12" r="7.25" stroke="currentColor" stroke-width="1.5" />' +
      '<circle cx="17.5" cy="12" r="7.25" stroke="var(--accent)" stroke-width="1.5" />' +
      '<circle cx="14" cy="12" r="1.6" fill="var(--accent)" />' +
      "</svg>",
    close:
      '<svg class="ui-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 4l8 8M12 4l-8 8"/>' +
      "</svg>",
    arrowRight:
      '<svg class="ui-icon chat-pick-arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M6 3.75 10.25 8 6 12.25"/>' +
      "</svg>",
    gmaps:
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M8 14s4.25-3.85 4.25-7.4a4.25 4.25 0 1 0-8.5 0C3.75 10.15 8 14 8 14Z"/>' +
      '<circle cx="8" cy="6.6" r="1.4"/>' +
      "</svg>",
    tiktok:
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M9.75 2.5v7.6a2.35 2.35 0 1 1-1.7-2.25M9.75 3.6c.7 1.35 1.9 2.15 3.25 2.25"/>' +
      "</svg>",
    ig:
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="2.5" y="2.5" width="11" height="11" rx="3"/>' +
      '<circle cx="8" cy="8" r="2.35"/>' +
      '<circle cx="11.15" cy="4.85" r="0.5" fill="currentColor"/>' +
      "</svg>",
    fb:
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M9.5 14V8.5h2.1l.4-2.4H9.5V4.8c0-.75.25-1.3 1.3-1.3H12V1.5h-1.8C7.9 1.5 7 2.85 7 4.7v1.4H5v2.4h2V14"/>' +
      "</svg>",
    xhs:
      '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3.5 3.25A1.25 1.25 0 0 1 4.75 2h6.5A1.25 1.25 0 0 1 12.5 3.25V14L8 11.4 3.5 14V3.25Z"/>' +
      "</svg>",
    pinTeacup:
      '<svg class="pin-culinary-icon is-matcha" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M3 6.25h7.5v3.25a3.5 3.5 0 0 1-3.5 3.5h-.5A3.5 3.5 0 0 1 3 9.5V6.25Z"/>' +
      '<path d="M10.5 7.25h1.25a1.5 1.5 0 0 1 0 3H10.5M5.5 3.75c0-.75.5-1.25 1.25-1.25M8 3.75c0-.75.5-1.25 1.25-1.25"/>' +
      "</svg>",
    pinBowl:
      '<svg class="pin-culinary-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M2.5 7.5h11a5.5 5.5 0 0 1-11 0Z"/>' +
      '<path d="M5.5 13.5h5M6 4.75V3M8.5 4.75V2.75M11 4.75V3"/>' +
      "</svg>",
    pinPasta:
      '<svg class="pin-culinary-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4.5 2.5v4a2 2 0 0 0 4 0v-4M6.5 2.5v11M11.5 2.5c1.25 1.5 1.25 4.5 0 6v5"/>' +
      "</svg>",
    pinTerrace:
      '<svg class="pin-culinary-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4.5 2.5h7l-.75 4.25a2.75 2.75 0 0 1-5.5 0L4.5 2.5Z"/>' +
      '<path d="M8 9.25v4.25M5.75 13.5h4.5"/>' +
      "</svg>"
  };

  /* ==================== DATA: SOCIAL SOURCES & AI PROVIDERS ==================== */
  var SOCIAL_APPS = [
    { id: "gmaps", name: "Google Maps", shortName: "Maps", enabled: true },
    { id: "tiktok", name: "TikTok", shortName: "TikTok", enabled: true },
    { id: "ig", name: "Instagram", shortName: "Instagram", enabled: true },
    { id: "fb", name: "Facebook", shortName: "Facebook", enabled: true },
    { id: "xhs", name: "Xiaohongshu", shortName: "XHS", enabled: true }
  ];

  var AI_PROVIDERS = [
    {
      id: "gemini",
      name: "Gemini",
      model: "Gemini 2.5 Flash",
      pillLabel: "Gemini 2.5",
      connected: true,
      authLabel: "Key · AIza••8f2K"
    },
    {
      id: "chatgpt",
      name: "ChatGPT",
      model: "GPT-4o",
      pillLabel: "ChatGPT 4o",
      connected: true,
      authLabel: "Key · sk-••41qP"
    },
    {
      id: "claude",
      name: "Claude",
      model: "Claude Sonnet",
      pillLabel: "Claude Sonnet",
      connected: true,
      authLabel: "Key · sk-ant••9m"
    },
    {
      id: "openrouter",
      name: "OpenRouter",
      model: "Multi-Model OAuth",
      pillLabel: "OpenRouter",
      connected: false,
      authLabel: "OAuth PKCE"
    }
  ];

  /* ==================== DATA: CURATED PLACES (REAL FOOD PHOTOGRAPHY) ==================== */
  var PLACES = [
    {
      id: "uji-cloud-matcha",
      name: "Uji Cloud Matcha House",
      shortName: "Uji Cloud",
      neighborhood: "Daikanyama",
      categoryType: "matcha",
      x: 35,
      y: 24,
      rating: "4.9",
      reviews: "2.1k",
      price: "$$",
      openTag: "$$ · Open",
      distance: "0.3 mi",
      walkTime: "5 min walk",
      photo: "images/foods/matcha.jpg",
      specialties: ["Ceremonial Matcha Tiramisu", "Hojicha Cream Latte", "Yuzu Financier"],
      quote: "Quiet cedar counters, sun-washed tables, and stone-milled Uji matcha worth crossing town for.",
      saved: true,
      socials: {
        gmaps: "4.9 (2.1k reviews)",
        xhs: "1.2k saves",
        tiktok: "310k views",
        ig: "1.5k reels",
        fb: "Local favorite"
      }
    },
    {
      id: "komorebi-ramen",
      name: "Komorebi Yuzu Ramen",
      shortName: "Komorebi",
      neighborhood: "Saigoyama Edge",
      categoryType: "dining",
      x: 22,
      y: 34,
      rating: "4.9",
      reviews: "1.4k",
      price: "$$",
      openTag: "Under $25 · Open",
      distance: "0.4 mi",
      walkTime: "6 min walk",
      photo: "images/foods/ramen.jpg",
      specialties: ["Yuzu Shio Ramen", "Smoked Ajitama", "Crisp Gyoza"],
      quote: "Clear golden broth brightened with fresh yuzu peel; calm counter seating with little wait before seven.",
      saved: true,
      socials: {
        gmaps: "4.9 (1.4k reviews)",
        xhs: "980 saves",
        tiktok: "Viral yuzu broth",
        ig: "620 posts",
        fb: "Noodle club pick"
      }
    },
    {
      id: "kissa-udon",
      name: "Kissa & Silk Truffle Udon",
      shortName: "Kissa Silk",
      neighborhood: "Nakameguro",
      categoryType: "dining",
      x: 68,
      y: 28,
      rating: "4.8",
      reviews: "940",
      price: "$$",
      openTag: "$$ · Open",
      distance: "0.5 mi",
      walkTime: "7 min walk",
      photo: "images/foods/ramen.jpg",
      specialties: ["Creamy Truffle Udon", "Chili Sesame Broth", "Cold Brew Oolong"],
      quote: "Silky house-cut noodles bridging creamy comfort and subtle chili heat along the canal.",
      saved: false,
      socials: {
        gmaps: "4.8 (940 reviews)",
        xhs: "860 saves",
        tiktok: "Viral truffle udon",
        ig: "780 reels",
        fb: "Top 10 date spot"
      }
    },
    {
      id: "basil-burrata",
      name: "Siam & Nonna Kitchen",
      shortName: "Siam & Nonna",
      neighborhood: "Meguro Canal",
      categoryType: "dining",
      x: 64,
      y: 55,
      rating: "4.8",
      reviews: "780",
      price: "$$",
      openTag: "Midpoint · Open",
      distance: "0.2 mi",
      walkTime: "3 min walk",
      photo: "images/foods/pasta.jpg",
      specialties: ["Tom Yum Vodka Rigatoni", "Basil Burrata", "Charred Pad Kra Pao"],
      quote: "Resolves the spicy Thai versus handmade pasta debate effortlessly on a warm linen terrace.",
      saved: false,
      socials: {
        gmaps: "4.8 (780 reviews)",
        xhs: "690 saves",
        tiktok: "Thai-Italian hit",
        ig: "540 posts",
        fb: "Group favorite"
      }
    },
    {
      id: "sakura-rooftop",
      name: "Atelier Lantern Bistro",
      shortName: "Lantern",
      neighborhood: "Ebisu Hills",
      categoryType: "dining",
      x: 82,
      y: 41,
      rating: "4.9",
      reviews: "1.1k",
      price: "$$$",
      openTag: "$$$ · Until 11pm",
      distance: "0.7 mi",
      walkTime: "10 min walk",
      photo: "images/foods/bistro.jpg",
      specialties: ["Miso Brown-Butter Steak", "Cacio e Pepe", "White Peach Spritz"],
      quote: "Warm amber candlelight overlooking the trees; unhurried pacing built for lingering conversations.",
      saved: false,
      socials: {
        gmaps: "4.9 (1.1k reviews)",
        xhs: "1.6k saves",
        tiktok: "Sunset terrace",
        ig: "2.1k tags",
        fb: "Anniversary pick"
      }
    },
    {
      id: "fluffy-cloud-brunch",
      name: "Courtyard Souffle & Tea",
      shortName: "Courtyard",
      neighborhood: "Daikanyama",
      categoryType: "matcha",
      x: 26,
      y: 46,
      rating: "4.8",
      reviews: "1.3k",
      price: "$$",
      openTag: "Brunch · Open",
      distance: "0.5 mi",
      walkTime: "8 min walk",
      photo: "images/foods/matcha.jpg",
      specialties: ["Ricotta Souffle Stack", "Smoked Trout Brioche", "Matcha Oat Flat White"],
      quote: "Morning light streams into a leafy brick courtyard; generous corner tables for unhurried weekends.",
      saved: false,
      socials: {
        gmaps: "4.8 (1.3k reviews)",
        xhs: "1.1k saves",
        tiktok: "520k views",
        ig: "1.9k posts",
        fb: "Weekend staple"
      }
    },
    {
      id: "midnight-boba-bao",
      name: "Nocturne Noodles & Tea",
      shortName: "Nocturne",
      neighborhood: "Ebisu Gardens",
      categoryType: "dining",
      x: 74,
      y: 57,
      rating: "4.7",
      reviews: "890",
      price: "$",
      openTag: "Open until 1:30am",
      distance: "0.6 mi",
      walkTime: "9 min walk",
      photo: "images/foods/bistro.jpg",
      specialties: ["Roasted Oolong Milk Tea", "Crispy Pork Bao", "Scallion Oil Noodles"],
      quote: "A reliable late-night refuge with warm stoneware bowls and freshly steeped roasted oolong.",
      saved: false,
      socials: {
        gmaps: "4.7 (890 reviews)",
        xhs: "740 saves",
        tiktok: "Late-night run",
        ig: "410 reels",
        fb: "After-hours pick"
      }
    }
  ];

  /* ==================== DATA: SHARED PLANS / THREADS ==================== */
  var THREADS = [
    {
      id: "friday-matcha-ramen",
      title: "Friday Matcha & Ramen",
      time: "Now",
      queryPill: "Daikanyama & Nakameguro · Matcha & Ramen",
      visiblePlaceIds: ["uji-cloud-matcha", "komorebi-ramen", "kissa-udon", "basil-burrata"],
      selectedPlaceId: "uji-cloud-matcha",
      messages: [
        {
          role: "user",
          text: "Find a cozy ramen spot under $25 and an acclaimed Xiaohongshu matcha cafe near our midpoint."
        },
        {
          role: "assistant",
          text: "Cross-referenced Google Maps, Xiaohongshu, TikTok, Instagram, and Facebook around Daikanyama and Nakameguro. These three spots sit within a seven-minute walk of your midpoint:",
          placeIds: ["uji-cloud-matcha", "komorebi-ramen", "kissa-udon"]
        }
      ]
    },
    {
      id: "brunch-besties",
      title: "Sunday Courtyard Brunch",
      time: "Yesterday",
      queryPill: "Daikanyama · Sunlit Brunch & Tea",
      visiblePlaceIds: ["fluffy-cloud-brunch", "uji-cloud-matcha", "basil-burrata"],
      selectedPlaceId: "fluffy-cloud-brunch",
      messages: [
        {
          role: "user",
          text: "Sunlit brunch with calm seating and good matcha for four friends."
        },
        {
          role: "assistant",
          text: "Filtered for bright natural light, verified weekend hours, and high Instagram and Xiaohongshu bookmark rates:",
          placeIds: ["fluffy-cloud-brunch", "uji-cloud-matcha"]
        }
      ]
    },
    {
      id: "late-night-cravings",
      title: "Late-Night Noodles & Tea",
      time: "Tue",
      queryPill: "Ebisu & Saigoyama · Open Late",
      visiblePlaceIds: ["midnight-boba-bao", "komorebi-ramen", "kissa-udon"],
      selectedPlaceId: "midnight-boba-bao",
      messages: [
        {
          role: "user",
          text: "Warm, comforting food and tea still open after 11pm near us."
        },
        {
          role: "assistant",
          text: "Verified late-night kitchen hours via Google Maps and recent diner check-ins:",
          placeIds: ["midnight-boba-bao", "komorebi-ramen"]
        }
      ]
    },
    {
      id: "anniversary-rooftop",
      title: "Anniversary Bistro Night",
      time: "Sun",
      queryPill: "Ebisu Hills · Candlelit Bistro",
      visiblePlaceIds: ["sakura-rooftop", "basil-burrata", "kissa-udon"],
      selectedPlaceId: "sakura-rooftop",
      messages: [
        {
          role: "user",
          text: "Intimate candlelit dinner with handmade pasta or bistro plates for our anniversary."
        },
        {
          role: "assistant",
          text: "Selected for warm ambiance, strong reservation reviews, and quiet table spacing:",
          placeIds: ["sakura-rooftop", "basil-burrata"]
        }
      ]
    }
  ];

  /* ==================== APP STATE ==================== */
  var state = {
    theme: "patisserie",
    view: "desktop",
    activeThreadId: THREADS[0].id,
    activeProviderId: "gemini",
    savedOnly: false,
    isThinking: false,
    thinkingLabel: null,
    iosTab: "place",
    iosSheetState: "half",
    pollVotes: {},
    bouncingIds: [],
    partnerJoined: false,
    partnerName: "Maya",
    allowGuestAi: true,
    dateInvite: {
      placeId: "uji-cloud-matcha",
      guest: "Maya",
      date: "2026-12-18",
      time: "19:30",
      vibe: "Dinner & canal walk",
      note: "Thought we could unwind by the canal and walk over for stone-milled matcha afterward.",
      rsvpStatus: null
    }
  };

  /* ==================== HELPERS ==================== */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getActiveThread() {
    for (var i = 0; i < THREADS.length; i++) {
      if (THREADS[i].id === state.activeThreadId) return THREADS[i];
    }
    return THREADS[0];
  }

  function getPlaceById(id) {
    for (var i = 0; i < PLACES.length; i++) {
      if (PLACES[i].id === id) return PLACES[i];
    }
    return PLACES[0];
  }

  function getActiveProvider() {
    for (var i = 0; i < AI_PROVIDERS.length; i++) {
      if (AI_PROVIDERS[i].id === state.activeProviderId) return AI_PROVIDERS[i];
    }
    return AI_PROVIDERS[0];
  }

  function getEnabledSocials() {
    return SOCIAL_APPS.filter(function (s) {
      return s.enabled;
    });
  }

  function getSavedPlaces() {
    return PLACES.filter(function (p) {
      return p.saved;
    });
  }

  var toastTimer = null;
  function showToast(msg) {
    var toast = document.getElementById("cuteToast");
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.hidden = true;
    }, 2400);
  }

  /* ==================== RENDERING ==================== */
  function renderHeaderStatus() {
    var provider = getActiveProvider();
    var headerLabel = document.getElementById("headerProviderLabel");
    if (headerLabel) headerLabel.textContent = provider.name;

    var desktopModelName = document.getElementById("desktopModelName");
    if (desktopModelName) desktopModelName.textContent = provider.pillLabel;

    var iosModelTag = document.getElementById("iosModelTag");
    if (iosModelTag) iosModelTag.textContent = provider.name;

    var enabledCount = getEnabledSocials().length;
    var activeSourcesBadge = document.getElementById("activeSourcesBadge");
    if (activeSourcesBadge) {
      activeSourcesBadge.textContent = enabledCount + (enabledCount === 1 ? " source" : " sources");
    }
  }

  function renderPresence() {
    var html = state.partnerJoined
      ? '<span class="monogram-stack" aria-hidden="true">' +
        '  <span class="monogram-ring">Y</span>' +
        '  <span class="monogram-ring is-guest">' + escapeHtml(state.partnerName.charAt(0).toUpperCase()) + "</span>" +
        "</span>" +
        '<span class="presence-text">' +
        '  <span class="presence-live-dot" aria-hidden="true"></span>' +
        "  <span>" + escapeHtml(state.partnerName) + " is viewing</span>" +
        "</span>"
      : '<span class="monogram-stack" aria-hidden="true">' +
        '  <span class="monogram-ring">Y</span>' +
        "</span>" +
        '<span class="presence-text">Just you · Invite your person</span>';

    ["desktopPresenceBar", "iosPresenceBar"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = html;
    });
  }

  function renderSavedCounts() {
    var count = getSavedPlaces().length;
    var savedCountLabel = document.getElementById("savedCountLabel");
    if (savedCountLabel) savedCountLabel.textContent = String(count);

    var iosSavedCount = document.getElementById("iosSavedCount");
    if (iosSavedCount) {
      iosSavedCount.textContent = count + " Saved Together";
    }
  }

  function renderThreads() {
    ["threadList", "iosThreadList"].forEach(function (elId) {
      var container = document.getElementById(elId);
      if (!container) return;
      container.innerHTML = THREADS.map(function (t) {
        var lastMsg = t.messages[t.messages.length - 1];
        var preview = lastMsg ? lastMsg.text : "Start a dining plan";
        var isActive = t.id === state.activeThreadId;
        return (
          '<button type="button" class="thread-item' + (isActive ? " is-active" : "") + '" data-thread-id="' + escapeHtml(t.id) + '">' +
          '  <div class="thread-top">' +
          '    <span class="thread-title">' + escapeHtml(t.title) + "</span>" +
          '    <span class="thread-time tabular">' + escapeHtml(t.time) + "</span>" +
          "  </div>" +
          '  <div class="thread-preview">' + escapeHtml(preview) + "</div>" +
          '  <div class="thread-foot tabular">' + t.visiblePlaceIds.length + " mapped places</div>" +
          "</button>"
        );
      }).join("");
    });
  }

  function renderMapPins() {
    var thread = getActiveThread();
    var visibleSet = {};
    thread.visiblePlaceIds.forEach(function (id) {
      visibleSet[id] = true;
    });

    var placesToShow = PLACES.filter(function (p) {
      if (state.savedOnly && !p.saved) return false;
      return !!visibleSet[p.id] || state.savedOnly;
    });

    var mapQueryPill = document.getElementById("mapQueryPill");
    if (mapQueryPill) {
      mapQueryPill.textContent = state.savedOnly
        ? "Saved Together (" + placesToShow.length + ")"
        : thread.queryPill;
    }

    var iosSearchLabel = document.getElementById("iosSearchLabel");
    if (iosSearchLabel) {
      iosSearchLabel.textContent = thread.title;
    }

    // Explicit non-overlapping coordinates for the compact iOS map window (clear of Midpoint at 50%, 28%, You/Me at 12%/88% 28.5%, and 50% sheet)
    var IOS_PIN_COORDS = {
      "uji-cloud-matcha": { x: 28, y: 22 },
      "kissa-udon": { x: 74, y: 22 },
      "komorebi-ramen": { x: 22, y: 41 },
      "sakura-rooftop": { x: 79, y: 42 },
      "fluffy-cloud-brunch": { x: 24, y: 47 },
      "basil-burrata": { x: 48, y: 46 },
      "midnight-boba-bao": { x: 78, y: 47 }
    };

    ["desktopMapPins", "iosMapPins"].forEach(function (layerId) {
      var layer = document.getElementById(layerId);
      if (!layer) return;
      var isIos = layerId === "iosMapPins";

      layer.innerHTML = placesToShow
        .map(function (p) {
          var isSelected = p.id === thread.selectedPlaceId;
          var isBouncing = state.bouncingIds.indexOf(p.id) !== -1;
          var classes = "map-pin";
          if (isSelected) classes += " is-selected";
          if (isBouncing) classes += " is-bouncing";

          var iosPos = IOS_PIN_COORDS[p.id];
          var pinX = isIos && iosPos ? iosPos.x : p.x;
          var pinY = isIos && iosPos ? iosPos.y : p.y;
          var pinIcon =
            p.categoryType === "matcha"
              ? ICONS.pinTeacup
              : p.id === "basil-burrata"
                ? ICONS.pinPasta
                : p.id === "sakura-rooftop"
                  ? ICONS.pinTerrace
                  : ICONS.pinBowl;
          var labelText = isSelected ? p.rating + " · " + p.shortName : p.rating;

          return (
            '<button type="button" class="' + classes + '" data-place-id="' + escapeHtml(p.id) + '" style="left:' + pinX + "%; top:" + pinY + '%;" aria-label="' + escapeHtml(p.name) + ", rated " + escapeHtml(p.rating) + '">' +
            '  <span class="pin-capsule tabular">' +
            pinIcon +
            "    <span>" + escapeHtml(labelText) + "</span>" +
            "  </span>" +
            '  <span class="pin-pointer" aria-hidden="true"></span>' +
            "</button>"
          );
        })
        .join("");
    });
  }

  function buildSocialProofHtml(place, maxItems) {
    var enabled = getEnabledSocials();
    if (enabled.length === 0) {
      return '<span class="social-chip">All social sources paused in Settings</span>';
    }
    var list = maxItems ? enabled.slice(0, maxItems) : enabled;
    return list
      .map(function (app) {
        var snippet = place.socials[app.id];
        if (!snippet) return "";
        return (
          '<span class="social-chip is-' + app.id + '">' +
          (ICONS[app.id] || "") +
          "  <strong>" + escapeHtml(app.shortName) + "</strong>" +
          '  <span class="tabular">' + escapeHtml(snippet) + "</span>" +
          "</span>"
        );
      })
      .join("");
  }

  function renderPlaceCards() {
    var thread = getActiveThread();
    var place = getPlaceById(thread.selectedPlaceId);
    if (!place) return;

    var saveIcon = place.saved ? ICONS.heartFilled : ICONS.heartOutline;
    var saveLabel = place.saved ? "Saved Together" : "Save Together";

    // Desktop Floating Place Detail Card
    var desktopCard = document.getElementById("desktopPlaceCard");
    if (desktopCard) {
      desktopCard.hidden = false;
      desktopCard.innerHTML =
        '<div class="place-photo-frame">' +
        '  <img class="place-photo-img" src="' + escapeHtml(place.photo) + '" alt="' + escapeHtml(place.name) + '" />' +
        '  <span class="photo-tag tabular">' + escapeHtml(place.openTag) + "</span>" +
        "</div>" +
        '<div class="place-content">' +
        '  <div class="place-header-row">' +
        '    <h3 class="place-title">' + escapeHtml(place.name) + "</h3>" +
        '    <button type="button" class="icon-close-btn" id="closeDesktopCardBtn" aria-label="Close place card">' + ICONS.close + "</button>" +
        "  </div>" +
        '  <div class="place-meta-line tabular">' +
        '    <span class="rating-cluster">' + ICONS.star + " " + escapeHtml(place.rating) + " (" + escapeHtml(place.reviews) + ")</span>" +
        '    <span class="sep-dot">·</span>' +
        "    <span>" + escapeHtml(place.price) + "</span>" +
        '    <span class="sep-dot">·</span>' +
        "    <span>" + escapeHtml(place.distance) + " (" + escapeHtml(place.walkTime) + ")</span>" +
        '    <span class="sep-dot">·</span>' +
        "    <span>" + escapeHtml(place.neighborhood) + "</span>" +
        "  </div>" +
        '  <div class="social-proof-list">' + buildSocialProofHtml(place, 5) + "</div>" +
        '  <div class="dishes-row">' +
        '    <span class="dishes-label">Known for</span>' +
        place.specialties
          .map(function (sp) {
            return '<span class="dish-pill">' + escapeHtml(sp) + "</span>";
          })
          .join("") +
        "  </div>" +
        '  <p class="editorial-quote">"' + escapeHtml(place.quote) + '"</p>' +
        '  <div class="place-cta-row">' +
        '    <button type="button" class="cta-btn' + (place.saved ? " is-saved" : "") + '" data-action="toggle-save" data-place-id="' + escapeHtml(place.id) + '">' +
        saveIcon +
        "      <span>" + saveLabel + "</span>" +
        "    </button>" +
        '    <button type="button" class="cta-btn cta-invite" data-action="open-date-invite" data-place-id="' + escapeHtml(place.id) + '">' +
        ICONS.inviteCard +
        "      <span>Send Date Invite</span>" +
        "    </button>" +
        '    <button type="button" class="cta-btn cta-ghost" data-action="share-poll" data-place-id="' + escapeHtml(place.id) + '">' +
        ICONS.poll +
        "      <span>Share Poll</span>" +
        "    </button>" +
        "  </div>" +
        "</div>";
    }

    // iOS Bottom Sheet Place Card (clean compact layout so CTAs stay 100% unclipped in half state)
    var iosCard = document.getElementById("iosPlaceCardBody");
    if (iosCard) {
      var iosSaveLabel = place.saved ? "Saved" : "Save";
      iosCard.innerHTML =
        '<div class="ios-place-top">' +
        '  <img class="ios-place-thumb" src="' + escapeHtml(place.photo) + '" alt="' + escapeHtml(place.name) + '" />' +
        '  <div class="ios-place-heading">' +
        '    <h3 class="place-title">' + escapeHtml(place.name) + "</h3>" +
        '    <div class="place-meta-line tabular">' +
        '      <span class="rating-cluster">' + ICONS.star + " " + escapeHtml(place.rating) + " (" + escapeHtml(place.reviews) + ")</span>" +
        '      <span class="sep-dot">·</span>' +
        "      <span>" + escapeHtml(place.price) + "</span>" +
        '      <span class="sep-dot">·</span>' +
        "      <span>" + escapeHtml(place.walkTime) + "</span>" +
        "    </div>" +
        '    <div class="place-meta-line">' + escapeHtml(place.neighborhood) + " · " + escapeHtml(place.specialties[0]) + "</div>" +
        "  </div>" +
        "</div>" +
        '<div class="social-proof-list">' + buildSocialProofHtml(place, 3) + "</div>" +
        '<p class="editorial-quote">"' + escapeHtml(place.quote) + '"</p>' +
        '<div class="place-cta-row">' +
        '  <button type="button" class="cta-btn' + (place.saved ? " is-saved" : "") + '" data-action="toggle-save" data-place-id="' + escapeHtml(place.id) + '">' +
        saveIcon +
        "    <span>" + iosSaveLabel + "</span>" +
        "  </button>" +
        '  <button type="button" class="cta-btn cta-invite" data-action="open-date-invite" data-place-id="' + escapeHtml(place.id) + '">' +
        ICONS.inviteCard +
        "    <span>Date Invite</span>" +
        "  </button>" +
        '  <button type="button" class="cta-btn cta-ghost" data-action="share-poll" data-place-id="' + escapeHtml(place.id) + '">' +
        ICONS.poll +
        "    <span>Poll</span>" +
        "  </button>" +
        "</div>";
    }
  }

  function renderChats() {
    var thread = getActiveThread();
    var provider = getActiveProvider();

    var html = thread.messages
      .map(function (msg) {
        if (msg.role === "user") {
          return (
            '<div class="msg-block is-user">' +
            '  <div class="msg-bubble">' + escapeHtml(msg.text) + "</div>" +
            "</div>"
          );
        }

        if (msg.role === "guest") {
          var gName = msg.author || state.partnerName;
          return (
            '<div class="msg-block is-guest">' +
            '  <div class="msg-guest-head">' +
            '    <span class="msg-guest-avatar">' + escapeHtml(gName.charAt(0).toUpperCase()) + "</span>" +
            "    <span>" + escapeHtml(gName) + " · Partner</span>" +
            "  </div>" +
            '  <div class="msg-bubble">' + escapeHtml(msg.text) + "</div>" +
            "</div>"
          );
        }

        if (msg.role === "confirmation") {
          return (
            '<div class="msg-block is-confirmation">' +
            '  <div class="confirm-chat-card">' +
            '    <div class="confirm-chat-kicker">' + ICONS.check + " <span>Accepted · Added to Our Dates</span></div>" +
            '    <div class="confirm-chat-title">' + escapeHtml(msg.venueName) + "</div>" +
            '    <div class="confirm-chat-meta tabular">' + escapeHtml(msg.metaLine) + "</div>" +
            "  </div>" +
            "</div>"
          );
        }

        var picksHtml = "";
        if (msg.placeIds && msg.placeIds.length) {
          picksHtml =
            '<div class="chat-picks">' +
            msg.placeIds
              .map(function (pid) {
                var p = getPlaceById(pid);
                return (
                  '<button type="button" class="chat-pick-card" data-place-id="' + escapeHtml(p.id) + '">' +
                  '  <img class="chat-pick-thumb" src="' + escapeHtml(p.photo) + '" alt="' + escapeHtml(p.name) + '" />' +
                  '  <div class="chat-pick-info">' +
                  '    <div class="chat-pick-name">' + escapeHtml(p.name) + "</div>" +
                  '    <div class="chat-pick-meta tabular">' + escapeHtml(p.rating) + " · " + escapeHtml(p.price) + " · " + escapeHtml(p.walkTime) + "</div>" +
                  "  </div>" +
                  ICONS.arrowRight +
                  "</button>"
                );
              })
              .join("") +
            "</div>";
        }

        return (
          '<div class="msg-block is-assistant">' +
          '  <span class="msg-author">You &amp; Me · ' + escapeHtml(provider.name) + "</span>" +
          '  <div class="msg-bubble">' + escapeHtml(msg.text) + "</div>" +
          picksHtml +
          "</div>"
        );
      })
      .join("");

    if (state.isThinking) {
      var thinkText = state.thinkingLabel || ("Cross-referencing " + getEnabledSocials().length + " connected sources...");
      html +=
        '<div class="msg-block is-assistant">' +
        '  <span class="msg-author">You &amp; Me · ' + escapeHtml(provider.name) + "</span>" +
        '  <div class="typing-row">' +
        '    <span class="typing-dots"><span></span><span></span><span></span></span>' +
        "    <span>" + escapeHtml(thinkText) + "</span>" +
        "  </div>" +
        "</div>";
    }

    ["desktopChatMessages", "iosChatMessages"].forEach(function (cid) {
      var box = document.getElementById(cid);
      if (!box) return;
      box.innerHTML = html;
      box.scrollTop = box.scrollHeight;
    });
  }

  function renderModelDropdown() {
    var dd = document.getElementById("modelDropdown");
    if (!dd) return;
    dd.innerHTML = AI_PROVIDERS.map(function (p) {
      var active = p.id === state.activeProviderId;
      return (
        '<button type="button" class="model-option' + (active ? " is-active" : "") + '" data-provider-id="' + p.id + '">' +
        "  <span>" + escapeHtml(p.name) + "</span>" +
        '  <span class="model-option-status">' + (active ? "Active" : p.connected ? "Ready" : "Connect") + "</span>" +
        "</button>"
      );
    }).join("");
  }

  function renderSettingsModal() {
    var socialGrid = document.getElementById("socialSettingsGrid");
    if (socialGrid) {
      socialGrid.innerHTML = SOCIAL_APPS.map(function (app) {
        return (
          '<div class="social-card">' +
          '  <div class="social-card-left">' +
          '    <span class="social-icon-box">' + (ICONS[app.id] || "") + "</span>" +
          "    <div>" +
          '      <div class="social-card-name">' + escapeHtml(app.name) + "</div>" +
          '      <div class="social-card-state">' + (app.enabled ? "Active on cards" : "Hidden") + "</div>" +
          "    </div>" +
          "  </div>" +
          '  <label class="toggle-switch" aria-label="Toggle ' + escapeHtml(app.name) + '">' +
          '    <input type="checkbox" data-social-toggle="' + app.id + '"' + (app.enabled ? " checked" : "") + " />" +
          '    <span class="toggle-track"></span>' +
          "  </label>" +
          "</div>"
        );
      }).join("");
    }

    var aiGrid = document.getElementById("aiSettingsGrid");
    if (aiGrid) {
      aiGrid.innerHTML = AI_PROVIDERS.map(function (p) {
        var isActive = p.id === state.activeProviderId;
        return (
          '<div class="ai-card' + (isActive ? " is-active" : "") + '">' +
          '  <div class="ai-card-top">' +
          "    <div>" +
          '      <div class="ai-name">' + escapeHtml(p.name) + "</div>" +
          '      <div class="ai-model-sub">' + escapeHtml(p.model) + "</div>" +
          "    </div>" +
          '    <label class="toggle-switch" aria-label="Connect ' + escapeHtml(p.name) + '">' +
          '      <input type="checkbox" data-ai-connect="' + p.id + '"' + (p.connected ? " checked" : "") + " />" +
          '      <span class="toggle-track"></span>' +
          "    </label>" +
          "  </div>" +
          '  <div class="ai-card-foot">' +
          '    <span class="cred-pill">' + (p.connected ? escapeHtml(p.authLabel) : "Disconnected") + "</span>" +
          '    <button type="button" class="select-ai-btn' + (isActive ? " is-active" : "") + '" data-ai-select="' + p.id + '"' + (!p.connected ? " disabled" : "") + ">" +
          (isActive ? "Active" : "Use") +
          "    </button>" +
          "  </div>" +
          "</div>"
        );
      }).join("");
    }
  }

  function renderAll() {
    renderHeaderStatus();
    renderPresence();
    renderSavedCounts();
    renderThreads();
    renderMapPins();
    renderPlaceCards();
    renderChats();
    renderModelDropdown();
  }

  /* ==================== PROMPT MATCHING ==================== */
  function matchPlacesForPrompt(rawPrompt) {
    var q = rawPrompt.toLowerCase();

    if (q.indexOf("thai") !== -1 || q.indexOf("pasta") !== -1 || q.indexOf("mix") !== -1 || q.indexOf("midpoint") !== -1) {
      return {
        placeIds: ["basil-burrata", "kissa-udon", "sakura-rooftop"],
        replyText: "Blended both cravings near your shared midpoint. Siam & Nonna pairs Tom Yum Vodka Rigatoni with classic handmade pasta, and Kissa & Silk bridges creamy and spicy broths:",
        queryPill: "Midpoint Blend · Spicy Thai & Pasta"
      };
    }
    if (q.indexOf("matcha") !== -1 || q.indexOf("xiaohongshu") !== -1 || q.indexOf("xhs") !== -1 || q.indexOf("cafe") !== -1) {
      return {
        placeIds: ["uji-cloud-matcha", "fluffy-cloud-brunch", "midnight-boba-bao"],
        replyText: "Ranked by Xiaohongshu saves, Instagram reels, and verified Google Maps ratings. Uji Cloud Matcha House leads with 1.2k saves:",
        queryPill: "Daikanyama · Xiaohongshu Matcha Cafes"
      };
    }
    if (q.indexOf("ramen") !== -1 || q.indexOf("25") !== -1 || q.indexOf("noodle") !== -1 || q.indexOf("udon") !== -1) {
      return {
        placeIds: ["komorebi-ramen", "kissa-udon", "midnight-boba-bao"],
        replyText: "Selected warm, well-reviewed noodle spots under $25 within a brief walk of your midpoint:",
        queryPill: "Saigoyama & Nakameguro · Ramen under $25"
      };
    }
    if (q.indexOf("rooftop") !== -1 || q.indexOf("bistro") !== -1 || q.indexOf("candle") !== -1 || q.indexOf("romantic") !== -1) {
      return {
        placeIds: ["sakura-rooftop", "basil-burrata", "kissa-udon"],
        replyText: "Prioritized candlelit rooms, quiet acoustics, and high evening ratings across your connected sources:",
        queryPill: "Ebisu Hills · Candlelit Bistro"
      };
    }
    if (q.indexOf("brunch") !== -1 || q.indexOf("morning") !== -1) {
      return {
        placeIds: ["fluffy-cloud-brunch", "uji-cloud-matcha"],
        replyText: "Bright courtyard seating with verified morning hours and strong photo tags:",
        queryPill: "Daikanyama · Courtyard Brunch"
      };
    }
    if (q.indexOf("http") !== -1 || q.indexOf("tiktok") !== -1 || q.indexOf("instagram") !== -1) {
      return {
        placeIds: ["kissa-udon", "uji-cloud-matcha", "sakura-rooftop"],
        replyText: "Matched your shared link to verified Google Maps listings and surfaced two comparable spots nearby:",
        queryPill: "Imported Social Link · Shortlist"
      };
    }
    return {
      placeIds: ["uji-cloud-matcha", "komorebi-ramen", "basil-burrata"],
      replyText: "Here are three high-confidence places around your midpoint, cross-checked across your active social feeds:",
      queryPill: "Midpoint Shortlist · " + rawPrompt.slice(0, 24)
    };
  }

  function sendPrompt(rawText) {
    var text = rawText.trim();
    if (!text || state.isThinking) return;

    var thread = getActiveThread();
    state.savedOnly = false;
    var savedBtn = document.getElementById("toggleSavedOnlyBtn");
    if (savedBtn) savedBtn.classList.remove("is-active");

    thread.messages.push({ role: "user", text: text });
    thread.time = "Now";
    state.isThinking = true;
    state.thinkingLabel = null;

    renderThreads();
    renderChats();

    setTimeout(function () {
      var result = matchPlacesForPrompt(text);
      thread.visiblePlaceIds = result.placeIds.slice();
      thread.selectedPlaceId = result.placeIds[0];
      thread.queryPill = result.queryPill;
      thread.messages.push({
        role: "assistant",
        text: result.replyText,
        placeIds: result.placeIds
      });

      state.isThinking = false;
      state.bouncingIds = result.placeIds.slice();

      renderAll();
      setTimeout(function () {
        state.bouncingIds = [];
      }, 650);
    }, 720);
  }

  /* ==================== ACTIONS ==================== */
  function focusPlace(placeId, switchIosToCard) {
    var thread = getActiveThread();
    if (thread.visiblePlaceIds.indexOf(placeId) === -1) {
      thread.visiblePlaceIds.push(placeId);
    }
    thread.selectedPlaceId = placeId;
    state.bouncingIds = [placeId];

    if (switchIosToCard && state.view === "mobile") {
      setIosTab("place");
      if (state.iosSheetState === "peek") setIosSheetState("half");
    }

    renderMapPins();
    renderPlaceCards();
    setTimeout(function () {
      state.bouncingIds = [];
    }, 650);
  }

  function toggleSavePlace(placeId) {
    var place = getPlaceById(placeId);
    place.saved = !place.saved;
    renderSavedCounts();
    renderPlaceCards();
    renderMapPins();
    renderSavedListBox();
    showToast(place.saved ? "Saved " + place.name + " to your shared list." : "Removed from saved places.");
  }

  function renderSavedListBox() {
    var box = document.getElementById("savedListItems");
    if (!box) return;
    var saved = getSavedPlaces();
    if (saved.length === 0) {
      box.innerHTML = '<p class="mixer-hint">No spots saved yet. Tap Save Together on any place card.</p>';
      return;
    }
    box.innerHTML = saved
      .map(function (p) {
        return (
          '<button type="button" class="saved-row" data-place-id="' + escapeHtml(p.id) + '">' +
          '  <span class="saved-row-name">' + escapeHtml(p.name) + "</span>" +
          '  <span class="saved-row-meta tabular">' + escapeHtml(p.rating) + " · " + escapeHtml(p.price) + "</span>" +
          "</button>"
        );
      })
      .join("");
  }

  function openPollModal(placeId) {
    var place = getPlaceById(placeId);
    if (!state.pollVotes[placeId]) {
      state.pollVotes[placeId] = { me: "yes", you: null };
    }
    var modal = document.getElementById("pollModal");
    var sub = document.getElementById("pollPlaceSubtitle");
    if (sub) {
      sub.textContent = place.name + " · " + place.price + " · " + place.walkTime;
    }
    renderPollBody(placeId);
    if (modal) modal.hidden = false;
  }

  function renderPollBody(placeId) {
    var body = document.getElementById("pollBody");
    if (!body) return;
    var votes = state.pollVotes[placeId] || { me: null, you: null };
    var isMatch = votes.me === "yes" && votes.you === "yes";

    body.innerHTML =
      '<div class="poll-row">' +
      '  <span class="poll-voter">Person A (You)</span>' +
      '  <div class="poll-actions">' +
      '    <button type="button" class="vote-btn' + (votes.me === "yes" ? " is-selected" : "") + '" data-poll-place="' + escapeHtml(placeId) + '" data-voter="me" data-vote="yes">Yes</button>' +
      '    <button type="button" class="vote-btn' + (votes.me === "pass" ? " is-selected" : "") + '" data-poll-place="' + escapeHtml(placeId) + '" data-voter="me" data-vote="pass">Pass</button>' +
      "  </div>" +
      "</div>" +
      '<div class="poll-row">' +
      '  <span class="poll-voter">Person B (Partner / Friend)</span>' +
      '  <div class="poll-actions">' +
      '    <button type="button" class="vote-btn' + (votes.you === "yes" ? " is-selected" : "") + '" data-poll-place="' + escapeHtml(placeId) + '" data-voter="you" data-vote="yes">Yes</button>' +
      '    <button type="button" class="vote-btn' + (votes.you === "pass" ? " is-selected" : "") + '" data-poll-place="' + escapeHtml(placeId) + '" data-voter="you" data-vote="pass">Pass</button>' +
      "  </div>" +
      "</div>" +
      (isMatch
        ? '<div class="poll-status-banner">Mutual match confirmed. Ready to book.</div>'
        : '<p class="mixer-hint">Select Yes for both people to preview a mutual match.</p>') +
      '<button type="button" class="primary-btn" id="copyPollLinkBtn">Copy Shareable Poll Link</button>';
  }

  /* ==================== INVITE TO TABLE & EDITORIAL DATE INVITE ==================== */
  function copyTextSafe(text, toastMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(function () {});
    }
    showToast(toastMsg);
  }

  function simulatePartnerJoining() {
    var modal = document.getElementById("inviteTableModal");
    if (modal) modal.hidden = true;

    state.partnerJoined = true;
    var thread = getActiveThread();
    state.savedOnly = false;
    var savedBtn = document.getElementById("toggleSavedOnlyBtn");
    if (savedBtn) savedBtn.classList.remove("is-active");

    thread.messages.push({
      role: "guest",
      author: state.partnerName,
      text: "Could we do somewhere cozy near the canal with matcha after?"
    });
    thread.time = "Now";
    state.isThinking = true;
    state.thinkingLabel = "Cross-referencing for You & " + state.partnerName + "...";

    renderPresence();
    renderThreads();
    renderChats();
    showToast(state.partnerName + " joined your table.");

    if (state.view === "mobile") {
      setIosTab("chat");
      if (state.iosSheetState === "peek") setIosSheetState("half");
    }

    setTimeout(function () {
      var picks = ["basil-burrata", "uji-cloud-matcha", "kissa-udon"];
      thread.visiblePlaceIds = picks.slice();
      thread.selectedPlaceId = "basil-burrata";
      thread.queryPill = "You & " + state.partnerName + " · Canal Dinner & Matcha";
      thread.messages.push({
        role: "assistant",
        text: "Paired a cozy canal-side table with stone-milled Uji matcha steps away for you and " + state.partnerName + ":",
        placeIds: picks
      });
      state.isThinking = false;
      state.thinkingLabel = null;
      state.bouncingIds = picks.slice();
      renderAll();
      setTimeout(function () {
        state.bouncingIds = [];
      }, 650);
    }, 680);
  }

  function formatInviteDate(isoDate) {
    if (!isoDate || isoDate.indexOf("-") === -1) return "Fri, Dec 18, 2026";
    var parts = isoDate.split("-");
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10) - 1;
    var d = parseInt(parts[2], 10);
    var dt = new Date(y, m, d);
    if (isNaN(dt.getTime())) return isoDate;
    var days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    var months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return days[dt.getDay()] + ", " + months[dt.getMonth()] + " " + d + ", " + y;
  }

  function formatInviteTime(hhmm) {
    if (!hhmm || hhmm.indexOf(":") === -1) return "7:30 PM";
    var parts = hhmm.split(":");
    var h = parseInt(parts[0], 10);
    var min = parts[1] || "00";
    if (isNaN(h)) return hhmm;
    var suffix = h >= 12 ? "PM" : "AM";
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    return h12 + ":" + min + " " + suffix;
  }

  function openDateInviteModal(placeId) {
    var place = getPlaceById(placeId || getActiveThread().selectedPlaceId);
    state.dateInvite.placeId = place.id;
    state.dateInvite.rsvpStatus = null;

    var venueSelect = document.getElementById("inviteVenueSelect");
    if (venueSelect) {
      venueSelect.innerHTML = PLACES.map(function (p) {
        return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.name) + " · " + escapeHtml(p.neighborhood) + "</option>";
      }).join("");
      venueSelect.value = place.id;
    }

    var guestInput = document.getElementById("inviteGuestInput");
    if (guestInput) guestInput.value = state.dateInvite.guest;
    var dateInput = document.getElementById("inviteDateInput");
    if (dateInput) dateInput.value = state.dateInvite.date;
    var timeInput = document.getElementById("inviteTimeInput");
    if (timeInput) timeInput.value = state.dateInvite.time;
    var noteInput = document.getElementById("inviteNoteInput");
    if (noteInput) noteInput.value = state.dateInvite.note;

    document.querySelectorAll("#inviteVibePills [data-vibe]").forEach(function (pill) {
      pill.classList.toggle("is-active", pill.getAttribute("data-vibe") === state.dateInvite.vibe);
    });

    renderDateInvitePreview();
    var modal = document.getElementById("dateInviteModal");
    if (modal) modal.hidden = false;
  }

  function renderDateInvitePreview() {
    var container = document.getElementById("dateInvitePreview");
    if (!container) return;
    var di = state.dateInvite;
    var place = getPlaceById(di.placeId);
    var guestLabel = di.guest.trim() || "You";
    var noteText = di.note.trim() || "Looking forward to catching up over a warm table.";
    var formattedDate = formatInviteDate(di.date);
    var formattedTime = formatInviteTime(di.time);

    var footerBlock = "";
    if (di.rsvpStatus === "accepted") {
      footerBlock =
        '<div class="stationery-stamp">' +
        '  <span class="stamp-left">' + ICONS.check + "<span>Accepted · Added to Our Dates</span></span>" +
        '  <span class="tabular">' + escapeHtml(formattedTime) + "</span>" +
        "</div>";
    } else if (di.rsvpStatus === "reschedule") {
      footerBlock =
        '<div class="stationery-stamp is-reschedule">' +
        '  <span class="stamp-left"><span>New time suggested · Notify host</span></span>' +
        '  <button type="button" class="secondary-pill-btn" data-invite-rsvp="accept">Accept Instead</button>' +
        "</div>";
    } else {
      footerBlock =
        '<div class="stationery-rsvp-row">' +
        '  <button type="button" class="primary-btn" data-invite-rsvp="accept">Count me in</button>' +
        '  <button type="button" class="secondary-pill-btn" data-invite-rsvp="reschedule">Suggest another time</button>' +
        "</div>";
    }

    container.innerHTML =
      '<div class="stationery-inner-frame">' +
      '  <span class="stationery-notch-left" aria-hidden="true"></span>' +
      '  <span class="stationery-notch-right" aria-hidden="true"></span>' +
      '  <div class="stationery-ribbon">' +
      '    <span class="stationery-ribbon-text">A Little Date For Two</span>' +
      '    <span class="stationery-ribbon-vibe">' + escapeHtml(di.vibe) + "</span>" +
      "  </div>" +
      '  <div class="stationery-photo-wrap">' +
      '    <img class="stationery-photo" src="' + escapeHtml(place.photo) + '" alt="' + escapeHtml(place.name) + '" />' +
      "  </div>" +
      '  <div class="stationery-body">' +
      '    <div class="stationery-title-row">' +
      '      <div class="stationery-heading">' +
      '        <h3 class="stationery-venue">' + escapeHtml(place.name) + "</h3>" +
      '        <div class="stationery-for">Invitation for ' + escapeHtml(guestLabel) + "</div>" +
      "      </div>" +
      '      <div class="wax-seal-badge' + (di.rsvpStatus === "accepted" ? " is-accepted" : "") + '" title="Keepsake wax seal">' +
      '        <img class="wax-seal-img" src="images/date-seal.png" alt="You and Me wax seal" />' +
      "      </div>" +
      "    </div>" +
      '    <div class="stationery-meta-grid tabular">' +
      '      <div class="stationery-meta-item">' +
      '        <span class="stationery-meta-label">Date</span>' +
      '        <span class="stationery-meta-val">' + escapeHtml(formattedDate) + "</span>" +
      "      </div>" +
      '      <div class="stationery-meta-item">' +
      '        <span class="stationery-meta-label">Time</span>' +
      '        <span class="stationery-meta-val">' + escapeHtml(formattedTime) + "</span>" +
      "      </div>" +
      '      <div class="stationery-meta-item">' +
      '        <span class="stationery-meta-label">Neighborhood</span>' +
      '        <span class="stationery-meta-val">' + escapeHtml(place.neighborhood) + "</span>" +
      "      </div>" +
      '      <div class="stationery-meta-item">' +
      '        <span class="stationery-meta-label">Halfway Walk</span>' +
      '        <span class="stationery-meta-val">' + escapeHtml(place.walkTime) + " · " + escapeHtml(place.price) + "</span>" +
      "      </div>" +
      "    </div>" +
      '    <p class="stationery-note">"' + escapeHtml(noteText) + '"</p>' +
      footerBlock +
      "  </div>" +
      "</div>";
  }

  function handleDateInviteRsvp(action) {
    var di = state.dateInvite;
    var place = getPlaceById(di.placeId);
    if (action === "accept") {
      if (di.rsvpStatus === "accepted") return;
      di.rsvpStatus = "accepted";
      renderDateInvitePreview();

      var thread = getActiveThread();
      var guestLabel = di.guest.trim() || "Maya";
      var metaLine =
        guestLabel +
        " · " +
        formatInviteDate(di.date) +
        " · " +
        formatInviteTime(di.time) +
        " · " +
        place.neighborhood;
      thread.messages.push({
        role: "confirmation",
        venueName: place.name,
        metaLine: metaLine,
        text: "Accepted Table for Two at " + place.name
      });
      thread.time = "Now";
      renderThreads();
      renderChats();
      showToast("Accepted and added to Our Dates.");
    } else if (action === "reschedule") {
      di.rsvpStatus = "reschedule";
      renderDateInvitePreview();
      showToast("Marked to suggest another time.");
    }
  }

  function buildIcsTimestamp(dateStr, timeStr, addHours) {
    var dParts = (dateStr || "2026-12-18").split("-");
    var tParts = (timeStr || "19:30").split(":");
    var y = parseInt(dParts[0], 10) || 2026;
    var m = (parseInt(dParts[1], 10) || 12) - 1;
    var d = parseInt(dParts[2], 10) || 18;
    var h = parseInt(tParts[0], 10) || 19;
    var min = parseInt(tParts[1], 10) || 30;
    var dt = new Date(y, m, d, h + (addHours || 0), min, 0);
    function pad(n) {
      return n < 10 ? "0" + n : String(n);
    }
    return (
      dt.getFullYear() +
      pad(dt.getMonth() + 1) +
      pad(dt.getDate()) +
      "T" +
      pad(dt.getHours()) +
      pad(dt.getMinutes()) +
      "00"
    );
  }

  function escapeIcsText(str) {
    return String(str || "")
      .replace(/\\/g, "\\\\")
      .replace(/;/g, "\\;")
      .replace(/,/g, "\\,")
      .replace(/\r?\n/g, "\\n");
  }

  function downloadDateInviteIcs() {
    var di = state.dateInvite;
    var place = getPlaceById(di.placeId);
    var guestLabel = di.guest.trim() || "Maya";
    var dtStart = buildIcsTimestamp(di.date, di.time, 0);
    var dtEnd = buildIcsTimestamp(di.date, di.time, 2);
    var uid = "youandme-" + place.id + "-" + Date.now() + "@youandme.app";

    var icsLines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//You & Me//Date Invite//EN",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      "UID:" + uid,
      "DTSTAMP:" + dtStart + "Z",
      "DTSTART:" + dtStart,
      "DTEND:" + dtEnd,
      "SUMMARY:" + escapeIcsText("Table for Two: " + place.name + " with " + guestLabel),
      "LOCATION:" + escapeIcsText(place.name + ", " + place.neighborhood),
      "DESCRIPTION:" + escapeIcsText(di.vibe + " — " + (di.note || "")),
      "END:VEVENT",
      "END:VCALENDAR"
    ];

    var blob = new Blob([icsLines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "you-and-me-" + place.id + ".ics";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    showToast("Calendar invite (.ics) downloaded.");
  }

  function createNewPlan() {
    var newId = "plan-" + Date.now();
    THREADS.unshift({
      id: newId,
      title: "Untitled Evening Plan",
      time: "Now",
      queryPill: "Daikanyama & Nakameguro · Midpoint",
      visiblePlaceIds: ["uji-cloud-matcha", "komorebi-ramen", "basil-burrata"],
      selectedPlaceId: "basil-burrata",
      messages: [
        {
          role: "assistant",
          text: "Started a fresh shared plan around your midpoint. Ask for a cuisine, budget, or enable Craving Mixer on the left to blend two preferences.",
          placeIds: ["basil-burrata", "uji-cloud-matcha"]
        }
      ]
    });
    state.activeThreadId = newId;
    renderAll();
    closeIosDrawer();
    showToast("Created a new shared plan.");
  }

  function setTheme(themeKey) {
    state.theme = themeKey;
    document.documentElement.setAttribute("data-theme", themeKey);
    document.querySelectorAll("[data-theme-target]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-theme-target") === themeKey);
    });
  }

  function setView(viewKey) {
    state.view = viewKey;
    document.documentElement.setAttribute("data-view", viewKey);
    document.querySelectorAll("[data-view-target]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-view-target") === viewKey);
    });
    var desktopLayout = document.getElementById("desktopLayout");
    var mobileStage = document.getElementById("mobileStage");
    if (desktopLayout) desktopLayout.hidden = viewKey !== "desktop";
    if (mobileStage) mobileStage.hidden = viewKey !== "mobile";
  }

  function setIosTab(tabKey) {
    state.iosTab = tabKey;
    document.querySelectorAll("[data-ios-tab]").forEach(function (btn) {
      btn.classList.toggle("is-active", btn.getAttribute("data-ios-tab") === tabKey);
    });
    var placePane = document.getElementById("iosPlacePane");
    var chatPane = document.getElementById("iosChatPane");
    if (placePane) placePane.hidden = tabKey !== "place";
    if (chatPane) chatPane.hidden = tabKey !== "chat";
  }

  function setIosSheetState(nextState) {
    state.iosSheetState = nextState;
    var sheet = document.getElementById("iosBottomSheet");
    var label = document.getElementById("iosExpandLabel");
    if (sheet) sheet.setAttribute("data-sheet-state", nextState);
    if (label) {
      label.textContent = nextState === "full" ? "Collapse" : nextState === "half" ? "Expand" : "Open";
    }
  }

  function openIosDrawer() {
    var drawer = document.getElementById("iosHistoryDrawer");
    var backdrop = document.getElementById("iosDrawerBackdrop");
    if (drawer) drawer.classList.add("is-open");
    if (backdrop) backdrop.hidden = false;
  }

  function closeIosDrawer() {
    var drawer = document.getElementById("iosHistoryDrawer");
    var backdrop = document.getElementById("iosDrawerBackdrop");
    if (drawer) drawer.classList.remove("is-open");
    if (backdrop) backdrop.hidden = true;
  }

  /* ==================== EVENTS ==================== */
  function initEvents() {
    document.querySelectorAll("[data-theme-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setTheme(btn.getAttribute("data-theme-target"));
      });
    });

    document.querySelectorAll("[data-view-target]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setView(btn.getAttribute("data-view-target"));
      });
    });

    document.getElementById("newChatBtn").addEventListener("click", createNewPlan);
    document.getElementById("iosNewChatBtn").addEventListener("click", createNewPlan);

    var mixerToggle = document.getElementById("mixerToggle");
    var mixerBody = document.getElementById("mixerBody");
    mixerToggle.addEventListener("change", function () {
      mixerBody.hidden = !mixerToggle.checked;
    });

    document.getElementById("mixerRunBtn").addEventListener("click", function () {
      var a = document.getElementById("mixerPersonA").value.trim() || "Spicy Thai";
      var b = document.getElementById("mixerPersonB").value.trim() || "Handmade Pasta";
      sendPrompt("Mix cravings: " + a + " and " + b + " near our midpoint");
    });

    document.getElementById("savedSpotsBtn").addEventListener("click", function () {
      var box = document.getElementById("savedListBox");
      renderSavedListBox();
      box.hidden = !box.hidden;
    });
    document.getElementById("closeSavedListBtn").addEventListener("click", function () {
      document.getElementById("savedListBox").hidden = true;
    });

    document.getElementById("recenterMapBtn").addEventListener("click", function () {
      var canvas = document.getElementById("desktopMapCanvas");
      canvas.style.transform = "scale(1.02)";
      setTimeout(function () {
        canvas.style.transform = "scale(1)";
      }, 280);
      showToast("Centered on shared midpoint.");
    });

    document.getElementById("toggleSavedOnlyBtn").addEventListener("click", function (e) {
      state.savedOnly = !state.savedOnly;
      e.currentTarget.classList.toggle("is-active", state.savedOnly);
      renderMapPins();
    });

    // Model Popover
    var modelPill = document.getElementById("desktopModelPill");
    var modelDropdown = document.getElementById("modelDropdown");
    modelPill.addEventListener("click", function (e) {
      e.stopPropagation();
      var opening = modelDropdown.hidden;
      modelDropdown.hidden = !opening;
      modelPill.setAttribute("aria-expanded", String(opening));
    });

    modelDropdown.addEventListener("click", function (e) {
      var opt = e.target.closest("[data-provider-id]");
      if (!opt) return;
      var pid = opt.getAttribute("data-provider-id");
      var provider = AI_PROVIDERS.filter(function (p) {
        return p.id === pid;
      })[0];
      if (provider && !provider.connected) {
        provider.connected = true;
        showToast("Connected " + provider.name + ".");
      }
      state.activeProviderId = pid;
      modelDropdown.hidden = true;
      modelPill.setAttribute("aria-expanded", "false");
      renderAll();
      renderSettingsModal();
    });

    document.addEventListener("click", function () {
      if (modelDropdown && !modelDropdown.hidden) {
        modelDropdown.hidden = true;
        modelPill.setAttribute("aria-expanded", "false");
      }
    });

    // Chat Forms
    document.getElementById("desktopChatForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = document.getElementById("desktopChatInput");
      if (!input.value.trim()) return;
      var val = input.value;
      input.value = "";
      sendPrompt(val);
    });

    document.getElementById("iosChatForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var input = document.getElementById("iosChatInput");
      if (!input.value.trim()) return;
      var val = input.value;
      input.value = "";
      sendPrompt(val);
    });

    document.querySelectorAll("[data-prompt]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        sendPrompt(chip.getAttribute("data-prompt"));
      });
    });

    // Delegated Clicks
    document.addEventListener("click", function (e) {
      var threadBtn = e.target.closest("[data-thread-id]");
      if (threadBtn) {
        state.activeThreadId = threadBtn.getAttribute("data-thread-id");
        renderAll();
        closeIosDrawer();
        return;
      }

      var closeCardBtn = e.target.closest("#closeDesktopCardBtn");
      if (closeCardBtn) {
        document.getElementById("desktopPlaceCard").hidden = true;
        return;
      }

      var actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        var act = actionBtn.getAttribute("data-action");
        var targetPlace = actionBtn.getAttribute("data-place-id");
        if (act === "toggle-save") {
          toggleSavePlace(targetPlace);
        } else if (act === "open-date-invite") {
          openDateInviteModal(targetPlace);
        } else if (act === "share-poll") {
          openPollModal(targetPlace);
        }
        return;
      }

      var rsvpBtn = e.target.closest("[data-invite-rsvp]");
      if (rsvpBtn) {
        handleDateInviteRsvp(rsvpBtn.getAttribute("data-invite-rsvp"));
        return;
      }

      var placeTrigger = e.target.closest("[data-place-id]");
      if (placeTrigger) {
        var pid = placeTrigger.getAttribute("data-place-id");
        focusPlace(pid, true);
        var savedBox = document.getElementById("savedListBox");
        if (savedBox && !savedBox.hidden && placeTrigger.classList.contains("saved-row")) {
          savedBox.hidden = true;
        }
        return;
      }

      var pollBtn = e.target.closest("[data-poll-place]");
      if (pollBtn) {
        var pId = pollBtn.getAttribute("data-poll-place");
        var voter = pollBtn.getAttribute("data-voter");
        var vote = pollBtn.getAttribute("data-vote");
        if (!state.pollVotes[pId]) state.pollVotes[pId] = { me: null, you: null };
        state.pollVotes[pId][voter] = vote;
        renderPollBody(pId);
        return;
      }

      if (e.target.id === "copyPollLinkBtn") {
        showToast("Shareable poll link copied.");
        document.getElementById("pollModal").hidden = true;
        return;
      }

      var aiSelectBtn = e.target.closest("[data-ai-select]");
      if (aiSelectBtn) {
        state.activeProviderId = aiSelectBtn.getAttribute("data-ai-select");
        renderSettingsModal();
        renderAll();
      }
    });

    // Settings Modal
    var settingsModal = document.getElementById("settingsModal");
    function openSettings() {
      renderSettingsModal();
      settingsModal.hidden = false;
    }
    function closeSettings() {
      settingsModal.hidden = true;
    }

    document.getElementById("openSettingsBtn").addEventListener("click", openSettings);
    document.getElementById("iosSettingsBtn").addEventListener("click", openSettings);
    document.getElementById("closeSettingsBtn").addEventListener("click", closeSettings);
    document.getElementById("saveSettingsDoneBtn").addEventListener("click", closeSettings);
    settingsModal.addEventListener("click", function (e) {
      if (e.target === settingsModal) closeSettings();
    });

    settingsModal.addEventListener("change", function (e) {
      var socialId = e.target.getAttribute("data-social-toggle");
      if (socialId) {
        SOCIAL_APPS.forEach(function (app) {
          if (app.id === socialId) app.enabled = e.target.checked;
        });
        renderSettingsModal();
        renderHeaderStatus();
        renderPlaceCards();
        return;
      }

      var aiConnectId = e.target.getAttribute("data-ai-connect");
      if (aiConnectId) {
        AI_PROVIDERS.forEach(function (p) {
          if (p.id === aiConnectId) p.connected = e.target.checked;
        });
        var active = getActiveProvider();
        if (!active.connected) {
          var firstConnected = AI_PROVIDERS.filter(function (p) {
            return p.connected;
          })[0];
          if (firstConnected) state.activeProviderId = firstConnected.id;
        }
        renderSettingsModal();
        renderAll();
      }
    });

    // Poll Modal
    var pollModal = document.getElementById("pollModal");
    document.getElementById("closePollBtn").addEventListener("click", function () {
      pollModal.hidden = true;
    });
    pollModal.addEventListener("click", function (e) {
      if (e.target === pollModal) pollModal.hidden = true;
    });

    // Invite to Table Modal
    var inviteTableModal = document.getElementById("inviteTableModal");
    function openInviteTable() {
      var aiToggle = document.getElementById("allowGuestAiToggle");
      if (aiToggle) aiToggle.checked = state.allowGuestAi;
      inviteTableModal.hidden = false;
    }
    function closeInviteTable() {
      inviteTableModal.hidden = true;
    }
    document.getElementById("openInviteTableBtn").addEventListener("click", openInviteTable);
    document.getElementById("iosInviteTableBtn").addEventListener("click", openInviteTable);
    document.getElementById("closeInviteTableBtn").addEventListener("click", closeInviteTable);
    inviteTableModal.addEventListener("click", function (e) {
      if (e.target === inviteTableModal) closeInviteTable();
    });
    document.getElementById("copyTableLinkBtn").addEventListener("click", function () {
      copyTextSafe("https://youandme.app/table/nakameguro-8k2m", "Private table link copied.");
    });
    document.getElementById("copyTableCodeBtn").addEventListener("click", function () {
      copyTextSafe("YNM-482", "Table code YNM-482 copied.");
    });
    document.getElementById("allowGuestAiToggle").addEventListener("change", function (e) {
      state.allowGuestAi = e.target.checked;
      showToast(state.allowGuestAi ? "Guests can prompt Concierge." : "Guest AI prompting paused.");
    });
    document.getElementById("simulatePartnerBtn").addEventListener("click", simulatePartnerJoining);

    // Editorial Date Invite Modal
    var dateInviteModal = document.getElementById("dateInviteModal");
    function closeDateInvite() {
      dateInviteModal.hidden = true;
    }
    document.getElementById("closeDateInviteBtn").addEventListener("click", closeDateInvite);
    dateInviteModal.addEventListener("click", function (e) {
      if (e.target === dateInviteModal) closeDateInvite();
    });

    document.getElementById("inviteVenueSelect").addEventListener("change", function (e) {
      state.dateInvite.placeId = e.target.value;
      state.dateInvite.rsvpStatus = null;
      renderDateInvitePreview();
    });
    document.getElementById("inviteGuestInput").addEventListener("input", function (e) {
      state.dateInvite.guest = e.target.value;
      renderDateInvitePreview();
    });
    document.getElementById("inviteDateInput").addEventListener("change", function (e) {
      state.dateInvite.date = e.target.value;
      renderDateInvitePreview();
    });
    document.getElementById("inviteTimeInput").addEventListener("change", function (e) {
      state.dateInvite.time = e.target.value;
      renderDateInvitePreview();
    });
    document.getElementById("inviteNoteInput").addEventListener("input", function (e) {
      state.dateInvite.note = e.target.value;
      renderDateInvitePreview();
    });

    document.querySelectorAll("#inviteVibePills [data-vibe]").forEach(function (pill) {
      pill.addEventListener("click", function () {
        state.dateInvite.vibe = pill.getAttribute("data-vibe");
        document.querySelectorAll("#inviteVibePills [data-vibe]").forEach(function (p) {
          p.classList.toggle("is-active", p === pill);
        });
        renderDateInvitePreview();
      });
    });

    document.getElementById("copyDateInviteLinkBtn").addEventListener("click", function () {
      var slug = state.dateInvite.placeId + "-" + (state.dateInvite.date || "date").replace(/-/g, "");
      copyTextSafe("https://youandme.app/invite/" + slug, "Date invite link copied.");
    });
    document.getElementById("downloadIcsBtn").addEventListener("click", downloadDateInviteIcs);

    // iOS Mobile Interactions
    document.getElementById("iosHistoryBtn").addEventListener("click", openIosDrawer);
    document.getElementById("iosCloseDrawerBtn").addEventListener("click", closeIosDrawer);
    document.getElementById("iosDrawerBackdrop").addEventListener("click", closeIosDrawer);

    document.getElementById("iosSearchFocusBtn").addEventListener("click", function () {
      setIosTab("chat");
      setIosSheetState("full");
      var iosInput = document.getElementById("iosChatInput");
      if (iosInput) iosInput.focus();
    });

    document.querySelectorAll("[data-ios-tab]").forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        setIosTab(tabBtn.getAttribute("data-ios-tab"));
        if (state.iosSheetState === "peek") setIosSheetState("half");
      });
    });

    function cycleSheetState() {
      var next = state.iosSheetState === "half" ? "full" : state.iosSheetState === "full" ? "peek" : "half";
      setIosSheetState(next);
    }
    document.getElementById("iosSheetToggleBtn").addEventListener("click", cycleSheetState);
    document.getElementById("iosExpandLabel").addEventListener("click", cycleSheetState);
  }

  /* ==================== BOOT ==================== */
  renderAll();
  initEvents();
})();
