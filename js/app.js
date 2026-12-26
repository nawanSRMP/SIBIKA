/* ============================================================================
   SIBIKA — Logika Utama UI, Autentikasi Peran & Modul Layanan BK
   SRMP Terintegrasi 3 Provinsi Sulawesi Selatan • Kemensos RI
   ============================================================================ */

let currentRole = 'public';
let unlockedRoles = {};
let activeTab = 'dashboard_bk';
let searchQuery = '';
let filterKelas = 'ALL';

/* ----------------------------------------------------------------------------
   1. PENGATURAN TEMA, TANGGAL SURAT & ORIENTASI CETAK
   ---------------------------------------------------------------------------- */
function toggleDarkMode() {
    darkMode = !darkMode;
    try {
        localStorage.setItem(SIBIKA_CONFIG.DARK_MODE_KEY, darkMode ? 'true' : 'false');
    } catch (e) {}
    applyDarkModeClass();
    persistLocalDatabase({ skipCloudSync: true });
    renderApp();
}

function setIncludeKepalaSekolahTTD(val) {
    includeKepalaSekolahTTD = Boolean(val);
    persistLocalDatabase({ skipCloudSync: true });
}

function setPrintOrientation(orient) {
    printOrientation = orient === 'landscape' ? 'landscape' : 'portrait';
    applyPrintPageStyle();
    persistLocalDatabase({ skipCloudSync: true });
}

function updateLetterDate(val) {
    if (val) {
        letterDateISO = val;
        persistLocalDatabase({ skipCloudSync: true });
    }
}

/* ----------------------------------------------------------------------------
   2. HELPER PENCARIAN & QUERY DATA
   ---------------------------------------------------------------------------- */
function getSiswaByNis(idOrNis) {
    if (!idOrNis) return null;
    return db.siswa.find(s => s.id_siswa === idOrNis || (s.nis && s.nis === idOrNis) || (s.nisn && s.nisn === idOrNis)) || null;
}

function getSiswaDisplayLabel(refId, snapshotName = '', snapshotKelas = '') {
    const s = getSiswaByNis(refId);
    if (s) return `${s.nama} (${s.kelas})`;
    if (snapshotName) return `${snapshotName}${snapshotKelas ? ` (${snapshotKelas})` : ''} [Non-induk]`;
    return 'Murid';
}

function getSortedSiswa() {
    return [...db.siswa].sort((a, b) => {
        const kCmp = (a.kelas || '').localeCompare(b.kelas || '', 'id', { numeric: true });
        if (kCmp !== 0) return kCmp;
        return (a.nama || '').localeCompare(b.nama || '', 'id');
    });
}

function getUniqueKelasList() {
    const set = new Set(db.siswa.map(s => s.kelas).filter(Boolean));
    return [...set].sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
}

function updateSearchQuery(val) {
    searchQuery = val;
    const pos = document.getElementById('globalSearchInput')?.selectionStart ?? val.length;
    renderApp();
    const inp = document.getElementById('globalSearchInput');
    if (inp) {
        inp.focus();
        try { inp.setSelectionRange(pos, pos); } catch (e) {}
    }
}

function updateFilterKelas(val) {
    filterKelas = val;
    renderApp();
}

function buildStudentCrossModulePreviewHTML(idOrNis) {
    const s = getSiswaByNis(idOrNis);
    if (!s) return '';
    const kslCount = db.konseling.filter(k => k.nis === s.id_siswa || (s.nis && k.nis === s.nis)).length;
    const insCount = db.pihak_terlibat.filter(pt => pt.nis === s.id_siswa || (s.nis && pt.nis === s.nis)).length;
    const monCount = db.monitoring.filter(m => m.nis === s.id_siswa || (s.nis && m.nis === s.nis)).length;
    const akpdItem = db.akpd.find(a => a.nis === s.id_siswa || (s.nis && a.nis === s.nis));
    const akpdSummary = akpdItem
        ? ` | AKPD (P:${escapeHtml(akpdItem.skor_pribadi)} S:${escapeHtml(akpdItem.skor_sosial)} B:${escapeHtml(akpdItem.skor_belajar)} K:${escapeHtml(akpdItem.skor_karier)})`
        : '';
    return `
        <div class="p-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] space-y-1">
            <div class="font-semibold text-indigo-900">Data Induk Terhubung: ${escapeHtml(s.nama)} (${escapeHtml(s.kelas)}) &bull; WK: ${escapeHtml(s.wali_kelas || '-')} &bull; WA: ${escapeHtml(s.wali_asuh || '-')}</div>
            <div class="text-slate-700">Kondisi Riil: <strong>${escapeHtml(formatKondisiRiilDisplay(s, true))}</strong> | Konseling: <strong>${kslCount}</strong> | Insiden: <strong>${insCount}</strong> | Monitoring: <strong>${monCount}</strong>${akpdSummary}</div>
        </div>
    `;
}

/* ----------------------------------------------------------------------------
   3. AUTENTIKASI & PENGUNCIAN OTOMATIS PERAN
   ---------------------------------------------------------------------------- */
function renderRoleSwitcher() {
    const container = document.getElementById('roleSwitcherContainer');
    if (!container) return;
    if (currentRole === 'public') {
        container.innerHTML = `
            <button type="button" id="cloudSyncBadgeHeader" onclick="openCloudSyncModal()" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition cursor-pointer bg-slate-100 text-slate-700 border-slate-300">
                <span class="w-2 h-2 rounded-full bg-slate-400"></span>
                <span>Mode Lokal</span>
            </button>
            <button type="button" onclick="toggleDarkMode()"
                class="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition">
                ${darkMode ? 'Mode Terang' : 'Mode Gelap'}
            </button>
        `;
        updateCloudStatusIndicators();
        return;
    }
    container.innerHTML = `
        <button type="button" id="cloudSyncBadgeHeader" onclick="openCloudSyncModal()" class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition cursor-pointer bg-slate-100 text-slate-700 border-slate-300">
            <span class="w-2 h-2 rounded-full bg-slate-400"></span>
            <span>Mode Lokal</span>
        </button>
        <span class="hidden sm:inline-flex items-center px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 text-[11px] font-semibold">
            ${escapeHtml(ROLE_LABELS[currentRole])}
        </span>
        <button type="button" onclick="switchRole('public')"
            class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition">
            &larr; Kunci &amp; Keluar
        </button>
    `;
    updateCloudStatusIndicators();
}

function switchRole(targetRole) {
    if (targetRole !== currentRole) {
        unlockedRoles = {};
    }
    if (targetRole === 'public' || targetRole === 'guru_mapel') {
        currentRole = targetRole;
        if (targetRole === 'guru_mapel') activeTab = 'data_siswa';
        renderApp();
        return;
    }
    if (unlockedRoles[targetRole]) {
        currentRole = targetRole;
        activeTab = targetRole === 'guru_bk' ? 'dashboard_bk' : 'ringkasan_peran';
        renderApp();
        return;
    }
    openRoleLockModal(targetRole);
}

function openRoleLockModal(targetRole) {
    const label = ROLE_LABELS[targetRole];
    openModal(
        `Akses Terkunci — ${label}`,
        `
        <div class="space-y-3">
            <p class="text-xs text-slate-600">Masukkan kode akses resmi untuk masuk ke ruang kerja <strong>${escapeHtml(label)}</strong>.</p>
            <div>
                <label class="block text-xs font-semibold text-slate-700 mb-1">Kode Akses ${escapeHtml(label)}</label>
                <input type="text" id="roleAccessCodeInput" autocomplete="off"
                    onkeydown="if(event.key==='Enter') verifyRoleCode('${escapeJsStr(targetRole)}')"
                    placeholder="Masukkan kode akses..."
                    class="w-full px-3 py-2.5 border border-slate-300 rounded-xl text-sm outline-none focus:border-indigo-600">
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" id="btnVerifyRole" onclick="verifyRoleCode('${escapeJsStr(targetRole)}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">Buka Akses</button>
        `
    );
    setTimeout(() => document.getElementById('roleAccessCodeInput')?.focus(), 50);
}

async function verifyRoleCode(targetRole) {
    const inp = document.getElementById('roleAccessCodeInput');
    const btn = document.getElementById('btnVerifyRole');
    const code = (inp?.value || '').trim();
    if (!code) {
        showToast('Masukkan kode akses terlebih dahulu.', 'warning');
        return;
    }
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Memeriksa...';
    }
    const result = await verifyRoleCodeOnServer(targetRole, code);
    if (btn) {
        btn.disabled = false;
        btn.textContent = 'Buka Akses';
    }
    if (result.verified) {
        unlockedRoles = { [targetRole]: true };
        currentRole = targetRole;
        activeTab = targetRole === 'guru_bk' ? 'dashboard_bk' : 'ringkasan_peran';
        closeModal();
        renderApp();
        showToast(`Akses ${ROLE_LABELS[targetRole]} dibuka.`);
    } else {
        showToast('Kode akses tidak sesuai.', 'error');
        inp?.focus();
    }
}

/* ----------------------------------------------------------------------------
   4. RENDER UTAMA & DASHBOARD UMUM
   ---------------------------------------------------------------------------- */
function renderApp() {
    renderRoleSwitcher();
    const main = document.getElementById('appMainContainer');
    if (!main) return;
    if (currentRole === 'public') {
        main.innerHTML = renderPublicDashboard();
    } else {
        main.innerHTML = renderRoleWorkspace();
    }
}

const ROLE_CARD_STYLES = {
    indigo: {
        badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        btn: 'bg-indigo-600 hover:bg-indigo-700'
    },
    emerald: {
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        btn: 'bg-emerald-600 hover:bg-emerald-700'
    },
    amber: {
        badge: 'bg-amber-50 text-amber-700 border-amber-200',
        btn: 'bg-amber-600 hover:bg-amber-700'
    },
    purple: {
        badge: 'bg-purple-50 text-purple-700 border-purple-200',
        btn: 'bg-purple-600 hover:bg-purple-700'
    }
};

function renderPublicDashboard() {
    const totalSiswa = db.siswa.length;
    const siswaAktifList = db.siswa.filter(s => (s.status_siswa || 'Aktif') === 'Aktif');
    const siswaAktif = siswaAktifList.length;
    const kelasList = getUniqueKelasList();

    const bidangColors = [
        { name: 'Pribadi', hex: '#4f46e5', bg: 'bg-indigo-600' },
        { name: 'Sosial', hex: '#059669', bg: 'bg-emerald-600' },
        { name: 'Belajar', hex: '#d97706', bg: 'bg-amber-500' },
        { name: 'Karier', hex: '#7c3aed', bg: 'bg-purple-600' }
    ];
    const bidangStats = bidangColors.map(b => {
        const fromKsl = (db.konseling || []).filter(k => (k.kategori_masalah || '').toLowerCase().includes(b.name.toLowerCase())).length;
        const fromLyn = (db.layanan_harian || []).filter(l => (l.bidang_layanan || '').toLowerCase().includes(b.name.toLowerCase())).length;
        return { ...b, count: fromKsl + fromLyn };
    });
    const totalBidangCount = bidangStats.reduce((sum, item) => sum + item.count, 0);
    let accBidangPct = 0;
    const bidangGradientStops = totalBidangCount > 0
        ? bidangStats.map(b => {
            const pct = (b.count / totalBidangCount) * 100;
            const start = accBidangPct;
            accBidangPct += pct;
            return `${b.hex} ${start.toFixed(1)}% ${accBidangPct.toFixed(1)}%`;
        }).join(', ')
        : '#cbd5e1 0% 100%';

    const kslList = db.konseling || [];
    const totalKonseling = kslList.length;
    const kslIndividual = kslList.filter(k => (k.jenis_layanan || '').toLowerCase().includes('individual')).length;
    const kslKelompok = kslList.filter(k => (k.jenis_layanan || '').toLowerCase().includes('kelompok')).length;
    const kslMediasi = kslList.filter(k => (k.jenis_layanan || '').toLowerCase().includes('mediasi')).length;
    const kslLainnya = Math.max(0, totalKonseling - (kslIndividual + kslKelompok + kslMediasi));
    const kslSelesai = kslList.filter(k => k.status_kasus === 'Selesai').length;
    const kslPantau = kslList.filter(k => k.status_kasus !== 'Selesai').length;
    const tingkatSelesaiPct = totalKonseling > 0 ? Math.round((kslSelesai / totalKonseling) * 100) : 0;

    const jenisKonselingBars = [
        { label: 'Konseling Individual', count: kslIndividual, bar: 'bg-indigo-600' },
        { label: 'Konseling Kelompok', count: kslKelompok, bar: 'bg-emerald-600' },
        { label: 'Mediasi & Advokasi', count: kslMediasi, bar: 'bg-amber-500' },
        ...(kslLainnya > 0 ? [{ label: 'Layanan Lainnya', count: kslLainnya, bar: 'bg-purple-600' }] : [])
    ];
    const kslGridCols = jenisKonselingBars.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3';

    const roleCards = [
        {
            role: 'guru_bk',
            title: 'Guru Bimbingan & Konseling',
            badge: 'Akses Penuh • Terkunci',
            accent: 'indigo',
            desc: 'Pengelolaan Data Induk, Rekap Murid, Konseling, Asesmen AKPD, Rapor BK, Absensi Bulanan, dan Perlindungan Korban.',
            btnText: 'Masuk Ruang Guru BK'
        },
        {
            role: 'wali_asuh',
            title: 'Wali Asuh Asrama',
            badge: 'Pengasuhan • Terkunci',
            accent: 'emerald',
            desc: 'Pemantauan pembinaan karakter asrama, Rekap Murid asuh, catatan perilaku, insiden, dan koordinasi lintas peran.',
            btnText: 'Masuk Ruang Wali Asuh'
        },
        {
            role: 'wali_kelas',
            title: 'Wali Kelas',
            badge: 'Perwalian • Terkunci',
            accent: 'amber',
            desc: 'Rekap absensi bulanan kelas, monitoring perkembangan belajar, Rekap Murid perwalian, dan koordinasi BK.',
            btnText: 'Masuk Ruang Wali Kelas'
        },
        {
            role: 'guru_mapel',
            title: 'Guru Mata Pelajaran',
            badge: 'Akses Langsung',
            accent: 'purple',
            desc: 'Identifikasi kebutuhan belajar murid, Rekap Murid, pelaporan insiden kelas, dan koordinasi khusus dengan BK.',
            btnText: 'Buka Ruang Guru Mapel'
        }
    ];

    return `
    <div class="space-y-4">
        <!-- 1. IDENTITAS APLIKASI & SEKOLAH + PILIHAN MASUK 4 PERAN -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div class="border-b border-slate-100 pb-3.5">
                <span class="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 mb-1.5">
                    KEMENTERIAN SOSIAL REPUBLIK INDONESIA
                </span>
                <h2 class="font-display font-extrabold text-lg sm:text-2xl text-slate-900 section-heading-tight">
                    SIBIKA &mdash; Sistem Informasi Bimbingan dan Konseling
                </h2>
                <p class="text-xs sm:text-sm font-semibold text-indigo-700 mt-1">
                    SRMP TERINTEGRASI 3 PROVINSI SULAWESI SELATAN
                </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                ${roleCards.map(rc => {
                    const isLocked = Boolean(PATENT_ROLE_CODES[rc.role]);
                    const style = ROLE_CARD_STYLES[rc.accent] || ROLE_CARD_STYLES.indigo;
                    return `
                    <div onclick="switchRole('${rc.role}')" class="cursor-pointer group bg-slate-50/70 hover:bg-white p-4 rounded-2xl border border-slate-200 hover:border-indigo-400 shadow-2xs hover:shadow-md transition flex flex-col justify-between gap-3">
                        <div class="space-y-1.5">
                            <div class="flex items-center justify-between gap-1">
                                <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${style.badge}">
                                    ${escapeHtml(rc.badge)}
                                </span>
                                <span class="text-[10px] font-semibold text-slate-400">${isLocked ? 'Kode Akses' : 'Terbuka'}</span>
                            </div>
                            <h3 class="font-display font-bold text-sm sm:text-base text-slate-900 group-hover:text-indigo-700 transition">${escapeHtml(rc.title)}</h3>
                            <p class="text-xs text-slate-600 leading-relaxed">${escapeHtml(rc.desc)}</p>
                        </div>
                        <button type="button" onclick="event.stopPropagation(); switchRole('${rc.role}')" class="w-full py-2.5 px-3 rounded-xl text-white font-semibold text-xs shadow-2xs transition ${style.btn}">
                            ${escapeHtml(rc.btnText)} &rarr;
                        </button>
                    </div>
                    `;
                }).join('')}
            </div>
        </div>

        <!-- 2. JUMLAH SISWA -->
        <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                    <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">
                        Jumlah Siswa
                    </h3>
                    <p class="text-xs text-slate-500 section-sub-tight">
                        Sebaran peserta didik aktif per rombongan belajar (${kelasList.length} Rombel &bull; ${siswaAktif} Siswa Aktif dari ${totalSiswa} Terdaftar)
                    </p>
                </div>
                <span class="self-start sm:self-auto px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
                    Total Aktif: ${siswaAktif} Siswa
                </span>
            </div>

            ${kelasList.length === 0 ? `
                <p class="text-xs text-slate-400 py-4 text-center">Belum ada rombongan belajar terdaftar pada Data Induk.</p>
            ` : `
                <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5">
                    ${kelasList.map(k => {
                        const inClass = db.siswa.filter(s => s.kelas === k);
                        const aktifInClass = inClass.filter(s => (s.status_siswa || 'Aktif') === 'Aktif');
                        const laki = aktifInClass.filter(s => s.jk === 'L').length;
                        const perempuan = aktifInClass.filter(s => s.jk === 'P').length;
                        const pct = siswaAktif > 0 ? Math.round((aktifInClass.length / siswaAktif) * 100) : 0;
                        const waliKelas = inClass[0]?.wali_kelas || '-';
                        return `
                        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-2">
                            <div>
                                <div class="flex items-center justify-between gap-1">
                                    <span class="px-2 py-0.5 rounded-lg bg-indigo-100 text-indigo-800 font-bold text-xs">Kelas ${escapeHtml(k)}</span>
                                    <span class="text-[11px] font-semibold text-slate-500">${pct}%</span>
                                </div>
                                <p class="font-display font-extrabold text-2xl text-slate-900 mt-2">${aktifInClass.length} <span class="text-xs font-medium text-slate-500">Siswa</span></p>
                                <p class="text-[11px] text-slate-600 mt-0.5">L: <strong>${laki}</strong> &bull; P: <strong>${perempuan}</strong></p>
                            </div>
                            <div class="space-y-1 pt-1 border-t border-slate-200/80">
                                <div class="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                                    <div class="bg-indigo-600 h-full rounded-full" style="width: ${pct}%;"></div>
                                </div>
                                <p class="text-[10px] text-slate-500 truncate" title="${escapeAttr(waliKelas)}">WK: ${escapeHtml(waliKelas)}</p>
                            </div>
                        </div>
                        `;
                    }).join('')}
                </div>
            `}
        </div>

        <!-- 3. DIAGRAM 4 LAYANAN BK & DIAGRAM LAYANAN KONSELING -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            <!-- Diagram 4 Layanan BK (tanpa keterangan tambahan di bawah judul) -->
            <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3 text-xs">
                <div>
                    <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">
                        Diagram 4 Layanan BK
                    </h3>
                </div>

                <div class="flex flex-col sm:flex-row items-center gap-5 pt-1">
                    <div class="relative w-36 h-36 rounded-full shrink-0 flex items-center justify-center shadow-inner"
                        style="background: conic-gradient(${bidangGradientStops});">
                        <div class="rounded-full bg-white flex flex-col items-center justify-center text-center shadow-xs border border-slate-100" style="width: 86px; height: 86px;">
                            <span class="font-display font-extrabold text-lg text-slate-900 leading-none">${totalBidangCount}</span>
                            <span class="text-[10px] font-semibold text-slate-500 mt-0.5">Layanan BK</span>
                        </div>
                    </div>

                    <div class="flex-1 w-full space-y-2">
                        ${bidangStats.map(b => {
                            const pct = totalBidangCount > 0 ? Math.round((b.count / totalBidangCount) * 100) : 0;
                            return `
                            <div class="space-y-1">
                                <div class="flex items-center justify-between">
                                    <div class="flex items-center gap-2">
                                        <span class="w-2.5 h-2.5 rounded-full shrink-0" style="background-color: ${b.hex};"></span>
                                        <span class="font-semibold text-slate-800">${escapeHtml(b.name)}</span>
                                    </div>
                                    <span class="font-semibold text-slate-700">${b.count} (${pct}%)</span>
                                </div>
                                <div class="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                                    <div class="${b.bg} h-full rounded-full transition-all" style="width: ${pct}%;"></div>
                                </div>
                            </div>
                            `;
                        }).join('')}
                    </div>
                </div>
            </div>

            <!-- Diagram Layanan Konseling -->
            <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-3 text-xs">
                <div class="flex items-start justify-between gap-2">
                    <div>
                        <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">
                            Diagram Layanan Konseling
                        </h3>
                        <p class="text-xs text-slate-500 section-sub-tight">
                            Distribusi jenis sesi konseling dan tingkat penyelesaian kasus (${totalKonseling} sesi konseling)
                        </p>
                    </div>
                    <span class="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold text-[11px] shrink-0">
                        Tuntas ${tingkatSelesaiPct}%
                    </span>
                </div>

                <div class="grid ${kslGridCols} gap-2.5 pt-1">
                    ${jenisKonselingBars.map(jb => {
                        const pct = totalKonseling > 0 ? Math.round((jb.count / totalKonseling) * 100) : 0;
                        const barHeight = jb.count > 0 ? Math.max(8, pct) : 0;
                        return `
                        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-2">
                            <div class="flex items-end justify-between gap-1 h-16">
                                <div class="w-full bg-slate-200 rounded-lg h-full flex items-end overflow-hidden">
                                    <div class="${jb.bar} w-full rounded-lg transition-all" style="height: ${barHeight}%;"></div>
                                </div>
                            </div>
                            <div>
                                <p class="font-display font-extrabold text-base text-slate-900">${jb.count} <span class="text-[11px] font-semibold text-slate-500">(${pct}%)</span></p>
                                <p class="text-[11px] font-semibold text-slate-700 leading-tight">${escapeHtml(jb.label)}</p>
                            </div>
                        </div>
                        `;
                    }).join('')}
                </div>

                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                    <div class="flex flex-wrap items-center justify-between gap-1 font-semibold">
                        <span class="text-slate-700">Tingkat Penyelesaian Kasus Konseling</span>
                        <span class="text-emerald-700">${kslSelesai} Selesai &bull; ${kslPantau} Pemantauan</span>
                    </div>
                    <div class="w-full h-2.5 rounded-full bg-amber-200 overflow-hidden flex">
                        <div class="bg-emerald-600 h-full transition-all" style="width: ${tingkatSelesaiPct}%;"></div>
                    </div>
                </div>
            </div>
        </div>
    </div>
    `;
}

/* ----------------------------------------------------------------------------
   5. RUANG KERJA PERAN & NAVIGASI TAB
   ---------------------------------------------------------------------------- */
