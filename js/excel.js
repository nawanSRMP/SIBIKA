/* ============================================================================
   SIBIKA — Template & Importer Excel (.XLSX / .XLS / .CSV) Cerdas
   Mendukung penuh format template baru (spasi) DAN file Excel sekolah
   asli seperti Data_Induk_Siswa_SIBIKA.xlsx & Template_AKPD_SIBIKA.xlsx (underscore).
   ============================================================================ */

const EXCEL_MODULE_TEMPLATES = {
    siswa: {
        title: 'Data Induk Peserta Didik',
        fileName: 'Template_Data_Induk_Murid_SIBIKA.xlsx',
        sheetName: 'Data_Induk_Murid',
        headers: ['NIS', 'NISN', 'Nama', 'JK', 'Kelas', 'Wali Kelas', 'Wali Asuh', 'Kondisi Riil Keluarga', 'Keterangan Kondisi Keluarga', 'Minat Bakat', 'Cita-cita', 'Harapan', 'Status Siswa'],
        sampleRow: {
            'NIS': '2026010',
            'NISN': '0098123499',
            'Nama': 'Contoh Nama Murid',
            'JK': 'L',
            'Kelas': 'VII.1',
            'Wali Kelas': 'Nama Wali Kelas, S.Pd.',
            'Wali Asuh': 'Nama Wali Asuh',
            'Kondisi Riil Keluarga': 'Lengkap',
            'Keterangan Kondisi Keluarga': 'Isi keterangan tambahan bila perlu (wajib jika Lainnya).',
            'Minat Bakat': 'Futsal, Desain Grafis & Komputer',
            'Cita-cita': 'Desainer Multimedia',
            'Harapan': 'Ingin lulus berprestasi dan membanggakan orang tua.',
            'Status Siswa': 'Aktif'
        },
        instructions: [
            ['Kolom Wajib', 'Nama, Kelas'],
            ['Kolom Identitas', 'NIS dan NISN (atau Nama + Kelas) digunakan otomatis untuk mencegah duplikasi data murid saat upload.'],
            ['Format JK', 'Isi L untuk Laki-laki atau P untuk Perempuan.'],
            ['Kondisi Riil Keluarga', 'Pilihan standar: Lengkap, Yatim, Piatu, Yatim Piatu, Tinggal Bersama Wali, atau Lainnya.'],
            ['Kompatibilitas Header', 'Mendukung header dengan spasi maupun underscore (Wali_Kelas, Wali_Asuh, Kondisi_Keluarga, Kondisi_Riil_Keluarga, Minat_Bakat, Cita_Cita, Status).']
        ]
    },
    konseling: {
        title: 'Catatan Layanan Konseling',
        fileName: 'Template_Catatan_Konseling_SIBIKA.xlsx',
        sheetName: 'Catatan_Konseling',
        headers: ['NIS', 'NISN', 'Nama Murid', 'Kelas', 'Tanggal', 'Jenis Layanan', 'Bidang Masalah', 'Topik Masalah', 'Proses Konseling', 'Hasil Konseling', 'Status Kasus'],
        sampleRow: {
            'NIS': '2026001',
            'NISN': '0090000001',
            'Nama Murid': 'Contoh Siswa A (Demo)',
            'Kelas': 'VII.1',
            'Tanggal': '2026-09-01',
            'Jenis Layanan': 'Konseling Individual',
            'Bidang Masalah': 'Pribadi',
            'Topik Masalah': 'Pengaturan jadwal belajar mandiri malam hari di asrama',
            'Proses Konseling': 'Konseli menyusun target harian bersama Guru BK.',
            'Hasil Konseling': 'Konseli berkomitmen menjalankan jadwal belajar 19.30 - 21.00 WITA.',
            'Status Kasus': 'Dalam Pemantauan'
        },
        instructions: [
            ['Pencocokan Murid', 'Isi kolom NIS, NISN, atau Nama Murid (+ Kelas) sesuai Data Induk.'],
            ['Format Tanggal', 'Gunakan format YYYY-MM-DD (atau format tanggal asli Excel).'],
            ['Jenis Layanan', 'Konseling Individual / Konseling Kelompok / Mediasi.'],
            ['Bidang Masalah', 'Pribadi / Sosial / Belajar / Karier.'],
            ['Status Kasus', 'Dalam Pemantauan / Selesai.']
        ]
    },
    insiden: {
        title: 'Catatan Insiden & Pihak Terlibat',
        fileName: 'Template_Catatan_Insiden_SIBIKA.xlsx',
        sheetName: 'Catatan_Insiden',
        headers: ['Tanggal', 'Jenis Insiden', 'Kategori Insiden', 'Lokasi', 'Kronologi', 'Tindakan Awal', 'NIS Pihak Terlibat', 'Nama Pihak Terlibat', 'Kelas', 'Peran Pihak', 'Keterangan Peran'],
        sampleRow: {
            'Tanggal': '2026-09-02',
            'Jenis Insiden': 'Keterlambatan Apel Pagi Asrama',
            'Kategori Insiden': 'Ringan',
            'Lokasi': 'Lapangan Apel Asrama',
            'Kronologi': 'Peserta didik terlambat 10 menit mengikuti apel pagi karena bangun kesiangan.',
            'Tindakan Awal': 'Pembinaan kedisiplinan ringan oleh Wali Asuh.',
            'NIS Pihak Terlibat': '2026001',
            'Nama Pihak Terlibat': 'Contoh Siswa A (Demo)',
            'Kelas': 'VII.1',
            'Peran Pihak': 'Pelaku',
            'Keterangan Peran': 'Peserta didik yang terlambat apel pagi'
        },
        instructions: [
            ['Kategori Insiden', 'Isi Ringan, Sedang, atau Berat.'],
            ['Pihak Terlibat (Opsional)', 'Isi NIS/NISN/Nama Pihak Terlibat dan Peran Pihak (Pelaku / Korban / Saksi).'],
            ['Perlindungan Otomatis', 'Jika Peran Pihak diisi Korban, sistem otomatis membuatkan register tersamar di Perlindungan Korban.']
        ]
    },
    monitoring: {
        title: 'Tindak Lanjut & Monitoring Perkembangan',
        fileName: 'Template_Monitoring_Tindak_Lanjut_SIBIKA.xlsx',
        sheetName: 'Monitoring_Tindak_Lanjut',
        headers: ['NIS', 'NISN', 'Nama Murid', 'Kelas', 'Tanggal', 'Aspek Monitoring', 'Rencana Tindak Lanjut', 'Catatan Perkembangan', 'Progres Persen', 'Status'],
        sampleRow: {
            'NIS': '2026001',
            'NISN': '0090000001',
            'Nama Murid': 'Contoh Siswa A (Demo)',
            'Kelas': 'VII.1',
            'Tanggal': '2026-09-03',
            'Aspek Monitoring': 'Kedisiplinan Jam Belajar Malam',
            'Rencana Tindak Lanjut': 'Pendampingan harian oleh Wali Asuh dan evaluasi mingguan Wali Kelas.',
            'Catatan Perkembangan': 'Mulai hadir tepat waktu di ruang belajar bersama.',
            'Progres Persen': 85,
            'Status': 'Perkembangan Baik'
        },
        instructions: [
            ['Pencocokan Murid', 'Isi NIS, NISN, atau Nama Murid (+ Kelas) sesuai Data Induk.'],
            ['Progres Persen', 'Isi angka 0 sampai 100 (tanpa tanda %).'],
            ['Status', 'Dalam Pemantauan / Perkembangan Baik / Selesai / Mandiri.']
        ]
    },
    layanan_harian: {
        title: 'Rekap Layanan Harian & Klasikal',
        fileName: 'Template_Layanan_Harian_BK_SIBIKA.xlsx',
        sheetName: 'Layanan_Harian',
        headers: ['Tanggal', 'Jam Mulai', 'Jam Selesai', 'Jenis Layanan', 'Bidang Layanan', 'Sasaran', 'Materi Layanan', 'Hasil Evaluasi'],
        sampleRow: {
            'Tanggal': '2026-09-04',
            'Jam Mulai': '08:00',
            'Jam Selesai': '09:30',
            'Jenis Layanan': 'Bimbingan Klasikal',
            'Bidang Layanan': 'Belajar & Karier',
            'Sasaran': 'Kelas VII.1 dan VII.2',
            'Materi Layanan': 'Strategi Belajar Efektif dan Perencanaan Studi Lanjut',
            'Hasil Evaluasi': 'Peserta didik menyusun peta rencana belajar.'
        },
        instructions: [
            ['Format Tanggal', 'YYYY-MM-DD (atau format tanggal asli Excel).'],
            ['Format Jam', 'HH:MM (contoh: 08:00).'],
            ['Jenis Layanan', 'Bimbingan Klasikal / Bimbingan Kelompok / Konsultasi / Kolaborasi.']
        ]
    },
    akpd: {
        title: 'Asesmen AKPD & Kebutuhan Belajar',
        fileName: 'Template_Asesmen_AKPD_SIBIKA.xlsx',
        sheetName: 'Asesmen_AKPD',
        headers: ['NIS', 'Nama_Siswa', 'Kelas', 'Jenis_Asesmen', 'Skor_Pribadi', 'Skor_Sosial', 'Skor_Belajar', 'Skor_Karier', 'Kebutuhan_Belajar', 'Rekomendasi_Belajar'],
        sampleRow: {
            'NIS': '',
            'Nama_Siswa': 'Contoh Siswa A (Demo)',
            'Kelas': 'VII.1',
            'Jenis_Asesmen': 'AKPD Semester Ganjil 2026/2027',
            'Skor_Pribadi': 6,
            'Skor_Sosial': 3,
            'Skor_Belajar': 4,
            'Skor_Karier': 2,
            'Kebutuhan_Belajar': 'Penguatan keterampilan belajar mandiri dan kepercayaan diri.',
            'Rekomendasi_Belajar': 'Diikutsertakan dalam kelompok diskusi aktif dan bimbingan belajar.'
        },
        instructions: [
            ['Pencocokan Murid', 'Mendukung NIS, NISN, Nama_Siswa / Nama Murid, dan Kelas.'],
            ['Skala Skor AKPD', 'Bisa memakai jumlah butir masalah AKPD (0–25, makin kecil makin baik) atau skala 0–100. Sistem otomatis mengenali skalanya saat menyusun Rapor BK!'],
            ['Baris Kosong', 'Baris yang skor dan kebutuhan belajarnya kosong akan otomatis dilewati saat impor.']
        ]
    },
    absensi: {
        title: 'Rekap Absensi Bulanan Murid',
        fileName: 'Template_Absensi_Bulanan_SIBIKA.xlsx',
        sheetName: 'Absensi_Bulanan',
        headers: ['Bulan', 'NIS', 'NISN', 'Nama Murid', 'Kelas', 'Hadir', 'Sakit', 'Izin', 'Alpa', 'Keterangan'],
        sampleRow: {
            'Bulan': '2026-12',
            'NIS': '2026001',
            'NISN': '0090000001',
            'Nama Murid': 'Contoh Siswa A (Demo)',
            'Kelas': 'VII.1',
            'Hadir': 22,
            'Sakit': 0,
            'Izin': 0,
            'Alpa': 0,
            'Keterangan': 'Hadir penuh seluruh hari efektif'
        },
        instructions: [
            ['Format Bulan', 'YYYY-MM (contoh: 2026-12). Jika kosong mengikuti bulan terpilih di layar.'],
            ['Pencocokan Murid', 'Isi NIS, NISN, atau Nama Murid (+ Kelas) sesuai Data Induk.'],
            ['Angka Kehadiran', 'Isi jumlah hari Hadir, Sakit, Izin, dan Alpa berupa angka bulat.']
        ]
    },
    rapor_bk: {
        title: 'Rapor Bimbingan dan Konseling',
        fileName: 'Template_Rapor_BK_SIBIKA.xlsx',
        sheetName: 'Rapor_BK',
        headers: [
            'NIS', 'NISN', 'Nama Murid', 'Kelas', 'Semester', 'Tahun Ajaran', 'Profil Potensi',
            'Nilai Pribadi', 'Deskripsi Pribadi', 'Nilai Sosial', 'Deskripsi Sosial',
            'Nilai Belajar', 'Deskripsi Belajar', 'Nilai Karier', 'Deskripsi Karier',
            'Kedisiplinan Kemandirian', 'Pengelolaan Emosi', 'Interaksi Adaptasi',
            'Rekap Keikutsertaan', 'Catatan Positif', 'Aspek Ditingkatkan',
            'Rekomendasi BK', 'Rencana Tindak Lanjut', 'Refleksi Siswa', 'Target Semester Berikut'
        ],
        sampleRow: {
            'NIS': '2026001',
            'NISN': '0090000001',
            'Nama Murid': 'Contoh Siswa A (Demo)',
            'Kelas': 'VII.1',
            'Semester': 'Ganjil',
            'Tahun Ajaran': '2026/2027',
            'Profil Potensi': 'Memiliki minat olahraga dan sains.',
            'Nilai Pribadi': 'Baik (82)',
            'Deskripsi Pribadi': 'Mampu mengenali potensi diri dan bersikap santun.',
            'Nilai Sosial': 'Sangat Baik (88)',
            'Deskripsi Sosial': 'Mudah bekerja sama dan peduli terhadap teman.',
            'Nilai Belajar': 'Baik (84)',
            'Deskripsi Belajar': 'Tekun mengerjakan tugas dan aktif berdiskusi.',
            'Nilai Karier': 'Baik (84)',
            'Deskripsi Karier': 'Memiliki orientasi cita-cita yang jelas.',
            'Kedisiplinan Kemandirian': 'Disiplin mengikuti tata tertib sekolah dan asrama.',
            'Pengelolaan Emosi': 'Tenang dan mampu menyampaikan pendapat dengan baik.',
            'Interaksi Adaptasi': 'Beradaptasi dengan sangat baik di lingkungan berasrama.',
            'Rekap Keikutsertaan': 'Mengikuti seluruh layanan klasikal dan pemetaan AKPD.',
            'Catatan Positif': 'Aktif dalam kegiatan literasi sekolah.',
            'Aspek Ditingkatkan': 'Kepercayaan diri saat berbicara di forum besar.',
            'Rekomendasi BK': 'Diikutsertakan dalam kelompok diskusi aktif.',
            'Rencana Tindak Lanjut': 'Pendampingan bersama wali kelas dan wali asuh.',
            'Refleksi Siswa': 'Saya ingin terus melatih keberanian berbicara di depan umum.',
            'Target Semester Berikut': 'Meningkatkan prestasi belajar dan keaktifan positif.'
        },
        instructions: [
            ['Pencocokan Murid', 'Isi NIS, NISN, atau Nama Murid (+ Kelas) sesuai Data Induk.'],
            ['Semester', 'Isi Ganjil atau Genap.']
        ]
    },
    catatan_khusus: {
        title: 'Koordinasi & Catatan Khusus Lintas Peran',
        fileName: 'Template_Catatan_Lintas_Peran_SIBIKA.xlsx',
        sheetName: 'Catatan_Lintas_Peran',
        headers: ['Tanggal', 'Tujuan Peran', 'NIS', 'NISN', 'Nama Murid', 'Kelas', 'Isi Catatan'],
        sampleRow: {
            'Tanggal': '2026-09-05',
            'Tujuan Peran': 'Wali Kelas',
            'NIS': '2026001',
            'NISN': '0090000001',
            'Nama Murid': 'Contoh Siswa A (Demo)',
            'Kelas': 'VII.1',
            'Isi Catatan': 'Mohon dukungan penguatan motivasi belajar.'
        },
        instructions: [
            ['Tujuan Peran', 'Guru BK / Wali Asuh / Wali Kelas / Guru Mata Pelajaran.'],
            ['Terkait Murid (Opsional)', 'Kosongkan untuk koordinasi umum.']
        ]
    },
    perlindungan_korban: {
        title: 'Register Perlindungan Korban (UU)',
        fileName: 'Template_Perlindungan_Korban_SIBIKA.xlsx',
        sheetName: 'Perlindungan_Korban',
        headers: ['NIS', 'NISN', 'Nama Murid', 'Kelas', 'Tanggal', 'Jenis Kerentanan', 'Mekanisme Perlindungan', 'Pendampingan & Rujukan', 'Status Perlindungan'],
        sampleRow: {
            'NIS': '2026001',
            'NISN': '0090000001',
            'Nama Murid': 'Contoh Siswa A (Demo)',
            'Kelas': 'VII.1',
            'Tanggal': '2026-09-06',
            'Jenis Kerentanan': 'Pencegahan Perundungan Teman Sebaya',
            'Mekanisme Perlindungan': 'UU No. 35 Tahun 2014 tentang Perlindungan Anak — Konseling Pemulihan & Ruang Aman Asrama',
            'Pendampingan & Rujukan': 'Konseling individual berkala dan pemantauan keamanan di asrama.',
            'Status Perlindungan': 'Dalam Perlindungan Aktif'
        },
        instructions: [
            ['Penyamaran Identitas Otomatis', 'Nama/NIS/NISN pada file Excel hanya digunakan untuk pencocokan saat upload; di dalam sistem identitas otomatis disamarkan menjadi Kode ID Korban (KBN-...).'],
            ['Status Perlindungan', 'Dalam Perlindungan Aktif / Pemulihan Psikososial / Selesai / Pulih.']
        ]
    }
};

