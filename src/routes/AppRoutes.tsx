import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';

// Import komponen proteksi rute khusus Admin & Pengguna Terautentikasi
import AdminRoute from '@/components/auth/AdminRoute';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import ProfilePage from '@/features/profile/pages/ProfilePage';

// Import komponen-komponen halaman autentikasi mandiri
import LoginPage from '@/features/auth/pages/LoginPage';
import RegisterPage from '@/features/auth/pages/RegisterPage';

// Import komponen notifikasi alert sukses global
import SuccessAlert from '@/components/ui/SuccessAlert';
import ScrollToTop from '@/components/layout/ScrollToTop';

// Import komponen-komponen halaman fitur utama Kalender Bali
import DashboardPage from '@/features/dashboard/pages/DashboardPage';
import CalendarPage from '@/features/kalender/pages/CalendarPage';
import KeteranganPage from '@/features/keterangan/pages/KeteranganPage';
import KeteranganDetailPage from '@/features/keterangan/pages/KeteranganDetailPage';
import OtonanPage from '@/features/otonan/pages/OtonanPage';
import PiodalanPage from '@/features/piodalan/pages/PiodalanPage';
import HariRayaPage from '@/features/hari-raya/pages/HariRayaPage';
const KelolaPuraPage = lazy(() => import('@/features/kelola-pura/pages/KelolaPuraPage'));
import WartaPage from '@/features/warta/pages/WartaPage';
import WartaDetailPage from '@/features/warta/pages/WartaDetailPage';

const PengingatPage = lazy(() => import('@/features/pengingat/pages/PengingatPage'));
import { PengingatSkeleton } from '@/features/pengingat/components/PengingatSkeleton';

// Direktori dan kas komunitas dapat dibaca publik; aksi privat diperiksa pada halaman dan BE.
const KomunitasPage = lazy(() => import('@/features/komunitas/pages/KomunitasPage'));
import { KomunitasSkeleton } from '@/features/komunitas/components/KomunitasSkeleton';
import { DataSkeleton } from '@/components/ui/DataSkeleton';

// Editor publik ini dimuat ketika pengguna membuka Kartu Ucapan.
const KartuUcapanPage = lazy(() => import('@/features/kartu-ucapan/pages/KartuUcapanPage'));

// Import komponen halaman Info Kontak dengan Route-Level Code Splitting (fe_strategy.md 8.12)
const KontakPage = lazy(() => import('@/features/kontak/pages/KontakPage'));
import { KontakSkeleton } from '@/features/kontak/components/KontakSkeleton';

// Import komponen halaman Wariga Personal dengan Route-Level Code Splitting (fe_strategy.md 8.12)
const WarigaPersonalPage = lazy(() => import('@/features/wariga-personal/pages/WarigaPersonalPage'));
import { WarigaPersonalSkeleton } from '@/features/wariga-personal/components/WarigaPersonalSkeleton';

// Import komponen halaman Ramalan Sifat dengan Route-Level Code Splitting (fe_strategy.md 8.12)
const RamalanSifatPage = lazy(() => import('@/features/ramalan-sifat/pages/RamalanSifatPage'));
import { RamalanSifatSkeleton } from '@/features/ramalan-sifat/components/RamalanSifatSkeleton';

// Import komponen halaman Ala Ayuning Dewasa dengan Route-Level Code Splitting (fe_strategy.md 8.12)
const AlaAyuningDewasaPage = lazy(() => import('@/features/ala-ayuning-dewasa/pages/AlaAyuningDewasaPage'));
import { AlaAyuningSkeleton } from '@/features/ala-ayuning-dewasa/components/AlaAyuningSkeleton';

// Pemuatan halaman Mengatur Dewasa dilakukan saat rute dibuka.
const MengaturDewasaPage = lazy(() => import('@/features/mengatur-dewasa/pages/MengaturDewasaPage'));
const RubrikDewasaPage = lazy(() => import('@/features/rubrik-dewasa/pages/RubrikDewasaPage'));
const RubrikDewasaDetailPage = lazy(() => import('@/features/rubrik-dewasa/pages/RubrikDewasaDetailPage'));
const RubrikDewasaFormPage = lazy(() => import('@/features/rubrik-dewasa/pages/RubrikDewasaFormPage'));
import { MengaturDewasaSkeleton } from '@/features/mengatur-dewasa/components/MengaturDewasaSkeleton';

