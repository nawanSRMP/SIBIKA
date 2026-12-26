/* ============================================================================
   SIBIKA — Modul Cetak PDF Resmi Kemensos RI
   - 1 Kop Surat tunggal (tanpa duplikasi ID)
   - Portrait / Landscape dinamis
   - TTD Kepala Sekolah kanan bawah (opsional & anti terpotong)
   - Pembersihan aman lewat event afterprint
   ============================================================================ */

function applyDarkModeClass() {
    if (darkMode) {
        document.body.classList.add('dark-mode');
    } else {
        document.body.classList.remove('dark-mode');
    }
}

function applyPrintPageStyle() {
    const styleTag = document.getElementById('dynamicPrintPageStyle');
    if (!styleTag) return;
    const orient = printOrientation === 'landscape' ? 'landscape' : 'portrait';
    styleTag.textContent = `
        @media print {
            @page {
                size: A4 ${orient} !important;
                margin: 10mm 12mm !important;
            }
            table, th, td, .print-no-bg, .border, .border-slate-200, .border-slate-300, .border-rose-200 {
                border-width: 0.55px !important;
                border-color: #334155 !important;
            }
            th { font-weight: 700 !important; }
            td { font-weight: 400 !important; }
        }
    `;
}

function buildKepalaSekolahSignatureHTML() {
    if (!includeKepalaSekolahTTD) return '';
    const inputEl = document.getElementById('roleLetterDateInput');
    if (inputEl && inputEl.value) {
        letterDateISO = inputEl.value;
    }
    const tglFormatted = formatIndonesianDate(letterDateISO);
    return `
        <div class="ttd-wrapper">
            <div class="ttd-box">
                <div>Makassar, ${escapeHtml(tglFormatted)}</div>
                <div>${escapeHtml(KEPALA_SEKOLAH_DATA.jabatan)}</div>
                <div style="height: 54px;"></div>
                <div style="font-weight: 700; text-decoration: underline;">${escapeHtml(KEPALA_SEKOLAH_DATA.nama)}</div>
                <div>NIP. ${escapeHtml(KEPALA_SEKOLAH_DATA.nip)}</div>
            </div>
        </div>
    `;
}

function cleanupPrintContainers() {
    document.body.classList.remove('custom-pdf-mode');
    const customContainer = document.getElementById('customPdfContainer');
    if (customContainer) customContainer.innerHTML = '';
    const tempTtd = document.getElementById('tempMainPrintTtd');
    if (tempTtd) tempTtd.remove();
}

window.addEventListener('afterprint', cleanupPrintContainers);

function openPrintOptionsModal(callbackFn) {
    openModal(
        'Pengaturan Cetak PDF Resmi',
        `
        <div class="space-y-3 text-xs">
            <div>
                <label class="block font-semibold text-slate-700 mb-1">Orientasi Halaman PDF</label>
                <div class="grid grid-cols-2 gap-2">
                    <label class="p-2.5 rounded-xl border border-slate-300 flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="modalPrintOrient" value="portrait" ${printOrientation === 'portrait' ? 'checked' : ''}>
                        <span class="font-semibold">Portrait (Tegak)</span>
                    </label>
                    <label class="p-2.5 rounded-xl border border-slate-300 flex items-center gap-2 cursor-pointer">
                        <input type="radio" name="modalPrintOrient" value="landscape" ${printOrientation === 'landscape' ? 'checked' : ''}>
                        <span class="font-semibold">Landscape (Mendatar)</span>
                    </label>
                </div>
            </div>
            <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <label class="inline-flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                    <input type="checkbox" id="modalPrintTtdCheck" ${includeKepalaSekolahTTD ? 'checked' : ''} class="w-4 h-4 rounded">
                    <span>Sertakan Kolom TTD Kepala Sekolah</span>
                </label>
            </div>
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" id="confirmModalPrintBtn" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold">Lanjutkan Cetak PDF</button>
        `
    );
    setTimeout(() => {
        const btn = document.getElementById('confirmModalPrintBtn');
        if (btn) {
            btn.onclick = () => {
                const selectedOrient = document.querySelector('input[name="modalPrintOrient"]:checked')?.value || 'portrait';
                const ttdChecked = document.getElementById('modalPrintTtdCheck')?.checked ?? true;
                setPrintOrientation(selectedOrient);
                setIncludeKepalaSekolahTTD(ttdChecked);
                closeModal();
                setTimeout(() => {
                    if (typeof callbackFn === 'function') callbackFn();
                }, 140);
            };
        }
    }, 25);
}

function triggerPrintWithTitle(titleText) {
    cleanupPrintContainers();
    const titleEl = document.getElementById('globalPrintDocTitle');
    if (titleEl) titleEl.textContent = titleText;
    applyPrintPageStyle();

    if (includeKepalaSekolahTTD) {
        const mainEl = document.getElementById('appMainContainer');
        if (mainEl) {
            const div = document.createElement('div');
            div.id = 'tempMainPrintTtd';
            div.className = 'print-only';
            div.innerHTML = buildKepalaSekolahSignatureHTML();
            mainEl.appendChild(div);
        }
    }
    window.print();
}

function triggerCustomPDFPrint(titleText, innerHtml) {
    cleanupPrintContainers();
    const headerTpl = document.getElementById('globalPrintHeader');
    const customContainer = document.getElementById('customPdfContainer');
    if (!headerTpl || !customContainer) return;

    // Clone kop surat tanpa duplikasi atribut id
    const kopClone = headerTpl.cloneNode(true);
    kopClone.removeAttribute('id');
    kopClone.classList.remove('print-only');
    const titleClone = kopClone.querySelector('#globalPrintDocTitle');
    if (titleClone) {
        titleClone.removeAttribute('id');
        titleClone.textContent = titleText;
    }

    applyPrintPageStyle();
    document.body.classList.add('custom-pdf-mode');
    customContainer.innerHTML = '';
    customContainer.appendChild(kopClone);

    const bodyWrap = document.createElement('div');
    bodyWrap.style.marginTop = '4px';
    bodyWrap.innerHTML = `${innerHtml}${buildKepalaSekolahSignatureHTML()}`;
    customContainer.appendChild(bodyWrap);

    window.print();
}