function getTabsForRole(role) {
    if (role === 'guru_bk') {
        return [
            { id: 'dashboard_bk', label: 'Dashboard BK' },
            { id: 'data_siswa', label: 'Data Induk Murid' },
            { id: 'rekap_terpadu', label: 'Rekap Murid' },
            { id: 'konseling', label: 'Catatan Konseling' },
            { id: 'insiden', label: 'Insiden & Pihak Terlibat' },
            { id: 'monitoring', label: 'Tindak Lanjut & Monitoring' },
            { id: 'layanan_harian', label: 'Rekap Layanan Harian' },
            { id: 'akpd', label: 'Asesmen AKPD' },
            { id: 'absensi', label: 'Absensi Bulanan' },
            { id: 'rapor_bk', label: 'Rapor BK' },
            { id: 'catatan_khusus', label: 'Catatan Lintas Peran' },
            { id: 'perlindungan_korban', label: 'Perlindungan Korban (UU)' }
        ];
    }
    if (role === 'wali_asuh') {
        return [
            { id: 'ringkasan_peran', label: 'Ringkasan Wali Asuh' },
            { id: 'data_siswa', label: 'Data Murid Asuh' },
            { id: 'rekap_terpadu', label: 'Rekap Murid' },
            { id: 'insiden', label: 'Catatan Insiden' },
            { id: 'monitoring', label: 'Monitoring & Tindak Lanjut' },
            { id: 'catatan_khusus', label: 'Catatan Lintas Peran' }
        ];
    }
    if (role === 'wali_kelas') {
        return [
            { id: 'ringkasan_peran', label: 'Ringkasan Wali Kelas' },
            { id: 'data_siswa', label: 'Data Murid Perwalian' },
            { id: 'rekap_terpadu', label: 'Rekap Murid' },
            { id: 'absensi', label: 'Absensi Bulanan' },
            { id: 'insiden', label: 'Catatan Insiden' },
            { id: 'monitoring', label: 'Monitoring & Tindak Lanjut' },
            { id: 'catatan_khusus', label: 'Catatan Lintas Peran' }
        ];
    }
    // Guru Mata Pelajaran: TANPA Ringkasan Layanan, Tanggal Surat, dan Rekap Absensi Bulanan
    return [
        { id: 'data_siswa', label: 'Data Murid' },
        { id: 'rekap_terpadu', label: 'Rekap Murid' },
        { id: 'akpd', label: 'Kebutuhan Belajar Murid' },
        { id: 'insiden', label: 'Catatan Insiden' },
        { id: 'monitoring', label: 'Tindak Lanjut' },
        { id: 'catatan_khusus', label: 'Catatan Lintas Peran' }
    ];
}

function setActiveTab(tabId) {
    activeTab = tabId;
    renderApp();
}

function renderRoleWorkspace() {
    const tabs = getTabsForRole(currentRole);
    if (!tabs.some(t => t.id === activeTab)) {
        activeTab = tabs[0].id;
    }

    let tabContentHtml = '';
    switch (activeTab) {
        case 'dashboard_bk': tabContentHtml = renderDashboardBKModule(); break;
        case 'ringkasan_peran': tabContentHtml = renderRoleOverviewModule(); break;
        case 'data_siswa': tabContentHtml = renderDataSiswaModule(); break;
        case 'rekap_terpadu': tabContentHtml = renderRekapTerpaduModule(); break;
        case 'konseling': tabContentHtml = renderKonselingModule(); break;
        case 'insiden': tabContentHtml = renderInsidenModule(); break;
        case 'monitoring': tabContentHtml = renderMonitoringModule(); break;
        case 'layanan_harian': tabContentHtml = renderLayananHarianModule(); break;
        case 'akpd': tabContentHtml = renderAkpdModule(); break;
        case 'absensi': tabContentHtml = renderAbsensiModule(); break;
        case 'rapor_bk': tabContentHtml = renderRaporBKModule(); break;
        case 'catatan_khusus': tabContentHtml = renderCatatanKhususModule(); break;
        case 'perlindungan_korban': tabContentHtml = renderPerlindunganKorbanModule(); break;
        default: tabContentHtml = renderDataSiswaModule();
    }

    const showLetterDate = currentRole !== 'guru_mapel';

    return `
    <div class="space-y-3.5">
        <!-- Bilah Kontrol Ruang Kerja -->
        <div class="bg-white rounded-2xl border border-slate-200 p-3 sm:p-4 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 no-print">
            <div>
                <div class="flex items-center gap-2">
                    <span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                        Ruang Kerja Aktif
                    </span>
                    <h2 class="font-display font-bold text-base sm:text-lg text-slate-900">${escapeHtml(ROLE_LABELS[currentRole])}</h2>
                </div>
                <p class="text-xs text-slate-500 mt-0.5">SRMP Terintegrasi 3 Provinsi Sulawesi Selatan &bull; Tersinkronisasi dengan Data Induk Murid</p>
            </div>

            <div class="flex flex-wrap items-center gap-2 text-xs">
                <label class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer font-semibold text-slate-700">
                    <input type="checkbox" ${includeKepalaSekolahTTD ? 'checked' : ''} onchange="setIncludeKepalaSekolahTTD(this.checked)" class="w-3.5 h-3.5 rounded">
                    <span>TTD Kepala Sekolah (PDF)</span>
                </label>
                ${showLetterDate ? `
                <div class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200">
                    <span class="text-[11px] font-semibold text-slate-500">Tgl Surat:</span>
                    <input type="date" id="roleLetterDateInput" value="${escapeAttr(letterDateISO)}" oninput="updateLetterDate(this.value)" onchange="updateLetterDate(this.value)" class="bg-transparent text-xs font-semibold outline-none">
                </div>
                ` : ''}
                <button type="button" onclick="toggleDarkMode()" class="px-3 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 font-semibold transition">
                    ${darkMode ? 'Mode Terang' : 'Mode Gelap'}
                </button>
            </div>
        </div>

        <!-- Tab Navigasi Modul (semua terlihat tanpa scroll horizontal) -->
        <div class="bg-white rounded-2xl border border-slate-200 p-1.5 shadow-xs flex flex-wrap gap-1 no-print">
            ${tabs.map(t => {
                const isActive = t.id === activeTab;
                return `
                <button type="button" onclick="setActiveTab('${t.id}')"
                    class="px-3 py-1.5 rounded-xl text-xs font-semibold transition ${isActive ? 'bg-indigo-700 text-white shadow-2xs' : 'text-slate-600 hover:bg-slate-100'}">
                    ${escapeHtml(t.label)}
                </button>
                `;
            }).join('')}
        </div>

        <!-- Konten Modul Aktif -->
        <div>${tabContentHtml}</div>
    </div>
    `;
}

function renderDashboardBKModule() {
    const totalSiswa = db.siswa.length;
    const siswaAktif = db.siswa.filter(s => (s.status_siswa || 'Aktif') === 'Aktif').length;
    const siswaNonaktif = totalSiswa - siswaAktif;
    const totalKsl = db.konseling.length;
    const kslSelesai = db.konseling.filter(k => k.status_kasus === 'Selesai').length;
    const totalInsiden = db.insiden.length;
    const insBerat = db.insiden.filter(i => i.kategori_insiden === 'Berat').length;
    const totalAkpd = db.akpd.length;
    const totalRapor = db.rapor_bk.length;
    const totalKorban = db.perlindungan_korban.length;
    const totalLayanan = db.layanan_harian.length;

    return `
    <div class="space-y-3.5">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div onclick="setActiveTab('data_siswa')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400 transition">
                <p class="text-[11px] font-semibold text-slate-500">Total Murid</p>
                <p class="font-display font-extrabold text-2xl text-slate-900 mt-1">${totalSiswa}</p>
                <p class="text-[10px] text-emerald-700 font-semibold mt-0.5">${siswaAktif} Aktif &bull; ${siswaNonaktif} Nonaktif</p>
            </div>
            <div onclick="setActiveTab('konseling')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400 transition">
                <p class="text-[11px] font-semibold text-slate-500">Sesi Konseling</p>
                <p class="font-display font-extrabold text-2xl text-indigo-700 mt-1">${totalKsl}</p>
                <p class="text-[10px] text-emerald-700 font-semibold mt-0.5">${kslSelesai} Tuntas</p>
            </div>
            <div onclick="setActiveTab('insiden')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400 transition">
                <p class="text-[11px] font-semibold text-slate-500">Catatan Insiden</p>
                <p class="font-display font-extrabold text-2xl text-amber-700 mt-1">${totalInsiden}</p>
                <p class="text-[10px] text-slate-500 mt-0.5">${insBerat} Kategori Berat</p>
            </div>
            <div onclick="setActiveTab('monitoring')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400 transition">
                <p class="text-[11px] font-semibold text-slate-500">Monitoring</p>
                <p class="font-display font-extrabold text-2xl text-emerald-700 mt-1">${db.monitoring.length}</p>
                <p class="text-[10px] text-slate-500 mt-0.5">Tindak Lanjut</p>
            </div>
            <div onclick="setActiveTab('layanan_harian')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400 transition">
                <p class="text-[11px] font-semibold text-slate-500">Layanan Harian</p>
                <p class="font-display font-extrabold text-2xl text-teal-700 mt-1">${totalLayanan}</p>
                <p class="text-[10px] text-slate-500 mt-0.5">Klasikal / Kelompok</p>
            </div>
            <div onclick="setActiveTab('akpd')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400 transition">
                <p class="text-[11px] font-semibold text-slate-500">Asesmen AKPD</p>
                <p class="font-display font-extrabold text-2xl text-blue-700 mt-1">${totalAkpd}</p>
                <p class="text-[10px] text-slate-500 mt-0.5">Profil Terdata</p>
            </div>
            <div onclick="setActiveTab('rapor_bk')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400 transition">
                <p class="text-[11px] font-semibold text-slate-500">Rapor BK</p>
                <p class="font-display font-extrabold text-2xl text-purple-700 mt-1">${totalRapor}</p>
                <p class="text-[10px] text-purple-700 font-semibold mt-0.5">Kelola Rapor &rarr;</p>
            </div>
            <div onclick="setActiveTab('perlindungan_korban')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-rose-400 transition">
                <p class="text-[11px] font-semibold text-slate-500">Perlindungan UU</p>
                <p class="font-display font-extrabold text-2xl text-rose-700 mt-1">${totalKorban}</p>
                <p class="text-[10px] text-rose-700 font-semibold mt-0.5">ID Tersamar</p>
            </div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-3">
            <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5 text-xs">
                <h3 class="font-display font-bold text-sm text-slate-900">Akses Cepat Layanan Guru BK</h3>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button type="button" onclick="setActiveTab('rekap_terpadu')" class="p-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-left font-semibold">
                        Rekap Murid Terpadu &rarr;
                    </button>
                    <button type="button" onclick="setActiveTab('rapor_bk')" class="p-3 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 border border-purple-200 text-left font-semibold">
                        Penyusunan Rapor BK &rarr;
                    </button>
                    <button type="button" onclick="setActiveTab('akpd')" class="p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-left font-semibold">
                        Asesmen AKPD &rarr;
                    </button>
                    <button type="button" onclick="openCloudSyncModal()" class="p-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200 text-left font-semibold">
                        Koneksi Google Spreadsheet &rarr;
                    </button>
                </div>
            </div>

            <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2 text-xs">
                <h3 class="font-display font-bold text-sm text-slate-900">Aktivitas Monitoring Terbaru</h3>
                ${db.monitoring.slice(0, 4).map(m => {
                    const label = getSiswaDisplayLabel(m.nis, m.nama_snapshot, m.kelas_snapshot);
                    return `
                    <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                        <div class="min-w-0">
                            <p class="font-semibold text-slate-900 truncate">${escapeHtml(label)} &mdash; ${escapeHtml(m.aspek_monitoring)}</p>
                            <p class="text-slate-600 truncate">${escapeHtml(m.perkembangan || m.tindak_lanjut || '-')}</p>
                        </div>
                        <span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-semibold shrink-0">${safeNumber(m.progres, 0)}%</span>
                    </div>
                    `;
                }).join('') || '<p class="text-slate-400 py-3">Belum ada aktivitas monitoring terbaru.</p>'}
            </div>
        </div>
    </div>
    `;
}

function renderRoleOverviewModule() {
    const roleLabel = ROLE_LABELS[currentRole];
    const totalSiswa = db.siswa.length;
    const totalInsiden = db.insiden.length;
    const totalMon = db.monitoring.filter(m => !m.rahasia).length;
    const pesanMasuk = (db.catatan_khusus || []).filter(c => canViewCatatanKhusus(c)).length;

    return `
    <div class="space-y-3.5 text-xs">
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div onclick="setActiveTab('data_siswa')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400">
                <p class="font-semibold text-slate-500">Total Murid Terdaftar</p>
                <p class="font-display font-extrabold text-2xl text-slate-900 mt-1">${totalSiswa}</p>
            </div>
            <div onclick="setActiveTab('rekap_terpadu')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400">
                <p class="font-semibold text-slate-500">Profil Rekap Murid</p>
                <p class="font-display font-extrabold text-2xl text-indigo-700 mt-1">${totalSiswa}</p>
            </div>
            <div onclick="setActiveTab('monitoring')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400">
                <p class="font-semibold text-slate-500">Monitoring Aktif</p>
                <p class="font-display font-extrabold text-2xl text-emerald-700 mt-1">${totalMon}</p>
            </div>
            <div onclick="setActiveTab('catatan_khusus')" class="cursor-pointer bg-white p-3.5 rounded-2xl border border-slate-200 hover:border-indigo-400">
                <p class="font-semibold text-slate-500">Koordinasi Lintas Peran</p>
                <p class="font-display font-extrabold text-2xl text-purple-700 mt-1">${pesanMasuk}</p>
            </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h3 class="font-display font-bold text-sm text-slate-900">Pintasan Kerja ${escapeHtml(roleLabel)}</h3>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button type="button" onclick="setActiveTab('rekap_terpadu')" class="p-3 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-900 border border-indigo-200 text-left font-semibold">
                    Buka Rekap Murid Lengkap &rarr;
                </button>
                <button type="button" onclick="setActiveTab('insiden')" class="p-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-left font-semibold">
                    Catat / Pantau Insiden (${totalInsiden}) &rarr;
                </button>
                <button type="button" onclick="setActiveTab('catatan_khusus')" class="p-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-left font-semibold">
                    Kirim Koordinasi ke Guru BK &rarr;
                </button>
            </div>
        </div>
    </div>
    `;
}

/* ----------------------------------------------------------------------------
   6. MODUL DATA INDUK MURID (RESPONSIF TABEL DESKTOP + KARTU MOBILE)
   ---------------------------------------------------------------------------- */
function renderDataSiswaModule() {
    const isGuruBK = currentRole === 'guru_bk';
    const kelasList = getUniqueKelasList();
    const q = searchQuery.trim().toLowerCase();
    const filtered = getSortedSiswa().filter(s => {
        const matchKelas = filterKelas === 'ALL' || s.kelas === filterKelas;
        const matchSearch = !q ||
            (s.nama || '').toLowerCase().includes(q) ||
            (s.nis || '').toLowerCase().includes(q) ||
            (s.nisn || '').toLowerCase().includes(q) ||
            (s.kelas || '').toLowerCase().includes(q) ||
            (s.wali_kelas || '').toLowerCase().includes(q) ||
            (s.wali_asuh || '').toLowerCase().includes(q) ||
            formatKondisiRiilDisplay(s, true).toLowerCase().includes(q);
        return matchKelas && matchSearch;
    });

    return `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 print-section-head">
            <div>
                <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">Data Induk Peserta Didik (Acuan Utama Sistem)</h3>
                <p class="text-xs text-slate-500 section-sub-tight">Menampilkan ${filtered.length} dari ${db.siswa.length} murid &bull; Setiap perubahan otomatis menyinkronkan seluruh modul</p>
            </div>
            <div class="flex flex-wrap gap-1.5 no-print">
                ${isGuruBK ? `
                    <button type="button" onclick="openSiswaModal()" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">+ Tambah Murid</button>
                    <button type="button" onclick="downloadModuleExcelTemplate('siswa')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                    <button type="button" onclick="openModuleExcelModal('siswa')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                    <button type="button" onclick="deduplicateMasterSiswa(true); persistLocalDatabase(); renderApp();" class="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold">Bersihkan Ganda</button>
                ` : ''}
                <button type="button" onclick="openPrintOptionsModal(() => triggerPrintWithTitle('DATA INDUK PESERTA DIDIK SRMP TERINTEGRASI 3 SULSEL'))" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF</button>
                ${isGuruBK ? `
                    <button type="button" onclick="clearModuleData('siswa', 'Data Induk Murid')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
                ` : ''}
            </div>
        </div>

        <div class="flex flex-col sm:flex-row gap-2 no-print">
            <input type="text" id="globalSearchInput" value="${escapeAttr(searchQuery)}" oninput="updateSearchQuery(this.value)" placeholder="Cari nama, NIS, NISN, kelas, wali, atau kondisi riil keluarga..." class="flex-1 px-3 py-2 border border-slate-300 rounded-xl text-xs outline-none focus:border-indigo-600">
            <select onchange="updateFilterKelas(this.value)" class="px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold outline-none">
                <option value="ALL">Semua Rombel (${db.siswa.length})</option>
                ${kelasList.map(k => `<option value="${escapeAttr(k)}" ${filterKelas === k ? 'selected' : ''}>Kelas ${escapeHtml(k)}</option>`).join('')}
            </select>
        </div>

        <!-- Tampilan Kartu Mobile -->
        <div class="grid grid-cols-1 gap-2.5 md:hidden no-print">
            ${filtered.length === 0 ? `<p class="py-6 text-center text-xs text-slate-400">Tidak ada data peserta didik yang sesuai.</p>` : filtered.map((s) => {
                const normKel = normalizeKondisiRiilKeluarga(s);
                const badgeCls = getKondisiRiilBadgeClass(normKel.kategori);
                return `
                <div class="p-3.5 rounded-2xl border border-slate-200 bg-slate-50 space-y-2 text-xs">
                    <div class="flex items-start justify-between gap-2">
                        <div>
                            <p class="font-bold text-slate-900 text-sm">${escapeHtml(s.nama)}</p>
                            <p class="text-slate-600">Kelas <strong>${escapeHtml(s.kelas)}</strong> &bull; ${escapeHtml(s.jk || '-')} &bull; NISN: ${escapeHtml(s.nisn || '-')}</p>
                        </div>
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-semibold ${s.status_siswa === 'Nonaktif' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}">${escapeHtml(s.status_siswa || 'Aktif')}</span>
                    </div>
                    <div class="text-slate-700 space-y-0.5">
                        <p>WK: ${escapeHtml(s.wali_kelas || '-')} &bull; WA: ${escapeHtml(s.wali_asuh || '-')}</p>
                        <p><span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badgeCls}">${escapeHtml(normKel.kategori)}</span> ${normKel.detail ? escapeHtml(normKel.detail) : ''}</p>
                        ${s.minat_bakat ? `<p class="text-slate-600">Minat/Bakat: ${escapeHtml(s.minat_bakat)}</p>` : ''}
                    </div>
                    <div class="flex flex-wrap gap-1.5 pt-1 border-t border-slate-200">
                        <button type="button" onclick="selectedTerpaduSiswaId='${escapeJsStr(s.id_siswa)}'; setActiveTab('rekap_terpadu');" class="flex-1 py-2 rounded-xl bg-indigo-50 text-indigo-700 font-semibold">Rekap</button>
                        <button type="button" onclick="openSiswaModal('${escapeJsStr(s.id_siswa)}')" class="flex-1 py-2 rounded-xl bg-amber-50 text-amber-700 font-semibold">Edit</button>
                        ${isGuruBK ? `<button type="button" onclick="deleteSiswa('${escapeJsStr(s.id_siswa)}')" class="flex-1 py-2 rounded-xl bg-rose-50 text-rose-700 font-semibold">Hapus</button>` : ''}
                    </div>
                </div>
                `;
            }).join('')}
        </div>

        <!-- Tampilan Tabel Desktop & Cetak PDF -->
        <div class="hidden md:block print:block overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left border-collapse text-xs">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th class="py-2 px-3">No</th>
                        <th class="py-2 px-3">NIS / NISN</th>
                        <th class="py-2 px-3">Nama Peserta Didik</th>
                        <th class="py-2 px-3">JK</th>
                        <th class="py-2 px-3">Kelas</th>
                        <th class="py-2 px-3">Wali Kelas &amp; Wali Asuh</th>
                        <th class="py-2 px-3">Kondisi Riil Keluarga</th>
                        <th class="py-2 px-3">Minat &amp; Bakat</th>
                        <th class="py-2 px-3 text-right no-print">Aksi</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${filtered.length === 0 ? `<tr><td colspan="9" class="py-6 text-center text-slate-400">Tidak ada data peserta didik yang sesuai.</td></tr>` : filtered.map((s, idx) => {
                        const normKel = normalizeKondisiRiilKeluarga(s);
                        const badgeCls = getKondisiRiilBadgeClass(normKel.kategori);
                        return `
                    <tr class="hover:bg-slate-50">
                        <td class="py-2 px-3">${idx + 1}</td>
                        <td class="py-2 px-3 whitespace-nowrap">${escapeHtml(s.nis || '-')}<br><span class="text-slate-500">${escapeHtml(s.nisn || '-')}</span></td>
                        <td class="py-2 px-3 font-semibold text-slate-900">${escapeHtml(s.nama)}${s.status_siswa === 'Nonaktif' ? ' <span class="text-[10px] text-rose-600">(Nonaktif)</span>' : ''}</td>
                        <td class="py-2 px-3">${escapeHtml(s.jk || '-')}</td>
                        <td class="py-2 px-3 font-semibold whitespace-nowrap">${escapeHtml(s.kelas)}</td>
                        <td class="py-2 px-3">WK: ${escapeHtml(s.wali_kelas || '-')}<br>WA: ${escapeHtml(s.wali_asuh || '-')}</td>
                        <td class="py-2 px-3">
                            <span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeCls}">${escapeHtml(normKel.kategori)}</span>
                            ${normKel.detail ? `<div class="text-slate-600 mt-0.5 leading-snug">${escapeHtml(normKel.detail)}</div>` : ''}
                        </td>
                        <td class="py-2 px-3 text-slate-700">${escapeHtml(s.minat_bakat || '-')}</td>
                        <td class="py-2 px-3 text-right whitespace-nowrap no-print">
                            <button type="button" onclick="selectedTerpaduSiswaId='${escapeJsStr(s.id_siswa)}'; setActiveTab('rekap_terpadu');" class="px-2 py-1 rounded bg-indigo-50 text-indigo-700 font-semibold">Rekap</button>
                            <button type="button" onclick="openSiswaModal('${escapeJsStr(s.id_siswa)}')" class="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold ml-1">Edit</button>
                            ${isGuruBK ? `<button type="button" onclick="deleteSiswa('${escapeJsStr(s.id_siswa)}')" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold ml-1">Hapus</button>` : ''}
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

function handleSiswaKondisiRiilChange(val) {
    const labelEl = document.getElementById('sisKondisiRiilLabel');
    const inputEl = document.getElementById('sisKondisiRiil');
    if (!labelEl || !inputEl) return;
    if (val === 'Lainnya') {
        labelEl.innerHTML = 'Keterangan Tambahan Kondisi Riil Keluarga <span class="text-rose-600">* (Wajib diisi untuk pilihan Lainnya)</span>';
        inputEl.placeholder = 'Tuliskan kondisi riil keluarga secara spesifik...';
        inputEl.focus();
    } else {
        labelEl.textContent = 'Keterangan Tambahan Kondisi Riil Keluarga (Opsional)';
        inputEl.placeholder = 'Tambahkan rincian pengasuhan/ekonomi keluarga jika diperlukan...';
    }
}

