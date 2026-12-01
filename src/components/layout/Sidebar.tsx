import type { RefObject } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Calendar,
  Layers,
  FileText,
  Landmark,
  Newspaper,
  BellRing,
	Bot,
  Users,
  ChevronDown,
  ChevronRight,
  X,
} from 'lucide-react';
import { useSidebarStore } from '@/stores/useSidebarStore';
import { useAuthStore } from '@/stores/useAuthStore';

/**
 * Tipe data untuk struktur item navigasi tunggal
 */
interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badge?: string;
}

/**
 * Tipe data untuk grup navigasi yang memiliki sub-menu (dropdown/collapsible)
 */
interface NavGroup {
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  children: { to: string; label: string }[];
}

/**
 * Prapemuatan (Hover Prefetching) untuk rute-rute lazy loading (fe_strategy.md 8.12).
 * Mengunduh chunk modul di latar belakang saat kursor menyentuh menu, sehingga
 * saat diklik modul sudah tersedia di RAM browser dan Skeleton Suspense tidak berkedip.
 */
const routePrefetchers: Record<string, () => void> = {
  '/ala-ayuning-dewasa': () => { import('@/features/ala-ayuning-dewasa/pages/AlaAyuningDewasaPage'); },
  '/mengatur-dewasa': () => { import('@/features/mengatur-dewasa/pages/MengaturDewasaPage'); },
  '/rubrik-dewasa': () => { import('@/features/rubrik-dewasa/pages/RubrikDewasaPage'); },
  '/wariga-personal': () => { import('@/features/wariga-personal/pages/WarigaPersonalPage'); },
  '/ramalan-sifat': () => { import('@/features/ramalan-sifat/pages/RamalanSifatPage'); },
  '/garis-hidup': () => { import('@/features/garis-hidup/pages/GarisHidupPage'); },
  '/jodoh': () => { import('@/features/jodoh/pages/JodohPage'); },
  '/bhagawadgita': () => { import('@/features/bhagawad-gita/pages/BhagawadGitaPage'); },
  '/pengingat': () => { import('@/features/pengingat/pages/PengingatPage'); },
	'/chatbot': () => { import('@/features/chatbot/pages/ChatbotPage'); },
};

const handlePrefetch = (to: string) => {
  const prefetcher = routePrefetchers[to];
  if (prefetcher) {
    prefetcher();
  }
};

