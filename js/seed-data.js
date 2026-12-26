/* ============================================================================
   SIBIKA — Data Standar & Contoh Awal (AMAN untuk Repositori GitHub Publik)
   CATATAN PRIVASI: Tidak memuat data pribadi peserta didik asli.
   Data asli 121 siswa & AKPD diimpor langsung ke Google Spreadsheet sekolah
   melalui fitur "Impor Excel (.XLSX)" atau upload master spreadsheet privat.
   ============================================================================ */

const DEFAULT_MEKANISME_UU = [
    {
        id_mekanisme_uu: 'MUU-01',
        dasar_hukum: 'UU No. 35 Tahun 2014 tentang Perubahan atas UU No. 23 Tahun 2002 tentang Perlindungan Anak (Pasal 59 & Pasal 64)',
        judul_mekanisme: 'Perlindungan Khusus Anak Korban Kekerasan & Perundungan',
        uraian_mekanisme: 'Pemberian pendampingan konseling pemulihan trauma, penyediaan ruang aman di asrama maupun sekolah, jaminan kerahasiaan identitas anak korban, serta pendampingan pada setiap proses klarifikasi dan pemulihan sosial.'
    },
    {
        id_mekanisme_uu: 'MUU-02',
        dasar_hukum: 'Permendikbudristek No. 46 Tahun 2023 tentang Pencegahan dan Penanganan Kekerasan di Lingkungan Satuan Pendidikan (PPKSP)',
        judul_mekanisme: 'Mekanisme Penanganan TPPK & Pemulihan Korban di Satuan Pendidikan',
        uraian_mekanisme: 'Penerimaan laporan rahasia, perlindungan segera terhadap korban dan pelapor dari ancaman balasan, asesmen kebutuhan psikologis bersama Guru BK, fasilitasi layanan kesehatan/psikososial, serta pemantauan berkelanjutan oleh Tim Pencegahan dan Penanganan Kekerasan (TPPK).'
    },
    {
        id_mekanisme_uu: 'MUU-03',
        dasar_hukum: 'UU No. 12 Tahun 2022 tentang Tindak Pidana Kekerasan Seksual (TPKS)',
        judul_mekanisme: 'Hak Korban atas Penanganan, Perlindungan, dan Pemulihan Terpadu',
        uraian_mekanisme: 'Jaminan kerahasiaan identitas korban (penyamaran kode ID korban), perlindungan dari tekanan pihak mana pun, pendampingan psikologis dan hukum bekerja sama dengan UPTD PPA serta Sentra Layanan Sosial Kementerian Sosial RI.'
    },
    {
        id_mekanisme_uu: 'MUU-04',
        dasar_hukum: 'UU No. 31 Tahun 2014 tentang Perlindungan Saksi dan Korban',
        judul_mekanisme: 'Perlindungan Keamanan Diri, Keluarga, dan Bebas dari Ancaman',
        uraian_mekanisme: 'Pemberian rasa aman bagi korban maupun saksi pelapor selama memberikan keterangan, bantuan rehabilitasi psikososial, serta koordinasi rujukan lintas instansi perlindungan sosial.'
    }
];

function createEmptyDb() {
    return {
        siswa: [],
        konseling: [],
        insiden: [],
        pihak_terlibat: [],
        monitoring: [],
        layanan_harian: [],
        akpd: [],
        absensi_bulanan: [],
        perilaku: [],
        catatan_khusus: [],
        perlindungan_korban: [],
        mekanisme_perlindungan_uu: JSON.parse(JSON.stringify(DEFAULT_MEKANISME_UU)),
        rapor_bk: []
    };
}

// Data contoh fiktif untuk demonstrasi awal sebelum terhubung ke Google Spreadsheet
const INITIAL_DEMO_DB = {
    siswa: [
        {
            id_siswa: 'SIS-DEMO-01',
            nis: '2026001',
            nisn: '0090000001',
            nama: 'Contoh Siswa A (Demo)',
            jk: 'L',
            kelas: 'VII.1',
            wali_kelas: 'Wali Kelas Contoh 1',
            wali_asuh: 'Wali Asuh Contoh 1',
            status_siswa: 'Aktif',
            kondisi_keluarga: 'Lengkap',
            kondisiKeluarga: 'Lengkap',
            kondisiKeluargaDetail: 'Data contoh — silakan impor Data Induk atau hubungkan ke Google Spreadsheet sekolah.',
            kondisi_riil_keluarga: 'Data contoh — silakan impor Data Induk atau hubungkan ke Google Spreadsheet sekolah.',
            minat_bakat: 'Olahraga & Sains',
            cita_cita: 'Teknisi / Guru',
            harapan: 'Lulus berprestasi dan membanggakan orang tua.'
        },
        {
            id_siswa: 'SIS-DEMO-02',
            nis: '2026002',
            nisn: '0090000002',
            nama: 'Contoh Siswi B (Demo)',
            jk: 'P',
            kelas: 'VII.2',
            wali_kelas: 'Wali Kelas Contoh 2',
            wali_asuh: 'Wali Asuh Contoh 2',
            status_siswa: 'Aktif',
            kondisi_keluarga: 'Yatim',
            kondisiKeluarga: 'Yatim',
            kondisiKeluargaDetail: 'Data contoh untuk pengujian tampilan dan laporan.',
            kondisi_riil_keluarga: 'Data contoh untuk pengujian tampilan dan laporan.',
            minat_bakat: 'Menulis & Public Speaking',
            cita_cita: 'Perawat / Penulis',
            harapan: 'Bermanfaat bagi masyarakat.'
        }
    ],
    konseling: [],
    insiden: [],
    pihak_terlibat: [],
    monitoring: [],
    layanan_harian: [],
    akpd: [],
    absensi_bulanan: [],
    perilaku: [],
    catatan_khusus: [],
    perlindungan_korban: [],
    mekanisme_perlindungan_uu: JSON.parse(JSON.stringify(DEFAULT_MEKANISME_UU)),
    rapor_bk: []
};
