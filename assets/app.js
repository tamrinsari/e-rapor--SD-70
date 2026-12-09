/* e-Rapor SD Sederhana v2.0 — Mode Supabase + GitHub Pages (RLS Aman + SheetJS Browser Excel) */
function getRuntimeConfig() {
  const fileCfg = window.ERAPOR_CONFIG || {};
  const lsUrl = localStorage.getItem('erapor_sb_url') || '';
  const lsKey = localStorage.getItem('erapor_sb_key') || '';
  const rawUrl = (lsUrl || fileCfg.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const rawKey = (lsKey || fileCfg.SUPABASE_ANON_KEY || '').trim();
  return {
    MODE: 'SUPABASE',
    SUPABASE_URL: rawUrl,
    SUPABASE_ANON_KEY: rawKey
  };
}

function isSupabaseConfigured(cfg) {
  return Boolean(
    cfg.SUPABASE_URL &&
    cfg.SUPABASE_ANON_KEY &&
    !cfg.SUPABASE_URL.includes('GANTI-') &&
    !cfg.SUPABASE_ANON_KEY.includes('GANTI-') &&
    cfg.SUPABASE_URL.startsWith('http')
  );
}

const DIMENSI_PROFIL_LULUSAN = [
  'Keimanan dan Ketakwaan terhadap Tuhan YME',
  'Kewargaan',
  'Penalaran Kritis',
  'Kreativitas',
  'Kolaborasi',
  'Kemandirian',
  'Kesehatan',
  'Komunikasi'
];

const TEMA_KOKURIKULER_DEFAULT = [
  'Generasi Sehat dan Bugar',
  'Peduli dan Berbagi',
  'Aku Cinta Indonesia',
  'Hidup Hemat dan Produktif',
  'Berkarya untuk Sesama dan Bangsa',
  'Gaya Hidup Berkelanjutan'
];

const STATE = {
  token: localStorage.getItem('erapor_sd_token') || '',
  user: null,
  semesterInfo: null,
  sekolah: null,
  parsedGuru: [],
  parsedSiswa: [],
  guruList: [],
  siswaList: [],
  rombels: [],
  mapelData: { mapels: [], rombels: [], gurus: [] },
  tpData: { tps: [], options: [] },
  nilaiData: null,
  kokuMaster: null,
  kokuNilai: null,
  walasData: null,
  transkripData: null,
  schoolImages: {}
};

// ============================================================
// UTILITAS UI, TEMA, DARK MODE & HELPER
// ============================================================
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 11) return 'Selamat Pagi';
  if (h < 15) return 'Selamat Siang';
  if (h < 18) return 'Selamat Sore';
  return 'Selamat Malam';
}

function getInitials(name) {
  const parts = String(name || 'U').trim().split(/\s+/);
  return (parts[0]?.[0] || 'U').toUpperCase() + (parts[1]?.[0] || '').toUpperCase();
}

function initThemeAndIcons() {
  const savedTheme = localStorage.getItem('erapor_theme') || 'maroon';
  const savedMode = localStorage.getItem('erapor_mode') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  document.documentElement.setAttribute('data-mode', savedMode);

  const btnMenu = document.getElementById('btnMobileMenu');
  if (btnMenu) btnMenu.innerHTML = icon('menu', 18);
  const btnTheme = document.getElementById('btnThemePicker');
  if (btnTheme) btnTheme.innerHTML = icon('palette', 17);
  const btnLogout = document.getElementById('btnLogoutSide');
  if (btnLogout) btnLogout.innerHTML = `${icon('logout', 15)} Keluar Aplikasi`;
  const btnPass = document.getElementById('btnTogglePass');
  if (btnPass) btnPass.innerHTML = icon('eye', 16);
  const btnCfg = document.getElementById('btnCfgSupabase');
  if (btnCfg) btnCfg.innerHTML = `${icon('database', 13)} Koneksi`;

  syncThemeUI();
  document.addEventListener('click', (e) => {
    const pop = document.getElementById('themePopover');
    if (pop && !pop.classList.contains('hidden') && !e.target.closest('.theme-wrap')) {
      pop.classList.add('hidden');
    }
  });
}

function syncThemeUI() {
  const t = document.documentElement.getAttribute('data-theme') || 'maroon';
  const m = document.documentElement.getAttribute('data-mode') || 'light';
  document.querySelectorAll('.swatch').forEach(el => el.classList.toggle('active', el.dataset.t === t));
  const btnDark = document.getElementById('btnDarkMode');
  if (btnDark) btnDark.innerHTML = icon(m === 'dark' ? 'sun' : 'moon', 17);
}

function toggleThemePopover() {
  document.getElementById('themePopover')?.classList.toggle('hidden');
}

function setTheme(themeName) {
  document.documentElement.setAttribute('data-theme', themeName);
  localStorage.setItem('erapor_theme', themeName);
  syncThemeUI();
  document.getElementById('themePopover')?.classList.add('hidden');
}

function toggleDarkMode() {
  const cur = document.documentElement.getAttribute('data-mode') || 'light';
  const next = cur === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-mode', next);
  localStorage.setItem('erapor_mode', next);
  syncThemeUI();
}

function toggleLoginPassword() {
  const inp = document.getElementById('loginPass');
  const btn = document.getElementById('btnTogglePass');
  if (!inp || !btn) return;
  const isPass = inp.type === 'password';
  inp.type = isPass ? 'text' : 'password';
  btn.innerHTML = icon(isPass ? 'eyeOff' : 'eye', 16);
}

function showLoading(show, text = 'Memproses data...') {
  document.getElementById('loadingText').textContent = text;
  document.getElementById('loadingOverlay').classList.toggle('hidden', !show);
}

function toast(msg, isError = false) {
  const box = document.getElementById('toastBox');
  const el = document.createElement('div');
  el.className = 'toast-item' + (isError ? ' error' : '');
  el.innerHTML = `${icon(isError ? 'alert' : 'checkCircle', 18)}<span>${esc(msg)}</span>`;
  box.appendChild(el);
  setTimeout(() => el.remove(), 4200);
}

function toggleSidebar() {
  document.getElementById('sidebar').classList.toggle('show');
}

function openModal(title, bodyHtml, footerHtml = '', large = false, icoName = 'edit') {
  document.getElementById('modalTitle').innerHTML = `${icon(icoName, 17)} ${esc(title)}`;
  document.getElementById('modalBody').innerHTML = bodyHtml;
  document.getElementById('modalFooter').innerHTML = footerHtml || `<button class="btn btn-outline" onclick="closeModal()">Tutup</button>`;
  document.getElementById('modalDialog').classList.toggle('modal-lg', large);
  document.getElementById('appModal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('appModal').classList.add('hidden');
}

function setPageHeader(title, icoName = 'dashboard') {
  document.getElementById('pageTitle').textContent = title;
  const icoBox = document.getElementById('pageTitleIco');
  if (icoBox) icoBox.innerHTML = icon(icoName, 18);
}

function readFileAsBase64(file, maxKB = 1024) {
  return new Promise((resolve, reject) => {
    if (file.size > maxKB * 1024) {
      reject(new Error(`Ukuran file terlalu besar (maksimal ${maxKB} KB).`));
      return;
    }
    const r = new FileReader();
    r.onload = e => resolve(e.target.result);
    r.onerror = () => reject(new Error('Gagal membaca file.'));
    r.readAsDataURL(file);
  });
}

// ============================================================
// ADAPTER KOMUNIKASI SUPABASE RPC & SHEETJS BROWSER EXCEL
// ============================================================
async function apiCall(action, data = {}, silent = false) {
  const cfg = getRuntimeConfig();
  if (!isSupabaseConfigured(cfg)) {
    throw new Error('Koneksi Supabase belum diatur. Isi SUPABASE_URL & SUPABASE_ANON_KEY di config.js atau klik tombol Koneksi.');
  }
  if (!silent) showLoading(true);
  try {
    const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/rpc/erapor_api`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': cfg.SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${cfg.SUPABASE_ANON_KEY}`
      },
      body: JSON.stringify({
        p_action: action,
        p_token: STATE.token || null,
        p_data: data || {}
      })
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) { throw new Error('Respon server Supabase tidak valid: ' + text.slice(0, 120)); }
    if (!res.ok) {
      throw new Error(json.message || json.hint || `HTTP ${res.status}: Pastikan schema_supabase.sql sudah dijalankan di SQL Editor Supabase.`);
    }
    if (json.code === 401) { logout(true); throw new Error(json.message || 'Sesi berakhir.'); }
    if (!json.ok) throw new Error(json.message || 'Permintaan gagal.');
    return json;
  } finally {
    if (!silent) showLoading(false);
  }
}

function openSupabaseConfigModal() {
  const cfg = getRuntimeConfig();
  const hasOverride = Boolean(localStorage.getItem('erapor_sb_url'));
  openModal('Pengaturan Koneksi Supabase', `
    <div class="alert alert-info small">
      ${icon('info', 16)}
      <div>Untuk permanen bagi seluruh guru &amp; siswa di GitHub Pages, isi <code>config.js</code> di repositori Anda. Form ini juga bisa dipakai untuk uji coba langsung di browser ini.</div>
    </div>
    <div class="form-group">
      <label class="form-label">Supabase Project URL</label>
      <input id="cfg_sb_url" class="form-control" placeholder="https://xxxxxxxxxxxx.supabase.co" value="${esc(cfg.SUPABASE_URL.includes('GANTI-') ? '' : cfg.SUPABASE_URL)}">
    </div>
    <div class="form-group">
      <label class="form-label">Supabase Anon / Public Key</label>
      <textarea id="cfg_sb_key" rows="3" class="form-control" placeholder="eyJhbGciOiJIUzI1NiIs...">${esc(cfg.SUPABASE_ANON_KEY.includes('GANTI-') ? '' : cfg.SUPABASE_ANON_KEY)}</textarea>
    </div>
    ${hasOverride ? `<div class="small text-muted">Saat ini menggunakan konfigurasi tersimpan di browser lokal.</div>` : ''}
  `, `
    ${hasOverride ? `<button class="btn btn-outline" onclick="resetSupabaseLocalConfig()">Reset ke config.js</button>` : ''}
    <button class="btn btn-outline" onclick="closeModal()">Batal</button>
    <button class="btn btn-maroon" onclick="saveSupabaseLocalConfig()">${icon('save', 14)} Simpan &amp; Tes Koneksi</button>
  `, false, 'database');
}

async function saveSupabaseLocalConfig() {
  const url = document.getElementById('cfg_sb_url').value.trim().replace(/\/+$/, '');
  const key = document.getElementById('cfg_sb_key').value.trim();
  if (!url.startsWith('http') || key.length < 15) {
    toast('Masukkan Project URL dan Anon Key Supabase yang valid.', true);
    return;
  }
  localStorage.setItem('erapor_sb_url', url);
  localStorage.setItem('erapor_sb_key', key);
  closeModal();
  try {
    await apiCall('getPublicInit');
    toast('Koneksi ke Supabase berhasil!');
    showLoginScreen();
  } catch (e) {
    toast(e.message, true);
  }
}

function resetSupabaseLocalConfig() {
  localStorage.removeItem('erapor_sb_url');
  localStorage.removeItem('erapor_sb_key');
  closeModal();
  toast('Konfigurasi browser direset ke config.js.');
  showLoginScreen();
}

