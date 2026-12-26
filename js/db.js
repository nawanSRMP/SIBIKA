/* ============================================================================
   SIBIKA — Database Terpadu (Local-First: localStorage + IndexedDB + Google Sheets Sync)
   Frontend GitHub Pages <-> Backend Google Apps Script (1 File Spreadsheet)
   ============================================================================ */

let db = createEmptyDb();

// State Pengaturan Aplikasi (tersimpan di localStorage, IndexedDB & sheet 'settings')
const _now = new Date();
let absenMonth = `${_now.getFullYear()}-${String(_now.getMonth() + 1).padStart(2, '0')}`;
let absenKelas = 'ALL';
let selectedTerpaduSiswaId = '';
let selectedRaporSiswaId = '';
let raporSearchQuery = '';
let includeKepalaSekolahTTD = true;
let printOrientation = 'portrait';
let letterDateISO = getTodayISO();
let darkMode = localStorage.getItem(SIBIKA_CONFIG.DARK_MODE_KEY) === 'true';

// State Koneksi Cloud Google Spreadsheet
let cloudConfig = {
    webAppUrl: SIBIKA_CONFIG.DEFAULT_GAS_WEBAPP_URL || '',
    apiToken: '',
    autoSync: true,
    lastSyncAt: '',
    lastSyncStatus: 'local', // 'local' | 'syncing' | 'ok' | 'error' | 'offline'
    lastSyncMessage: 'Belum dihubungkan ke Google Spreadsheet'
};

let pendingSyncFlag = false;
let _pushTimer = null;
let _isPulling = false;
let _isPushing = false;

/* ----------------------------------------------------------------------------
   A. MUAT & SIMPAN KONFIGURASI CLOUD
   ---------------------------------------------------------------------------- */
function loadCloudConfig() {
    try {
        const raw = localStorage.getItem(SIBIKA_CONFIG.CLOUD_CONFIG_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            cloudConfig = { ...cloudConfig, ...parsed };
        }
        // Jika default URL di config.js diisi, selalu prioritaskan bila kosong
        if ((!cloudConfig.webAppUrl || !cloudConfig.webAppUrl.trim()) && SIBIKA_CONFIG.DEFAULT_GAS_WEBAPP_URL) {
            cloudConfig.webAppUrl = SIBIKA_CONFIG.DEFAULT_GAS_WEBAPP_URL;
        }
        pendingSyncFlag = localStorage.getItem(SIBIKA_CONFIG.PENDING_QUEUE_KEY) === 'true';
    } catch (e) {}
}

function saveCloudConfig() {
    try {
        localStorage.setItem(SIBIKA_CONFIG.CLOUD_CONFIG_KEY, JSON.stringify(cloudConfig));
        localStorage.setItem(SIBIKA_CONFIG.PENDING_QUEUE_KEY, pendingSyncFlag ? 'true' : 'false');
    } catch (e) {}
    updateCloudStatusIndicators();
}