// Import komponen halaman Ramalan Jodoh dengan Route-Level Code Splitting (fe_strategy.md 8.12)
const JodohPage = lazy(() => import('@/features/jodoh/pages/JodohPage'));
import { JodohSkeleton } from '@/features/jodoh/components/JodohSkeleton';

// Import komponen halaman Garis Hidup dengan Route-Level Code Splitting (fe_strategy.md 8.12)
const GarisHidupPage = lazy(() => import('@/features/garis-hidup/pages/GarisHidupPage'));
import { GarisHidupSkeleton } from '@/features/garis-hidup/components/GarisHidupSkeleton';

// Import komponen halaman Bhagawad Gita dengan Route-Level Code Splitting (fe_strategy.md 8.12)
const BhagawadGitaPage = lazy(() => import('@/features/bhagawad-gita/pages/BhagawadGitaPage'));
const BhagawadGitaChapterPage = lazy(() => import('@/features/bhagawad-gita/pages/BhagawadGitaChapterPage'));
const BhagawadGitaTopicPage = lazy(() => import('@/features/bhagawad-gita/pages/BhagawadGitaTopicPage'));
import { BhagawadGitaSkeleton } from '@/features/bhagawad-gita/components/BhagawadGitaSkeleton';

// Import komponen halaman Member Premium dengan Route-Level Code Splitting (fe_strategy.md 8.12)
const PremiumPage = lazy(() => import('@/features/premium/pages/PremiumPage'));
import { PremiumSkeleton } from '@/features/premium/components/PremiumSkeleton';

// Import komponen-komponen halaman Manajemen Admin
const AdminUserPage = lazy(() => import('@/features/admin/pages/AdminUserPage'));
const AdminTransactionPage = lazy(() => import('@/features/admin/pages/AdminTransactionPage'));
const AdminContributionPage = lazy(() => import('@/features/admin/pages/AdminContributionPage'));
const ChatbotPage = lazy(() => import('@/features/chatbot/pages/ChatbotPage'));
const AdminChatPage = lazy(() => import('@/features/admin/pages/AdminChatPage'));

/**
 * ==============================================================================
 * ROUTER UTAMA APLIKASI (Kalender Bali Digital)
 * ==============================================================================
 * Mengatur seluruh rute navigasi aplikasi:
 * 1. Rute Autentikasi Standalone (/login & /register): Tampil terpusat di kanvas tanpa Sidebar/Navbar.
 * 2. Rute Tata Letak Utama (/): Dibungkus oleh <AppLayout /> (Navbar, Sidebar dinamis, & Footer).
 */
