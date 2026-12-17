/* ==========================================================================
   store.js — Storan Data Setempat, IndexedDB Fail Minit & Sinkronisasi Live
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'portal_mesyuarat_jabatan_state_v1';
  const PROFILE_KEY = 'portal_mesyuarat_jabatan_profile_v1';
  const VOTED_KEY = 'portal_mesyuarat_jabatan_voted_v1';
  const CHANNEL_NAME = 'mesyuarat_jabatan_live_v1';
  const DB_NAME = 'PortalMesyuaratFilesDB';
  const DB_STORE = 'minuteFiles';

  const TOTAL_U_SEATS = 13; // 5 sayap kiri + 3 barisan hadapan + 5 sayap kanan (seperti foto rujukan)

  function createDefaultState() {
    const now = Date.now();
    return {
      updatedAt: now,
      activeSessionId: 'ses-default',
      savedSessions: {},
      meeting: {
        title: 'Mesyuarat Pengurusan & Operasi Jabatan',
        siri: 'Bil. 4 / 2026',
        datetime: '17 Disember 2026 • 9:30 Pagi',
        location: 'Bilik Persidangan Utama (Meja U-Studio)',
        chair: 'Pn. Nurul Huda binti Razak',
        secretary: 'En. Aiman Zaki bin Roslan',
        status: 'MESYUARAT LIVE',
        activeAgendaId: 'ag-2'
      },
      agendas: [
        { id: 'ag-1', text: 'Kata Aluan Pengerusi & Pengesahan Kuorum' },
        { id: 'ag-2', text: 'Semakan Minit Bil. 3/2026 & Maklumbalas Tindakan' },
        { id: 'ag-3', text: 'Pembentangan Prestasi Operasi Suku Keempat' },
        { id: 'ag-4', text: 'Cadangan Penambahbaikan Sistem Kerja Digital' },
        { id: 'ag-5', text: 'Hal-Hal Lain & Penangguhan Mesyuarat' }
      ],
      minutes: [
        {
          id: 'min-1',
          title: 'Minit Mesyuarat Pengurusan Jabatan Bil. 3/2026',
          siri: 'Bil. 3/2026',
          date: '2026-11-18',
          author: 'En. Aiman Zaki bin Roslan',
          status: 'Disahkan',
          summary: 'Kelulusan naik taraf portal fail dalaman jabatan dan pelarasan jadual bertugas hibrid bagi bulan Disember.',
          fileName: 'Minit_Mesyuarat_Bil_3_2026.txt',
          fileType: 'TXT',
          fileSize: 2450,
          hasStoredBlob: false,
          sampleContent:
            'MINIT MESYUARAT PENGURUSAN JABATAN BIL. 3/2026\n' +
            'Tarikh: 18 November 2026 | Masa: 9:30 Pagi | Tempat: Bilik Persidangan Utama\n\n' +
            '1. KATA ALUAN PENGERUSI\nPengerusi mengalu-alukan kehadiran semua ketua unit dan merakamkan penghargaan atas pencapaian KPI suku ketiga.\n\n' +
            '2. PENGESAHAN MINIT TERDAHULU\nMinit Bil. 2/2026 disahkan tanpa pindaan.\n\n' +
            '3. PERKARA BERBANGKIT & KEPUTUSAN\n' +
            '3.1 Naik taraf sistem pengurusan dokumen digital diluluskan untuk fasa rintis pada Januari 2027.\n' +
            '3.2 Semua unit diminta mengemaskini laporan risiko sebelum 15 Disember 2026.\n'
        },
        {
          id: 'min-2',
          title: 'Draf Minit Mesyuarat Khas Penyelarasan Bajet 2027',
          siri: 'Khas 2/2026',
          date: '2026-12-04',
          author: 'En. Aiman Zaki bin Roslan',
          status: 'Untuk Semakan',
          summary: 'Menunggu pengesahan peruntukan latihan staf daripada Unit Kewangan dan Sumber Manusia.',
          fileName: 'Draf_Minit_Penyelarasan_Bajet_2027.txt',
          fileType: 'TXT',
          fileSize: 1890,
          hasStoredBlob: false,
          sampleContent:
            'DRAF MINIT MESYUARAT KHAS PENYELARASAN BAJET 2027\n' +
            'Tarikh: 4 Disember 2026\n\n' +
            '1. Semakan siling perbelanjaan operasi jabatan tahun 2027.\n' +
            '2. Cadangan perolehan 5 unit komputer riba untuk pasukan lapangan.\n' +
            '3. Sila kemukakan maklumbalas pindaan selewat-lewatnya semasa Mesyuarat Bil. 4/2026.\n'
        }
      ],
      attendance: [
        { id: 'att-1', name: 'Cik Farah Nadia Kamal', unit: 'Pentadbiran', role: 'Penolong Pegawai Tadbir', status: 'Hadir Fizikal', seat: 1, time: '09:12', note: '' },
        { id: 'att-2', name: 'Pn. Siti Mariam Yusof', unit: 'Kewangan', role: 'Akauntan', status: 'Hadir Fizikal', seat: 2, time: '09:15', note: '' },
        { id: 'att-3', name: 'Pn. Rohana Salleh', unit: 'Sumber Manusia', role: 'Ketua Unit HR', status: 'Hadir Fizikal', seat: 3, time: '09:18', note: '' },
        { id: 'att-4', name: 'En. Hafizuddin Omar', unit: 'Teknologi Maklumat', role: 'Pegawai Sistem', status: 'Hadir Fizikal', seat: 4, time: '09:20', note: '' },
        { id: 'att-5', name: 'En. Daniel Tan Wei', unit: 'Operasi', role: 'Pengurus Operasi', status: 'Hadir Fizikal', seat: 5, time: '09:21', note: '' },
        { id: 'att-6', name: 'Cik Aisyah Rahman', unit: 'Komunikasi Korporat', role: 'Pegawai Media', status: 'Hadir Fizikal', seat: 6, time: '09:23', note: '' },
        { id: 'att-7', name: 'Cik Nurin Izzati', unit: 'Pentadbiran', role: 'Pembantu Tadbir', status: 'Hadir Fizikal', seat: 7, time: '09:24', note: '' },
        { id: 'att-8', name: 'En. Syafiq Hakim', unit: 'Operasi', role: 'Penyelaras Lapangan', status: 'Hadir Fizikal', seat: 9, time: '09:25', note: '' },
        { id: 'att-9', name: 'Tn. Hj. Ismail Ahmad', unit: 'Pengurusan', role: 'Timbalan Pengarah', status: 'Hadir Fizikal', seat: 10, time: '09:26', note: '' },
        { id: 'att-10', name: 'En. Khairul Anuar', unit: 'Teknologi Maklumat', role: 'Jurutera Rangkaian', status: 'Hadir Fizikal', seat: 11, time: '09:27', note: '' },
        { id: 'att-11', name: 'En. Amirul Mukminin', unit: 'Kewangan', role: 'Penolong Akauntan', status: 'Hadir Fizikal', seat: 12, time: '09:28', note: '' },
        { id: 'att-12', name: 'Pn. Liyana Azman', unit: 'Komunikasi Korporat', role: 'Ketua Unit Media', status: 'Hadir Dalam Talian', seat: null, time: '09:29', note: 'Menghadiri tugasan luar di Putrajaya' },
        { id: 'att-13', name: 'En. Ramesh Kumar', unit: 'Operasi', role: 'Ketua Seksyen Logistik', status: 'Tidak Hadir', seat: null, time: '08:50', note: 'Cuti Rehat (Wakil: En. Syafiq)' }
      ],
      feedbacks: [
        {
          id: 'fb-1',
          title: 'Kemaskini perolehan sistem fail digital jabatan',
          ref: 'Minit Bil. 3/2026 - Para 3.1',
          category: 'Laporan Tindakan',
          author: 'En. Hafizuddin Omar',
          pic: 'Unit Teknologi Maklumat',
          priority: 'Tinggi',
          status: 'Dalam Tindakan',
          detail: 'Sebut harga daripada 3 pembekal telah diterima; sesi demo teknikal dijadualkan minggu hadapan.',
          createdAt: now - 3600 * 1000 * 2
        },
        {
          id: 'fb-2',
          title: 'Pembetulan ejaan nama wakil bagi Perkara 4.2',
          ref: 'Draf Bajet 2027 - Para 2',
          category: 'Pembetulan Minit',
          author: 'Pn. Siti Mariam Yusof',
          pic: 'Setiausaha',
          priority: 'Rendah',
          status: 'Selesai',
          detail: 'Nama wakil Unit Kewangan dalam senarai kehadiran perlu dipinda kepada En. Amirul Mukminin.',
          createdAt: now - 3600 * 1000 * 5
        },
        {
          id: 'fb-3',
          title: 'Status laporan risiko suku keempat belum lengkap',
          ref: 'Minit Bil. 3/2026 - Para 3.2',
          category: 'Isu Berbangkit',
          author: 'Tn. Hj. Ismail Ahmad',
          pic: 'Semua Ketua Unit',
          priority: 'Tinggi',
          status: 'Baru',
          detail: 'Dua unit masih belum memuat naik lampiran matriks risiko ke folder bersama sebelum 15 Disember.',
          createdAt: now - 1800 * 1000
        }
      ],
      proposals: [
        {
          id: 'prop-1',
          title: 'Gunakan templat minit ringkas 1-muka untuk tindakan cepat',
          category: 'Polisi & Tatacara',
          desc: 'Selain minit penuh rasmi, lampirkan jadual tindakan 1 halaman supaya setiap unit mudah semak KPI masing-masing.',
          author: 'Pn. Rohana Salleh',
          votes: 9,
          status: 'Diterima',
          createdAt: now - 2500 * 1000
        },
        {
          id: 'prop-2',
          title: 'Sediakan kod QR pengesahan kehadiran di pintu bilik mesyuarat',
          category: 'Teknologi & Digital',
          desc: 'Peserta hanya perlu imbas QR terus ke halaman Kehadiran Portal Jabatan semasa masuk ke bilik.',
          author: 'En. Hafizuddin Omar',
          votes: 7,
          status: 'Dalam Pertimbangan',
          createdAt: now - 1400 * 1000
        },
        {
          id: 'prop-3',
          title: 'Hadkan pembentangan slaid kepada maksimum 10 minit per unit',
          category: 'Operasi',
          desc: 'Memberi lebih ruang kepada sesi soal jawab dan penyelesaian isu berbangkit.',
          author: 'En. Daniel Tan Wei',
          votes: 5,
          status: 'Dalam Pertimbangan',
          createdAt: now - 700 * 1000
        }
      ],
      comments: [
        {
          id: 'com-1',
          author: 'Pn. Nurul Huda',
          unit: 'Pengurusan',
          tag: 'Komen',
          text: 'Selamat pagi semua. Mohon rujuk Agenda 2 untuk semakan minit Bil. 3/2026.',
          time: '09:31',
          pinned: true,
          reactions: { '👍': 6, '👏': 3 }
        },
        {
          id: 'com-2',
          author: 'Pn. Liyana Azman',
          unit: 'Komunikasi Korporat',
          tag: 'Sokongan',
          text: 'Saya menyokong cadangan templat tindakan 1-muka itu, sangat membantu pasukan kami.',
          time: '09:33',
          pinned: false,
          reactions: { '👍': 4, '💡': 2 }
        },
        {
          id: 'com-3',
          author: 'En. Amirul Mukminin',
          unit: 'Kewangan',
          tag: 'Soalan',
          text: 'Adakah bajet perolehan sistem fail digital termasuk kos latihan pengguna tahun pertama?',
          time: '09:35',
          pinned: false,
          reactions: { '💡': 3 }
        }
      ]
    };
  }

  // ==================== INDEXEDDB UNTUK FAIL MINIT ====================
  function openFilesDB() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error('IndexedDB tidak disokong'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveMinuteFile(id, file) {
    try {
      const db = await openFilesDB();
      const arrayBuffer = await file.arrayBuffer();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put({
          id,
          name: file.name,
          type: file.type,
          size: file.size,
          data: arrayBuffer
        });
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      return true;
    } catch (err) {
      console.warn('Gagal simpan fail dalam IndexedDB:', err);
      return false;
    }
  }

  async function getMinuteFile(id) {
    try {
      const db = await openFilesDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      return null;
    }
  }

  async function deleteMinuteFile(id) {
    try {
      const db = await openFilesDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    } catch (err) {
      // Abaikan
    }
  }

  // ==================== PENGURUS STATE + SINKRONISASI LIVE ====================
  let state = loadLocalState();
  let listeners = [];
  let lanServerAvailable = false;
  let lastSyncedTimestamp = state.updatedAt || 0;

  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;

  function normalizeSessions(target) {
    if (!target.activeSessionId) target.activeSessionId = 'ses-default';
    if (!target.savedSessions || typeof target.savedSessions !== 'object') {
      target.savedSessions = {};
    }
    target.savedSessions[target.activeSessionId] = {
      id: target.activeSessionId,
      meeting: JSON.parse(JSON.stringify(target.meeting)),
      agendas: JSON.parse(JSON.stringify(target.agendas || [])),
      minutes: JSON.parse(JSON.stringify(target.minutes || [])),
      attendance: JSON.parse(JSON.stringify(target.attendance || [])),
      feedbacks: JSON.parse(JSON.stringify(target.feedbacks || [])),
      proposals: JSON.parse(JSON.stringify(target.proposals || [])),
      comments: JSON.parse(JSON.stringify(target.comments || []))
    };
    return target;
  }

  function loadLocalState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.meeting && Array.isArray(parsed.attendance)) {
          return normalizeSessions(parsed);
        }
      }
    } catch (err) {
      console.warn('Ralat membaca localStorage:', err);
    }
    const fresh = normalizeSessions(createDefaultState());
    saveLocalOnly(fresh);
    return fresh;
  }

  function saveLocalOnly(nextState) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState));
    } catch (err) {
      console.warn('Gagal menulis localStorage:', err);
    }
  }

  function notifyListeners() {
    listeners.forEach((fn) => {
      try {
        fn(state, { lanServerAvailable });
      } catch (e) {
        console.error(e);
      }
    });
  }

  function commitState(mutator, broadcast = true) {
    const draft = JSON.parse(JSON.stringify(state));
    mutator(draft);
    draft.updatedAt = Date.now();
    normalizeSessions(draft);
    state = draft;
    lastSyncedTimestamp = state.updatedAt;
    saveLocalOnly(state);

    if (broadcast && channel) {
      channel.postMessage({ type: 'STATE_SYNC', state });
    }
    if (broadcast && lanServerAvailable) {
      pushStateToLanServer(state);
    }
    notifyListeners();
  }

  function replaceState(nextState, broadcast = false) {
    if (!nextState || !nextState.meeting) return;
    state = normalizeSessions(nextState);
    lastSyncedTimestamp = state.updatedAt || Date.now();
    saveLocalOnly(state);
    if (broadcast && channel) {
      channel.postMessage({ type: 'STATE_SYNC', state });
    }
    if (broadcast && lanServerAvailable) {
      pushStateToLanServer(state);
    }
    notifyListeners();
  }

  function createNewSession({ title, siri, datetime, location, chair, secretary, agendaLines, copyStaff }) {
    const newId = 'ses-' + Date.now();
    const parsedAgendas = (agendaLines || [])
      .map((line, idx) => ({ id: `ag-${Date.now()}-${idx}`, text: line.trim() }))
      .filter((a) => a.text.length > 0);
    const agendas =
      parsedAgendas.length > 0
        ? parsedAgendas
        : [{ id: `ag-${Date.now()}-0`, text: 'Kata Aluan Pengerusi & Pengesahan Kuorum' }];

    commitState((draft) => {
      normalizeSessions(draft);
      const nextAttendance = copyStaff
        ? (draft.attendance || []).map((a, idx) => ({
            ...a,
            id: `att-${Date.now()}-${idx}`,
            status: 'Belum Sah',
            seat: null,
            time: '-',
            note: ''
          }))
        : [];

      draft.activeSessionId = newId;
      draft.meeting = {
        title,
        siri,
        datetime,
        location,
        chair,
        secretary,
        status: 'MESYUARAT LIVE',
        activeAgendaId: agendas[0].id
      };
      draft.agendas = agendas;
      draft.minutes = [];
      draft.attendance = nextAttendance;
      draft.feedbacks = [];
      draft.proposals = [];
      draft.comments = [];
    });
    return newId;
  }

  function switchSession(sessionId) {
    commitState((draft) => {
      normalizeSessions(draft);
      const target = draft.savedSessions[sessionId];
      if (!target) return;
      draft.activeSessionId = sessionId;
      draft.meeting = JSON.parse(JSON.stringify(target.meeting));
      draft.agendas = JSON.parse(JSON.stringify(target.agendas || []));
      draft.minutes = JSON.parse(JSON.stringify(target.minutes || []));
      draft.attendance = JSON.parse(JSON.stringify(target.attendance || []));
      draft.feedbacks = JSON.parse(JSON.stringify(target.feedbacks || []));
      draft.proposals = JSON.parse(JSON.stringify(target.proposals || []));
      draft.comments = JSON.parse(JSON.stringify(target.comments || []));
    });
  }

  function deleteSession(sessionId) {
    commitState((draft) => {
      normalizeSessions(draft);
      const ids = Object.keys(draft.savedSessions);
      if (ids.length <= 1 || !draft.savedSessions[sessionId]) return;
      delete draft.savedSessions[sessionId];
      if (draft.activeSessionId === sessionId) {
        const fallbackId = Object.keys(draft.savedSessions)[0];
        const target = draft.savedSessions[fallbackId];
        draft.activeSessionId = fallbackId;
        draft.meeting = JSON.parse(JSON.stringify(target.meeting));
        draft.agendas = JSON.parse(JSON.stringify(target.agendas || []));
        draft.minutes = JSON.parse(JSON.stringify(target.minutes || []));
        draft.attendance = JSON.parse(JSON.stringify(target.attendance || []));
        draft.feedbacks = JSON.parse(JSON.stringify(target.feedbacks || []));
        draft.proposals = JSON.parse(JSON.stringify(target.proposals || []));
        draft.comments = JSON.parse(JSON.stringify(target.comments || []));
      }
    });
  }

  if (channel) {
    channel.onmessage = (ev) => {
      if (ev.data && ev.data.type === 'STATE_SYNC' && ev.data.state) {
        if ((ev.data.state.updatedAt || 0) >= (state.updatedAt || 0)) {
          state = ev.data.state;
          saveLocalOnly(state);
          notifyListeners();
        }
      }
    };
  }

  global.addEventListener('storage', (ev) => {
    if (ev.key === STORAGE_KEY && ev.newValue) {
      try {
        const incoming = JSON.parse(ev.newValue);
        if ((incoming.updatedAt || 0) > (state.updatedAt || 0)) {
          state = incoming;
          notifyListeners();
        }
      } catch (e) {
        // Abaikan
      }
    }
  });

  // ==================== OPTIONAL LAN HTTP SERVER SYNC ====================
  async function initLanSync() {
    if (location.protocol !== 'http:' && location.protocol !== 'https:') {
      return;
    }
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      const payload = await res.json();
      lanServerAvailable = true;

      if (payload && payload.meeting && (payload.updatedAt || 0) > (state.updatedAt || 0)) {
        state = payload;
        lastSyncedTimestamp = state.updatedAt;
        saveLocalOnly(state);
      } else if (!payload || !payload.meeting) {
        await pushStateToLanServer(state);
      }
      notifyListeners();

      // Poll ringan setiap 2.5 saat untuk sokongan pelayan PowerShell mudah alih
      setInterval(async () => {
        try {
          const r = await fetch('/api/state', { cache: 'no-store' });
          if (!r.ok) return;
          const remote = await r.json();
          if (remote && remote.meeting && (remote.updatedAt || 0) > lastSyncedTimestamp) {
            state = remote;
            lastSyncedTimestamp = remote.updatedAt;
            saveLocalOnly(state);
            notifyListeners();
          }
        } catch (_) {
          // Pelayan mungkin terputus seketika
        }
      }, 2500);
    } catch (_) {
      lanServerAvailable = false;
    }
  }

  async function pushStateToLanServer(nextState) {
    try {
      await fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(nextState)
      });
    } catch (_) {
      // Abaikan jika luar talian
    }
  }

  // ==================== PROFIL & UNDIAN PENGGUNA ====================
  function getProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { name: 'En. Aiman Zaki', unit: 'Pentadbiran', role: 'Setiausaha' };
  }

  function saveProfile(profile) {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    notifyListeners();
  }

  function getVotedIds() {
    try {
      const raw = localStorage.getItem(VOTED_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) {
      return [];
    }
  }

  function toggleVotedId(proposalId) {
    const voted = getVotedIds();
    const idx = voted.indexOf(proposalId);
    let added = false;
    if (idx >= 0) {
      voted.splice(idx, 1);
    } else {
      voted.push(proposalId);
      added = true;
    }
    localStorage.setItem(VOTED_KEY, JSON.stringify(voted));
    return added;
  }

  // Inisialisasi LAN sync jika berjalan di atas HTTP
  initLanSync();

  global.MeetingStore = {
    TOTAL_U_SEATS,
    getState: () => state,
    subscribe: (fn) => {
      listeners.push(fn);
      return () => {
        listeners = listeners.filter((f) => f !== fn);
      };
    },
    commit: commitState,
    replaceState,
    createNewSession,
    switchSession,
    deleteSession,
    resetDemo: () => {
      const fresh = normalizeSessions(createDefaultState());
      replaceState(fresh, true);
    },
    getProfile,
    saveProfile,
    getVotedIds,
    toggleVotedId,
    saveMinuteFile,
    getMinuteFile,
    deleteMinuteFile,
    isLanSyncActive: () => lanServerAvailable
  };
})(window);