function isCloudConfigured() {
    return Boolean(cloudConfig.webAppUrl && /^https:\/\/script\.google\.com\/macros\/s\//.test(cloudConfig.webAppUrl.trim()));
}

function setPendingSync(flag) {
    pendingSyncFlag = Boolean(flag);
    try {
        localStorage.setItem(SIBIKA_CONFIG.PENDING_QUEUE_KEY, pendingSyncFlag ? 'true' : 'false');
    } catch (e) {}
    updateCloudStatusIndicators();
}

/* ----------------------------------------------------------------------------
   B. DEDUPLIKASI & SINKRONISASI LINTAS MODUL DENGAN DATA INDUK MURID
   ---------------------------------------------------------------------------- */
function findMasterSiswa(refIdOrNis, refNisBackup = '', refNamaBackup = '', refNisnBackup = '', refKelasBackup = '') {
    const list = db.siswa || [];
    if (list.length === 0) return null;

    const rId = String(refIdOrNis || '').trim();
    const rNis = String(refNisBackup || '').trim();
    const rNisn = String(refNisnBackup || '').trim();
    const rNama = normalizeNameKey(refNamaBackup || '');
    const rKelas = String(refKelasBackup || '').trim().toLowerCase();

    if (rId) {
        const byId = list.find(s => s.id_siswa === rId);
        if (byId) return byId;
        const byNisExact = list.find(s => s.nis && String(s.nis).trim() === rId);
        if (byNisExact) return byNisExact;
        const byNisnExact = list.find(s => s.nisn && String(s.nisn).trim() === rId);
        if (byNisnExact) return byNisnExact;
    }
    if (rNis) {
        const byNis = list.find(s => s.nis && String(s.nis).trim() === rNis);
        if (byNis) return byNis;
    }
    if (rNisn) {
        const byNisn = list.find(s => s.nisn && String(s.nisn).trim() === rNisn);
        if (byNisn) return byNisn;
    }
    if (rNama && rKelas) {
        const byNameClass = list.find(s =>
            normalizeNameKey(s.nama) === rNama &&
            String(s.kelas || '').trim().toLowerCase() === rKelas
        );
        if (byNameClass) return byNameClass;
        // Jika kelas diberikan dan tidak cocok, jangan paksa mencocokkan ke siswa di kelas berbeda
        return null;
    }
    if (rNama) {
        const byName = list.find(s => normalizeNameKey(s.nama) === rNama);
        if (byName) return byName;
    }
    return null;
}

function deduplicateMasterSiswa(showNotif = false) {
    if (!Array.isArray(db.siswa)) db.siswa = [];
    const detailFields = [
        'nis', 'nisn', 'jk', 'kelas', 'wali_kelas', 'wali_asuh',
        'kondisi_keluarga', 'kondisiKeluarga', 'kondisiKeluargaDetail', 'kondisi_riil_keluarga',
        'minat_bakat', 'cita_cita', 'harapan'
    ];
    const scoreCompleteness = (s) => {
        let score = 0;
        detailFields.forEach(f => {
            const val = (s[f] || '').toString().trim();
            if (val && val !== '-' && val !== 'Lengkap') score += 2;
            else if (val) score += 1;
        });
        return score;
    };

    const seenByNis = new Map();
    const seenByNisn = new Map();
    const seenByNameKelas = new Map();
    const idRedirectMap = new Map();
    const cleanedList = [];
    let removedCount = 0;

    db.siswa.forEach(raw => {
        if (!raw || typeof raw !== 'object') {
            removedCount++;
            return;
        }
        const namaClean = (raw.nama || '').toString().trim();
        const nisClean = (raw.nis || '').toString().trim();
        const nisnClean = (raw.nisn || '').toString().trim();
        const kelasClean = (raw.kelas || '').toString().trim();

        if (!namaClean && !nisClean) {
            removedCount++;
            return;
        }

        const normName = normalizeNameKey(namaClean);
        const normNameKelas = `${normName}__${kelasClean.toLowerCase()}`;
        let existing = null;
        if (nisClean && seenByNis.has(nisClean)) existing = seenByNis.get(nisClean);
        else if (nisnClean && seenByNisn.has(nisnClean)) existing = seenByNisn.get(nisnClean);
        else if (normName && seenByNameKelas.has(normNameKelas)) existing = seenByNameKelas.get(normNameKelas);

        if (!existing) {
            const entry = {
                ...raw,
                id_siswa: raw.id_siswa || generateId('SIS'),
                nama: namaClean || `Siswa ${nisClean}`,
                nis: nisClean,
                nisn: nisnClean,
                kelas: kelasClean || '-',
                status_siswa: raw.status_siswa || 'Aktif'
            };
            cleanedList.push(entry);
            if (nisClean) seenByNis.set(nisClean, entry);
            if (nisnClean) seenByNisn.set(nisnClean, entry);
            if (normName) seenByNameKelas.set(normNameKelas, entry);
        } else {
            removedCount++;
            const existingScore = scoreCompleteness(existing);
            const incomingScore = scoreCompleteness(raw);
            const primary = incomingScore > existingScore ? raw : existing;
            const secondary = incomingScore > existingScore ? existing : raw;

            if (raw.id_siswa && raw.id_siswa !== existing.id_siswa) {
                idRedirectMap.set(raw.id_siswa, existing.id_siswa);
            }

            existing.nama = (primary.nama || secondary.nama || existing.nama).toString().trim();
            existing.nis = (primary.nis || secondary.nis || existing.nis || '').toString().trim();
            existing.nisn = (primary.nisn || secondary.nisn || existing.nisn || '').toString().trim();
            existing.kelas = (primary.kelas || secondary.kelas || existing.kelas || '-').toString().trim();
            existing.jk = (primary.jk || secondary.jk || existing.jk || 'L').toString().trim().toUpperCase().startsWith('P') ? 'P' : 'L';
            existing.status_siswa = primary.status_siswa || secondary.status_siswa || existing.status_siswa || 'Aktif';
            detailFields.forEach(f => {
                const pVal = (primary[f] || '').toString().trim();
                const sVal = (secondary[f] || '').toString().trim();
                existing[f] = pVal || sVal || existing[f] || '';
            });

            if (existing.nis) seenByNis.set(existing.nis, existing);
            if (existing.nisn) seenByNisn.set(existing.nisn, existing);
            if (normName) seenByNameKelas.set(`${normalizeNameKey(existing.nama)}__${existing.kelas.toLowerCase()}`, existing);
        }
    });

    cleanedList.forEach(entry => {
        const normKondisi = normalizeKondisiRiilKeluarga(entry);
        entry.kondisiKeluarga = normKondisi.kategori;
        entry.kondisiKeluargaDetail = normKondisi.detail;
        entry.kondisi_keluarga = normKondisi.kategori;
        entry.kondisi_riil_keluarga = normKondisi.detail;
    });

    db.siswa = cleanedList;

    if (idRedirectMap.size > 0) {
        const remapRef = (arr, field = 'nis') => {
            (arr || []).forEach(item => {
                if (item && item[field] && idRedirectMap.has(item[field])) {
                    item[field] = idRedirectMap.get(item[field]);
                }
            });
        };
        remapRef(db.konseling);
        remapRef(db.pihak_terlibat);
        remapRef(db.monitoring);
        remapRef(db.akpd);
        remapRef(db.absensi_bulanan);
        remapRef(db.perilaku);
        remapRef(db.catatan_khusus);
        remapRef(db.perlindungan_korban);
        remapRef(db.rapor_bk);
    }

    if (showNotif) {
        if (removedCount > 0) {
            showToast(`Pembersihan selesai: ${removedCount} data ganda/kosong digabungkan & dihapus.`);
        } else {
            showToast('Data Induk sudah bersih, tidak ditemukan duplikasi atau entri kosong.');
        }
    }
    return removedCount;
}

function reconcileAllModulesWithMasterSiswa() {
    deduplicateMasterSiswa(false);
    if (!Array.isArray(db.mekanisme_perlindungan_uu) || db.mekanisme_perlindungan_uu.length === 0) {
        db.mekanisme_perlindungan_uu = JSON.parse(JSON.stringify(DEFAULT_MEKANISME_UU));
    }
    const validIds = new Set((db.siswa || []).map(s => s.id_siswa));

    const syncRefField = (item, field = 'nis') => {
        if (!item) return;
        const m = findMasterSiswa(item[field], item.nis_snapshot, item.nama_snapshot, '', item.kelas_snapshot);
        if (m) {
            item[field] = m.id_siswa;
            item.nis_snapshot = m.nis || '';
            item.nama_snapshot = m.nama;
            item.kelas_snapshot = m.kelas;
            item.wali_kelas_snapshot = m.wali_kelas || '';
            item.wali_asuh_snapshot = m.wali_asuh || '';
            item.status_snapshot = m.status_siswa || 'Aktif';
        }
    };

    (db.konseling || []).forEach(k => syncRefField(k, 'nis'));
    (db.pihak_terlibat || []).forEach(pt => syncRefField(pt, 'nis'));
    (db.monitoring || []).forEach(m => syncRefField(m, 'nis'));
    (db.akpd || []).forEach(a => syncRefField(a, 'nis'));
    (db.absensi_bulanan || []).forEach(ab => syncRefField(ab, 'nis'));
    (db.perilaku || []).forEach(p => syncRefField(p, 'nis'));
    (db.catatan_khusus || []).forEach(c => {
        if (c && c.nis) syncRefField(c, 'nis');
        if (c && !Array.isArray(c.balasan)) c.balasan = [];
    });
    (db.perlindungan_korban || []).forEach(pk => {
        syncRefField(pk, 'nis');
        const m = findMasterSiswa(pk.nis, pk.nis_snapshot, pk.nama_snapshot, '', pk.kelas_snapshot);
        if (m) {
            pk.id_korban_kode = generateVictimCodeFromSiswa(m, pk.id_pk);
        } else if (!pk.id_korban_kode) {
            pk.id_korban_kode = generateVictimCodeFromSiswa(null, pk.id_pk);
        }
    });
    (db.rapor_bk || []).forEach(rp => syncRefField(rp, 'nis'));

    if (validIds.size > 0) {
        db.absensi_bulanan = (db.absensi_bulanan || []).filter(ab => validIds.has(ab.nis));
        db.rapor_bk = (db.rapor_bk || []).filter(rp => validIds.has(rp.nis));
    }
    if (selectedTerpaduSiswaId && !validIds.has(selectedTerpaduSiswaId)) {
        selectedTerpaduSiswaId = db.siswa[0]?.id_siswa || '';
    }
    if (selectedRaporSiswaId && !validIds.has(selectedRaporSiswaId)) {
        selectedRaporSiswaId = db.siswa[0]?.id_siswa || '';
    }
}

function normalizeDbStructure(rawDb, fallbackToDefault = false) {
    const base = fallbackToDefault ? JSON.parse(JSON.stringify(INITIAL_DEMO_DB)) : createEmptyDb();
    if (!rawDb || typeof rawDb !== 'object') return base;
    const normalized = {};
    SIBIKA_CONFIG.DB_COLLECTIONS.forEach(k => {
        if (Array.isArray(rawDb[k])) {
            normalized[k] = rawDb[k];
        } else if (k === 'mekanisme_perlindungan_uu') {
            normalized[k] = JSON.parse(JSON.stringify(DEFAULT_MEKANISME_UU));
        } else {
            normalized[k] = fallbackToDefault ? (base[k] || []) : [];
        }
    });
    return normalized;
}

function buildStorageEnvelope() {
    reconcileAllModulesWithMasterSiswa();
    return {
        app: SIBIKA_CONFIG.APP_ID,
        format: 'JSON-DB',
        version: SIBIKA_CONFIG.APP_VERSION,
        savedAt: new Date().toISOString(),
        db: db,
        settings: {
            absenMonth,
            absenKelas,
            selectedTerpaduSiswaId,
            selectedRaporSiswaId,
            letterDateISO,
            includeKepalaSekolahTTD,
            printOrientation,
            darkMode
        }
    };
}

function applyStorageEnvelope(envelope, isFullReplaceImport = false) {
    if (!envelope || typeof envelope !== 'object') return false;
    const sourceDb = envelope.db ? envelope.db : (envelope.data ? envelope.data : envelope);
    db = normalizeDbStructure(sourceDb, !isFullReplaceImport);
    if (envelope.settings && typeof envelope.settings === 'object') {
        const st = envelope.settings;
        if (st.absenMonth) absenMonth = String(st.absenMonth);
        if (st.absenKelas) absenKelas = String(st.absenKelas);
        if (typeof st.selectedTerpaduSiswaId === 'string') selectedTerpaduSiswaId = st.selectedTerpaduSiswaId;
        if (typeof st.selectedRaporSiswaId === 'string') selectedRaporSiswaId = st.selectedRaporSiswaId;
        if (st.letterDateISO) letterDateISO = String(st.letterDateISO).slice(0, 10);
        if (typeof st.includeKepalaSekolahTTD === 'boolean') includeKepalaSekolahTTD = st.includeKepalaSekolahTTD;
        if (st.printOrientation) printOrientation = st.printOrientation === 'landscape' ? 'landscape' : 'portrait';
        if (typeof st.darkMode === 'boolean') darkMode = st.darkMode;
    }
    reconcileAllModulesWithMasterSiswa();
    return true;
}

/* ----------------------------------------------------------------------------
   C. INDEXEDDB & LOCALSTORAGE (ANTI-RESET & OFFLINE-FIRST)
   ---------------------------------------------------------------------------- */
function openIndexedDb() {
    return new Promise((resolve, reject) => {
        if (!window.indexedDB) {
            reject(new Error('IndexedDB tidak didukung'));
            return;
        }
        const request = window.indexedDB.open(SIBIKA_CONFIG.IDB_NAME, 1);
        request.onupgradeneeded = (event) => {
            const idb = event.target.result;
            if (!idb.objectStoreNames.contains(SIBIKA_CONFIG.IDB_STORE)) {
                idb.createObjectStore(SIBIKA_CONFIG.IDB_STORE);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function writeIndexedDbBackup(envelope) {
    openIndexedDb()
        .then(idb => {
            const tx = idb.transaction(SIBIKA_CONFIG.IDB_STORE, 'readwrite');
            tx.objectStore(SIBIKA_CONFIG.IDB_STORE).put(envelope, SIBIKA_CONFIG.IDB_RECORD_KEY);
        })
        .catch(() => {});
}

function readIndexedDbBackup() {
    return openIndexedDb()
        .then(idb => new Promise((resolve, reject) => {
            const tx = idb.transaction(SIBIKA_CONFIG.IDB_STORE, 'readonly');
            const req = tx.objectStore(SIBIKA_CONFIG.IDB_STORE).get(SIBIKA_CONFIG.IDB_RECORD_KEY);
            req.onsuccess = () => resolve(req.result || null);
            req.onerror = () => reject(req.error);
        }))
        .catch(() => null);
}

function loadInitialLocalDatabase() {
    loadCloudConfig();
    try {
        const rawJson = localStorage.getItem(SIBIKA_CONFIG.STORAGE_KEY);
        if (rawJson) {
            const parsed = JSON.parse(rawJson);
            if (applyStorageEnvelope(parsed, false)) {
                return db;
            }
        }
    } catch (e) {}
    db = normalizeDbStructure(INITIAL_DEMO_DB, true);
    reconcileAllModulesWithMasterSiswa();
    return db;
}

function updateDbStatusIndicator(savedAtIso) {
    const badge = document.getElementById('localDbStatusBadge');
    if (!badge) return;
    const timeText = savedAtIso
        ? new Date(savedAtIso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : '';
    badge.innerHTML = `
        <span class="w-2 h-2 rounded-full bg-emerald-500"></span>
        Database Lokal Aktif &bull; Tersimpan ${timeText ? `(${timeText})` : 'Otomatis'}
    `;
}

function updateCloudStatusIndicators() {
    const badges = [
        document.getElementById('cloudSyncBadgeHeader'),
        document.getElementById('cloudSyncBadgeFooter')
    ].filter(Boolean);

    let dotClass = 'bg-slate-400';
    let pillClass = 'bg-slate-100 text-slate-700 border-slate-300';
    let label = 'Mode Lokal (Offline)';

    if (isCloudConfigured()) {
        if (cloudConfig.lastSyncStatus === 'syncing') {
            dotClass = 'bg-indigo-500 animate-pulse';
            pillClass = 'bg-indigo-50 text-indigo-700 border-indigo-200';
            label = 'Menyinkronkan...';
        } else if (cloudConfig.lastSyncStatus === 'ok' && !pendingSyncFlag) {
            dotClass = 'bg-emerald-500';
            pillClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
            const t = cloudConfig.lastSyncAt
                ? new Date(cloudConfig.lastSyncAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
                : '';
            label = `Spreadsheet Sinkron${t ? ` (${t})` : ''}`;
        } else if (pendingSyncFlag) {
            dotClass = 'bg-amber-500';
            pillClass = 'bg-amber-50 text-amber-800 border-amber-200';
            label = 'Perubahan Belum Tersinkron';
        } else if (cloudConfig.lastSyncStatus === 'error' || cloudConfig.lastSyncStatus === 'offline') {
            dotClass = 'bg-rose-500';
            pillClass = 'bg-rose-50 text-rose-700 border-rose-200';
            label = navigator.onLine ? 'Gagal Koneksi Sheet' : 'Sedang Offline';
        } else {
            dotClass = 'bg-teal-500';
            pillClass = 'bg-teal-50 text-teal-800 border-teal-200';
            label = 'Sheet Terhubung';
        }
    }

    badges.forEach(el => {
        el.className = `inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-semibold transition cursor-pointer ${pillClass}`;
        el.innerHTML = `<span class="w-2 h-2 rounded-full ${dotClass}"></span><span>${escapeHtml(label)}</span>`;
        el.title = cloudConfig.lastSyncMessage || label;
    });
}

function persistLocalDatabase(options = {}) {
    const skipCloudSync = Boolean(options.skipCloudSync);
    const envelope = buildStorageEnvelope();
    try {
        localStorage.setItem(SIBIKA_CONFIG.STORAGE_KEY, JSON.stringify(envelope));
    } catch (e) {
        showToast('Penyimpanan browser penuh. Segera sinkronkan ke Spreadsheet atau ekspor JSON.', 'warning');
    }
    writeIndexedDbBackup(envelope);
    updateDbStatusIndicator(envelope.savedAt);

    if (!skipCloudSync && isCloudConfigured()) {
        setPendingSync(true);
        if (cloudConfig.autoSync && navigator.onLine) {
            scheduleCloudPush();
        }
    }
}

async function hydrateFromIndexedDbIfNeeded() {
    const hasLocal = Boolean(localStorage.getItem(SIBIKA_CONFIG.STORAGE_KEY));
    const idbEnvelope = await readIndexedDbBackup();
    if (!hasLocal && idbEnvelope) {
        if (applyStorageEnvelope(idbEnvelope, false)) {
            try {
                localStorage.setItem(SIBIKA_CONFIG.STORAGE_KEY, JSON.stringify(buildStorageEnvelope()));
            } catch (e) {}
            applyDarkModeClass();
            applyPrintPageStyle();
            renderApp();
            updateDbStatusIndicator(idbEnvelope.savedAt);
        }
    } else if (!hasLocal && !idbEnvelope) {
        persistLocalDatabase({ skipCloudSync: true });
    } else {
        try {
            const currentEnv = JSON.parse(localStorage.getItem(SIBIKA_CONFIG.STORAGE_KEY) || '{}');
            updateDbStatusIndicator(currentEnv.savedAt);
        } catch (e) {}
    }
    updateCloudStatusIndicators();

    // Auto-pull dari Google Spreadsheet saat aplikasi pertama kali dibuka jika sudah dikonfigurasi
    if (isCloudConfigured() && navigator.onLine && !pendingSyncFlag) {
        pullFromCloud({ silent: true });
    }
}

/* ----------------------------------------------------------------------------
   D. API CLIENT GOOGLE APPS SCRIPT (BACKEND 1 FILE SPREADSHEET)
   Menggunakan Content-Type: text/plain;charset=utf-8 agar bebas CORS Preflight
   ---------------------------------------------------------------------------- */
async function callCloudApi(payload, timeoutMs = 25000) {
    if (!isCloudConfigured()) {
        throw new Error('URL Web App Google Spreadsheet belum dikonfigurasi.');
    }
    const url = cloudConfig.webAppUrl.trim();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const bodyObj = {
            ...payload,
            token: cloudConfig.apiToken || '',
            app: SIBIKA_CONFIG.APP_ID,
            actorRole: typeof currentRole !== 'undefined' ? (ROLE_LABELS[currentRole] || currentRole) : 'System'
        };

        const res = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'text/plain;charset=utf-8'
            },
            body: JSON.stringify(bodyObj),
            redirect: 'follow',
            signal: controller.signal
        });

        const text = await res.text();
        let data;
        try {
            data = JSON.parse(text);
        } catch (parseErr) {
            throw new Error('Respons server bukan JSON. Pastikan Web App di-deploy dengan akses "Anyone" (Siapa saja).');
        }
        if (!data || data.ok === false) {
            throw new Error(data?.error || 'Operasi backend Google Spreadsheet gagal.');
        }
        return data;
    } catch (err) {
        if (err && err.name === 'AbortError') {
            throw new Error('Waktu tunggu koneksi habis (timeout). Periksa koneksi internet Anda.');
        }
        throw err;
    } finally {
        clearTimeout(timer);
    }
}

function scheduleCloudPush(delayMs = 1200) {
    if (_pushTimer) clearTimeout(_pushTimer);
    _pushTimer = setTimeout(() => {
        if (isCloudConfigured() && cloudConfig.autoSync && navigator.onLine) {
            pushAllToCloud({ silent: true });
        }
    }, delayMs);
}

async function pingCloud() {
    if (!isCloudConfigured()) {
        showToast('Masukkan URL Web App Google Apps Script terlebih dahulu.', 'warning');
        return false;
    }
    cloudConfig.lastSyncStatus = 'syncing';
    cloudConfig.lastSyncMessage = 'Menguji koneksi ke Google Spreadsheet...';
    saveCloudConfig();
    try {
        const res = await callCloudApi({ action: 'ping' }, 15000);
        cloudConfig.lastSyncStatus = 'ok';
        cloudConfig.lastSyncMessage = `Terhubung ke "${res.spreadsheetName || 'Google Spreadsheet'}" (${res.sheetCount || 0} sheet).`;
        saveCloudConfig();
        showToast(cloudConfig.lastSyncMessage);
        return res;
    } catch (err) {
        cloudConfig.lastSyncStatus = 'error';
        cloudConfig.lastSyncMessage = err.message;
        saveCloudConfig();
        showToast(`Gagal terhubung: ${err.message}`, 'error');
        return null;
    }
}

async function pullFromCloud(options = {}) {
    const silent = Boolean(options.silent);
    if (!isCloudConfigured() || _isPulling) return false;
    _isPulling = true;
    cloudConfig.lastSyncStatus = 'syncing';
    cloudConfig.lastSyncMessage = 'Menarik data terbaru dari Google Spreadsheet...';
    saveCloudConfig();

    try {
        const res = await callCloudApi({ action: 'pullAll' }, 30000);
        if (res.data) {
            db = createEmptyDb();
            applyStorageEnvelope({ db: res.data, settings: res.settings || {} }, true);
            persistLocalDatabase({ skipCloudSync: true });
            setPendingSync(false);
            applyDarkModeClass();
            applyPrintPageStyle();
            if (typeof renderApp === 'function') renderApp();
        }
        cloudConfig.lastSyncAt = new Date().toISOString();
        cloudConfig.lastSyncStatus = 'ok';
        cloudConfig.lastSyncMessage = `Tarik data berhasil (${db.siswa.length} murid, ${db.konseling.length} konseling, ${db.akpd.length} AKPD).`;
        saveCloudConfig();
        if (!silent) showToast(cloudConfig.lastSyncMessage);
        return true;
    } catch (err) {
        cloudConfig.lastSyncStatus = navigator.onLine ? 'error' : 'offline';
        cloudConfig.lastSyncMessage = `Gagal menarik data: ${err.message}`;
        saveCloudConfig();
        if (!silent) showToast(cloudConfig.lastSyncMessage, 'error');
        return false;
    } finally {
        _isPulling = false;
    }
}

async function pushAllToCloud(options = {}) {
    const silent = Boolean(options.silent);
    if (!isCloudConfigured() || _isPushing) return false;
    _isPushing = true;
    cloudConfig.lastSyncStatus = 'syncing';
    cloudConfig.lastSyncMessage = 'Mengirim seluruh data ke Google Spreadsheet...';
    saveCloudConfig();

    try {
        const envelope = buildStorageEnvelope();
        const res = await callCloudApi({
            action: 'pushAll',
            data: envelope.db,
            settings: envelope.settings
        }, 45000);

        setPendingSync(false);
        cloudConfig.lastSyncAt = new Date().toISOString();
        cloudConfig.lastSyncStatus = 'ok';
        cloudConfig.lastSyncMessage = res.message || `Sinkronisasi ke Spreadsheet berhasil (${db.siswa.length} murid).`;
        saveCloudConfig();
        if (!silent) showToast(cloudConfig.lastSyncMessage);
        return true;
    } catch (err) {
        cloudConfig.lastSyncStatus = navigator.onLine ? 'error' : 'offline';
        cloudConfig.lastSyncMessage = `Gagal mengirim data: ${err.message}`;
        saveCloudConfig();
        if (!silent) showToast(cloudConfig.lastSyncMessage, 'error');
        return false;
    } finally {
        _isPushing = false;
    }
}

async function rebuildCloudReports() {
    if (!isCloudConfigured()) {
        showToast('Hubungkan ke Google Spreadsheet terlebih dahulu.', 'warning');
        return false;
    }
    try {
        const res = await callCloudApi({ action: 'rebuildReports' }, 30000);
        showToast(res.message || 'Sheet RINGKASAN_LAPORAN & REKAP_MURID_LAPORAN diperbarui.');
        return true;
    } catch (err) {
        showToast(`Gagal memperbarui laporan: ${err.message}`, 'error');
        return false;
    }
}

async function verifyRoleCodeOnServer(role, code) {
    if (!isCloudConfigured() || !navigator.onLine) {
        return { verified: code === PATENT_ROLE_CODES[role], source: 'local' };
    }
    try {
        const res = await callCloudApi({ action: 'verifyRole', role, code }, 12000);
        return { verified: Boolean(res.verified), source: 'server' };
    } catch (err) {
        // Fallback offline bila server tidak terjangkau
        return { verified: code === PATENT_ROLE_CODES[role], source: 'local_fallback' };
    }
}

/* ----------------------------------------------------------------------------
   E. EKSPOR & IMPOR CADANGAN JSON
   ---------------------------------------------------------------------------- */
function exportDatabaseBackupJSON() {
    const envelope = buildStorageEnvelope();
    const blob = new Blob([JSON.stringify(envelope, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `Database_SIBIKA_SR3_Sulsel_${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Database lokal (.JSON) berhasil diekspor.');
}

function openRestoreDatabaseModal() {
    openModal(
        'Impor Database SIBIKA (.JSON — Mengganti Data Sebelumnya)',
        `
        <div class="space-y-3 text-xs">
            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
                <p class="font-semibold">Perhatian — Penggantian Penuh Data (Replace):</p>
                <p>Mengimpor file cadangan <strong>.JSON</strong> akan <strong>mengganti seluruh data sebelumnya</strong> dengan isi file baru, menyinkronkan ke <strong>Data Induk Murid</strong>, dan jika terhubung akan mendorong pembaruan ke Google Spreadsheet.</p>
            </div>
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Pilih File Cadangan (.JSON)</label>
                <input type="file" id="restoreJsonFileInput" accept=".json,application/json" class="w-full p-2 border border-slate-300 rounded-xl text-xs bg-white">
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="processRestoreDatabaseJSON()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 text-white text-xs font-semibold">Ganti &amp; Muat Database JSON</button>
        `
    );
}

function processRestoreDatabaseJSON() {
    const input = document.getElementById('restoreJsonFileInput');
    if (!input || !input.files || !input.files[0]) {
        showToast('Pilih file .JSON terlebih dahulu.', 'error');
        return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const parsed = JSON.parse(e.target.result);
            db = createEmptyDb();
            selectedTerpaduSiswaId = '';
            selectedRaporSiswaId = '';
            if (!applyStorageEnvelope(parsed, true)) {
                throw new Error('Format file JSON tidak valid.');
            }
            reconcileAllModulesWithMasterSiswa();
            persistLocalDatabase();
            applyDarkModeClass();
            applyPrintPageStyle();
            closeModal();
            renderApp();
            showToast('Database JSON baru berhasil dimuat & disinkronkan.');
        } catch (err) {
            showToast('File .JSON tidak valid atau rusak.', 'error');
        }
    };
    reader.readAsText(input.files[0]);
}

/* ----------------------------------------------------------------------------
   F. MODAL PENGATURAN KONEKSI GOOGLE SPREADSHEET (BACKEND)
   ---------------------------------------------------------------------------- */
function openCloudSyncModal() {
    const stats = {
        siswa: db.siswa.length,
        konseling: db.konseling.length,
        insiden: db.insiden.length,
        monitoring: db.monitoring.length,
        layanan: db.layanan_harian.length,
        akpd: db.akpd.length,
        absensi: db.absensi_bulanan.length,
        perilaku: db.perilaku.length,
        rapor: db.rapor_bk.length,
        korban: db.perlindungan_korban.length
    };

    const configured = isCloudConfigured();
    openModal(
        'Koneksi Backend Google Spreadsheet (Database & Laporan)',
        `
        <div class="space-y-3 text-xs">
            <div class="p-3 rounded-xl border ${configured && cloudConfig.lastSyncStatus === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-indigo-50 border-indigo-200 text-indigo-900'} space-y-1">
                <p class="font-semibold">Status Saat Ini: ${escapeHtml(cloudConfig.lastSyncMessage || 'Mode Lokal')}</p>
                <p class="text-[11px]">
                    Data Lokal: <strong>${stats.siswa}</strong> Murid &bull; <strong>${stats.konseling}</strong> Konseling &bull; <strong>${stats.akpd}</strong> AKPD &bull; <strong>${stats.monitoring}</strong> Monitoring &bull; <strong>${stats.rapor}</strong> Rapor BK
                    ${pendingSyncFlag ? ' &bull; <strong class="text-amber-700">Ada perubahan belum tersinkron!</strong>' : ''}
                </p>
                ${cloudConfig.lastSyncAt ? `<p class="text-[11px]">Sinkronisasi terakhir: ${escapeHtml(new Date(cloudConfig.lastSyncAt).toLocaleString('id-ID'))}</p>` : ''}
            </div>

            <div class="space-y-2.5">
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">URL Web App Google Apps Script *</label>
                    <input type="url" id="cloudWebAppUrlInput" value="${escapeAttr(cloudConfig.webAppUrl || '')}"
                        placeholder="https://script.google.com/macros/s/AKfycb.../exec"
                        class="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs outline-none focus:border-indigo-600">
                    <p class="text-[11px] text-slate-500 mt-1">Didapat setelah men-deploy <code>backend/Code.gs</code> di dalam Google Spreadsheet Anda.</p>
                </div>
                <div>
                    <label class="block font-semibold text-slate-700 mb-1">Token Keamanan API (Opsional)</label>
                    <input type="password" id="cloudApiTokenInput" value="${escapeAttr(cloudConfig.apiToken || '')}"
                        placeholder="Kosongkan jika tidak diaktifkan di Script Properties"
                        class="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs outline-none focus:border-indigo-600">
                </div>
                <label class="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                    <input type="checkbox" id="cloudAutoSyncCheck" ${cloudConfig.autoSync ? 'checked' : ''} class="w-4 h-4 rounded">
                    <span>Sinkronisasi otomatis (Auto-Sync) ke Spreadsheet setiap ada perubahan data</span>
                </label>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <button type="button" onclick="saveAndTestCloudConfig()" class="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold">
                    Simpan &amp; Tes Koneksi
                </button>
                <button type="button" onclick="saveCloudConfigFromModal(); pullFromCloud({ silent: false });" class="px-3 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-semibold">
                    Tarik Data dari Sheet (&darr;)
                </button>
                <button type="button" onclick="confirmPushAllToCloud()" class="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                    Kirim Semua Data ke Sheet (&uarr;)
                </button>
                <button type="button" onclick="saveCloudConfigFromModal(); rebuildCloudReports();" class="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-semibold">
                    Perbarui Tab Laporan di Sheet
                </button>
            </div>

            <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] space-y-1">
                <p class="font-semibold">Tips Penting:</p>
                <ul class="list-disc pl-4 space-y-0.5">
                    <li>Setelah pertama kali menghubungkan Spreadsheet yang masih kosong, klik <strong>Kirim Semua Data ke Sheet (&uarr;)</strong> untuk mengisi semua tab.</li>
                    <li>Di perangkat baru (HP Wali Kelas / Wali Asuh), cukup masukkan URL Web App yang sama lalu klik <strong>Tarik Data dari Sheet (&darr;)</strong>.</li>
                    <li>Untuk menonaktifkan koneksi cloud dan kembali ke mode lokal, kosongkan URL lalu simpan.</li>
                </ul>
            </div>
        </div>
        `,
        `
        ${configured ? `<button type="button" onclick="disconnectCloud()" class="w-full sm:w-auto px-4 py-2 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">Putuskan Koneksi</button>` : ''}
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold">Tutup</button>
        `
    );
}

function saveCloudConfigFromModal() {
    const urlInput = document.getElementById('cloudWebAppUrlInput');
    const tokenInput = document.getElementById('cloudApiTokenInput');
    const autoCheck = document.getElementById('cloudAutoSyncCheck');
    if (urlInput) cloudConfig.webAppUrl = urlInput.value.trim();
    if (tokenInput) cloudConfig.apiToken = tokenInput.value.trim();
    if (autoCheck) cloudConfig.autoSync = Boolean(autoCheck.checked);
    saveCloudConfig();
}

async function saveAndTestCloudConfig() {
    saveCloudConfigFromModal();
    if (!cloudConfig.webAppUrl) {
        cloudConfig.lastSyncStatus = 'local';
        cloudConfig.lastSyncMessage = 'Mode Lokal (belum dihubungkan ke Google Spreadsheet)';
        saveCloudConfig();
        showToast('Beralih ke mode lokal.');
        return;
    }
    if (!isCloudConfigured()) {
        showToast('Format URL tidak valid. Pastikan diawali https://script.google.com/macros/s/ dan diakhiri /exec', 'error');
        return;
    }
    await pingCloud();
}

function confirmPushAllToCloud() {
    saveCloudConfigFromModal();
    if (!isCloudConfigured()) {
        showToast('Masukkan URL Web App terlebih dahulu.', 'warning');
        return;
    }
    showConfirm(
        'Kirim & Timpa Data ke Google Spreadsheet',
        `Seluruh data yang tampil di perangkat ini (${db.siswa.length} murid, ${db.konseling.length} konseling, ${db.akpd.length} AKPD, dll.) akan disinkronkan ke Google Spreadsheet dan memperbarui tab laporan otomatis. Lanjutkan?`,
        async () => {
            await pushAllToCloud({ silent: false });
        },
        'Ya, Kirim ke Spreadsheet'
    );
}

function disconnectCloud() {
    cloudConfig.webAppUrl = '';
    cloudConfig.apiToken = '';
    cloudConfig.lastSyncStatus = 'local';
    cloudConfig.lastSyncMessage = 'Koneksi diputuskan — Mode Lokal aktif';
    setPendingSync(false);
    saveCloudConfig();
    closeModal();
    showToast('Koneksi Google Spreadsheet diputuskan. Aplikasi berjalan dalam mode lokal.');
}

/* ----------------------------------------------------------------------------
   G. HAPUS DATA PER MODUL / LAYANAN
   ---------------------------------------------------------------------------- */
function clearModuleData(moduleKey, moduleLabel) {
    showConfirm(
        `Kosongkan Data ${moduleLabel}`,
        `Anda akan menghapus seluruh data khusus pada layanan "${moduleLabel}". Data pada tugas/layanan lain TIDAK akan terpengaruh. Lanjutkan?`,
        () => {
            switch (moduleKey) {
                case 'siswa':
                    db.siswa = [];
                    db.absensi_bulanan = [];
                    db.rapor_bk = [];
                    selectedTerpaduSiswaId = '';
                    selectedRaporSiswaId = '';
                    break;
                case 'konseling':
                    db.konseling = [];
                    break;
                case 'insiden':
                    db.insiden = [];
                    db.pihak_terlibat = [];
                    break;
                case 'monitoring':
                    db.monitoring = [];
                    break;
                case 'layanan_harian':
                    db.layanan_harian = [];
                    break;
                case 'akpd':
                    db.akpd = [];
                    break;
                case 'absensi':
                    db.absensi_bulanan = [];
                    break;
                case 'perilaku':
                    db.perilaku = [];
                    break;
                case 'rapor_bk':
                    db.rapor_bk = [];
                    break;
                case 'catatan_khusus':
                    db.catatan_khusus = [];
                    break;
                case 'perlindungan_korban':
                    db.perlindungan_korban = [];
                    break;
            }
            persistLocalDatabase();
            renderApp();
            showToast(`Data layanan "${moduleLabel}" berhasil dikosongkan.`);
        }
    );
}

/* Event Listener Otomatis */
window.addEventListener('beforeunload', () => {
    persistLocalDatabase({ skipCloudSync: true });
});

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
        persistLocalDatabase({ skipCloudSync: true });
    }
});

window.addEventListener('storage', (event) => {
    if (event.key === SIBIKA_CONFIG.STORAGE_KEY && event.newValue) {
        try {
            const parsed = JSON.parse(event.newValue);
            if (applyStorageEnvelope(parsed, false)) {
                applyDarkModeClass();
                applyPrintPageStyle();
                if (typeof renderApp === 'function') renderApp();
                updateDbStatusIndicator(parsed.savedAt);
            }
        } catch (e) {}
    }
});

window.addEventListener('online', () => {
    updateCloudStatusIndicators();
    if (isCloudConfigured() && cloudConfig.autoSync) {
        if (pendingSyncFlag) {
            pushAllToCloud({ silent: false });
        } else {
            pullFromCloud({ silent: true });
        }
    }
});

window.addEventListener('offline', () => {
    cloudConfig.lastSyncStatus = 'offline';
    cloudConfig.lastSyncMessage = 'Koneksi internet terputus — perubahan disimpan lokal.';
    updateCloudStatusIndicators();
});