function findSiswaByRow(row) {
    const nisVal = String(getExcelCell(row, ['NIS', 'nis', 'NIS Pihak Terlibat', 'NIS_Pihak_Terlibat']) || '').trim();
    const nisnVal = String(getExcelCell(row, ['NISN', 'nisn', 'NISN Pihak Terlibat']) || '').trim();
    const namaVal = String(getExcelCell(row, ['Nama Murid', 'Nama_Murid', 'Nama Siswa', 'Nama_Siswa', 'Nama', 'nama', 'Nama Pihak Terlibat', 'Nama_Pihak_Terlibat']) || '').trim();
    const kelasVal = String(getExcelCell(row, ['Kelas', 'kelas']) || '').trim();

    return findMasterSiswa(nisVal, nisVal, namaVal, nisnVal, kelasVal);
}

function downloadModuleExcelTemplate(moduleKey) {
    const cfg = EXCEL_MODULE_TEMPLATES[moduleKey];
    if (!cfg) return;
    if (typeof XLSX === 'undefined') {
        showToast('Pustaka Excel sedang dimuat, silakan coba sesaat lagi.', 'error');
        return;
    }
    const sample = { ...cfg.sampleRow };
    if (moduleKey === 'absensi') sample['Bulan'] = absenMonth;

    const wb = XLSX.utils.book_new();
    const wsData = XLSX.utils.json_to_sheet([sample], { header: cfg.headers });
    wsData['!cols'] = cfg.headers.map(h => ({ wch: Math.max(16, h.length + 6) }));
    XLSX.utils.book_append_sheet(wb, wsData, cfg.sheetName);

    const guideRows = [
        { Aspek: 'Modul Tugas', Keterangan: cfg.title },
        { Aspek: 'Format File', Keterangan: 'Microsoft Excel (.xlsx) — siap langsung diisi dan diunggah kembali ke SIBIKA' },
        ...cfg.instructions.map(pair => ({ Aspek: pair[0], Keterangan: pair[1] }))
    ];
    const wsGuide = XLSX.utils.json_to_sheet(guideRows);
    wsGuide['!cols'] = [{ wch: 28 }, { wch: 80 }];
    XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk_Pengisian');

    XLSX.writeFile(wb, cfg.fileName);
    showToast(`Template Excel "${cfg.fileName}" berhasil diunduh.`);
}

