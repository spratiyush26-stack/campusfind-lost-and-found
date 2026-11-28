/**
 * CampusFind - Main Application Controller
 */
(function (global) {
  'use strict';

  const Data = global.CampusFindData;
  const Matching = global.CampusFindMatching;
  const QR = global.CampusFindQR;

  let state = Data.loadState();
  let activeView = 'feed';
  let selectedZoneId = Data.CAMPUS_ZONES[0].id;
  let uploadedPhotoDataUrl = '';
  let activeFilters = {
    search: '',
    type: 'all',
    category: 'all',
    zone: 'all',
    status: 'active',
    sort: 'newest'
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatStatusBadge(status) {
    if (status === 'returned') return '<span class="badge badge-status-returned">✓ Returned</span>';
    if (status === 'claim_pending') return '<span class="badge badge-status-pending">⏳ Claim Pending</span>';
    return '<span class="badge badge-status-open">● Open</span>';
  }

  function showToast(msg) {
    const stack = $('toastStack');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(function () {
      el.remove();
    }, 3600);
  }

  function openModal(id) {
    $(id).classList.remove('hidden');
  }

  function closeModal(id) {
    $(id).classList.add('hidden');
  }

  function persistAndRender() {
    Data.saveState(state);
    renderAll();
  }

  function applyTheme() {
    if (state.theme === 'dark') {
      document.body.classList.add('dark');
      $('themeIcon').textContent = '☀️';
    } else {
      document.body.classList.remove('dark');
      $('themeIcon').textContent = '🌙';
    }
  }

  function syncRoleUI() {
    document.querySelectorAll('.role-btn').forEach(function (btn) {
      btn.classList.toggle('active', btn.dataset.role === state.role);
    });
    const notice = $('deskRoleNotice');
    if (notice) {
      notice.textContent = state.role === 'admin'
        ? '🛡️ Security Desk Mode Active — You can approve/reject claims and complete QR handovers'
        : '🎓 Viewing as Student — Switch to "Security Desk" in the top bar to approve or reject claims';
    }
  }

  function switchView(viewName) {
    activeView = viewName;
    document.querySelectorAll('.nav-tab').forEach(function (tab) {
      tab.classList.toggle('active', tab.dataset.view === viewName);
    });
    document.querySelectorAll('.view').forEach(function (sec) {
      sec.classList.toggle('active', sec.id === 'view-' + viewName);
    });
    renderAll();
  }

  function populateSelects() {
    const catFilter = $('categoryFilter');
    const reportCat = $('reportCategory');
    const zoneFilter = $('zoneFilter');
    const reportZone = $('reportZone');

    Data.CATEGORIES.forEach(function (cat) {
      catFilter.insertAdjacentHTML('beforeend', `<option value="${cat.id}">${cat.icon} ${escapeHtml(cat.label)}</option>`);
      reportCat.insertAdjacentHTML('beforeend', `<option value="${cat.id}">${cat.icon} ${escapeHtml(cat.label)}</option>`);
    });

    Data.CAMPUS_ZONES.forEach(function (z) {
      zoneFilter.insertAdjacentHTML('beforeend', `<option value="${z.id}">${escapeHtml(z.name)}</option>`);
      reportZone.insertAdjacentHTML('beforeend', `<option value="${z.id}">${escapeHtml(z.name)}</option>`);
    });
  }

  function renderTopBadges() {
    const pairs = Matching.findAllMatchPairs(state.items, 50);
    const pendingClaims = state.claims.filter(function (c) { return c.status === 'pending'; });
    $('navMatchesCount').textContent = String(pairs.length);
    $('navPendingCount').textContent = String(pendingClaims.length);

    const unreadCount = state.notifications.filter(function (n) { return n.unread; }).length;
    $('notifDot').classList.toggle('hidden', unreadCount === 0);
  }

  function renderNotifications() {
    const list = $('notifList');
    if (!state.notifications.length) {
      list.innerHTML = '<div class="notif-item"><div class="notif-item-body">No alerts yet.</div></div>';
      return;
    }
    list.innerHTML = state.notifications.map(function (n) {
      return `
        <div class="notif-item ${n.unread ? 'unread' : ''}" data-notif-id="${escapeHtml(n.id)}" data-target-item="${escapeHtml(n.targetItemId || '')}">
          <div class="notif-item-title">${escapeHtml(n.title)}</div>
          <div class="notif-item-body">${escapeHtml(n.body)}</div>
          <div class="notif-item-time">${escapeHtml(n.time)}</div>
        </div>
      `;
    }).join('');
  }

  function renderStats() {
    const items = state.items;
    const lostOpen = items.filter(function (i) { return i.type === 'lost' && i.status !== 'returned'; }).length;
    const foundOpen = items.filter(function (i) { return i.type === 'found' && i.status !== 'returned'; }).length;
    const returned = items.filter(function (i) { return i.status === 'returned'; }).length;
    const pairs = Matching.findAllMatchPairs(items, 50).length;

    $('statsGrid').innerHTML = `
      <div class="stat-card">
        <div class="stat-value" style="color: var(--teal);">${returned}</div>
        <div class="stat-label">Items Recovered</div>
      </div>
      <div class="stat-card">
        <div class="stat-value" style="color: var(--coral);">${lostOpen}</div>
        <div class="stat-label">Active Lost Reports</div>
      </div>
      <div class="stat-card">
        <div class="stat-value" style="color: var(--primary);">${pairs}</div>
        <div class="stat-label">AI Smart Matches</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">${foundOpen}</div>
        <div class="stat-label">Found &amp; At Desks</div>
      </div>
    `;
  }

  function getFilteredItems() {
    const q = activeFilters.search.trim().toLowerCase();
    const list = state.items.filter(function (item) {
      if (activeFilters.type !== 'all' && item.type !== activeFilters.type) return false;
      if (activeFilters.category !== 'all' && item.category !== activeFilters.category) return false;
      if (activeFilters.zone !== 'all' && item.zoneId !== activeFilters.zone) return false;

      if (activeFilters.status === 'active') {
        if (item.status === 'returned') return false;
      } else if (activeFilters.status !== 'all' && item.status !== activeFilters.status) {
        return false;
      }

      if (q) {
        const zone = Data.getZone(item.zoneId);
        const haystack = [
          item.id,
          item.title,
          item.description,
          item.locationDetail,
          zone.name,
          (item.tags || []).join(' ')
        ].join(' ').toLowerCase();
        if (haystack.indexOf(q) === -1) return false;
      }
      return true;
    });

    const matchScores = {};
    list.forEach(function (item) {
      const m = Matching.findMatchesForItem(item, state.items, 45);
      matchScores[item.id] = m.length ? m[0].score : 0;
    });

    list.sort(function (a, b) {
      if (activeFilters.sort === 'urgent') {
        const uDiff = (b.urgent ? 1 : 0) - (a.urgent ? 1 : 0);
        if (uDiff !== 0) return uDiff;
      } else if (activeFilters.sort === 'matches') {
        const mDiff = (matchScores[b.id] || 0) - (matchScores[a.id] || 0);
        if (mDiff !== 0) return mDiff;
      }
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    return { list: list, matchScores: matchScores };
  }

  function getApprovedClaimForItem(itemId) {
    return state.claims.find(function (c) {
      return c.itemId === itemId && (c.status === 'approved' || c.status === 'handed_over');
    });
  }

  function renderFeed() {
    const res = getFilteredItems();
    const grid = $('itemsGrid');
    $('feedResultCount').textContent = `Showing ${res.list.length} report${res.list.length === 1 ? '' : 's'}`;

    if (!res.list.length) {
      grid.innerHTML = `
        <div class="empty-state">
          <h3>No matching campus reports</h3>
          <p>Try clearing filters or report the item so our Smart Matching engine can monitor for it.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = res.list.map(function (item) {
      const cat = Data.getCategory(item.category);
      const zone = Data.getZone(item.zoneId);
      const topScore = res.matchScores[item.id] || 0;
      const approvedClaim = getApprovedClaimForItem(item.id);

      let actionBtn = '';
      if (approvedClaim && approvedClaim.qrCode) {
        actionBtn = `<button class="btn btn-sm btn-primary" data-open-qr="${escapeHtml(approvedClaim.id)}">QR Pass</button>`;
      } else if (item.type === 'found' && item.status === 'open') {
        actionBtn = `<button class="btn btn-sm btn-teal" data-claim-item="${escapeHtml(item.id)}">Claim Item</button>`;
      } else if (item.type === 'lost' && item.status === 'open') {
        actionBtn = `<button class="btn btn-sm btn-ghost" data-found-similar="${escapeHtml(item.id)}">I Found This</button>`;
      } else {
        actionBtn = `<button class="btn btn-sm btn-ghost" data-view-item="${escapeHtml(item.id)}">Details</button>`;
      }

      return `
        <article class="item-card">
          <div class="item-thumb-wrap" data-view-item="${escapeHtml(item.id)}">
            <img class="item-thumb" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" />
            <div class="item-badges-top">
              <span class="badge ${item.type === 'lost' ? 'badge-lost' : 'badge-found'}">${item.type === 'lost' ? 'LOST' : 'FOUND'}</span>
              ${item.urgent ? '<span class="badge badge-urgent">⚡ Urgent</span>' : ''}
            </div>
            ${topScore >= 50 ? `<span class="badge badge-match">✨ ${topScore}% Smart Match</span>` : ''}
          </div>

          <div class="item-body">
            <div class="item-cat-row">
              <span>${cat.icon} ${escapeHtml(cat.label)}</span>
              ${formatStatusBadge(item.status)}
            </div>
            <h3 class="item-title" data-view-item="${escapeHtml(item.id)}">${escapeHtml(item.title)}</h3>
            <p class="item-desc">${escapeHtml(item.description)}</p>
            <div class="item-meta">
              <span>📍 ${escapeHtml(zone.shortName)} • ${escapeHtml(item.locationDetail || zone.desk)}</span>
              <span>🗓️ ${escapeHtml(item.date)} • ID: ${escapeHtml(item.id)}</span>
            </div>
            <div class="item-footer">
              <button class="btn btn-sm btn-ghost" data-view-item="${escapeHtml(item.id)}">Inspect</button>
              ${actionBtn}
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function renderMatchesView() {
    const pairs = Matching.findAllMatchPairs(state.items, 45);
    const container = $('matchesList');

    if (!pairs.length) {
      container.innerHTML = `
        <div class="empty-state">
          <h3>No active smart matches above 45%</h3>
          <p>Post a new Lost or Found report with matching keywords to see live pairing.</p>
        </div>
      `;
      return;
    }

    container.innerHTML = pairs.map(function (p) {
      const lostZone = Data.getZone(p.lost.zoneId);
      const foundZone = Data.getZone(p.found.zoneId);
      const kwText = p.matchedKeywords.length ? p.matchedKeywords.join(', ') : 'category & location';

      return `
        <div class="match-pair-card">
          <div class="match-pair-head">
            <div style="display:flex;align-items:center;gap:0.6rem;flex-wrap:wrap;">
              <span class="score-pill">✨ ${p.score}% Match Confidence</span>
              <div class="match-reasons">
                ${p.reasons.map(function (r) { return `<span class="reason-chip">${escapeHtml(r)}</span>`; }).join('')}
              </div>
            </div>
            <div style="display:flex;gap:0.5rem;">
              <button class="btn btn-sm btn-ghost" data-view-item="${escapeHtml(p.found.id)}">Inspect Found</button>
              ${p.found.status === 'open'
                ? `<button class="btn btn-sm btn-primary" data-claim-item="${escapeHtml(p.found.id)}">Verify &amp; Claim Found Item</button>`
                : '<span class="badge badge-status-pending">Claim In Progress</span>'}
            </div>
          </div>

          <div class="match-compare">
            <div class="match-side">
              <span class="badge badge-lost">LOST • ${escapeHtml(p.lost.id)}</span>
              <h4>${escapeHtml(p.lost.title)}</h4>
              <p class="muted-text" style="margin:0 0 0.4rem;">${escapeHtml(p.lost.description)}</p>
              <div class="muted-text">📍 ${escapeHtml(lostZone.name)} • 🗓️ ${escapeHtml(p.lost.date)}</div>
            </div>
            <div class="match-connector">⇄</div>
            <div class="match-side">
              <span class="badge badge-found">FOUND • ${escapeHtml(p.found.id)}</span>
              <h4>${escapeHtml(p.found.title)}</h4>
              <p class="muted-text" style="margin:0 0 0.4rem;">${escapeHtml(p.found.description)}</p>
              <div class="muted-text">📍 ${escapeHtml(foundZone.name)} • Desk: ${escapeHtml(foundZone.desk)}</div>
            </div>
          </div>

          <div class="muted-text" style="margin-top:0.65rem;">
            <strong>Matched signals:</strong> ${escapeHtml(kwText)}
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCampusMap() {
    const svg = $('campusMapSvg');
    const isDark = document.body.classList.contains('dark');
    const roadColor = isDark ? '#334155' : '#cbd5e1';
    const parkColor = isDark ? 'rgba(16, 185, 129, 0.14)' : 'rgba(16, 185, 129, 0.22)';
    const buildingFill = isDark ? '#1e293b' : '#ffffff';
    const buildingStroke = isDark ? '#475569' : '#94a3b8';
    const textColor = isDark ? '#f1f5f9' : '#0f172a';
    const subColor = isDark ? '#94a3b8' : '#64748b';

    let svgMarkup = `
      <rect x="20" y="20" width="880" height="520" rx="18" fill="none" stroke="${roadColor}" stroke-width="2" stroke-dasharray="6 6"/>
      <ellipse cx="460" cy="285" rx="220" ry="125" fill="${parkColor}" />
      <text x="460" y="388" text-anchor="middle" font-size="12" font-weight="700" fill="${subColor}">CENTRAL CAMPUS QUAD</text>
      <!-- Campus walkways -->
      <path d="M190 320 L345 280 L505 280 L660 340" stroke="${roadColor}" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M290 175 L440 145 L670 185" stroke="${roadColor}" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M420 145 L420 420" stroke="${roadColor}" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M295 375 L295 430 M560 415 L560 340" stroke="${roadColor}" stroke-width="8" fill="none" stroke-linecap="round"/>
    `;

    Data.CAMPUS_ZONES.forEach(function (z) {
      const zoneItems = state.items.filter(function (i) { return i.zoneId === z.id && i.status !== 'returned'; });
      const lostCount = zoneItems.filter(function (i) { return i.type === 'lost'; }).length;
      const foundCount = zoneItems.filter(function (i) { return i.type === 'found'; }).length;
      const selected = z.id === selectedZoneId;

      svgMarkup += `
        <g class="zone-group ${selected ? 'selected' : ''}" data-map-zone="${z.id}">
          <rect class="zone-rect" x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="12" fill="${buildingFill}" stroke="${selected ? '#4f46e5' : buildingStroke}" stroke-width="${selected ? 3 : 1.5}"/>
          <text x="${z.x + 12}" y="${z.y + 26}" font-size="13" font-weight="700" fill="${textColor}">${escapeHtml(z.shortName)}</text>
          <text x="${z.x + 12}" y="${z.y + 43}" font-size="10.5" fill="${subColor}">${escapeHtml(z.desk.slice(0, 22))}</text>
          <g transform="translate(${z.x + 12}, ${z.y + 56})">
            <rect x="0" y="0" width="58" height="22" rx="11" fill="rgba(225, 29, 72, 0.14)"/>
            <text x="29" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#e11d48">${lostCount} Lost</text>
            <rect x="66" y="0" width="64" height="22" rx="11" fill="rgba(13, 148, 136, 0.14)"/>
            <text x="98" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#0d9488">${foundCount} Found</text>
          </g>
        </g>
      `;
    });

    svg.innerHTML = svgMarkup;
    renderMapSidebar();
  }

  function renderMapSidebar() {
    const zone = Data.getZone(selectedZoneId);
    const items = state.items.filter(function (i) { return i.zoneId === zone.id && i.status !== 'returned'; });

    $('mapSidebar').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;">
        <div>
          <h3 style="margin:0 0 0.2rem;">${escapeHtml(zone.name)}</h3>
          <div class="muted-text">🛡️ Pickup Desk: <strong>${escapeHtml(zone.desk)}</strong></div>
        </div>
        <button class="btn btn-sm btn-primary" data-filter-zone="${escapeHtml(zone.id)}">Filter Feed</button>
      </div>
      <hr style="border:0;border-top:1px solid var(--border);margin:0.85rem 0;" />
      <div class="muted-text"><strong>${items.length}</strong> active item${items.length === 1 ? '' : 's'} in this zone</div>
      ${items.length ? items.map(function (item) {
        return `
          <div class="map-item-mini" data-view-item="${escapeHtml(item.id)}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.25rem;">
              <span class="badge ${item.type === 'lost' ? 'badge-lost' : 'badge-found'}">${item.type.toUpperCase()}</span>
              <span class="muted-text">${escapeHtml(item.date)}</span>
            </div>
            <div style="font-weight:700;font-size:0.9rem;">${escapeHtml(item.title)}</div>
            <div class="muted-text">${escapeHtml(item.locationDetail || '')}</div>
          </div>
        `;
      }).join('') : '<p class="muted-text" style="margin-top:0.8rem;">No open reports at this building right now.</p>'}
    `;
  }

  function renderSecurityDesk() {
    const queue = $('claimsQueueList');
    const sortedClaims = state.claims.slice().sort(function (a, b) {
      const order = { pending: 0, approved: 1, handed_over: 2, rejected: 3 };
      return (order[a.status] || 9) - (order[b.status] || 9);
    });

    if (!sortedClaims.length) {
      queue.innerHTML = '<div class="muted-text">No claims submitted yet. Click "Claim Item" on any Found listing to test the verification pipeline.</div>';
    } else {
      queue.innerHTML = sortedClaims.map(function (clm) {
        const item = state.items.find(function (i) { return i.id === clm.itemId; });
        if (!item) return '';
        const isAdmin = state.role === 'admin';

        let statusChip = '';
        if (clm.status === 'pending') statusChip = '<span class="badge badge-status-pending">⏳ Pending Review</span>';
        else if (clm.status === 'approved') statusChip = '<span class="badge badge-status-open">✓ Approved • QR Ready</span>';
        else if (clm.status === 'handed_over') statusChip = '<span class="badge badge-status-returned">✓ Handed Over</span>';
        else statusChip = '<span class="badge badge-lost">✕ Rejected</span>';

        let controls = '';
        if (clm.status === 'pending' && isAdmin) {
          controls = `
            <button class="btn btn-sm btn-teal" data-approve-claim="${escapeHtml(clm.id)}">Approve &amp; Issue QR</button>
            <button class="btn btn-sm btn-coral" data-reject-claim="${escapeHtml(clm.id)}">Reject</button>
          `;
        } else if (clm.status === 'approved') {
          controls = `<button class="btn btn-sm btn-primary" data-open-qr="${escapeHtml(clm.id)}">View QR Pass</button>`;
          if (isAdmin) {
            controls += `<button class="btn btn-sm btn-teal" data-handover-claim="${escapeHtml(clm.id)}">Mark Handed Over</button>`;
          }
        } else if (clm.status === 'handed_over' && clm.qrCode) {
          controls = `<button class="btn btn-sm btn-ghost" data-open-qr="${escapeHtml(clm.id)}">Receipt QR</button>`;
        }

        return `
          <div class="claim-card">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <div>
                <strong>${escapeHtml(item.title)}</strong>
                <div class="muted-text">Claim ${escapeHtml(clm.id)} • By ${escapeHtml(clm.claimantName)} (${escapeHtml(clm.claimantId)})</div>
              </div>
              <div style="display:flex;align-items:center;gap:0.45rem;">
                <span class="score-pill">${clm.autoScore}% Answer Match</span>
                ${statusChip}
              </div>
            </div>

            <div class="claim-compare-box">
              <div class="answer-box">
                <div class="muted-text">Claimant's Answer:</div>
                <strong>${escapeHtml(clm.providedAnswer)}</strong>
              </div>
              <div class="answer-box">
                <div class="muted-text">Hidden Finder Secret:</div>
                <strong>${isAdmin ? escapeHtml(item.verificationAnswer || 'No secret set') : '🔒 Visible to Security Desk role'}</strong>
              </div>
            </div>

            <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <span class="muted-text">📍 ${escapeHtml(clm.deskLocation)}</span>
              <div style="display:flex;gap:0.45rem;">${controls}</div>
            </div>
          </div>
        `;
      }).join('');
    }

    // Analytics Chart by Zone
    const maxCount = Math.max(1, ...Data.CAMPUS_ZONES.map(function (z) {
      return state.items.filter(function (i) { return i.zoneId === z.id; }).length;
    }));

    $('analyticsChart').innerHTML = Data.CAMPUS_ZONES.map(function (z) {
      const total = state.items.filter(function (i) { return i.zoneId === z.id; }).length;
      const pct = Math.round((total / maxCount) * 100);
      return `
        <div class="bar-row">
          <div class="bar-label-row">
            <span>${escapeHtml(z.shortName)}</span>
            <span>${total} report${total === 1 ? '' : 's'}</span>
          </div>
          <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
        </div>
      `;
    }).join('');
  }

  function renderAll() {
    applyTheme();
    syncRoleUI();
    renderTopBadges();
    renderNotifications();
    renderStats();
    if (activeView === 'feed') renderFeed();
    else if (activeView === 'matches') renderMatchesView();
    else if (activeView === 'map') renderCampusMap();
    else if (activeView === 'desk') renderSecurityDesk();
  }

  function openReportModal(presetType, presetTitle) {
    $('reportForm').reset();
    uploadedPhotoDataUrl = '';
    $('reportPhotoPreview').classList.add('hidden');
    $('reportDate').value = new Date().toISOString().slice(0, 10);

    const type = presetType === 'found' ? 'found' : 'lost';
    setReportType(type);
    if (presetTitle) $('reportTitle').value = presetTitle;
    openModal('reportModal');
  }

  function setReportType(type) {
    $('reportTypeInput').value = type;
    document.querySelectorAll('#reportTypeToggle .seg-btn').forEach(function (b) {
      b.classList.toggle('active', b.dataset.reportType === type);
    });
  }

  function openItemDetailModal(itemId) {
    const item = state.items.find(function (i) { return i.id === itemId; });
    if (!item) return;

    const cat = Data.getCategory(item.category);
    const zone = Data.getZone(item.zoneId);
    const matches = Matching.findMatchesForItem(item, state.items, 45).slice(0, 3);
    const approvedClaim = getApprovedClaimForItem(item.id);

    $('detailModalTitle').textContent = `${item.type.toUpperCase()} • ${item.id}`;
    $('detailModalBody').innerHTML = `
      <div class="detail-hero">
        <img class="detail-img" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" />
        <div>
          <div style="display:flex;gap:0.4rem;flex-wrap:wrap;margin-bottom:0.45rem;">
            <span class="badge ${item.type === 'lost' ? 'badge-lost' : 'badge-found'}">${item.type.toUpperCase()}</span>
            ${formatStatusBadge(item.status)}
            ${item.urgent ? '<span class="badge badge-urgent">⚡ Urgent</span>' : ''}
          </div>
          <h2 style="margin:0 0 0.4rem;font-size:1.22rem;">${escapeHtml(item.title)}</h2>
          <p style="margin:0 0 0.65rem;color:var(--text-muted);">${escapeHtml(item.description)}</p>
          <div class="item-meta" style="margin-bottom:0.4rem;">
            <span>${cat.icon} ${escapeHtml(cat.label)}</span>
            <span>📍 ${escapeHtml(zone.name)} — ${escapeHtml(item.locationDetail || 'Campus Zone')}</span>
            <span>🛡️ Handover Desk: <strong>${escapeHtml(zone.desk)}</strong></span>
            <span>👤 Reported by ${escapeHtml(item.reporterName)} (${escapeHtml(item.reporterId)}) • ${escapeHtml(item.date)}</span>
            ${item.reward ? `<span>🎁 Note: <strong>${escapeHtml(item.reward)}</strong></span>` : ''}
          </div>
          <div class="tag-row">
            ${(item.tags || []).map(function (t) { return `<span class="tag-chip">#${escapeHtml(t)}</span>`; }).join('')}
          </div>
        </div>
      </div>

      <div style="display:flex;gap:0.6rem;flex-wrap:wrap;margin-bottom:1rem;">
        ${approvedClaim && approvedClaim.qrCode ? `<button class="btn btn-primary" data-open-qr="${escapeHtml(approvedClaim.id)}">Open QR Pickup Pass</button>` : ''}
        ${item.type === 'found' && item.status === 'open' ? `<button class="btn btn-teal" data-claim-item="${escapeHtml(item.id)}">Verify Ownership &amp; Claim</button>` : ''}
        ${item.type === 'lost' && item.status === 'open' ? `<button class="btn btn-primary" data-found-similar="${escapeHtml(item.id)}">I Found This Item</button>` : ''}
        ${state.role === 'admin' && item.status !== 'returned' ? `<button class="btn btn-ghost" data-mark-returned="${escapeHtml(item.id)}">Mark Returned (Admin)</button>` : ''}
      </div>

      <div style="border-top:1px solid var(--border);padding-top:0.85rem;">
        <h4 style="margin:0 0 0.5rem;">✨ Top Smart Matches (${matches.length})</h4>
        ${matches.length ? matches.map(function (m) {
          const cz = Data.getZone(m.candidate.zoneId);
          return `
            <div class="map-item-mini" data-view-item="${escapeHtml(m.candidate.id)}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:0.5rem;">
                <strong>${escapeHtml(m.candidate.title)}</strong>
                <span class="score-pill" style="font-size:0.78rem;padding:0.2rem 0.55rem;">${m.score}% Match</span>
              </div>
              <div class="muted-text">${m.candidate.type.toUpperCase()} • ${escapeHtml(cz.shortName)} • ${escapeHtml(m.reasons.join(', '))}</div>
            </div>
          `;
        }).join('') : '<div class="muted-text">No close opposite-type matches yet.</div>'}
      </div>
    `;

    openModal('detailModal');
  }

  function openClaimModal(itemId) {
    const item = state.items.find(function (i) { return i.id === itemId; });
    if (!item) return;

    closeModal('detailModal');
    $('claimForm').reset();
    $('claimItemId').value = item.id;
    const zone = Data.getZone(item.zoneId);

    $('claimItemSummary').innerHTML = `
      <strong>${escapeHtml(item.title)}</strong><br/>
      <span class="muted-text">Found at ${escapeHtml(zone.name)} • Pickup Desk: ${escapeHtml(zone.desk)}</span>
    `;
    $('claimQuestionText').textContent = item.verificationQuestion
      ? item.verificationQuestion
      : 'Describe one unique detail, serial number, or hidden mark on this item to confirm ownership:';

    openModal('claimModal');
  }

  function openQrModal(claimId) {
    const claim = state.claims.find(function (c) { return c.id === claimId; });
    if (!claim || !claim.qrCode) return;
    const item = state.items.find(function (i) { return i.id === claim.itemId; });

    $('qrCodeLabel').textContent = claim.qrCode;
    $('qrPassMeta').innerHTML = `
      <div><strong>Item:</strong> ${escapeHtml(item ? item.title : claim.itemId)}</div>
      <div><strong>Claimant:</strong> ${escapeHtml(claim.claimantName)} (${escapeHtml(claim.claimantId)})</div>
      <div><strong>Pickup Desk:</strong> ${escapeHtml(claim.deskLocation)}</div>
      <div><strong>Status:</strong> ${claim.status === 'handed_over' ? 'Completed / Handed Over' : 'Ready for Pickup'}</div>
    `;
    QR.renderQRPass($('qrCanvas'), claim.qrCode + '|' + claim.claimantId);
    openModal('qrModal');
  }

  function handlePhotoUpload(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function (ev) {
      const img = new Image();
      img.onload = function () {
        const canvas = document.createElement('canvas');
        const maxW = 540;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        uploadedPhotoDataUrl = canvas.toDataURL('image/jpeg', 0.78);
        const prev = $('reportPhotoPreview');
        prev.src = uploadedPhotoDataUrl;
        prev.classList.remove('hidden');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  }

  function handleReportSubmit(e) {
    e.preventDefault();
    const type = $('reportTypeInput').value;
    const title = $('reportTitle').value.trim();
    const category = $('reportCategory').value;
    const zoneId = $('reportZone').value;
    const locationDetail = $('reportLocationDetail').value.trim();
    const date = $('reportDate').value;
    const tagsRaw = $('reportTags').value;
    const description = $('reportDesc').value.trim();
    const verifyQ = $('reportVerifyQ').value.trim();
    const verifyA = $('reportVerifyA').value.trim();
    const reporterName = $('reportName').value.trim();
    const reporterId = $('reportStudentId').value.trim();
    const reporterContact = $('reportContact').value.trim();
    const reward = $('reportReward').value.trim();
    const urgent = $('reportUrgent').checked;

    const cat = Data.getCategory(category);
    const zone = Data.getZone(zoneId);
    const newId = 'CF-' + state.nextItemSeq++;
    const tags = tagsRaw
      ? tagsRaw.split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean)
      : Matching.tokenize(title).slice(0, 5);

    const newItem = {
      id: newId,
      type: type,
      title: title,
      category: category,
      zoneId: zoneId,
      locationDetail: locationDetail || zone.desk,
      date: date,
      description: description,
      tags: tags,
      reporterName: reporterName,
      reporterId: reporterId,
      reporterContact: reporterContact,
      urgent: urgent,
      reward: reward,
      status: 'open',
      verificationQuestion: verifyQ,
      verificationAnswer: verifyA,
      image: uploadedPhotoDataUrl || Data.createItemIllustration(
        cat.icon,
        type === 'lost' ? '#4338ca' : '#0f766e',
        type === 'lost' ? '#6366f1' : '#14b8a6',
        title.slice(0, 26)
      ),
      createdAt: Date.now()
    };

    state.items.unshift(newItem);

    const matches = Matching.findMatchesForItem(newItem, state.items, 50);
    if (matches.length > 0) {
      const best = matches[0];
      state.notifications.unshift({
        id: 'NTF-' + Date.now(),
        title: `${best.score}% Smart Match Detected!`,
        body: `"${newItem.title}" matches "${best.candidate.title}".`,
        time: 'Just now',
        unread: true,
        targetItemId: best.candidate.id
      });
      showToast(`Published ${newId}! Found a ${best.score}% Smart Match!`);
    } else {
      showToast(`Report ${newId} published to ${zone.shortName}.`);
    }

    closeModal('reportModal');
    persistAndRender();
  }

  function handleClaimSubmit(e) {
    e.preventDefault();
    const itemId = $('claimItemId').value;
    const item = state.items.find(function (i) { return i.id === itemId; });
    if (!item) return;

    const providedAnswer = $('claimAnswerInput').value.trim();
    const claimantName = $('claimNameInput').value.trim();
    const claimantId = $('claimStudentIdInput').value.trim();
    const claimantContact = $('claimEmailInput').value.trim();
    const zone = Data.getZone(item.zoneId);

    const autoScore = Matching.scoreVerificationAnswer(item.verificationAnswer, providedAnswer);
    const claimId = 'CLM-' + state.nextClaimSeq++;
    const instantApprove = item.verificationAnswer && autoScore >= 88;
    const qrCode = instantApprove ? `CF-PASS-${claimId.replace('CLM-', '')}-${zone.id.slice(0, 3).toUpperCase()}` : null;

    const claim = {
      id: claimId,
      itemId: item.id,
      claimantName: claimantName,
      claimantId: claimantId,
      claimantContact: claimantContact,
      providedAnswer: providedAnswer,
      autoScore: autoScore,
      status: instantApprove ? 'approved' : 'pending',
      qrCode: qrCode,
      deskLocation: zone.desk,
      submittedAt: Date.now()
    };

    state.claims.unshift(claim);
    item.status = 'claim_pending';

    state.notifications.unshift({
      id: 'NTF-' + Date.now(),
      title: instantApprove ? 'Claim Auto-Verified — QR Ready!' : 'Claim Queued for Security Desk',
      body: instantApprove
        ? `${claimantName} passed verification (${autoScore}%) for ${item.title}.`
        : `Claim ${claimId} submitted for ${item.title} (${autoScore}% match).`,
      time: 'Just now',
      unread: true,
      targetItemId: item.id
    });

    closeModal('claimModal');
    persistAndRender();

    if (instantApprove) {
      showToast(`Verification passed (${autoScore}%)! QR Pickup Pass issued.`);
      openQrModal(claimId);
    } else {
      showToast(`Claim ${claimId} sent to Security Desk for review.`);
    }
  }

  function approveClaim(claimId) {
    const claim = state.claims.find(function (c) { return c.id === claimId; });
    if (!claim) return;
    const item = state.items.find(function (i) { return i.id === claim.itemId; });
    const zone = item ? Data.getZone(item.zoneId) : Data.CAMPUS_ZONES[0];

    claim.status = 'approved';
    claim.qrCode = `CF-PASS-${claim.id.replace('CLM-', '')}-${zone.id.slice(0, 3).toUpperCase()}`;
    if (item) item.status = 'claim_pending';

    state.notifications.unshift({
      id: 'NTF-' + Date.now(),
      title: 'Claim Approved by Security Desk',
      body: `QR Pass ${claim.qrCode} is ready for ${claim.claimantName}.`,
      time: 'Just now',
      unread: true,
      targetItemId: claim.itemId
    });

    persistAndRender();
    showToast(`Claim ${claim.id} approved! QR Pass generated.`);
    openQrModal(claim.id);
  }

  function rejectClaim(claimId) {
    const claim = state.claims.find(function (c) { return c.id === claimId; });
    if (!claim) return;
    const item = state.items.find(function (i) { return i.id === claim.itemId; });
    claim.status = 'rejected';
    if (item && item.status === 'claim_pending') item.status = 'open';
    persistAndRender();
    showToast(`Claim ${claim.id} rejected; item reopened.`);
  }

  function handoverClaim(claimId) {
    const claim = state.claims.find(function (c) { return c.id === claimId; });
    if (!claim) return;
    const item = state.items.find(function (i) { return i.id === claim.itemId; });
    claim.status = 'handed_over';
    claim.resolvedAt = Date.now();
    if (item) item.status = 'returned';
    persistAndRender();
    showToast(`Handover completed! Item marked as Returned.`);
  }

  function bindEvents() {
    document.querySelectorAll('.nav-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        switchView(tab.dataset.view);
      });
    });

    $('brandHomeBtn').addEventListener('click', function () {
      switchView('feed');
    });

    document.querySelectorAll('.role-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.role = btn.dataset.role;
        persistAndRender();
        showToast(state.role === 'admin' ? 'Switched to Campus Security Desk mode' : 'Switched to Student mode');
      });
    });

    $('themeToggleBtn').addEventListener('click', function () {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      persistAndRender();
    });

    $('notifToggleBtn').addEventListener('click', function (e) {
      e.stopPropagation();
      $('notifPopover').classList.toggle('hidden');
    });

    $('markAllReadBtn').addEventListener('click', function () {
      state.notifications.forEach(function (n) { n.unread = false; });
      persistAndRender();
    });

    document.addEventListener('click', function (e) {
      const pop = $('notifPopover');
      if (!pop.classList.contains('hidden') && !e.target.closest('.notif-wrap')) {
        pop.classList.add('hidden');
      }
    });

    $('notifList').addEventListener('click', function (e) {
      const row = e.target.closest('.notif-item');
      if (!row) return;
      const ntf = state.notifications.find(function (n) { return n.id === row.dataset.notifId; });
      if (ntf) ntf.unread = false;
      $('notifPopover').classList.add('hidden');
      persistAndRender();
      if (row.dataset.targetItem) openItemDetailModal(row.dataset.targetItem);
    });

    $('openReportBtn').addEventListener('click', function () { openReportModal('lost'); });
    $('quickReportLostBtn').addEventListener('click', function () { openReportModal('lost'); });
    $('quickReportFoundBtn').addEventListener('click', function () { openReportModal('found'); });
    $('reportFromMatchBtn').addEventListener('click', function () { openReportModal('found'); });
    $('openMatchesFromHeroBtn').addEventListener('click', function () { switchView('matches'); });

    $('resetDemoBtn').addEventListener('click', function () {
      state = Data.resetState();
      activeFilters = { search: '', type: 'all', category: 'all', zone: 'all', status: 'active', sort: 'newest' };
      $('searchInput').value = '';
      $('categoryFilter').value = 'all';
      $('zoneFilter').value = 'all';
      $('statusFilter').value = 'active';
      $('sortSelect').value = 'newest';
      document.querySelectorAll('#typeFilterGroup .seg-btn').forEach(function (b) {
        b.classList.toggle('active', b.dataset.type === 'all');
      });
      renderAll();
      showToast('Demo dataset reset to clean campus state.');
    });

    $('searchInput').addEventListener('input', function (e) {
      activeFilters.search = e.target.value;
      renderFeed();
    });

    document.querySelectorAll('#typeFilterGroup .seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeFilters.type = btn.dataset.type;
        document.querySelectorAll('#typeFilterGroup .seg-btn').forEach(function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderFeed();
      });
    });

    $('categoryFilter').addEventListener('change', function (e) { activeFilters.category = e.target.value; renderFeed(); });
    $('zoneFilter').addEventListener('change', function (e) { activeFilters.zone = e.target.value; renderFeed(); });
    $('statusFilter').addEventListener('change', function (e) { activeFilters.status = e.target.value; renderFeed(); });
    $('sortSelect').addEventListener('change', function (e) { activeFilters.sort = e.target.value; renderFeed(); });

    document.querySelectorAll('#reportTypeToggle .seg-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setReportType(btn.dataset.reportType);
      });
    });

    $('reportPhoto').addEventListener('change', function (e) {
      handlePhotoUpload(e.target.files[0]);
    });

    $('reportForm').addEventListener('submit', handleReportSubmit);
    $('claimForm').addEventListener('submit', handleClaimSubmit);

    $('downloadQrBtn').addEventListener('click', function () {
      const canvas = $('qrCanvas');
      const link = document.createElement('a');
      link.download = ($('qrCodeLabel').textContent || 'campusfind-pass') + '.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    });

    // Global delegated clicks for dynamic cards, map pins, modals, and desk actions
    document.addEventListener('click', function (e) {
      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        closeModal(closeBtn.dataset.closeModal);
        return;
      }

      if (e.target.classList.contains('modal-backdrop')) {
        e.target.classList.add('hidden');
        return;
      }

      const viewEl = e.target.closest('[data-view-item]');
      if (viewEl && !e.target.closest('button[data-claim-item], button[data-open-qr], button[data-found-similar]')) {
        openItemDetailModal(viewEl.dataset.viewItem);
        return;
      }

      const claimBtn = e.target.closest('[data-claim-item]');
      if (claimBtn) {
        openClaimModal(claimBtn.dataset.claimItem);
        return;
      }

      const foundSimBtn = e.target.closest('[data-found-similar]');
      if (foundSimBtn) {
        const lostItem = state.items.find(function (i) { return i.id === foundSimBtn.dataset.foundSimilar; });
        closeModal('detailModal');
        openReportModal('found', lostItem ? lostItem.title : '');
        if (lostItem) {
          $('reportCategory').value = lostItem.category;
          $('reportZone').value = lostItem.zoneId;
        }
        return;
      }

      const qrBtn = e.target.closest('[data-open-qr]');
      if (qrBtn) {
        closeModal('detailModal');
        openQrModal(qrBtn.dataset.openQr);
        return;
      }

      const markRetBtn = e.target.closest('[data-mark-returned]');
      if (markRetBtn) {
        const item = state.items.find(function (i) { return i.id === markRetBtn.dataset.markReturned; });
        if (item) {
          item.status = 'returned';
          closeModal('detailModal');
          persistAndRender();
          showToast(`Item ${item.id} marked as Returned.`);
        }
        return;
      }

      const zonePin = e.target.closest('[data-map-zone]');
      if (zonePin) {
        selectedZoneId = zonePin.dataset.mapZone;
        renderCampusMap();
        return;
      }

      const filterZoneBtn = e.target.closest('[data-filter-zone]');
      if (filterZoneBtn) {
        activeFilters.zone = filterZoneBtn.dataset.filterZone;
        $('zoneFilter').value = activeFilters.zone;
        switchView('feed');
        return;
      }

      const approveBtn = e.target.closest('[data-approve-claim]');
      if (approveBtn) { approveClaim(approveBtn.dataset.approveClaim); return; }

      const rejectBtn = e.target.closest('[data-reject-claim]');
      if (rejectBtn) { rejectClaim(rejectBtn.dataset.rejectClaim); return; }

      const handoverBtn = e.target.closest('[data-handover-claim]');
      if (handoverBtn) { handoverClaim(handoverBtn.dataset.handoverClaim); return; }
    });
  }

  function init() {
    populateSelects();
    bindEvents();
    renderAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
