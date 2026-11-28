(function () {
  var state = {
    token: localStorage.getItem("campustrace_token") || "",
    user: null,
    zones: [],
    items: [],
    matches: [],
    claims: [],
    stats: { openLost: 0, openFound: 0, smartMatches: 0, returned: 0, pendingClaims: 0, byZone: {} },
    activeTab: "feed",
    selectedZoneId: "library",
    filters: {
      type: "all",
      category: "all",
      zone: "all",
      status: "all",
      sort: "newest",
      q: "",
      matchFocus: ""
    },
    reportType: "lost",
    pinX: 250,
    pinY: 215,
    uploadedImageData: "",
    authMode: "login",
    activeQrClaim: null
  };

  var CATEGORY_ICONS = {
    "Electronics": "🎧",
    "ID & Cards": "🪪",
    "Wallet & Keys": "🔑",
    "Books & Lab Gear": "🧪",
    "Personal Items": "🧴"
  };

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    var box = document.getElementById("toastBox");
    box.textContent = msg;
    box.classList.add("show");
    clearTimeout(box._timer);
    box._timer = setTimeout(function () {
      box.classList.remove("show");
    }, 3600);
  }

  function api(path, options) {
    options = options || {};
    var headers = options.headers || {};
    headers["Content-Type"] = "application/json";
    if (state.token) {
      headers["X-Auth-Token"] = state.token;
    }
    return fetch(path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    }).then(function (res) {
      return res.json().then(function (data) {
        if (!res.ok) {
          throw new Error(data.error || "Request failed");
        }
        return data;
      });
    });
  }

  function openModal(id) {
    document.getElementById(id).classList.add("open");
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove("open");
  }

  function zoneName(zoneId) {
    for (var i = 0; i < state.zones.length; i++) {
      if (state.zones[i].id === zoneId) return state.zones[i].name;
    }
    return zoneId;
  }

  function switchTab(tab) {
    state.activeTab = tab;
    document.querySelectorAll(".nav-btn").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-tab") === tab);
    });
    document.querySelectorAll(".tab-panel").forEach(function (p) {
      p.style.display = p.id === "tab-" + tab ? "block" : "none";
    });
    if (tab === "map") {
      renderMapTab();
    } else if (tab === "matches") {
      loadMatches();
    } else if (tab === "claims") {
      loadClaims();
    }
  }

  function renderAuthArea() {
    var el = document.getElementById("authArea");
    if (!state.user) {
      el.innerHTML = '<button class="btn btn-sm" id="openAuthBtn">Sign In / Demo</button>';
      document.getElementById("openAuthBtn").onclick = function () { openModal("authModal"); };
      return;
    }
    var initials = state.user.name.split(" ").map(function (p) { return p[0]; }).slice(0, 2).join("").toUpperCase();
    var roleCls = state.user.role === "admin" ? "admin" : "student";
    var roleLabel = state.user.role === "admin" ? "Security Admin" : "Student";
    el.innerHTML =
      '<div class="user-pill">' +
        '<div class="user-avatar">' + esc(initials) + '</div>' +
        '<div><strong>' + esc(state.user.name) + '</strong> <span class="role-chip ' + roleCls + '">' + roleLabel + '</span></div>' +
        '<button class="btn btn-sm" id="logoutBtn" style="padding:3px 8px;">Sign Out</button>' +
      '</div>';
    document.getElementById("logoutBtn").onclick = function () {
      api("/api/auth/logout", { method: "POST" }).catch(function () {});
      state.token = "";
      state.user = null;
      localStorage.removeItem("campustrace_token");
      renderAuthArea();
      refreshAll();
      showToast("Signed out.");
    };
  }

  function populateZoneSelects() {
    var zoneFilter = document.getElementById("zoneFilter");
    var repZone = document.getElementById("repZone");
    var zVal = zoneFilter.value;
    zoneFilter.innerHTML = '<option value="all">All Campus Zones</option>';
    repZone.innerHTML = "";
    state.zones.forEach(function (z) {
      zoneFilter.innerHTML += '<option value="' + esc(z.id) + '">' + esc(z.name) + '</option>';
      repZone.innerHTML += '<option value="' + esc(z.id) + '">' + esc(z.name) + '</option>';
    });
    if (zVal) zoneFilter.value = zVal;
  }

  function renderKpis() {
    document.getElementById("kpiLost").textContent = state.stats.openLost || 0;
    document.getElementById("kpiFound").textContent = state.stats.openFound || 0;
    document.getElementById("kpiMatches").textContent = state.stats.smartMatches || 0;
    document.getElementById("kpiReturned").textContent = state.stats.returned || 0;
    document.getElementById("navMatchCount").textContent = state.stats.smartMatches || 0;
    document.getElementById("navClaimCount").textContent = state.stats.pendingClaims || 0;
  }

  function renderItemsGrid() {
    var grid = document.getElementById("itemsGrid");
    if (!state.items.length) {
      grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1;">No items match your current filters. Try clearing filters or posting a new report!</div>';
      return;
    }

    grid.innerHTML = state.items.map(function (it) {
      var icon = CATEGORY_ICONS[it.category] || "📦";
      var mediaHtml = it.imageData
        ? '<img src="' + esc(it.imageData) + '" alt="' + esc(it.title) + '" />'
        : '<div class="item-placeholder-icon">' + icon + '</div>';

      var statusText = it.status.replace("_", " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); });
      var canManage = state.user && (state.user.role === "admin" || state.user.id === it.reporterId);
      var actionBtns = "";

      if (it.status !== "returned") {
        actionBtns += '<button class="btn btn-sm btn-emerald claim-btn" data-id="' + esc(it.id) + '">' +
          (it.type === "found" ? "Verify &amp; Claim" : "I Found This") + '</button>';
      }
      actionBtns += '<button class="btn btn-sm match-focus-btn" data-id="' + esc(it.id) + '">Matches</button>';
      if (canManage && it.status !== "returned") {
        actionBtns += '<button class="btn btn-sm mark-returned-btn" data-id="' + esc(it.id) + '">Mark Returned</button>';
      }

      return (
        '<article class="item-card">' +
          '<div class="item-media">' +
            mediaHtml +
            '<div class="badge-row-top">' +
              '<span class="type-badge ' + esc(it.type) + '">' + esc(it.type) + '</span>' +
              '<span class="status-pill ' + esc(it.status) + '">' + esc(statusText) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="item-body">' +
            '<div class="item-meta-line">' +
              '<span>' + esc(it.category) + ' · ' + esc(it.dateReported) + '</span>' +
              (it.urgency === "urgent" ? '<span class="urgency-tag">URGENT</span>' : (it.urgency === "high" ? '<span style="color:#fcd34d;font-weight:700;">HIGH</span>' : '')) +
            '</div>' +
            '<h3 class="item-title">' + esc(it.title) + '</h3>' +
            '<p class="item-desc">' + esc(it.description) + '</p>' +
            '<div class="item-loc">📍 ' + esc(zoneName(it.zoneId)) + ' — ' + esc(it.locationDetail) + '</div>' +
            (it.hasVerification ? '<div class="shield-note">🔒 Protected by hidden ownership verification question</div>' : '') +
            '<div class="item-footer">' +
              '<span style="font-size:11.5px; color:var(--text-muted);">By ' + esc(it.reporterName) + '</span>' +
              '<div style="display:flex; gap:6px; flex-wrap:wrap;">' + actionBtns + '</div>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join("");

    grid.querySelectorAll(".claim-btn").forEach(function (btn) {
      btn.onclick = function () { openClaimModal(btn.getAttribute("data-id")); };
    });
    grid.querySelectorAll(".match-focus-btn").forEach(function (btn) {
      btn.onclick = function () {
        state.filters.matchFocus = btn.getAttribute("data-id");
        document.getElementById("matchFocusFilter").value = state.filters.matchFocus;
        switchTab("matches");
      };
    });
    grid.querySelectorAll(".mark-returned-btn").forEach(function (btn) {
      btn.onclick = function () {
        api("/api/items/" + btn.getAttribute("data-id"), { method: "PATCH", body: { status: "returned" } })
          .then(function () {
            showToast("Item marked as returned!");
            refreshAll();
          })
          .catch(function (e) { showToast(e.message); });
      };
    });
  }

  function renderMatchStudio() {
    var focusSel = document.getElementById("matchFocusFilter");
    var prev = state.filters.matchFocus;
    focusSel.innerHTML = '<option value="">Showing All Candidate Pairs</option>';
    state.items.filter(function (i) { return i.status !== "returned"; }).forEach(function (i) {
      focusSel.innerHTML += '<option value="' + esc(i.id) + '">' + esc(i.type.toUpperCase()) + ': ' + esc(i.title) + '</option>';
    });
    focusSel.value = prev;

    var container = document.getElementById("matchList");
    if (!state.matches.length) {
      container.innerHTML = '<div class="empty-state">No strong Lost ↔ Found pairs found for this filter yet.</div>';
      return;
    }

    container.innerHTML = state.matches.map(function (m) {
      var ringCls = m.score >= 75 ? "score-ring" : "score-ring good";
      return (
        '<div class="match-card">' +
          '<div class="match-side">' +
            '<span class="type-badge lost">Lost</span>' +
            '<h4 style="margin:8px 0 4px;">' + esc(m.lostItem.title) + '</h4>' +
            '<div style="font-size:12.5px; color:var(--text-muted);">📍 ' + esc(zoneName(m.lostItem.zoneId)) + ' · ' + esc(m.lostItem.dateReported) + '</div>' +
            '<p style="margin:6px 0 0; font-size:12.5px; color:var(--text-soft);">' + esc(m.lostItem.description) + '</p>' +
          '</div>' +
          '<div class="match-score-col">' +
            '<div class="' + ringCls + '">' + m.score + '%</div>' +
            '<div style="font-size:12px; font-weight:700;">' + esc(m.confidence) + '</div>' +
          '</div>' +
          '<div class="match-side">' +
            '<span class="type-badge found">Found</span>' +
            '<h4 style="margin:8px 0 4px;">' + esc(m.foundItem.title) + '</h4>' +
            '<div style="font-size:12.5px; color:var(--text-muted);">📍 ' + esc(zoneName(m.foundItem.zoneId)) + ' · ' + esc(m.foundItem.dateReported) + '</div>' +
            '<p style="margin:6px 0 0; font-size:12.5px; color:var(--text-soft);">' + esc(m.foundItem.description) + '</p>' +
          '</div>' +
          '<div class="match-reasons">' +
            '<div class="reason-chips">' +
              m.reasons.map(function (r) { return '<span class="reason-chip">' + esc(r) + '</span>'; }).join("") +
            '</div>' +
            '<button class="btn btn-sm btn-emerald claim-match-btn" data-id="' + esc(m.foundItem.id) + '">Verify &amp; Claim Found Item</button>' +
          '</div>' +
        '</div>'
      );
    }).join("");

    container.querySelectorAll(".claim-match-btn").forEach(function (btn) {
      btn.onclick = function () { openClaimModal(btn.getAttribute("data-id")); };
    });
  }

  function renderMapTab() {
    var svg = document.getElementById("mainCampusSvg");
    window.CampusMap.renderMainMap(
      svg,
      state.zones,
      state.items,
      state.selectedZoneId,
      function (zoneId) {
        state.selectedZoneId = zoneId;
        renderMapTab();
      },
      function (item) {
        state.selectedZoneId = item.zoneId;
        renderMapTab();
        showToast(item.type.toUpperCase() + ": " + item.title);
      }
    );

    var panel = document.getElementById("zonePanel");
    var z = null;
    state.zones.forEach(function (cand) { if (cand.id === state.selectedZoneId) z = cand; });
    if (!z && state.zones.length) z = state.zones[0];
    if (!z) return;

    var zItems = state.items.filter(function (i) { return i.zoneId === z.id && i.status !== "returned"; });
    panel.innerHTML =
      '<h3 style="margin:0 0 4px;">' + esc(z.name) + '</h3>' +
      '<div style="font-size:12.5px; color:#93c5fd;">🛡️ ' + esc(z.deskName) + '</div>' +
      '<div style="font-size:12px; color:var(--text-muted); margin-bottom:12px;">Hours: ' + esc(z.deskHours) + '</div>' +
      '<div style="font-size:13px; font-weight:700; margin-bottom:6px;">Active Reports Here (' + zItems.length + ')</div>' +
      (zItems.length ? zItems.map(function (it) {
        return '<div class="zone-item-mini">' +
          '<div style="display:flex; justify-content:space-between; align-items:center;">' +
            '<span class="type-badge ' + esc(it.type) + '">' + esc(it.type) + '</span>' +
            '<button class="btn btn-sm map-claim-btn" data-id="' + esc(it.id) + '">Claim / Info</button>' +
          '</div>' +
          '<div style="font-weight:700; margin-top:6px; font-size:13.5px;">' + esc(it.title) + '</div>' +
          '<div style="font-size:12px; color:var(--text-muted);">' + esc(it.locationDetail) + '</div>' +
        '</div>';
      }).join("") : '<div style="font-size:13px; color:var(--text-muted);">No open reports in this building right now.</div>');

    panel.querySelectorAll(".map-claim-btn").forEach(function (btn) {
      btn.onclick = function () { openClaimModal(btn.getAttribute("data-id")); };
    });
  }

  function renderClaimsTab() {
    var heading = document.getElementById("claimsHeading");
    var sub = document.getElementById("claimsSubheading");
    var analytics = document.getElementById("adminAnalyticsArea");
    var list = document.getElementById("claimsList");

    if (!state.user) {
      analytics.innerHTML = "";
      list.innerHTML = '<div class="empty-state">Please <strong>Sign In</strong> (or use a 1-click Demo account) to view your claims, verify found items, or open the Campus Security Console.</div>';
      return;
    }

    if (state.user.role === "admin") {
      heading.textContent = "Campus Security Admin Console";
      sub.textContent = "Review all pending ownership claims, inspect auto-verification scores, issue QR passes, and track campus hotspots.";

      var maxCount = 1;
      state.zones.forEach(function (z) {
        var c = (state.stats.byZone && state.stats.byZone[z.id]) || 0;
        if (c > maxCount) maxCount = c;
      });
      analytics.innerHTML =
        '<div class="chart-card">' +
          '<strong style="font-size:14px;">Campus Zone Activity Breakdown</strong>' +
          state.zones.map(function (z) {
            var count = (state.stats.byZone && state.stats.byZone[z.id]) || 0;
            var pct = Math.round((count / maxCount) * 100);
            return '<div class="bar-row">' +
              '<span>' + esc(z.shortName) + '</span>' +
              '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%;"></div></div>' +
              '<span style="text-align:right; font-weight:700;">' + count + '</span>' +
            '</div>';
          }).join("") +
        '</div>';
    } else {
      heading.textContent = "My Claims & Ownership Verifications";
      sub.textContent = "Signed in as " + state.user.name + " (" + state.user.studentId + ").";
      analytics.innerHTML = "";
    }

    if (!state.claims.length) {
      list.innerHTML = '<div class="empty-state">No claims yet. Click "Verify &amp; Claim" on any Found item to test anti-fraud verification!</div>';
      return;
    }

    list.innerHTML = state.claims.map(function (c) {
      var vCls = c.autoMatchScore >= 70 ? "verdict-badge" : (c.autoMatchScore >= 40 ? "verdict-badge partial" : "verdict-badge review");
      var canReview = state.user.role === "admin" || (c.expectedAnswer !== undefined);
      var controls = "";
      if (c.status === "approved" || c.status === "handed_over") {
        controls += '<button class="btn btn-sm btn-primary qr-open-btn" data-cid="' + esc(c.id) + '">View QR Pickup Pass (' + esc(c.pickupCode) + ')</button>';
      }
      if (canReview && c.status === "pending") {
        controls += '<button class="btn btn-sm btn-emerald claim-act-btn" data-cid="' + esc(c.id) + '" data-act="approve">Approve &amp; Issue QR</button>';
        controls += '<button class="btn btn-sm btn-rose claim-act-btn" data-cid="' + esc(c.id) + '" data-act="reject">Reject</button>';
      }
      if (canReview && c.status === "approved") {
        controls += '<button class="btn btn-sm claim-act-btn" data-cid="' + esc(c.id) + '" data-act="handover">Mark Handed Over</button>';
      }

      return (
        '<div class="claim-card">' +
          '<div class="claim-head">' +
            '<div>' +
              '<div style="font-size:12px; color:var(--text-muted);">Claim ' + esc(c.id) + ' · Item ' + esc(c.itemId) + ' · ' + esc(c.itemZoneName) + '</div>' +
              '<h4 style="margin:3px 0 0; font-size:16px;">' + esc(c.itemTitle) + '</h4>' +
            '</div>' +
            '<div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">' +
              '<span class="' + vCls + '">Auto-Match: ' + c.autoMatchScore + '% (' + esc(c.autoMatchVerdict) + ')</span>' +
              '<span class="status-pill ' + esc(c.status) + '">' + esc(c.status.toUpperCase()) + '</span>' +
            '</div>' +
          '</div>' +
          '<div style="font-size:13px; color:var(--text-soft);">' +
            '<strong>Claimant:</strong> ' + esc(c.claimantName) + ' (' + esc(c.claimantStudentId) + ' · ' + esc(c.claimantEmail) + ')<br />' +
            '<strong>Question:</strong> ' + esc(c.verificationQuestion || "General ownership proof") + '<br />' +
            '<strong>Claimant Answer:</strong> "' + esc(c.verificationResponse) + '"' +
            (c.expectedAnswer !== undefined ? ' &nbsp;|&nbsp; <span style="color:#6ee7b7;"><strong>Expected Secret:</strong> "' + esc(c.expectedAnswer) + '"</span>' : '') +
            (c.proofDetails ? '<br /><strong>Extra Proof:</strong> ' + esc(c.proofDetails) : '') +
          '</div>' +
          '<div style="display:flex; gap:8px; flex-wrap:wrap; justify-content:flex-end;">' + controls + '</div>' +
        '</div>'
      );
    }).join("");

    list.querySelectorAll(".qr-open-btn").forEach(function (btn) {
      btn.onclick = function () {
        var cid = btn.getAttribute("data-cid");
        var found = state.claims.filter(function (x) { return x.id === cid; })[0];
        if (found) openQrPassModal(found);
      };
    });

    list.querySelectorAll(".claim-act-btn").forEach(function (btn) {
      btn.onclick = function () {
        var cid = btn.getAttribute("data-cid");
        var act = btn.getAttribute("data-act");
        api("/api/claims/" + cid, { method: "PATCH", body: { action: act } })
          .then(function () {
            showToast("Claim updated: " + act);
            refreshAll();
          })
          .catch(function (e) { showToast(e.message); });
      };
    });
  }

  function openClaimModal(itemId) {
    if (!state.user) {
      showToast("Please sign in first (try 1-click Demo Login!).");
      openModal("authModal");
      return;
    }
    var item = state.items.filter(function (i) { return i.id === itemId; })[0];
    if (!item) return;

    document.getElementById("claimItemId").value = item.id;
    document.getElementById("claimStudentId").value = state.user.studentId || "";
    document.getElementById("claimAnswerInput").value = "";
    document.getElementById("claimProofInput").value = "";
    document.getElementById("claimItemPreview").innerHTML =
      '<span class="type-badge ' + esc(item.type) + '">' + esc(item.type) + '</span> ' +
      '<strong style="margin-left:6px;">' + esc(item.title) + '</strong>' +
      '<div style="font-size:12.5px; color:var(--text-muted); margin-top:4px;">📍 ' + esc(zoneName(item.zoneId)) + ' — ' + esc(item.locationDetail) + '</div>';

    document.getElementById("claimQuestionLabel").textContent =
      item.verificationQuestion ? ("Security Question: " + item.verificationQuestion) : "Describe identifying proof of ownership";
    openModal("claimModal");
  }

  function openQrPassModal(claim) {
    state.activeQrClaim = claim;
    document.getElementById("qrItemTitle").textContent = claim.itemTitle + " — " + claim.claimantName + " (" + claim.claimantStudentId + ")";
    document.getElementById("qrPickupCode").textContent = claim.pickupCode || "PU-VERIFIED";
    document.getElementById("qrDeskInfo").innerHTML =
      "<strong>Pickup Desk:</strong> " + esc(claim.pickupDesk) + "<br />" +
      "<strong>Hours:</strong> " + esc(claim.pickupHours);
    window.CampusQR.renderQR(
      document.getElementById("qrPassCanvas"),
      "CAMPUSTRACE|" + claim.id + "|" + claim.pickupCode + "|" + claim.itemId + "|" + claim.claimantStudentId
    );
    openModal("qrModal");
  }

  function openReportModal(defaultType) {
    if (!state.user) {
      showToast("Sign in first (use a 1-click Demo account!) to post a Lost or Found report.");
      openModal("authModal");
      return;
    }
    state.reportType = defaultType || "lost";
    document.querySelectorAll("#reportTypePills .seg-pill").forEach(function (p) {
      p.classList.toggle("active", p.getAttribute("data-rtype") === state.reportType);
    });
    document.getElementById("repDate").value = new Date().toISOString().slice(0, 10);
    state.uploadedImageData = "";
    document.getElementById("repImageInput").value = "";
    openModal("reportModal");
    renderPinPicker();
  }

  function renderPinPicker() {
    var zId = document.getElementById("repZone").value || "library";
    window.CampusMap.renderPinPicker(
      document.getElementById("pinPickerSvg"),
      state.zones,
      zId,
      state.pinX,
      state.pinY,
      function (x, y, matchedZone) {
        state.pinX = x;
        state.pinY = y;
        if (matchedZone) document.getElementById("repZone").value = matchedZone;
        document.getElementById("pinCoordsText").textContent = "Pin: (" + x + ", " + y + ") in " + zoneName(document.getElementById("repZone").value);
        renderPinPicker();
      }
    );
  }

  function loadItems() {
    var params = new URLSearchParams({
      type: state.filters.type,
      category: state.filters.category,
      zone: state.filters.zone,
      status: state.filters.status,
      sort: state.filters.sort,
      q: state.filters.q
    });
    return api("/api/items?" + params.toString()).then(function (data) {
      state.items = data.items || [];
      renderItemsGrid();
      if (state.activeTab === "map") renderMapTab();
    });
  }

  function loadMatches() {
    var q = state.filters.matchFocus ? ("?itemId=" + encodeURIComponent(state.filters.matchFocus)) : "";
    return api("/api/matches" + q).then(function (data) {
      state.matches = data.matches || [];
      renderMatchStudio();
    });
  }

  function loadClaims() {
    if (!state.user) {
      state.claims = [];
      renderClaimsTab();
      return Promise.resolve();
    }
    return api("/api/claims").then(function (data) {
      state.claims = data.claims || [];
      renderClaimsTab();
    }).catch(function () {
      state.claims = [];
      renderClaimsTab();
    });
  }

  function loadStats() {
    return api("/api/stats").then(function (data) {
      state.stats = data;
      renderKpis();
    });
  }

  function refreshAll() {
    return Promise.all([loadStats(), loadItems(), loadMatches(), loadClaims()]);
  }

  function wireEvents() {
    document.getElementById("brandHomeBtn").onclick = function () { switchTab("feed"); };
    document.querySelectorAll(".nav-btn").forEach(function (b) {
      b.onclick = function () { switchTab(b.getAttribute("data-tab")); };
    });

    document.getElementById("openReportBtn").onclick = function () { openReportModal("lost"); };
    document.getElementById("heroLostBtn").onclick = function () { openReportModal("lost"); };
    document.getElementById("heroFoundBtn").onclick = function () { openReportModal("found"); };
    document.getElementById("heroMatchesBtn").onclick = function () { switchTab("matches"); };

    document.querySelectorAll(".close-x").forEach(function (btn) {
      btn.onclick = function () { closeModal(btn.getAttribute("data-close")); };
    });

    // Feed filters
    document.getElementById("searchInput").oninput = function (e) {
      state.filters.q = e.target.value;
      loadItems();
    };
    document.querySelectorAll("#typePills .seg-pill").forEach(function (p) {
      p.onclick = function () {
        document.querySelectorAll("#typePills .seg-pill").forEach(function (x) { x.classList.remove("active"); });
        p.classList.add("active");
        state.filters.type = p.getAttribute("data-type");
        loadItems();
      };
    });
    document.getElementById("categoryFilter").onchange = function (e) { state.filters.category = e.target.value; loadItems(); };
    document.getElementById("zoneFilter").onchange = function (e) { state.filters.zone = e.target.value; loadItems(); };
    document.getElementById("statusFilter").onchange = function (e) { state.filters.status = e.target.value; loadItems(); };
    document.getElementById("sortFilter").onchange = function (e) { state.filters.sort = e.target.value; loadItems(); };
    document.getElementById("matchFocusFilter").onchange = function (e) { state.filters.matchFocus = e.target.value; loadMatches(); };

    // Auth modal
    document.querySelectorAll("#authModePills .seg-pill").forEach(function (p) {
      p.onclick = function () {
        document.querySelectorAll("#authModePills .seg-pill").forEach(function (x) { x.classList.remove("active"); });
        p.classList.add("active");
        state.authMode = p.getAttribute("data-auth-mode");
        var isReg = state.authMode === "register";
        document.querySelectorAll(".register-only").forEach(function (el) {
          el.style.display = isReg ? "flex" : "none";
        });
        document.getElementById("authSubmitBtn").textContent = isReg ? "Create College Account" : "Sign In";
        document.getElementById("authErrorBox").style.display = "none";
      };
    });

    document.querySelectorAll(".demo-btn").forEach(function (btn) {
      btn.onclick = function () {
        var email = btn.getAttribute("data-demo-email");
        var pass = btn.getAttribute("data-demo-pass");
        api("/api/auth/login", { method: "POST", body: { email: email, password: pass } })
          .then(function (data) {
            state.token = data.token;
            state.user = data.user;
            localStorage.setItem("campustrace_token", data.token);
            closeModal("authModal");
            renderAuthArea();
            refreshAll();
            showToast("Signed in as " + data.user.name + "!");
          })
          .catch(function (e) { showToast(e.message); });
      };
    });

    document.getElementById("authForm").onsubmit = function (ev) {
      ev.preventDefault();
      var errBox = document.getElementById("authErrorBox");
      errBox.style.display = "none";
      var endpoint = state.authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      var body = {
        name: document.getElementById("authName").value,
        email: document.getElementById("authEmail").value,
        password: document.getElementById("authPassword").value,
        studentId: document.getElementById("authStudentId").value,
        department: document.getElementById("authDept").value
      };
      api(endpoint, { method: "POST", body: body })
        .then(function (data) {
          state.token = data.token;
          state.user = data.user;
          localStorage.setItem("campustrace_token", data.token);
          closeModal("authModal");
          renderAuthArea();
          refreshAll();
          showToast("Welcome, " + data.user.name + "!");
        })
        .catch(function (e) {
          errBox.textContent = e.message;
          errBox.style.display = "block";
        });
    };

    // Report modal
    document.querySelectorAll("#reportTypePills .seg-pill").forEach(function (p) {
      p.onclick = function () {
        document.querySelectorAll("#reportTypePills .seg-pill").forEach(function (x) { x.classList.remove("active"); });
        p.classList.add("active");
        state.reportType = p.getAttribute("data-rtype");
      };
    });

    document.getElementById("repZone").onchange = function () {
      var z = state.zones.filter(function (x) { return x.id === document.getElementById("repZone").value; })[0];
      if (z) {
        state.pinX = Math.round(z.mapX + z.width / 2);
        state.pinY = Math.round(z.mapY + z.height / 2);
        document.getElementById("pinCoordsText").textContent = "Pin: (" + state.pinX + ", " + state.pinY + ") in " + z.name;
        renderPinPicker();
      }
    };

    document.getElementById("repImageInput").onchange = function (ev) {
      var file = ev.target.files && ev.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (e) {
        state.uploadedImageData = e.target.result;
      };
      reader.readAsDataURL(file);
    };

    document.getElementById("reportForm").onsubmit = function (ev) {
      ev.preventDefault();
      var payload = {
        type: state.reportType,
        title: document.getElementById("repTitle").value,
        category: document.getElementById("repCategory").value,
        zoneId: document.getElementById("repZone").value,
        locationDetail: document.getElementById("repLocation").value,
        dateReported: document.getElementById("repDate").value,
        urgency: document.getElementById("repUrgency").value,
        description: document.getElementById("repDesc").value,
        mapX: state.pinX,
        mapY: state.pinY,
        verificationQuestion: document.getElementById("repVQuestion").value,
        verificationAnswer: document.getElementById("repVAnswer").value,
        imageData: state.uploadedImageData
      };

      api("/api/items", { method: "POST", body: payload })
        .then(function (data) {
          closeModal("reportModal");
          document.getElementById("reportForm").reset();
          refreshAll();
          if (data.instantMatches && data.instantMatches.length > 0) {
            state.filters.matchFocus = data.item.id;
            showToast("Report posted! Found " + data.instantMatches.length + " Smart Match(es)!");
            switchTab("matches");
          } else {
            showToast("Report posted to CampusTrace!");
            switchTab("feed");
          }
        })
        .catch(function (e) { showToast(e.message); });
    };

    // Claim modal
    document.getElementById("claimForm").onsubmit = function (ev) {
      ev.preventDefault();
      var payload = {
        itemId: document.getElementById("claimItemId").value,
        studentId: document.getElementById("claimStudentId").value,
        verificationResponse: document.getElementById("claimAnswerInput").value,
        proofDetails: document.getElementById("claimProofInput").value
      };
      api("/api/claims", { method: "POST", body: payload })
        .then(function (data) {
          closeModal("claimModal");
          refreshAll();
          if (data.claim && data.claim.status === "approved") {
            showToast("High-confidence verification! QR Pickup Pass issued.");
            openQrPassModal(data.claim);
          } else {
            showToast("Claim submitted for Finder / Security review!");
            switchTab("claims");
          }
        })
        .catch(function (e) { showToast(e.message); });
    };

    document.getElementById("downloadQrBtn").onclick = function () {
      if (state.activeQrClaim) window.CampusQR.downloadPassPNG(state.activeQrClaim);
    };

    document.getElementById("resetDemoBtn").onclick = function () {
      api("/api/reset", { method: "POST" }).then(function () {
        state.token = "";
        state.user = null;
        localStorage.removeItem("campustrace_token");
        renderAuthArea();
        refreshAll();
        showToast("Demo database reset to initial seed state.");
      });
    };
  }

  function init() {
    wireEvents();
    var authCheck = state.token
      ? api("/api/auth/me").then(function (d) { state.user = d.user; }).catch(function () { state.token = ""; localStorage.removeItem("campustrace_token"); })
      : Promise.resolve();

    Promise.all([api("/api/zones"), authCheck]).then(function (res) {
      state.zones = res[0].zones || [];
      populateZoneSelects();
      renderAuthArea();
      refreshAll();
    });
  }

  init();
})();
