/* ==========================================================================
   store.js — Storan Data Setempat, IndexedDB Fail Minit & Sinkronisasi Live
   Disesuaikan dengan Minit & Maklumbalas Jawatankuasa Pengurusan ICT
   Hospital Baling (Bilangan 2 Tahun 2026 -> Mesyuarat Bilangan 3 Tahun 2026)
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'portal_mesyuarat_ict_hb_state_v2';
  const PROFILE_KEY = 'portal_mesyuarat_ict_hb_profile_v2';
  const VOTED_KEY = 'portal_mesyuarat_ict_hb_voted_v2';
  const CHANNEL_NAME = 'mesyuarat_ict_hb_live_v2';
  const DB_NAME = 'PortalMesyuaratHospitalBalingDB';
  const DB_STORE = 'minuteFiles';

  const TOTAL_U_SEATS = 22; // 9 sayap kiri + 4 barisan hadapan + 9 sayap kanan (+ Pengerusi = 23 ahli)

  const HOSPITAL_BALING_MEMBERS = [
    { name: 'Dr. Selvanaayagam Shanmuganathan', unit: 'Pengurusan Tertinggi', role: 'Pengarah Hospital Baling (Pengerusi)' },
    { name: 'Dr. Azhani Haliyati Binti Abdul Yamin', unit: 'Pengurusan Tertinggi', role: 'Timbalan Pengarah Perubatan' },
    { name: 'Dr. Hanisah Binti Taib', unit: 'Unit Keselamatan & Kesihatan Pekerjaan', role: 'Ketua Unit Keselamatan Dan Kesihatan Pekerjaan' },
    { name: 'Dr. Munawwar Bin Mohd Adnan', unit: 'Jabatan Pembedahan Am', role: 'Pakar Pembedahan Am' },
    { name: 'Dr. Nursyazana Binti Nazee Mudeen', unit: 'Jabatan Kecemasan & Trauma', role: 'Ketua Jabatan Kecemasan & Trauma' },
    { name: 'Nor Fazilah Bte Abdul Rahim', unit: 'Jabatan Dietetik & Sajian', role: 'Ketua Jabatan Dietetik & Sajian' },
    { name: 'Dr. Ahmad Zulhimi Bin Ismail', unit: 'Jabatan Patologi & Transfusi', role: 'Ketua Jabatan Patologi & Transfusi' },
    { name: 'Dr. Muhd Asraf Bin Ahmad', unit: 'Jabatan Obstetrik & Ginekologi', role: 'Ketua Jabatan Obstetrik & Ginekologi' },
    { name: 'Dr. Asrizuzairudin Bin Muhammad Ali', unit: 'Jabatan Orthopedik', role: 'Ketua Jabatan Orthopedik' },
    { name: 'Dr. Nur Izyani Farhana Binti Azmi', unit: 'Jabatan Psikiatri', role: 'Ketua Jabatan Psikiatri' },
    { name: 'Dr. Noor Fariha Binti Mohd Tubillah', unit: 'Jabatan Perubatan', role: 'Pakar Perubatan' },
    { name: 'Lim Say Hoon', unit: 'Jabatan Farmasi', role: 'Pegawai Farmasi' },
    { name: 'Anis Nurhuda Binti Askoya', unit: 'Unit Rekod Perubatan', role: 'Ketua Unit Rekod Perubatan' },
    { name: 'Adibahtul Amirah Binti Mohd Shafie', unit: 'Unit Terapi Cara Kerja', role: 'Ketua Unit Terapi Cara Kerja' },
    { name: 'Muhammad Aiman Bin Mat Zubir', unit: 'Unit Kejuruteraan', role: 'Ketua Unit Kejuruteraan' },
    { name: 'Nurul Sajdahany Binti Johari', unit: 'Unit Pengurusan Maklumat (ICT)', role: 'Ketua Unit Pengurusan Maklumat (F9)' },
    { name: 'Matron Baydura Binti Abu Bakar', unit: 'Unit Kejururawatan', role: 'Ketua Penyelia Jururawat' },
    { name: 'Raimah Binti Ismail', unit: 'Unit Kerja Sosial Perubatan', role: 'Ketua Unit Kerja Sosial Perubatan' },
    { name: 'Azrul Bin Mohamed Zin', unit: 'Unit Hemodialisis', role: 'Ketua Unit Hemodialisis' },
    { name: 'Noor Asyikin Binti Zolkefle', unit: 'Unit Keselamatan', role: 'Ketua Unit Keselamatan' },
    { name: 'Mahani Binti Hassan', unit: 'Unit Kejururawatan', role: 'Penyelia Jururawat' },
    { name: 'Nur Wahida Binti Majid', unit: 'Unit Perhubungan Awam', role: 'Ketua Unit Perhubungan Awam' },
    { name: 'Mohd Shahidan Bin Mohd Shafie', unit: 'Unit Pengurusan Maklumat (ICT)', role: 'Penolong Pegawai Teknologi Maklumat (FA6)' }
  ];

  const MINIT_BIL_2_2026_TEXT = [
    'MINIT MESYUARAT JAWATANKUASA PENGURUSAN ICT',
    'BILANGAN 2 TAHUN 2026',
    'HOSPITAL BALING',
    '====================================================================',
    'Tarikh : 17 November 2026',
    'Masa   : 3.30 Petang',
    'Tempat : Bilik Mesyuarat Utama, Hospital Baling',
    '',
    'HADIR (23 Ahli):',
    '1.  Dr. Selvanaayagam Shanmuganathan - Pengarah Hospital Baling (Pengerusi)',
    '2.  Dr. Azhani Haliyati Binti Abdul Yamin - Timbalan Pengarah Perubatan',
    '3.  Dr. Hanisah Binti Taib - Ketua Unit Keselamatan Dan Kesihatan Pekerjaan',
    '4.  Dr. Munawwar Bin Mohd Adnan - Pakar Pembedahan Am',
    '5.  Dr. Nursyazana Binti Nazee Mudeen - Ketua Jabatan Kecemasan & Trauma',
    '6.  Nor Fazilah Bte Abdul Rahim - Ketua Jabatan Dietetik & Sajian',
    '7.  Dr. Ahmad Zulhimi Bin Ismail - Ketua Jabatan Patologi & Transfusi',
    '8.  Dr. Muhd Asraf Bin Ahmad - Ketua Jabatan Obstetrik & Ginekologi',
    '9.  Dr. Asrizuzairudin Bin Muhammad Ali - Ketua Jabatan Orthopedik',
    '10. Dr. Nur Izyani Farhana Binti Azmi - Ketua Jabatan Psikiatri',
    '11. Dr. Noor Fariha Binti Mohd Tubillah - Pakar Perubatan',
    '12. Lim Say Hoon - Pegawai Farmasi',
    '13. Anis Nurhuda Binti Askoya - Ketua Unit Rekod Perubatan',
    '14. Adibahtul Amirah Binti Mohd Shafie - Ketua Unit Terapi Cara Kerja',
    '15. Muhammad Aiman Bin Mat Zubir - Ketua Unit Kejuruteraan',
    '16. Nurul Sajdahany Binti Johari - Ketua Unit Pengurusan Maklumat',
    '17. Matron Baydura Binti Abu Bakar - Ketua Penyelia Jururawat',
    '18. Raimah Binti Ismail - Ketua Unit Kerja Sosial Perubatan',
    '19. Azrul Bin Mohamed Zin - Ketua Unit Hemodialisis',
    '20. Noor Asyikin Binti Zolkefle - Ketua Unit Keselamatan',
    '21. Mahani Binti Hassan - Penyelia Jururawat',
    '22. Nur Wahida Binti Majid - Ketua Unit Perhubungan Awam',
    '23. Mohd Shahidan Bin Mohd Shafie - Penolong Pegawai Teknologi Maklumat',
    '',
    '1.0 PERUTUSAN PENGERUSI',
    '1.1 Pengerusi mengalu-alukan kehadiran semua ahli mesyuarat ke Mesyuarat Jawatankuasa Pengurusan ICT Bil 2/2026.',
    '1.2 Pengerusi memaklumkan akan mengadakan sesi pertemuan bersama syarikat teknologi bagi menilai sistem sokongan klinikal (termasuk sistem transcribing AI untuk nota klinikal dan discharge summary yang diadaptasi dari amalan di Australia) sebelum dipanggil untuk sesi pembentangan dan maklum balas warga hospital.',
    '1.3 Pengerusi menegaskan bahawa teknologi (seperti AI) hanyalah sebagai alat sokongan dan tidak boleh menggantikan penilaian klinikal serta pemeriksaan fizikal oleh pegawai perubatan.',
    '1.4 Perolehan Perkakasan ICT (Program MPIS): Tender bernilai RM70 juta bagi perolehan perkakasan (PC/komputer) untuk 70 buah hospital di bawah program MPIS dijangka bermula pada suku pertama tahun hadapan, dan Hospital Baling disasarkan untuk menerima pada suku pertama.',
    '1.5 Pengerusi memperkenalkan Ketua Unit Pengurusan Maklumat yang baharu, Puan Nurul Sajdahany Binti Johari, kepada semua ahli mesyuarat.',
    '(Tindakan : Makluman)',
    '',
    '2.0 PENGESAHAN MINIT MESYUARAT',
    '2.1 Minit Mesyuarat ICT Bil 1/2026 telah disahkan oleh Dr. Ahmad Zulhimi Bin Ismail dan disokong oleh Noor Asyikin Binti Zolkefle.',
    '(Tindakan : Makluman)',
    '',
    '3.0 PERKARA BERBANGKIT',
    '3.1 Permohonan penggunaan Aplikasi Penjejakan Sampel oleh Jabatan Patologi dan Transfusi: Hasil perbincangan bersama Pengarah Hospital dan Ketua Jabatan Kecemasan memutuskan bahawa tiada keperluan menggunakan aplikasi baharu tersebut memandangkan sistem sedia ada sudah mencukupi.',
    '(Tindakan : Makluman)',
    '',
    '4.0 LAPORAN UNIT PENGURUSAN MAKLUMAT',
    '4.1 Pemantauan Dasar Keselamatan ICT & Pencegahan Kebocoran Data:',
    '    - Penggunaan E-mel Rasmi: Elakkan WhatsApp untuk menghantar dokumen rasmi atau maklumat pesakit (PNC/patient data).',
    '    - Fail Mencurigakan: Jangan buka pautan atau fail zip mencurigakan dan laporkan kepada Unit ICT.',
    '    - Keselamatan Akaun & Kata Laluan (MPIS/Sistem Hospital): Dilarang berkongsi ID/kata laluan, wajib log keluar selepas guna komputer kongsi, dan klik Never pada Save Password.',
    '4.2 Transformasi Digital & Sistem Baharu: Bed Management System (BMS) telah dibangunkan dan mula dijalankan di ED, Klinik Pakar, dan wad. Paparan dashboard statistik (seperti jumlah pesakit pending di ED) akan diperkenalkan setelah sistem stabil sepenuhnya.',
    '4.3 Pencapaian & Perolehan Aset ICT (Tahun 2026): Sewa guna 12 desktop dan 10 laptop selesai dilaksanakan; Inventori Hospital menerima 1 pencetak label, 3 pencetak 3-in-1, dan perisian Windows Server.',
    '4.4 Penyelenggaraan Berkala: Backup pelayan (server) berkala termasuk pertukaran tape harian untuk PHIS, pembersihan perkakasan, dan pembaikan.',
    '',
    '5.0 HAL-HAL LAIN',
    '5.1 Jabatan Patologi & Transfusi (5.1.1): Pengurusan kontrak dan penyeliaan pencetak Kod Bar (Barcode/Label Printer) diserahkan kepada Unit Pengurusan Maklumat bagi pelaksanaan first-level support. Pencetak loaner dirujuk terus kepada vendor berkaitan; permohonan wad baharu (seperti Wad 10) disemak berdasarkan kontrak sedia ada.',
    '    (Tindakan : Jabatan Patologi dan Unit Pengurusan Maklumat)',
    '5.2 Kelulusan pemasangan menara telekomunikasi (4G/5G) di hospital dan pedalaman Baling sedang menunggu penyelarasan JKN; mini tower/mini pod dirancang bagi blok baharu.',
    '5.3 Jabatan Kecemasan dan Trauma (5.3.1 & 5.3.2): Isu sistem QMS yang kerap tergendala (hang) selepas jam 12.00 tengah malam dan memerlukan konfigurasi semula. Pengerusi memohon Unit Kejuruteraan melaksanakan tindakan susulan (follow-up) bersama vendor/Jenta.',
    '    (Tindakan : Unit Kejuruteraan)',
    '5.4 Perbincangan mendapatkan local backup (simpanan data sementara 24-72 jam) di pelayan hospital bagi mengurangkan impak apabila berlaku gangguan sistem berpusat.',
    '    (Tindakan : Unit Kejuruteraan)',
    '',
    '6.0 PENUTUP',
    '6.1 Mesyuarat ditangguhkan pada jam 4.30 petang.',
    '',
    'Disediakan oleh: Mohd Shahidan Bin Mohd Shafie (Penolong Pegawai Teknologi Maklumat FA6)',
    'Disemak oleh: Nurul Sajdahany Binti Johari (Pegawai Teknologi Maklumat F9)',
    'Disahkan oleh: Dr. Selvanaayagam Shanmuganathan (Pengarah Hospital Baling)'
  ].join('\n');

  function createDefaultState() {
    const now = Date.now();
    const currentAttendance = HOSPITAL_BALING_MEMBERS.map((m, idx) => {
      // Pengerusi + 2 urusetia ICT ditandakan hadir; ahli lain menunggu pengesahan QR/daftar masuk
      if (idx === 0) {
        return { id: `att-${idx + 1}`, ...m, status: 'Hadir Fizikal', seat: null, time: '15:15', note: 'Pengerusi Mesyuarat' };
      }
      if (idx === 15) {
        return { id: `att-${idx + 1}`, ...m, status: 'Hadir Fizikal', seat: 1, time: '15:10', note: 'Urusetia / Penyemak Minit' };
      }
      if (idx === 22) {
        return { id: `att-${idx + 1}`, ...m, status: 'Hadir Fizikal', seat: 2, time: '15:05', note: 'Setiausaha / Pencatat Minit' };
      }
      return { id: `att-${idx + 1}`, ...m, status: 'Belum Sah', seat: null, time: '-', note: '' };
    });

    const pastAttendance = HOSPITAL_BALING_MEMBERS.map((m, idx) => ({
      id: `past-att-${idx + 1}`,
      ...m,
      status: 'Hadir Fizikal',
      seat: idx === 0 ? null : idx,
      time: '15:30',
      note: idx === 0 ? 'Pengerusi' : ''
    }));

    const activeSession = {
      id: 'ses-bil3-2026',
      meeting: {
        title: 'Mesyuarat Jawatankuasa Pengurusan ICT Hospital Baling',
        siri: 'Bilangan 3 Tahun 2026',
        datetime: '17 Disember 2026 • 3:30 Petang',
        location: 'Bilik Mesyuarat Utama, Hospital Baling',
        chair: 'Dr. Selvanaayagam Shanmuganathan',
        secretary: 'Mohd Shahidan Bin Mohd Shafie (FA6)',
        status: 'MESYUARAT LIVE',
        activeAgendaId: 'ag-3',
        seatLayout: { left: 9, bottom: 4, right: 9 }
      },
      agendas: [
        { id: 'ag-1', text: '1.0 Perutusan Pengerusi' },
        { id: 'ag-2', text: '2.0 Pengesahan Minit Mesyuarat Bilangan 2 Tahun 2026' },
        { id: 'ag-3', text: '3.0 Maklumbalas Minit Bil. 2/2026 (Perkara 5.1.1 & 5.3.1–5.3.2)' },
        { id: 'ag-4', text: '4.0 Laporan Unit Pengurusan Maklumat (Keselamatan ICT, BMS & Aset)' },
        { id: 'ag-5', text: '5.0 Hal-Hal Lain' },
        { id: 'ag-6', text: '6.0 Penutup' }
      ],
      minutes: [
        {
          id: 'min-bil2-2026',
          title: 'Minit Mesyuarat Jawatankuasa Pengurusan ICT Bilangan 2 Tahun 2026 (Hospital Baling)',
          siri: 'Bil. 2 / 2026',
          date: '2026-11-17',
          author: 'Mohd Shahidan Bin Mohd Shafie',
          status: 'Untuk Semakan',
          summary:
            'Disemak oleh Pn. Nurul Sajdahany Binti Johari (F9) dan untuk pengesahan oleh Dr. Selvanaayagam Shanmuganathan. Merangkumi program MPIS RM70 juta, pematuhan dasar keselamatan ICT, Bed Management System (BMS), penyerahan penyeliaan pencetak kod bar Patologi (5.1.1), isu QMS ED selepas 12 tengah malam (5.3.1–5.3.2) & local backup pelayan (5.4).',
          fileName: 'Minit_Mesyuarat_ICT_Bil_2_2026_Hospital_Baling.txt',
          fileType: 'TXT',
          fileSize: MINIT_BIL_2_2026_TEXT.length,
          hasStoredBlob: false,
          sampleContent: MINIT_BIL_2_2026_TEXT
        }
      ],
      attendance: currentAttendance,
      feedbacks: [
        {
          id: 'fb-511',
          title: 'Perkara 5.1.1 — Pengurusan Kontrak & Penyeliaan Pencetak Kod Bar (Barcode/Label Printer)',
          ref: 'Minit Bil. 2/2026 - Perkara 5.1.1',
          category: 'Laporan Tindakan',
          author: 'Dr. Ahmad Zulhimi Bin Ismail (Jabatan Patologi & Transfusi)',
          pic: 'Jabatan Patologi & Transfusi dan Unit Pengurusan Maklumat',
          priority: 'Tinggi',
          status: 'Dalam Tindakan',
          detail:
            'Mesyuarat bersetuju agar urusan pengurusan kontrak dan penyeliaan pencetak Kod Bar diserahkan daripada Jabatan Patologi & Transfusi kepada Unit Pengurusan Maklumat bagi pelaksanaan sokongan peringkat pertama (first-level support). Bagi pencetak berstatus loaner (dipinjamkan melalui kontrak pembelian label), kerosakan perlu dirujuk terus kepada vendor berkaitan, manakala permohonan penambahan unit untuk wad baharu (seperti Wad 10) perlu disemak semula berdasarkan kontrak sedia ada.',
          picResponse: '',
          createdAt: now - 3600 * 1000 * 2
        },
        {
          id: 'fb-531',
          title: 'Perkara 5.3.1 & 5.3.2 — Isu Sistem QMS di Jabatan Kecemasan dan Trauma',
          ref: 'Minit Bil. 2/2026 - Perkara 5.3.1 & 5.3.2',
          category: 'Isu Berbangkit',
          author: 'Dr. Nursyazana Binti Nazee Mudeen (Jabatan Kecemasan & Trauma)',
          pic: 'Unit Kejuruteraan',
          priority: 'Tinggi',
          status: 'Baru',
          detail:
            'Jabatan Kecemasan dan Trauma membangkitkan isu sistem QMS yang kerap tergendala (hang) selepas jam 12.00 tengah malam dan memerlukan konfigurasi semula. Pengerusi memohon agar tindakan susulan (follow-up) dilaksanakan bersama pihak vendor/Jenta serta pihak berkaitan bagi menyelesaikan masalah tersebut.',
          picResponse: '',
          createdAt: now - 3600 * 1000
        },
        {
          id: 'fb-54',
          title: 'Perkara 5.4 — Cadangan Local Backup (24–72 Jam) di Pelayan Hospital',
          ref: 'Minit Bil. 2/2026 - Perkara 5.4',
          category: 'Laporan Tindakan',
          author: 'Dr. Selvanaayagam Shanmuganathan (Pengerusi)',
          pic: 'Unit Kejuruteraan & Unit Pengurusan Maklumat',
          priority: 'Sederhana',
          status: 'Dalam Tindakan',
          detail:
            'Pengerusi memaklumkan sedang berbincang dengan pihak berkaitan untuk mendapatkan local backup (simpanan data sementara 24–72 jam) di pelayan hospital bagi mengurangkan impak apabila berlaku gangguan sistem berpusat.',
          picResponse: '',
          createdAt: now - 1800 * 1000
        }
      ],
      proposals: [
        {
          id: 'prop-hb-1',
          title: 'Paparan Dashboard Statistik Pending ED pada Bed Management System (BMS)',
          category: 'Teknologi & Digital',
          desc: 'Memperkenalkan modul statistik jumlah pesakit pending di Jabatan Kecemasan & Trauma sejurus sistem BMS stabil sepenuhnya.',
          author: 'Nurul Sajdahany Binti Johari',
          votes: 8,
          status: 'Dalam Pertimbangan',
          createdAt: now - 2400 * 1000
        },
        {
          id: 'prop-hb-2',
          title: 'Penilaian Sistem Transcribing AI untuk Nota Klinikal & Discharge Summary',
          category: 'Operasi',
          desc: 'Mengadakan sesi pembentangan vendor bersama pakar klinikal sebagai alat sokongan dokumentasi (bukan pengganti penilaian klinikal).',
          author: 'Dr. Selvanaayagam Shanmuganathan',
          votes: 7,
          status: 'Dalam Pertimbangan',
          createdAt: now - 1200 * 1000
        },
        {
          id: 'prop-hb-3',
          title: 'Semakan Pematuhan Keselamatan Kata Laluan & Larangan Penghantaran Data Pesakit di WhatsApp',
          category: 'Polisi & Tatacara',
          desc: 'Memastikan semua komputer kongsi wad/klinik dilog keluar selepas digunakan dan semua dokumen rasmi/PNC dihantar melalui e-mel rasmi.',
          author: 'Mohd Shahidan Bin Mohd Shafie',
          votes: 6,
          status: 'Diterima',
          createdAt: now - 600 * 1000
        }
      ],
      comments: [
        {
          id: 'com-hb-1',
          author: 'Dr. Selvanaayagam Shanmuganathan',
          unit: 'Pengurusan Tertinggi',
          tag: 'Komen',
          text: 'Selamat datang ke Mesyuarat Jawatankuasa Pengurusan ICT Bil. 3/2026. Mohon ahli mengimbas Kod QR untuk pengesahan kehadiran dan mengemas kini maklumbalas Perkara 5.1.1 serta 5.3.1–5.3.2.',
          time: '15:20',
          pinned: true,
          reactions: { '👍': 5, '✅': 3 }
        },
        {
          id: 'com-hb-2',
          author: 'Nurul Sajdahany Binti Johari',
          unit: 'Unit Pengurusan Maklumat (ICT)',
          tag: 'Tindakan',
          text: 'Minit Mesyuarat Bilangan 2 Tahun 2026 telah dimuat naik di tab Minit Mesyuarat untuk semakan dan pengesahan ahli.',
          time: '15:22',
          pinned: false,
          reactions: { '👍': 4 }
        }
      ]
    };

    const pastSession = {
      id: 'ses-bil2-2026',
      meeting: {
        title: 'Mesyuarat Jawatankuasa Pengurusan ICT Hospital Baling',
        siri: 'Bilangan 2 Tahun 2026',
        datetime: '17 November 2026 • 3:30 Petang – 4:30 Petang',
        location: 'Bilik Mesyuarat Utama, Hospital Baling',
        chair: 'Dr. Selvanaayagam Shanmuganathan',
        secretary: 'Mohd Shahidan Bin Mohd Shafie (FA6)',
        status: 'TAMAT',
        activeAgendaId: 'past-ag-6'
      },
      agendas: [
        { id: 'past-ag-1', text: '1.0 Perutusan Pengerusi' },
        { id: 'past-ag-2', text: '2.0 Pengesahan Minit Mesyuarat ICT Bil 1/2026' },
        { id: 'past-ag-3', text: '3.0 Perkara Berbangkit (Aplikasi Penjejakan Sampel Patologi)' },
        { id: 'past-ag-4', text: '4.0 Laporan Unit Pengurusan Maklumat' },
        { id: 'past-ag-5', text: '5.0 Hal-Hal Lain (5.1 – 5.4)' },
        { id: 'past-ag-6', text: '6.0 Penutup (Ditangguhkan 4.30 Petang)' }
      ],
      minutes: activeSession.minutes,
      attendance: pastAttendance,
      feedbacks: activeSession.feedbacks,
      proposals: [],
      comments: []
    };

    return {
      updatedAt: now,
      activeSessionId: activeSession.id,
      savedSessions: {
        [activeSession.id]: activeSession,
        [pastSession.id]: pastSession
      },
      meeting: activeSession.meeting,
      agendas: activeSession.agendas,
      minutes: activeSession.minutes,
      attendance: activeSession.attendance,
      feedbacks: activeSession.feedbacks,
      proposals: activeSession.proposals,
      comments: activeSession.comments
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

  function getSeatLayout(targetState) {
    const sl = (targetState && targetState.meeting && targetState.meeting.seatLayout) || {};
    return {
      left: Math.max(1, Math.min(15, Number(sl.left) || 9)),
      bottom: Math.max(1, Math.min(10, Number(sl.bottom) || 4)),
      right: Math.max(1, Math.min(15, Number(sl.right) || 9))
    };
  }

  function getTotalUSeats(targetState) {
    const sl = getSeatLayout(targetState);
    return sl.left + sl.bottom + sl.right;
  }

  function normalizeSessions(target) {
    if (!target.activeSessionId) target.activeSessionId = 'ses-bil3-2026';
    if (target.meeting && !target.meeting.seatLayout) {
      target.meeting.seatLayout = { left: 9, bottom: 4, right: 9 };
    }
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
        : [{ id: `ag-${Date.now()}-0`, text: '1.0 Perutusan Pengerusi' }];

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
        activeAgendaId: agendas[0].id,
        seatLayout: { left: 9, bottom: 4, right: 9 }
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
          state = normalizeSessions(ev.data.state);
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
          state = normalizeSessions(incoming);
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
        state = normalizeSessions(payload);
        lastSyncedTimestamp = state.updatedAt;
        saveLocalOnly(state);
      } else if (!payload || !payload.meeting) {
        await pushStateToLanServer(state);
      }
      notifyListeners();

      setInterval(async () => {
        try {
          const r = await fetch('/api/state', { cache: 'no-store' });
          if (!r.ok) return;
          const remote = await r.json();
          if (remote && remote.meeting && (remote.updatedAt || 0) > lastSyncedTimestamp) {
            state = normalizeSessions(remote);
            lastSyncedTimestamp = remote.updatedAt;
            saveLocalOnly(state);
            notifyListeners();
          }
        } catch (_) {}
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
    } catch (_) {}
  }

  // ==================== PROFIL & UNDIAN PENGGUNA ====================
  function getProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { name: 'Mohd Shahidan Bin Mohd Shafie', unit: 'Unit Pengurusan Maklumat (ICT)', role: 'Setiausaha' };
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

  initLanSync();

  global.MeetingStore = {
    TOTAL_U_SEATS,
    getSeatLayout,
    getTotalUSeats,
    HOSPITAL_BALING_MEMBERS,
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