function excelSerialToIso(v) {
  if (v instanceof Date && !isNaN(v.getTime())) {
    const y = v.getFullYear();
    const m = String(v.getMonth() + 1).padStart(2, '0');
    const d = String(v.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(v ?? '').trim();
}

async function uploadExcelForParse(file) {
  if (typeof XLSX === 'undefined') {
    throw new Error('Library SheetJS (XLSX) belum termuat. Pastikan koneksi internet aktif saat membuka GitHub Pages.');
  }
  showLoading(true, 'Membaca file Excel di browser...');
  try {
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array', cellDates: true });
    const firstSheet = wb.SheetNames[0];
    if (!firstSheet) throw new Error('Worksheet tidak ditemukan dalam file Excel.');
    const ws = wb.Sheets[firstSheet];
    const rawMatrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
    return rawMatrix.map(row => (Array.isArray(row) ? row.map(excelSerialToIso) : []));
  } finally {
    showLoading(false);
  }
}

function exportXlsxWorkbook(filename, sheets) {
  if (typeof XLSX === 'undefined') {
    toast('Library SheetJS (XLSX) belum termuat.', true);
    return;
  }
  const wb = XLSX.utils.book_new();
  sheets.forEach((sh, idx) => {
    const name = String(sh.name || `Sheet${idx+1}`).replace(/[:\\/?*\[\]]/g, '').slice(0, 31) || `Sheet${idx+1}`;
    const ws = XLSX.utils.aoa_to_sheet(sh.rows || []);
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  XLSX.writeFile(wb, filename);
}

function downloadTemplateTP(tingkat, namaMapel) {
  const rows = [
    ['Tingkat', 'Nama Mata Pelajaran', 'Deskripsi Tujuan Pembelajaran (Awali huruf kecil tanpa "Peserta didik dapat")'],
    [tingkat, namaMapel, 'memahami konsep dasar materi sesuai capaian pembelajaran'],
    [tingkat, namaMapel, 'menerapkan keterampilan pemecahan masalah dalam kehidupan sehari-hari']
  ];
  exportXlsxWorkbook(`Template_TP_Kelas${tingkat}.xlsx`, [{ name: 'Tujuan_Pembelajaran', rows }]);
  toast('Template Excel TP berhasil diunduh.');
}

function downloadTemplateNilai() {
  if (!STATE.nilaiData) return;
  const { mapel, tps, rows: siswaRows } = STATE.nilaiData;
  const header = ['NISN', 'Nama Siswa', 'Nilai Akhir (0-100)'];
  tps.forEach((tp, idx) => header.push(`TP_${idx + 1} (T=Optimal, R=Perlu Peningkatan)`));
  const sheetRows = [header];
  siswaRows.forEach(s => {
    const r = [s.nisn, s.nama_siswa, s.nilai_akhir !== '' && s.nilai_akhir !== null ? Number(s.nilai_akhir) : ''];
    tps.forEach(tp => {
      if ((s.tp_optimal || []).includes(tp.id_tp)) r.push('T');
      else if ((s.tp_peningkatan || []).includes(tp.id_tp)) r.push('R');
      else r.push('');
    });
    sheetRows.push(r);
  });
  const refRows = [['Kode', 'ID_TP', 'Deskripsi Tujuan Pembelajaran']];
  tps.forEach((tp, idx) => refRows.push([`TP_${idx + 1}`, tp.id_tp, tp.deskripsi_tp]));
  const safeRmb = String(mapel.rombel).replace(/[^a-zA-Z0-9_-]/g, '_');
  const safeMp = String(mapel.nama_singkat).replace(/[^a-zA-Z0-9_-]/g, '_');
  exportXlsxWorkbook(`Import_Nilai_${safeRmb}_${safeMp}.xlsx`, [
    { name: 'Input_Nilai', rows: sheetRows },
    { name: 'Daftar_TP', rows: refRows }
  ]);
  toast('Format Excel Import Nilai berhasil diunduh.');
}

async function downloadLegerExcel(rombel, allSem = false) {
  try {
    const res = await apiCall('getLegerData', { rombel });
    const { semester_aktif, semesters, siswas, mapels, nilai_all, walas } = res.data;
    const safeRmb = String(rombel).replace(/[^a-zA-Z0-9_-]/g, '_');

    if (!allSem) {
      const nMap = {};
      (nilai_all || []).filter(n => n.kode_semester === semester_aktif).forEach(n => {
        if (!nMap[n.nisn]) nMap[n.nisn] = {};
        nMap[n.nisn][n.id_mapel] = n.nilai_akhir;
      });
      const wMap = {};
      (walas || []).forEach(w => wMap[w.nisn] = w);

      const header = ['No', 'NISN', 'NIS', 'Nama Siswa', 'JK', ...mapels.map(m => m.nama_singkat), 'Jumlah', 'Rata-Rata', 'Sakit', 'Izin', 'Alpa', 'Keterangan'];
      const rows = [header];
      siswas.forEach((s, idx) => {
        const r = [idx + 1, s.nisn, s.nis || '', s.nama_siswa, s.jk || ''];
        let sum = 0, cnt = 0;
        mapels.forEach(m => {
          const val = nMap[s.nisn]?.[m.id_mapel];
          if (val !== undefined && val !== null && val !== '') {
            const f = Number(val);
            r.push(f); sum += f; cnt++;
          } else r.push('');
        });
        const w = wMap[s.nisn] || { sakit: 0, izin: 0, alpa: 0, status_kenaikan: '' };
        r.push(cnt > 0 ? Number(sum.toFixed(2)) : '');
        r.push(cnt > 0 ? Number((sum / cnt).toFixed(2)) : '');
        r.push(Number(w.sakit || 0), Number(w.izin || 0), Number(w.alpa || 0), w.status_kenaikan || '');
        rows.push(r);
      });
      exportXlsxWorkbook(`Leger_${safeRmb}_${semester_aktif}.xlsx`, [{ name: `Leger_${semester_aktif}`, rows }]);
    } else {
      const sheets = [];
      semesters.forEach(sm => {
        const sCode = sm.kode_semester;
        const nRows = (nilai_all || []).filter(n => n.kode_semester === sCode);
        if (nRows.length === 0 && sCode !== semester_aktif) return;
        const mCols = [];
        const nMap = {};
        nRows.sort((a, b) => Number(a.urutan_rapor || 0) - Number(b.urutan_rapor || 0)).forEach(nr => {
          if (!mCols.includes(nr.nama_singkat)) mCols.push(nr.nama_singkat);
          if (!nMap[nr.nisn]) nMap[nr.nisn] = {};
          nMap[nr.nisn][nr.nama_singkat] = nr.nilai_akhir;
        });
        const header = ['No', 'NISN', 'Nama Siswa', ...mCols, 'Rata-Rata'];
        const rows = [header];
        siswas.forEach((s, idx) => {
          const r = [idx + 1, s.nisn, s.nama_siswa];
          let sum = 0, cnt = 0;
          mCols.forEach(mc => {
            const v = nMap[s.nisn]?.[mc];
            if (v !== undefined && v !== null && v !== '') { const f = Number(v); r.push(f); sum += f; cnt++; }
            else r.push('');
          });
          r.push(cnt > 0 ? Number((sum / cnt).toFixed(2)) : '');
          rows.push(r);
        });
        sheets.push({ name: sm.nama_semester, rows });
      });
      if (sheets.length === 0) sheets.push({ name: 'Leger', rows: [['Belum ada data nilai pada rombel ini.']] });
      exportXlsxWorkbook(`Leger_Semua_Semester_${safeRmb}.xlsx`, sheets);
    }
    toast('File Leger Excel berhasil diunduh.');
  } catch (e) { toast(e.message, true); }
}

// ============================================================
// BOOT & AUTENTIKASI
// ============================================================
async function bootApp() {
  initThemeAndIcons();
  if (STATE.token) {
    try {
      const res = await apiCall('getSessionUser', {}, true);
      STATE.user = res.data.user;
      STATE.sekolah = res.data.sekolah;
      STATE.semesterInfo = res.data.semester_info;
      showMainApp();
      return;
    } catch (e) {
      localStorage.removeItem('erapor_sd_token');
      STATE.token = '';
    }
  }
  await showLoginScreen();
}

async function showLoginScreen() {
  document.getElementById('appView').classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
  try {
    const res = await apiCall('getPublicInit', {}, true);
    if (res.data.sekolah?.nama_sekolah) {
      document.getElementById('loginSchoolName').textContent = res.data.sekolah.nama_sekolah;
    }
    if (res.data.sekolah?.logo_sekolah) {
      document.getElementById('loginLogoBox').innerHTML = `<img src="${res.data.sekolah.logo_sekolah}" alt="Logo Sekolah">`;
    }
    const sel = document.getElementById('loginSemester');
    sel.innerHTML = res.data.semesters.map(s =>
      `<option value="${esc(s.kode_semester)}" ${s.is_aktif == 1 ? 'selected' : ''}>${esc(s.nama_semester)} (${esc(s.mode_projek)})</option>`
    ).join('');
  } catch (e) {
    const box = document.getElementById('loginError');
    box.innerHTML = `${icon('alert', 16)}<span>${esc(e.message || 'Gagal terhubung ke Supabase. Pastikan config.js sudah diisi dan schema_supabase.sql telah dijalankan.')}</span>`;
    box.classList.remove('hidden');
  }
}

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = document.getElementById('loginError');
  box.classList.add('hidden');
  try {
    const res = await apiCall('login', {
      username: document.getElementById('loginUser').value.trim(),
      password: document.getElementById('loginPass').value,
      semester: document.getElementById('loginSemester').value
    });
    STATE.token = res.data.token;
    STATE.user = res.data.user;
    STATE.semesterInfo = res.data.semester_info;
    localStorage.setItem('erapor_sd_token', STATE.token);
    showMainApp();
  } catch (err) {
    box.innerHTML = `${icon('alert', 16)}<span>${esc(err.message)}</span>`;
    box.classList.remove('hidden');
  }
});

function logout(silent = false) {
  localStorage.removeItem('erapor_sd_token');
  STATE.token = '';
  STATE.user = null;
  if (!silent) showLoginScreen();
  else location.reload();
}

// ============================================================
// NAVIGASI SIDEBAR BERIKON & ROUTER
// ============================================================
function showMainApp() {
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');
  document.getElementById('topUserName').textContent = STATE.user.nama;
  document.getElementById('topUserRole').textContent = STATE.user.role.toUpperCase();
  document.getElementById('topUserAvatar').textContent = getInitials(STATE.user.nama);
  document.getElementById('sideSemester').innerHTML = `${icon('calendar', 11)} ${esc(STATE.semesterInfo ? STATE.semesterInfo.nama_semester : STATE.user.semester)}`;

  const r = STATE.user.role;
  const sections = [
    {
      title: 'Utama',
      items: [
        { id: 'dashboard', ico: 'dashboard', label: 'Dashboard', roles: ['admin','guru','walas'] },
        { id: 'portal_siswa', ico: 'students', label: 'Rapor & Perkembangan', roles: ['siswa'] },
      ]
    },
    {
      title: 'Data Master (Excel Dapodik)',
      items: [
        { id: 'sekolah', ico: 'school', label: 'Profil, Logo & TTD', roles: ['admin'] },
        { id: 'import', ico: 'excel', label: 'Unggah Excel Dapodik', roles: ['admin'] },
        { id: 'guru', ico: 'teacher', label: 'Data Guru & Walas', roles: ['admin'] },
        { id: 'siswa', ico: 'students', label: 'Data Peserta Didik', roles: ['admin','walas'] },
        { id: 'mapel', ico: 'book', label: 'Mapel & Mapping Rapor', roles: ['admin'] },
      ]
    },
    {
      title: 'Penilaian & Kokurikuler',
      items: [
        { id: 'tp', ico: 'target', label: 'Tujuan Pembelajaran (TP)', roles: ['admin','guru','walas'] },
        { id: 'nilai', ico: 'edit', label: 'Input Nilai Rapor', roles: ['admin','guru','walas'] },
        { id: 'kokurikuler', ico: 'sparkles', label: 'Kokurikuler (2025/2026)', roles: ['admin','guru','walas'] },
        { id: 'walas', ico: 'clipboard', label: 'Panel Wali Kelas', roles: ['admin','walas'] },
        { id: 'status', ico: 'chart', label: 'Status & Statistik Nilai', roles: ['admin','guru','walas'] },
      ]
    },
    {
      title: 'Pelaporan & Pemeliharaan',
      items: [
        { id: 'transkrip', ico: 'award', label: 'Transkrip Ijazah (Kls 6)', roles: ['admin','walas'] },
        { id: 'cetak', ico: 'printer', label: 'Cetak Rapor & Leger', roles: ['admin','walas'] },
        { id: 'backup', ico: 'database', label: 'Backup & Restore JSON', roles: ['admin'] },
        { id: 'profil_akun', ico: 'key', label: 'Ubah Password Akun', roles: ['admin','guru','walas','siswa'] },
      ]
    }
  ];

  let html = '';
  for (const sec of sections) {
    const allowed = sec.items.filter(it => it.roles.includes(r));
    if (allowed.length === 0) continue;
    html += `<div class="nav-section">${sec.title}</div>`;
    for (const it of allowed) {
      html += `<a class="nav-item" data-page="${it.id}" onclick="navigate('${it.id}')">${icon(it.ico, 16)}<span>${it.label}</span></a>`;
    }
  }
  document.getElementById('sidebarMenu').innerHTML = html;
  navigate(r === 'siswa' ? 'portal_siswa' : 'dashboard');
}

function navigate(page) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === page));
  document.getElementById('sidebar').classList.remove('show');
  const routes = {
    dashboard: renderDashboard,
    sekolah: renderSekolah,
    import: renderImportDapodik,
    guru: renderGuru,
    siswa: renderSiswa,
    mapel: renderMapel,
    tp: renderTP,
    nilai: renderNilaiRapor,
    kokurikuler: renderKokurikuler,
    walas: renderWalas,
    status: renderStatusPenilaian,
    transkrip: renderTranskrip,
    cetak: renderCetak,
    backup: renderBackup,
    portal_siswa: renderPortalSiswa,
    profil_akun: renderProfilAkun
  };
  if (routes[page]) routes[page]();
}

