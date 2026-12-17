/* ==========================================================================
   app.js — Logik Antara Muka Portal Mesyuarat Jabatan
   ========================================================================== */

(function () {
  'use strict';

  const Store = window.MeetingStore;
  let activeTab = 'dashboard';
  let pendingFile = null;
  let currentPreviewMinute = null;
  let activeObjectUrl = null;
  let detectedNetworkInfo = null;
  let customQrBaseUrl = '';

  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatBytes(bytes) {
    if (!bytes) return '0 KB';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function nowTimeStr() {
    const d = new Date();
    return d.toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  function initials(name) {
    const clean = (name || 'P').replace(/^(En\.|Pn\.|Cik|Tn\.|Hj\.|Dr\.)\s+/i, '').trim();
    const parts = clean.split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }

  function showToast(msg) {
    const container = $('#toast-container');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => {
      el.remove();
    }, 3200);
  }

  function switchTab(tabId) {
    activeTab = tabId;
    $$('.nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });
    $$('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === 'tab-' + tabId);
    });
  }

  // ==================== RENDER KESELURUHAN ====================
  function renderAll(state) {
    renderProfileUI();
    renderHero(state);
    renderNavBadges(state);
    renderKPIs(state);
    renderRoomMap(state);
    renderAgendaList(state);
    renderAttendanceDonut(state);
    renderStatusBars(state);
    renderLiveHighlights(state);
    renderMinutesList(state);
    renderSeatSelector(state);
    renderAttendanceTable(state);
    renderFeedbackList(state);
    renderProposalsList(state);
    renderCommentsStream(state);
    if (!$('#modal-meetings').hidden) {
      renderMeetingsSwitcher(state);
    }
    if (!$('#modal-projector').hidden) {
      renderProjectorModal(state);
    }
  }

  function renderProfileUI() {
    const prof = Store.getProfile();
    $('#current-user-name').textContent = prof.name;
    $('#current-user-role').textContent = prof.role;
    $('#current-user-initials').textContent = initials(prof.name);
    $('#composer-user-label').textContent = `${prof.name} (${prof.unit})`;

    const fbAuthor = $('#fb-author');
    if (fbAuthor && !fbAuthor.value) fbAuthor.value = prof.name;
    const minitAuthor = $('#minit-author');
    if (minitAuthor && !minitAuthor.value) minitAuthor.value = prof.name;
  }

  function renderHero(state) {
    const m = state.meeting;
    $('#hero-status-text').textContent = m.status || 'MESYUARAT LIVE';
    $('#hero-siri').textContent = m.siri;
    $('#hero-title').textContent = m.title;
    $('#hero-datetime').textContent = m.datetime;
    $('#hero-location').textContent = m.location;
    $('#hero-chair').textContent = m.chair;
    $('#hero-secretary').textContent = m.secretary;
    $('#room-presenter-name').textContent = m.chair;

    const activeAg = state.agendas.find((a) => a.id === m.activeAgendaId) || state.agendas[0];
    const agText = activeAg ? activeAg.text : 'Tiada agenda aktif';
    $('#hero-active-agenda').textContent = agText;
    $('#proj-mini-title').textContent = m.title;
    $('#proj-mini-agenda').textContent = agText;

    $('#sync-status-label').textContent = Store.isLanSyncActive()
      ? 'Pelayan LAN Live Aktif'
      : 'Sinkronisasi Langsung Aktif (Pelayar)';
  }

  function renderNavBadges(state) {
    $('#badge-minit').textContent = state.minutes.length;
    const presentCount = state.attendance.filter((a) => a.status.startsWith('Hadir')).length;
    $('#badge-kehadiran').textContent = presentCount;
    $('#badge-maklumbalas').textContent = state.feedbacks.length;
    $('#badge-live').textContent = state.proposals.length + state.comments.length;
  }

  function renderKPIs(state) {
    const total = state.attendance.length || 1;
    const physical = state.attendance.filter((a) => a.status === 'Hadir Fizikal').length;
    const online = state.attendance.filter((a) => a.status === 'Hadir Dalam Talian').length;
    const present = physical + online;
    const pct = Math.round((present / total) * 100);

    $('#kpi-attendance-count').textContent = `${present} / ${state.attendance.length}`;
    $('#kpi-quorum-pct').textContent = `${pct}% Kuorum`;
    $('#kpi-quorum-bar').style.width = `${pct}%`;
    $('#kpi-attendance-sub').textContent = `${physical} fizikal di bilik • ${online} dalam talian`;

    const verifiedMins = state.minutes.filter((m) => m.status === 'Disahkan').length;
    $('#kpi-minutes-count').textContent = state.minutes.length;
    $('#kpi-minutes-verified').textContent = `${verifiedMins} Disahkan`;
    $('#kpi-minutes-latest').textContent = state.minutes[0]
      ? `Terkini: ${state.minutes[0].siri} (${state.minutes[0].date})`
      : 'Tiada minit dimuat naik lagi';

    const fbDone = state.feedbacks.filter((f) => f.status === 'Selesai').length;
    const fbInProg = state.feedbacks.filter((f) => f.status === 'Dalam Tindakan').length;
    const fbNew = state.feedbacks.filter((f) => f.status === 'Baru').length;
    $('#kpi-feedback-count').textContent = state.feedbacks.length;
    $('#kpi-feedback-done').textContent = `${fbDone} Selesai`;
    $('#kpi-feedback-sub').textContent = `${fbInProg} dalam tindakan • ${fbNew} baru`;

    const totalVotes = state.proposals.reduce((sum, p) => sum + (p.votes || 0), 0);
    $('#kpi-live-count').textContent = state.proposals.length + state.comments.length;
    $('#kpi-votes-count').textContent = `${totalVotes} Undian`;
    $('#kpi-live-sub').textContent = `${state.proposals.length} cadangan • ${state.comments.length} komen live`;

    $('#wb-feedback-num').textContent = `${state.feedbacks.length} item`;
    $('#wb-proposal-num').textContent = `${state.proposals.length} idea`;
    $('#wb-comment-num').textContent = `${state.comments.length} mesej`;
  }

  // ==================== PELAN MEJA BENTUK-U ====================
  function renderRoomMap(state) {
    const arena = $('#u-table-arena');
    const bySeat = new Map();
    const onlineUsers = [];

    state.attendance.forEach((a) => {
      if (a.status === 'Hadir Fizikal' && a.seat) {
        bySeat.set(Number(a.seat), a);
      } else if (a.status === 'Hadir Dalam Talian') {
        onlineUsers.push(a);
      }
    });

    function buildSeatHtml(seatNum) {
      const occ = bySeat.get(seatNum);
      if (!occ) {
        return `
          <button class="seat-chip status-empty" type="button" data-seat-click="${seatNum}" title="Kerusi #${seatNum} kosong — klik untuk daftar masuk">
            <span class="seat-num">${seatNum}</span>
            <span class="seat-info">
              <strong>Kerusi Kosong</strong>
              <small>Klik daftar masuk</small>
            </span>
          </button>`;
      }
      return `
        <button class="seat-chip status-present" type="button" data-seat-click="${seatNum}" title="${escapeHtml(occ.name)} (${escapeHtml(occ.unit)})">
          <span class="seat-num">${seatNum}</span>
          <span class="seat-info">
            <strong>${escapeHtml(occ.name)}</strong>
            <small>${escapeHtml(occ.unit)}</small>
          </span>
        </button>`;
    }

    const leftSeats = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(buildSeatHtml).join('');
    const bottomSeats = [10, 11, 12, 13].map(buildSeatHtml).join('');
    const rightSeats = [14, 15, 16, 17, 18, 19, 20, 21, 22].map(buildSeatHtml).join('');
    const physicalTotal = Array.from(bySeat.keys()).length;

    arena.innerHTML = `
      <div class="u-wing-left">
        <div class="seat-column">${leftSeats}</div>
        <div class="oak-slab oak-slab-vertical" aria-hidden="true"></div>
      </div>
      <div class="u-center-void">
        <span>Meja Kayu Oak Bentuk-U</span>
        <strong>${physicalTotal} / ${Store.TOTAL_U_SEATS}</strong>
        <small>Kerusi fizikal terisi</small>
      </div>
      <div class="u-wing-right">
        <div class="oak-slab oak-slab-vertical" aria-hidden="true"></div>
        <div class="seat-column">${rightSeats}</div>
      </div>
      <div class="u-wing-bottom">
        <div class="oak-slab oak-slab-horizontal" aria-hidden="true"></div>
        <div class="seat-row">${bottomSeats}</div>
      </div>
    `;

    const chipsEl = $('#online-attendees-chips');
    if (onlineUsers.length === 0) {
      chipsEl.innerHTML = '<span class="card-sub">Tiada peserta dalam talian buat masa ini.</span>';
    } else {
      chipsEl.innerHTML = onlineUsers
        .map((u) => `<span class="online-pill">&bull; ${escapeHtml(u.name)} (${escapeHtml(u.unit)})</span>`)
        .join('');
    }
  }

  // ==================== AGENDA & CARTA SVG ====================
  function renderAgendaList(state) {
    const list = $('#dashboard-agenda-list');
    if (state.agendas.length === 0) {
      list.innerHTML = '<li class="empty-state">Tiada agenda. Klik "+ Agenda" untuk menambah intipati mesyuarat.</li>';
      return;
    }
    list.innerHTML = state.agendas
      .map((ag, idx) => {
        const isActive = ag.id === state.meeting.activeAgendaId;
        return `
          <li class="agenda-item ${isActive ? 'active-agenda' : ''}" data-agenda-id="${escapeHtml(ag.id)}">
            <div class="agenda-text">
              <span class="agenda-num">${idx + 1}</span>
              <span>${escapeHtml(ag.text)}</span>
            </div>
            <div class="agenda-actions">
              ${isActive ? '<span class="agenda-active-tag">LIVE</span>' : ''}
              <button class="agenda-mini-btn" type="button" data-edit-agenda="${escapeHtml(ag.id)}" title="Sunting agenda">Sunting</button>
              <button class="agenda-mini-btn del" type="button" data-del-agenda="${escapeHtml(ag.id)}" title="Padam agenda">&times;</button>
            </div>
          </li>`;
      })
      .join('');
  }

  function renderMeetingsSwitcher(state) {
    const container = $('#meetings-switcher-list');
    const sessions = Object.values(state.savedSessions || {});
    if (sessions.length === 0) {
      container.innerHTML = '<div class="empty-state">Tiada sesi tersimpan.</div>';
      return;
    }
    container.innerHTML = sessions
      .map((ses) => {
        const isCurrent = ses.id === state.activeSessionId;
        const m = ses.meeting || {};
        return `
          <div class="meeting-session-card ${isCurrent ? 'is-current' : ''}">
            <div>
              <strong>${escapeHtml(m.title || 'Mesyuarat Tanpa Tajuk')}</strong>
              <div class="minute-meta">${escapeHtml(m.siri || '-')} &bull; ${escapeHtml(m.datetime || '-')} &bull; ${(ses.agendas || []).length} agenda</div>
            </div>
            <div class="btn-group">
              ${
                isCurrent
                  ? '<span class="badge badge-indigo">Sedang Dibuka</span>'
                  : `<button class="btn btn-primary btn-xs" type="button" data-switch-session="${escapeHtml(ses.id)}">Buka Mesyuarat</button>`
              }
              ${
                sessions.length > 1
                  ? `<button class="btn btn-danger-soft btn-xs" type="button" data-delete-session="${escapeHtml(ses.id)}">Padam</button>`
                  : ''
              }
            </div>
          </div>`;
      })
      .join('');
  }

  function renderAttendanceDonut(state) {
    const container = $('#chart-attendance-donut');
    const counts = {
      'Hadir Fizikal': state.attendance.filter((a) => a.status === 'Hadir Fizikal').length,
      'Hadir Dalam Talian': state.attendance.filter((a) => a.status === 'Hadir Dalam Talian').length,
      'Tidak Hadir': state.attendance.filter((a) => a.status === 'Tidak Hadir').length,
      'Belum Sah': state.attendance.filter((a) => a.status === 'Belum Sah').length
    };
    const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
    const segments = [
      { label: 'Hadir Fizikal', val: counts['Hadir Fizikal'], color: '#257A56' },
      { label: 'Dalam Talian', val: counts['Hadir Dalam Talian'], color: '#2563EB' },
      { label: 'Tidak Hadir', val: counts['Tidak Hadir'], color: '#C64628' },
      { label: 'Belum Sah', val: counts['Belum Sah'], color: '#D1C7B8' }
    ];

    const r = 48;
    const c = 2 * Math.PI * r;
    let offset = 0;
    const circles = segments
      .filter((s) => s.val > 0)
      .map((s) => {
        const len = (s.val / total) * c;
        const el = `<circle cx="64" cy="64" r="${r}" fill="none" stroke="${s.color}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${c.toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 64 64)" />`;
        offset += len;
        return el;
      })
      .join('');

    const presentPct = Math.round(((counts['Hadir Fizikal'] + counts['Hadir Dalam Talian']) / total) * 100);

    container.innerHTML = `
      <svg width="128" height="128" viewBox="0 0 128 128" role="img" aria-label="Carta Pecahan Kehadiran">
        <circle cx="64" cy="64" r="${r}" fill="none" stroke="#EFE8DD" stroke-width="18" />
        ${circles}
        <text x="64" y="61" text-anchor="middle" font-size="18" font-weight="800" fill="#241A13">${presentPct}%</text>
        <text x="64" y="76" text-anchor="middle" font-size="10" font-weight="600" fill="#6C5C4F">Hadir</text>
      </svg>
      <div class="chart-legend">
        ${segments
          .map(
            (s) => `
          <div class="chart-legend-row">
            <span class="chart-legend-left"><i class="dot" style="background:${s.color}"></i> ${s.label}</span>
            <strong>${s.val}</strong>
          </div>`
          )
          .join('')}
      </div>`;
  }

  function renderStatusBars(state) {
    const container = $('#chart-status-bars');
    const items = [
      { label: 'Maklumbalas Selesai', val: state.feedbacks.filter((f) => f.status === 'Selesai').length, max: Math.max(state.feedbacks.length, 1), color: '#257A56' },
      { label: 'Maklumbalas Dalam Tindakan', val: state.feedbacks.filter((f) => f.status === 'Dalam Tindakan').length, max: Math.max(state.feedbacks.length, 1), color: '#EE9B22' },
      { label: 'Maklumbalas Baru / Isu', val: state.feedbacks.filter((f) => f.status === 'Baru').length, max: Math.max(state.feedbacks.length, 1), color: '#C64628' },
      { label: 'Cadangan Diterima', val: state.proposals.filter((p) => p.status === 'Diterima').length, max: Math.max(state.proposals.length, 1), color: '#3B2E7E' }
    ];

    container.innerHTML = items
      .map((it) => {
        const pct = Math.round((it.val / it.max) * 100);
        return `
          <div class="bar-row">
            <div class="bar-row-head">
              <span>${it.label}</span>
              <span>${it.val} / ${it.max}</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${pct}%; background:${it.color}"></div>
            </div>
          </div>`;
      })
      .join('');
  }

  function renderLiveHighlights(state) {
    const el = $('#dashboard-live-highlights');
    const latestComments = [...state.comments].slice(-3).reverse();
    if (latestComments.length === 0) {
      el.innerHTML = '<div class="empty-state">Belum ada komen live.</div>';
      return;
    }
    el.innerHTML = latestComments
      .map(
        (c) => `
      <div class="highlight-item">
        <div class="highlight-head">
          <strong>${escapeHtml(c.author)} <span class="badge badge-indigo">${escapeHtml(c.tag)}</span></strong>
          <span class="comment-time">${escapeHtml(c.time)}</span>
        </div>
        <p>${escapeHtml(c.text)}</p>
      </div>`
      )
      .join('');
  }

  // ==================== MODUL MINIT MESYUARAT ====================
  function renderMinutesList(state) {
    const listEl = $('#minutes-list');
    const q = ($('#minit-search').value || '').trim().toLowerCase();
    const statusFilter = $('#minit-filter-status').value;

    const filtered = state.minutes.filter((m) => {
      const matchText = !q || m.title.toLowerCase().includes(q) || m.siri.toLowerCase().includes(q) || (m.author || '').toLowerCase().includes(q);
      const matchStatus = statusFilter === 'all' || m.status === statusFilter;
      return matchText && matchStatus;
    });

    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Tiada rekod minit mesyuarat yang sepadan.</div>';
      return;
    }

    listEl.innerHTML = filtered
      .map((m) => {
        const badgeClass = m.status === 'Disahkan' ? 'badge-sage' : m.status === 'Untuk Semakan' ? 'badge-amber' : 'badge-neutral';
        return `
          <article class="minute-card">
            <div class="minute-top">
              <div class="minute-title-wrap">
                <span class="file-type-badge">${escapeHtml(m.fileType || 'DOC')}</span>
                <div>
                  <h3>${escapeHtml(m.title)}</h3>
                  <p class="minute-meta">${escapeHtml(m.siri)} &bull; Tarikh: ${escapeHtml(m.date)} &bull; Penyedia: ${escapeHtml(m.author)} &bull; ${formatBytes(m.fileSize)}</p>
                </div>
              </div>
              <span class="badge ${badgeClass}">${escapeHtml(m.status)}</span>
            </div>
            ${m.summary ? `<div class="minute-summary">${escapeHtml(m.summary)}</div>` : ''}
            <div class="minute-actions">
              <span class="minute-meta">Fail: <strong>${escapeHtml(m.fileName || 'minit.txt')}</strong></span>
              <div class="btn-group">
                <button class="btn btn-soft btn-xs" type="button" data-preview-minit="${escapeHtml(m.id)}">Pratonton</button>
                <button class="btn btn-soft btn-xs" type="button" data-download-minit="${escapeHtml(m.id)}">Muat Turun</button>
                ${m.status !== 'Disahkan' ? `<button class="btn btn-primary btn-xs" type="button" data-verify-minit="${escapeHtml(m.id)}">Sahkan Minit</button>` : ''}
                <button class="btn btn-danger-soft btn-xs" type="button" data-delete-minit="${escapeHtml(m.id)}">Padam</button>
              </div>
            </div>
          </article>`;
      })
      .join('');
  }

  async function resolveMinuteBlob(minute) {
    if (minute.hasStoredBlob) {
      const record = await Store.getMinuteFile(minute.id);
      if (record && record.data) {
        return new Blob([record.data], { type: record.type || 'application/octet-stream' });
      }
    }
    const content =
      minute.sampleContent ||
      `${minute.title}\nSiri: ${minute.siri}\nTarikh: ${minute.date}\nPenyedia: ${minute.author}\n\nRingkasan:\n${minute.summary || '-'}\n`;
    return new Blob([content], { type: 'text/plain;charset=utf-8' });
  }

  async function openMinutePreview(minuteId) {
    const state = Store.getState();
    const m = state.minutes.find((x) => x.id === minuteId);
    if (!m) return;
    currentPreviewMinute = m;

    if (activeObjectUrl) {
      URL.revokeObjectURL(activeObjectUrl);
      activeObjectUrl = null;
    }

    $('#preview-modal-title').textContent = m.title;
    $('#preview-modal-meta').textContent = `${m.siri} • Tarikh: ${m.date} • Status: ${m.status}`;
    const body = $('#preview-modal-body');
    body.innerHTML = '<p class="card-sub">Memuatkan pratonton fail...</p>';
    $('#modal-preview').hidden = false;

    const blob = await resolveMinuteBlob(m);
    const ft = (m.fileType || '').toUpperCase();

    if (ft === 'PDF' || blob.type === 'application/pdf') {
      activeObjectUrl = URL.createObjectURL(blob);
      body.innerHTML = `<iframe class="preview-iframe" src="${activeObjectUrl}" title="Pratonton PDF Minit"></iframe>`;
    } else if (['PNG', 'JPG', 'JPEG'].includes(ft) || blob.type.startsWith('image/')) {
      activeObjectUrl = URL.createObjectURL(blob);
      body.innerHTML = `<img src="${activeObjectUrl}" alt="${escapeHtml(m.title)}" style="max-width:100%;border-radius:10px;" />`;
    } else if (ft === 'TXT' || ft === 'MD' || blob.type.startsWith('text/')) {
      const txt = await blob.text();
      body.innerHTML = `<div class="preview-text">${escapeHtml(txt)}</div>`;
    } else {
      body.innerHTML = `
        <div class="info-box">
          <strong>Pratonton terus tidak disokong untuk format .${escapeHtml(ft)} dalam pelayar</strong>
          <p>Fail asal (<strong>${escapeHtml(m.fileName)}</strong>, ${formatBytes(m.fileSize)}) disimpan dengan selamat. Sila klik <strong>Muat Turun Fail Asal</strong> di bawah untuk membukanya dalam Microsoft Word atau aplikasi dokumen anda.</p>
          ${m.summary ? `<p style="margin-top:10px"><strong>Ringkasan:</strong> ${escapeHtml(m.summary)}</p>` : ''}
        </div>`;
    }
  }

  async function downloadMinute(minuteId) {
    const m = Store.getState().minutes.find((x) => x.id === minuteId);
    if (!m) return;
    const blob = await resolveMinuteBlob(m);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = m.fileName || `${m.siri.replace(/\W+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Memuat turun ${a.download}`);
  }

  // ==================== MODUL KEHADIRAN ====================
  function renderSeatSelector(state) {
    const sel = $('#att-seat');
    const currentVal = sel.value || 'auto';
    const occupied = new Map();
    state.attendance.forEach((a) => {
      if (a.status === 'Hadir Fizikal' && a.seat) {
        occupied.set(Number(a.seat), a.name);
      }
    });

    let opts = '<option value="auto">Automatik (Kerusi Kosong Terdekat)</option>';
    for (let i = 1; i <= Store.TOTAL_U_SEATS; i++) {
      const wing = i <= 9 ? 'Sayap Kiri' : i <= 13 ? 'Hadapan' : 'Sayap Kanan';
      const occ = occupied.get(i);
      opts += `<option value="${i}">Kerusi #${i} (${wing})${occ ? ' — Diduduki: ' + escapeHtml(occ) : ' — Kosong'}</option>`;
    }
    sel.innerHTML = opts;
    if (Array.from(sel.options).some((o) => o.value === currentVal)) {
      sel.value = currentVal;
    }

    const dl = $('#member-names-list');
    if (dl) {
      const seen = new Set();
      const names = [];
      (Store.HOSPITAL_BALING_MEMBERS || []).forEach((m) => {
        if (!seen.has(m.name)) {
          seen.add(m.name);
          names.push(m.name);
        }
      });
      state.attendance.forEach((a) => {
        if (a.name && !seen.has(a.name)) {
          seen.add(a.name);
          names.push(a.name);
        }
      });
      dl.innerHTML = names.map((n) => `<option value="${escapeHtml(n)}"></option>`).join('');
    }
  }

  function renderAttendanceTable(state) {
    const q = ($('#att-search').value || '').trim().toLowerCase();
    const filter = $('#att-filter').value;
    const tbody = $('#attendance-table-body');

    const physical = state.attendance.filter((a) => a.status === 'Hadir Fizikal').length;
    const online = state.attendance.filter((a) => a.status === 'Hadir Dalam Talian').length;
    const absent = state.attendance.filter((a) => a.status === 'Tidak Hadir').length;
    $('#attendance-summary-line').textContent = `Jumlah: ${state.attendance.length} rekod • ${physical} Fizikal • ${online} Dalam Talian • ${absent} Tidak Hadir`;

    const rows = state.attendance.filter((a) => {
      const matchQ = !q || a.name.toLowerCase().includes(q) || a.unit.toLowerCase().includes(q) || (a.role || '').toLowerCase().includes(q);
      const matchF = filter === 'all' || a.status === filter;
      return matchQ && matchF;
    });

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:var(--walnut-muted)">Tiada rekod kehadiran yang sepadan.</td></tr>';
      return;
    }

    tbody.innerHTML = rows
      .map((a) => {
        const badgeCls =
          a.status === 'Hadir Fizikal'
            ? 'badge-sage'
            : a.status === 'Hadir Dalam Talian'
            ? 'badge-sky'
            : a.status === 'Tidak Hadir'
            ? 'badge-coral'
            : 'badge-neutral';
        const seatTxt = a.status === 'Hadir Fizikal' && a.seat ? `Kerusi #${a.seat}` : a.status === 'Hadir Dalam Talian' ? 'Online' : '-';
        return `
          <tr>
            <td>
              <strong>${escapeHtml(a.name)}</strong>
              ${a.note ? `<div class="minute-meta">${escapeHtml(a.note)}</div>` : ''}
            </td>
            <td>${escapeHtml(a.unit)}<div class="minute-meta">${escapeHtml(a.role || '-')}</div></td>
            <td>${seatTxt}</td>
            <td><span class="badge ${badgeCls}">${escapeHtml(a.status)}</span></td>
            <td>${escapeHtml(a.time || '-')}</td>
            <td>
              <button class="btn btn-danger-soft btn-xs" type="button" data-delete-att="${escapeHtml(a.id)}">Padam</button>
            </td>
          </tr>`;
      })
      .join('');
  }

  // ==================== MODUL MAKLUMBALAS ====================
  function renderFeedbackList(state) {
    const listEl = $('#feedback-list');
    const stFilter = $('#fb-filter-status').value;
    const catFilter = $('#fb-filter-category').value;

    const rows = state.feedbacks.filter((f) => {
      return (stFilter === 'all' || f.status === stFilter) && (catFilter === 'all' || f.category === catFilter);
    });

    if (rows.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Tiada maklumbalas dalam penapis ini.</div>';
      return;
    }

    listEl.innerHTML = rows
      .map((f) => {
        const stCls = f.status === 'Selesai' ? 'badge-sage' : f.status === 'Dalam Tindakan' ? 'badge-amber' : 'badge-coral';
        return `
          <article class="feedback-card priority-${escapeHtml(f.priority)}">
            <div class="feedback-card-head">
              <span class="badge badge-indigo">${escapeHtml(f.category)}</span>
              <span class="badge ${stCls}">${escapeHtml(f.status)}</span>
            </div>
            <h3>${escapeHtml(f.title)}</h3>
            ${f.ref ? `<span class="minute-meta">Rujukan: ${escapeHtml(f.ref)}</span>` : ''}
            <p>${escapeHtml(f.detail)}</p>
            <div class="feedback-response-box">
              <label for="fb-resp-${escapeHtml(f.id)}">Maklum Balas (Tindakan: ${escapeHtml(f.pic || '-')})</label>
              <div class="feedback-response-row">
                <input type="text" id="fb-resp-${escapeHtml(f.id)}" value="${escapeHtml(f.picResponse || '')}" placeholder="Belum diisi — taip maklum balas terkini..." />
                <button class="btn btn-soft btn-xs" type="button" data-save-fb-resp="${escapeHtml(f.id)}">Simpan</button>
              </div>
            </div>
            <div class="feedback-foot">
              <span>Oleh: <strong>${escapeHtml(f.author)}</strong><br/>Tindakan: ${escapeHtml(f.pic || '-')}</span>
              <select class="input-select" data-fb-status="${escapeHtml(f.id)}" aria-label="Tukar status maklumbalas">
                <option value="Baru" ${f.status === 'Baru' ? 'selected' : ''}>Baru</option>
                <option value="Dalam Tindakan" ${f.status === 'Dalam Tindakan' ? 'selected' : ''}>Dalam Tindakan</option>
                <option value="Selesai" ${f.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
              </select>
            </div>
          </article>`;
      })
      .join('');
  }

  // ==================== MODUL CADANGAN & KOMEN LIVE ====================
  function renderProposalsList(state) {
    const listEl = $('#proposals-list');
    const sortBy = $('#prop-sort').value;
    const voted = Store.getVotedIds();

    const sorted = [...state.proposals].sort((a, b) => {
      if (sortBy === 'newest') return (b.createdAt || 0) - (a.createdAt || 0);
      return (b.votes || 0) - (a.votes || 0);
    });

    if (sorted.length === 0) {
      listEl.innerHTML = '<div class="empty-state">Belum ada cadangan dikemukakan. Jadilah peserta pertama!</div>';
      return;
    }

    listEl.innerHTML = sorted
      .map((p) => {
        const isVoted = voted.includes(p.id);
        const stCls = p.status === 'Diterima' ? 'badge-sage' : p.status === 'KIV' ? 'badge-neutral' : 'badge-amber';
        return `
          <article class="proposal-card">
            <button class="vote-box ${isVoted ? 'voted' : ''}" type="button" data-vote-prop="${escapeHtml(p.id)}" title="Sokong / Undi cadangan ini">
              <span>&#9650;</span>
              <strong>${p.votes || 0}</strong>
              <span>UNDI</span>
            </button>
            <div class="proposal-body">
              <div class="proposal-top">
                <span class="badge badge-indigo">${escapeHtml(p.category)}</span>
                <select class="input-select" data-prop-status="${escapeHtml(p.id)}" aria-label="Status cadangan">
                  <option value="Dalam Pertimbangan" ${p.status === 'Dalam Pertimbangan' ? 'selected' : ''}>Dalam Pertimbangan</option>
                  <option value="Diterima" ${p.status === 'Diterima' ? 'selected' : ''}>Diterima</option>
                  <option value="KIV" ${p.status === 'KIV' ? 'selected' : ''}>KIV</option>
                </select>
              </div>
              <h3>${escapeHtml(p.title)}</h3>
              <p class="card-sub">${escapeHtml(p.desc)}</p>
              <div class="proposal-meta">
                <span>Dicadang oleh <strong>${escapeHtml(p.author)}</strong></span>
                <span class="badge ${stCls}">${escapeHtml(p.status)}</span>
              </div>
            </div>
          </article>`;
      })
      .join('');
  }

  function renderCommentsStream(state) {
    const stream = $('#comments-stream');
    const pinBanner = $('#pinned-comment-banner');
    const tagFilter = $('#comment-filter-tag').value;

    const pinned = state.comments.find((c) => c.pinned);
    if (pinned) {
      pinBanner.hidden = false;
      pinBanner.innerHTML = `
        <div><strong>&#128204; Mesej Disemat (Pengerusi):</strong> ${escapeHtml(pinned.author)} — "${escapeHtml(pinned.text)}"</div>
        <button class="btn btn-xs btn-soft" type="button" data-pin-comment="${escapeHtml(pinned.id)}">Nyahsemat</button>`;
    } else {
      pinBanner.hidden = true;
    }

    const filtered = state.comments.filter((c) => tagFilter === 'all' || c.tag === tagFilter);
    if (filtered.length === 0) {
      stream.innerHTML = '<div class="empty-state">Tiada komen dalam aliran buat masa ini.</div>';
      return;
    }

    stream.innerHTML = filtered
      .map((c) => {
        const reacts = ['👍', '💡', '✅', '👏']
          .map((emo) => {
            const count = (c.reactions && c.reactions[emo]) || 0;
            return `<button class="react-btn" type="button" data-react-id="${escapeHtml(c.id)}" data-react-emo="${emo}">${emo}${count > 0 ? ' ' + count : ''}</button>`;
          })
          .join('');
        const tagCls =
          c.tag === 'Soalan' ? 'badge-amber' : c.tag === 'Sokongan' ? 'badge-sage' : c.tag === 'Tindakan' ? 'badge-coral' : 'badge-indigo';
        return `
          <div class="comment-bubble">
            <div class="comment-head">
              <div class="comment-author">
                <strong>${escapeHtml(c.author)}</strong>
                <span class="badge ${tagCls}">${escapeHtml(c.tag)}</span>
                <span class="minute-meta">${escapeHtml(c.unit || '')}</span>
              </div>
              <span class="comment-time">${escapeHtml(c.time)}</span>
            </div>
            <p>${escapeHtml(c.text)}</p>
            <div class="comment-actions">
              <div class="reaction-strip">${reacts}</div>
              <button class="btn btn-xs btn-soft" type="button" data-pin-comment="${escapeHtml(c.id)}">${c.pinned ? 'Nyahsemat' : 'Semat'}</button>
            </div>
          </div>`;
      })
      .join('');
    stream.scrollTop = stream.scrollHeight;
  }

  // ==================== MOD PROJEKTOR ====================
  function renderProjectorModal(state) {
    const present = state.attendance.filter((a) => a.status.startsWith('Hadir')).length;
    const activeAg = state.agendas.find((a) => a.id === state.meeting.activeAgendaId) || state.agendas[0];

    $('#proj-modal-siri').textContent = state.meeting.siri;
    $('#proj-modal-title').textContent = state.meeting.title;
    $('#proj-modal-agenda').textContent = activeAg ? activeAg.text : '-';
    $('#proj-kpi-quorum').textContent = `${present}/${state.attendance.length}`;
    $('#proj-kpi-feedback').textContent = state.feedbacks.filter((f) => f.status !== 'Selesai').length;
    $('#proj-kpi-proposals').textContent = state.proposals.length;

    const topProps = [...state.proposals].sort((a, b) => (b.votes || 0) - (a.votes || 0)).slice(0, 3);
    $('#proj-proposals-list').innerHTML = topProps
      .map(
        (p) => `
      <div class="proj-item-card">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
          <strong>${escapeHtml(p.title)}</strong>
          <span class="badge badge-amber">${p.votes} Undi</span>
        </div>
        <small style="color:#DDD6FE">${escapeHtml(p.author)} &bull; ${escapeHtml(p.status)}</small>
      </div>`
      )
      .join('');

    const latestComs = [...state.comments].slice(-6).reverse();
    $('#proj-comments-list').innerHTML = latestComs
      .map(
        (c) => `
      <div class="proj-item-card">
        <div style="display:flex;justify-content:space-between;font-size:12px;color:#FFE0A3">
          <strong>${escapeHtml(c.author)} (${escapeHtml(c.tag)})</strong>
          <span>${escapeHtml(c.time)}</span>
        </div>
        <p style="margin-top:4px">${escapeHtml(c.text)}</p>
      </div>`
      )
      .join('');

    const qrUrl = buildCheckinUrl(state);
    $('#proj-qr-url-label').textContent = qrUrl;
    if (window.QRCodeGen) {
      try {
        window.QRCodeGen.renderToCanvas($('#proj-qr-canvas'), qrUrl, { sizePx: 112, quietZone: 2 });
      } catch (_) {}
    }
  }

  // ==================== KOD QR KEHADIRAN ====================
  function buildCheckinUrl(state, overrideUrl) {
    if (overrideUrl && overrideUrl.trim()) {
      return overrideUrl.trim();
    }
    if (customQrBaseUrl && customQrBaseUrl.trim()) {
      return customQrBaseUrl.trim();
    }
    let base;
    if (detectedNetworkInfo && detectedNetworkInfo.lanBinding && detectedNetworkInfo.lanUrl) {
      base = detectedNetworkInfo.lanUrl;
    } else if (location.protocol === 'http:' || location.protocol === 'https:') {
      base = location.origin + location.pathname;
    } else {
      base = 'http://localhost:8088/';
    }
    const sep = base.includes('?') ? '&' : '?';
    const ses = state.activeSessionId ? `&sesi=${encodeURIComponent(state.activeSessionId)}` : '';
    return `${base}${sep}daftar=kehadiran${ses}`;
  }

  function renderQrModal(state, overrideUrl) {
    const url = buildCheckinUrl(state, overrideUrl);
    $('#qr-modal-siri').textContent = state.meeting.siri;
    $('#qr-modal-title').textContent = state.meeting.title;
    if (!overrideUrl) {
      $('#qr-url-input').value = url;
    }

    const hintEl = $('#qr-network-hint-text');
    if (location.protocol === 'file:') {
      hintEl.innerHTML =
        'Anda membuka laman ini secara <code>file://</code>. Untuk membolehkan peserta lain mengimbas QR melalui telefon pintar, jalankan <code>Buka-Pelayan-Live.bat</code> (mod Administrator untuk Wi-Fi LAN) atau muat naik fail laman web ini ke pelayan/hosting jabatan, kemudian masukkan URL di atas.';
    } else if (detectedNetworkInfo && detectedNetworkInfo.lanBinding) {
      hintEl.innerHTML = `Pelayan LAN aktif dikesan pada IP <strong>${escapeHtml(detectedNetworkInfo.ip)}:${detectedNetworkInfo.port}</strong>. Peserta dalam Wi-Fi yang sama boleh terus imbas kod QR ini untuk daftar masuk secara live.`;
    } else if (url.includes('localhost') || url.includes('127.0.0.1')) {
      hintEl.innerHTML =
        'URL semasa menggunakan <code>localhost</code> (hanya berfungsi pada komputer ini). Untuk imbasan telefon peserta, jalankan <code>Buka-Pelayan-Live.bat</code> sebagai Administrator atau tukar <code>localhost</code> di kotak URL atas kepada IP Wi-Fi komputer anda (cth. <code>192.168.1.25</code>).';
    } else {
      hintEl.textContent = 'Pautan QR sedia untuk diimbas oleh semua peserta mesyuarat.';
    }

    if (window.QRCodeGen) {
      try {
        window.QRCodeGen.renderToCanvas($('#qr-canvas'), url, { sizePx: 240, quietZone: 3 });
      } catch (err) {
        showToast(err.message || 'Gagal menjana kod QR.');
      }
    }
  }

  function downloadQrPoster(state) {
    const qrCanvas = $('#qr-canvas');
    const poster = document.createElement('canvas');
    poster.width = 640;
    poster.height = 780;
    const ctx = poster.getContext('2d');

    // Latar belakang studio & bingkai kayu oak
    ctx.fillStyle = '#FAF7F2';
    ctx.fillRect(0, 0, poster.width, poster.height);
    ctx.fillStyle = '#CFA06D';
    ctx.fillRect(0, poster.height - 16, poster.width, 16);

    // Header Indigo seperti skrin projektor
    ctx.fillStyle = '#3B2E7E';
    ctx.fillRect(0, 0, poster.width, 185);
    ctx.fillStyle = '#EE9B22';
    ctx.fillRect(48, 36, 260, 30);
    ctx.fillStyle = '#241A13';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('PENGESAHAN KEHADIRAN LIVE', 62, 56);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    const titleWords = (state.meeting.title || 'Mesyuarat Jabatan').slice(0, 44);
    ctx.fillText(titleWords, 48, 108);
    ctx.font = '18px sans-serif';
    ctx.fillStyle = '#DDD6FE';
    ctx.fillText(`${state.meeting.siri}  •  ${state.meeting.datetime}`, 48, 146);

    // Bingkai QR di tengah
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(140, 225, 360, 360);
    ctx.strokeStyle = '#D3C6B4';
    ctx.lineWidth = 3;
    ctx.strokeRect(140, 225, 360, 360);
    ctx.drawImage(qrCanvas, 170, 255, 300, 300);

    // Arahan bawah
    ctx.fillStyle = '#241A13';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Imbas Kod QR Dengan Kamera Telefon', 320, 640);
    ctx.fillStyle = '#6C5C4F';
    ctx.font = '16px sans-serif';
    ctx.fillText('Sahkan kehadiran & pilih tempat duduk Meja Bentuk-U secara langsung', 320, 675);
    ctx.font = '13px monospace';
    ctx.fillStyle = '#3B2E7E';
    ctx.fillText(($('#qr-url-input').value || '').slice(0, 68), 320, 720);

    const a = document.createElement('a');
    a.href = poster.toDataURL('image/png');
    a.download = `QR-Kehadiran-${(state.meeting.siri || 'mesyuarat').replace(/\W+/g, '_')}.png`;
    a.click();
    showToast('Poster Kod QR (PNG) dimuat turun.');
  }

  async function detectServerNetwork() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') return;
    try {
      const res = await fetch('/api/network-info', { cache: 'no-store' });
      if (res.ok) {
        detectedNetworkInfo = await res.json();
        if (!$('#modal-qr').hidden) renderQrModal(Store.getState());
        if (!$('#modal-projector').hidden) renderProjectorModal(Store.getState());
      }
    } catch (_) {}
  }

  function handleDeepLinkArrival() {
    const params = new URLSearchParams(location.search);
    const targetSesi = params.get('sesi');
    if (targetSesi) {
      const st = Store.getState();
      if (st.savedSessions && st.savedSessions[targetSesi] && st.activeSessionId !== targetSesi) {
        Store.switchSession(targetSesi);
      }
    }
    if (params.get('daftar') === 'kehadiran' || location.hash === '#kehadiran') {
      switchTab('kehadiran');
      $('#qr-checkin-banner').hidden = false;
      $('#qr-checkin-siri').textContent = Store.getState().meeting.siri;
      setTimeout(() => {
        const nameInput = $('#att-name');
        if (nameInput) nameInput.focus();
      }, 150);
    }
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    // Navigasi tab
    $$('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    $$('[data-jump-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.jumpTab));
    });
    $('#room-whiteboard-widget').addEventListener('click', () => switchTab('live'));
    $('#btn-quick-checkin').addEventListener('click', () => switchTab('kehadiran'));

    // Klik kerusi Meja-U -> bawa ke borang kehadiran dengan kerusi terpilih
    $('#u-table-arena').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-seat-click]');
      if (!btn) return;
      const seatNum = btn.dataset.seatClick;
      switchTab('kehadiran');
      $('#att-status').value = 'Hadir Fizikal';
      $('#att-seat').value = seatNum;
      $('#att-name').focus();
      showToast(`Kerusi Meja-U #${seatNum} dipilih untuk daftar masuk.`);
    });

    // Klik agenda -> tukar agenda aktif, sunting, atau padam
    $('#dashboard-agenda-list').addEventListener('click', (e) => {
      const editBtn = e.target.closest('[data-edit-agenda]');
      if (editBtn) {
        e.stopPropagation();
        const id = editBtn.dataset.editAgenda;
        const current = Store.getState().agendas.find((a) => a.id === id);
        if (!current) return;
        const updated = prompt('Sunting teks agenda / intipati mesyuarat:', current.text);
        if (!updated || !updated.trim()) return;
        Store.commit((draft) => {
          const item = draft.agendas.find((a) => a.id === id);
          if (item) item.text = updated.trim();
        });
        showToast('Agenda berjaya dikemas kini.');
        return;
      }

      const delBtn = e.target.closest('[data-del-agenda]');
      if (delBtn) {
        e.stopPropagation();
        const id = delBtn.dataset.delAgenda;
        Store.commit((draft) => {
          draft.agendas = draft.agendas.filter((a) => a.id !== id);
          if (draft.meeting.activeAgendaId === id) {
            draft.meeting.activeAgendaId = draft.agendas[0] ? draft.agendas[0].id : null;
          }
        });
        showToast('Agenda dipadam.');
        return;
      }

      const li = e.target.closest('[data-agenda-id]');
      if (!li) return;
      const id = li.dataset.agendaId;
      Store.commit((draft) => {
        draft.meeting.activeAgendaId = id;
      });
      showToast('Agenda aktif pada Skrin Projektor dikemas kini.');
    });

    // Tambah agenda baharu
    $('#btn-add-agenda').addEventListener('click', () => {
      const text = prompt('Masukkan tajuk agenda baharu:');
      if (!text || !text.trim()) return;
      Store.commit((draft) => {
        const id = 'ag-' + Date.now();
        draft.agendas.push({ id, text: text.trim() });
        draft.meeting.activeAgendaId = id;
      });
      showToast('Agenda baharu ditambah & diaktifkan.');
    });

    // Dropzone & Upload Minit
    const dropzone = $('#minit-dropzone');
    const fileInput = $('#minit-file-input');

    function handleChosenFile(file) {
      if (!file) return;
      if (file.size > 15 * 1024 * 1024) {
        showToast('Saiz fail melebihi had 15MB.');
        return;
      }
      pendingFile = file;
      $('#dropzone-filename').textContent = file.name;
      $('#dropzone-filemeta').textContent = `${formatBytes(file.size)} • Sedia untuk dimuat naik`;
      if (!$('#minit-title').value) {
        $('#minit-title').value = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
      }
    }

    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fileInput.click();
      }
    });
    fileInput.addEventListener('change', () => handleChosenFile(fileInput.files[0]));
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files[0]) handleChosenFile(e.dataTransfer.files[0]);
    });

    $('#btn-reset-minit').addEventListener('click', () => {
      pendingFile = null;
      $('#dropzone-filename').textContent = 'Seret & lepas fail minit di sini atau klik untuk pilih fail';
      $('#dropzone-filemeta').textContent = 'Maksimum 15MB • PDF, DOCX, TXT, JPG, PNG';
    });

    $('#form-upload-minit').addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = 'min-' + Date.now();
      const title = $('#minit-title').value.trim();
      const siri = $('#minit-siri').value.trim();
      const date = $('#minit-date').value;
      const author = $('#minit-author').value.trim();
      const status = $('#minit-status').value;
      const summary = $('#minit-summary').value.trim();

      let fileName = `${siri.replace(/\W+/g, '_')}.txt`;
      let fileType = 'TXT';
      let fileSize = (title.length + summary.length) * 2 + 120;
      let hasStoredBlob = false;

      if (pendingFile) {
        fileName = pendingFile.name;
        const ext = fileName.split('.').pop() || 'DOC';
        fileType = ext.toUpperCase();
        fileSize = pendingFile.size;
        hasStoredBlob = await Store.saveMinuteFile(id, pendingFile);
      }

      Store.commit((draft) => {
        draft.minutes.unshift({
          id,
          title,
          siri,
          date,
          author,
          status,
          summary,
          fileName,
          fileType,
          fileSize,
          hasStoredBlob
        });
      });

      e.target.reset();
      $('#btn-reset-minit').click();
      $('#minit-date').value = new Date().toISOString().slice(0, 10);
      showToast('Minit mesyuarat berjaya dimuat naik & disimpan.');
    });

    $('#minit-search').addEventListener('input', () => renderMinutesList(Store.getState()));
    $('#minit-filter-status').addEventListener('change', () => renderMinutesList(Store.getState()));

    $('#minutes-list').addEventListener('click', (e) => {
      const prevBtn = e.target.closest('[data-preview-minit]');
      const dlBtn = e.target.closest('[data-download-minit]');
      const verBtn = e.target.closest('[data-verify-minit]');
      const delBtn = e.target.closest('[data-delete-minit]');

      if (prevBtn) openMinutePreview(prevBtn.dataset.previewMinit);
      if (dlBtn) downloadMinute(dlBtn.dataset.downloadMinit);
      if (verBtn) {
        const id = verBtn.dataset.verifyMinit;
        Store.commit((draft) => {
          const item = draft.minutes.find((m) => m.id === id);
          if (item) item.status = 'Disahkan';
        });
        showToast('Minit mesyuarat telah disahkan.');
      }
      if (delBtn) {
        const id = delBtn.dataset.deleteMinit;
        Store.deleteMinuteFile(id);
        Store.commit((draft) => {
          draft.minutes = draft.minutes.filter((m) => m.id !== id);
        });
        showToast('Rekod minit dipadam.');
      }
    });

    // Auto-isi Unit & Jawatan apabila nama ahli Hospital Baling dipilih
    $('#att-name').addEventListener('input', () => {
      const val = ($('#att-name').value || '').trim().toLowerCase();
      if (!val) return;
      const st = Store.getState();
      const matched =
        st.attendance.find((a) => a.name.toLowerCase() === val) ||
        (Store.HOSPITAL_BALING_MEMBERS || []).find((m) => m.name.toLowerCase() === val);
      if (matched) {
        const unitSel = $('#att-unit');
        if (Array.from(unitSel.options).some((o) => o.value === matched.unit)) {
          unitSel.value = matched.unit;
        }
        if (matched.role) {
          $('#att-role').value = matched.role;
        }
      }
    });

    // Borang Pengesahan Kehadiran
    $('#form-attendance').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = $('#att-name').value.trim();
      const unit = $('#att-unit').value;
      const role = $('#att-role').value.trim();
      const status = $('#att-status').value;
      const seatChoice = $('#att-seat').value;
      const note = $('#att-note').value.trim();

      Store.commit((draft) => {
        let assignedSeat = null;
        if (status === 'Hadir Fizikal') {
          const taken = new Set(
            draft.attendance
              .filter((a) => a.status === 'Hadir Fizikal' && a.seat && a.name.toLowerCase() !== name.toLowerCase())
              .map((a) => Number(a.seat))
          );
          if (seatChoice !== 'auto') {
            assignedSeat = Number(seatChoice);
          } else {
            for (let s = 1; s <= Store.TOTAL_U_SEATS; s++) {
              if (!taken.has(s)) {
                assignedSeat = s;
                break;
              }
            }
          }
        }

        const existing = draft.attendance.find((a) => a.name.toLowerCase() === name.toLowerCase());
        const record = {
          id: existing ? existing.id : 'att-' + Date.now(),
          name,
          unit,
          role: role || (existing && existing.role) || 'Peserta',
          status,
          seat: assignedSeat,
          time: nowTimeStr(),
          note
        };

        if (existing) {
          Object.assign(existing, record);
        } else {
          draft.attendance.unshift(record);
        }
      });

      e.target.reset();
      showToast(`Pengesahan kehadiran untuk ${name} direkodkan secara live.`);
    });

    $('#att-search').addEventListener('input', () => renderAttendanceTable(Store.getState()));
    $('#att-filter').addEventListener('change', () => renderAttendanceTable(Store.getState()));

    $('#attendance-table-body').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-delete-att]');
      if (!btn) return;
      const id = btn.dataset.deleteAtt;
      Store.commit((draft) => {
        draft.attendance = draft.attendance.filter((a) => a.id !== id);
      });
      showToast('Rekod kehadiran dipadam.');
    });

    $('#btn-export-attendance-csv').addEventListener('click', () => {
      const rows = Store.getState().attendance;
      const csvLines = ['Nama,Unit,Jawatan,Status,Kerusi,Masa Sah,Catatan'];
      rows.forEach((r) => {
        const line = [r.name, r.unit, r.role || '', r.status, r.seat || '', r.time || '', r.note || '']
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',');
        csvLines.push(line);
      });
      const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'senarai-kehadiran-mesyuarat.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Senarai kehadiran dieksport ke CSV.');
    });

    // Borang Maklumbalas
    $('#form-feedback').addEventListener('submit', (e) => {
      e.preventDefault();
      Store.commit((draft) => {
        draft.feedbacks.unshift({
          id: 'fb-' + Date.now(),
          title: $('#fb-title').value.trim(),
          ref: $('#fb-ref').value.trim(),
          category: $('#fb-category').value,
          author: $('#fb-author').value.trim(),
          pic: $('#fb-pic').value.trim(),
          priority: $('#fb-priority').value,
          status: $('#fb-response').value.trim() ? 'Dalam Tindakan' : 'Baru',
          detail: $('#fb-detail').value.trim(),
          picResponse: $('#fb-response').value.trim(),
          createdAt: Date.now()
        });
      });
      e.target.reset();
      $('#fb-author').value = Store.getProfile().name;
      showToast('Maklumbalas baharu berjaya direkodkan.');
    });

    $('#fb-filter-status').addEventListener('change', () => renderFeedbackList(Store.getState()));
    $('#fb-filter-category').addEventListener('change', () => renderFeedbackList(Store.getState()));

    $('#feedback-list').addEventListener('click', (e) => {
      const saveBtn = e.target.closest('[data-save-fb-resp]');
      if (!saveBtn) return;
      const id = saveBtn.dataset.saveFbResp;
      const input = $(`#fb-resp-${id}`);
      if (!input) return;
      const val = input.value.trim();
      Store.commit((draft) => {
        const item = draft.feedbacks.find((f) => f.id === id);
        if (item) {
          item.picResponse = val;
          if (val && item.status === 'Baru') item.status = 'Dalam Tindakan';
        }
      });
      showToast('Maklum balas PIC disimpan secara live.');
    });

    $('#feedback-list').addEventListener('change', (e) => {
      const sel = e.target.closest('[data-fb-status]');
      if (!sel) return;
      const id = sel.dataset.fbStatus;
      const newStatus = sel.value;
      Store.commit((draft) => {
        const item = draft.feedbacks.find((f) => f.id === id);
        if (item) item.status = newStatus;
      });
      showToast(`Status maklumbalas dikemas kini kepada "${newStatus}".`);
    });

    // Cadangan & Undian Live
    $('#form-proposal').addEventListener('submit', (e) => {
      e.preventDefault();
      const prof = Store.getProfile();
      const id = 'prop-' + Date.now();
      Store.toggleVotedId(id);
      Store.commit((draft) => {
        draft.proposals.unshift({
          id,
          title: $('#prop-title').value.trim(),
          category: $('#prop-category').value,
          desc: $('#prop-desc').value.trim(),
          author: prof.name,
          votes: 1,
          status: 'Dalam Pertimbangan',
          createdAt: Date.now()
        });
      });
      e.target.reset();
      showToast('Cadangan anda disiarkan secara live!');
    });

    $('#prop-sort').addEventListener('change', () => renderProposalsList(Store.getState()));

    $('#proposals-list').addEventListener('click', (e) => {
      const voteBtn = e.target.closest('[data-vote-prop]');
      if (!voteBtn) return;
      const id = voteBtn.dataset.voteProp;
      const added = Store.toggleVotedId(id);
      Store.commit((draft) => {
        const item = draft.proposals.find((p) => p.id === id);
        if (item) {
          item.votes = Math.max(0, (item.votes || 0) + (added ? 1 : -1));
        }
      });
    });

    $('#proposals-list').addEventListener('change', (e) => {
      const sel = e.target.closest('[data-prop-status]');
      if (!sel) return;
      const id = sel.dataset.propStatus;
      const st = sel.value;
      Store.commit((draft) => {
        const item = draft.proposals.find((p) => p.id === id);
        if (item) item.status = st;
      });
      showToast(`Status cadangan ditukar kepada "${st}".`);
    });

    // Komen Live
    $('#form-comment').addEventListener('submit', (e) => {
      e.preventDefault();
      const text = $('#comment-input').value.trim();
      if (!text) return;
      const prof = Store.getProfile();
      Store.commit((draft) => {
        draft.comments.push({
          id: 'com-' + Date.now(),
          author: prof.name,
          unit: prof.unit,
          tag: $('#comment-tag').value,
          text,
          time: nowTimeStr(),
          pinned: false,
          reactions: {}
        });
      });
      $('#comment-input').value = '';
    });

    $('#comment-filter-tag').addEventListener('change', () => renderCommentsStream(Store.getState()));

    document.addEventListener('click', (e) => {
      const reactBtn = e.target.closest('[data-react-id]');
      if (reactBtn) {
        const id = reactBtn.dataset.reactId;
        const emo = reactBtn.dataset.reactEmo;
        Store.commit((draft) => {
          const c = draft.comments.find((x) => x.id === id);
          if (c) {
            c.reactions = c.reactions || {};
            c.reactions[emo] = (c.reactions[emo] || 0) + 1;
          }
        });
        return;
      }

      const pinBtn = e.target.closest('[data-pin-comment]');
      if (pinBtn) {
        const id = pinBtn.dataset.pinComment;
        Store.commit((draft) => {
          const target = draft.comments.find((x) => x.id === id);
          const nextPin = target ? !target.pinned : false;
          draft.comments.forEach((x) => {
            x.pinned = x.id === id ? nextPin : false;
          });
        });
      }
    });

    // Modals: Projektor
    const openProj = () => {
      renderProjectorModal(Store.getState());
      $('#modal-projector').hidden = false;
    };
    $('#btn-projector-mode').addEventListener('click', openProj);
    $('#room-projector-trigger').addEventListener('click', openProj);
    $('#btn-close-projector').addEventListener('click', () => {
      $('#modal-projector').hidden = true;
    });

    // Modals: Pratonton Minit
    const closePreview = () => {
      $('#modal-preview').hidden = true;
      if (activeObjectUrl) {
        URL.revokeObjectURL(activeObjectUrl);
        activeObjectUrl = null;
      }
    };
    $('#btn-close-preview').addEventListener('click', closePreview);
    $('#btn-close-preview-2').addEventListener('click', closePreview);
    $('#btn-preview-download').addEventListener('click', () => {
      if (currentPreviewMinute) downloadMinute(currentPreviewMinute.id);
    });

    // Modals: Profil
    $('#btn-open-profile').addEventListener('click', () => {
      const prof = Store.getProfile();
      $('#profile-name').value = prof.name;
      $('#profile-unit').value = prof.unit;
      $('#profile-role').value = prof.role;
      $('#modal-profile').hidden = false;
    });
    $('#btn-close-profile').addEventListener('click', () => {
      $('#modal-profile').hidden = true;
    });
    $('#form-profile').addEventListener('submit', (e) => {
      e.preventDefault();
      Store.saveProfile({
        name: $('#profile-name').value.trim(),
        unit: $('#profile-unit').value,
        role: $('#profile-role').value
      });
      $('#modal-profile').hidden = true;
      showToast('Identiti peserta dikemas kini.');
    });

    // Modals: Sunting Info Mesyuarat & Intipati Agenda
    $('#btn-edit-meeting').addEventListener('click', () => {
      const st = Store.getState();
      const m = st.meeting;
      $('#edit-meeting-title').value = m.title;
      $('#edit-meeting-siri').value = m.siri;
      $('#edit-meeting-datetime').value = m.datetime;
      $('#edit-meeting-location').value = m.location;
      $('#edit-meeting-status').value = m.status;
      $('#edit-meeting-chair').value = m.chair;
      $('#edit-meeting-secretary').value = m.secretary;
      $('#edit-meeting-agendas').value = (st.agendas || []).map((a) => a.text).join('\n');
      $('#modal-meeting-info').hidden = false;
    });
    $('#btn-close-meeting-info').addEventListener('click', () => {
      $('#modal-meeting-info').hidden = true;
    });
    $('#form-meeting-info').addEventListener('submit', (e) => {
      e.preventDefault();
      const agendaLines = $('#edit-meeting-agendas')
        .value.split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      Store.commit((draft) => {
        draft.meeting.title = $('#edit-meeting-title').value.trim();
        draft.meeting.siri = $('#edit-meeting-siri').value.trim();
        draft.meeting.datetime = $('#edit-meeting-datetime').value.trim();
        draft.meeting.location = $('#edit-meeting-location').value.trim();
        draft.meeting.status = $('#edit-meeting-status').value;
        draft.meeting.chair = $('#edit-meeting-chair').value.trim();
        draft.meeting.secretary = $('#edit-meeting-secretary').value.trim();

        if (agendaLines.length > 0) {
          const prevActiveText = (draft.agendas.find((a) => a.id === draft.meeting.activeAgendaId) || {}).text;
          draft.agendas = agendaLines.map((text, idx) => ({
            id: (draft.agendas[idx] && draft.agendas[idx].id) || `ag-${Date.now()}-${idx}`,
            text
          }));
          const matched = draft.agendas.find((a) => a.text === prevActiveText);
          draft.meeting.activeAgendaId = matched ? matched.id : draft.agendas[0].id;
        }
      });
      $('#modal-meeting-info').hidden = true;
      showToast('Maklumat & intipati mesyuarat dikemas kini secara live.');
    });

    // Modals: Pengurusan & Penukar Pelbagai Mesyuarat
    $('#btn-manage-meetings').addEventListener('click', () => {
      const st = Store.getState();
      renderMeetingsSwitcher(st);
      if (!$('#new-meeting-chair').value) $('#new-meeting-chair').value = st.meeting.chair || '';
      if (!$('#new-meeting-secretary').value) $('#new-meeting-secretary').value = st.meeting.secretary || '';
      $('#modal-meetings').hidden = false;
    });
    $('#btn-close-meetings').addEventListener('click', () => {
      $('#modal-meetings').hidden = true;
    });
    $('#meetings-switcher-list').addEventListener('click', (e) => {
      const swBtn = e.target.closest('[data-switch-session]');
      if (swBtn) {
        Store.switchSession(swBtn.dataset.switchSession);
        $('#modal-meetings').hidden = true;
        showToast('Sesi mesyuarat berjaya ditukar.');
        return;
      }
      const delBtn = e.target.closest('[data-delete-session]');
      if (delBtn) {
        if (confirm('Padam sesi mesyuarat ini daripada senarai tersimpan?')) {
          Store.deleteSession(delBtn.dataset.deleteSession);
          showToast('Sesi mesyuarat dipadam.');
        }
      }
    });
    $('#form-new-meeting').addEventListener('submit', (e) => {
      e.preventDefault();
      const agendaLines = $('#new-meeting-agendas')
        .value.split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      Store.createNewSession({
        title: $('#new-meeting-title').value.trim(),
        siri: $('#new-meeting-siri').value.trim(),
        datetime: $('#new-meeting-datetime').value.trim(),
        location: $('#new-meeting-location').value.trim(),
        chair: $('#new-meeting-chair').value.trim(),
        secretary: $('#new-meeting-secretary').value.trim(),
        agendaLines,
        copyStaff: $('#new-meeting-copy-staff').checked
      });
      e.target.reset();
      $('#modal-meetings').hidden = true;
      showToast('Mesyuarat baharu dicipta & dibuka!');
    });

    // Modals: Kod QR Kehadiran
    const openQrModal = () => {
      renderQrModal(Store.getState());
      $('#modal-qr').hidden = false;
    };
    $('#btn-open-qr').addEventListener('click', openQrModal);
    $('#btn-open-qr-tab').addEventListener('click', openQrModal);
    $('#btn-close-qr').addEventListener('click', () => {
      $('#modal-qr').hidden = true;
    });
    $('#qr-url-input').addEventListener('input', (e) => {
      customQrBaseUrl = e.target.value;
      renderQrModal(Store.getState(), customQrBaseUrl);
    });
    $('#btn-copy-qr-url').addEventListener('click', async () => {
      const val = $('#qr-url-input').value;
      try {
        await navigator.clipboard.writeText(val);
        showToast('Pautan pengesahan disalin!');
      } catch (_) {
        $('#qr-url-input').select();
        document.execCommand('copy');
        showToast('Pautan disalin!');
      }
    });
    $('#btn-download-qr').addEventListener('click', () => {
      downloadQrPoster(Store.getState());
    });

    // Modals: Tetapan & Eksport JSON
    $('#btn-open-settings').addEventListener('click', () => {
      $('#modal-settings').hidden = false;
    });
    $('#btn-close-settings').addEventListener('click', () => {
      $('#modal-settings').hidden = true;
    });
    $('#btn-export-json').addEventListener('click', () => {
      const dataStr = JSON.stringify(Store.getState(), null, 2);
      const blob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sandaran-mesyuarat-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast('Fail sandaran JSON berjaya dimuat turun.');
    });
    $('#input-import-json').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed.meeting || !Array.isArray(parsed.attendance)) {
          throw new Error('Format tidak sah');
        }
        Store.replaceState(parsed, true);
        $('#modal-settings').hidden = true;
        showToast('Data mesyuarat berjaya diimport!');
      } catch (err) {
        showToast('Fail JSON tidak sah.');
      }
      e.target.value = '';
    });
    $('#btn-reset-demo').addEventListener('click', () => {
      if (confirm('Set semula semua data kepada data contoh asal?')) {
        Store.resetDemo();
        $('#modal-settings').hidden = true;
        showToast('Data contoh berjaya diset semula.');
      }
    });

    // Tutup modal dengan kekunci Esc atau klik di luar dialog
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        ['#modal-projector', '#modal-preview', '#modal-profile', '#modal-meeting-info', '#modal-meetings', '#modal-qr', '#modal-settings'].forEach((id) => {
          const el = $(id);
          if (el && !el.hidden) el.hidden = true;
        });
      }
    });
    $$('.modal-overlay').forEach((ov) => {
      ov.addEventListener('click', (e) => {
        if (e.target === ov) ov.hidden = true;
      });
    });
  }

  // ==================== MULAKAN APLIKASI ====================
  document.addEventListener('DOMContentLoaded', () => {
    const dateInput = $('#minit-date');
    if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);

    bindEvents();
    Store.subscribe(renderAll);
    renderAll(Store.getState());
    detectServerNetwork();
    handleDeepLinkArrival();
  });
})();
