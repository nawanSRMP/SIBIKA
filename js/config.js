/* ============================================================================
   SIBIKA — Konfigurasi Aplikasi & Identitas Sekolah
   ============================================================================ */

const SIBIKA_CONFIG = {
    APP_ID: 'SIBIKA-SR3-SULSEL',
    APP_VERSION: 8,
    SCHEMA_VERSION: 2,

    // URL Web App Google Apps Script DEFAULT (sudah terhubung ke Spreadsheet sekolah).
    DEFAULT_GAS_WEBAPP_URL: 'https://script.google.com/macros/s/AKfycbzSfN90yArSbn2-MiCLxXhTtsOCefJPeoTeo2RQsHH2B6e2vkfMWPh5MbhTPnUBsvP0/exec',

    // Penyimpanan Lokal
    STORAGE_KEY: 'sibika_sr3_sulsel_db_json_v1',
    CLOUD_CONFIG_KEY: 'sibika_sr3_sulsel_cloud_cfg_v1',
    PENDING_QUEUE_KEY: 'sibika_sr3_sulsel_pending_sync_v1',
    DARK_MODE_KEY: 'sibika_dark_mode',
    IDB_NAME: 'SIBIKA_SR3_SULSEL_JSON_DB',
    IDB_STORE: 'sibika_json_store',
    IDB_RECORD_KEY: 'primary_json_state',

    // Peran
    ROLE_LABELS: {
        public: 'Dashboard Umum',
        guru_bk: 'Guru BK',
        wali_asuh: 'Wali Asuh',
        wali_kelas: 'Wali Kelas',
        guru_mapel: 'Guru Mata Pelajaran'
    },

    // Kode Akses Paten (Fallback offline; saat terhubung ke backend Spreadsheet,
    // verifikasi juga dilakukan di sisi server Google Apps Script).
    PATENT_ROLE_CODES: Object.freeze({
        guru_bk: 'SIBIKAPUTRI',
        wali_asuh: 'Asuh123',
        wali_kelas: 'WAKEL111'
    }),

    // Pilihan Kondisi Riil Keluarga (termasuk 'Lengkap' agar sinkron 100% dgn Excel asli sekolah)
    KONDISI_RIIL_OPTIONS: [
        'Lengkap',
        'Yatim',
        'Piatu',
        'Yatim Piatu',
        'Tinggal Bersama Wali',
        'Lainnya'
    ],

    // Data Kepala Sekolah untuk TTD PDF Resmi
    KEPALA_SEKOLAH_DATA: {
        jabatan: 'Kepala Sekolah Rakyat Terintegrasi 3 Provinsi Sulawesi Selatan',
        nama: 'Rini Asriani, S.Pd., M.Pd., Gr.',
        nip: '198605162010012031'
    },

    BULAN_INDO: [
        'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
        'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ],

    // Daftar tabel / sheet yang tersinkronisasi 1-ke-1 dengan Google Spreadsheet
    DB_COLLECTIONS: [
        'siswa',
        'konseling',
        'insiden',
        'pihak_terlibat',
        'monitoring',
        'layanan_harian',
        'akpd',
        'absensi_bulanan',
        'perilaku',
        'catatan_khusus',
        'perlindungan_korban',
        'mekanisme_perlindungan_uu',
        'rapor_bk'
    ]
};

// Alias global untuk kompatibilitas
const ROLE_LABELS = SIBIKA_CONFIG.ROLE_LABELS;
const PATENT_ROLE_CODES = SIBIKA_CONFIG.PATENT_ROLE_CODES;
const KONDISI_RIIL_OPTIONS = SIBIKA_CONFIG.KONDISI_RIIL_OPTIONS;
const KEPALA_SEKOLAH_DATA = SIBIKA_CONFIG.KEPALA_SEKOLAH_DATA;
const BULAN_INDO = SIBIKA_CONFIG.BULAN_INDO;