export default function Sidebar({ sidebarRef }: { sidebarRef: RefObject<HTMLElement | null> }) {
  // Mengambil state, status menu persisten, dan fungsi navigasi dari Zustand store
  const { isCollapsed, isMobileOpen, closeMobile, openMenus, toggleSubmenu } =
    useSidebarStore();
  const location = useLocation();

  // Mengambil state autentikasi untuk memeriksa apakah pengguna sedang login sebagai Administrator
  const { user, isAuthenticated } = useAuthStore();
  const isAdmin = Boolean(
    isAuthenticated && user && (user.role || '').trim().toLowerCase() === 'admin'
  );

  /**
   * Definisi daftar menu navigasi utama sesuai dengan desain mockup
   */
  const primaryNavItems: NavItem[] = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/kalender', label: 'Kalender Bali', icon: Calendar },
  ];

  /**
   * Definisi menu Layanan dengan sub-fitur wariga
   */
  const layananGroup: NavGroup = {
    label: 'Layanan',
    icon: Layers,
    children: [
      { to: '/ala-ayuning-dewasa', label: 'Ala Ayuning Dewasa' },
      { to: '/mengatur-dewasa', label: 'Mengatur Dewasa' },
      { to: '/rubrik-dewasa', label: 'Rubrik Dewasa Ayu' },
      { to: '/otonan', label: 'Cari Otonan' },
      { to: '/piodalan', label: 'Piodalan' },
      { to: '/hari-raya', label: 'Hari Raya' },
      { to: '/wariga-personal', label: 'Wariga Personal' },
      { to: '/ramalan-sifat', label: 'Ramalan Sifat' },
      { to: '/garis-hidup', label: 'Garis Hidup' },
      { to: '/jodoh', label: 'Jodoh' },
      { to: '/bhagawadgita', label: 'Bhagawad Gita' },
      { to: '/kartu-ucapan', label: 'Kartu Ucapan' },
    ],
  };

  /**
   * Definisi menu informasi & fitur tambahan
   * Menggantikan nama menu lama 'Info Kita' menjadi 'Warta Budaya'
   */
  const secondaryNavItems: NavItem[] = [
    { to: '/pengingat', label: 'Pengingat', icon: BellRing },
    { to: '/chatbot', label: 'Asisten Pintar', icon: Bot, badge: 'Pro' },
    { to: '/kelola-pura', label: 'Kelola Pura', icon: Landmark },
    // Komunitas memiliki direktori dan buku kas tersendiri meskipun memakai API Pura.
    { to: '/komunitas', label: 'Komunitas', icon: Users },
    { to: '/warta', label: 'Warta Budaya', icon: Newspaper },
    { to: '/keterangan', label: 'Keterangan', icon: FileText },
  ];

  // Pertahankan kunci lama agar preferensi buka/tutup tetap terbaca.
  const adminMenuKey = 'Manajemen User';
  const isAdminMenuOpen = openMenus[adminMenuKey];
  const adminGroup: NavGroup = {
    label: 'Administrasi',
    icon: Users,
    children: [
      { to: '/admin/users', label: 'Pengguna' },
      { to: '/admin/transaksi', label: 'Transaksi User' },
      { to: '/admin/kontribusi', label: 'Pengajuan Kontribusi' },
      { to: '/admin/chatbot', label: 'Pengelolaan Chatbot' },
    ],
  };

  return (
    <>
      {/* ========================================================= */}
      {/* 1. BACKDROP OVERLAY KHUSUS MOBILE (< 1024px)              */}
      {/* Muncul saat drawer mobile terbuka; jika diklik akan menutup*/}
      {/* ========================================================= */}
      {isMobileOpen && (
        <div
          onClick={closeMobile}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden transition-opacity"
          aria-hidden="true"
        />
      )}

      {/* ========================================================= */}
      {/* 2. CONTAINER UTAMA SIDEBAR                                */}
      {/* - Di desktop: lebar w-64 atau w-20 sesuai isCollapsed      */}
      {/* - Di mobile: fixed drawer meluncur dari kiri             */}
      {/* ========================================================= */}
      <aside
        id="site-sidebar"
        ref={sidebarRef}
        role={isMobileOpen ? 'dialog' : undefined}
        aria-modal={isMobileOpen || undefined}
        aria-label="Navigasi utama"
        tabIndex={isMobileOpen ? -1 : undefined}
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200/90 dark:border-slate-800 transition-all duration-300 ease-in-out select-none ${
          isMobileOpen
            ? 'translate-x-0 w-72 shadow-2xl focus:outline-none'
            : 'invisible -translate-x-full lg:visible lg:translate-x-0'
        } ${isCollapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        {/* ========================================================= */}
        {/* 3. HEADER SIDEBAR (LOGO & IDENTITAS APLIKASI)             */}
        {/* Mengikuti AGENTS.md Bagian 5.3: Tinggi h-18 (72px) baku  */}
        {/* ========================================================= */}
        <div className="h-18 flex items-center justify-between px-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <NavLink
            to="/"
            onClick={closeMobile}
            className="flex items-center gap-3 group overflow-hidden [touch-action:manipulation]"
            title="Kembali ke Beranda"
          >
            {/* Logo Resmi Kalender Bali (SVG) */}
            <img
              src="/assets/images/icon/logo-kalenderbali.svg"
              alt="Logo Kalender Bali"
              className="w-10 h-10 shrink-0 object-contain group-hover:scale-105 transition-transform"
            />

            {/* Nama & Tagline Aplikasi (Disembunyikan saat Desktop Collapsed) */}
            {!isCollapsed && (
              <div className="flex flex-col min-w-0 transition-opacity duration-200">
                <span className="font-extrabold text-[#0f172a] dark:text-slate-100 text-base leading-tight tracking-tight truncate">
                  Kalender Bali
                </span>
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 dark:text-slate-500 uppercase truncate">
                  Waktu, Tradisi, & Hari Baik
                </span>
              </div>
            )}
          </NavLink>

          {/* Tombol Tutup Silang di HP (Target sentuh ergonomis min 44x44px) */}
          <button
            type="button"
            onClick={closeMobile}
            className="min-w-11 min-h-11 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 active:scale-95 rounded-xl lg:hidden [touch-action:manipulation] cursor-pointer transition-all"
            aria-label="Tutup menu navigasi"
          >
            <X size={20} />
          </button>
        </div>

        {/* ========================================================= */}
        {/* 4. DAFTAR MENU NAVIGASI (SCROLLABLE AREA)                 */}
        {/* Mengikuti AGENTS.md Bagian 5.3: min-h-11, ergonomis      */}
        {/* Semua menu tergabung dalam satu kesatuan navigasi utuh   */}
        {/* ========================================================= */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden py-4 px-3">
          <nav className="space-y-1">
            {/* Menu Navigasi: Dashboard & Kalender Bali */}
            {primaryNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={closeMobile}
                  className={({ isActive }) =>
                    `group relative flex items-center gap-3 px-3.5 min-h-11 rounded-xl text-sm font-medium border transition-colors duration-150 [touch-action:manipulation] ${
                      isActive
                        ? 'bg-primary-subtle text-primary font-bold border-primary-border shadow-2xs'
                        : 'bg-transparent border-transparent text-slate-600 dark:text-slate-400 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/70'
                    } ${isCollapsed ? 'justify-center px-0' : ''}`
                  }
                >
                  <Icon size={20} className="shrink-0" />
                  {!isCollapsed && (
                    <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          data-nav-badge="true"
                          className="shrink-0 rounded-full border border-teal-200/80 bg-teal-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-teal-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                        >
                          {item.badge}
                        </span>
                      )}
                    </span>
                  )}

                  {/* Floating Tooltip saat Desktop Collapsed (AGENTS.md Bagian 5.3) */}
                  {isCollapsed && (
                    <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                      {item.label}
                    </span>
                  )}
                </NavLink>
              );
            })}

            {/* Menu Accordion: Layanan */}
            <div>
              <button
                type="button"
                onClick={() => toggleSubmenu(layananGroup.label)}
                className={`group relative w-full flex items-center justify-between px-3.5 min-h-11 rounded-xl text-sm font-medium border bg-transparent border-transparent transition-colors duration-150 text-slate-600 dark:text-slate-400 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/70 [touch-action:manipulation] cursor-pointer ${
                  isCollapsed ? 'justify-center px-0' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <layananGroup.icon size={20} className="shrink-0" />
                  {!isCollapsed && <span className="truncate">{layananGroup.label}</span>}
                </div>

                {!isCollapsed && (
                  <span className="text-slate-400 transition-transform duration-200">
                    {openMenus[layananGroup.label] ? (
                      <ChevronDown size={16} />
                    ) : (
                      <ChevronRight size={16} />
                    )}
                  </span>
                )}

                {/* Tooltip untuk collapsed mode */}
                {isCollapsed && (
                  <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                    {layananGroup.label}
                  </span>
                )}
              </button>

              {/* Sub-item Layanan dengan Smooth Grid Accordion */}
              {!isCollapsed && (
                <div
                  inert={!openMenus[layananGroup.label]}
                  className={`grid transition-all duration-200 ease-in-out ${
                    openMenus[layananGroup.label]
                      ? 'grid-rows-[1fr] opacity-100 mt-1'
                      : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden ml-5 pl-4 border-l border-slate-200/80 dark:border-slate-800 space-y-1">
                    {layananGroup.children.map((subItem) => (
                      <NavLink
                        key={subItem.to}
                        to={subItem.to}
                        onClick={closeMobile}
                        onMouseEnter={() => handlePrefetch(subItem.to)}
                        onTouchStart={() => handlePrefetch(subItem.to)}
                        className={({ isActive }) =>
                          `flex items-center min-h-9 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors duration-150 [touch-action:manipulation] ${
                            isActive
                              ? 'text-primary bg-primary-subtle font-bold border-primary-border'
                              : 'bg-transparent border-transparent text-slate-500 dark:text-slate-400 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-100/60 dark:hover:bg-slate-800/60'
                          }`
                        }
                      >
                        {subItem.label}
                      </NavLink>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {secondaryNavItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={closeMobile}
                  className={({ isActive }) => {
                    // Cek status aktif untuk sub-rute Keterangan dan Warta
                    const isKeteranganActive =
                      item.to === '/keterangan' &&
                      location.pathname.startsWith('/keterangan');
                    const isWartaActive =
                      item.to === '/warta' &&
                      location.pathname.startsWith('/warta');
                    const isItemActive = isActive || isKeteranganActive || isWartaActive;
                    return `group relative flex items-center gap-3 px-3.5 min-h-11 rounded-xl text-sm font-medium border transition-colors duration-150 [touch-action:manipulation] ${
                      isItemActive
                        ? 'bg-primary-subtle text-primary font-bold border-primary-border shadow-2xs'
                        : 'bg-transparent border-transparent text-slate-600 dark:text-slate-400 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/70'
                    } ${isCollapsed ? 'justify-center px-0' : ''}`;
                  }}
                >
                  <Icon size={20} className="shrink-0" />
                  {!isCollapsed && (
                    <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                      <span className="truncate">{item.label}</span>
                      {item.badge && (
                        <span
                          data-nav-badge="true"
                          className="shrink-0 rounded-full border border-teal-200/80 bg-teal-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-teal-700 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                        >
                          {item.badge}
                        </span>
                      )}
                    </span>
                  )}

                  {/* Tooltip collapsed */}
                  {isCollapsed && (
                    <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                      {item.label}
                    </span>
                  )}
                </NavLink>
              );
            })}

            {/* Menu Accordion: Administrasi */}
            {isAdmin && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleSubmenu(adminMenuKey)}
                  className={`group relative w-full flex items-center justify-between px-3.5 min-h-11 rounded-xl text-sm font-medium border bg-transparent border-transparent transition-colors duration-150 text-slate-600 dark:text-slate-400 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/70 [touch-action:manipulation] cursor-pointer ${
                    isCollapsed ? 'justify-center px-0' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <adminGroup.icon size={20} className="shrink-0" />
                    {!isCollapsed && <span className="truncate">{adminGroup.label}</span>}
                  </div>

                  {!isCollapsed && (
                    <span className="text-slate-400 transition-transform duration-200">
                      {isAdminMenuOpen ? (
                        <ChevronDown size={16} />
                      ) : (
                        <ChevronRight size={16} />
                      )}
                    </span>
                  )}

                  {/* Tooltip collapsed */}
                  {isCollapsed && (
                    <span className="absolute left-full ml-3 px-2.5 py-1.5 bg-slate-900 text-white text-xs font-medium rounded-lg shadow-lg whitespace-nowrap opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
                      {adminGroup.label}
                    </span>
                  )}
                </button>

                {/* Sub-item Administrasi dengan Smooth Grid Accordion */}
                {!isCollapsed && (
                  <div
                    inert={!isAdminMenuOpen}
                    className={`grid transition-all duration-200 ease-in-out ${
                      isAdminMenuOpen
                        ? 'grid-rows-[1fr] opacity-100 mt-1'
                        : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden ml-5 pl-4 border-l border-slate-200/80 dark:border-slate-800 space-y-1">
                      {adminGroup.children.map((subItem) => (
                        <NavLink
                          key={subItem.to}
                          to={subItem.to}
                          onClick={closeMobile}
                          className={({ isActive }) =>
                            `flex items-center min-h-9 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors duration-150 [touch-action:manipulation] ${
                              isActive
                                ? 'text-primary bg-primary-subtle font-bold border-primary-border'
                                : 'bg-transparent border-transparent text-slate-500 dark:text-slate-400 hover:text-[#0f172a] dark:hover:text-white hover:bg-slate-100/60 dark:hover:bg-slate-800/60'
                            }`
                          }
                        >
                          {subItem.label}
                        </NavLink>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </nav>
        </div>
      </aside>
    </>
  );
}