// ============================================================
// 1. DASHBOARD MODERN DENGAN HERO, QUICK ACTIONS & CHECKLIST
// ============================================================
async function renderDashboard() {
  setPageHeader('Dashboard e-Rapor SD', 'dashboard');
  try {
    const res = await apiCall('getDashboard');
    const d = res.data;
    const locked = Number(d.sekolah.kunci_input) === 1;
    const isAdmin = STATE.user.role === 'admin';

    const steps = [
      { done: Boolean(d.sekolah.npsn && d.sekolah.nama_ks), label: 'Lengkapi Profil, Kepala Sekolah, Logo & Tanggal Rapor', page: 'sekolah' },
      { done: d.rekap.guru > 0 && d.rekap.siswa > 0, label: 'Unggah File Excel GTK & Peserta Didik dari Dapodik', page: 'import' },
      { done: d.rekap.mapel > 0, label: 'Terapkan Paket Mapel Kurmer SD & Guru Pengampu', page: 'mapel' },
      { done: d.rekap.nilai > 0, label: 'Input Tujuan Pembelajaran, Nilai Rapor & Kokurikuler', page: 'nilai' },
      { done: d.rekap.nilai > 0 && Boolean(d.sekolah.tanggal_rapor), label: 'Unduh Leger Excel & Cetak Rapor PDF Siap Jilid', page: 'cetak' }
    ];

    document.getElementById('pageContent').innerHTML = `
      <div class="hero-banner">
        <div>
          <div class="small" style="opacity:.85;">${getGreeting()}, <strong>${esc(STATE.user.nama)}</strong></div>
          <h2>${esc(d.sekolah.nama_sekolah)}</h2>
          <div class="hero-meta">
            ${d.sekolah.npsn ? `<span class="hero-chip">${icon('school', 13)} NPSN: ${esc(d.sekolah.npsn)}</span>` : ''}
            <span class="hero-chip">${icon('calendar', 13)} ${esc(STATE.semesterInfo?.nama_semester || STATE.user.semester)}</span>
            <span class="hero-chip">${icon('sparkles', 13)} Mode: ${esc(STATE.semesterInfo?.mode_projek || 'KOKURIKULER')}</span>
            <span class="hero-chip">${icon(locked ? 'lock' : 'unlock', 13)} Input Nilai: ${locked ? 'DITUTUP' : 'DIBUKA'}</span>
          </div>
        </div>
        ${isAdmin ? `
          <div class="flex flex-wrap gap-2">
            <button class="btn btn-outline-light btn-sm" onclick="handleToggleLock()">
              ${icon(locked ? 'unlock' : 'lock', 15)} ${locked ? 'Buka Input Nilai' : 'Tutup Input Nilai'}
            </button>
          </div>` : ''}
      </div>

      <div class="grid grid-4 mb-3">
        <div class="stat-card" style="background:linear-gradient(135deg,#7c3aed,#4c1d95)">
          <div class="stat-ico-badge">${icon('teacher', 20)}</div>
          <div class="stat-bg-ico">${icon('teacher', 82)}</div>
          <div class="stat-label">Guru &amp; Wali Kelas</div>
          <div class="stat-value">${d.rekap.guru}</div>
        </div>
        <div class="stat-card" style="background:linear-gradient(135deg,#2563eb,#1e3a8a)">
          <div class="stat-ico-badge">${icon('students', 20)}</div>
          <div class="stat-bg-ico">${icon('students', 82)}</div>
          <div class="stat-label">Peserta Didik Aktif</div>
          <div class="stat-value">${d.rekap.siswa}</div>
        </div>
        <div class="stat-card" style="background:linear-gradient(135deg,#ea580c,#9a3412)">
          <div class="stat-ico-badge">${icon('layers', 20)}</div>
          <div class="stat-bg-ico">${icon('layers', 82)}</div>
          <div class="stat-label">Rombongan Belajar</div>
          <div class="stat-value">${d.rekap.rombel}</div>
        </div>
        <div class="stat-card" style="background:linear-gradient(135deg,#059669,#065f46)">
          <div class="stat-ico-badge">${icon('book', 20)}</div>
          <div class="stat-bg-ico">${icon('book', 82)}</div>
          <div class="stat-label">Mapel Terpetakan</div>
          <div class="stat-value">${d.rekap.mapel}</div>
        </div>
      </div>

      <div class="quick-actions">
        ${isAdmin ? `
          <button class="quick-btn" onclick="navigate('import')">
            <div class="quick-ico" style="background:#dcfce7;color:#15803d;">${icon('excel', 20)}</div>
            <div><div class="fw-bold small">Unggah Excel Dapodik</div><div class="text-muted" style="font-size:11.5px;">Impor GTK &amp; PD</div></div>
          </button>
          <button class="quick-btn" onclick="navigate('mapel')">
            <div class="quick-ico" style="background:#dbeafe;color:#1d4ed8;">${icon('book', 20)}</div>
            <div><div class="fw-bold small">Mapel Kurmer 1-Klik</div><div class="text-muted" style="font-size:11.5px;">Mapping &amp; Pengampu</div></div>
          </button>` : `
          <button class="quick-btn" onclick="navigate('tp')">
            <div class="quick-ico" style="background:#fef3c7;color:#b45309;">${icon('target', 20)}</div>
            <div><div class="fw-bold small">Tujuan Pembelajaran</div><div class="text-muted" style="font-size:11.5px;">Kelola TP Mapel</div></div>
          </button>
          <button class="quick-btn" onclick="navigate('kokurikuler')">
            <div class="quick-ico" style="background:#f3e8ff;color:#6d28d9;">${icon('sparkles', 20)}</div>
            <div><div class="fw-bold small">Kokurikuler 2025</div><div class="text-muted" style="font-size:11.5px;">8 Dimensi Lulusan</div></div>
          </button>`}
        <button class="quick-btn" onclick="navigate('nilai')">
          <div class="quick-ico" style="background:#fee2e2;color:#b91c1c;">${icon('edit', 20)}</div>
          <div><div class="fw-bold small">Input Nilai Rapor</div><div class="text-muted" style="font-size:11.5px;">Deskripsi Otomatis</div></div>
        </button>
        <button class="quick-btn" onclick="navigate('${STATE.user.role==='guru' ? 'status' : 'cetak'}')">
          <div class="quick-ico" style="background:#e0e7ff;color:#4338ca;">${icon(STATE.user.role==='guru' ? 'chart' : 'printer', 20)}</div>
          <div><div class="fw-bold small">${STATE.user.role==='guru' ? 'Statistik Nilai' : 'Cetak Rapor & Leger'}</div><div class="text-muted" style="font-size:11.5px;">${STATE.user.role==='guru' ? 'Grafik & Progres' : 'PDF Siap Jilid & Excel'}</div></div>
        </button>
      </div>

      <div class="grid grid-2">
        <div class="card">
          <div class="card-header"><span class="card-title-ico">${icon('checkCircle', 17)} Progres Kesiapan Rapor Semester Ini</span></div>
          <div class="card-body">
            <div class="step-list">
              ${steps.map((st, idx) => `
                <div class="step-item ${st.done ? 'done' : ''}">
                  <div class="flex items-center gap-2">
                    <div class="step-num">${st.done ? icon('check', 14) : (idx + 1)}</div>
                    <div class="small fw-semi">${st.label}</div>
                  </div>
                  ${isAdmin || st.page === 'nilai' ? `<button class="btn btn-outline btn-xs" onclick="navigate('${st.page}')">Buka ${icon('arrowRight', 12)}</button>` : ''}
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><span class="card-title-ico">${icon('layers', 17)} Daftar Rombel Terdeteksi (${d.daftar_rombel.length})</span></div>
          <div class="card-body table-wrap">
            ${d.daftar_rombel.length === 0
              ? `<div class="text-muted small">Belum ada data siswa. Unggah file Excel Peserta Didik pada menu <strong>Unggah Excel Dapodik</strong>.</div>`
              : `<table class="data-table"><thead><tr><th>No</th><th>Nama Rombel</th><th>Tingkat</th><th>Peserta Didik</th></tr></thead><tbody>
                  ${d.daftar_rombel.map((r,i) => `<tr><td>${i+1}</td><td class="fw-semi">${esc(r.rombel)}</td><td>Kelas ${r.tingkat}</td><td><span class="badge badge-blue">${icon('students', 12)} ${r.jml_siswa} siswa</span></td></tr>`).join('')}
                 </tbody></table>`}
          </div>
        </div>
      </div>
    `;
  } catch (e) { toast(e.message, true); }
}

async function handleToggleLock() {
  try {
    const res = await apiCall('toggleInputLock');
    toast(res.message);
    renderDashboard();
  } catch (e) { toast(e.message, true); }
}

// ============================================================
// 2. PROFIL SEKOLAH, LOGO, KOP & TTD KS
// ============================================================
async function renderSekolah() {
  setPageHeader('Profil Sekolah, Logo, Kop & TTD', 'school');
  const res = await apiCall('getSekolah');
  const s = res.data;
  STATE.schoolImages = {
    logo_pemda: s.logo_pemda || '',
    logo_sekolah: s.logo_sekolah || '',
    kop_sekolah: s.kop_sekolah || '',
    ttd_ks: s.ttd_ks || ''
  };

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="card-header"><span class="card-title-ico">${icon('school', 17)} Identitas Satuan Pendidikan &amp; Pengaturan Cetak</span></div>
      <div class="card-body">
        <form id="formSekolah">
          <div class="grid grid-3">
            <div class="form-group"><label class="form-label">NPSN</label><input id="sk_npsn" class="form-control" value="${esc(s.npsn)}"></div>
            <div class="form-group" style="grid-column:span 2"><label class="form-label">Nama Sekolah</label><input id="sk_nama" class="form-control" value="${esc(s.nama_sekolah)}" required></div>
            <div class="form-group" style="grid-column:span 2"><label class="form-label">Alamat Jalan</label><input id="sk_alamat" class="form-control" value="${esc(s.alamat)}"></div>
            <div class="form-group"><label class="form-label">Kode Pos</label><input id="sk_pos" class="form-control" value="${esc(s.kode_pos)}"></div>
            <div class="form-group"><label class="form-label">Desa / Kelurahan</label><input id="sk_desa" class="form-control" value="${esc(s.desa)}"></div>
            <div class="form-group"><label class="form-label">Kecamatan</label><input id="sk_kec" class="form-control" value="${esc(s.kecamatan)}"></div>
            <div class="form-group"><label class="form-label">Kabupaten / Kota</label><input id="sk_kab" class="form-control" value="${esc(s.kabupaten)}"></div>
            <div class="form-group"><label class="form-label">Provinsi</label><input id="sk_prov" class="form-control" value="${esc(s.provinsi)}"></div>
            <div class="form-group"><label class="form-label">Tempat Cetak Rapor</label><input id="sk_tempat" class="form-control" value="${esc(s.tempat_rapor)}" placeholder="Contoh: Nipah Panjang"></div>
            <div class="form-group"><label class="form-label">Tanggal Pembagian Rapor</label><input type="date" id="sk_tgl" class="form-control" value="${esc(s.tanggal_rapor)}"></div>
          </div>
          <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;">
          <div class="grid grid-4">
            <div class="form-group" style="grid-column:span 2"><label class="form-label">Nama Kepala Sekolah (Beserta Gelar)</label><input id="sk_ks" class="form-control" value="${esc(s.nama_ks)}"></div>
            <div class="form-group"><label class="form-label">NIP / NIY KS</label><input id="sk_nipks" class="form-control" value="${esc(s.nip_ks)}"></div>
            <div class="form-group"><label class="form-label">Label Jabatan &amp; NIP</label>
              <div class="flex gap-1">
                <input id="sk_labelks" class="form-control" value="${esc(s.label_ks || 'Kepala Sekolah')}">
                <input id="sk_labelnip" class="form-control" style="width:82px" value="${esc(s.label_nip || 'NIP.')}">
              </div>
            </div>
          </div>
          <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;">
          <div class="grid grid-3">
            <div>
              <label class="form-label">${icon('image', 13)} Logo Pemda (1:1, maks 1 MB)</label>
              <div class="img-box" id="prev_logo_pemda">${STATE.schoolImages.logo_pemda ? `<img src="${STATE.schoolImages.logo_pemda}">` : '<span class="text-muted small">Belum diunggah</span>'}</div>
              <div class="flex gap-1"><input type="file" class="form-control form-control-sm" accept="image/*" onchange="onSchoolImg(this,'logo_pemda')"><button type="button" class="btn btn-outline btn-sm" onclick="clearSchoolImg('logo_pemda')">${icon('trash', 13)}</button></div>
            </div>
            <div>
              <label class="form-label">${icon('image', 13)} Logo Sekolah (1:1, maks 1 MB)</label>
              <div class="img-box" id="prev_logo_sekolah">${STATE.schoolImages.logo_sekolah ? `<img src="${STATE.schoolImages.logo_sekolah}">` : '<span class="text-muted small">Belum diunggah</span>'}</div>
              <div class="flex gap-1"><input type="file" class="form-control form-control-sm" accept="image/*" onchange="onSchoolImg(this,'logo_sekolah')"><button type="button" class="btn btn-outline btn-sm" onclick="clearSchoolImg('logo_sekolah')">${icon('trash', 13)}</button></div>
            </div>
            <div>
              <label class="form-label">${icon('image', 13)} TTD + Stempel KS (PNG Transparan)</label>
              <div class="img-box" id="prev_ttd_ks">${STATE.schoolImages.ttd_ks ? `<img src="${STATE.schoolImages.ttd_ks}">` : '<span class="text-muted small">Belum diunggah</span>'}</div>
              <div class="flex gap-1"><input type="file" class="form-control form-control-sm" accept="image/*" onchange="onSchoolImg(this,'ttd_ks')"><button type="button" class="btn btn-outline btn-sm" onclick="clearSchoolImg('ttd_ks')">${icon('trash', 13)}</button></div>
            </div>
          </div>
          <div class="mt-3">
            <label class="form-label">${icon('image', 13)} Kop Sekolah (Transkrip Nilai Ijazah, rekomendasi 981x262 px)</label>
            <div class="img-box" id="prev_kop_sekolah">${STATE.schoolImages.kop_sekolah ? `<img src="${STATE.schoolImages.kop_sekolah}">` : '<span class="text-muted small">Kosong (akan memakai header teks otomatis)</span>'}</div>
            <div class="flex gap-1"><input type="file" class="form-control form-control-sm" accept="image/*" onchange="onSchoolImg(this,'kop_sekolah')"><button type="button" class="btn btn-outline btn-sm" onclick="clearSchoolImg('kop_sekolah')">${icon('trash', 13)} Hapus</button></div>
          </div>
          <div class="text-right mt-3">
            <button type="submit" class="btn btn-maroon">${icon('save', 15)} Simpan Profil &amp; Aset Sekolah</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.getElementById('formSekolah').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiCall('saveSekolah', {
        npsn: document.getElementById('sk_npsn').value.trim(),
        nama_sekolah: document.getElementById('sk_nama').value.trim(),
        alamat: document.getElementById('sk_alamat').value.trim(),
        desa: document.getElementById('sk_desa').value.trim(),
        kecamatan: document.getElementById('sk_kec').value.trim(),
        kabupaten: document.getElementById('sk_kab').value.trim(),
        provinsi: document.getElementById('sk_prov').value.trim(),
        kode_pos: document.getElementById('sk_pos').value.trim(),
        nama_ks: document.getElementById('sk_ks').value.trim(),
        nip_ks: document.getElementById('sk_nipks').value.trim(),
        label_ks: document.getElementById('sk_labelks').value.trim(),
        label_nip: document.getElementById('sk_labelnip').value.trim(),
        tempat_rapor: document.getElementById('sk_tempat').value.trim(),
        tanggal_rapor: document.getElementById('sk_tgl').value,
        ...STATE.schoolImages
      });
      toast(res.message);
    } catch (err) { toast(err.message, true); }
  });
}

async function onSchoolImg(input, key) {
  const f = input.files[0];
  if (!f) return;
  try {
    const b64 = await readFileAsBase64(f, 1024);
    STATE.schoolImages[key] = b64;
    document.getElementById('prev_' + key).innerHTML = `<img src="${b64}">`;
  } catch (e) { toast(e.message, true); input.value = ''; }
}
function clearSchoolImg(key) {
  STATE.schoolImages[key] = '';
  document.getElementById('prev_' + key).innerHTML = '<span class="text-muted small">Belum diunggah</span>';
}

// ============================================================
// 3. UNGGAH EXCEL DAPODIK (100% OFFLINE + STYLED DROPZONE)
// ============================================================
function normKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function findHeaderRow(matrix, keywords) {
  for (let i = 0; i < Math.min(matrix.length, 15); i++) {
    const row = (matrix[i] || []).map(normKey);
    const hits = keywords.filter(k => row.some(c => c.includes(k)));
    if (hits.length >= 2) return i;
  }
  return 0;
}

function renderImportDapodik() {
  setPageHeader('Unggah Excel Dapodik (GTK & Peserta Didik)', 'excel');
  STATE.parsedGuru = [];
  STATE.parsedSiswa = [];

  document.getElementById('pageContent').innerHTML = `
    <div class="alert alert-info">
      ${icon('info', 18)}
      <div><strong>Tanpa Sinkron Web Service Dapodik:</strong> Cukup unduh file Excel <strong>Daftar GTK</strong> dan <strong>Daftar Peserta Didik</strong> dari aplikasi Dapodik lalu unggah di bawah ini. Sistem otomatis mendeteksi header, membentuk daftar rombel, dan membuat akun login guru &amp; siswa.</div>
    </div>
    <div class="grid grid-2">
      <div class="card">
        <div class="card-header"><span class="card-title-ico">${icon('teacher', 17)} 1. Unggah Data GTK / Guru Dapodik</span></div>
        <div class="card-body">
          <label class="upload-zone">
            <div class="upload-zone-ico">${icon('upload', 22)}</div>
            <div class="fw-bold">Klik untuk Pilih File Excel GTK</div>
            <div class="small text-muted mt-1">Mendukung format <code>.xlsx</code>, <code>.xls</code> ekspor Dapodik, dan <code>.csv</code></div>
            <input type="file" hidden accept=".xlsx,.xls,.csv" onchange="handleParseGuru(this)">
          </label>
          <div id="prevGuru" class="small text-muted text-center">Belum ada file GTK dipilih.</div>
        </div>
        <div class="card-footer text-right">
          <button id="btnCommitGuru" class="btn btn-maroon" disabled onclick="commitGuru()">${icon('save', 15)} Simpan Data Guru ke Database</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header"><span class="card-title-ico">${icon('students', 17)} 2. Unggah Data Peserta Didik Dapodik</span></div>
        <div class="card-body">
          <label class="upload-zone">
            <div class="upload-zone-ico" style="color:var(--primary);">${icon('upload', 22)}</div>
            <div class="fw-bold">Klik untuk Pilih File Excel Peserta Didik</div>
            <div class="small text-muted mt-1">Mendukung format <code>.xlsx</code>, <code>.xls</code> ekspor Dapodik, dan <code>.csv</code></div>
            <input type="file" hidden accept=".xlsx,.xls,.csv" onchange="handleParseSiswa(this)">
          </label>
          <div id="prevSiswa" class="small text-muted text-center">Belum ada file Peserta Didik dipilih.</div>
        </div>
        <div class="card-footer text-right">
          <button id="btnCommitSiswa" class="btn btn-primary" disabled onclick="commitSiswa()">${icon('save', 15)} Simpan Data Siswa ke Database</button>
        </div>
      </div>
    </div>
  `;
}

async function handleParseGuru(input) {
  const f = input.files[0]; if (!f) return;
  try {
    const matrix = await uploadExcelForParse(f);
    const hIdx = findHeaderRow(matrix, ['nama', 'nuptk', 'nip', 'jk']);
    const headers = (matrix[hIdx] || []).map(normKey);
    const col = alts => headers.findIndex(h => alts.some(a => h === a || h.includes(a)));

    const iNama = col(['namalengkap','namaptk','namagtk','nama']);
    const iNip = col(['nip']);
    const iNuptk = col(['nuptk']);
    const iJk = col(['jk','jeniskelamin','lp']);
    const iGDep = col(['gelardepan']);
    const iGBel = col(['gelarbelakang']);

    const rows = [];
    for (let r = hIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const nama = String(row[iNama] || '').trim();
      if (!nama || normKey(nama) === 'nama') continue;
      rows.push({
        nama_lengkap: nama,
        nip_niy: iNip >= 0 ? String(row[iNip] || '').trim() : '',
        nuptk: iNuptk >= 0 ? String(row[iNuptk] || '').trim() : '',
        jk: iJk >= 0 ? String(row[iJk] || '').trim() : '',
        gelar_depan: iGDep >= 0 ? String(row[iGDep] || '').trim() : '',
        gelar_belakang: iGBel >= 0 ? String(row[iGBel] || '').trim() : ''
      });
    }
    STATE.parsedGuru = rows;
    document.getElementById('btnCommitGuru').disabled = rows.length === 0;
    document.getElementById('prevGuru').innerHTML = rows.length === 0
      ? '<span class="text-danger">Header Nama/NIP tidak ditemukan. Pastikan memakai file ekspor GTK Dapodik.</span>'
      : `<div class="text-success fw-bold mb-2 text-left">${icon('checkCircle', 15)} Terbaca ${rows.length} data GTK dari <em>${esc(f.name)}</em>:</div>
         <div class="table-wrap"><table class="data-table"><thead><tr><th>Nama</th><th>NIP</th><th>NUPTK</th><th>JK</th></tr></thead>
         <tbody>${rows.slice(0,5).map(g => `<tr><td>${esc(g.nama_lengkap)}</td><td>${esc(g.nip_niy||'-')}</td><td>${esc(g.nuptk||'-')}</td><td>${esc(g.jk||'-')}</td></tr>`).join('')}</tbody></table></div>`;
  } catch (e) { toast(e.message, true); }
}

async function handleParseSiswa(input) {
  const f = input.files[0]; if (!f) return;
  try {
    const matrix = await uploadExcelForParse(f);
    const hIdx = findHeaderRow(matrix, ['nama', 'nisn', 'rombel']);
    const h1 = (matrix[hIdx] || []).map(normKey);
    const h2 = (matrix[hIdx + 1] || []).map(normKey);
    const hasSub = h2.some(h => h === 'nama' || h === 'pekerjaan' || h === 'nik');
    const startRow = hasSub ? hIdx + 2 : hIdx + 1;

    const col = alts => h1.findIndex(h => alts.some(a => h === a || h.includes(a)));
    const iNama = col(['namapesertadidik','namasiswa','nama']);
    const iNis = col(['nipd','nis']);
    const iNisn = col(['nisn']);
    const iJk = col(['jk','jeniskelamin','lp']);
    const iTmp = col(['tempatlahir']);
    const iTgl = col(['tanggallahir','tgllahir']);
    const iAgm = col(['agama']);
    const iRmb = col(['rombelsaatini','rombel','kelas']);
    const iAlm = col(['alamat']);

    let iAyah = col(['namaayah']), iPkAyah = col(['pekerjaanayah']);
    let iIbu = col(['namaibu']), iPkIbu = col(['pekerjaanibu']);
    if (hasSub && iAyah < 0) {
      const ag = h1.findIndex(h => h.includes('dataayah'));
      if (ag >= 0) {
        for (let c = ag; c < Math.min(ag + 6, h2.length); c++) {
          if (h2[c] === 'nama') iAyah = c;
          if (h2[c].includes('pekerjaan')) iPkAyah = c;
        }
      }
      const ig = h1.findIndex(h => h.includes('dataibu'));
      if (ig >= 0) {
        for (let c = ig; c < Math.min(ig + 6, h2.length); c++) {
          if (h2[c] === 'nama') iIbu = c;
          if (h2[c].includes('pekerjaan')) iPkIbu = c;
        }
      }
    }

    const rows = [];
    for (let r = startRow; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const nama = String(row[iNama] || '').trim();
      const nisn = String(row[iNisn] || '').trim();
      if (!nama || !nisn || normKey(nisn) === 'nisn') continue;
      rows.push({
        nama_siswa: nama,
        nis: iNis >= 0 ? String(row[iNis] || '').trim() : '',
        nisn: nisn,
        jk: iJk >= 0 ? String(row[iJk] || '').trim() : '',
        tempat_lahir: iTmp >= 0 ? String(row[iTmp] || '').trim() : '',
        tanggal_lahir: iTgl >= 0 ? String(row[iTgl] || '').trim() : '',
        agama: iAgm >= 0 ? String(row[iAgm] || '').trim() : '',
        rombel: iRmb >= 0 ? String(row[iRmb] || '').trim() : '',
        alamat_siswa: iAlm >= 0 ? String(row[iAlm] || '').trim() : '',
        nama_ayah: iAyah >= 0 ? String(row[iAyah] || '').trim() : '',
        pekerjaan_ayah: iPkAyah >= 0 ? String(row[iPkAyah] || '').trim() : '',
        nama_ibu: iIbu >= 0 ? String(row[iIbu] || '').trim() : '',
        pekerjaan_ibu: iPkIbu >= 0 ? String(row[iPkIbu] || '').trim() : ''
      });
    }
    STATE.parsedSiswa = rows;
    document.getElementById('btnCommitSiswa').disabled = rows.length === 0;
    document.getElementById('prevSiswa').innerHTML = rows.length === 0
      ? '<span class="text-danger">Header Nama/NISN/Rombel tidak ditemukan. Pastikan memakai file ekspor Peserta Didik Dapodik.</span>'
      : `<div class="text-success fw-bold mb-2 text-left">${icon('checkCircle', 15)} Terbaca ${rows.length} Peserta Didik dari <em>${esc(f.name)}</em>:</div>
         <div class="table-wrap"><table class="data-table"><thead><tr><th>NISN</th><th>Nama Siswa</th><th>JK</th><th>Rombel</th></tr></thead>
         <tbody>${rows.slice(0,5).map(s => `<tr><td>${esc(s.nisn)}</td><td>${esc(s.nama_siswa)}</td><td>${esc(s.jk)}</td><td>${esc(s.rombel||'-')}</td></tr>`).join('')}</tbody></table></div>`;
  } catch (e) { toast(e.message, true); }
}

async function commitGuru() {
  try { const res = await apiCall('importGuruDapodik', { rows: STATE.parsedGuru }); toast(res.message); navigate('guru'); }
  catch (e) { toast(e.message, true); }
}
async function commitSiswa() {
  try { const res = await apiCall('importSiswaDapodik', { rows: STATE.parsedSiswa }); toast(res.message); navigate('siswa'); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 4. DATA GURU & WALI KELAS (DENGAN PENCARIAN LANGSUNG)
// ============================================================
async function renderGuru() {
  setPageHeader('Data Guru, Gelar & Wali Kelas', 'teacher');
  const res = await apiCall('getGuruList');
  STATE.guruList = res.data.guru;
  STATE.rombels = res.data.rombels;

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title-ico">${icon('teacher', 17)} Daftar Guru &amp; Admin (${STATE.guruList.length})</span>
        <div class="flex flex-wrap gap-2 items-center">
          <div class="input-icon-wrap" style="width:210px;">
            <span class="input-ico-left">${icon('search', 14)}</span>
            <input class="form-control form-control-sm" placeholder="Cari nama / NIP..." oninput="filterGuruTable(this.value)">
          </div>
          <button class="btn btn-outline btn-sm" onclick="openModalTambahGuru()">${icon('plus', 14)} Tambah</button>
          <button class="btn btn-maroon btn-sm" onclick="navigate('import')">${icon('excel', 14)} Import GTK</button>
        </div>
      </div>
      <div class="card-body table-wrap">
        <table class="data-table">
          <thead><tr><th>No</th><th>Username</th><th>Nama &amp; Gelar</th><th>NIP/NIY</th><th>Peran</th><th>Wali Kelas</th><th>TTD</th><th>Aksi</th></tr></thead>
          <tbody id="tbodyGuruList"></tbody>
        </table>
      </div>
    </div>
  `;
  filterGuruTable('');
}

function filterGuruTable(q) {
  const kw = q.trim().toLowerCase();
  const list = STATE.guruList.filter(g => !kw || `${g.username} ${g.nama_lengkap} ${g.nip_niy} ${g.rombel_walas}`.toLowerCase().includes(kw));
  document.getElementById('tbodyGuruList').innerHTML = list.map((g, i) => {
    const full = `${g.gelar_depan ? g.gelar_depan + ' ' : ''}${g.nama_lengkap}${g.gelar_belakang ? ', ' + g.gelar_belakang : ''}`;
    const bdg = g.role === 'admin' ? 'badge-maroon' : (g.role === 'walas' ? 'badge-blue' : 'badge-gray');
    return `<tr>
      <td>${i+1}</td>
      <td><code>${esc(g.username)}</code></td>
      <td class="fw-semi">${esc(full)}</td>
      <td>${esc(g.nip_niy || '-')}</td>
      <td><span class="badge ${bdg}">${g.role.toUpperCase()}</span></td>
      <td>${g.rombel_walas ? `<span class="badge badge-blue">${esc(g.rombel_walas)}</span>` : '-'}</td>
      <td>${g.has_ttd == 1 ? `<span class="badge badge-green">${icon('check', 11)} Ada</span>` : '<span class="badge badge-gray">Kosong</span>'}</td>
      <td class="flex gap-1">
        <button class="btn btn-outline btn-xs" onclick="openModalEditGuru('${esc(g.username)}')">${icon('edit', 12)} Edit</button>
        <button class="btn btn-outline btn-xs" title="Reset Password" onclick="doResetPass('guru','${esc(g.username)}')">${icon('key', 12)}</button>
        ${g.username !== 'administrator' ? `<button class="btn btn-danger btn-xs" title="Hapus" onclick="doDeleteGuru('${esc(g.username)}')">${icon('trash', 12)}</button>` : ''}
      </td>
    </tr>`;
  }).join('') || `<tr><td colspan="8" class="text-center text-muted small">Tidak ada data guru yang cocok.</td></tr>`;
}

function openModalTambahGuru() {
  openModal('Tambah Guru / Admin Manual', `
    <div class="grid grid-2">
      <div class="form-group"><label class="form-label">Nama Lengkap (Tanpa Gelar)*</label><input id="ag_nama" class="form-control"></div>
      <div class="form-group"><label class="form-label">NIP / NIY</label><input id="ag_nip" class="form-control"></div>
      <div class="form-group"><label class="form-label">Gelar Depan</label><input id="ag_gd" class="form-control"></div>
      <div class="form-group"><label class="form-label">Gelar Belakang</label><input id="ag_gb" class="form-control" placeholder="S.Pd."></div>
      <div class="form-group"><label class="form-label">Peran</label>
        <select id="ag_role" class="form-select"><option value="guru">Guru</option><option value="walas">Wali Kelas</option><option value="admin">Administrator</option></select>
      </div>
      <div class="form-group"><label class="form-label">Wali Kelas Rombel</label>
        <select id="ag_rmb" class="form-select"><option value="">-- Bukan Wali Kelas --</option>${STATE.rombels.map(r => `<option value="${esc(r)}">${esc(r)}</option>`).join('')}</select>
      </div>
    </div>
  `, `<button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-maroon" onclick="submitTambahGuru()">${icon('save', 14)} Simpan</button>`, false, 'teacher');
}

async function submitTambahGuru() {
  try {
    const res = await apiCall('addGuru', {
      nama_lengkap: document.getElementById('ag_nama').value.trim(),
      nip_niy: document.getElementById('ag_nip').value.trim(),
      gelar_depan: document.getElementById('ag_gd').value.trim(),
      gelar_belakang: document.getElementById('ag_gb').value.trim(),
      role: document.getElementById('ag_role').value,
      rombel_walas: document.getElementById('ag_rmb').value
    });
    closeModal(); toast(res.message); renderGuru();
  } catch (e) { toast(e.message, true); }
}

let tempTtdWalas = null;
function openModalEditGuru(username) {
  const g = STATE.guruList.find(x => x.username === username);
  if (!g) return;
  tempTtdWalas = null;
  openModal('Edit Guru & Penetapan Wali Kelas', `
    <div class="grid grid-2">
      <div class="form-group"><label class="form-label">Nama Lengkap</label><input id="eg_nama" class="form-control" value="${esc(g.nama_lengkap)}"></div>
      <div class="form-group"><label class="form-label">NIP / NIY</label><input id="eg_nip" class="form-control" value="${esc(g.nip_niy)}"></div>
      <div class="form-group"><label class="form-label">Gelar Depan</label><input id="eg_gd" class="form-control" value="${esc(g.gelar_depan)}"></div>
      <div class="form-group"><label class="form-label">Gelar Belakang</label><input id="eg_gb" class="form-control" value="${esc(g.gelar_belakang)}"></div>
      <div class="form-group"><label class="form-label">Peran</label>
        <select id="eg_role" class="form-select">
          <option value="guru" ${g.role==='guru'?'selected':''}>Guru</option>
          <option value="walas" ${g.role==='walas'?'selected':''}>Wali Kelas</option>
          <option value="admin" ${g.role==='admin'?'selected':''}>Administrator</option>
        </select>
      </div>
      <div class="form-group"><label class="form-label">Wali Kelas Rombel</label>
        <select id="eg_rmb" class="form-select">
          <option value="">-- Bukan Wali Kelas --</option>
          ${STATE.rombels.map(r => `<option value="${esc(r)}" ${r===g.rombel_walas?'selected':''}>${esc(r)}</option>`).join('')}
        </select>
      </div>
      <div class="form-group"><label class="form-label">Status Akun</label>
        <select id="eg_aktif" class="form-select"><option value="1" ${g.status_aktif==1?'selected':''}>Aktif</option><option value="0" ${g.status_aktif==0?'selected':''}>Nonaktif</option></select>
      </div>
      <div class="form-group"><label class="form-label">Upload TTD Wali Kelas (PNG Transparan)</label>
        <input type="file" class="form-control form-control-sm" accept="image/*" onchange="onTtdWalasFile(this)">
      </div>
    </div>
  `, `<button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-maroon" onclick="submitEditGuru('${esc(username)}')">${icon('save', 14)} Simpan Perubahan</button>`, false, 'teacher');
}

async function onTtdWalasFile(inp) {
  if (!inp.files[0]) return;
  try { tempTtdWalas = await readFileAsBase64(inp.files[0], 1024); toast('File TTD siap disimpan.'); }
  catch (e) { toast(e.message, true); inp.value = ''; }
}

async function submitEditGuru(username) {
  try {
    const payload = {
      username,
      nama_lengkap: document.getElementById('eg_nama').value.trim(),
      nip_niy: document.getElementById('eg_nip').value.trim(),
      gelar_depan: document.getElementById('eg_gd').value.trim(),
      gelar_belakang: document.getElementById('eg_gb').value.trim(),
      role: document.getElementById('eg_role').value,
      rombel_walas: document.getElementById('eg_rmb').value,
      status_aktif: Number(document.getElementById('eg_aktif').value)
    };
    if (tempTtdWalas !== null) payload.ttd_walas = tempTtdWalas;
    const res = await apiCall('updateGuru', payload);
    closeModal(); toast(res.message); renderGuru();
  } catch (e) { toast(e.message, true); }
}

async function doDeleteGuru(username) {
  if (!confirm('Hapus data guru ' + username + '?')) return;
  try { const res = await apiCall('deleteGuru', { username }); toast(res.message); renderGuru(); }
  catch (e) { toast(e.message, true); }
}

async function doResetPass(tipe, username) {
  if (!confirm(`Reset password akun ${username} ke password default?`)) return;
  try { const res = await apiCall('resetUserPassword', { tipe, username }); toast(res.message); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 5. DATA PESERTA DIDIK & FOTO SISWA (DENGAN PENCARIAN LANGSUNG)
// ============================================================
let currentSiswaFilter = '';
async function renderSiswa(filterRombel = '') {
  currentSiswaFilter = filterRombel;
  setPageHeader('Data Peserta Didik', 'students');
  const res = await apiCall('getSiswaList', { rombel: filterRombel });
  STATE.siswaList = res.data.siswa;
  STATE.rombels = res.data.rombels;

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="card-header">
        <span class="card-title-ico">${icon('students', 17)} Daftar Peserta Didik (${STATE.siswaList.length})</span>
        <div class="flex flex-wrap gap-2 items-center">
          <div class="input-icon-wrap" style="width:200px;">
            <span class="input-ico-left">${icon('search', 14)}</span>
            <input class="form-control form-control-sm" placeholder="Cari nama / NISN..." oninput="filterSiswaTable(this.value)">
          </div>
          <select class="form-select form-select-sm" style="width:165px" onchange="renderSiswa(this.value)">
            <option value="">Semua Rombel</option>
            ${STATE.rombels.map(r => `<option value="${esc(r)}" ${r===filterRombel?'selected':''}>${esc(r)}</option>`).join('')}
          </select>
          ${STATE.user.role==='admin' ? `<button class="btn btn-outline btn-sm" onclick="openModalTambahSiswa()">${icon('plus', 14)} Tambah</button><button class="btn btn-maroon btn-sm" onclick="navigate('import')">${icon('excel', 14)} Import PD</button>` : ''}
        </div>
      </div>
      <div class="card-body table-wrap">
        <table class="data-table">
          <thead><tr><th>No</th><th>NISN</th><th>NIS</th><th>Nama Siswa</th><th>JK</th><th>Rombel</th><th>Foto</th><th>Aksi</th></tr></thead>
          <tbody id="tbodySiswaList"></tbody>
        </table>
      </div>
    </div>
  `;
  filterSiswaTable('');
}

function filterSiswaTable(q) {
  const kw = q.trim().toLowerCase();
  const list = STATE.siswaList.filter(s => !kw || `${s.nisn} ${s.nis} ${s.nama_siswa} ${s.rombel}`.toLowerCase().includes(kw));
  document.getElementById('tbodySiswaList').innerHTML = list.map((s,i) => `
    <tr>
      <td>${i+1}</td>
      <td><code>${esc(s.nisn)}</code></td>
      <td>${esc(s.nis||'-')}</td>
      <td class="fw-semi">${esc(s.nama_siswa)}</td>
      <td><span class="badge ${s.jk==='P'?'badge-maroon':'badge-blue'}">${esc(s.jk)}</span></td>
      <td><span class="badge badge-gray">${esc(s.rombel||'-')}</span></td>
      <td>${s.has_foto == 1 ? `<span class="badge badge-green">${icon('check', 11)} Ada</span>` : '<span class="badge badge-gray">-</span>'}</td>
      <td class="flex gap-1">
        <button class="btn btn-outline btn-xs" onclick="openModalEditSiswa('${esc(s.nisn)}','${esc(currentSiswaFilter)}')">${icon('edit', 12)} Edit</button>
        ${STATE.user.role==='admin' ? `<button class="btn btn-outline btn-xs" title="Reset Password" onclick="doResetPass('siswa','${esc(s.nisn)}')">${icon('key', 12)}</button><button class="btn btn-danger btn-xs" title="Hapus" onclick="doDeleteSiswa('${esc(s.nisn)}','${esc(currentSiswaFilter)}')">${icon('trash', 12)}</button>` : ''}
      </td>
    </tr>
  `).join('') || `<tr><td colspan="8" class="text-center text-muted small">Tidak ada data peserta didik yang cocok.</td></tr>`;
}

function openModalTambahSiswa() {
  openModal('Tambah Peserta Didik Manual', `
    <div class="grid grid-2">
      <div class="form-group"><label class="form-label">NISN*</label><input id="as_nisn" class="form-control"></div>
      <div class="form-group"><label class="form-label">NIS / NIPD</label><input id="as_nis" class="form-control"></div>
      <div class="form-group"><label class="form-label">Nama Siswa*</label><input id="as_nama" class="form-control"></div>
      <div class="form-group"><label class="form-label">Rombel (misal: Kelas 4A)*</label><input id="as_rmb" class="form-control"></div>
      <div class="form-group"><label class="form-label">JK</label><select id="as_jk" class="form-select"><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>
      <div class="form-group"><label class="form-label">Agama</label><input id="as_agm" class="form-control" value="Islam"></div>
      <div class="form-group"><label class="form-label">Tempat Lahir</label><input id="as_tmp" class="form-control"></div>
      <div class="form-group"><label class="form-label">Tanggal Lahir</label><input type="date" id="as_tgl" class="form-control"></div>
    </div>
  `, `<button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-maroon" onclick="submitTambahSiswa()">${icon('save', 14)} Simpan</button>`, false, 'students');
}

async function submitTambahSiswa() {
  try {
    const res = await apiCall('addSiswa', {
      nisn: document.getElementById('as_nisn').value.trim(),
      nis: document.getElementById('as_nis').value.trim(),
      nama_siswa: document.getElementById('as_nama').value.trim(),
      rombel: document.getElementById('as_rmb').value.trim(),
      jk: document.getElementById('as_jk').value,
      agama: document.getElementById('as_agm').value.trim(),
      tempat_lahir: document.getElementById('as_tmp').value.trim(),
      tanggal_lahir: document.getElementById('as_tgl').value
    });
    closeModal(); toast(res.message); renderSiswa();
  } catch (e) { toast(e.message, true); }
}

let tempFotoSiswa = null;
function openModalEditSiswa(nisn, currentFilter) {
  const s = STATE.siswaList.find(x => x.nisn === nisn);
  if (!s) return;
  tempFotoSiswa = null;
  openModal('Edit Biodata & Foto Peserta Didik', `
    <div class="grid grid-3">
      <div class="form-group"><label class="form-label">NISN</label><input class="form-control" value="${esc(s.nisn)}" disabled></div>
      <div class="form-group"><label class="form-label">NIS / NIPD</label><input id="es_nis" class="form-control" value="${esc(s.nis)}"></div>
      <div class="form-group"><label class="form-label">Rombel</label><input id="es_rmb" class="form-control" value="${esc(s.rombel)}"></div>
      <div class="form-group" style="grid-column:span 2"><label class="form-label">Nama Siswa</label><input id="es_nama" class="form-control" value="${esc(s.nama_siswa)}"></div>
      <div class="form-group"><label class="form-label">Tingkat (1-6)</label><input type="number" id="es_tkt" min="1" max="6" class="form-control" value="${s.tingkat||1}"></div>
      <div class="form-group"><label class="form-label">Jenis Kelamin</label><select id="es_jk" class="form-select"><option value="L" ${s.jk==='L'?'selected':''}>L</option><option value="P" ${s.jk==='P'?'selected':''}>P</option></select></div>
      <div class="form-group"><label class="form-label">Tempat Lahir</label><input id="es_tmp" class="form-control" value="${esc(s.tempat_lahir)}"></div>
      <div class="form-group"><label class="form-label">Tanggal Lahir</label><input id="es_tgl" class="form-control" value="${esc(s.tanggal_lahir)}"></div>
      <div class="form-group"><label class="form-label">Agama</label><input id="es_agm" class="form-control" value="${esc(s.agama)}"></div>
      <div class="form-group"><label class="form-label">Status Keluarga</label><input id="es_stkel" class="form-control" value="${esc(s.status_keluarga||'Anak Kandung')}"></div>
      <div class="form-group"><label class="form-label">Anak Ke-</label><input id="es_anak" class="form-control" value="${esc(s.anak_ke)}"></div>
      <div class="form-group"><label class="form-label">Asal Sekolah (TK/PAUD)</label><input id="es_asal" class="form-control" value="${esc(s.asal_sekolah)}"></div>
      <div class="form-group" style="grid-column:span 2"><label class="form-label">Alamat Siswa</label><input id="es_alm" class="form-control" value="${esc(s.alamat_siswa)}"></div>
      <div class="form-group"><label class="form-label">Nama Ayah</label><input id="es_ayah" class="form-control" value="${esc(s.nama_ayah)}"></div>
      <div class="form-group"><label class="form-label">Pekerjaan Ayah</label><input id="es_pkayah" class="form-control" value="${esc(s.pekerjaan_ayah)}"></div>
      <div class="form-group"><label class="form-label">Pas Foto Siswa (JPG/PNG maks 500 KB)</label><input type="file" class="form-control form-control-sm" accept="image/*" onchange="onFotoSiswaFile(this)"></div>
      <div class="form-group"><label class="form-label">Nama Ibu</label><input id="es_ibu" class="form-control" value="${esc(s.nama_ibu)}"></div>
      <div class="form-group"><label class="form-label">Pekerjaan Ibu</label><input id="es_pkibu" class="form-control" value="${esc(s.pekerjaan_ibu)}"></div>
    </div>
  `, `<button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-maroon" onclick="submitEditSiswa('${esc(nisn)}','${esc(currentFilter)}')">${icon('save', 14)} Simpan</button>`, true, 'students');
}

async function onFotoSiswaFile(inp) {
  if (!inp.files[0]) return;
  try { tempFotoSiswa = await readFileAsBase64(inp.files[0], 500); toast('Foto siswa siap disimpan.'); }
  catch (e) { toast(e.message, true); inp.value = ''; }
}

async function submitEditSiswa(nisn, currentFilter) {
  try {
    const payload = {
      nisn,
      nis: document.getElementById('es_nis').value.trim(),
      rombel: document.getElementById('es_rmb').value.trim(),
      nama_siswa: document.getElementById('es_nama').value.trim(),
      tingkat: Number(document.getElementById('es_tkt').value),
      jk: document.getElementById('es_jk').value,
      tempat_lahir: document.getElementById('es_tmp').value.trim(),
      tanggal_lahir: document.getElementById('es_tgl').value.trim(),
      agama: document.getElementById('es_agm').value.trim(),
      status_keluarga: document.getElementById('es_stkel').value.trim(),
      anak_ke: document.getElementById('es_anak').value.trim(),
      asal_sekolah: document.getElementById('es_asal').value.trim(),
      alamat_siswa: document.getElementById('es_alm').value.trim(),
      nama_ayah: document.getElementById('es_ayah').value.trim(),
      pekerjaan_ayah: document.getElementById('es_pkayah').value.trim(),
      nama_ibu: document.getElementById('es_ibu').value.trim(),
      pekerjaan_ibu: document.getElementById('es_pkibu').value.trim(),
    };
    if (tempFotoSiswa !== null) payload.foto_siswa = tempFotoSiswa;
    const res = await apiCall('updateSiswa', payload);
    closeModal(); toast(res.message); renderSiswa(currentFilter);
  } catch (e) { toast(e.message, true); }
}

async function doDeleteSiswa(nisn, currentFilter) {
  if (!confirm('Hapus siswa dengan NISN ' + nisn + '?')) return;
  try { const res = await apiCall('deleteSiswa', { nisn }); toast(res.message); renderSiswa(currentFilter); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 6. MATA PELAJARAN & MAPPING RAPOR (1-KLIK KURMER SD)
// ============================================================
async function renderMapel(selectedRombel = '') {
  setPageHeader('Mata Pelajaran & Mapping Rapor', 'book');
  const res = await apiCall('getMapelRombel', { rombel: selectedRombel });
  STATE.mapelData = res.data;
  const { mapels, rombels, gurus } = res.data;
  if (!selectedRombel && rombels.length > 0) return renderMapel(rombels[0].rombel);

  document.getElementById('pageContent').innerHTML = `
    <div class="alert alert-info flex flex-wrap justify-between items-center gap-2">
      <div class="flex items-center gap-2 small">${icon('zap', 18)}<span><strong>Setup 1-Klik Kurikulum Merdeka SD:</strong> Mengisi otomatis paket mapel sesuai tingkat kelas (IPAS &amp; Bahasa Inggris otomatis mulai kelas 3) dan mengaitkan Guru Kelas.</span></div>
      <div class="flex flex-wrap gap-1">
        <button class="btn btn-success btn-sm" onclick="doApplyPaketKurmer('')">${icon('zap', 14)} Terapkan Semua Rombel</button>
        ${selectedRombel ? `<button class="btn btn-outline btn-sm" onclick="doApplyPaketKurmer('${esc(selectedRombel)}')">Khusus ${esc(selectedRombel)}</button>` : ''}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div class="flex items-center gap-2">
          <span class="card-title-ico">${icon('book', 17)} Mapping Rombel:</span>
          <select class="form-select form-select-sm" style="width:185px" onchange="renderMapel(this.value)">
            ${rombels.map(r => `<option value="${esc(r.rombel)}" ${r.rombel===selectedRombel?'selected':''}>${esc(r.rombel)} (Kls ${r.tingkat})</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-wrap gap-1">
          <button class="btn btn-outline btn-sm" onclick="openModalTambahMapel('${esc(selectedRombel)}')">${icon('plus', 14)} Mapel Lokal</button>
          <button class="btn btn-maroon btn-sm" onclick="saveMappingBatch('${esc(selectedRombel)}')">${icon('save', 14)} Simpan Mapping</button>
        </div>
      </div>
      <div class="card-body table-wrap">
        ${mapels.length === 0
          ? '<div class="text-muted small">Belum ada mata pelajaran pada rombel ini. Klik <strong>Terapkan Semua Rombel</strong> di atas.</div>'
          : `<table class="data-table">
              <thead><tr><th>Urut</th><th>Nama Mapel (Rapor)</th><th>Singkat</th><th>Kelompok</th><th>Transkrip</th><th>Guru Pengampu</th><th>Hapus</th></tr></thead>
              <tbody id="tbodyMapel">
                ${mapels.map(m => `
                  <tr data-id="${esc(m.id_mapel)}">
                    <td style="width:65px"><input type="number" class="form-control form-control-sm mp-urut" value="${m.urutan_rapor}"></td>
                    <td><input class="form-control form-control-sm mp-nama" value="${esc(m.nama_mapel)}"></td>
                    <td style="width:105px"><input class="form-control form-control-sm mp-singkat" maxlength="20" value="${esc(m.nama_singkat)}"></td>
                    <td style="width:155px">
                      <select class="form-select form-select-sm mp-kel">
                        ${['Tanpa Kelompok','Mata Pelajaran Wajib','Muatan Lokal','Mata Pelajaran Pilihan'].map(k => `<option value="${k}" ${m.kelompok===k?'selected':''}>${k}</option>`).join('')}
                      </select>
                    </td>
                    <td style="width:85px">
                      <select class="form-select form-select-sm mp-tr">
                        <option value="1" ${m.masuk_transkrip==1?'selected':''}>Ya</option>
                        <option value="0" ${m.masuk_transkrip==0?'selected':''}>Tidak</option>
                      </select>
                    </td>
                    <td style="min-width:190px">
                      <select class="form-select form-select-sm mp-guru">
                        <option value="">-- Pilih Guru --</option>
                        ${gurus.map(g => `<option value="${esc(g.username)}" ${g.username===m.username_guru?'selected':''}>${esc(g.nama_full)}</option>`).join('')}
                      </select>
                    </td>
                    <td><button class="btn btn-danger btn-xs" onclick="doDeleteMapel('${esc(m.id_mapel)}','${esc(selectedRombel)}')">${icon('trash', 12)}</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>`}
      </div>
    </div>
  `;
}

async function doApplyPaketKurmer(rombel) {
  try { const res = await apiCall('applyPaketKurmerSD', { rombel }); toast(res.message); renderMapel(rombel); }
  catch (e) { toast(e.message, true); }
}

function openModalTambahMapel(rombel) {
  const gurus = STATE.mapelData.gurus || [];
  openModal('Tambah Mata Pelajaran Lokal / Muatan Lokal', `
    <div class="grid grid-2">
      <div class="form-group"><label class="form-label">Rombel</label><input id="nm_rmb" class="form-control" value="${esc(rombel)}" readonly></div>
      <div class="form-group"><label class="form-label">No. Urut di Rapor</label><input type="number" id="nm_urut" class="form-control" value="${(STATE.mapelData.mapels?.length||0)+1}"></div>
      <div class="form-group" style="grid-column:span 2"><label class="form-label">Nama Mata Pelajaran</label><input id="nm_nama" class="form-control" placeholder="Contoh: Koding dan Kecerdasan Artifisial / Bahasa Daerah"></div>
      <div class="form-group"><label class="form-label">Nama Singkat (Header Leger)</label><input id="nm_singkat" class="form-control" maxlength="20" placeholder="KKA"></div>
      <div class="form-group"><label class="form-label">Kelompok</label>
        <select id="nm_kel" class="form-select"><option value="Tanpa Kelompok">Tanpa Kelompok</option><option value="Muatan Lokal">Muatan Lokal</option><option value="Mata Pelajaran Pilihan">Mata Pelajaran Pilihan</option></select>
      </div>
      <div class="form-group" style="grid-column:span 2"><label class="form-label">Guru Pengampu</label>
        <select id="nm_guru" class="form-select"><option value="">-- Pilih Guru --</option>${gurus.map(g => `<option value="${esc(g.username)}">${esc(g.nama_full)}</option>`).join('')}</select>
      </div>
    </div>
  `, `<button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-maroon" onclick="submitTambahMapel()">${icon('save', 14)} Simpan Mapel</button>`, false, 'book');
}

async function submitTambahMapel() {
  try {
    const rmb = document.getElementById('nm_rmb').value;
    const res = await apiCall('saveMapelRombel', {
      rombel: rmb,
      nama_mapel: document.getElementById('nm_nama').value.trim(),
      nama_singkat: document.getElementById('nm_singkat').value.trim(),
      kelompok: document.getElementById('nm_kel').value,
      urutan_rapor: Number(document.getElementById('nm_urut').value),
      username_guru: document.getElementById('nm_guru').value
    });
    closeModal(); toast(res.message); renderMapel(rmb);
  } catch (e) { toast(e.message, true); }
}

async function saveMappingBatch(rombel) {
  const rows = [...document.querySelectorAll('#tbodyMapel tr')].map(tr => ({
    id_mapel: tr.dataset.id,
    urutan_rapor: Number(tr.querySelector('.mp-urut').value),
    nama_mapel: tr.querySelector('.mp-nama').value.trim(),
    nama_singkat: tr.querySelector('.mp-singkat').value.trim(),
    kelompok: tr.querySelector('.mp-kel').value,
    masuk_transkrip: Number(tr.querySelector('.mp-tr').value),
    username_guru: tr.querySelector('.mp-guru').value
  }));
  try { const res = await apiCall('updateMapelBatch', { items: rows }); toast(res.message); renderMapel(rombel); }
  catch (e) { toast(e.message, true); }
}

async function doDeleteMapel(id, rombel) {
  if (!confirm('Hapus mata pelajaran ini dari rombel?')) return;
  try { const res = await apiCall('deleteMapelRombel', { id_mapel: id }); toast(res.message); renderMapel(rombel); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 7. TUJUAN PEMBELAJARAN (TP)
// ============================================================
async function renderTP(tingkat = 0, namaMapel = '') {
  setPageHeader('Tujuan Pembelajaran (TP)', 'target');
  const res = await apiCall('getTP', { tingkat, nama_mapel: namaMapel });
  STATE.tpData = res.data;
  const opts = res.data.options || [];
  if (tingkat === 0 && opts.length > 0) return renderTP(Number(opts[0].tingkat), opts[0].nama_mapel);

  const selKey = `${tingkat}|${namaMapel}`;
  document.getElementById('pageContent').innerHTML = `
    <div class="alert alert-info small">
      ${icon('info', 18)}
      <div><strong>Aturan Penulisan TP:</strong> Awali dengan <strong>huruf kecil</strong> tanpa kata <em>"Peserta didik dapat"</em> (contoh: <code>memahami operasi hitung pecahan sederhana</code>). TP digunakan bersama untuk semua rombel pada tingkat yang sama.</div>
    </div>
    <div class="card">
      <div class="card-header">
        <div class="flex flex-wrap items-center gap-2">
          <span class="card-title-ico">${icon('target', 17)} Tingkat &amp; Mapel:</span>
          <select class="form-select form-select-sm" style="width:270px" onchange="const p=this.value.split('|');renderTP(Number(p[0]),p[1])">
            ${opts.map(o => `<option value="${o.tingkat}|${esc(o.nama_mapel)}" ${(`${o.tingkat}|${o.nama_mapel}`)===selKey?'selected':''}>Kelas ${o.tingkat} — ${esc(o.nama_mapel)}</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-wrap gap-1">
          <button class="btn btn-outline btn-sm" onclick="downloadTemplateTP(${tingkat},'${esc(namaMapel)}')">${icon('download', 14)} Template .xlsx</button>
          <label class="btn btn-primary btn-sm" style="cursor:pointer;">${icon('upload', 14)} Import Excel<input type="file" hidden accept=".xlsx,.xls,.csv" onchange="importTPExcel(this,${tingkat},'${esc(namaMapel)}')"></label>
          <button class="btn btn-maroon btn-sm" onclick="openModalTambahTP(${tingkat},'${esc(namaMapel)}')">${icon('plus', 14)} Tambah TP</button>
        </div>
      </div>
      <div class="card-body table-wrap">
        ${res.data.tps.length === 0
          ? '<div class="text-muted small">Belum ada Tujuan Pembelajaran untuk tingkat &amp; mapel ini.</div>'
          : `<table class="data-table">
              <thead><tr><th style="width:50px">No</th><th>Deskripsi Tujuan Pembelajaran</th><th style="width:85px">Aksi</th></tr></thead>
              <tbody>
                ${res.data.tps.map((tp, i) => `
                  <tr>
                    <td><span class="badge badge-gray">TP${i+1}</span></td>
                    <td>${esc(tp.deskripsi_tp)}</td>
                    <td><button class="btn btn-danger btn-xs" onclick="doDeleteTP('${esc(tp.id_tp)}',${tingkat},'${esc(namaMapel)}')">${icon('trash', 12)}</button></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>`}
      </div>
    </div>
  `;
}

function openModalTambahTP(tingkat, namaMapel) {
  let rowsHtml = '';
  for (let i = 1; i <= 5; i++) {
    rowsHtml += `<div class="form-group"><label class="form-label">Tujuan Pembelajaran ${i}</label><input class="form-control tp-new-input" placeholder="awali huruf kecil, misal: menjelaskan perubahan wujud benda..."></div>`;
  }
  openModal(`Tambah TP — Kelas ${tingkat} (${namaMapel})`, rowsHtml,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-maroon" onclick="submitTambahTP(${tingkat},'${esc(namaMapel)}')">${icon('save', 14)} Simpan TP</button>`, false, 'target');
}

async function submitTambahTP(tingkat, namaMapel) {
  const items = [...document.querySelectorAll('.tp-new-input')]
    .map(i => i.value.trim()).filter(Boolean)
    .map(deskripsi_tp => ({ tingkat, nama_mapel: namaMapel, deskripsi_tp }));
  if (items.length === 0) { toast('Isi minimal satu Tujuan Pembelajaran.', true); return; }
  try { const res = await apiCall('saveTPBatch', { items }); closeModal(); toast(res.message); renderTP(tingkat, namaMapel); }
  catch (e) { toast(e.message, true); }
}

async function importTPExcel(inp, tingkat, namaMapel) {
  const f = inp.files[0]; if (!f) return;
  try {
    const matrix = await uploadExcelForParse(f);
    const items = [];
    for (let r = 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const desc = String(row[2] || row[0] || '').trim();
      if (!desc) continue;
      items.push({ tingkat: Number(row[0]) || tingkat, nama_mapel: String(row[1] || namaMapel).trim(), deskripsi_tp: desc });
    }
    const res = await apiCall('saveTPBatch', { items });
    toast(res.message); renderTP(tingkat, namaMapel);
  } catch (e) { toast(e.message, true); }
  inp.value = '';
}

async function doDeleteTP(id_tp, tingkat, namaMapel) {
  if (!confirm('Hapus Tujuan Pembelajaran ini?')) return;
  try { const res = await apiCall('deleteTP', { id_tp }); toast(res.message); renderTP(tingkat, namaMapel); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 8. INPUT & IMPORT NILAI RAPOR + DESKRIPSI OTOMATIS
// ============================================================
function composeDeskripsi(tpList, optIds, lowIds) {
  const byId = {};
  tpList.forEach(t => byId[t.id_tp] = t.deskripsi_tp.replace(/\.+$/, ''));
  const optTexts = optIds.map(id => byId[id]).filter(Boolean);
  const lowTexts = lowIds.map(id => byId[id]).filter(Boolean);
  const parts = [];
  if (optTexts.length > 0) parts.push(`Menunjukkan penguasaan yang sangat baik dalam hal ${optTexts.join(', ')}.`);
  if (lowTexts.length > 0) parts.push(`Perlu pendampingan dan peningkatan dalam hal ${lowTexts.join(', ')}.`);
  return parts.join(' ');
}

async function renderNilaiRapor(selectedIdMapel = '') {
  setPageHeader('Input & Import Nilai Rapor', 'edit');
  const mRes = await apiCall('getMapelRombel', { scope: 'my' });
  const mapels = mRes.data.mapels || [];

  if (mapels.length === 0) {
    document.getElementById('pageContent').innerHTML = `<div class="alert alert-warning">${icon('alert', 18)}<span>Belum ada mata pelajaran yang ditugaskan kepada Anda pada semester ini. Hubungi Administrator untuk memetakan mapel &amp; guru pengampu.</span></div>`;
    return;
  }
  if (!selectedIdMapel) selectedIdMapel = mapels[0].id_mapel;

  const nRes = await apiCall('getNilaiRapor', { id_mapel: selectedIdMapel });
  STATE.nilaiData = nRes.data;
  const { mapel, tps, rows } = nRes.data;

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="flex flex-wrap items-center gap-2">
          <span class="card-title-ico">${icon('edit', 17)} Kelas &amp; Mapel:</span>
          <select class="form-select form-select-sm" style="width:290px" onchange="renderNilaiRapor(this.value)">
            ${mapels.map(m => `<option value="${esc(m.id_mapel)}" ${m.id_mapel===selectedIdMapel?'selected':''}>${esc(m.rombel)} — ${esc(m.nama_mapel)}</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-wrap gap-1">
          <button class="btn btn-outline btn-sm" onclick="downloadTemplateNilai()">${icon('download', 14)} Format .xlsx</button>
          <label class="btn btn-primary btn-sm" style="cursor:pointer;">${icon('upload', 14)} Import Nilai<input type="file" hidden accept=".xlsx,.xls,.csv" onchange="importNilaiExcel(this)"></label>
          <button class="btn btn-success btn-sm" onclick="generateAllDeskripsi()">${icon('sparkles', 14)} Generate Deskripsi</button>
          <button class="btn btn-maroon btn-sm" onclick="saveNilaiBatch()">${icon('save', 14)} Simpan Nilai</button>
        </div>
      </div>
      <div class="card-body">
        ${tps.length === 0 ? `<div class="alert alert-warning small">${icon('alert', 16)}<span>Belum ada TP untuk Kelas ${mapel.tingkat} mapel <strong>${esc(mapel.nama_mapel)}</strong>. Anda dapat mengetik deskripsi manual atau menambah TP di menu <strong>Tujuan Pembelajaran</strong>.</span></div>` : ''}
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:36px">No</th>
                <th style="min-width:170px">Nama Siswa</th>
                <th style="width:88px">Nilai (0-100)</th>
                <th style="min-width:210px">TP Optimal (T)</th>
                <th style="min-width:210px">TP Perlu Peningkatan (R)</th>
                <th style="min-width:260px">Deskripsi Capaian Kompetensi</th>
              </tr>
            </thead>
            <tbody id="tbodyNilai">
              ${rows.map((r, idx) => `
                <tr data-nisn="${esc(r.nisn)}">
                  <td>${idx + 1}</td>
                  <td><div class="fw-semi">${esc(r.nama_siswa)}</div><div class="small text-muted">${esc(r.nisn)}</div></td>
                  <td><input type="number" min="0" max="100" step="0.5" class="form-control form-control-sm nr-val" value="${r.nilai_akhir}"></td>
                  <td>
                    <div class="tp-list">
                      ${tps.map((tp, tIdx) => `
                        <label class="tp-item">
                          <input type="checkbox" class="tp-opt" value="${esc(tp.id_tp)}" ${r.tp_optimal.includes(tp.id_tp)?'checked':''} onchange="syncRowDeskripsi(this)">
                          <span><strong>TP${tIdx+1}:</strong> ${esc(tp.deskripsi_tp)}</span>
                        </label>`).join('') || '<span class="small text-muted">-</span>'}
                    </div>
                  </td>
                  <td>
                    <div class="tp-list">
                      ${tps.map((tp, tIdx) => `
                        <label class="tp-item">
                          <input type="checkbox" class="tp-low" value="${esc(tp.id_tp)}" ${r.tp_peningkatan.includes(tp.id_tp)?'checked':''} onchange="syncRowDeskripsi(this)">
                          <span><strong>TP${tIdx+1}:</strong> ${esc(tp.deskripsi_tp)}</span>
                        </label>`).join('') || '<span class="small text-muted">-</span>'}
                    </div>
                  </td>
                  <td><textarea rows="4" class="form-control form-control-sm nr-desc">${esc(r.deskripsi_rapor)}</textarea></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
      <div class="card-footer text-right">
        <button class="btn btn-maroon" onclick="saveNilaiBatch()">${icon('save', 15)} Simpan Semua Nilai Rapor</button>
      </div>
    </div>
  `;
}

function syncRowDeskripsi(chk) {
  const tr = chk.closest('tr');
  const optIds = [...tr.querySelectorAll('.tp-opt:checked')].map(c => c.value);
  const lowIds = [...tr.querySelectorAll('.tp-low:checked')].map(c => c.value);
  tr.querySelector('.nr-desc').value = composeDeskripsi(STATE.nilaiData.tps, optIds, lowIds);
}

function generateAllDeskripsi() {
  document.querySelectorAll('#tbodyNilai tr').forEach(tr => {
    const optIds = [...tr.querySelectorAll('.tp-opt:checked')].map(c => c.value);
    const lowIds = [...tr.querySelectorAll('.tp-low:checked')].map(c => c.value);
    const txt = composeDeskripsi(STATE.nilaiData.tps, optIds, lowIds);
    if (txt) tr.querySelector('.nr-desc').value = txt;
  });
  toast('Deskripsi otomatis diperbarui sesuai centang TP.');
}

async function saveNilaiBatch() {
  const { mapel } = STATE.nilaiData;
  const rows = [...document.querySelectorAll('#tbodyNilai tr')].map(tr => ({
    nisn: tr.dataset.nisn,
    nilai_akhir: tr.querySelector('.nr-val').value,
    tp_optimal: [...tr.querySelectorAll('.tp-opt:checked')].map(c => c.value),
    tp_peningkatan: [...tr.querySelectorAll('.tp-low:checked')].map(c => c.value),
    deskripsi_rapor: tr.querySelector('.nr-desc').value.trim()
  }));
  try { const res = await apiCall('saveNilaiRaporBatch', { id_mapel: mapel.id_mapel, rombel: mapel.rombel, rows }); toast(res.message); }
  catch (e) { toast(e.message, true); }
}

async function importNilaiExcel(inp) {
  const f = inp.files[0]; if (!f) return;
  try {
    const matrix = await uploadExcelForParse(f);
    const { mapel, tps } = STATE.nilaiData;
    const rows = [];
    for (let r = 1; r < matrix.length; r++) {
      const row = matrix[r] || [];
      const nisn = String(row[0] || '').trim();
      if (!nisn) continue;
      const val = row[2] !== undefined ? String(row[2]).trim() : '';
      const opt = [], low = [];
      tps.forEach((tp, idx) => {
        const mark = String(row[3 + idx] || '').trim().toUpperCase();
        if (mark === 'T') opt.push(tp.id_tp);
        else if (mark === 'R') low.push(tp.id_tp);
      });
      rows.push({ nisn, nilai_akhir: val, tp_optimal: opt, tp_peningkatan: low, deskripsi_rapor: composeDeskripsi(tps, opt, low) });
    }
    const res = await apiCall('saveNilaiRaporBatch', { id_mapel: mapel.id_mapel, rombel: mapel.rombel, rows });
    toast(res.message); renderNilaiRapor(mapel.id_mapel);
  } catch (e) { toast(e.message, true); }
  inp.value = '';
}

// ============================================================
// 9. KOKURIKULER (FORMAT 2025/2026)
// ============================================================
async function renderKokurikuler(activeTab = 'master', selectedKeg = '') {
  setPageHeader('Kokurikuler (Format 2025/2026)', 'sparkles');
  const res = await apiCall('getKokurikuler');
  STATE.kokuMaster = res.data;
  const { kegiatan } = res.data;

  document.getElementById('pageContent').innerHTML = `
    <div class="tabs">
      <button class="tab-btn ${activeTab==='master'?'active':''}" onclick="renderKokurikuler('master')">${icon('layers', 15)} 1. Master Kegiatan Kokurikuler</button>
      <button class="tab-btn ${activeTab==='nilai'?'active':''}" onclick="renderKokurikuler('nilai','${esc(selectedKeg || (kegiatan[0]?.id_kegiatan || ''))}')">${icon('edit', 15)} 2. Input Penilaian &amp; Deskripsi</button>
    </div>
    <div id="kokuBody"></div>
  `;

  if (activeTab === 'master') {
    document.getElementById('kokuBody').innerHTML = `
      <div class="card">
        <div class="card-header">
          <span class="card-title-ico">${icon('sparkles', 17)} Daftar Kegiatan Kokurikuler (${kegiatan.length})</span>
          <button class="btn btn-maroon btn-sm" onclick="openModalKegiatan()">${icon('plus', 14)} Tambah Kegiatan</button>
        </div>
        <div class="card-body table-wrap">
          ${kegiatan.length === 0
            ? '<div class="text-muted small">Belum ada kegiatan kokurikuler. Klik <strong>Tambah Kegiatan</strong> untuk menyusun kegiatan &amp; Dimensi Profil Lulusan.</div>'
            : `<table class="data-table">
                <thead><tr><th>Fase</th><th>Tema &amp; Judul Kegiatan</th><th>Dimensi Profil Lulusan</th><th>Rombel Peserta</th><th>Aksi</th></tr></thead>
                <tbody>
                  ${kegiatan.map(k => `
                    <tr>
                      <td><span class="badge badge-maroon">Fase ${esc(k.fase)}</span></td>
                      <td>
                        <div class="fw-bold">${esc(k.nama_kegiatan)}</div>
                        <div class="small text-muted">Tema: ${esc(k.tema)}</div>
                        <div class="small">Tujuan: ${esc(k.tujuan_akhir)}</div>
                      </td>
                      <td>${(k.dimensi||[]).map(d => `<span class="badge badge-blue" style="margin:2px;">${esc(d)}</span>`).join('')}</td>
                      <td>${(k.rombel_peserta||[]).map(r => `<span class="badge badge-gray" style="margin:2px;">${esc(r)}</span>`).join('')}</td>
                      <td class="flex gap-1">
                        <button class="btn btn-primary btn-xs" onclick="renderKokurikuler('nilai','${esc(k.id_kegiatan)}')">${icon('edit', 12)} Nilai</button>
                        <button class="btn btn-outline btn-xs" onclick="openModalKegiatan('${esc(k.id_kegiatan)}')">Edit</button>
                        ${STATE.user.role==='admin' ? `<button class="btn btn-danger btn-xs" onclick="doDeleteKegiatan('${esc(k.id_kegiatan)}')">${icon('trash', 12)}</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>`}
        </div>
      </div>
    `;
  } else {
    if (!selectedKeg) {
      document.getElementById('kokuBody').innerHTML = `<div class="alert alert-warning">${icon('alert', 16)}<span>Buat minimal satu kegiatan di tab Master Kegiatan Kokurikuler terlebih dahulu.</span></div>`;
      return;
    }
    const nRes = await apiCall('getNilaiKokurikuler', { id_kegiatan: selectedKeg });
    STATE.kokuNilai = nRes.data;
    const { kegiatan: keg, rows } = nRes.data;

    document.getElementById('kokuBody').innerHTML = `
      <div class="card">
        <div class="card-header">
          <div class="flex flex-wrap items-center gap-2">
            <span class="card-title-ico">${icon('sparkles', 17)} Kegiatan:</span>
            <select class="form-select form-select-sm" style="width:280px" onchange="renderKokurikuler('nilai',this.value)">
              ${kegiatan.map(k => `<option value="${esc(k.id_kegiatan)}" ${k.id_kegiatan===selectedKeg?'selected':''}>Fase ${esc(k.fase)} — ${esc(k.nama_kegiatan)}</option>`).join('')}
            </select>
          </div>
          <div class="flex flex-wrap gap-1">
            <button class="btn btn-success btn-sm" onclick="generateAllKokuDesc()">${icon('sparkles', 14)} Generate Deskripsi</button>
            <button class="btn btn-maroon btn-sm" onclick="saveKokuNilai()">${icon('save', 14)} Simpan Nilai</button>
          </div>
        </div>
        <div class="card-body table-wrap">
          ${rows.length === 0
            ? '<div class="text-muted small">Belum ada rombel peserta pada kegiatan ini. Edit kegiatan untuk mencentang rombel peserta.</div>'
            : `<table class="data-table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Nama Siswa &amp; Rombel</th>
                    ${(keg.dimensi||[]).map(d => `<th style="min-width:130px">${esc(d)}</th>`).join('')}
                    <th style="min-width:280px">Deskripsi Kokurikuler (Rapor)</th>
                  </tr>
                </thead>
                <tbody id="tbodyKoku">
                  ${rows.map((r, i) => `
                    <tr data-nisn="${esc(r.nisn)}" data-nama="${esc(r.nama_siswa)}">
                      <td>${i+1}</td>
                      <td><div class="fw-semi">${esc(r.nama_siswa)}</div><div class="small text-muted">${esc(r.rombel)}</div></td>
                      ${(keg.dimensi||[]).map(d => {
                        const v = Number((r.capaian || {})[d] || 2);
                        return `<td>
                          <select class="form-select form-select-sm kk-dim" data-dim="${esc(d)}">
                            <option value="1" ${v===1?'selected':''}>1 - Berkembang</option>
                            <option value="2" ${v===2?'selected':''}>2 - Cakap</option>
                            <option value="3" ${v===3?'selected':''}>3 - Mahir</option>
                          </select>
                        </td>`;
                      }).join('')}
                      <td><textarea rows="3" class="form-control form-control-sm kk-desc">${esc(r.deskripsi_kokurikuler)}</textarea></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>`}
        </div>
      </div>
    `;
  }
}

function openModalKegiatan(idEdit = '') {
  const { kegiatan, rombels, gurus } = STATE.kokuMaster;
  const k = idEdit ? kegiatan.find(x => x.id_kegiatan === idEdit) : null;
  const selDims = k ? (k.dimensi || []) : ['Keimanan dan Ketakwaan terhadap Tuhan YME', 'Kolaborasi', 'Kemandirian'];
  const selRmbs = k ? (k.rombel_peserta || []) : [];

  openModal(k ? 'Edit Kegiatan Kokurikuler' : 'Tambah Kegiatan Kokurikuler', `
    <div class="grid grid-2">
      <div class="form-group"><label class="form-label">Fase</label>
        <select id="kk_fase" class="form-select">
          <option value="A" ${k?.fase==='A'?'selected':''}>Fase A (Kelas 1-2)</option>
          <option value="B" ${k?.fase==='B'?'selected':''}>Fase B (Kelas 3-4)</option>
          <option value="C" ${k?.fase==='C'?'selected':''}>Fase C (Kelas 5-6)</option>
        </select>
      </div>
      <div class="form-group"><label class="form-label">Tema Kokurikuler</label>
        <input id="kk_tema" list="temaList" class="form-control" value="${esc(k?.tema || TEMA_KOKURIKULER_DEFAULT[0])}">
        <datalist id="temaList">${TEMA_KOKURIKULER_DEFAULT.map(t => `<option value="${t}">`).join('')}</datalist>
      </div>
      <div class="form-group" style="grid-column:span 2"><label class="form-label">Judul Kegiatan Kokurikuler*</label><input id="kk_nama" class="form-control" value="${esc(k?.nama_kegiatan||'')}" placeholder="Contoh: Kebun Sehat &amp; Kompos Sekolah"></div>
      <div class="form-group" style="grid-column:span 2"><label class="form-label">Tujuan Akhir Kegiatan (Awali huruf kecil)*</label><textarea id="kk_tujuan" rows="2" class="form-control" placeholder="contoh: mempraktikkan kebiasaan hidup sehat dan peduli lingkungan di sekolah">${esc(k?.tujuan_akhir||'')}</textarea></div>
      <div class="form-group"><label class="form-label">Koordinator</label>
        <select id="kk_koor" class="form-select"><option value="">-- Pilih Koordinator --</option>${gurus.map(g => `<option value="${esc(g.username)}" ${g.username===k?.koordinator?'selected':''}>${esc(g.nama_full)}</option>`).join('')}</select>
      </div>
      <div class="form-group"><label class="form-label">Rombel Peserta</label>
        <div class="tp-list">${rombels.map(r => `<label class="tp-item"><input type="checkbox" class="kk-rmb-chk" value="${esc(r.rombel)}" ${selRmbs.includes(r.rombel)?'checked':''}><span>${esc(r.rombel)} (Kls ${r.tingkat})</span></label>`).join('')}</div>
      </div>
      <div class="form-group" style="grid-column:span 2"><label class="form-label">Dimensi Profil Lulusan yang Dikuatkan</label>
        <div class="grid grid-2">${DIMENSI_PROFIL_LULUSAN.map(d => `<label class="tp-item"><input type="checkbox" class="kk-dim-chk" value="${esc(d)}" ${selDims.includes(d)?'checked':''}><span>${esc(d)}</span></label>`).join('')}</div>
      </div>
    </div>
  `, `<button class="btn btn-outline" onclick="closeModal()">Batal</button><button class="btn btn-maroon" onclick="submitKegiatan('${esc(idEdit)}')">${icon('save', 14)} Simpan Kegiatan</button>`, true, 'sparkles');
}

async function submitKegiatan(id_kegiatan) {
  try {
    const res = await apiCall('saveKegiatanKokurikuler', {
      id_kegiatan,
      fase: document.getElementById('kk_fase').value,
      tema: document.getElementById('kk_tema').value.trim(),
      nama_kegiatan: document.getElementById('kk_nama').value.trim(),
      tujuan_akhir: document.getElementById('kk_tujuan').value.trim(),
      koordinator: document.getElementById('kk_koor').value,
      dimensi: [...document.querySelectorAll('.kk-dim-chk:checked')].map(c => c.value),
      rombel_peserta: [...document.querySelectorAll('.kk-rmb-chk:checked')].map(c => c.value)
    });
    closeModal(); toast(res.message); renderKokurikuler('master');
  } catch (e) { toast(e.message, true); }
}

async function doDeleteKegiatan(id) {
  if (!confirm('Hapus kegiatan kokurikuler beserta nilainya?')) return;
  try { const res = await apiCall('deleteKegiatanKokurikuler', { id_kegiatan: id }); toast(res.message); renderKokurikuler('master'); }
  catch (e) { toast(e.message, true); }
}

function generateAllKokuDesc() {
  const keg = STATE.kokuNilai.kegiatan;
  const tujuan = (keg.tujuan_akhir || '').replace(/\.+$/, '');
  document.querySelectorAll('#tbodyKoku tr').forEach(tr => {
    const mahir = [], cakap = [], berk = [];
    tr.querySelectorAll('.kk-dim').forEach(sel => {
      const dim = sel.dataset.dim;
      const v = Number(sel.value);
      if (v === 3) mahir.push(dim);
      else if (v === 2) cakap.push(dim);
      else berk.push(dim);
    });
    const parts = [];
    if (mahir.length) parts.push(`sangat mahir dalam dimensi ${mahir.join(', ')}`);
    if (cakap.length) parts.push(`cakap dalam dimensi ${cakap.join(', ')}`);
    if (berk.length) parts.push(`mulai berkembang dan perlu penguatan pada dimensi ${berk.join(', ')}`);
    tr.querySelector('.kk-desc').value = `Melalui kegiatan ${keg.nama_kegiatan} dalam ${tujuan}, murid menunjukkan capaian ${parts.join('; ')}.`;
  });
  toast('Deskripsi kokurikuler berhasil digenerate otomatis.');
}

async function saveKokuNilai() {
  const keg = STATE.kokuNilai.kegiatan;
  const rows = [...document.querySelectorAll('#tbodyKoku tr')].map(tr => {
    const capaian = {};
    tr.querySelectorAll('.kk-dim').forEach(sel => capaian[sel.dataset.dim] = Number(sel.value));
    return { nisn: tr.dataset.nisn, capaian, deskripsi_kokurikuler: tr.querySelector('.kk-desc').value.trim() };
  });
  try { const res = await apiCall('saveNilaiKokurikulerBatch', { id_kegiatan: keg.id_kegiatan, rows }); toast(res.message); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 10. PANEL WALI KELAS
// ============================================================
async function renderWalas(rombel = '') {
  setPageHeader('Panel Wali Kelas', 'clipboard');
  const res = await apiCall('getDataWalas', { rombel });
  STATE.walasData = res.data;
  const { rombel: activeRmb, rombels, rows } = res.data;

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="flex items-center gap-2">
          <span class="card-title-ico">${icon('clipboard', 17)} Rombel Binaan:</span>
          <select class="form-select form-select-sm" style="width:180px" ${STATE.user.role==='walas'?'disabled':''} onchange="renderWalas(this.value)">
            ${rombels.map(r => `<option value="${esc(r)}" ${r===activeRmb?'selected':''}>${esc(r)}</option>`).join('')}
          </select>
        </div>
        <button class="btn btn-maroon btn-sm" onclick="saveWalasBatch()">${icon('save', 14)} Simpan Data Wali Kelas</button>
      </div>
      <div class="card-body table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>No</th>
              <th style="min-width:160px">Nama Siswa</th>
              <th style="width:65px">Sakit</th>
              <th style="width:65px">Izin</th>
              <th style="width:65px">Alpa</th>
              <th style="min-width:225px">Ekstrakurikuler Utama</th>
              <th style="min-width:220px">Catatan Wali Kelas</th>
              <th style="min-width:170px">Status Kenaikan / Kelulusan</th>
            </tr>
          </thead>
          <tbody id="tbodyWalas">
            ${rows.map((r, i) => {
              const ex1 = (r.ekskul && r.ekskul[0]) ? r.ekskul[0] : { nama: '', predikat: 'Baik', keterangan: '' };
              const nextOpts = r.tingkat >= 6
                ? ['', 'Lulus', 'Tidak Lulus']
                : ['', `Naik ke Kelas ${r.tingkat + 1}`, `Tinggal di Kelas ${r.tingkat}`];
              return `
                <tr data-nisn="${esc(r.nisn)}">
                  <td>${i+1}</td>
                  <td class="fw-semi">${esc(r.nama_siswa)}</td>
                  <td><input type="number" min="0" class="form-control form-control-sm wl-s" value="${r.sakit}"></td>
                  <td><input type="number" min="0" class="form-control form-control-sm wl-i" value="${r.izin}"></td>
                  <td><input type="number" min="0" class="form-control form-control-sm wl-a" value="${r.alpa}"></td>
                  <td>
                    <div class="flex gap-1 mb-1">
                      <input class="form-control form-control-sm wl-ex-nama" placeholder="Nama Ekskul (mis: Pramuka)" value="${esc(ex1.nama||'')}">
                      <select class="form-select form-select-sm wl-ex-pred" style="width:110px">
                        ${['Sangat Baik','Baik','Cukup','Kurang'].map(p => `<option value="${p}" ${ex1.predikat===p?'selected':''}>${p}</option>`).join('')}
                      </select>
                    </div>
                    <input class="form-control form-control-sm wl-ex-ket" placeholder="Deskripsi capaian ekskul..." value="${esc(ex1.keterangan||'')}">
                  </td>
                  <td><textarea rows="2" class="form-control form-control-sm wl-cat" placeholder="Catatan motivasi...">${esc(r.catatan_walas)}</textarea></td>
                  <td>
                    <select class="form-select form-select-sm wl-naik">
                      ${nextOpts.map(o => `<option value="${esc(o)}" ${r.status_kenaikan===o?'selected':''}>${o || '-- (Ganjil) --'}</option>`).join('')}
                    </select>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function saveWalasBatch() {
  const rows = [...document.querySelectorAll('#tbodyWalas tr')].map(tr => {
    const exNama = tr.querySelector('.wl-ex-nama').value.trim();
    const ekskul = exNama ? [{
      nama: exNama,
      predikat: tr.querySelector('.wl-ex-pred').value,
      keterangan: tr.querySelector('.wl-ex-ket').value.trim()
    }] : [];
    return {
      nisn: tr.dataset.nisn,
      sakit: Number(tr.querySelector('.wl-s').value || 0),
      izin: Number(tr.querySelector('.wl-i').value || 0),
      alpa: Number(tr.querySelector('.wl-a').value || 0),
      ekskul,
      catatan_walas: tr.querySelector('.wl-cat').value.trim(),
      status_kenaikan: tr.querySelector('.wl-naik').value
    };
  });
  try { const res = await apiCall('saveDataWalasBatch', { rows }); toast(res.message); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 11. STATUS PENILAIAN & GRAFIK HIDPI GRADIENT (100% OFFLINE)
// ============================================================
function drawOfflineBarChart(canvasId, labels, values, titleText) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const cssW = Math.max(300, canvas.parentElement.clientWidth - 4);
  const cssH = 250;
  canvas.style.width = cssW + 'px';
  canvas.style.height = cssH + 'px';
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);

  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  ctx.clearRect(0, 0, cssW, cssH);
  if (labels.length === 0) return;

  const isDark = document.documentElement.getAttribute('data-mode') === 'dark';
  const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || '#991b1b';
  const brandLight = getComputedStyle(document.documentElement).getPropertyValue('--brand-light').trim() || '#dc2626';
  const textCol = isDark ? '#e2e8f0' : '#1e293b';
  const mutedCol = isDark ? '#94a3b8' : '#64748b';
  const gridCol = isDark ? '#334155' : '#e2e8f0';

  const padL = 44, padR = 20, padT = 36, padB = 44;
  const chartW = cssW - padL - padR, chartH = cssH - padT - padB;
  ctx.fillStyle = textCol; ctx.font = '700 13px Segoe UI, Arial';
  ctx.fillText(titleText, padL, 20);

  ctx.strokeStyle = gridCol; ctx.fillStyle = mutedCol; ctx.font = '11px Segoe UI, Arial';
  for (let v = 0; v <= 100; v += 25) {
    const y = padT + chartH - (v / 100) * chartH;
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(cssW - padR, y); ctx.stroke();
    ctx.fillText(String(v), 12, y + 4);
  }

  const slot = chartW / labels.length;
  const barW = Math.min(42, slot * 0.56);
  labels.forEach((lbl, i) => {
    const val = Math.max(0, Math.min(100, Number(values[i]) || 0));
    const bh = (val / 100) * chartH;
    const x = padL + i * slot + (slot - barW) / 2;
    const y = padT + chartH - bh;
    const grad = ctx.createLinearGradient(x, y, x, padT + chartH);
    grad.addColorStop(0, brandLight);
    grad.addColorStop(1, brand);
    ctx.fillStyle = grad;

    const r = Math.min(6, bh / 2, barW / 2);
    if (bh > 0) {
      ctx.beginPath();
      ctx.moveTo(x, padT + chartH);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.lineTo(x + barW - r, y);
      ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
      ctx.lineTo(x + barW, padT + chartH);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = textCol; ctx.font = '700 11px Segoe UI, Arial'; ctx.textAlign = 'center';
    ctx.fillText(val > 0 ? val.toFixed(1) : '-', x + barW / 2, y - 6);
    ctx.fillStyle = mutedCol; ctx.font = '600 11px Segoe UI, Arial';
    ctx.fillText(String(lbl).slice(0, 10), x + barW / 2, cssH - 18);
  });
  ctx.textAlign = 'left';
}

async function renderStatusPenilaian(rombel = '') {
  setPageHeader('Status & Statistik Penilaian', 'chart');
  const res = await apiCall('getStatusPenilaian', { rombel });
  const { rombel: rmb, rombels, jml_siswa, status } = res.data;

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="flex items-center gap-2">
          <span class="card-title-ico">${icon('chart', 17)} Pilih Rombel:</span>
          <select class="form-select form-select-sm" style="width:180px" onchange="renderStatusPenilaian(this.value)">
            ${rombels.map(r => `<option value="${esc(r)}" ${r===rmb?'selected':''}>${esc(r)}</option>`).join('')}
          </select>
          <span class="badge badge-blue">${icon('students', 12)} ${jml_siswa} Siswa</span>
        </div>
      </div>
      <div class="card-body">
        <div class="mb-3"><canvas id="chartStatistik"></canvas></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>No</th><th>Mata Pelajaran</th><th>Guru Pengampu</th><th>Nilai Terisi</th><th>Deskripsi</th><th>Rata-Rata</th><th>Status</th></tr></thead>
            <tbody>
              ${status.map((s, i) => {
                const done = Number(s.jml_nilai) >= jml_siswa && jml_siswa > 0;
                return `<tr>
                  <td>${i+1}</td>
                  <td class="fw-semi">${esc(s.nama_mapel)}</td>
                  <td>${esc(s.nama_lengkap || '-')}</td>
                  <td>${s.jml_nilai} / ${jml_siswa}</td>
                  <td>${s.jml_deskripsi} / ${jml_siswa}</td>
                  <td class="fw-bold">${s.rata_rata ?? '-'}</td>
                  <td><span class="badge ${done?'badge-green':'badge-orange'}">${icon(done?'check':'alert', 11)} ${done?'Lengkap':'Belum Lengkap'}</span></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;
  setTimeout(() => drawOfflineBarChart('chartStatistik', status.map(s => s.nama_singkat), status.map(s => Number(s.rata_rata || 0)), `Rata-Rata Nilai Mata Pelajaran — ${rmb}`), 60);
}

// ============================================================
// 12. TRANSKRIP NILAI IJAZAH (KELAS VI)
// ============================================================
async function renderTranskrip(rombel = '') {
  setPageHeader('Transkrip Nilai Ijazah (Kelas VI)', 'award');
  const res = await apiCall('getTranskrip', { rombel });
  STATE.transkripData = res.data;
  const { rombel: rmb, rombels, siswas, mapels, nilai } = res.data;

  if (rombels.length === 0) {
    document.getElementById('pageContent').innerHTML = `<div class="alert alert-warning">${icon('alert', 18)}<span>Belum terdeteksi rombel Kelas VI. Fitur Transkrip Nilai Ijazah khusus untuk siswa tingkat 6.</span></div>`;
    return;
  }

  document.getElementById('pageContent').innerHTML = `
    <div class="card">
      <div class="card-header">
        <div class="flex items-center gap-2">
          <span class="card-title-ico">${icon('award', 17)} Rombel Kelas VI:</span>
          <select class="form-select form-select-sm" style="width:170px" onchange="renderTranskrip(this.value)">
            ${rombels.map(r => `<option value="${esc(r)}" ${r===rmb?'selected':''}>${esc(r)}</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-wrap gap-1">
          <button class="btn btn-maroon btn-sm" onclick="saveTranskripBatch()">${icon('save', 14)} Simpan Transkrip</button>
          <button class="btn btn-primary btn-sm" onclick="doPrintDoc('transkrip','${esc(rmb)}','')">${icon('printer', 14)} Cetak Kelas Ini</button>
        </div>
      </div>
      <div class="card-body table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>No</th>
              <th style="min-width:160px">Nama Siswa</th>
              <th style="min-width:150px">No. Ijazah Nasional</th>
              <th style="min-width:150px">No. Transkrip Sekolah</th>
              <th style="width:130px">Tanggal Lulus</th>
              ${mapels.map(m => `<th style="width:72px" title="${esc(m.nama_mapel)}">${esc(m.nama_singkat)}</th>`).join('')}
            </tr>
          </thead>
          <tbody id="tbodyTranskrip">
            ${siswas.map((s, i) => `
              <tr data-nisn="${esc(s.nisn)}">
                <td>${i+1}</td>
                <td class="fw-semi">${esc(s.nama_siswa)}</td>
                <td><input class="form-control form-control-sm tr-ijz" value="${esc(s.no_ijazah||'')}"></td>
                <td><input class="form-control form-control-sm tr-notr" value="${esc(s.no_transkrip||'')}"></td>
                <td><input type="date" class="form-control form-control-sm tr-tgl" value="${esc(s.tanggal_lulus||'')}"></td>
                ${mapels.map(m => {
                  const v = (nilai[s.nisn] && nilai[s.nisn][m.id_mapel] !== undefined) ? nilai[s.nisn][m.id_mapel] : '';
                  return `<td><input type="number" step="0.01" min="0" max="100" class="form-control form-control-sm tr-val" data-mp="${esc(m.id_mapel)}" value="${v}"></td>`;
                }).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function saveTranskripBatch() {
  const meta = [], items = [];
  document.querySelectorAll('#tbodyTranskrip tr').forEach(tr => {
    const nisn = tr.dataset.nisn;
    meta.push({
      nisn,
      no_ijazah: tr.querySelector('.tr-ijz').value.trim(),
      no_transkrip: tr.querySelector('.tr-notr').value.trim(),
      tanggal_lulus: tr.querySelector('.tr-tgl').value
    });
    tr.querySelectorAll('.tr-val').forEach(inp => items.push({ nisn, id_mapel: inp.dataset.mp, nilai: inp.value }));
  });
  try { const res = await apiCall('saveTranskripBatch', { meta, items }); toast(res.message); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 13. CETAK RAPOR PDF & DOWNLOAD LEGER EXCEL
// ============================================================
async function renderCetak(rombel = '') {
  setPageHeader('Cetak Rapor PDF & Leger Excel', 'printer');
  const res = await apiCall('getSiswaList', { rombel });
  const rombels = res.data.rombels || [];
  if (!rombel && rombels.length > 0) return renderCetak(rombels[0]);
  const siswas = res.data.siswa || [];

  document.getElementById('pageContent').innerHTML = `
    <div class="card mb-3">
      <div class="card-header"><span class="card-title-ico">${icon('printer', 17)} Pengaturan Kertas, Margin &amp; Cetak Massal</span></div>
      <div class="card-body">
        <div class="grid grid-4">
          <div class="form-group">
            <label class="form-label">Pilih Rombel</label>
            <select id="ct_rombel" class="form-select" ${STATE.user.role==='walas'?'disabled':''} onchange="renderCetak(this.value)">
              ${rombels.map(r => `<option value="${esc(r)}" ${r===rombel?'selected':''}>${esc(r)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Ukuran Kertas</label>
            <select id="ct_paper" class="form-select"><option value="A4">A4 (210 x 297 mm)</option><option value="F4">F4 / Folio (215 x 330 mm)</option></select>
          </div>
          <div class="form-group">
            <label class="form-label">Tanda Tangan Digital</label>
            <select id="ct_ttd" class="form-select"><option value="1">Tampilkan Scan TTD/Stempel</option><option value="0">Kosongkan (TTD Basah)</option></select>
          </div>
          <div class="form-group">
            <label class="form-label">Margin (Atas/Kiri mm) &amp; Hal.</label>
            <div class="flex gap-1">
              <input type="number" id="ct_mt" class="form-control" value="12" title="Margin Atas">
              <input type="number" id="ct_ml" class="form-control" value="15" title="Margin Kiri">
              <input type="number" id="ct_hal" class="form-control" value="1" title="No Halaman Awal">
            </div>
          </div>
        </div>
        <div class="flex flex-wrap gap-2 mt-2">
          <button class="btn btn-maroon" onclick="doPrintDoc('rapor','${esc(rombel)}','')">${icon('printer', 15)} Cetak Nilai Rapor (1 Kelas)</button>
          <button class="btn btn-primary" onclick="doPrintDoc('pelengkap','${esc(rombel)}','')">${icon('fileText', 15)} Cetak Pelengkap &amp; Sampul</button>
          <button class="btn btn-success" onclick="downloadLegerExcel('${esc(rombel)}',false)">${icon('excel', 15)} Leger Semester Ini (.xlsx)</button>
          <button class="btn btn-outline" onclick="downloadLegerExcel('${esc(rombel)}',true)">${icon('download', 15)} Leger Semua Semester</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <span class="card-title-ico">${icon('students', 17)} Cetak Per Siswa &amp; Publikasi Portal Siswa (${siswas.length})</span>
        <div class="flex flex-wrap gap-1">
          <button class="btn btn-success btn-sm" onclick="doPublish('${esc(rombel)}','',1)">${icon('eye', 14)} Tampilkan Semua</button>
          <button class="btn btn-outline btn-sm" onclick="doPublish('${esc(rombel)}','',0)">${icon('eyeOff', 14)} Sembunyikan Semua</button>
        </div>
      </div>
      <div class="card-body table-wrap">
        <table class="data-table">
          <thead><tr><th>No</th><th>NISN</th><th>Nama Siswa</th><th>Akses Portal Siswa</th><th>Cetak Dokumen</th></tr></thead>
          <tbody>
            ${siswas.map((s, i) => `
              <tr>
                <td>${i+1}</td>
                <td><code>${esc(s.nisn)}</code></td>
                <td class="fw-semi">${esc(s.nama_siswa)}</td>
                <td>
                  ${s.rapor_published == 1
                    ? `<button class="btn btn-success btn-xs" onclick="doPublish('${esc(rombel)}','${esc(s.nisn)}',0)">${icon('eye', 12)} Ditampilkan</button>`
                    : `<button class="btn btn-outline btn-xs" onclick="doPublish('${esc(rombel)}','${esc(s.nisn)}',1)">${icon('eyeOff', 12)} Tersembunyi</button>`}
                </td>
                <td class="flex flex-wrap gap-1">
                  <button class="btn btn-outline btn-xs" onclick="doPrintDoc('pelengkap','${esc(rombel)}','${esc(s.nisn)}')">${icon('fileText', 12)} Pelengkap</button>
                  <button class="btn btn-maroon btn-xs" onclick="doPrintDoc('rapor','${esc(rombel)}','${esc(s.nisn)}')">${icon('printer', 12)} Rapor</button>
                  ${Number(s.tingkat) >= 6 ? `<button class="btn btn-primary btn-xs" onclick="doPrintDoc('transkrip','${esc(rombel)}','${esc(s.nisn)}')">${icon('award', 12)} Transkrip</button>` : ''}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function getPrintOptions() {
  const mt = Number(document.getElementById('ct_mt')?.value || 12);
  const ml = Number(document.getElementById('ct_ml')?.value || 15);
  return {
    paper: document.getElementById('ct_paper')?.value || 'A4',
    useTTD: (document.getElementById('ct_ttd')?.value ?? '1') === '1',
    mt, mb: mt, ml, mr: 12,
    startPage: Number(document.getElementById('ct_hal')?.value || 1)
  };
}

async function doPrintDoc(type, rombel, nisn) {
  try {
    const res = await apiCall('getCetakRaporData', { rombel, nisn });
    const opts = getPrintOptions();
    if (type === 'pelengkap') RaporPrinter.renderPelengkap(res.data, opts);
    else if (type === 'transkrip') RaporPrinter.renderTranskripIjazah(res.data, opts);
    else RaporPrinter.renderRaporPPA2025(res.data, opts);
  } catch (e) { toast(e.message, true); }
}

async function doPublish(rombel, nisn, published) {
  try { const res = await apiCall('togglePublishRapor', { rombel, nisn, published }); toast(res.message); renderCetak(rombel); }
  catch (e) { toast(e.message, true); }
}

// ============================================================
// 14. PORTAL SISWA
// ============================================================
async function renderPortalSiswa() {
  setPageHeader('Portal Peserta Didik', 'students');
  const res = await apiCall('getSiswaPortalData');
  const { siswa, riwayat } = res.data;

  document.getElementById('pageContent').innerHTML = `
    <div class="hero-banner">
      <div>
        <div class="small" style="opacity:.85;">${getGreeting()},</div>
        <h2>${esc(siswa.nama_siswa)}</h2>
        <div class="hero-meta">
          <span class="hero-chip">${icon('user', 13)} NISN: ${esc(siswa.nisn)}</span>
          <span class="hero-chip">${icon('layers', 13)} Rombel: ${esc(siswa.rombel)}</span>
          <span class="hero-chip">${icon(siswa.rapor_published==1?'checkCircle':'lock', 13)} Rapor: ${siswa.rapor_published==1?'Sudah Diterbitkan':'Menunggu Wali Kelas'}</span>
        </div>
      </div>
      ${siswa.rapor_published == 1 ? `
        <div class="flex flex-wrap gap-2">
          <button class="btn btn-outline-light btn-sm" onclick="doPrintDoc('rapor','','')">${icon('printer', 15)} Unduh / Cetak Rapor</button>
          <button class="btn btn-outline-light btn-sm" onclick="doPrintDoc('pelengkap','','')">${icon('fileText', 15)} Pelengkap Rapor</button>
        </div>` : ''}
    </div>

    <div class="card">
      <div class="card-header"><span class="card-title-ico">${icon('chart', 17)} Rekap Capaian Nilai Rapor</span></div>
      <div class="card-body table-wrap">
        ${riwayat.length === 0
          ? '<div class="text-muted small">Belum ada nilai rapor yang dipublikasikan oleh Wali Kelas.</div>'
          : `<table class="data-table">
              <thead><tr><th>Semester</th><th>Mata Pelajaran</th><th>Nilai</th><th>Deskripsi Capaian</th></tr></thead>
              <tbody>${riwayat.map(r => `<tr><td>${esc(r.nama_semester)}</td><td class="fw-semi">${esc(r.nama_mapel)}</td><td class="fw-bold">${r.nilai_akhir ?? '-'}</td><td class="small">${esc(r.deskripsi_rapor||'-')}</td></tr>`).join('')}</tbody>
            </table>`}
      </div>
    </div>
  `;
}

// ============================================================
// 15. BACKUP & RESTORE JSON UNIVERSAL (4 MODE)
// ============================================================
function renderBackup() {
  setPageHeader('Backup & Restore JSON Universal', 'database');
  document.getElementById('pageContent').innerHTML = `
    <div class="alert alert-info small">
      ${icon('shield', 18)}
      <div><strong>Format Backup Universal 4 Mode:</strong> File <code>.json</code> yang dihasilkan dapat dipulihkan kembali ke <strong>Offline XAMPP</strong> maupun dimigrasikan ke <strong>Online Hosting, Google Apps Script (GAS), dan Supabase</strong>.</div>
    </div>
    <div class="grid grid-2">
      <div class="card">
        <div class="card-header"><span class="card-title-ico">${icon('download', 17)} 1. Backup Seluruh Database</span></div>
        <div class="card-body">
          <p class="small text-muted">Unduh seluruh 11 tabel (profil sekolah, logo/TTD, guru, siswa, mapel, TP, nilai rapor, kokurikuler, data wali kelas, dan transkrip ijazah) ke dalam 1 file JSON.</p>
          <button class="btn btn-maroon" onclick="doExportBackup()">${icon('download', 15)} Download Backup JSON</button>
        </div>
      </div>
      <div class="card">
        <div class="card-header"><span class="card-title-ico">${icon('upload', 17)} 2. Restore Database dari JSON</span></div>
        <div class="card-body">
          <p class="small text-danger"><strong>Perhatian:</strong> Restore akan mengganti seluruh isi database saat ini dengan isi file backup yang dipilih.</p>
          <input type="file" id="fileRestore" class="form-control mb-2" accept=".json">
          <button class="btn btn-danger" onclick="doImportBackup()">${icon('upload', 15)} Upload &amp; Restore Database</button>
        </div>
      </div>
    </div>
  `;
}

async function doExportBackup() {
  try {
    const res = await apiCall('exportBackupJSON');
    const blob = new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Backup_eRaporSD_${new Date().toISOString().slice(0,10)}.json`;
    a.click();
    toast('File Backup JSON berhasil diunduh.');
  } catch (e) { toast(e.message, true); }
}

async function doImportBackup() {
  const f = document.getElementById('fileRestore').files[0];
  if (!f) { toast('Pilih file backup .json terlebih dahulu.', true); return; }
  if (!confirm('Seluruh data saat ini akan diganti dengan isi file backup. Lanjutkan?')) return;
  try {
    const dump = JSON.parse(await f.text());
    const res = await apiCall('importBackupJSON', { backup: dump });
    toast(res.message); renderDashboard();
  } catch (e) { toast('Restore gagal: ' + e.message, true); }
}

// ============================================================
// 16. UBAH PASSWORD AKUN
// ============================================================
function renderProfilAkun() {
  setPageHeader('Ubah Password Akun', 'key');
  document.getElementById('pageContent').innerHTML = `
    <div class="card" style="max-width:460px;">
      <div class="card-header"><span class="card-title-ico">${icon('key', 17)} Keamanan Akun (${esc(STATE.user.username)})</span></div>
      <div class="card-body">
        <form id="formPass">
          <div class="form-group"><label class="form-label">Password Lama</label><input type="password" id="cp_old" class="form-control" required></div>
          <div class="form-group"><label class="form-label">Password Baru (min. 5 karakter)</label><input type="password" id="cp_new" class="form-control" required></div>
          <div class="form-group"><label class="form-label">Ulangi Password Baru</label><input type="password" id="cp_rep" class="form-control" required></div>
          <button type="submit" class="btn btn-maroon">${icon('save', 15)} Simpan Password Baru</button>
        </form>
      </div>
    </div>
  `;
  document.getElementById('formPass').addEventListener('submit', async (e) => {
    e.preventDefault();
    const np = document.getElementById('cp_new').value;
    if (np !== document.getElementById('cp_rep').value) { toast('Konfirmasi password tidak sama.', true); return; }
    try {
      const res = await apiCall('changePassword', { old_password: document.getElementById('cp_old').value, new_password: np });
      toast(res.message);
      document.getElementById('formPass').reset();
    } catch (err) { toast(err.message, true); }
  });
}

bootApp();