function openSiswaModal(idSiswa = null) {
    const s = idSiswa ? getSiswaByNis(idSiswa) : null;
    const normKel = s ? normalizeKondisiRiilKeluarga(s) : { kategori: 'Lengkap', detail: '' };
    const isLainnya = normKel.kategori === 'Lainnya';
    openModal(
        s ? `Edit Biodata Murid — ${s.nama}` : 'Tambah Peserta Didik Baru',
        `
        <div class="space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">NIS</label>
                    <input type="text" id="sisNis" value="${escapeAttr(s ? (s.nis || '') : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">NISN</label>
                    <input type="text" id="sisNisn" value="${escapeAttr(s ? (s.nisn || '') : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Jenis Kelamin</label>
                    <select id="sisJk" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="L" ${!s || s.jk === 'L' ? 'selected' : ''}>Laki-laki (L)</option>
                        <option value="P" ${s && s.jk === 'P' ? 'selected' : ''}>Perempuan (P)</option>
                    </select>
                </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div class="sm:col-span-2">
                    <label class="block font-semibold text-slate-700 mb-1">Nama Lengkap Murid *</label>
                    <input type="text" id="sisNama" value="${escapeAttr(s ? (s.nama || '') : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Kelas / Rombel *</label>
                    <input type="text" id="sisKelas" value="${escapeAttr(s ? (s.kelas || '') : '')}" placeholder="Misal: VII.1" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Wali Kelas</label>
                    <input type="text" id="sisWaliKelas" value="${escapeAttr(s ? (s.wali_kelas || '') : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Wali Asuh Asrama</label>
                    <input type="text" id="sisWaliAsuh" value="${escapeAttr(s ? (s.wali_asuh || '') : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Kondisi Riil Keluarga *</label>
                    <select id="sisKondisiKel" onchange="handleSiswaKondisiRiilChange(this.value)" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none font-semibold">
                        ${KONDISI_RIIL_OPTIONS.map(opt => `<option value="${escapeAttr(opt)}" ${normKel.kategori === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}
                    </select>
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Status Murid</label>
                    <select id="sisStatus" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="Aktif" ${!s || s.status_siswa === 'Aktif' ? 'selected' : ''}>Aktif</option>
                        <option value="Nonaktif" ${s && s.status_siswa !== 'Aktif' ? 'selected' : ''}>Nonaktif / Pindah</option>
                    </select>
                </div>
            </div>
            <div>
                <label id="sisKondisiRiilLabel" class="block font-semibold text-slate-700 mb-1">${isLainnya ? 'Keterangan Tambahan Kondisi Riil Keluarga <span class="text-rose-600">* (Wajib diisi untuk pilihan Lainnya)</span>' : 'Keterangan Tambahan Kondisi Riil Keluarga (Opsional)'}</label>
                <textarea id="sisKondisiRiil" rows="2" placeholder="${isLainnya ? 'Tuliskan kondisi riil keluarga secara spesifik...' : 'Tambahkan rincian pengasuhan/ekonomi keluarga jika diperlukan...'}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(normKel.detail || '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Minat &amp; Bakat</label>
                <input type="text" id="sisMinat" value="${escapeAttr(s ? (s.minat_bakat || '') : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Cita-cita</label>
                    <input type="text" id="sisCita" value="${escapeAttr(s ? (s.cita_cita || '') : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Harapan Peserta Didik</label>
                    <input type="text" id="sisHarapan" value="${escapeAttr(s ? (s.harapan || '') : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveSiswa('${escapeJsStr(s ? s.id_siswa : '')}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan &amp; Sinkronkan</button>
        `
    );
}

function saveSiswa(idSiswa) {
    const nama = document.getElementById('sisNama').value.trim();
    const kelas = document.getElementById('sisKelas').value.trim();
    const kondisiKategori = document.getElementById('sisKondisiKel').value;
    const kondisiDetail = document.getElementById('sisKondisiRiil').value.trim();
    if (!nama || !kelas) {
        showToast('Nama lengkap dan kelas wajib diisi.', 'error');
        return;
    }
    if (kondisiKategori === 'Lainnya' && !kondisiDetail) {
        showToast('Harap isi keterangan tambahan karena Anda memilih "Lainnya".', 'error');
        document.getElementById('sisKondisiRiil')?.focus();
        return;
    }
    const payload = {
        nis: document.getElementById('sisNis').value.trim(),
        nisn: document.getElementById('sisNisn').value.trim(),
        jk: document.getElementById('sisJk').value,
        nama,
        kelas,
        wali_kelas: document.getElementById('sisWaliKelas').value.trim(),
        wali_asuh: document.getElementById('sisWaliAsuh').value.trim(),
        kondisi_keluarga: kondisiKategori,
        kondisiKeluarga: kondisiKategori,
        kondisiKeluargaDetail: kondisiDetail,
        kondisi_riil_keluarga: kondisiDetail,
        status_siswa: document.getElementById('sisStatus').value,
        minat_bakat: document.getElementById('sisMinat').value.trim(),
        cita_cita: document.getElementById('sisCita').value.trim(),
        harapan: document.getElementById('sisHarapan').value.trim()
    };

    if (idSiswa) {
        const idx = db.siswa.findIndex(item => item.id_siswa === idSiswa);
        if (idx !== -1) db.siswa[idx] = { ...db.siswa[idx], ...payload };
    } else {
        const newId = generateId('SIS');
        db.siswa.push({ id_siswa: newId, ...payload });
        selectedTerpaduSiswaId = newId;
    }
    reconcileAllModulesWithMasterSiswa();
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Data Induk Murid disimpan & disinkronkan ke seluruh modul.');
}

function deleteSiswa(idSiswa) {
    const s = getSiswaByNis(idSiswa);
    if (!s) return;
    showConfirm('Hapus Data Murid', `Hapus "${s.nama}" dari Data Induk Peserta Didik?`, () => {
        db.siswa = db.siswa.filter(item => item.id_siswa !== idSiswa);
        reconcileAllModulesWithMasterSiswa();
        persistLocalDatabase();
        renderApp();
        showToast('Data murid dihapus.');
    });
}

/* ----------------------------------------------------------------------------
   7. MODUL REKAP MURID (SEMUA CATATAN TERKUMPUL MENJADI 1 PROFIL PER MURID)
   ---------------------------------------------------------------------------- */
function renderRekapTerpaduModule() {
    const students = getSortedSiswa();
    if (students.length === 0) {
        return `<div class="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">Belum ada data murid pada Data Induk.</div>`;
    }
    if (!selectedTerpaduSiswaId || !students.some(st => st.id_siswa === selectedTerpaduSiswaId)) {
        selectedTerpaduSiswaId = students[0].id_siswa;
    }
    const s = getSiswaByNis(selectedTerpaduSiswaId);
    const isGuruBK = currentRole === 'guru_bk';

    const kslList = isGuruBK ? db.konseling.filter(k => k.nis === s.id_siswa) : [];
    const insList = db.pihak_terlibat
        .filter(pt => pt.nis === s.id_siswa)
        .map(pt => ({ pt, inc: db.insiden.find(i => i.id_insiden === pt.id_insiden) }))
        .filter(x => x.inc);
    const monList = db.monitoring.filter(m => (!m.rahasia || isGuruBK) && m.nis === s.id_siswa);
    const akpdItem = db.akpd.find(a => a.nis === s.id_siswa);
    const absenRec = (db.absensi_bulanan || []).find(ab => ab.nis === s.id_siswa && ab.bulan === absenMonth);
    const prlList = (db.perilaku || []).filter(p => p.nis === s.id_siswa);
    const raporItem = isGuruBK ? (db.rapor_bk || []).find(r => r.nis === s.id_siswa) : null;
    const ckList = (db.catatan_khusus || []).filter(c => c.nis === s.id_siswa && canViewCatatanKhusus(c));
    const pkList = isGuruBK ? (db.perlindungan_korban || []).filter(pk => pk.nis === s.id_siswa) : [];
    const normKel = normalizeKondisiRiilKeluarga(s);

    return `
    <div class="space-y-3 text-xs">
        <div class="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 no-print">
            <div class="flex flex-col sm:flex-row sm:items-center gap-2">
                <label class="font-semibold text-slate-700">Pilih Murid:</label>
                <select onchange="selectedTerpaduSiswaId=this.value; renderApp()" class="w-full sm:w-72 px-3 py-1.5 border border-slate-300 rounded-xl font-semibold outline-none">
                    ${students.map(st => `<option value="${escapeAttr(st.id_siswa)}" ${st.id_siswa === s.id_siswa ? 'selected' : ''}>${escapeHtml(st.kelas)} — ${escapeHtml(st.nama)} (${escapeHtml(st.nisn || st.nis || '-')})</option>`).join('')}
                </select>
            </div>
            <div class="flex flex-wrap gap-1.5">
                <button type="button" onclick="openSiswaModal('${escapeJsStr(s.id_siswa)}')" class="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold">Edit Profil Murid</button>
                <button type="button" onclick="openPerilakuModal('${escapeJsStr(s.id_siswa)}')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">+ Catatan Perilaku</button>
                <button type="button" onclick="openPrintOptionsModal(() => printRekapTerpaduSinglePDF('${escapeJsStr(s.id_siswa)}'))" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-semibold">Cetak PDF Murid Ini</button>
                <button type="button" onclick="openPrintOptionsModal(() => printRekapTerpaduAllPDF())" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold">Cetak PDF Semua Murid</button>
            </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3">
            <div class="border-b border-slate-200 pb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">REKAP MURID &mdash; ${escapeHtml(s.nama.toUpperCase())}</h3>
                    <p class="text-slate-600 section-sub-tight">NIS: <strong>${escapeHtml(s.nis || '-')}</strong> &bull; NISN: <strong>${escapeHtml(s.nisn || '-')}</strong> &bull; Kelas: <strong>${escapeHtml(s.kelas)}</strong> &bull; JK: <strong>${escapeHtml(s.jk || '-')}</strong> &bull; Status: <strong>${escapeHtml(s.status_siswa || 'Aktif')}</strong></p>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200 font-semibold">WK: ${escapeHtml(s.wali_kelas || '-')} | WA: ${escapeHtml(s.wali_asuh || '-')}</span>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <p class="font-semibold text-slate-900">1. Identitas Pokok &amp; Kondisi Riil Keluarga</p>
                    <p><strong>Kondisi Riil Keluarga:</strong> <span class="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold border ${getKondisiRiilBadgeClass(normKel.kategori)}">${escapeHtml(normKel.kategori)}</span></p>
                    ${normKel.detail ? `<p class="text-slate-700"><strong>Keterangan:</strong> ${escapeHtml(normKel.detail)}</p>` : ''}
                </div>
                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <p class="font-semibold text-slate-900">2. Minat, Bakat, Cita-cita &amp; Harapan</p>
                    <p><strong>Minat &amp; Bakat:</strong> ${escapeHtml(s.minat_bakat || '-')}</p>
                    <p><strong>Cita-cita:</strong> ${escapeHtml(s.cita_cita || '-')} | <strong>Harapan:</strong> ${escapeHtml(s.harapan || '-')}</p>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div class="p-3 rounded-xl border border-slate-200 space-y-1">
                    <p class="font-semibold text-slate-900">3. Pemetaan Asesmen AKPD &amp; Kebutuhan Belajar</p>
                    ${akpdItem ? `
                        <p>Skor Pribadi: <strong>${escapeHtml(akpdItem.skor_pribadi)}</strong> | Sosial: <strong>${escapeHtml(akpdItem.skor_sosial)}</strong> | Belajar: <strong>${escapeHtml(akpdItem.skor_belajar)}</strong> | Karier: <strong>${escapeHtml(akpdItem.skor_karier)}</strong></p>
                        <p class="text-slate-700"><strong>Kebutuhan:</strong> ${escapeHtml(akpdItem.kebutuhan_belajar)}</p>
                        <p class="text-slate-700"><strong>Rekomendasi:</strong> ${escapeHtml(akpdItem.rekomendasi_belajar || '-')}</p>
                    ` : '<p class="text-slate-400">Belum ada data asesmen AKPD.</p>'}
                </div>
                <div class="p-3 rounded-xl border border-slate-200 space-y-1">
                    <p class="font-semibold text-slate-900">4. Rekap Kehadiran Bulan (${escapeHtml(absenMonth)})</p>
                    ${absenRec ? `
                        <p>Hadir: <strong>${safeNumber(absenRec.hadir, 0)} hari</strong> | Sakit: <strong>${safeNumber(absenRec.sakit, 0)}</strong> | Izin: <strong>${safeNumber(absenRec.izin, 0)}</strong> | Alpa: <strong>${safeNumber(absenRec.alpa, 0)}</strong></p>
                        <p class="text-slate-600">Keterangan: ${escapeHtml(absenRec.keterangan || '-')}</p>
                    ` : '<p class="text-slate-400">Belum ada catatan ketidakhadiran bulan ini.</p>'}
                </div>
            </div>

            <div class="p-3 rounded-xl border border-slate-200 space-y-1.5">
                <div class="flex items-center justify-between">
                    <p class="font-semibold text-slate-900">5. Catatan Observasi Perilaku Murid (${prlList.length})</p>
                    <button type="button" onclick="openPerilakuModal('${escapeJsStr(s.id_siswa)}')" class="text-indigo-700 font-semibold underline no-print">+ Tambah Perilaku</button>
                </div>
                ${prlList.length === 0 ? '<p class="text-slate-400">Belum ada catatan perilaku khusus.</p>' : prlList.map(p => `
                    <div class="p-2 rounded-lg bg-slate-50 flex items-start justify-between gap-2">
                        <div>
                            <span class="px-1.5 py-0.5 rounded font-semibold ${p.jenis === 'Positif' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}">${escapeHtml(p.jenis)}</span>
                            <span class="text-slate-500 ml-1">${escapeHtml(p.tanggal)}</span> &mdash; ${escapeHtml(p.uraian)}
                        </div>
                        <button type="button" onclick="deletePerilaku('${escapeJsStr(p.id_perilaku)}')" class="text-rose-600 font-semibold no-print shrink-0">Hapus</button>
                    </div>
                `).join('')}
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div class="p-3 rounded-xl border border-slate-200 space-y-1.5">
                    <p class="font-semibold text-slate-900">6. Riwayat Insiden &amp; Keterlibatan (${insList.length})</p>
                    ${insList.length === 0 ? '<p class="text-slate-400">Tidak ada catatan keterlibatan insiden.</p>' : insList.map(x => `
                        <div class="p-2 rounded-lg bg-slate-50">
                            <p class="font-semibold">${escapeHtml(x.inc.tanggal)} &mdash; ${escapeHtml(x.inc.jenis_insiden)} (Peran: ${escapeHtml(x.pt.peran)})</p>
                            <p class="text-slate-600">${escapeHtml(x.inc.tindakan_awal || '-')}</p>
                        </div>
                    `).join('')}
                </div>
                <div class="p-3 rounded-xl border border-slate-200 space-y-1.5">
                    <p class="font-semibold text-slate-900">7. Tindak Lanjut &amp; Monitoring Perkembangan (${monList.length})</p>
                    ${monList.length === 0 ? '<p class="text-slate-400">Belum ada catatan monitoring.</p>' : monList.map(m => `
                        <div class="p-2 rounded-lg bg-slate-50">
                            <p class="font-semibold">${escapeHtml(m.tanggal)} &mdash; ${escapeHtml(m.aspek_monitoring)} (${safeNumber(m.progres, 0)}%)</p>
                            <p class="text-slate-600">${escapeHtml(m.perkembangan || m.tindak_lanjut || '-')}</p>
                        </div>
                    `).join('')}
                </div>
            </div>

            ${isGuruBK ? `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div class="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-1.5">
                    <p class="font-semibold text-indigo-900">8. Riwayat Layanan Konseling Khusus BK (${kslList.length})</p>
                    ${kslList.length === 0 ? '<p class="text-slate-500">Belum ada sesi konseling.</p>' : kslList.map(k => `
                        <div class="p-2 rounded-lg bg-white border border-indigo-100">
                            <p class="font-semibold">${escapeHtml(k.tanggal)} &mdash; ${escapeHtml(k.jenis_layanan)} (${escapeHtml(k.kategori_masalah)})</p>
                            <p>${escapeHtml(k.topik_masalah)} &rarr; <strong>${escapeHtml(k.status_kasus)}</strong></p>
                        </div>
                    `).join('')}
                </div>
                <div class="p-3 rounded-xl bg-purple-50/60 border border-purple-200 space-y-1.5">
                    <p class="font-semibold text-purple-900">9. Status Rapor BK &amp; Perlindungan Korban</p>
                    <p><strong>Rapor BK:</strong> ${raporItem ? `Tersedia (Semester ${escapeHtml(raporItem.semester)} ${escapeHtml(raporItem.tahun_ajaran)})` : 'Belum disusun'}</p>
                    <p><strong>Perlindungan Korban (UU):</strong> ${pkList.length > 0 ? pkList.map(pk => `${escapeHtml(pk.id_korban_kode)} (${escapeHtml(pk.status_perlindungan)})`).join(', ') : 'Tidak ada'}</p>
                </div>
            </div>
            ` : ''}

            <div class="p-3 rounded-xl border border-slate-200 space-y-1.5">
                <p class="font-semibold text-slate-900">Catatan Koordinasi Lintas Peran Terkait Murid Ini (${ckList.length})</p>
                ${ckList.length === 0 ? '<p class="text-slate-400">Belum ada catatan lintas peran khusus untuk murid ini.</p>' : ckList.map(c => `
                    <div class="p-2 rounded-lg bg-slate-50">
                        <p class="font-semibold text-indigo-800">${escapeHtml(c.pengirim_role)} &rarr; ${escapeHtml(c.tujuan_role)} (${escapeHtml(c.tanggal)})</p>
                        <p class="text-slate-700">${escapeHtml(c.isi)}</p>
                    </div>
                `).join('')}
            </div>
        </div>
    </div>
    `;
}

function printRekapTerpaduSinglePDF(idSiswa) {
    const s = getSiswaByNis(idSiswa);
    if (!s) return;
    const isGuruBK = currentRole === 'guru_bk';
    const prlList = (db.perilaku || []).filter(p => p.nis === s.id_siswa);
    const monList = db.monitoring.filter(m => (!m.rahasia || isGuruBK) && m.nis === s.id_siswa);
    const akpdItem = db.akpd.find(a => a.nis === s.id_siswa);
    const insList = db.pihak_terlibat
        .filter(pt => pt.nis === s.id_siswa)
        .map(pt => ({ pt, inc: db.insiden.find(i => i.id_insiden === pt.id_insiden) }))
        .filter(x => x.inc);
    const kslList = isGuruBK ? db.konseling.filter(k => k.nis === s.id_siswa) : [];
    const absenRec = (db.absensi_bulanan || []).find(ab => ab.nis === s.id_siswa && ab.bulan === absenMonth);

    const html = `
    <table>
        <tbody>
            <tr><td style="width:165px; font-weight:600;">Nama Murid</td><td>${escapeHtml(s.nama)}</td><td style="width:105px; font-weight:600;">Kelas / JK</td><td>${escapeHtml(s.kelas)} / ${escapeHtml(s.jk || '-')}</td></tr>
            <tr><td style="font-weight:600;">NIS / NISN</td><td>${escapeHtml(s.nis || '-')} / ${escapeHtml(s.nisn || '-')}</td><td style="font-weight:600;">Status</td><td>${escapeHtml(s.status_siswa || 'Aktif')}</td></tr>
            <tr><td style="font-weight:600;">Wali Kelas</td><td>${escapeHtml(s.wali_kelas || '-')}</td><td style="font-weight:600;">Wali Asuh</td><td>${escapeHtml(s.wali_asuh || '-')}</td></tr>
            <tr><td style="font-weight:600;">Kondisi Riil Keluarga</td><td colspan="3">${escapeHtml(formatKondisiRiilDisplay(s, true))}</td></tr>
            <tr><td style="font-weight:600;">Minat &amp; Bakat</td><td colspan="3">${escapeHtml(s.minat_bakat || '-')} | Cita-cita: ${escapeHtml(s.cita_cita || '-')} | Harapan: ${escapeHtml(s.harapan || '-')}</td></tr>
            <tr><td style="font-weight:600;">Asesmen AKPD</td><td colspan="3">${akpdItem ? `Pribadi: ${escapeHtml(akpdItem.skor_pribadi)}, Sosial: ${escapeHtml(akpdItem.skor_sosial)}, Belajar: ${escapeHtml(akpdItem.skor_belajar)}, Karier: ${escapeHtml(akpdItem.skor_karier)} — Kebutuhan: ${escapeHtml(akpdItem.kebutuhan_belajar)} — Rekomendasi: ${escapeHtml(akpdItem.rekomendasi_belajar || '-')}` : '-'}</td></tr>
            <tr><td style="font-weight:600;">Kehadiran (${escapeHtml(absenMonth)})</td><td colspan="3">${absenRec ? `Hadir: ${safeNumber(absenRec.hadir, 0)} hari | Sakit: ${safeNumber(absenRec.sakit, 0)} | Izin: ${safeNumber(absenRec.izin, 0)} | Alpa: ${safeNumber(absenRec.alpa, 0)} (${escapeHtml(absenRec.keterangan || '-')})` : '-'}</td></tr>
            <tr><td style="font-weight:600;">Catatan Perilaku</td><td colspan="3">${prlList.map(p => `[${escapeHtml(p.tanggal)} - ${escapeHtml(p.jenis)}] ${escapeHtml(p.uraian)}`).join('; ') || '-'}</td></tr>
            <tr><td style="font-weight:600;">Riwayat Insiden</td><td colspan="3">${insList.map(x => `[${escapeHtml(x.inc.tanggal)}] ${escapeHtml(x.inc.jenis_insiden)} (${escapeHtml(x.pt.peran)})`).join('; ') || '-'}</td></tr>
            <tr><td style="font-weight:600;">Tindak Lanjut &amp; Monitoring</td><td colspan="3">${monList.map(m => `${escapeHtml(m.aspek_monitoring)}: ${escapeHtml(m.perkembangan || m.tindak_lanjut)} (${escapeHtml(m.status)})`).join('; ') || '-'}</td></tr>
            ${isGuruBK ? `<tr><td style="font-weight:600;">Layanan Konseling BK</td><td colspan="3">${kslList.map(k => `[${escapeHtml(k.tanggal)}] ${escapeHtml(k.topik_masalah)} (${escapeHtml(k.status_kasus)})`).join('; ') || '-'}</td></tr>` : ''}
        </tbody>
    </table>
    `;
    triggerCustomPDFPrint(`REKAP MURID — ${s.nama.toUpperCase()}`, html);
}

function printRekapTerpaduAllPDF() {
    const isGuruBK = currentRole === 'guru_bk';
    const students = getSortedSiswa();
    const html = `
    <table>
        <thead>
            <tr>
                <th style="width:28px;">No</th>
                <th>Nama Murid</th>
                <th style="width:55px;">Kelas</th>
                <th>Wali Kelas &amp; Wali Asuh</th>
                <th>Kondisi Riil Keluarga &amp; Potensi</th>
                <th>Ringkasan Monitoring &amp; Perilaku</th>
            </tr>
        </thead>
        <tbody>
            ${students.map((s, idx) => {
                const mon = db.monitoring.filter(m => (!m.rahasia || isGuruBK) && m.nis === s.id_siswa).map(m => escapeHtml(m.perkembangan || m.tindak_lanjut)).join('; ');
                const prl = (db.perilaku || []).filter(p => p.nis === s.id_siswa).map(p => escapeHtml(p.uraian)).join('; ');
                return `
                <tr>
                    <td style="text-align:center;">${idx + 1}</td>
                    <td style="font-weight:600;">${escapeHtml(s.nama)}<br><span style="font-weight:400;">NISN: ${escapeHtml(s.nisn || s.nis || '-')}</span></td>
                    <td>${escapeHtml(s.kelas)}</td>
                    <td>WK: ${escapeHtml(s.wali_kelas || '-')}<br>WA: ${escapeHtml(s.wali_asuh || '-')}</td>
                    <td><strong>${escapeHtml(formatKondisiRiilDisplay(s, true))}</strong><br>Minat: ${escapeHtml(s.minat_bakat || '-')}</td>
                    <td>${[mon, prl].filter(Boolean).join(' | ') || '-'}</td>
                </tr>
                `;
            }).join('')}
        </tbody>
    </table>
    `;
    triggerCustomPDFPrint('REKAP SELURUH PESERTA DIDIK', html);
}

/* ----------------------------------------------------------------------------
   8. MODUL CATATAN KONSELING (GURU BK)
   ---------------------------------------------------------------------------- */
function renderKonselingModule() {
    const list = db.konseling || [];
    return `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 print-section-head">
            <div>
                <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">Catatan Layanan Konseling</h3>
                <p class="text-xs text-slate-500 section-sub-tight">Dokumentasi konseling individual, kelompok, dan mediasi peserta didik</p>
            </div>
            <div class="flex flex-wrap gap-1.5 no-print">
                <button type="button" onclick="openKonselingModal()" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">+ Catat Konseling</button>
                <button type="button" onclick="downloadModuleExcelTemplate('konseling')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                <button type="button" onclick="openModuleExcelModal('konseling')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                <button type="button" onclick="openSelectKonselingPrintModal()" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF Konseling</button>
                <button type="button" onclick="clearModuleData('konseling', 'Catatan Konseling')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
            </div>
        </div>

        <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left border-collapse text-xs">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th class="py-2 px-3">Tanggal</th>
                        <th class="py-2 px-3">Nama Murid &amp; Kelas</th>
                        <th class="py-2 px-3">Jenis &amp; Bidang</th>
                        <th class="py-2 px-3">Topik &amp; Hasil Konseling</th>
                        <th class="py-2 px-3">Status</th>
                        <th class="py-2 px-3 text-right no-print">Aksi</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${list.length === 0 ? `<tr><td colspan="6" class="py-6 text-center text-slate-400">Belum ada catatan konseling.</td></tr>` : list.map(k => `
                    <tr class="hover:bg-slate-50">
                        <td class="py-2 px-3 whitespace-nowrap">${escapeHtml(k.tanggal)}</td>
                        <td class="py-2 px-3 font-semibold">${escapeHtml(getSiswaDisplayLabel(k.nis, k.nama_snapshot, k.kelas_snapshot))}</td>
                        <td class="py-2 px-3">${escapeHtml(k.jenis_layanan)}<br><span class="text-slate-500">${escapeHtml(k.kategori_masalah)}</span></td>
                        <td class="py-2 px-3"><strong>${escapeHtml(k.topik_masalah)}</strong><br><span class="text-slate-600">${escapeHtml(k.hasil_konseling || '-')}</span></td>
                        <td class="py-2 px-3">
                            <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold ${k.status_kasus === 'Selesai' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}">${escapeHtml(k.status_kasus)}</span>
                        </td>
                        <td class="py-2 px-3 text-right whitespace-nowrap no-print">
                            <button type="button" onclick="openKonselingModal('${escapeJsStr(k.id_konseling)}')" class="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold">Edit</button>
                            <button type="button" onclick="deleteKonseling('${escapeJsStr(k.id_konseling)}')" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold ml-1">Hapus</button>
                        </td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    </div>
    `;
}

function openKonselingModal(idKonseling = null) {
    const k = idKonseling ? db.konseling.find(item => item.id_konseling === idKonseling) : null;
    const students = getSortedSiswa();
    if (students.length === 0) {
        showToast('Tambahkan atau impor Data Induk Murid terlebih dahulu.', 'warning');
        return;
    }
    const initId = k ? k.nis : students[0].id_siswa;
    openModal(
        k ? 'Edit Catatan Konseling' : 'Tambah Catatan Konseling Baru',
        `
        <div class="space-y-3 text-xs">
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Pilih Murid (Data Induk)</label>
                <select id="kslSiswa" onchange="document.getElementById('kslPreview').innerHTML = buildStudentCrossModulePreviewHTML(this.value)" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                    ${students.map(s => `<option value="${escapeAttr(s.id_siswa)}" ${s.id_siswa === initId ? 'selected' : ''}>${escapeHtml(s.kelas)} — ${escapeHtml(s.nama)}</option>`).join('')}
                </select>
                <div id="kslPreview" class="mt-2">${buildStudentCrossModulePreviewHTML(initId)}</div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tanggal</label>
                    <input type="date" id="kslTanggal" value="${escapeAttr(k ? k.tanggal : getTodayISO())}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Jenis Layanan</label>
                    <select id="kslJenis" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="Konseling Individual" ${!k || k.jenis_layanan === 'Konseling Individual' ? 'selected' : ''}>Konseling Individual</option>
                        <option value="Konseling Kelompok" ${k && k.jenis_layanan === 'Konseling Kelompok' ? 'selected' : ''}>Konseling Kelompok</option>
                        <option value="Mediasi" ${k && k.jenis_layanan === 'Mediasi' ? 'selected' : ''}>Mediasi</option>
                    </select>
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Bidang Masalah</label>
                    <select id="kslKategori" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="Pribadi" ${!k || k.kategori_masalah === 'Pribadi' ? 'selected' : ''}>Pribadi</option>
                        <option value="Sosial" ${k && k.kategori_masalah === 'Sosial' ? 'selected' : ''}>Sosial</option>
                        <option value="Belajar" ${k && k.kategori_masalah === 'Belajar' ? 'selected' : ''}>Belajar</option>
                        <option value="Karier" ${k && k.kategori_masalah === 'Karier' ? 'selected' : ''}>Karier</option>
                    </select>
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Topik / Permasalahan *</label>
                <input type="text" id="kslTopik" value="${escapeAttr(k ? k.topik_masalah : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Proses &amp; Pendekatan Konseling</label>
                <textarea id="kslProses" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(k ? k.proses_konseling : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Hasil &amp; Komitmen Konseli</label>
                <textarea id="kslHasil" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(k ? k.hasil_konseling : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Status Kasus</label>
                <select id="kslStatus" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                    <option value="Dalam Pemantauan" ${!k || k.status_kasus === 'Dalam Pemantauan' ? 'selected' : ''}>Dalam Pemantauan</option>
                    <option value="Selesai" ${k && k.status_kasus === 'Selesai' ? 'selected' : ''}>Selesai</option>
                </select>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveKonseling('${escapeJsStr(k ? k.id_konseling : '')}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Catatan</button>
        `
    );
}

function saveKonseling(idKonseling) {
    const nis = document.getElementById('kslSiswa').value;
    const topik = document.getElementById('kslTopik').value.trim();
    if (!nis || !topik) {
        showToast('Murid dan topik masalah wajib diisi.', 'error');
        return;
    }
    const payload = {
        nis,
        tanggal: document.getElementById('kslTanggal').value,
        jenis_layanan: document.getElementById('kslJenis').value,
        kategori_masalah: document.getElementById('kslKategori').value,
        topik_masalah: topik,
        proses_konseling: document.getElementById('kslProses').value.trim(),
        hasil_konseling: document.getElementById('kslHasil').value.trim(),
        status_kasus: document.getElementById('kslStatus').value
    };
    if (idKonseling) {
        const idx = db.konseling.findIndex(item => item.id_konseling === idKonseling);
        if (idx !== -1) db.konseling[idx] = { ...db.konseling[idx], ...payload };
    } else {
        db.konseling.unshift({ id_konseling: generateId('KSL'), ...payload });
    }
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Catatan konseling disimpan.');
}

function deleteKonseling(idKonseling) {
    showConfirm('Hapus Catatan Konseling', 'Hapus catatan konseling ini?', () => {
        db.konseling = db.konseling.filter(item => item.id_konseling !== idKonseling);
        persistLocalDatabase();
        renderApp();
        showToast('Catatan konseling dihapus.');
    });
}

function openSelectKonselingPrintModal() {
    const list = db.konseling || [];
    if (list.length === 0) {
        showToast('Belum ada catatan konseling untuk dicetak.', 'error');
        return;
    }
    openModal(
        'Pilih Data Konseling untuk Cetak PDF',
        `
        <div class="space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Orientasi Kertas PDF</label>
                    <select id="kslPrintOrient" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg">
                        <option value="portrait" ${printOrientation === 'portrait' ? 'selected' : ''}>Portrait (Tegak)</option>
                        <option value="landscape" ${printOrientation === 'landscape' ? 'selected' : ''}>Landscape (Mendatar)</option>
                    </select>
                </div>
                <div class="flex items-end">
                    <label class="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer pb-1.5">
                        <input type="checkbox" id="kslPrintTtd" ${includeKepalaSekolahTTD ? 'checked' : ''} class="w-4 h-4 rounded">
                        <span>Sertakan TTD Kepala Sekolah</span>
                    </label>
                </div>
            </div>
            <div class="space-y-1.5 max-h-52 overflow-y-auto border border-slate-200 rounded-xl p-2.5">
                ${list.map(k => `
                    <label class="flex items-center gap-2 p-1.5 hover:bg-slate-50 rounded-lg cursor-pointer">
                        <input type="checkbox" class="ksl-print-cb w-4 h-4 rounded" value="${escapeAttr(k.id_konseling)}" checked>
                        <span class="font-semibold">${escapeHtml(getSiswaDisplayLabel(k.nis, k.nama_snapshot, k.kelas_snapshot))}</span>
                        <span class="text-slate-500">&mdash; ${escapeHtml(k.tanggal)} (${escapeHtml(k.topik_masalah)})</span>
                    </label>
                `).join('')}
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="executeKonselingPDFPrint()" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">Cetak PDF Terpilih</button>
        `
    );
}

function executeKonselingPDFPrint() {
    const orientEl = document.getElementById('kslPrintOrient');
    const ttdEl = document.getElementById('kslPrintTtd');
    if (orientEl) setPrintOrientation(orientEl.value);
    if (ttdEl) setIncludeKepalaSekolahTTD(ttdEl.checked);

    const selectedIds = Array.from(document.querySelectorAll('.ksl-print-cb:checked')).map(cb => cb.value);
    const items = (db.konseling || []).filter(k => selectedIds.includes(k.id_konseling));
    if (items.length === 0) {
        showToast('Pilih minimal satu catatan konseling.', 'error');
        return;
    }
    closeModal();

    const html = `
    <table>
        <thead>
            <tr>
                <th style="width:28px;">No</th>
                <th style="width:78px;">Tanggal</th>
                <th>Nama Murid &amp; Kelas</th>
                <th>Jenis &amp; Bidang</th>
                <th>Topik, Proses &amp; Hasil Konseling</th>
                <th style="width:95px;">Status</th>
            </tr>
        </thead>
        <tbody>
            ${items.map((k, idx) => `
            <tr>
                <td style="text-align:center;">${idx + 1}</td>
                <td>${escapeHtml(k.tanggal)}</td>
                <td style="font-weight:600;">${escapeHtml(getSiswaDisplayLabel(k.nis, k.nama_snapshot, k.kelas_snapshot))}</td>
                <td>${escapeHtml(k.jenis_layanan)} (${escapeHtml(k.kategori_masalah)})</td>
                <td><strong>Topik:</strong> ${escapeHtml(k.topik_masalah)}<br><strong>Proses:</strong> ${escapeHtml(k.proses_konseling || '-')}<br><strong>Hasil:</strong> ${escapeHtml(k.hasil_konseling || '-')}</td>
                <td>${escapeHtml(k.status_kasus)}</td>
            </tr>
            `).join('')}
        </tbody>
    </table>
    `;
    setTimeout(() => triggerCustomPDFPrint('LAPORAN CATATAN LAYANAN BIMBINGAN DAN KONSELING', html), 120);
}

/* ----------------------------------------------------------------------------
   9. MODUL INSIDEN & PIHAK TERLIBAT
   ---------------------------------------------------------------------------- */
function renderInsidenModule() {
    const list = db.insiden || [];
    return `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 print-section-head">
            <div>
                <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">Catatan Insiden &amp; Pihak Terlibat</h3>
                <p class="text-xs text-slate-500 section-sub-tight">Pencatatan kronologi kejadian, pihak terlibat, dan penanganan awal sekolah/asrama</p>
            </div>
            <div class="flex flex-wrap gap-1.5 no-print">
                <button type="button" onclick="openInsidenModal()" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">+ Catat Insiden</button>
                <button type="button" onclick="downloadModuleExcelTemplate('insiden')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                <button type="button" onclick="openModuleExcelModal('insiden')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                <button type="button" onclick="openPrintOptionsModal(() => triggerPrintWithTitle('LAPORAN CATATAN INSIDEN DAN PENANGANAN AWAL'))" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF</button>
                ${currentRole === 'guru_bk' ? `
                    <button type="button" onclick="clearModuleData('insiden', 'Insiden & Pihak Terlibat')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
                ` : ''}
            </div>
        </div>

        <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left border-collapse text-xs">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th class="py-2 px-3">Tanggal &amp; Lokasi</th>
                        <th class="py-2 px-3">Jenis &amp; Kategori</th>
                        <th class="py-2 px-3">Pihak Terlibat</th>
                        <th class="py-2 px-3">Kronologi &amp; Tindakan Awal</th>
                        <th class="py-2 px-3 text-right no-print">Aksi</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${list.length === 0 ? `<tr><td colspan="5" class="py-6 text-center text-slate-400">Belum ada catatan insiden.</td></tr>` : list.map(inc => {
                        const pts = (db.pihak_terlibat || []).filter(p => p.id_insiden === inc.id_insiden);
                        return `
                        <tr class="hover:bg-slate-50">
                            <td class="py-2 px-3 whitespace-nowrap"><strong>${escapeHtml(inc.tanggal)}</strong><br><span class="text-slate-500">${escapeHtml(inc.lokasi || '-')}</span></td>
                            <td class="py-2 px-3 font-semibold">${escapeHtml(inc.jenis_insiden)}<br><span class="text-[11px] px-2 py-0.5 rounded ${inc.kategori_insiden === 'Berat' ? 'bg-rose-100 text-rose-800' : 'bg-amber-50 text-amber-800'}">${escapeHtml(inc.kategori_insiden)}</span></td>
                            <td class="py-2 px-3">
                                ${pts.map(pt => `
                                    <div class="flex items-center justify-between gap-1">
                                        <span><strong>${escapeHtml(getSiswaDisplayLabel(pt.nis, pt.nama_snapshot, pt.kelas_snapshot))}</strong> (${escapeHtml(pt.peran)})</span>
                                        <button type="button" onclick="deletePihakTerlibat('${escapeJsStr(pt.id_pt)}')" class="text-rose-500 text-[10px] no-print" title="Hapus pihak">&times;</button>
                                    </div>
                                `).join('') || '-'}
                                <button type="button" onclick="openPihakTerlibatModal('${escapeJsStr(inc.id_insiden)}')" class="mt-1 text-[11px] text-indigo-700 font-semibold underline no-print">+ Tambah Pihak</button>
                            </td>
                            <td class="py-2 px-3"><strong>Kronologi:</strong> ${escapeHtml(inc.kronologi)}<br><strong>Tindakan:</strong> ${escapeHtml(inc.tindakan_awal || '-')}</td>
                            <td class="py-2 px-3 text-right whitespace-nowrap no-print">
                                <button type="button" onclick="openInsidenModal('${escapeJsStr(inc.id_insiden)}')" class="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold">Edit</button>
                                <button type="button" onclick="deleteInsiden('${escapeJsStr(inc.id_insiden)}')" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold ml-1">Hapus</button>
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

function openInsidenModal(idInsiden = null) {
    const inc = idInsiden ? db.insiden.find(item => item.id_insiden === idInsiden) : null;
    openModal(
        inc ? 'Edit Catatan Insiden' : 'Catat Insiden Baru',
        `
        <div class="space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tanggal</label>
                    <input type="date" id="incTanggal" value="${escapeAttr(inc ? inc.tanggal : getTodayISO())}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Kategori</label>
                    <select id="incKategori" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="Ringan" ${!inc || inc.kategori_insiden === 'Ringan' ? 'selected' : ''}>Ringan</option>
                        <option value="Sedang" ${inc && inc.kategori_insiden === 'Sedang' ? 'selected' : ''}>Sedang</option>
                        <option value="Berat" ${inc && inc.kategori_insiden === 'Berat' ? 'selected' : ''}>Berat</option>
                    </select>
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Lokasi Kejadian</label>
                    <input type="text" id="incLokasi" value="${escapeAttr(inc ? inc.lokasi : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Jenis Insiden *</label>
                <input type="text" id="incJenis" value="${escapeAttr(inc ? inc.jenis_insiden : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Kronologi Kejadian *</label>
                <textarea id="incKronologi" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(inc ? inc.kronologi : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Tindakan Awal Penanganan</label>
                <textarea id="incTindakan" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(inc ? inc.tindakan_awal : '')}</textarea>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveInsiden('${escapeJsStr(inc ? inc.id_insiden : '')}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Insiden</button>
        `
    );
}

function saveInsiden(idInsiden) {
    const jenis = document.getElementById('incJenis').value.trim();
    const kronologi = document.getElementById('incKronologi').value.trim();
    if (!jenis || !kronologi) {
        showToast('Jenis insiden dan kronologi wajib diisi.', 'error');
        return;
    }
    const payload = {
        tanggal: document.getElementById('incTanggal').value,
        kategori_insiden: document.getElementById('incKategori').value,
        lokasi: document.getElementById('incLokasi').value.trim(),
        jenis_insiden: jenis,
        kronologi,
        tindakan_awal: document.getElementById('incTindakan').value.trim()
    };
    if (idInsiden) {
        const idx = db.insiden.findIndex(item => item.id_insiden === idInsiden);
        if (idx !== -1) db.insiden[idx] = { ...db.insiden[idx], ...payload };
    } else {
        db.insiden.unshift({ id_insiden: generateId('INS'), ...payload });
    }
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Catatan insiden disimpan.');
}

function deleteInsiden(idInsiden) {
    showConfirm('Hapus Catatan Insiden', 'Hapus catatan insiden ini beserta daftar pihak terlibatnya?', () => {
        db.insiden = db.insiden.filter(i => i.id_insiden !== idInsiden);
        db.pihak_terlibat = db.pihak_terlibat.filter(pt => pt.id_insiden !== idInsiden);
        persistLocalDatabase();
        renderApp();
        showToast('Insiden dihapus.');
    });
}

function openPihakTerlibatModal(idInsiden) {
    const students = getSortedSiswa();
    if (students.length === 0) {
        showToast('Data Induk Murid masih kosong.', 'warning');
        return;
    }
    openModal(
        'Tambah Pihak Terlibat Insiden',
        `
        <div class="space-y-3 text-xs">
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Pilih Murid</label>
                <select id="ptSiswa" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                    ${students.map(s => `<option value="${escapeAttr(s.id_siswa)}">${escapeHtml(s.kelas)} — ${escapeHtml(s.nama)}</option>`).join('')}
                </select>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Peran dalam Insiden</label>
                <select id="ptPeran" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                    <option value="Pelaku">Pelaku</option>
                    <option value="Korban">Korban (Otomatis Terdaftar di Perlindungan Korban)</option>
                    <option value="Saksi">Saksi</option>
                </select>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Keterangan Peran</label>
                <input type="text" id="ptKet" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="savePihakTerlibat('${escapeJsStr(idInsiden)}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Pihak</button>
        `
    );
}

function savePihakTerlibat(idInsiden) {
    const nis = document.getElementById('ptSiswa').value;
    const peran = document.getElementById('ptPeran').value;
    const ket = document.getElementById('ptKet').value.trim();
    if (!nis) return;

    db.pihak_terlibat.push({
        id_pt: generateId('PT'),
        id_insiden: idInsiden,
        nis,
        peran,
        keterangan_peran: ket
    });

    if (peran === 'Korban') {
        const s = getSiswaByNis(nis);
        const inc = db.insiden.find(i => i.id_insiden === idInsiden);
        db.perlindungan_korban.unshift({
            id_pk: generateId('PK'),
            nis,
            id_korban_kode: generateVictimCodeFromSiswa(s),
            tanggal: inc ? inc.tanggal : getTodayISO(),
            jenis_kerentanan: inc ? inc.jenis_insiden : 'Perlindungan Korban Insiden',
            mekanisme: 'UU No. 35 Tahun 2014 tentang Perlindungan Anak — Konseling Pemulihan & Ruang Aman Asrama',
            pendampingan: 'Pendampingan psikososial intensif dan ruang aman berasrama.',
            status_perlindungan: 'Dalam Perlindungan Aktif'
        });
    }

    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast(peran === 'Korban' ? 'Pihak terlibat ditambahkan & otomatis disamarkan di Register Perlindungan Korban.' : 'Pihak terlibat ditambahkan.');
}

function deletePihakTerlibat(idPt) {
    db.pihak_terlibat = db.pihak_terlibat.filter(p => p.id_pt !== idPt);
    persistLocalDatabase();
    renderApp();
    showToast('Pihak terlibat dihapus.');
}

/* ----------------------------------------------------------------------------
   10. MODUL TINDAK LANJUT & MONITORING
   ---------------------------------------------------------------------------- */
function renderMonitoringModule() {
    const isGuruBK = currentRole === 'guru_bk';
    const list = (db.monitoring || []).filter(m => !m.rahasia || isGuruBK);
    return `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 print-section-head">
            <div>
                <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">Tindak Lanjut &amp; Monitoring Perkembangan</h3>
                <p class="text-xs text-slate-500 section-sub-tight">Pemantauan berkelanjutan perilaku, akademik, dan adaptasi peserta didik</p>
            </div>
            <div class="flex flex-wrap gap-1.5 no-print">
                <button type="button" onclick="openMonitoringModal()" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">+ Tambah Monitoring</button>
                <button type="button" onclick="downloadModuleExcelTemplate('monitoring')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                <button type="button" onclick="openModuleExcelModal('monitoring')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                <button type="button" onclick="openPrintOptionsModal(() => triggerPrintWithTitle('LAPORAN TINDAK LANJUT DAN MONITORING PESERTA DIDIK'))" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF</button>
                ${isGuruBK ? `
                    <button type="button" onclick="clearModuleData('monitoring', 'Tindak Lanjut & Monitoring')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
                ` : ''}
            </div>
        </div>

        <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left border-collapse text-xs">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th class="py-2 px-3">Tanggal</th>
                        <th class="py-2 px-3">Murid &amp; Kelas</th>
                        <th class="py-2 px-3">Aspek Monitoring</th>
                        <th class="py-2 px-3">Rencana Tindak Lanjut &amp; Perkembangan</th>
                        <th class="py-2 px-3">Progres &amp; Status</th>
                        <th class="py-2 px-3 text-right no-print">Aksi</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${list.length === 0 ? `<tr><td colspan="6" class="py-6 text-center text-slate-400">Belum ada catatan monitoring.</td></tr>` : list.map(m => `
                    <tr class="hover:bg-slate-50">
                        <td class="py-2 px-3 whitespace-nowrap">${escapeHtml(m.tanggal)}</td>
                        <td class="py-2 px-3 font-semibold">${escapeHtml(getSiswaDisplayLabel(m.nis, m.nama_snapshot, m.kelas_snapshot))}</td>
                        <td class="py-2 px-3 font-semibold">${escapeHtml(m.aspek_monitoring)}</td>
                        <td class="py-2 px-3"><strong>Tindak Lanjut:</strong> ${escapeHtml(m.tindak_lanjut)}<br><strong>Hasil:</strong> ${escapeHtml(m.perkembangan || '-')}</td>
                        <td class="py-2 px-3">${safeNumber(m.progres, 0)}% &mdash; <strong>${escapeHtml(m.status)}</strong></td>
                        <td class="py-2 px-3 text-right whitespace-nowrap no-print">
                            <button type="button" onclick="openMonitoringModal('${escapeJsStr(m.id_monitoring)}')" class="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold">Edit</button>
                            <button type="button" onclick="deleteMonitoring('${escapeJsStr(m.id_monitoring)}')" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold ml-1">Hapus</button>
                        </td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    </div>
    `;
}

function openMonitoringModal(idMon = null) {
    const m = idMon ? db.monitoring.find(item => item.id_monitoring === idMon) : null;
    const students = getSortedSiswa();
    if (students.length === 0) {
        showToast('Data Induk Murid masih kosong.', 'warning');
        return;
    }
    const initId = m ? m.nis : students[0].id_siswa;
    openModal(
        m ? 'Edit Tindak Lanjut & Monitoring' : 'Tambah Monitoring Baru',
        `
        <div class="space-y-3 text-xs">
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Pilih Murid</label>
                <select id="monSiswa" onchange="document.getElementById('monPreview').innerHTML = buildStudentCrossModulePreviewHTML(this.value)" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                    ${students.map(s => `<option value="${escapeAttr(s.id_siswa)}" ${s.id_siswa === initId ? 'selected' : ''}>${escapeHtml(s.kelas)} — ${escapeHtml(s.nama)}</option>`).join('')}
                </select>
                <div id="monPreview" class="mt-2">${buildStudentCrossModulePreviewHTML(initId)}</div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tanggal</label>
                    <input type="date" id="monTanggal" value="${escapeAttr(m ? m.tanggal : getTodayISO())}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Aspek Monitoring *</label>
                    <input type="text" id="monAspek" value="${escapeAttr(m ? m.aspek_monitoring : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Rencana Tindak Lanjut *</label>
                <textarea id="monTindak" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(m ? m.tindak_lanjut : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Catatan Perkembangan</label>
                <textarea id="monPerkembangan" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(m ? m.perkembangan : '')}</textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Progres (%)</label>
                    <input type="number" min="0" max="100" id="monProgres" value="${m ? safeNumber(m.progres, 50) : 50}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Status</label>
                    <select id="monStatus" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="Dalam Pemantauan" ${!m || m.status === 'Dalam Pemantauan' ? 'selected' : ''}>Dalam Pemantauan</option>
                        <option value="Perkembangan Baik" ${m && m.status === 'Perkembangan Baik' ? 'selected' : ''}>Perkembangan Baik</option>
                        <option value="Selesai / Mandiri" ${m && m.status === 'Selesai / Mandiri' ? 'selected' : ''}>Selesai / Mandiri</option>
                    </select>
                </div>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveMonitoring('${escapeJsStr(m ? m.id_monitoring : '')}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Monitoring</button>
        `
    );
}

function saveMonitoring(idMon) {
    const nis = document.getElementById('monSiswa').value;
    const aspek = document.getElementById('monAspek').value.trim();
    const tindak = document.getElementById('monTindak').value.trim();
    if (!nis || !aspek || !tindak) {
        showToast('Murid, aspek, dan tindak lanjut wajib diisi.', 'error');
        return;
    }
    const payload = {
        nis,
        tanggal: document.getElementById('monTanggal').value,
        aspek_monitoring: aspek,
        tindak_lanjut: tindak,
        perkembangan: document.getElementById('monPerkembangan').value.trim(),
        progres: Math.max(0, Math.min(100, safeNumber(document.getElementById('monProgres').value, 0))),
        status: document.getElementById('monStatus').value,
        rahasia: false
    };
    if (idMon) {
        const idx = db.monitoring.findIndex(item => item.id_monitoring === idMon);
        if (idx !== -1) db.monitoring[idx] = { ...db.monitoring[idx], ...payload };
    } else {
        db.monitoring.unshift({ id_monitoring: generateId('MON'), ...payload });
    }
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Data monitoring disimpan.');
}

function deleteMonitoring(idMon) {
    showConfirm('Hapus Monitoring', 'Hapus catatan monitoring ini?', () => {
        db.monitoring = db.monitoring.filter(m => m.id_monitoring !== idMon);
        persistLocalDatabase();
        renderApp();
        showToast('Monitoring dihapus.');
    });
}

/* ----------------------------------------------------------------------------
   11. MODUL REKAP LAYANAN HARIAN (GURU BK)
   ---------------------------------------------------------------------------- */
function renderLayananHarianModule() {
    const list = db.layanan_harian || [];
    return `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 print-section-head">
            <div>
                <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">Rekap Layanan Harian Bimbingan &amp; Konseling</h3>
                <p class="text-xs text-slate-500 section-sub-tight">Jurnal bimbingan klasikal, bimbingan kelompok, dan konsultasi harian</p>
            </div>
            <div class="flex flex-wrap gap-1.5 no-print">
                <button type="button" onclick="openLayananHarianModal()" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">+ Catat Layanan</button>
                <button type="button" onclick="downloadModuleExcelTemplate('layanan_harian')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                <button type="button" onclick="openModuleExcelModal('layanan_harian')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                <button type="button" onclick="openPrintOptionsModal(() => triggerPrintWithTitle('REKAPITULASI LAYANAN HARIAN BIMBINGAN DAN KONSELING'))" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF</button>
                <button type="button" onclick="clearModuleData('layanan_harian', 'Rekap Layanan Harian')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
            </div>
        </div>

        <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left border-collapse text-xs">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th class="py-2 px-3">Tanggal &amp; Waktu</th>
                        <th class="py-2 px-3">Jenis &amp; Bidang</th>
                        <th class="py-2 px-3">Sasaran</th>
                        <th class="py-2 px-3">Materi &amp; Hasil Evaluasi</th>
                        <th class="py-2 px-3 text-right no-print">Aksi</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${list.length === 0 ? `<tr><td colspan="5" class="py-6 text-center text-slate-400">Belum ada jurnal layanan harian.</td></tr>` : list.map(ly => `
                    <tr class="hover:bg-slate-50">
                        <td class="py-2 px-3 whitespace-nowrap"><strong>${escapeHtml(ly.tanggal)}</strong><br><span class="text-slate-500">${escapeHtml(ly.jam_mulai || '-')} - ${escapeHtml(ly.jam_selesai || '-')}</span></td>
                        <td class="py-2 px-3 font-semibold">${escapeHtml(ly.jenis_layanan)}<br><span class="text-slate-500">${escapeHtml(ly.bidang_layanan)}</span></td>
                        <td class="py-2 px-3">${escapeHtml(ly.sasaran || '-')}</td>
                        <td class="py-2 px-3"><strong>${escapeHtml(ly.materi)}</strong><br><span class="text-slate-600">${escapeHtml(ly.hasil_evaluasi || '-')}</span></td>
                        <td class="py-2 px-3 text-right whitespace-nowrap no-print">
                            <button type="button" onclick="openLayananHarianModal('${escapeJsStr(ly.id_layanan)}')" class="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold">Edit</button>
                            <button type="button" onclick="deleteLayananHarian('${escapeJsStr(ly.id_layanan)}')" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold ml-1">Hapus</button>
                        </td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    </div>
    `;
}

function openLayananHarianModal(idLyn = null) {
    const ly = idLyn ? db.layanan_harian.find(item => item.id_layanan === idLyn) : null;
    openModal(
        ly ? 'Edit Layanan Harian' : 'Catat Layanan Harian Baru',
        `
        <div class="space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tanggal</label>
                    <input type="date" id="lynTanggal" value="${escapeAttr(ly ? ly.tanggal : getTodayISO())}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Jam Mulai</label>
                    <input type="time" id="lynMulai" value="${escapeAttr(ly ? ly.jam_mulai : '08:00')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Jam Selesai</label>
                    <input type="time" id="lynSelesai" value="${escapeAttr(ly ? ly.jam_selesai : '09:30')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Jenis Layanan</label>
                    <input type="text" id="lynJenis" value="${escapeAttr(ly ? ly.jenis_layanan : 'Bimbingan Klasikal')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Bidang Layanan</label>
                    <input type="text" id="lynBidang" value="${escapeAttr(ly ? ly.bidang_layanan : 'Pribadi & Sosial')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Sasaran</label>
                    <input type="text" id="lynSasaran" value="${escapeAttr(ly ? ly.sasaran : '')}" placeholder="Misal: Kelas VII.1" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Topik / Materi Layanan *</label>
                <input type="text" id="lynMateri" value="${escapeAttr(ly ? ly.materi : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Hasil Evaluasi</label>
                <textarea id="lynHasil" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(ly ? ly.hasil_evaluasi : '')}</textarea>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveLayananHarian('${escapeJsStr(ly ? ly.id_layanan : '')}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Layanan</button>
        `
    );
}

function saveLayananHarian(idLyn) {
    const materi = document.getElementById('lynMateri').value.trim();
    if (!materi) {
        showToast('Materi layanan wajib diisi.', 'error');
        return;
    }
    const payload = {
        tanggal: document.getElementById('lynTanggal').value,
        jam_mulai: document.getElementById('lynMulai').value,
        jam_selesai: document.getElementById('lynSelesai').value,
        jenis_layanan: document.getElementById('lynJenis').value.trim(),
        bidang_layanan: document.getElementById('lynBidang').value.trim(),
        sasaran: document.getElementById('lynSasaran').value.trim(),
        materi,
        hasil_evaluasi: document.getElementById('lynHasil').value.trim()
    };
    if (idLyn) {
        const idx = db.layanan_harian.findIndex(item => item.id_layanan === idLyn);
        if (idx !== -1) db.layanan_harian[idx] = { ...db.layanan_harian[idx], ...payload };
    } else {
        db.layanan_harian.unshift({ id_layanan: generateId('LYN'), ...payload });
    }
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Layanan harian disimpan.');
}

function deleteLayananHarian(idLyn) {
    showConfirm('Hapus Layanan Harian', 'Hapus jurnal layanan ini?', () => {
        db.layanan_harian = db.layanan_harian.filter(item => item.id_layanan !== idLyn);
        persistLocalDatabase();
        renderApp();
        showToast('Layanan harian dihapus.');
    });
}

/* ----------------------------------------------------------------------------
   12. MODUL ASESMEN AKPD & IDENTIFIKASI KEBUTUHAN BELAJAR
   ---------------------------------------------------------------------------- */
function renderAkpdModule() {
    const list = db.akpd || [];
    const isGuruBK = currentRole === 'guru_bk';
    return `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 print-section-head">
            <div>
                <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">${isGuruBK ? 'Asesmen Kebutuhan Peserta Didik (AKPD)' : 'Identifikasi Kebutuhan Belajar Murid'}</h3>
                <p class="text-xs text-slate-500 section-sub-tight">Pemetaan profil pribadi, sosial, belajar, karier, serta rekomendasi strategi belajar (${list.length} entri)</p>
            </div>
            <div class="flex flex-wrap gap-1.5 no-print">
                <button type="button" onclick="openAkpdModal()" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">+ Input AKPD / Kebutuhan</button>
                <button type="button" onclick="downloadModuleExcelTemplate('akpd')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                <button type="button" onclick="openModuleExcelModal('akpd')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                <button type="button" onclick="openPrintOptionsModal(() => triggerPrintWithTitle('LAPORAN ASESMEN AKPD DAN KEBUTUHAN BELAJAR MURID'))" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF</button>
                ${isGuruBK ? `
                    <button type="button" onclick="clearModuleData('akpd', 'Asesmen AKPD')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
                ` : ''}
            </div>
        </div>

        <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left border-collapse text-xs">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th class="py-2 px-3">Murid &amp; Kelas</th>
                        <th class="py-2 px-3">Jenis Asesmen</th>
                        <th class="py-2 px-3">Skor (P / S / B / K)</th>
                        <th class="py-2 px-3">Kebutuhan &amp; Rekomendasi Belajar</th>
                        <th class="py-2 px-3 text-right no-print">Aksi</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${list.length === 0 ? `<tr><td colspan="5" class="py-6 text-center text-slate-400">Belum ada data asesmen AKPD.</td></tr>` : list.map(a => `
                    <tr class="hover:bg-slate-50">
                        <td class="py-2 px-3 font-semibold">${escapeHtml(getSiswaDisplayLabel(a.nis, a.nama_snapshot, a.kelas_snapshot))}</td>
                        <td class="py-2 px-3">${escapeHtml(a.jenis_asesmen)}</td>
                        <td class="py-2 px-3 whitespace-nowrap">P:${escapeHtml(a.skor_pribadi)} | S:${escapeHtml(a.skor_sosial)} | B:${escapeHtml(a.skor_belajar)} | K:${escapeHtml(a.skor_karier)}</td>
                        <td class="py-2 px-3"><strong>Kebutuhan:</strong> ${escapeHtml(a.kebutuhan_belajar)}<br><strong>Rekomendasi:</strong> ${escapeHtml(a.rekomendasi_belajar || '-')}</td>
                        <td class="py-2 px-3 text-right whitespace-nowrap no-print">
                            <button type="button" onclick="openAkpdModal('${escapeJsStr(a.id_akpd)}')" class="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold">Edit</button>
                            <button type="button" onclick="deleteAkpd('${escapeJsStr(a.id_akpd)}')" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold ml-1">Hapus</button>
                        </td>
                    </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>
    </div>
    `;
}

function openAkpdModal(idAkpd = null) {
    const a = idAkpd ? db.akpd.find(item => item.id_akpd === idAkpd) : null;
    const students = getSortedSiswa();
    if (students.length === 0) {
        showToast('Data Induk Murid masih kosong.', 'warning');
        return;
    }
    const initId = a ? a.nis : students[0].id_siswa;
    openModal(
        a ? 'Edit Asesmen AKPD' : 'Input Asesmen AKPD / Kebutuhan Belajar',
        `
        <div class="space-y-3 text-xs">
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Pilih Murid</label>
                <select id="akpdSiswa" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                    ${students.map(s => `<option value="${escapeAttr(s.id_siswa)}" ${s.id_siswa === initId ? 'selected' : ''}>${escapeHtml(s.kelas)} — ${escapeHtml(s.nama)}</option>`).join('')}
                </select>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Jenis / Periode Asesmen</label>
                <input type="text" id="akpdJenis" value="${escapeAttr(a ? a.jenis_asesmen : 'AKPD Semester Ganjil 2026/2027')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Skor Pribadi</label>
                    <input type="number" id="akpdP" value="${a ? safeNumber(a.skor_pribadi, 0) : 0}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Skor Sosial</label>
                    <input type="number" id="akpdS" value="${a ? safeNumber(a.skor_sosial, 0) : 0}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Skor Belajar</label>
                    <input type="number" id="akpdB" value="${a ? safeNumber(a.skor_belajar, 0) : 0}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Skor Karier</label>
                    <input type="number" id="akpdK" value="${a ? safeNumber(a.skor_karier, 0) : 0}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Identifikasi Kebutuhan Belajar *</label>
                <textarea id="akpdKebutuhan" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(a ? a.kebutuhan_belajar : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Rekomendasi Strategi Belajar</label>
                <textarea id="akpdRekom" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(a ? a.rekomendasi_belajar : '')}</textarea>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveAkpd('${escapeJsStr(a ? a.id_akpd : '')}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan AKPD</button>
        `
    );
}

function saveAkpd(idAkpd) {
    const nis = document.getElementById('akpdSiswa').value;
    const kebutuhan = document.getElementById('akpdKebutuhan').value.trim();
    if (!nis || !kebutuhan) {
        showToast('Murid dan kebutuhan belajar wajib diisi.', 'error');
        return;
    }
    const payload = {
        nis,
        jenis_asesmen: document.getElementById('akpdJenis').value.trim(),
        skor_pribadi: safeNumber(document.getElementById('akpdP').value, 0),
        skor_sosial: safeNumber(document.getElementById('akpdS').value, 0),
        skor_belajar: safeNumber(document.getElementById('akpdB').value, 0),
        skor_karier: safeNumber(document.getElementById('akpdK').value, 0),
        kebutuhan_belajar: kebutuhan,
        rekomendasi_belajar: document.getElementById('akpdRekom').value.trim()
    };
    if (idAkpd) {
        const idx = db.akpd.findIndex(item => item.id_akpd === idAkpd);
        if (idx !== -1) db.akpd[idx] = { ...db.akpd[idx], ...payload };
    } else {
        db.akpd.unshift({ id_akpd: generateId('AKPD'), ...payload });
    }
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Data asesmen AKPD disimpan.');
}

function deleteAkpd(idAkpd) {
    showConfirm('Hapus Data AKPD', 'Hapus data asesmen ini?', () => {
        db.akpd = db.akpd.filter(item => item.id_akpd !== idAkpd);
        persistLocalDatabase();
        renderApp();
        showToast('Data AKPD dihapus.');
    });
}

/* ----------------------------------------------------------------------------
   13. MODUL REKAP ABSENSI BULANAN (PDF: TANPA NIS & TANPA %, SISWA AKTIF)
   ---------------------------------------------------------------------------- */
function renderAbsensiModule() {
    const kelasList = getUniqueKelasList();
    const students = getSortedSiswa().filter(s =>
        (s.status_siswa || 'Aktif') === 'Aktif' &&
        (absenKelas === 'ALL' || s.kelas === absenKelas)
    );
    return `
    <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 print-section-head">
            <div>
                <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">Rekapitulasi Absensi Bulanan Murid</h3>
                <p class="text-xs text-slate-500 section-sub-tight">Daftar murid aktif ditarik langsung dari Data Induk (${students.length} murid)</p>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 no-print">
                <input type="month" value="${escapeAttr(absenMonth)}" onchange="absenMonth=this.value; renderApp()" class="px-2.5 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold">
                <select onchange="absenKelas=this.value; renderApp()" class="px-2.5 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold">
                    <option value="ALL">Semua Kelas</option>
                    ${kelasList.map(k => `<option value="${escapeAttr(k)}" ${absenKelas === k ? 'selected' : ''}>Kelas ${escapeHtml(k)}</option>`).join('')}
                </select>
                <button type="button" onclick="downloadModuleExcelTemplate('absensi')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                <button type="button" onclick="openModuleExcelModal('absensi')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                <button type="button" onclick="openPrintOptionsModal(() => printAbsensiPDF())" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF Absensi</button>
                ${currentRole === 'guru_bk' ? `
                    <button type="button" onclick="clearModuleData('absensi', 'Rekap Absensi Bulanan')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
                ` : ''}
            </div>
        </div>

        <div class="overflow-x-auto border border-slate-200 rounded-xl">
            <table class="w-full text-left border-collapse text-xs">
                <thead>
                    <tr class="bg-slate-50 border-b border-slate-200 text-slate-600">
                        <th class="py-2 px-3">No</th>
                        <th class="py-2 px-3">Nama Murid</th>
                        <th class="py-2 px-3">JK</th>
                        <th class="py-2 px-3">Kelas</th>
                        <th class="py-2 px-3">Hadir (Hari)</th>
                        <th class="py-2 px-3">Sakit</th>
                        <th class="py-2 px-3">Izin</th>
                        <th class="py-2 px-3">Alpa</th>
                        <th class="py-2 px-3">Keterangan</th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                    ${students.length === 0 ? `<tr><td colspan="9" class="py-6 text-center text-slate-400">Belum ada murid aktif pada kelas ini.</td></tr>` : students.map((s, idx) => {
                        const rec = (db.absensi_bulanan || []).find(r => r.nis === s.id_siswa && r.bulan === absenMonth) || {
                            hadir: 22, sakit: 0, izin: 0, alpa: 0, keterangan: ''
                        };
                        return `
                        <tr class="hover:bg-slate-50">
                            <td class="py-2 px-3">${idx + 1}</td>
                            <td class="py-2 px-3 font-semibold">${escapeHtml(s.nama)}</td>
                            <td class="py-2 px-3">${escapeHtml(s.jk || '-')}</td>
                            <td class="py-2 px-3 whitespace-nowrap">${escapeHtml(s.kelas)}</td>
                            <td class="py-2 px-3"><input type="number" min="0" value="${safeNumber(rec.hadir, 22)}" onchange="updateAbsensiCell('${escapeJsStr(s.id_siswa)}', 'hadir', this.value)" class="w-16 px-2 py-1 border border-slate-300 rounded-lg text-center"></td>
                            <td class="py-2 px-3"><input type="number" min="0" value="${safeNumber(rec.sakit, 0)}" onchange="updateAbsensiCell('${escapeJsStr(s.id_siswa)}', 'sakit', this.value)" class="w-14 px-2 py-1 border border-slate-300 rounded-lg text-center"></td>
                            <td class="py-2 px-3"><input type="number" min="0" value="${safeNumber(rec.izin, 0)}" onchange="updateAbsensiCell('${escapeJsStr(s.id_siswa)}', 'izin', this.value)" class="w-14 px-2 py-1 border border-slate-300 rounded-lg text-center"></td>
                            <td class="py-2 px-3"><input type="number" min="0" value="${safeNumber(rec.alpa, 0)}" onchange="updateAbsensiCell('${escapeJsStr(s.id_siswa)}', 'alpa', this.value)" class="w-14 px-2 py-1 border border-slate-300 rounded-lg text-center"></td>
                            <td class="py-2 px-3"><input type="text" value="${escapeAttr(rec.keterangan || '')}" onchange="updateAbsensiCell('${escapeJsStr(s.id_siswa)}', 'keterangan', this.value)" placeholder="Catatan..." class="w-full min-w-[120px] px-2 py-1 border border-slate-300 rounded-lg"></td>
                        </tr>
                        `;
                    }).join('')}
                </tbody>
            </table>
        </div>
    </div>
    `;
}

function updateAbsensiCell(idSiswa, field, val) {
    let rec = (db.absensi_bulanan || []).find(r => r.nis === idSiswa && r.bulan === absenMonth);
    if (!rec) {
        rec = { id_absen: generateId('ABS'), nis: idSiswa, bulan: absenMonth, hadir: 22, sakit: 0, izin: 0, alpa: 0, keterangan: '' };
        db.absensi_bulanan.push(rec);
    }
    rec[field] = field === 'keterangan' ? String(val || '').trim() : Math.max(0, safeNumber(val, 0));
    persistLocalDatabase();
}

function printAbsensiPDF() {
    // Sesuai instruksi: tanpa kolom NIS & tanpa simbol %, khusus siswa Aktif
    const students = getSortedSiswa().filter(s =>
        (s.status_siswa || 'Aktif') === 'Aktif' &&
        (absenKelas === 'ALL' || s.kelas === absenKelas)
    );
    const html = `
    <div style="margin: 2px 0 4px 0; font-size: 9pt;">Bulan Rekapitulasi: <strong>${escapeHtml(absenMonth)}</strong> | Kelas: <strong>${escapeHtml(absenKelas === 'ALL' ? 'Semua Kelas' : absenKelas)}</strong> | Jumlah Murid Aktif: <strong>${students.length}</strong></div>
    <table>
        <thead>
            <tr>
                <th style="width:28px; text-align:center;">No</th>
                <th>Nama Peserta Didik</th>
                <th style="width:45px; text-align:center;">JK</th>
                <th style="width:60px; text-align:center;">Kelas</th>
                <th style="width:55px; text-align:center;">Hadir</th>
                <th style="width:40px; text-align:center;">S</th>
                <th style="width:40px; text-align:center;">I</th>
                <th style="width:40px; text-align:center;">A</th>
                <th>Keterangan</th>
            </tr>
        </thead>
        <tbody>
            ${students.map((s, idx) => {
                const rec = (db.absensi_bulanan || []).find(r => r.nis === s.id_siswa && r.bulan === absenMonth) || { hadir: 22, sakit: 0, izin: 0, alpa: 0, keterangan: '-' };
                return `
                <tr>
                    <td style="text-align:center;">${idx + 1}</td>
                    <td style="font-weight:600;">${escapeHtml(s.nama)}</td>
                    <td style="text-align:center;">${escapeHtml(s.jk || '-')}</td>
                    <td style="text-align:center;">${escapeHtml(s.kelas)}</td>
                    <td style="text-align:center;">${safeNumber(rec.hadir, 22)}</td>
                    <td style="text-align:center;">${safeNumber(rec.sakit, 0)}</td>
                    <td style="text-align:center;">${safeNumber(rec.izin, 0)}</td>
                    <td style="text-align:center;">${safeNumber(rec.alpa, 0)}</td>
                    <td>${escapeHtml(rec.keterangan || '-')}</td>
                </tr>
                `;
            }).join('')}
        </tbody>
    </table>
    `;
    triggerCustomPDFPrint('REKAPITULASI ABSENSI BULANAN PESERTA DIDIK', html);
}

/* ----------------------------------------------------------------------------
   14. MODUL CATATAN PERILAKU MURID
   ---------------------------------------------------------------------------- */
function openPerilakuModal(idSiswa) {
    const s = getSiswaByNis(idSiswa);
    if (!s) return;
    openModal(
        `Tambah Catatan Perilaku — ${s.nama}`,
        `
        <div class="space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tanggal</label>
                    <input type="date" id="prlTanggal" value="${escapeAttr(getTodayISO())}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Kategori Perilaku</label>
                    <select id="prlJenis" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="Positif">Perilaku Positif / Prestasi Karakter</option>
                        <option value="Pembinaan">Perlu Pembinaan Kedisiplinan</option>
                    </select>
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Uraian Observasi Perilaku *</label>
                <textarea id="prlUraian" rows="3" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none"></textarea>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="savePerilaku('${escapeJsStr(s.id_siswa)}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Catatan</button>
        `
    );
}

function savePerilaku(idSiswa) {
    const uraian = document.getElementById('prlUraian').value.trim();
    if (!uraian) {
        showToast('Uraian perilaku wajib diisi.', 'error');
        return;
    }
    db.perilaku.unshift({
        id_perilaku: generateId('PRL'),
        nis: idSiswa,
        tanggal: document.getElementById('prlTanggal').value,
        jenis: document.getElementById('prlJenis').value,
        uraian
    });
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Catatan perilaku murid disimpan.');
}

function deletePerilaku(id) {
    showConfirm('Hapus Catatan Perilaku', 'Hapus catatan perilaku murid ini?', () => {
        db.perilaku = db.perilaku.filter(p => p.id_perilaku !== id);
        persistLocalDatabase();
        renderApp();
        showToast('Catatan perilaku dihapus.');
    });
}

/* ----------------------------------------------------------------------------
   15. MODUL RAPOR BK (DETEKSI OTOMATIS SKALA AKPD 0-25 vs 0-100)
   ---------------------------------------------------------------------------- */
function detectAkpdIsProblemCountScale(akpdList) {
    if (!Array.isArray(akpdList) || akpdList.length === 0) return false;
    let maxVal = 0;
    akpdList.forEach(a => {
        maxVal = Math.max(
            maxVal,
            safeNumber(a.skor_pribadi, 0),
            safeNumber(a.skor_sosial, 0),
            safeNumber(a.skor_belajar, 0),
            safeNumber(a.skor_karier, 0)
        );
    });
    return maxVal > 0 && maxVal <= 25;
}

function formatAkpdPredikat(skor, isProblemScale) {
    if (skor === null || skor === undefined || skor === '') return 'Baik';
    const n = safeNumber(skor, NaN);
    if (!isFinite(n)) return 'Baik';

    if (isProblemScale) {
        // Skala jumlah butir masalah AKPD: makin kecil = makin baik!
        if (n <= 2) return `Sangat Baik (${n} butir kebutuhan)`;
        if (n <= 5) return `Baik (${n} butir kebutuhan)`;
        if (n <= 9) return `Cukup / Perlu Pendampingan (${n} butir)`;
        return `Perlu Perhatian Intensif (${n} butir)`;
    }
    // Skala capaian 0 - 100
    if (n === 0) return 'Baik (82)';
    if (n >= 88) return `Sangat Baik (${n})`;
    if (n >= 75) return `Baik (${n})`;
    return `Cukup (${n})`;
}

function buildAutoRaporDataFromDb(s) {
    const akpdList = db.akpd.filter(a => a.nis === s.id_siswa || (s.nis && a.nis === s.nis));
    const latestAkpd = akpdList[0] || null;
    const isProblemScale = detectAkpdIsProblemCountScale(db.akpd);

    const konselingList = db.konseling.filter(k => k.nis === s.id_siswa || (s.nis && k.nis === s.nis));
    const monitoringList = db.monitoring.filter(m => m.nis === s.id_siswa || (s.nis && m.nis === s.nis));
    const perilakuList = (db.perilaku || []).filter(p => p.nis === s.id_siswa || (s.nis && p.nis === s.nis));
    const insidenList = db.pihak_terlibat
        .filter(pt => pt.nis === s.id_siswa || (s.nis && pt.nis === s.nis))
        .map(pt => ({ pt, inc: db.insiden.find(i => i.id_insiden === pt.id_insiden) }))
        .filter(item => item.inc);

    const kelasStr = (s.kelas || '').toLowerCase();
    const layananTerkait = (db.layanan_harian || []).filter(ly =>
        (ly.sasaran || '').toLowerCase().includes(s.nama.toLowerCase()) ||
        (kelasStr && (ly.sasaran || '').toLowerCase().includes(kelasStr)) ||
        (ly.sasaran || '').toLowerCase().includes('semua')
    );

    const profilPotensi = [
        s.minat_bakat ? `Minat & Bakat: ${s.minat_bakat}.` : '',
        s.cita_cita ? `Cita-cita: ${s.cita_cita}.` : '',
        s.harapan ? `Harapan: ${s.harapan}.` : ''
    ].filter(Boolean).join(' ') || 'Memiliki potensi berkembang yang baik sesuai minat dan bakat yang dimiliki.';

    const positifItems = perilakuList.filter(p => p.jenis === 'Positif').map(p => p.uraian);
    const pembinaanItems = perilakuList.filter(p => p.jenis !== 'Positif').map(p => p.uraian);
    const monBaik = monitoringList.map(m => m.perkembangan).filter(Boolean);
    const monTindak = monitoringList.map(m => `${m.aspek_monitoring}: ${m.tindak_lanjut}`).filter(Boolean);
    const hasilKonseling = konselingList.map(k => k.hasil_konseling || k.topik_masalah).filter(Boolean);

    return {
        semester: 'Ganjil',
        tahun_ajaran: '2026/2027',
        kondisi_riil_keluarga_rapor: formatKondisiRiilDisplay(s, true),
        profil_potensi: profilPotensi,
        nilai_pribadi: formatAkpdPredikat(latestAkpd?.skor_pribadi, isProblemScale),
        desc_pribadi: latestAkpd
            ? `Berdasarkan pemetaan AKPD bidang pribadi${latestAkpd.kebutuhan_belajar && latestAkpd.kebutuhan_belajar !== '-' ? `, dengan fokus kebutuhan: ${latestAkpd.kebutuhan_belajar}` : ''}.`
            : 'Mampu mengenali potensi diri dan menunjukkan sikap positif dalam keseharian.',
        nilai_sosial: formatAkpdPredikat(latestAkpd?.skor_sosial, isProblemScale),
        desc_sosial: insidenList.length === 0
            ? 'Mampu menjalin interaksi harmonis dengan teman sebaya maupun pembina di sekolah dan asrama.'
            : `Terlibat dalam ${insidenList.length} catatan dinamika sosial dan telah mendapatkan pendampingan mediasi.`,
        nilai_belajar: formatAkpdPredikat(latestAkpd?.skor_belajar, isProblemScale),
        desc_belajar: latestAkpd?.rekomendasi_belajar || 'Menunjukkan semangat belajar yang baik dan mengikuti kegiatan pembelajaran secara tertib.',
        nilai_karier: formatAkpdPredikat(latestAkpd?.skor_karier, isProblemScale),
        desc_karier: s.cita_cita
            ? `Memiliki orientasi cita-cita sebagai ${s.cita_cita} dengan minat pada ${s.minat_bakat || 'pengembangan keterampilan'}.`
            : 'Mulai mengenali minat dan arah perencanaan studi lanjut.',
        kedisiplinan_kemandirian: monBaik.length > 0
            ? monBaik.join('; ')
            : 'Mengikuti tata tertib sekolah dan kegiatan pembinaan kemandirian di asrama dengan baik.',
        pengelolaan_emosi: hasilKonseling.length > 0
            ? `Berdasarkan layanan konseling: ${hasilKonseling.join('; ')}.`
            : 'Mampu mengelola emosi dan menyampaikan perasaan secara konstruktif.',
        interaksi_adaptasi: `Beradaptasi dengan lingkungan belajar kelas ${s.kelas} di bawah bimbingan Wali Kelas ${s.wali_kelas || '-'} dan Wali Asuh ${s.wali_asuh || '-'}.`,
        rekap_keikutsertaan: `Mengikuti ${layananTerkait.length} layanan klasikal/kelompok, ${konselingList.length} sesi konseling, dan ${akpdList.length} pemetaan AKPD.`,
        catatan_positif: positifItems.length > 0
            ? positifItems.join('; ')
            : (monBaik[0] || 'Menunjukkan sikap sopan, kooperatif, dan semangat belajar yang konsisten.'),
        aspek_ditingkatkan: pembinaanItems.length > 0
            ? pembinaanItems.join('; ')
            : (latestAkpd?.kebutuhan_belajar || 'Konsistensi manajemen waktu belajar mandiri dan kepercayaan diri.'),
        rekomendasi_bk: latestAkpd?.rekomendasi_belajar
            || 'Melanjutkan pendampingan penguatan potensi minat-bakat serta pembiasaan disiplin belajar mandiri.',
        rencana_tindak_lanjut: monTindak.length > 0
            ? monTindak.join('; ')
            : 'Kolaborasi berkala antara Guru BK, Wali Kelas, dan Wali Asuh dalam memantau perkembangan akademik dan asrama.',
        refleksi_siswa: s.harapan
            ? `Saya berharap dapat mewujudkan cita-cita (${s.cita_cita || '-'}) dan ${s.harapan}.`
            : 'Saya berkomitmen untuk terus belajar lebih tekun dan menjaga sikap positif.',
        target_semester_berikut: 'Meningkatkan kemandirian belajar, keaktifan positif di kelas maupun asrama, serta pencapaian kompetensi sesuai bakat.'
    };
}

function updateRaporSearchQuery(val) {
    raporSearchQuery = val;
    const pos = document.getElementById('raporStudentSearchInput')?.selectionStart ?? val.length;
    const q = val.trim().toLowerCase();
    const students = getSortedSiswa();
    const filtered = students.filter(st =>
        !q ||
        (st.nama || '').toLowerCase().includes(q) ||
        (st.kelas || '').toLowerCase().includes(q) ||
        (st.nis || '').toLowerCase().includes(q) ||
        (st.nisn || '').toLowerCase().includes(q)
    );
    if (filtered.length > 0 && !filtered.some(st => st.id_siswa === selectedRaporSiswaId)) {
        selectedRaporSiswaId = filtered[0].id_siswa;
    }
    renderApp();
    const inp = document.getElementById('raporStudentSearchInput');
    if (inp) {
        inp.focus();
        try { inp.setSelectionRange(pos, pos); } catch (e) {}
    }
}

function pullAndSyncRaporBK(idSiswa, openEditorAfter = false) {
    const s = getSiswaByNis(idSiswa);
    if (!s) return;
    const autoData = buildAutoRaporDataFromDb(s);
    const idx = (db.rapor_bk || []).findIndex(r => r.nis === idSiswa);
    if (idx !== -1) {
        db.rapor_bk[idx] = { ...db.rapor_bk[idx], ...autoData };
    } else {
        db.rapor_bk.push({ id_rapor: generateId('RPR'), nis: idSiswa, ...autoData });
    }
    persistLocalDatabase();
    renderApp();
    showToast(`Data ${s.nama} berhasil ditarik ke Rapor BK dan siap diedit.`);
    if (openEditorAfter) openRaporBKModal(idSiswa);
}

function pullAllStudentsToRaporBK() {
    const students = getSortedSiswa();
    if (students.length === 0) {
        showToast('Belum ada data murid pada Data Induk.', 'error');
        return;
    }
    openModal(
        'Tarik Semua Murid ke Rapor BK',
        `
        <div class="space-y-2.5 text-xs">
            <p class="text-slate-700">Ditemukan <strong>${students.length}</strong> murid di Data Induk (${db.rapor_bk.length} sudah memiliki Rapor BK).</p>
            <p class="text-slate-600">Pilih mode penarikan data agar hasil editan manual Guru BK tetap aman:</p>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="executePullAllRaporBK(false)" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Isi yang Belum Ada Saja</button>
        <button type="button" onclick="executePullAllRaporBK(true)" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold">Timpa &amp; Segarkan Semua</button>
        `
    );
}

function executePullAllRaporBK(overwriteExisting) {
    closeModal();
    const students = getSortedSiswa();
    let count = 0;
    students.forEach((s) => {
        const idx = (db.rapor_bk || []).findIndex(r => r.nis === s.id_siswa);
        if (idx !== -1 && !overwriteExisting) return;
        const autoData = buildAutoRaporDataFromDb(s);
        if (idx !== -1) {
            db.rapor_bk[idx] = { ...db.rapor_bk[idx], ...autoData };
        } else {
            db.rapor_bk.push({ id_rapor: generateId('RPR'), nis: s.id_siswa, ...autoData });
        }
        count++;
    });
    persistLocalDatabase();
    renderApp();
    showToast(`${count} Rapor BK murid berhasil ${overwriteExisting ? 'diperbarui' : 'ditambahkan'}.`);
}

function renderRaporBKModule() {
    const allStudents = getSortedSiswa();
    if (allStudents.length === 0) {
        return `<div class="bg-white p-6 rounded-2xl border border-slate-200 text-center text-xs text-slate-400">Belum ada data murid pada Data Induk.</div>`;
    }
    const q = raporSearchQuery.trim().toLowerCase();
    const filteredStudents = allStudents.filter(st =>
        !q ||
        (st.nama || '').toLowerCase().includes(q) ||
        (st.kelas || '').toLowerCase().includes(q) ||
        (st.nis || '').toLowerCase().includes(q) ||
        (st.nisn || '').toLowerCase().includes(q)
    );
    const dropdownStudents = filteredStudents.length > 0 ? filteredStudents : allStudents;

    if (!selectedRaporSiswaId || !dropdownStudents.some(st => st.id_siswa === selectedRaporSiswaId)) {
        selectedRaporSiswaId = dropdownStudents[0].id_siswa;
    }
    const s = getSiswaByNis(selectedRaporSiswaId);
    const rapor = (db.rapor_bk || []).find(r => r.nis === s.id_siswa);

    return `
    <div class="space-y-3">
        <div class="bg-white rounded-2xl border border-slate-200 p-3.5 sm:p-4 shadow-sm space-y-2.5 no-print">
            <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
                <div class="flex flex-col sm:flex-row sm:items-center gap-2 flex-1">
                    <input type="text" id="raporStudentSearchInput" value="${escapeAttr(raporSearchQuery)}" oninput="updateRaporSearchQuery(this.value)" placeholder="Cari nama murid, kelas, atau NISN..." class="w-full sm:w-56 px-3 py-1.5 border border-slate-300 rounded-xl text-xs outline-none focus:border-indigo-600">
                    <select onchange="selectedRaporSiswaId=this.value; renderApp()" class="w-full sm:w-72 px-3 py-1.5 border border-slate-300 rounded-xl text-xs font-semibold outline-none">
                        ${dropdownStudents.map(st => {
                            const hasRapor = (db.rapor_bk || []).some(r => r.nis === st.id_siswa);
                            return `<option value="${escapeAttr(st.id_siswa)}" ${st.id_siswa === s.id_siswa ? 'selected' : ''}>${escapeHtml(st.kelas)} — ${escapeHtml(st.nama)} (${escapeHtml(st.nisn || st.nis || '-')}) ${hasRapor ? '✓' : ''}</option>`;
                        }).join('')}
                    </select>
                    ${q ? `<span class="text-[11px] text-indigo-700 font-semibold">${filteredStudents.length} murid ditemukan</span>` : ''}
                </div>
                <div class="flex flex-wrap gap-1.5">
                    <button type="button" onclick="pullAndSyncRaporBK('${escapeJsStr(s.id_siswa)}', false)" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Tarik Data Murid Ini</button>
                    <button type="button" onclick="pullAllStudentsToRaporBK()" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Tarik Semua Murid</button>
                    <button type="button" onclick="downloadModuleExcelTemplate('rapor_bk')" class="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                    <button type="button" onclick="openModuleExcelModal('rapor_bk')" class="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                    <button type="button" onclick="openRaporBKModal('${escapeJsStr(s.id_siswa)}')" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">
                        ${rapor ? 'Edit Rapor BK' : '+ Buat Rapor BK'}
                    </button>
                    ${rapor ? `
                        <button type="button" onclick="openPrintOptionsModal(() => printRaporBKPDF('${escapeJsStr(s.id_siswa)}'))" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF Rapor BK</button>
                        <button type="button" onclick="deleteRaporBK('${escapeJsStr(rapor.id_rapor)}')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Rapor Ini</button>
                    ` : ''}
                    <button type="button" onclick="clearModuleData('rapor_bk', 'Rapor BK')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
                </div>
            </div>
        </div>

        ${!rapor ? `
            <div class="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2.5">
                <p class="font-semibold text-sm text-slate-800">Rapor Bimbingan dan Konseling untuk ${escapeHtml(s.nama)} (${escapeHtml(s.kelas)}) belum diisi.</p>
                <p class="text-xs text-slate-500">Klik <strong>"Tarik Data Murid Ini"</strong> untuk mengisi otomatis dari Data Induk, AKPD, Konseling, Monitoring &amp; Perilaku, lalu edit sesuai kebutuhan.</p>
                <div class="pt-1 flex justify-center gap-2">
                    <button type="button" onclick="pullAndSyncRaporBK('${escapeJsStr(s.id_siswa)}', true)" class="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Tarik Data Otomatis &amp; Edit Rapor</button>
                </div>
            </div>
        ` : `
            <div class="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 text-xs">
                <div class="border-b border-slate-200 pb-2.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                        <h4 class="font-display font-bold text-base text-slate-900 section-heading-tight">LAPORAN CAPAIAN LAYANAN BIMBINGAN DAN KONSELING (RAPOR BK)</h4>
                        <p class="text-slate-600 section-sub-tight">Peserta Didik: <strong>${escapeHtml(s.nama)}</strong> &bull; Kelas: <strong>${escapeHtml(s.kelas)}</strong> &bull; NIS/NISN: <strong>${escapeHtml(s.nis || '-')} / ${escapeHtml(s.nisn || '-')}</strong> &bull; Semester <strong>${escapeHtml(rapor.semester)}</strong> TA <strong>${escapeHtml(rapor.tahun_ajaran)}</strong></p>
                        <p class="text-slate-600 mt-0.5">Kondisi Riil Keluarga: <strong>${escapeHtml(rapor.kondisi_riil_keluarga_rapor || formatKondisiRiilDisplay(s, true))}</strong></p>
                    </div>
                    <button type="button" onclick="openRaporBKModal('${escapeJsStr(s.id_siswa)}')" class="self-start px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold no-print">Edit Isi Rapor BK</button>
                </div>

                <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p class="font-semibold text-slate-900">1. Profil dan Potensi Diri Peserta Didik</p>
                    <p class="mt-1 text-slate-700">${escapeHtml(rapor.profil_potensi || '-')}</p>
                </div>

                <div>
                    <p class="font-semibold text-slate-900 mb-1.5">2. Penilaian Perkembangan dalam Empat Bidang Layanan BK</p>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div class="p-3 rounded-xl border border-slate-200">
                            <p class="font-semibold text-indigo-800">Bidang Pribadi &mdash; ${escapeHtml(rapor.nilai_pribadi || '-')}</p>
                            <p class="text-slate-600 mt-0.5">${escapeHtml(rapor.desc_pribadi || '-')}</p>
                        </div>
                        <div class="p-3 rounded-xl border border-slate-200">
                            <p class="font-semibold text-emerald-800">Bidang Sosial &mdash; ${escapeHtml(rapor.nilai_sosial || '-')}</p>
                            <p class="text-slate-600 mt-0.5">${escapeHtml(rapor.desc_sosial || '-')}</p>
                        </div>
                        <div class="p-3 rounded-xl border border-slate-200">
                            <p class="font-semibold text-amber-800">Bidang Belajar &mdash; ${escapeHtml(rapor.nilai_belajar || '-')}</p>
                            <p class="text-slate-600 mt-0.5">${escapeHtml(rapor.desc_belajar || '-')}</p>
                        </div>
                        <div class="p-3 rounded-xl border border-slate-200">
                            <p class="font-semibold text-purple-800">Bidang Karier &mdash; ${escapeHtml(rapor.nilai_karier || '-')}</p>
                            <p class="text-slate-600 mt-0.5">${escapeHtml(rapor.desc_karier || '-')}</p>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <p class="font-semibold text-slate-900">3. Kedisiplinan &amp; Kemandirian</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.kedisiplinan_kemandirian || '-')}</p>
                    </div>
                    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <p class="font-semibold text-slate-900">4. Kemampuan Mengelola Emosi</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.pengelolaan_emosi || '-')}</p>
                    </div>
                    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <p class="font-semibold text-slate-900">5. Interaksi &amp; Adaptasi</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.interaksi_adaptasi || '-')}</p>
                    </div>
                </div>

                <div class="p-3 rounded-xl border border-slate-200">
                    <p class="font-semibold text-slate-900">6. Rekapitulasi Keikutsertaan dalam Layanan BK</p>
                    <p class="mt-1 text-slate-700">${escapeHtml(rapor.rekap_keikutsertaan || '-')}</p>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                        <p class="font-semibold text-emerald-900">7. Catatan Perkembangan Positif</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.catatan_positif || '-')}</p>
                    </div>
                    <div class="p-3 rounded-xl bg-amber-50 border border-amber-200">
                        <p class="font-semibold text-amber-900">8. Aspek yang Perlu Ditingkatkan</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.aspek_ditingkatkan || '-')}</p>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div class="p-3 rounded-xl border border-slate-200">
                        <p class="font-semibold text-slate-900">9. Rekomendasi Guru BK</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.rekomendasi_bk || '-')}</p>
                    </div>
                    <div class="p-3 rounded-xl border border-slate-200">
                        <p class="font-semibold text-slate-900">10. Rencana Tindak Lanjut</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.rencana_tindak_lanjut || '-')}</p>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div class="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                        <p class="font-semibold text-indigo-900">11. Refleksi Diri Peserta Didik</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.refleksi_siswa || '-')}</p>
                    </div>
                    <div class="p-3 rounded-xl bg-purple-50 border border-purple-200">
                        <p class="font-semibold text-purple-900">12. Target Perkembangan Semester Berikutnya</p>
                        <p class="mt-1 text-slate-700">${escapeHtml(rapor.target_semester_berikut || '-')}</p>
                    </div>
                </div>
            </div>
        `}
    </div>
    `;
}

function openRaporBKModal(idSiswa) {
    const s = getSiswaByNis(idSiswa);
    if (!s) return;
    const existing = (db.rapor_bk || []).find(item => item.nis === s.id_siswa);
    const r = existing || buildAutoRaporDataFromDb(s);
    openModal(
        `${existing ? 'Edit' : 'Buat (Data Ditarik Otomatis)'} Rapor BK — ${s.nama} (${s.kelas})`,
        `
        <div class="space-y-3 text-xs">
            <div class="p-2.5 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 flex flex-wrap items-center justify-between gap-2">
                <span>Data otomatis diambil dari Data Induk, AKPD, Konseling, Monitoring &amp; Catatan Perilaku murid.</span>
                <button type="button" onclick="closeModal(); pullAndSyncRaporBK('${escapeJsStr(s.id_siswa)}', true)" class="px-2.5 py-1 rounded-lg bg-teal-700 text-white font-semibold text-[11px]">Segarkan dari Database</button>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Semester</label>
                    <select id="rprSemester" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="Ganjil" ${!r || r.semester === 'Ganjil' ? 'selected' : ''}>Ganjil</option>
                        <option value="Genap" ${r && r.semester === 'Genap' ? 'selected' : ''}>Genap</option>
                    </select>
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tahun Ajaran</label>
                    <input type="text" id="rprTahun" value="${escapeAttr(r ? r.tahun_ajaran : '2026/2027')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Kondisi Riil Keluarga (Otomatis dari Data Induk, Dapat Diedit)</label>
                <input type="text" id="rprKondisiKeluarga" value="${escapeAttr(r && r.kondisi_riil_keluarga_rapor ? r.kondisi_riil_keluarga_rapor : formatKondisiRiilDisplay(s, true))}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">1. Profil dan Potensi Diri Peserta Didik</label>
                <textarea id="rprProfil" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.profil_potensi || '') : (s.minat_bakat || ''))}</textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div class="p-2.5 rounded-xl border border-slate-200 space-y-1">
                    <label class="font-semibold text-indigo-800 block">2a. Bidang Pribadi</label>
                    <input type="text" id="rprNilP" value="${escapeAttr(r ? (r.nilai_pribadi || '') : 'Baik')}" class="w-full px-2.5 py-1 border rounded-lg">
                    <textarea id="rprDescP" rows="2" class="w-full px-2.5 py-1 border rounded-lg">${escapeHtml(r ? (r.desc_pribadi || '') : '')}</textarea>
                </div>
                <div class="p-2.5 rounded-xl border border-slate-200 space-y-1">
                    <label class="font-semibold text-emerald-800 block">2b. Bidang Sosial</label>
                    <input type="text" id="rprNilS" value="${escapeAttr(r ? (r.nilai_sosial || '') : 'Baik')}" class="w-full px-2.5 py-1 border rounded-lg">
                    <textarea id="rprDescS" rows="2" class="w-full px-2.5 py-1 border rounded-lg">${escapeHtml(r ? (r.desc_sosial || '') : '')}</textarea>
                </div>
                <div class="p-2.5 rounded-xl border border-slate-200 space-y-1">
                    <label class="font-semibold text-amber-800 block">2c. Bidang Belajar</label>
                    <input type="text" id="rprNilB" value="${escapeAttr(r ? (r.nilai_belajar || '') : 'Baik')}" class="w-full px-2.5 py-1 border rounded-lg">
                    <textarea id="rprDescB" rows="2" class="w-full px-2.5 py-1 border rounded-lg">${escapeHtml(r ? (r.desc_belajar || '') : '')}</textarea>
                </div>
                <div class="p-2.5 rounded-xl border border-slate-200 space-y-1">
                    <label class="font-semibold text-purple-800 block">2d. Bidang Karier</label>
                    <input type="text" id="rprNilK" value="${escapeAttr(r ? (r.nilai_karier || '') : 'Baik')}" class="w-full px-2.5 py-1 border rounded-lg">
                    <textarea id="rprDescK" rows="2" class="w-full px-2.5 py-1 border rounded-lg">${escapeHtml(r ? (r.desc_karier || '') : '')}</textarea>
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">3. Kedisiplinan dan Kemandirian di Sekolah maupun Asrama</label>
                <textarea id="rprDisiplin" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.kedisiplinan_kemandirian || '') : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">4. Kemampuan Mengelola Emosi</label>
                <textarea id="rprEmosi" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.pengelolaan_emosi || '') : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">5. Kemampuan Berinteraksi dan Beradaptasi</label>
                <textarea id="rprAdaptasi" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.interaksi_adaptasi || '') : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">6. Rekapitulasi Keikutsertaan dalam Layanan BK</label>
                <textarea id="rprRekapLayanan" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.rekap_keikutsertaan || '') : '')}</textarea>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">7. Catatan Perkembangan Positif</label>
                    <textarea id="rprPositif" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.catatan_positif || '') : '')}</textarea>
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">8. Aspek yang Perlu Ditingkatkan</label>
                    <textarea id="rprTingkatkan" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.aspek_ditingkatkan || '') : '')}</textarea>
                </div>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">9. Rekomendasi Guru BK</label>
                    <textarea id="rprRekomendasi" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.rekomendasi_bk || '') : '')}</textarea>
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">10. Rencana Tindak Lanjut</label>
                    <textarea id="rprTindakLanjut" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.rencana_tindak_lanjut || '') : '')}</textarea>
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">11. Refleksi Diri Peserta Didik</label>
                <textarea id="rprRefleksi" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.refleksi_siswa || '') : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">12. Target Perkembangan Semester Berikutnya</label>
                <textarea id="rprTarget" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(r ? (r.target_semester_berikut || '') : '')}</textarea>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveRaporBK('${escapeJsStr(s.id_siswa)}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Rapor BK</button>
        `
    );
}

function saveRaporBK(idSiswa) {
    const payload = {
        nis: idSiswa,
        semester: document.getElementById('rprSemester').value,
        tahun_ajaran: document.getElementById('rprTahun').value.trim(),
        kondisi_riil_keluarga_rapor: document.getElementById('rprKondisiKeluarga').value.trim(),
        profil_potensi: document.getElementById('rprProfil').value.trim(),
        nilai_pribadi: document.getElementById('rprNilP').value.trim(),
        desc_pribadi: document.getElementById('rprDescP').value.trim(),
        nilai_sosial: document.getElementById('rprNilS').value.trim(),
        desc_sosial: document.getElementById('rprDescS').value.trim(),
        nilai_belajar: document.getElementById('rprNilB').value.trim(),
        desc_belajar: document.getElementById('rprDescB').value.trim(),
        nilai_karier: document.getElementById('rprNilK').value.trim(),
        desc_karier: document.getElementById('rprDescK').value.trim(),
        kedisiplinan_kemandirian: document.getElementById('rprDisiplin').value.trim(),
        pengelolaan_emosi: document.getElementById('rprEmosi').value.trim(),
        interaksi_adaptasi: document.getElementById('rprAdaptasi').value.trim(),
        rekap_keikutsertaan: document.getElementById('rprRekapLayanan').value.trim(),
        catatan_positif: document.getElementById('rprPositif').value.trim(),
        aspek_ditingkatkan: document.getElementById('rprTingkatkan').value.trim(),
        rekomendasi_bk: document.getElementById('rprRekomendasi').value.trim(),
        rencana_tindak_lanjut: document.getElementById('rprTindakLanjut').value.trim(),
        refleksi_siswa: document.getElementById('rprRefleksi').value.trim(),
        target_semester_berikut: document.getElementById('rprTarget').value.trim()
    };

    const idx = (db.rapor_bk || []).findIndex(r => r.nis === idSiswa);
    if (idx !== -1) {
        db.rapor_bk[idx] = { ...db.rapor_bk[idx], ...payload };
    } else {
        db.rapor_bk.push({ id_rapor: generateId('RPR'), ...payload });
    }

    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Rapor BK peserta didik berhasil disimpan.');
}

function deleteRaporBK(idRapor) {
    showConfirm('Hapus Rapor BK', 'Hapus Rapor BK peserta didik ini?', () => {
        db.rapor_bk = db.rapor_bk.filter(r => r.id_rapor !== idRapor);
        persistLocalDatabase();
        renderApp();
        showToast('Rapor BK dihapus.');
    });
}

function printRaporBKPDF(idSiswa) {
    const s = getSiswaByNis(idSiswa);
    const r = (db.rapor_bk || []).find(item => item.nis === idSiswa);
    if (!s || !r) return;

    const html = `
    <table>
        <tbody>
            <tr><td style="width: 155px; font-weight: 600;">Nama Peserta Didik</td><td>${escapeHtml(s.nama)}</td><td style="width: 120px; font-weight: 600;">Kelas / Semester</td><td>${escapeHtml(s.kelas)} / ${escapeHtml(r.semester)}</td></tr>
            <tr><td style="font-weight: 600;">NIS / NISN</td><td>${escapeHtml(s.nis || '-')} / ${escapeHtml(s.nisn || '-')}</td><td style="font-weight: 600;">Tahun Ajaran</td><td>${escapeHtml(r.tahun_ajaran)}</td></tr>
            <tr><td style="font-weight: 600;">Wali Kelas</td><td>${escapeHtml(s.wali_kelas || '-')}</td><td style="font-weight: 600;">Wali Asuh</td><td>${escapeHtml(s.wali_asuh || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Kondisi Riil Keluarga</td><td colspan="3">${escapeHtml(r.kondisi_riil_keluarga_rapor || formatKondisiRiilDisplay(s, true))}</td></tr>
            <tr><td style="font-weight: 600;">Profil &amp; Potensi Diri</td><td colspan="3">${escapeHtml(r.profil_potensi || '-')}</td></tr>
        </tbody>
    </table>

    <div style="font-weight: 600; margin: 4px 0 2px 0;">A. Penilaian Perkembangan Empat Bidang Layanan BK</div>
    <table>
        <thead>
            <tr><th style="width: 130px;">Bidang Layanan</th><th style="width: 135px;">Capaian</th><th>Deskripsi Perkembangan</th></tr>
        </thead>
        <tbody>
            <tr><td style="font-weight: 600;">1. Bidang Pribadi</td><td>${escapeHtml(r.nilai_pribadi || '-')}</td><td>${escapeHtml(r.desc_pribadi || '-')}</td></tr>
            <tr><td style="font-weight: 600;">2. Bidang Sosial</td><td>${escapeHtml(r.nilai_sosial || '-')}</td><td>${escapeHtml(r.desc_sosial || '-')}</td></tr>
            <tr><td style="font-weight: 600;">3. Bidang Belajar</td><td>${escapeHtml(r.nilai_belajar || '-')}</td><td>${escapeHtml(r.desc_belajar || '-')}</td></tr>
            <tr><td style="font-weight: 600;">4. Bidang Karier</td><td>${escapeHtml(r.nilai_karier || '-')}</td><td>${escapeHtml(r.desc_karier || '-')}</td></tr>
        </tbody>
    </table>

    <div style="font-weight: 600; margin: 4px 0 2px 0;">B. Aspek Karakter, Kemandirian, dan Rekomendasi Tindak Lanjut</div>
    <table>
        <tbody>
            <tr><td style="width: 215px; font-weight: 600;">Kedisiplinan &amp; Kemandirian</td><td>${escapeHtml(r.kedisiplinan_kemandirian || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Kemampuan Mengelola Emosi</td><td>${escapeHtml(r.pengelolaan_emosi || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Interaksi &amp; Adaptasi Sosial</td><td>${escapeHtml(r.interaksi_adaptasi || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Rekap Keikutsertaan Layanan BK</td><td>${escapeHtml(r.rekap_keikutsertaan || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Catatan Perkembangan Positif</td><td>${escapeHtml(r.catatan_positif || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Aspek yang Perlu Ditingkatkan</td><td>${escapeHtml(r.aspek_ditingkatkan || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Rekomendasi Guru BK</td><td>${escapeHtml(r.rekomendasi_bk || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Rencana Tindak Lanjut</td><td>${escapeHtml(r.rencana_tindak_lanjut || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Refleksi Diri Peserta Didik</td><td>${escapeHtml(r.refleksi_siswa || '-')}</td></tr>
            <tr><td style="font-weight: 600;">Target Semester Berikutnya</td><td>${escapeHtml(r.target_semester_berikut || '-')}</td></tr>
        </tbody>
    </table>
    `;
    triggerCustomPDFPrint('LAPORAN CAPAIAN LAYANAN BIMBINGAN DAN KONSELING (RAPOR BK)', html);
}

/* ----------------------------------------------------------------------------
   16. MODUL CATATAN KHUSUS LINTAS PERAN (PRIVAT PENGIRIM & PENERIMA)
   ---------------------------------------------------------------------------- */
function canViewCatatanKhusus(c) {
    const myRoleLabel = ROLE_LABELS[currentRole];
    return c.pengirim_role === myRoleLabel || c.tujuan_role === myRoleLabel || c.tujuan_role === 'Semua Peran';
}

function renderCatatanKhususModule() {
    const myRoleLabel = ROLE_LABELS[currentRole];
    const allRoles = ['Guru BK', 'Wali Asuh', 'Wali Kelas', 'Guru Mata Pelajaran'];
    const targetRoles = allRoles.filter(r => r !== myRoleLabel);
    const students = getSortedSiswa();
    const visibleList = (db.catatan_khusus || []).filter(c => canViewCatatanKhusus(c));

    return `
    <div class="space-y-3">
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div class="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">Koordinasi &amp; Catatan Khusus Lintas Peran</h3>
                    <p class="text-xs text-slate-500 section-sub-tight">Komunikasi dua arah rahasia &mdash; hanya dapat dilihat, diedit, dihapus, dan dibalas oleh pengirim serta penerima</p>
                </div>
                <div class="flex flex-wrap gap-1.5 no-print">
                    <button type="button" onclick="downloadModuleExcelTemplate('catatan_khusus')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                    <button type="button" onclick="openModuleExcelModal('catatan_khusus')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                    ${currentRole === 'guru_bk' ? `
                        <button type="button" onclick="clearModuleData('catatan_khusus', 'Catatan Khusus Lintas Peran')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
                    ` : ''}
                </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tujuan Peran</label>
                    <select id="ckTujuan" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        ${targetRoles.map(r => `<option value="${escapeAttr(r)}">${escapeHtml(r)}</option>`).join('')}
                    </select>
                </div>
                <div class="sm:col-span-2">
                    <label class="block font-semibold text-slate-700 mb-1">Terkait Peserta Didik (Opsional)</label>
                    <select id="ckSiswa" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                        <option value="">-- Koordinasi Umum / Tanpa Murid Spesifik --</option>
                        ${students.map(s => `<option value="${escapeAttr(s.id_siswa)}">${escapeHtml(s.kelas)} — ${escapeHtml(s.nama)}</option>`).join('')}
                    </select>
                </div>
            </div>
            <div class="flex flex-col sm:flex-row gap-2 text-xs">
                <textarea id="ckIsi" rows="2" placeholder="Tulis pesan koordinasi khusus..." class="flex-1 px-3 py-2 border border-slate-300 rounded-xl outline-none"></textarea>
                <button type="button" onclick="sendCatatanKhusus()" class="px-4 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-semibold self-end">Kirim Catatan</button>
            </div>
        </div>

        <div class="space-y-2.5 text-xs">
            ${visibleList.length === 0 ? `<div class="bg-white p-6 rounded-2xl border border-slate-200 text-center text-slate-400">Belum ada catatan koordinasi untuk peran ${escapeHtml(myRoleLabel)}.</div>` : visibleList.map(c => {
                const sLabel = c.nis ? getSiswaDisplayLabel(c.nis, c.nama_snapshot, c.kelas_snapshot) : '';
                return `
                <div class="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                    <div class="flex flex-wrap items-start justify-between gap-2">
                        <div>
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <span class="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 font-semibold text-[11px]">${escapeHtml(c.pengirim_role)}</span>
                                <span>&rarr;</span>
                                <span class="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold text-[11px]">${escapeHtml(c.tujuan_role)}</span>
                                <span class="text-slate-400 text-[11px] ml-1">${escapeHtml(c.tanggal)}</span>
                            </div>
                            ${sLabel ? `<p class="text-[11px] font-semibold text-slate-600 mt-1">Terkait Murid: ${escapeHtml(sLabel)}</p>` : ''}
                        </div>
                        <div class="flex items-center gap-1.5 no-print">
                            <button type="button" onclick="openEditCatatanKhususModal('${escapeJsStr(c.id_catatan)}')" class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold">Edit</button>
                            <button type="button" onclick="deleteCatatanKhusus('${escapeJsStr(c.id_catatan)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Hapus</button>
                        </div>
                    </div>
                    <p class="text-slate-800 leading-relaxed whitespace-pre-wrap">${escapeHtml(c.isi)}</p>

                    <div class="pl-3 border-l-2 border-indigo-200 space-y-2">
                        ${(c.balasan || []).map(b => `
                            <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-2">
                                <div>
                                    <p class="font-semibold text-indigo-800 text-[11px]">${escapeHtml(b.pengirim_role)} <span class="font-normal text-slate-400">(${escapeHtml(b.tanggal)})</span></p>
                                    <p class="text-slate-700 mt-0.5 whitespace-pre-wrap">${escapeHtml(b.isi)}</p>
                                </div>
                                <div class="flex items-center gap-1 shrink-0 no-print">
                                    <button type="button" onclick="openEditBalasanModal('${escapeJsStr(c.id_catatan)}', '${escapeJsStr(b.id_balasan)}')" class="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold text-[10px]">Edit</button>
                                    <button type="button" onclick="deleteBalasanCatatan('${escapeJsStr(c.id_catatan)}', '${escapeJsStr(b.id_balasan)}')" class="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold text-[10px]">Hapus</button>
                                </div>
                            </div>
                        `).join('')}

                        <div class="flex gap-1.5 pt-1 no-print">
                            <input type="text" id="replyInput_${escapeAttr(c.id_catatan)}" onkeydown="if(event.key==='Enter') sendBalasanCatatan('${escapeJsStr(c.id_catatan)}')" placeholder="Tulis balasan koordinasi..." class="flex-1 px-3 py-1.5 border border-slate-300 rounded-xl text-xs outline-none">
                            <button type="button" onclick="sendBalasanCatatan('${escapeJsStr(c.id_catatan)}')" class="px-3 py-1.5 rounded-xl bg-slate-800 text-white font-semibold text-xs">Balas</button>
                        </div>
                    </div>
                </div>
                `;
            }).join('')}
        </div>
    </div>
    `;
}

function sendCatatanKhusus() {
    const tujuan = document.getElementById('ckTujuan').value;
    const nis = document.getElementById('ckSiswa').value;
    const isi = document.getElementById('ckIsi').value.trim();
    if (!isi) {
        showToast('Isi catatan koordinasi wajib diisi.', 'error');
        return;
    }
    db.catatan_khusus.unshift({
        id_catatan: generateId('CK'),
        tanggal: getTodayISO(),
        pengirim_role: ROLE_LABELS[currentRole],
        tujuan_role: tujuan,
        nis,
        isi,
        balasan: []
    });
    persistLocalDatabase();
    renderApp();
    showToast('Catatan koordinasi terkirim secara privat.');
}

function openEditCatatanKhususModal(idCatatan) {
    const c = (db.catatan_khusus || []).find(item => item.id_catatan === idCatatan);
    if (!c) return;
    openModal(
        'Edit Catatan Koordinasi Lintas Peran',
        `
        <div class="space-y-2 text-xs">
            <label class="block font-semibold text-slate-700">Isi Catatan</label>
            <textarea id="editCkIsi" rows="4" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(c.isi)}</textarea>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveEditCatatanKhusus('${escapeJsStr(idCatatan)}')" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Perubahan</button>
        `
    );
}

function saveEditCatatanKhusus(idCatatan) {
    const isi = document.getElementById('editCkIsi').value.trim();
    if (!isi) {
        showToast('Isi catatan tidak boleh kosong.', 'error');
        return;
    }
    const c = (db.catatan_khusus || []).find(item => item.id_catatan === idCatatan);
    if (c) c.isi = isi;
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Catatan koordinasi diperbarui.');
}

function deleteCatatanKhusus(idCatatan) {
    showConfirm('Hapus Catatan Koordinasi', 'Hapus catatan koordinasi beserta seluruh balasannya?', () => {
        db.catatan_khusus = db.catatan_khusus.filter(c => c.id_catatan !== idCatatan);
        persistLocalDatabase();
        renderApp();
        showToast('Catatan koordinasi dihapus.');
    });
}

function sendBalasanCatatan(idCatatan) {
    const input = document.getElementById('replyInput_' + idCatatan);
    if (!input) return;
    const isi = input.value.trim();
    if (!isi) {
        showToast('Tulis balasan terlebih dahulu.', 'error');
        return;
    }
    const c = (db.catatan_khusus || []).find(item => item.id_catatan === idCatatan);
    if (!c) return;
    if (!Array.isArray(c.balasan)) c.balasan = [];
    c.balasan.push({
        id_balasan: generateId('BL'),
        tanggal: getTodayISO(),
        pengirim_role: ROLE_LABELS[currentRole],
        isi
    });
    persistLocalDatabase();
    renderApp();
    showToast('Balasan terkirim.');
}

function openEditBalasanModal(idCatatan, idBalasan) {
    const c = (db.catatan_khusus || []).find(item => item.id_catatan === idCatatan);
    const b = c ? (c.balasan || []).find(item => item.id_balasan === idBalasan) : null;
    if (!b) return;
    openModal(
        'Edit Balasan Koordinasi',
        `
        <div class="space-y-2 text-xs">
            <label class="block font-semibold text-slate-700">Isi Balasan</label>
            <textarea id="editBalasanIsi" rows="3" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(b.isi)}</textarea>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveEditBalasan('${escapeJsStr(idCatatan)}', '${escapeJsStr(idBalasan)}')" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Balasan</button>
        `
    );
}

function saveEditBalasan(idCatatan, idBalasan) {
    const isi = document.getElementById('editBalasanIsi').value.trim();
    if (!isi) {
        showToast('Isi balasan tidak boleh kosong.', 'error');
        return;
    }
    const c = (db.catatan_khusus || []).find(item => item.id_catatan === idCatatan);
    const b = c ? (c.balasan || []).find(item => item.id_balasan === idBalasan) : null;
    if (b) b.isi = isi;
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Balasan diperbarui.');
}

function deleteBalasanCatatan(idCatatan, idBalasan) {
    showConfirm('Hapus Balasan', 'Hapus balasan koordinasi ini?', () => {
        const c = (db.catatan_khusus || []).find(item => item.id_catatan === idCatatan);
        if (!c) return;
        c.balasan = (c.balasan || []).filter(b => b.id_balasan !== idBalasan);
        persistLocalDatabase();
        renderApp();
        showToast('Balasan dihapus.');
    });
}

/* ----------------------------------------------------------------------------
   17. MODUL PERLINDUNGAN KORBAN (UU) — IDENTITAS TERSAMAR
   ---------------------------------------------------------------------------- */
function renderPerlindunganKorbanModule() {
    const list = db.perlindungan_korban || [];
    const mekanismeList = db.mekanisme_perlindungan_uu || [];
    return `
    <div class="space-y-3.5">
        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div>
                    <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 mb-1">
                        LANDASAN HUKUM &amp; STANDAR OPERASIONAL
                    </span>
                    <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">
                        Mekanisme Perlindungan Korban Berdasarkan Peraturan Perundang-Undangan
                    </h3>
                    <p class="text-xs text-slate-500 section-sub-tight">
                        Pedoman perlindungan khusus peserta didik di satuan pendidikan berasrama dan rujukan layanan terpadu
                    </p>
                </div>
                <div class="flex flex-wrap gap-1.5 no-print">
                    <button type="button" onclick="openMekanismeUUModal()" class="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">+ Tambah Mekanisme UU</button>
                    <button type="button" onclick="resetDefaultMekanismeUU()" class="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold">Pulihkan Standar UU</button>
                </div>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                ${mekanismeList.map((m, idx) => `
                <div class="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-2">
                    <div class="space-y-1">
                        <span class="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold text-[11px]">${idx + 1}. ${escapeHtml(m.dasar_hukum)}</span>
                        <p class="font-display font-bold text-sm text-slate-900 pt-0.5">${escapeHtml(m.judul_mekanisme)}</p>
                        <p class="text-slate-700 leading-relaxed">${escapeHtml(m.uraian_mekanisme)}</p>
                    </div>
                    <div class="flex justify-end gap-1.5 pt-1 border-t border-slate-200/80 no-print">
                        <button type="button" onclick="openMekanismeUUModal('${escapeJsStr(m.id_mekanisme_uu)}')" class="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold">Edit</button>
                        <button type="button" onclick="deleteMekanismeUU('${escapeJsStr(m.id_mekanisme_uu)}')" class="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-semibold">Hapus</button>
                    </div>
                </div>
                `).join('')}
            </div>
        </div>

        <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div>
                    <h3 class="font-display font-bold text-base text-slate-900 section-heading-tight">Register Perlindungan Korban &amp; Saksi (UU Perlindungan Anak)</h3>
                    <p class="text-xs text-slate-500 section-sub-tight">Identitas korban disamarkan menggunakan Kode ID Korban demi kerahasiaan peserta didik</p>
                </div>
                <div class="flex flex-wrap gap-1.5 no-print">
                    <button type="button" onclick="openPerlindunganKorbanModal()" class="px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold">+ Catat Perlindungan Korban</button>
                    <button type="button" onclick="downloadModuleExcelTemplate('perlindungan_korban')" class="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold">Template Excel (.XLSX)</button>
                    <button type="button" onclick="openModuleExcelModal('perlindungan_korban')" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold">Impor Excel (.XLSX)</button>
                    <button type="button" onclick="openSelectKorbanPrintModal()" class="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold">Cetak PDF Perlindungan</button>
                    <button type="button" onclick="clearModuleData('perlindungan_korban', 'Perlindungan Korban')" class="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold">Hapus Data Layanan</button>
                </div>
            </div>

            <div class="overflow-x-auto border border-slate-200 rounded-xl">
                <table class="w-full text-left border-collapse text-xs">
                    <thead>
                        <tr class="bg-slate-50 border-b border-slate-200 text-slate-600">
                            <th class="py-2 px-3">ID Korban (Samaran)</th>
                            <th class="py-2 px-3">Kelas</th>
                            <th class="py-2 px-3">Tanggal</th>
                            <th class="py-2 px-3">Jenis Kerentanan</th>
                            <th class="py-2 px-3">Mekanisme Perlindungan Digunakan</th>
                            <th class="py-2 px-3">Pendampingan &amp; Rujukan</th>
                            <th class="py-2 px-3">Status</th>
                            <th class="py-2 px-3 text-right no-print">Aksi</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100">
                        ${list.length === 0 ? `<tr><td colspan="8" class="py-6 text-center text-slate-400">Belum ada register perlindungan korban aktif.</td></tr>` : list.map(pk => {
                            const s = getSiswaByNis(pk.nis);
                            const kodeKorban = pk.id_korban_kode || generateVictimCodeFromSiswa(s, pk.id_pk);
                            return `
                            <tr class="hover:bg-slate-50">
                                <td class="py-2 px-3 font-semibold text-rose-700">${escapeHtml(kodeKorban)}</td>
                                <td class="py-2 px-3">${escapeHtml(s ? s.kelas : (pk.kelas_snapshot || '-'))}</td>
                                <td class="py-2 px-3 whitespace-nowrap">${escapeHtml(pk.tanggal)}</td>
                                <td class="py-2 px-3 font-semibold">${escapeHtml(pk.jenis_kerentanan)}</td>
                                <td class="py-2 px-3">${escapeHtml(pk.mekanisme || '-')}</td>
                                <td class="py-2 px-3">${escapeHtml(pk.pendampingan || '-')}</td>
                                <td class="py-2 px-3">
                                    <span class="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800">${escapeHtml(pk.status_perlindungan)}</span>
                                </td>
                                <td class="py-2 px-3 text-right whitespace-nowrap no-print">
                                    <button type="button" onclick="openPerlindunganKorbanModal('${escapeJsStr(pk.id_pk)}')" class="px-2 py-1 rounded bg-amber-50 text-amber-700 font-semibold">Edit</button>
                                    <button type="button" onclick="deletePerlindunganKorban('${escapeJsStr(pk.id_pk)}')" class="px-2 py-1 rounded bg-rose-50 text-rose-700 font-semibold ml-1">Hapus</button>
                                </td>
                            </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
    </div>
    `;
}

function openMekanismeUUModal(idMuu = null) {
    const m = idMuu ? (db.mekanisme_perlindungan_uu || []).find(item => item.id_mekanisme_uu === idMuu) : null;
    openModal(
        m ? 'Edit Mekanisme Perlindungan UU' : 'Tambah Mekanisme Perlindungan UU',
        `
        <div class="space-y-3 text-xs">
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Dasar Hukum / Peraturan Perundang-Undangan *</label>
                <input type="text" id="muuDasar" value="${escapeAttr(m ? m.dasar_hukum : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Judul Mekanisme Perlindungan *</label>
                <input type="text" id="muuJudul" value="${escapeAttr(m ? m.judul_mekanisme : '')}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Uraian Prosedur &amp; Hak Perlindungan Korban *</label>
                <textarea id="muuUraian" rows="3" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(m ? m.uraian_mekanisme : '')}</textarea>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="saveMekanismeUU('${escapeJsStr(m ? m.id_mekanisme_uu : '')}')" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Simpan Mekanisme</button>
        `
    );
}

function saveMekanismeUU(idMuu) {
    const dasar = document.getElementById('muuDasar').value.trim();
    const judul = document.getElementById('muuJudul').value.trim();
    const uraian = document.getElementById('muuUraian').value.trim();
    if (!dasar || !judul || !uraian) {
        showToast('Dasar hukum, judul, dan uraian mekanisme wajib diisi.', 'error');
        return;
    }
    if (!Array.isArray(db.mekanisme_perlindungan_uu)) db.mekanisme_perlindungan_uu = [];
    if (idMuu) {
        const idx = db.mekanisme_perlindungan_uu.findIndex(item => item.id_mekanisme_uu === idMuu);
        if (idx !== -1) {
            db.mekanisme_perlindungan_uu[idx] = { ...db.mekanisme_perlindungan_uu[idx], dasar_hukum: dasar, judul_mekanisme: judul, uraian_mekanisme: uraian };
        }
    } else {
        db.mekanisme_perlindungan_uu.push({ id_mekanisme_uu: generateId('MUU'), dasar_hukum: dasar, judul_mekanisme: judul, uraian_mekanisme: uraian });
    }
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Mekanisme perlindungan UU disimpan.');
}

function deleteMekanismeUU(idMuu) {
    showConfirm('Hapus Mekanisme UU', 'Hapus butir mekanisme perlindungan perundang-undangan ini?', () => {
        db.mekanisme_perlindungan_uu = (db.mekanisme_perlindungan_uu || []).filter(item => item.id_mekanisme_uu !== idMuu);
        persistLocalDatabase();
        renderApp();
        showToast('Butir mekanisme UU dihapus.');
    });
}

function resetDefaultMekanismeUU() {
    showConfirm('Pulihkan Standar Peraturan UU', 'Pulihkan 4 daftar standar mekanisme perlindungan berdasarkan peraturan perundang-undangan?', () => {
        db.mekanisme_perlindungan_uu = JSON.parse(JSON.stringify(DEFAULT_MEKANISME_UU));
        persistLocalDatabase();
        renderApp();
        showToast('Daftar standar peraturan perundang-undangan dipulihkan.');
    });
}

function filterKorbanStudentPicker(query) {
    const q = query.trim().toLowerCase();
    const container = document.getElementById('pkStudentSearchResults');
    if (!container) return;
    const students = getSortedSiswa().filter(s =>
        !q ||
        (s.nama || '').toLowerCase().includes(q) ||
        (s.kelas || '').toLowerCase().includes(q) ||
        (s.nis || '').toLowerCase().includes(q) ||
        (s.nisn || '').toLowerCase().includes(q)
    );
    if (students.length === 0) {
        container.innerHTML = `<div class="p-2 text-slate-400">Murid tidak ditemukan.</div>`;
        return;
    }
    container.innerHTML = students.map(s => `
        <button type="button" onclick="selectKorbanStudent('${escapeJsStr(s.id_siswa)}')" class="w-full text-left px-3 py-1.5 hover:bg-indigo-50 flex items-center justify-between border-b border-slate-100 last:border-b-0">
            <span>${escapeHtml(s.nama)} (${escapeHtml(s.kelas)})</span>
            <span class="text-[11px] font-semibold text-rose-700">${escapeHtml(generateVictimCodeFromSiswa(s))}</span>
        </button>
    `).join('');
}

function selectKorbanStudent(idSiswa) {
    const s = getSiswaByNis(idSiswa);
    if (!s) return;
    document.getElementById('pkSelectedSiswaId').value = s.id_siswa;
    document.getElementById('pkMaskedDisplay').value = `${generateVictimCodeFromSiswa(s)} (Kelas ${s.kelas})`;
    document.getElementById('pkSearchInput').value = '';
    const res = document.getElementById('pkStudentSearchResults');
    if (res) res.classList.add('hidden');
}

function openPerlindunganKorbanModal(idPk = null) {
    const existing = idPk ? (db.perlindungan_korban || []).find(item => item.id_pk === idPk) : null;
    const initSiswa = existing ? getSiswaByNis(existing.nis) : getSortedSiswa()[0];
    const initMasked = initSiswa ? `${generateVictimCodeFromSiswa(initSiswa)} (Kelas ${initSiswa.kelas})` : '';
    const mekanismeOptions = (db.mekanisme_perlindungan_uu || DEFAULT_MEKANISME_UU).map(m => `${m.dasar_hukum} — ${m.judul_mekanisme}`);

    openModal(
        existing ? 'Edit Register Perlindungan Korban' : 'Catat Perlindungan Korban (UU Perlindungan Anak)',
        `
        <div class="space-y-3 text-xs">
            <div class="relative">
                <label class="block font-semibold text-slate-700 mb-1">Cari Nama Murid (Otomatis Disamarkan ke ID Korban)</label>
                <input type="text" id="pkSearchInput" onfocus="document.getElementById('pkStudentSearchResults').classList.remove('hidden'); filterKorbanStudentPicker(this.value);" oninput="document.getElementById('pkStudentSearchResults').classList.remove('hidden'); filterKorbanStudentPicker(this.value);" placeholder="Ketik nama murid untuk mencari..." class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                <div id="pkStudentSearchResults" class="hidden mt-1 max-h-36 overflow-y-auto border border-slate-200 rounded-xl bg-white shadow-sm"></div>
            </div>
            <div>
                <label class="block font-semibold text-rose-700 mb-1">ID Korban Terpilih (Identitas Tersamar)</label>
                <input type="hidden" id="pkSelectedSiswaId" value="${escapeAttr(initSiswa ? initSiswa.id_siswa : '')}">
                <input type="text" id="pkMaskedDisplay" value="${escapeAttr(initMasked)}" readonly class="w-full px-3 py-2 border border-rose-200 bg-rose-50 text-rose-800 font-semibold rounded-xl outline-none">
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Tanggal Pencatatan</label>
                    <input type="date" id="pkTanggal" value="${escapeAttr(existing ? existing.tanggal : getTodayISO())}" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Jenis Kerentanan / Kasus</label>
                    <input type="text" id="pkJenis" value="${escapeAttr(existing ? existing.jenis_kerentanan : '')}" placeholder="Misal: Perundungan, Kekerasan Verbal/Fisik" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                </div>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Mekanisme Perlindungan Berdasarkan Peraturan Perundang-Undangan</label>
                <select id="pkMekanisme" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                    ${mekanismeOptions.map(opt => `<option value="${escapeAttr(opt)}" ${existing && existing.mekanisme === opt ? 'selected' : ''}>${escapeHtml(opt)}</option>`).join('')}
                    ${existing && !mekanismeOptions.includes(existing.mekanisme) ? `<option value="${escapeAttr(existing.mekanisme)}" selected>${escapeHtml(existing.mekanisme)}</option>` : ''}
                </select>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Bentuk Pendampingan &amp; Rujukan</label>
                <textarea id="pkPendampingan" rows="2" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">${escapeHtml(existing ? existing.pendampingan : '')}</textarea>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Status Perlindungan</label>
                <select id="pkStatus" class="w-full px-3 py-2 border border-slate-300 rounded-xl outline-none">
                    <option value="Dalam Perlindungan Aktif" ${!existing || existing.status_perlindungan === 'Dalam Perlindungan Aktif' ? 'selected' : ''}>Dalam Perlindungan Aktif</option>
                    <option value="Pemulihan Psikososial" ${existing && existing.status_perlindungan === 'Pemulihan Psikososial' ? 'selected' : ''}>Pemulihan Psikososial</option>
                    <option value="Selesai / Pulih" ${existing && existing.status_perlindungan === 'Selesai / Pulih' ? 'selected' : ''}>Selesai / Pulih</option>
                </select>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="savePerlindunganKorban('${escapeJsStr(idPk || '')}')" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-rose-700 text-white text-xs font-semibold">Simpan Register</button>
        `
    );
}

function savePerlindunganKorban(idPk) {
    const nis = document.getElementById('pkSelectedSiswaId').value;
    const jenis = document.getElementById('pkJenis').value.trim();
    if (!nis || !jenis) {
        showToast('Murid dan jenis kerentanan wajib diisi.', 'error');
        return;
    }
    const s = getSiswaByNis(nis);
    const payload = {
        nis,
        id_korban_kode: generateVictimCodeFromSiswa(s),
        tanggal: document.getElementById('pkTanggal').value,
        jenis_kerentanan: jenis,
        mekanisme: document.getElementById('pkMekanisme').value,
        pendampingan: document.getElementById('pkPendampingan').value.trim(),
        status_perlindungan: document.getElementById('pkStatus').value
    };

    if (idPk) {
        const idx = db.perlindungan_korban.findIndex(item => item.id_pk === idPk);
        if (idx !== -1) db.perlindungan_korban[idx] = { ...db.perlindungan_korban[idx], ...payload };
    } else {
        db.perlindungan_korban.unshift({ id_pk: generateId('PK'), ...payload });
    }
    persistLocalDatabase();
    closeModal();
    renderApp();
    showToast('Register perlindungan korban disimpan (identitas tersamar).');
}

function deletePerlindunganKorban(idPk) {
    showConfirm('Hapus Register Perlindungan', 'Hapus data register perlindungan korban ini?', () => {
        db.perlindungan_korban = db.perlindungan_korban.filter(item => item.id_pk !== idPk);
        persistLocalDatabase();
        renderApp();
        showToast('Register perlindungan dihapus.');
    });
}

function openSelectKorbanPrintModal() {
    const list = db.perlindungan_korban || [];
    if (list.length === 0) {
        showToast('Belum ada data register perlindungan korban untuk dicetak.', 'error');
        return;
    }
    openModal(
        'Pilih Data Korban untuk Cetak PDF (Identitas Tersamar)',
        `
        <div class="space-y-3 text-xs">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Orientasi Kertas PDF</label>
                    <select id="korbanPrintOrient" class="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg">
                        <option value="portrait" ${printOrientation === 'portrait' ? 'selected' : ''}>Portrait (Tegak)</option>
                        <option value="landscape" ${printOrientation === 'landscape' ? 'selected' : ''}>Landscape (Mendatar)</option>
                    </select>
                </div>
                <div class="flex items-end">
                    <label class="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer pb-1.5">
                        <input type="checkbox" id="korbanPrintTtd" ${includeKepalaSekolahTTD ? 'checked' : ''} class="w-4 h-4 rounded">
                        <span>Sertakan TTD Kepala Sekolah</span>
                    </label>
                </div>
            </div>
            <div class="space-y-1.5 max-h-52 overflow-y-auto border border-slate-200 rounded-xl p-2.5">
                ${list.map(pk => {
                    const s = getSiswaByNis(pk.nis);
                    const kode = pk.id_korban_kode || generateVictimCodeFromSiswa(s, pk.id_pk);
                    return `
                    <label class="flex items-center gap-2 p-1.5 hover:bg-slate-50 rounded-lg cursor-pointer">
                        <input type="checkbox" class="korban-print-cb w-4 h-4 rounded" value="${escapeAttr(pk.id_pk)}" checked>
                        <span class="font-semibold text-rose-700">${escapeHtml(kode)}</span>
                        <span class="text-slate-600">(${escapeHtml(s ? s.kelas : (pk.kelas_snapshot || '-'))} &mdash; ${escapeHtml(pk.jenis_kerentanan)})</span>
                    </label>
                    `;
                }).join('')}
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="executeKorbanPDFPrint()" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">Cetak PDF Terpilih</button>
        `
    );
}

function executeKorbanPDFPrint() {
    const orientEl = document.getElementById('korbanPrintOrient');
    const ttdEl = document.getElementById('korbanPrintTtd');
    if (orientEl) setPrintOrientation(orientEl.value);
    if (ttdEl) setIncludeKepalaSekolahTTD(ttdEl.checked);

    const selectedIds = Array.from(document.querySelectorAll('.korban-print-cb:checked')).map(cb => cb.value);
    const items = (db.perlindungan_korban || []).filter(pk => selectedIds.includes(pk.id_pk));
    if (items.length === 0) {
        showToast('Pilih minimal satu data korban.', 'error');
        return;
    }
    closeModal();

    // Sesuai instruksi PDF: hanya tampilkan mekanisme perlindungan yang digunakan (tanpa alur SOP)
    const mekanismeUU = db.mekanisme_perlindungan_uu || DEFAULT_MEKANISME_UU;
    const html = `
    <div style="margin: 2px 0 6px 0; font-size: 9pt; line-height: 1.25;">
        <strong>A. Mekanisme Perlindungan Korban Berdasarkan Peraturan Perundang-Undangan:</strong>
        <table style="margin-top: 2px;">
            <thead>
                <tr>
                    <th style="width: 28px;">No</th>
                    <th style="width: 220px;">Dasar Hukum / Peraturan UU</th>
                    <th>Mekanisme Perlindungan yang Digunakan</th>
                </tr>
            </thead>
            <tbody>
                ${mekanismeUU.map((m, i) => `
                <tr>
                    <td style="text-align:center;">${i + 1}</td>
                    <td style="font-weight:600;">${escapeHtml(m.dasar_hukum)}</td>
                    <td><strong>${escapeHtml(m.judul_mekanisme)}:</strong> ${escapeHtml(m.uraian_mekanisme)}</td>
                </tr>
                `).join('')}
            </tbody>
        </table>
    </div>
    <div style="margin: 4px 0 2px 0; font-size: 9pt;">
        <strong>B. Register Perlindungan Korban (Identitas Tersamar):</strong>
    </div>
    <table>
        <thead>
            <tr>
                <th style="width: 28px;">No</th>
                <th style="width: 115px;">ID Korban</th>
                <th style="width: 60px;">Kelas</th>
                <th style="width: 78px;">Tanggal</th>
                <th>Jenis Kerentanan</th>
                <th>Mekanisme &amp; Pendampingan</th>
                <th style="width: 105px;">Status</th>
            </tr>
        </thead>
        <tbody>
            ${items.map((pk, idx) => {
                const s = getSiswaByNis(pk.nis);
                const kode = pk.id_korban_kode || generateVictimCodeFromSiswa(s, pk.id_pk);
                return `
                <tr>
                    <td style="text-align:center;">${idx + 1}</td>
                    <td style="font-weight:600;">${escapeHtml(kode)}</td>
                    <td>${escapeHtml(s ? s.kelas : (pk.kelas_snapshot || '-'))}</td>
                    <td>${escapeHtml(pk.tanggal)}</td>
                    <td>${escapeHtml(pk.jenis_kerentanan)}</td>
                    <td><strong>Mekanisme:</strong> ${escapeHtml(pk.mekanisme || '-')}<br><strong>Pendampingan:</strong> ${escapeHtml(pk.pendampingan || '-')}</td>
                    <td>${escapeHtml(pk.status_perlindungan)}</td>
                </tr>
                `;
            }).join('')}
        </tbody>
    </table>
    `;
    setTimeout(() => triggerCustomPDFPrint('REGISTER PERLINDUNGAN KORBAN (IDENTITAS TERSAMAR)', html), 120);
}

/* ----------------------------------------------------------------------------
   18. INISIALISASI APLIKASI
   ---------------------------------------------------------------------------- */
loadInitialLocalDatabase();

window.addEventListener('DOMContentLoaded', () => {
    applyDarkModeClass();
    applyPrintPageStyle();
    renderApp();
    hydrateFromIndexedDbIfNeeded();
});