function openModuleExcelModal(moduleKey) {
    const cfg = EXCEL_MODULE_TEMPLATES[moduleKey];
    if (!cfg) return;
    openModal(
        `Template & Impor Excel (.XLSX) — ${cfg.title}`,
        `
        <div class="space-y-3 text-xs">
            <div class="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1.5">
                <p class="font-semibold">1. Unduh Template Excel Resmi Tugas Ini:</p>
                <p>Template sudah berisi kolom standar beserta contoh pengisian dan lembar <strong>Petunjuk_Pengisian</strong>.</p>
                <button type="button" onclick="downloadModuleExcelTemplate('${escapeJsStr(moduleKey)}')" class="mt-1 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold">
                    Unduh ${escapeHtml(cfg.fileName)}
                </button>
            </div>
            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <p class="font-semibold text-slate-900">2. Upload / Impor File Excel (.XLSX / .XLS / .CSV):</p>
                <p class="text-slate-600">Kolom standar: <strong>${escapeHtml(cfg.headers.join(', '))}</strong></p>
                <p class="text-[11px] text-teal-700">Kompatibel otomatis dengan header spasi maupun underscore (misal: <code>Data_Induk_Siswa_SIBIKA.xlsx</code> &amp; <code>Template_AKPD_SIBIKA.xlsx</code>).</p>
                <input type="file" id="moduleExcelFileInput" accept=".xlsx,.xls,.csv" class="w-full p-2 border border-slate-300 rounded-xl bg-white">
            </div>
            ${moduleKey === 'siswa' ? `
            <label class="inline-flex items-center gap-2 text-slate-700 cursor-pointer font-semibold">
                <input type="checkbox" id="excelReplaceModeCheck" class="w-4 h-4 rounded">
                <span>Ganti seluruh Data Induk lama (hapus data contoh/demo saat impor)</span>
            </label>
            ` : ''}
        </div>
        `,
        `
        <button type="button" onclick="closeModal()" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl border border-slate-300 text-xs font-semibold">Batal</button>
        <button type="button" onclick="processModuleExcelUpload('${escapeJsStr(moduleKey)}')" class="w-full sm:w-auto px-4 py-2.5 sm:py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold">Upload &amp; Simpan Data</button>
        `
    );
}