export default function AppRoutes() {
  return (
    <BrowserRouter>
      {/* Pengembalian posisi scroll ke atas saat navigasi */}
      <ScrollToTop />

      {/* Floating Alert Sukses (Berhasil login / logout / register) */}
      <SuccessAlert />

      <Routes>
        {/* ==================================================================== */}
        {/* 1. RUTE AUTENTIKASI STANDALONE (DI LUAR APPLAYOUT)                   */}
        {/* Menampilkan kartu login/register terpusat penuh di layar             */}
        {/* ==================================================================== */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        {/* ==================================================================== */}
        {/* 2. LAYOUT UTAMA DENGAN SIDEBAR & NAVBAR                             */}
        {/* Semua halaman anak akan dirender di dalam slot <Outlet /> AppLayout  */}
        {/* ==================================================================== */}
        <Route path="/" element={<AppLayout />}>
          {/* Halaman Beranda / Dashboard Utama */}
          <Route index element={<DashboardPage />} />

          {/* Halaman Kalender Bali Lengkap */}
          <Route path="kalender" element={<CalendarPage />} />

          {/* Halaman Ensiklopedia / Keterangan Wariga (Katalog Utama) */}
          <Route path="keterangan" element={<KeteranganPage />} />

          {/* Halaman Rincian Kategori Keterangan (Contoh: /keterangan/hari_raya) */}
          <Route path="keterangan/:typeCode" element={<KeteranganDetailPage />} />

          {/* Asisten menampilkan ajakan login sendiri dan memeriksa hak akses di backend. */}
          <Route path="chatbot" element={<Suspense fallback={<DataSkeleton label="Memuat asisten" />}><ChatbotPage /></Suspense>} />

          {/* Fallback jika ada yang mengakses rute dengan prefix layanan */}
          <Route path="layanan/keterangan" element={<Navigate to="/keterangan" replace />} />
          <Route path="layanan/keterangan/:typeCode" element={<Navigate to="/keterangan" replace />} />

          {/* Halaman Pencarian & Perhitungan Otonan */}
          <Route path="otonan" element={<OtonanPage />} />

          {/* Halaman Pencarian Jadwal Piodalan Pura */}
          <Route path="piodalan" element={<PiodalanPage />} />
          <Route path="layanan/piodalan" element={<Navigate to="/piodalan" replace />} />

          {/* Halaman Jadwal Hari Raya & Rahina Hindu Bali */}
          <Route path="hari-raya" element={<HariRayaPage />} />

          <Route
            path="kartu-ucapan"
            element={
              <Suspense fallback={
                <div className="space-y-6 pb-12">
                  <div aria-hidden="true" className="h-24 w-full rounded-xl bg-slate-100 dark:bg-slate-800" />
                  <div className="grid gap-6 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
                    <DataSkeleton label="Memuat Kartu Ucapan" className="order-2 h-96 lg:order-1" />
                    <div aria-hidden="true" className="order-1 h-[28rem] rounded-2xl border border-slate-200/90 bg-white lg:order-2 lg:h-[34rem] dark:border-slate-800 dark:bg-slate-900" />
                  </div>
                </div>
              }>
                <KartuUcapanPage />
              </Suspense>
            }
          />

          {/* ==================================================================== */}
          {/* HALAMAN WARIGA PERSONAL (EVALUASI KECOCOKAN HARI WETON KELAHIRAN)    */}
          {/* ==================================================================== */}
          <Route
            path="wariga-personal"
            element={
              <Suspense fallback={<WarigaPersonalSkeleton />}>
                <WarigaPersonalPage />
              </Suspense>
            }
          />
          <Route path="layanan/wariga-personal" element={<Navigate to="/wariga-personal" replace />} />

          {/* ==================================================================== */}
          {/* HALAMAN RAMALAN SIFAT (WATAK & KARAKTER PENANGGALAN BALI)           */}
          {/* ==================================================================== */}
          <Route
            path="ramalan-sifat"
            element={
              <Suspense fallback={<RamalanSifatSkeleton />}>
                <RamalanSifatPage />
              </Suspense>
            }
          />
          <Route path="layanan/ramalan-sifat" element={<Navigate to="/ramalan-sifat" replace />} />
          <Route path="ramalan_sifat" element={<Navigate to="/ramalan-sifat" replace />} />

          {/* ==================================================================== */}
          {/* HALAMAN GARIS HIDUP (PAL SRI SEDANA / PERJALANAN HIDUP WARIGA)      */}
          {/* ==================================================================== */}
          <Route
            path="garis-hidup"
            element={
              <Suspense fallback={<GarisHidupSkeleton />}>
                <GarisHidupPage />
              </Suspense>
            }
          />
          <Route path="layanan/garis-hidup" element={<Navigate to="/garis-hidup" replace />} />
          <Route path="garis_hidup" element={<Navigate to="/garis-hidup" replace />} />

          {/* ==================================================================== */}
          {/* HALAMAN JODOH (RAMALAN KECOCOKAN PERJODOHAN PAL SRI SEDANA)         */}
          {/* ==================================================================== */}
          <Route
            path="jodoh"
            element={
              <Suspense fallback={<JodohSkeleton />}>
                <JodohPage />
              </Suspense>
            }
          />
          <Route path="layanan/jodoh" element={<Navigate to="/jodoh" replace />} />
          <Route path="ramalan-jodoh" element={<Navigate to="/jodoh" replace />} />

          {/* ==================================================================== */}
          {/* HALAMAN ALA AYUNING DEWASA (PADEWASAN / HARI BAIK & BURUK BALI)      */}
          {/* ==================================================================== */}
          <Route
            path="ala-ayuning-dewasa"
            element={
              <Suspense fallback={<AlaAyuningSkeleton />}>
                <AlaAyuningDewasaPage />
              </Suspense>
            }
          />
          <Route path="layanan/ala-ayuning-dewasa" element={<Navigate to="/ala-ayuning-dewasa" replace />} />
          <Route path="ala_ayuning_dewasa" element={<Navigate to="/ala-ayuning-dewasa" replace />} />
          <Route path="ala_ayuning_dewasa_page" element={<Navigate to="/ala-ayuning-dewasa" replace />} />

          {/* Katalog dapat dilihat publik; backend meminta login saat pencarian. */}
          <Route path="mengatur-dewasa" element={<Suspense fallback={<MengaturDewasaSkeleton />}><MengaturDewasaPage /></Suspense>} />
          <Route path="rubrik-dewasa" element={<Suspense fallback={<DataSkeleton label="Memuat rubrik" />}><RubrikDewasaPage /></Suspense>} />
          <Route path="rubrik-dewasa/:id" element={<Suspense fallback={<DataSkeleton label="Memuat rubrik" />}><RubrikDewasaDetailPage /></Suspense>} />
          <Route path="layanan/mengatur-dewasa" element={<Navigate to="/mengatur-dewasa" replace />} />

          {/* ==================================================================== */}
          {/* HALAMAN BHAGAWAD GITA (18 BAB, 700 SLOKA, & REFLEKSI HIDUP)          */}
          {/* ==================================================================== */}
          <Route
            path="bhagawadgita"
            element={
              <Suspense fallback={<BhagawadGitaSkeleton />}>
                <BhagawadGitaPage />
              </Suspense>
            }
          />
          <Route
            path="bhagawadgita/bab/:chapterNumber"
            element={
              <Suspense fallback={<BhagawadGitaSkeleton />}>
                <BhagawadGitaChapterPage />
              </Suspense>
            }
          />
          <Route
            path="bhagawadgita/topik/:topicId"
            element={
              <Suspense fallback={<BhagawadGitaSkeleton />}>
                <BhagawadGitaTopicPage />
              </Suspense>
            }
          />
          <Route path="bhagavad-gita" element={<Navigate to="/bhagawadgita" replace />} />
          <Route path="layanan/bhagawadgita" element={<Navigate to="/bhagawadgita" replace />} />
          <Route path="layanan/bhagavad-gita" element={<Navigate to="/bhagawadgita" replace />} />
          <Route path="gita" element={<Navigate to="/bhagawadgita" replace />} />

          {/* ==================================================================== */}
          {/* RUTE TERLINDUNGI LOGIN (MEMBER, GUEST TERDAFTAR, & ADMIN)            */}
          {/* Mengalihkan pengguna non-login ke /login dengan state { from: loc }  */}
          {/* ==================================================================== */}
          <Route path="komunitas" element={<Suspense fallback={<KomunitasSkeleton />}><KomunitasPage /></Suspense>} />
          <Route path="layanan/komunitas" element={<Navigate to="/komunitas" replace />} />
          {/* Halaman Utama Katalog & Kelola Pura Bali (Katalog & Detail Publik) */}
          <Route path="kelola-pura" element={<Suspense fallback={<DataSkeleton label="Memuat Kelola Pura" />}><KelolaPuraPage /></Suspense>} />
          <Route path="layanan/kelola-pura" element={<Navigate to="/kelola-pura" replace />} />
          <Route element={<ProtectedRoute />}>
            <Route path="profil" element={<ProfilePage />} />
            <Route path="rubrik-dewasa/saya" element={<Suspense fallback={<DataSkeleton label="Memuat rubrik" />}><RubrikDewasaPage mine /></Suspense>} />
            <Route path="rubrik-dewasa/buat" element={<Suspense fallback={<DataSkeleton label="Memuat form rubrik" />}><RubrikDewasaFormPage /></Suspense>} />
            <Route path="rubrik-dewasa/:id/ubah" element={<Suspense fallback={<DataSkeleton label="Memuat form rubrik" />}><RubrikDewasaFormPage /></Suspense>} />
            <Route path="pengingat" element={<Suspense fallback={<PengingatSkeleton />}><PengingatPage /></Suspense>} />
          </Route>

          {/* ==================================================================== */}
          {/* HALAMAN WARTA BUDAYA BALI (MENGGANTIKAN FITUR LAMA INFO KITA)        */}
          {/* Menyajikan artikel, wawasan tradisi, & publikasi berita budaya       */}
          {/* ==================================================================== */}
          <Route path="warta" element={<WartaPage />} />
          {/* Halaman baca artikel warta penuh (dedicated reading page) */}
          <Route path="warta/:id" element={<WartaDetailPage />} />


          {/* Rute kompatibilitas pengalihan /info-kita ke /warta */}
          <Route path="info-kita" element={<Navigate to="/warta" replace />} />

          {/* ==================================================================== */}
          {/* HALAMAN INFO KONTAK & DUKUNGAN PENGEMBANG (AGENTS.md & fe_strategy.md) */}
          {/* ==================================================================== */}
          <Route
            path="kontak"
            element={
              <Suspense fallback={<KontakSkeleton />}>
                <KontakPage />
              </Suspense>
            }
          />

          {/* Alias rute info-kontak & about_us untuk kompatibilitas penuh */}
          <Route path="info-kontak" element={<Navigate to="/kontak" replace />} />
          <Route path="about_us" element={<Navigate to="/kontak" replace />} />
          <Route path="about" element={<Navigate to="/kontak" replace />} />
          <Route path="tentang-kami" element={<Navigate to="/kontak" replace />} />

          {/* ==================================================================== */}
          {/* HALAMAN MEMBER PREMIUM & LANGGANAN (PRODUK & TRANSAKSI REAL BE GO)   */}
          {/* ==================================================================== */}
          <Route
            path="premium"
            element={
              <Suspense fallback={<PremiumSkeleton />}>
                <PremiumPage />
              </Suspense>
            }
          />
          <Route path="jadi-member-premium" element={<Navigate to="/premium" replace />} />
          <Route path="jadi_member_premium" element={<Navigate to="/premium" replace />} />
          <Route path="membership" element={<Navigate to="/premium" replace />} />
          <Route path="layanan/premium" element={<Navigate to="/premium" replace />} />

          {/* ==================================================================== */}
          {/* RUTE KHUSUS ADMINISTRATOR (DILINDUNGI OLEH ADMINROUTE)              */}
          {/* Hanya dapat diakses oleh pengguna dengan peran 'admin'                */}
          {/* Role 'member' atau 'guest' akan diblokir dengan tampilan 403       */}
          {/* ==================================================================== */}
          <Route element={<AdminRoute />}>
			<Route path="admin/chatbot" element={<Suspense fallback={<DataSkeleton label="Memuat pengaturan chatbot" />}><AdminChatPage /></Suspense>} />
            {/* Manajemen Anggota / User (Data User, Ubah Role, Verifikasi Kontributor) */}
            <Route path="admin/users" element={<Suspense fallback={<DataSkeleton label="Memuat pengguna" />}><AdminUserPage /></Suspense>} />
            <Route path="admin/manajemen-user" element={<Navigate to="/admin/users" replace />} />
            <Route path="kelola-pengguna" element={<Navigate to="/admin/users" replace />} />

            {/* Transaksi User (Riwayat Pembelian Saldo/Layanan) */}
            <Route path="admin/transaksi" element={<Suspense fallback={<DataSkeleton label="Memuat transaksi" />}><AdminTransactionPage /></Suspense>} />
            <Route path="admin/transaksi-user" element={<Navigate to="/admin/transaksi" replace />} />

            {/* Pengajuan Kontribusi (Verifikasi Data Pura/Wariga dari Kontributor) */}
            <Route path="admin/kontribusi" element={<Suspense fallback={<DataSkeleton label="Memuat kontribusi" />}><AdminContributionPage /></Suspense>} />
            <Route path="admin/pengajuan-kontribusi" element={<Navigate to="/admin/kontribusi" replace />} />
          </Route>

          {/* ==================================================================== */}
          {/* HALAMAN 404 (JIKA URL TIDAK DITEMUKAN)                              */}
          {/* ==================================================================== */}
          <Route
            path="*"
            element={
              <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center max-w-md mx-auto my-12 space-y-3">
                <h2 className="text-3xl font-extrabold text-teal-700">404</h2>
                <p className="text-base font-semibold text-slate-800">Halaman Tidak Ditemukan</p>
                <p className="text-xs text-slate-500">
                  Alamat tautan yang Anda tuju mungkin telah dipindahkan atau belum tersedia.
                </p>
              </div>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
