/* ============================================================================
   SIBIKA — Utilitas Umum, Sanitasi Keamanan (XSS), ID Unik, Modal & Toast
   ============================================================================ */

let _idCounter = 0;

function generateId(prefix = 'ID') {
    _idCounter = (_idCounter + 1) % 10000;
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    return `${prefix}-${Date.now()}-${String(_idCounter).padStart(3, '0')}-${rand}`;
}

function escapeHtml(val) {
    if (val === null || val === undefined) return '';
    return String(val)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function escapeAttr(val) {
    return escapeHtml(val);
}

// Escape aman untuk argumen di dalam onclick="fn('...')"
function escapeJsStr(val) {
    if (val === null || val === undefined) return '';
    return String(val)
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/"/g, '&quot;')
        .replace(/\r/g, '')
        .replace(/\n/g, ' ');
}

function normalizeNameKey(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/[.,'"`’]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function getTodayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function formatIndonesianDate(isoStr) {
    if (!isoStr) {
        const d = new Date();
        return `${d.getDate()} ${BULAN_INDO[d.getMonth()]} ${d.getFullYear()}`;
    }
    const clean = String(isoStr).trim().slice(0, 10);
    const parts = clean.split('-');
    if (parts.length !== 3) return String(isoStr);
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);
    if (isNaN(y) || isNaN(m) || isNaN(d) || m < 0 || m > 11) return String(isoStr);
    return `${d} ${BULAN_INDO[m]} ${y}`;
}

function formatExcelDateToISO(rawVal, fallback = '') {
    if (rawVal === null || rawVal === undefined || rawVal === '') {
        return fallback || getTodayISO();
    }
    if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
        const y = rawVal.getFullYear();
        const m = String(rawVal.getMonth() + 1).padStart(2, '0');
        const d = String(rawVal.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
    if (typeof rawVal === 'number' && isFinite(rawVal) && rawVal > 20000 && rawVal < 80000) {
        // Konversi serial date Excel (epoch 1899-12-30)
        const utcMs = Math.round((rawVal - 25569) * 86400 * 1000);
        const d = new Date(utcMs);
        if (!isNaN(d.getTime())) {
            const y = d.getUTCFullYear();
            const m = String(d.getUTCMonth() + 1).padStart(2, '0');
            const day = String(d.getUTCDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }
    }
    const str = String(rawVal).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
        return str.slice(0, 10);
    }
    // Format DD/MM/YYYY atau DD-MM-YYYY
    const mDMY = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (mDMY) {
        const day = mDMY[1].padStart(2, '0');
        const month = mDMY[2].padStart(2, '0');
        return `${mDMY[3]}-${month}-${day}`;
    }
    return str || fallback || getTodayISO();
}

function formatExcelMonth(rawVal, fallback = '') {
    if (rawVal === null || rawVal === undefined || rawVal === '') return fallback;
    if (rawVal instanceof Date && !isNaN(rawVal.getTime())) {
        return `${rawVal.getFullYear()}-${String(rawVal.getMonth() + 1).padStart(2, '0')}`;
    }
    if (typeof rawVal === 'number' && rawVal > 20000 && rawVal < 80000) {
        const iso = formatExcelDateToISO(rawVal, fallback);
        return iso.slice(0, 7);
    }
    const str = String(rawVal).trim();
    if (/^\d{4}-\d{2}/.test(str)) return str.slice(0, 7);
    return fallback || str;
}

function safeNumber(val, fallback = 0) {
    if (val === null || val === undefined || val === '') return fallback;
    const n = Number(String(val).replace(',', '.').trim());
    return isFinite(n) ? n : fallback;
}

function generateVictimCodeFromSiswa(s, fallbackIndex = '') {
    if (!s) return `KORBAN-SR3-${String(fallbackIndex || '001').slice(-4).toUpperCase()}`;
    const rawSeed = `${s.nis || ''}${s.nisn || ''}${s.id_siswa || ''}`;
    let hash = 0;
    for (let i = 0; i < rawSeed.length; i++) {
        hash = ((hash << 5) - hash) + rawSeed.charCodeAt(i);
        hash |= 0;
    }
    const codeNum = String(Math.abs(hash) % 9000 + 1000);
    const kelasCode = (s.kelas || 'SR3').replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4);
    return `KBN-${kelasCode}-${codeNum}`;
}

function normalizeKondisiRiilKeluarga(s) {
    if (!s) return { kategori: 'Lengkap', detail: '' };
    const rawCat = (s.kondisiKeluarga || s.kondisi_keluarga || '').toString().trim();
    const rawDet = (s.kondisiKeluargaDetail || s.kondisi_riil_keluarga || '').toString().trim();
    if (!rawCat && !rawDet) return { kategori: 'Lengkap', detail: '' };

    const matched = KONDISI_RIIL_OPTIONS.find(opt => opt.toLowerCase() === rawCat.toLowerCase());
    if (matched) {
        return { kategori: matched, detail: rawDet };
    }

    const low = rawCat.toLowerCase();
    if (low.includes('yatim piatu')) return { kategori: 'Yatim Piatu', detail: rawDet || (rawCat.toLowerCase() === 'yatim piatu' ? '' : rawCat) };
    if (low.includes('yatim')) return { kategori: 'Yatim', detail: rawDet || (rawCat.toLowerCase() === 'yatim' ? '' : rawCat) };
    if (low.includes('piatu')) return { kategori: 'Piatu', detail: rawDet || (rawCat.toLowerCase() === 'piatu' ? '' : rawCat) };
    if (low.includes('wali')) return { kategori: 'Tinggal Bersama Wali', detail: rawDet || rawCat };
    if (low.includes('lengkap')) return { kategori: 'Lengkap', detail: rawDet };

    const combinedDetail = rawCat && rawDet && rawCat !== rawDet
        ? `${rawCat} — ${rawDet}`
        : (rawDet || rawCat);
    return { kategori: 'Lainnya', detail: combinedDetail };
}

function formatKondisiRiilDisplay(s, includeDetail = true) {
    const { kategori, detail } = normalizeKondisiRiilKeluarga(s);
    if (!kategori && !detail) return '-';
    if (includeDetail && detail) {
        return `${kategori} (${detail})`;
    }
    return kategori || '-';
}

function getKondisiRiilBadgeClass(kategori) {
    switch (kategori) {
        case 'Lengkap':
            return 'bg-emerald-50 text-emerald-800 border-emerald-200';
        case 'Yatim':
            return 'bg-amber-50 text-amber-800 border-amber-200';
        case 'Piatu':
            return 'bg-purple-50 text-purple-800 border-purple-200';
        case 'Yatim Piatu':
            return 'bg-rose-50 text-rose-800 border-rose-200';
        case 'Tinggal Bersama Wali':
            return 'bg-teal-50 text-teal-800 border-teal-200';
        default:
            return 'bg-slate-100 text-slate-700 border-slate-200';
    }
}

/* Modal, Confirm & Toast */
function openModal(title, bodyHtml, footerHtml = '') {
    const titleEl = document.getElementById('appModalTitle');
    const bodyEl = document.getElementById('appModalBody');
    const footerEl = document.getElementById('appModalFooter');
    const backdrop = document.getElementById('appModalBackdrop');
    if (!backdrop) return;
    if (titleEl) titleEl.textContent = title;
    if (bodyEl) bodyEl.innerHTML = bodyHtml;
    if (footerEl) footerEl.innerHTML = footerHtml;
    backdrop.classList.remove('hidden');
    backdrop.classList.add('flex');
}

function closeModal() {
    const backdrop = document.getElementById('appModalBackdrop');
    if (!backdrop) return;
    backdrop.classList.add('hidden');
    backdrop.classList.remove('flex');
}

function showConfirm(title, message, onConfirmCallback, confirmLabel = 'Ya, Lanjutkan') {
    openModal(
        title,
        `<p class="text-slate-700 leading-relaxed text-xs sm:text-sm">${escapeHtml(message)}</p>`,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold">Batal</button>
        <button type="button" id="confirmModalYesBtn" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">${escapeHtml(confirmLabel)}</button>
        `
    );
    setTimeout(() => {
        const yesBtn = document.getElementById('confirmModalYesBtn');
        if (yesBtn) {
            yesBtn.onclick = () => {
                closeModal();
                if (typeof onConfirmCallback === 'function') onConfirmCallback();
            };
        }
    }, 20);
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    const bgClass =
        type === 'error'
            ? 'bg-rose-600'
            : type === 'warning'
            ? 'bg-amber-600'
            : type === 'info'
            ? 'bg-indigo-600'
            : 'bg-emerald-600';
    toast.className = `${bgClass} text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-medium pointer-events-auto transition-all duration-300`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 300);
    }, 3600);
}

// Helper membaca nilai dari baris Excel dengan banyak alias header (spasi, underscore, kapitalisasi)
function getExcelCell(row, aliases) {
    if (!row || typeof row !== 'object') return '';
    // Cek persis dulu
    for (const key of aliases) {
        if (Object.prototype.hasOwnProperty.call(row, key) && row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') {
            return row[key];
        }
    }
    // Cek normalisasi (huruf kecil, hapus spasi/underscore/dash)
    const normMap = new Map();
    Object.keys(row).forEach(k => {
        const nk = k.toLowerCase().replace(/[\s_\-]/g, '');
        if (!normMap.has(nk)) normMap.set(nk, row[k]);
    });
    for (const key of aliases) {
        const nk = key.toLowerCase().replace(/[\s_\-]/g, '');
        const val = normMap.get(nk);
        if (val !== undefined && val !== null && String(val).trim() !== '') {
            return val;
        }
    }
    return '';
}