function processModuleExcelUpload(moduleKey) {
    const inp = document.getElementById('moduleExcelFileInput');
    if (!inp || !inp.files || !inp.files[0]) {
        showToast('Pilih file Excel (.xlsx) terlebih dahulu.', 'error');
        return;
    }
    if (typeof XLSX === 'undefined') {
        showToast('Pustaka Excel sedang dimuat, coba sesaat lagi.', 'error');
        return;
    }
    const replaceSiswa = Boolean(document.getElementById('excelReplaceModeCheck')?.checked);
    const todayIso = getTodayISO();
    const reader = new FileReader();

    reader.onload = (e) => {
        try {
            const data = new Uint8Array(e.target.result);
            const workbook = XLSX.read(data, { type: 'array', cellDates: false });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
            if (!rows || rows.length === 0) {
                showToast('File Excel kosong atau tidak memiliki baris data.', 'error');
                return;
            }

            if (moduleKey === 'siswa' && replaceSiswa) {
                db.siswa = [];
            }

            let imported = 0;
            let skipped = 0;

            rows.forEach((row) => {
                if (moduleKey === 'siswa') {
                    const nama = String(getExcelCell(row, ['Nama', 'Nama Lengkap', 'Nama_Lengkap', 'Nama Siswa', 'Nama_Siswa', 'Nama Murid']) || '').trim();
                    if (!nama) { skipped++; return; }

                    const rawPilihan = String(getExcelCell(row, ['Kondisi Riil Keluarga', 'Kondisi Keluarga', 'Kondisi_Keluarga']) || '').trim();
                    const rawDetail = String(getExcelCell(row, ['Keterangan Kondisi Keluarga', 'Kondisi_Riil_Keluarga', 'Kondisi Riil', 'Keterangan_Kondisi_Keluarga']) || '').trim();
                    const normKel = normalizeKondisiRiilKeluarga({
                        kondisiKeluarga: rawPilihan,
                        kondisiKeluargaDetail: rawDetail
                    });

                    const jkRaw = String(getExcelCell(row, ['JK', 'Jenis Kelamin', 'Jenis_Kelamin']) || 'L').trim().toUpperCase();
                    const statusRaw = String(getExcelCell(row, ['Status Siswa', 'Status_Siswa', 'Status']) || 'Aktif').trim();

                    db.siswa.push({
                        id_siswa: generateId('SIS'),
                        nis: String(getExcelCell(row, ['NIS', 'nis']) || '').trim(),
                        nisn: String(getExcelCell(row, ['NISN', 'nisn']) || '').trim(),
                        nama,
                        jk: jkRaw.startsWith('P') ? 'P' : 'L',
                        kelas: String(getExcelCell(row, ['Kelas', 'Rombel', 'kelas']) || '-').trim(),
                        wali_kelas: String(getExcelCell(row, ['Wali Kelas', 'Wali_Kelas']) || '').trim(),
                        wali_asuh: String(getExcelCell(row, ['Wali Asuh', 'Wali_Asuh']) || '').trim(),
                        kondisi_keluarga: normKel.kategori,
                        kondisiKeluarga: normKel.kategori,
                        kondisiKeluargaDetail: normKel.detail,
                        kondisi_riil_keluarga: normKel.detail,
                        minat_bakat: String(getExcelCell(row, ['Minat Bakat', 'Minat_Bakat', 'Minat dan Bakat']) || '').trim(),
                        cita_cita: String(getExcelCell(row, ['Cita-cita', 'Cita_Cita', 'Cita Cita']) || '').trim(),
                        harapan: String(getExcelCell(row, ['Harapan', 'harapan']) || '').trim(),
                        status_siswa: statusRaw || 'Aktif'
                    });
                    imported++;
                } else if (moduleKey === 'konseling') {
                    const s = findSiswaByRow(row);
                    const topik = String(getExcelCell(row, ['Topik Masalah', 'Topik_Masalah', 'Topik']) || '').trim();
                    if (!s || !topik) { skipped++; return; }
                    db.konseling.unshift({
                        id_konseling: generateId('KSL'),
                        nis: s.id_siswa,
                        tanggal: formatExcelDateToISO(getExcelCell(row, ['Tanggal', 'tanggal']), todayIso),
                        jenis_layanan: String(getExcelCell(row, ['Jenis Layanan', 'Jenis_Layanan']) || 'Konseling Individual').trim(),
                        kategori_masalah: String(getExcelCell(row, ['Bidang Masalah', 'Bidang_Masalah', 'Kategori Masalah', 'Kategori_Masalah']) || 'Pribadi').trim(),
                        topik_masalah: topik,
                        proses_konseling: String(getExcelCell(row, ['Proses Konseling', 'Proses_Konseling']) || '').trim(),
                        hasil_konseling: String(getExcelCell(row, ['Hasil Konseling', 'Hasil_Konseling']) || '').trim(),
                        status_kasus: String(getExcelCell(row, ['Status Kasus', 'Status_Kasus', 'Status']) || 'Dalam Pemantauan').trim()
                    });
                    imported++;
                } else if (moduleKey === 'insiden') {
                    const jenis = String(getExcelCell(row, ['Jenis Insiden', 'Jenis_Insiden']) || '').trim();
                    const kronologi = String(getExcelCell(row, ['Kronologi', 'kronologi']) || '').trim();
                    if (!jenis || !kronologi) { skipped++; return; }
                    const newIncId = generateId('INS');
                    const tgl = formatExcelDateToISO(getExcelCell(row, ['Tanggal', 'tanggal']), todayIso);
                    db.insiden.unshift({
                        id_insiden: newIncId,
                        tanggal: tgl,
                        jenis_insiden: jenis,
                        kategori_insiden: String(getExcelCell(row, ['Kategori Insiden', 'Kategori_Insiden', 'Kategori']) || 'Ringan').trim(),
                        lokasi: String(getExcelCell(row, ['Lokasi', 'lokasi']) || '').trim(),
                        kronologi,
                        tindakan_awal: String(getExcelCell(row, ['Tindakan Awal', 'Tindakan_Awal']) || '').trim()
                    });
                    const sPihak = findSiswaByRow(row);
                    const peranPihak = String(getExcelCell(row, ['Peran Pihak', 'Peran_Pihak', 'Peran']) || '').trim();
                    if (sPihak && peranPihak) {
                        db.pihak_terlibat.push({
                            id_pt: generateId('PT'),
                            id_insiden: newIncId,
                            nis: sPihak.id_siswa,
                            peran: peranPihak,
                            keterangan_peran: String(getExcelCell(row, ['Keterangan Peran', 'Keterangan_Peran']) || '').trim()
                        });
                        if (peranPihak.toLowerCase() === 'korban') {
                            db.perlindungan_korban.unshift({
                                id_pk: generateId('PK'),
                                nis: sPihak.id_siswa,
                                id_korban_kode: generateVictimCodeFromSiswa(sPihak),
                                tanggal: tgl,
                                jenis_kerentanan: jenis,
                                mekanisme: 'UU No. 35 Tahun 2014 tentang Perlindungan Anak — Konseling Pemulihan & Ruang Aman Asrama',
                                pendampingan: 'Pendampingan psikososial intensif dan ruang aman berasrama.',
                                status_perlindungan: 'Dalam Perlindungan Aktif'
                            });
                        }
                    }
                    imported++;
                } else if (moduleKey === 'monitoring') {
                    const s = findSiswaByRow(row);
                    const aspek = String(getExcelCell(row, ['Aspek Monitoring', 'Aspek_Monitoring']) || '').trim();
                    if (!s || !aspek) { skipped++; return; }
                    db.monitoring.unshift({
                        id_monitoring: generateId('MON'),
                        nis: s.id_siswa,
                        tanggal: formatExcelDateToISO(getExcelCell(row, ['Tanggal', 'tanggal']), todayIso),
                        aspek_monitoring: aspek,
                        tindak_lanjut: String(getExcelCell(row, ['Rencana Tindak Lanjut', 'Rencana_Tindak_Lanjut', 'Tindak Lanjut', 'Tindak_Lanjut']) || '').trim(),
                        perkembangan: String(getExcelCell(row, ['Catatan Perkembangan', 'Catatan_Perkembangan', 'Perkembangan']) || '').trim(),
                        progres: Math.max(0, Math.min(100, safeNumber(getExcelCell(row, ['Progres Persen', 'Progres_Persen', 'Progres']), 50))),
                        status: String(getExcelCell(row, ['Status', 'status']) || 'Dalam Pemantauan').trim(),
                        rahasia: false
                    });
                    imported++;
                } else if (moduleKey === 'layanan_harian') {
                    const materi = String(getExcelCell(row, ['Materi Layanan', 'Materi_Layanan', 'Materi']) || '').trim();
                    if (!materi) { skipped++; return; }
                    db.layanan_harian.unshift({
                        id_layanan: generateId('LYN'),
                        tanggal: formatExcelDateToISO(getExcelCell(row, ['Tanggal', 'tanggal']), todayIso),
                        jam_mulai: String(getExcelCell(row, ['Jam Mulai', 'Jam_Mulai']) || '08:00').trim(),
                        jam_selesai: String(getExcelCell(row, ['Jam Selesai', 'Jam_Selesai']) || '09:30').trim(),
                        jenis_layanan: String(getExcelCell(row, ['Jenis Layanan', 'Jenis_Layanan']) || 'Bimbingan Klasikal').trim(),
                        bidang_layanan: String(getExcelCell(row, ['Bidang Layanan', 'Bidang_Layanan']) || 'Pribadi & Sosial').trim(),
                        sasaran: String(getExcelCell(row, ['Sasaran', 'sasaran']) || '').trim(),
                        materi,
                        hasil_evaluasi: String(getExcelCell(row, ['Hasil Evaluasi', 'Hasil_Evaluasi']) || '').trim()
                    });
                    imported++;
                } else if (moduleKey === 'akpd') {
                    const s = findSiswaByRow(row);
                    const pRaw = getExcelCell(row, ['Skor Pribadi', 'Skor_Pribadi']);
                    const soRaw = getExcelCell(row, ['Skor Sosial', 'Skor_Sosial']);
                    const bRaw = getExcelCell(row, ['Skor Belajar', 'Skor_Belajar']);
                    const kRaw = getExcelCell(row, ['Skor Karier', 'Skor_Karier']);
                    const keb = String(getExcelCell(row, ['Kebutuhan Belajar', 'Kebutuhan_Belajar']) || '').trim();
                    const rek = String(getExcelCell(row, ['Rekomendasi Belajar', 'Rekomendasi_Belajar']) || '').trim();

                    // Lewati baris kosong atau placeholder "Belum mengisi angket AKPD"
                    const hasScore = pRaw !== '' || soRaw !== '' || bRaw !== '' || kRaw !== '';
                    const isPlaceholderKeb = !keb || keb.toLowerCase().includes('belum mengisi angket');
                    if (!s || (!hasScore && isPlaceholderKeb)) { skipped++; return; }

                    const payload = {
                        nis: s.id_siswa,
                        jenis_asesmen: String(getExcelCell(row, ['Jenis Asesmen', 'Jenis_Asesmen']) || 'AKPD Semester Ganjil 2026/2027').trim(),
                        skor_pribadi: safeNumber(pRaw, 0),
                        skor_sosial: safeNumber(soRaw, 0),
                        skor_belajar: safeNumber(bRaw, 0),
                        skor_karier: safeNumber(kRaw, 0),
                        kebutuhan_belajar: keb || '-',
                        rekomendasi_belajar: rek || ''
                    };
                    // Hindari duplikat untuk murid + jenis asesmen yang sama (update jika sudah ada)
                    const existIdx = db.akpd.findIndex(a =>
                        a.nis === s.id_siswa &&
                        (a.jenis_asesmen || '').toLowerCase() === payload.jenis_asesmen.toLowerCase()
                    );
                    if (existIdx !== -1) {
                        db.akpd[existIdx] = { ...db.akpd[existIdx], ...payload };
                    } else {
                        db.akpd.unshift({ id_akpd: generateId('AKPD'), ...payload });
                    }
                    imported++;
                } else if (moduleKey === 'absensi') {
                    const s = findSiswaByRow(row);
                    if (!s) { skipped++; return; }
                    const bulanVal = formatExcelMonth(getExcelCell(row, ['Bulan', 'bulan']), absenMonth);
                    let rec = (db.absensi_bulanan || []).find(r => r.nis === s.id_siswa && r.bulan === bulanVal);
                    if (!rec) {
                        rec = { id_absen: generateId('ABS'), nis: s.id_siswa, bulan: bulanVal };
                        db.absensi_bulanan.push(rec);
                    }
                    rec.hadir = safeNumber(getExcelCell(row, ['Hadir', 'hadir']), 22);
                    rec.sakit = safeNumber(getExcelCell(row, ['Sakit', 'sakit']), 0);
                    rec.izin = safeNumber(getExcelCell(row, ['Izin', 'izin']), 0);
                    rec.alpa = safeNumber(getExcelCell(row, ['Alpa', 'alpa']), 0);
                    rec.keterangan = String(getExcelCell(row, ['Keterangan', 'keterangan']) || '').trim();
                    imported++;
                } else if (moduleKey === 'rapor_bk') {
                    const s = findSiswaByRow(row);
                    if (!s) { skipped++; return; }
                    const payload = {
                        nis: s.id_siswa,
                        semester: String(getExcelCell(row, ['Semester', 'semester']) || 'Ganjil').trim(),
                        tahun_ajaran: String(getExcelCell(row, ['Tahun Ajaran', 'Tahun_Ajaran']) || '2026/2027').trim(),
                        kondisi_riil_keluarga_rapor: formatKondisiRiilDisplay(s, true),
                        profil_potensi: String(getExcelCell(row, ['Profil Potensi', 'Profil_Potensi']) || '').trim(),
                        nilai_pribadi: String(getExcelCell(row, ['Nilai Pribadi', 'Nilai_Pribadi']) || 'Baik (82)').trim(),
                        desc_pribadi: String(getExcelCell(row, ['Deskripsi Pribadi', 'Deskripsi_Pribadi', 'Desc_Pribadi']) || '').trim(),
                        nilai_sosial: String(getExcelCell(row, ['Nilai Sosial', 'Nilai_Sosial']) || 'Baik (82)').trim(),
                        desc_sosial: String(getExcelCell(row, ['Deskripsi Sosial', 'Deskripsi_Sosial', 'Desc_Sosial']) || '').trim(),
                        nilai_belajar: String(getExcelCell(row, ['Nilai Belajar', 'Nilai_Belajar']) || 'Baik (82)').trim(),
                        desc_belajar: String(getExcelCell(row, ['Deskripsi Belajar', 'Deskripsi_Belajar', 'Desc_Belajar']) || '').trim(),
                        nilai_karier: String(getExcelCell(row, ['Nilai Karier', 'Nilai_Karier']) || 'Baik (82)').trim(),
                        desc_karier: String(getExcelCell(row, ['Deskripsi Karier', 'Deskripsi_Karier', 'Desc_Karier']) || '').trim(),
                        kedisiplinan_kemandirian: String(getExcelCell(row, ['Kedisiplinan Kemandirian', 'Kedisiplinan_Kemandirian']) || '').trim(),
                        pengelolaan_emosi: String(getExcelCell(row, ['Pengelolaan Emosi', 'Pengelolaan_Emosi']) || '').trim(),
                        interaksi_adaptasi: String(getExcelCell(row, ['Interaksi Adaptasi', 'Interaksi_Adaptasi']) || '').trim(),
                        rekap_keikutsertaan: String(getExcelCell(row, ['Rekap Keikutsertaan', 'Rekap_Keikutsertaan']) || '').trim(),
                        catatan_positif: String(getExcelCell(row, ['Catatan Positif', 'Catatan_Positif']) || '').trim(),
                        aspek_ditingkatkan: String(getExcelCell(row, ['Aspek Ditingkatkan', 'Aspek_Ditingkatkan']) || '').trim(),
                        rekomendasi_bk: String(getExcelCell(row, ['Rekomendasi BK', 'Rekomendasi_BK']) || '').trim(),
                        rencana_tindak_lanjut: String(getExcelCell(row, ['Rencana Tindak Lanjut', 'Rencana_Tindak_Lanjut']) || '').trim(),
                        refleksi_siswa: String(getExcelCell(row, ['Refleksi Siswa', 'Refleksi_Siswa']) || '').trim(),
                        target_semester_berikut: String(getExcelCell(row, ['Target Semester Berikut', 'Target_Semester_Berikut']) || '').trim()
                    };
                    const existIdx = (db.rapor_bk || []).findIndex(r => r.nis === s.id_siswa);
                    if (existIdx !== -1) {
                        db.rapor_bk[existIdx] = { ...db.rapor_bk[existIdx], ...payload };
                    } else {
                        db.rapor_bk.push({ id_rapor: generateId('RPR'), ...payload });
                    }
                    imported++;
                } else if (moduleKey === 'catatan_khusus') {
                    const isi = String(getExcelCell(row, ['Isi Catatan', 'Isi_Catatan', 'Isi']) || '').trim();
                    if (!isi) { skipped++; return; }
                    const s = findSiswaByRow(row);
                    db.catatan_khusus.unshift({
                        id_catatan: generateId('CK'),
                        tanggal: formatExcelDateToISO(getExcelCell(row, ['Tanggal', 'tanggal']), todayIso),
                        pengirim_role: ROLE_LABELS[currentRole] || 'Guru BK',
                        tujuan_role: String(getExcelCell(row, ['Tujuan Peran', 'Tujuan_Peran']) || 'Guru BK').trim(),
                        nis: s ? s.id_siswa : '',
                        isi,
                        balasan: []
                    });
                    imported++;
                } else if (moduleKey === 'perlindungan_korban') {
                    const s = findSiswaByRow(row);
                    const jenis = String(getExcelCell(row, ['Jenis Kerentanan', 'Jenis_Kerentanan']) || '').trim();
                    if (!s || !jenis) { skipped++; return; }
                    db.perlindungan_korban.unshift({
                        id_pk: generateId('PK'),
                        nis: s.id_siswa,
                        id_korban_kode: generateVictimCodeFromSiswa(s),
                        tanggal: formatExcelDateToISO(getExcelCell(row, ['Tanggal', 'tanggal']), todayIso),
                        jenis_kerentanan: jenis,
                        mekanisme: String(getExcelCell(row, ['Mekanisme Perlindungan', 'Mekanisme_Perlindungan', 'Mekanisme']) || 'UU No. 35 Tahun 2014 tentang Perlindungan Anak — Konseling Pemulihan & Ruang Aman Asrama').trim(),
                        pendampingan: String(getExcelCell(row, ['Pendampingan & Rujukan', 'Pendampingan_Rujukan', 'Pendampingan']) || '').trim(),
                        status_perlindungan: String(getExcelCell(row, ['Status Perlindungan', 'Status_Perlindungan', 'Status']) || 'Dalam Perlindungan Aktif').trim()
                    });
                    imported++;
                }
            });

            reconcileAllModulesWithMasterSiswa();
            persistLocalDatabase();
            closeModal();
            renderApp();
            if (imported > 0) {
                showToast(`Berhasil mengimpor ${imported} baris data dari Excel.${skipped > 0 ? ` (${skipped} baris dilewati)` : ''}`);
            } else {
                showToast('Tidak ada data yang diimpor. Pastikan NIS/NISN/Nama Murid dan kolom wajib sesuai Data Induk.', 'warning');
            }
        } catch (err) {
            showToast('Gagal membaca file Excel. Pastikan menggunakan format .xlsx/.xls/.csv yang valid.', 'error');
        }
    };
    reader.readAsArrayBuffer(inp.files[0]);
}
