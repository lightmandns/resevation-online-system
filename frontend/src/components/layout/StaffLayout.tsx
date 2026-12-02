import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  Boxes,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileClock,
  Grid2x2,
  LayoutDashboard,
  LogOut,
  Menu,
  PackagePlus,
  Settings,
  ShieldAlert,
  Star,
  Tag,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

interface SidebarItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
  badge?: number;
}

interface SidebarGroup {
  title: string;
  items: SidebarItem[];
}

export const StaffLayout: React.FC = () => {
  const { user, unreadCount, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const userRole = String(user?.role ?? '').toLowerCase();

  const hasAccess = (allowedRoles: string[]) => {
    if (userRole === 'manajer') return true; // Manajer = Super Admin
    return allowedRoles.map((r) => r.toLowerCase()).includes(userRole);
  };

  const groups: SidebarGroup[] = [
    {
      title: 'Ringkasan Manajer',
      items: [
        {
          to: '/staff/dashboard',
          label: 'Dashboard Eksekutif',
          icon: LayoutDashboard,
          roles: ['Manajer'],
        },
        {
          to: '/staff/ulasan',
          label: 'Rating & Ulasan',
          icon: Star,
          roles: ['Manajer'],
        },
      ],
    },
    {
      title: 'Operasional Restoran',
      items: [
        {
          to: '/staff/reservasi',
          label: 'Reservasi & Acara',
          icon: CalendarCheck,
          roles: ['Admin', 'Manajer'],
        },
        {
          to: '/staff/pembayaran',
          label: 'Verifikasi Pembayaran',
          icon: CreditCard,
          roles: ['Admin', 'Manajer'],
        },
        {
          to: '/staff/request-menu',
          label: 'Menu Request',
          icon: ClipboardList,
          roles: ['Admin', 'Manajer'],
        },
        {
          to: '/staff/menu',
          label: 'Katalog Menu',
          icon: UtensilsCrossed,
          roles: ['Admin', 'Manajer'],
        },
        {
          to: '/staff/promosi',
          label: 'Promosi',
          icon: Tag,
          roles: ['Admin', 'Manajer'],
        },
        {
          to: '/staff/blok-meja',
          label: 'Blok Meja & Area',
          icon: Grid2x2,
          roles: ['Admin', 'Manajer'],
        },
      ],
    },
    {
      title: 'Inventaris & Gudang',
      items: [
        {
          to: '/staff/stok',
          label: 'Stok Bahan Baku',
          icon: Boxes,
          roles: ['Petugas Inventaris', 'Admin', 'Manajer'],
        },
        {
          to: '/staff/bahan-masuk',
          label: 'Penerimaan Bahan',
          icon: PackagePlus,
          roles: ['Petugas Inventaris', 'Admin', 'Manajer'],
        },
      ],
    },
    {
      title: 'Administrasi Sistem',
      items: [
        {
          to: '/staff/pengguna',
          label: 'Kelola Pengguna',
          icon: Users,
          roles: ['Manajer'],
        },
        {
          to: '/staff/pengaturan',
          label: 'Pengaturan Sistem',
          icon: Settings,
          roles: ['Manajer'],
        },
        {
          to: '/staff/audit-logs',
          label: 'Log Audit',
          icon: FileClock,
          roles: ['Manajer'],
        },
        {
          to: '/staff/security-logs',
          label: 'Log Keamanan',
          icon: ShieldAlert,
          roles: ['Manajer'],
        },
      ],
    },
    {
      title: 'Akun',
      items: [
        {
          to: '/staff/notifikasi',
          label: 'Notifikasi',
          icon: Bell,
          roles: ['Admin', 'Manajer', 'Petugas Inventaris'],
          badge: unreadCount,
        },
      ],
    },
  ];

  const visibleGroups = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => hasAccess(item.roles)),
    }))
    .filter((g) => g.items.length > 0);

  const handleLogout = async () => {
    await logout();
    toast.info('Anda telah keluar dari panel staf.');
    navigate('/login');
  };

  const renderNavContent = (isCompact: boolean, closeMobile?: () => void) => (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <Link
          to="/"
          onClick={closeMobile}
          className="flex items-center gap-2 font-serif text-xl tracking-[0.14em] text-gold-300"
        >
          <img
            src="/img/logo-mazaya-gold.png"
            alt="Logo Kaligrafi Mazaya"
            className="h-8 w-auto object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.22)]"
          />
          {!isCompact && <span>MAZAYA</span>}
        </Link>
        {closeMobile ? (
          <button
            type="button"
            onClick={closeMobile}
            className="rounded-lg p-1.5 text-cream-200 hover:bg-white/10"
            aria-label="Tutup sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="hidden rounded-lg p-1.5 text-cream-200/80 transition-colors hover:bg-white/10 hover:text-white lg:inline-flex"
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <div className="staff-sidebar-scroll flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            {!isCompact && (
              <p className="mb-1.5 px-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold-300/75">
                {group.title}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={closeMobile}
                  title={isCompact ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-gold-400 text-sage-900 shadow-sm'
                        : 'text-cream-100/85 hover:bg-white/10 hover:text-white'
                    } ${isCompact ? 'justify-center px-2' : ''}`
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  {!isCompact && <span className="flex-1 truncate">{item.label}</span>}
                  {!isCompact && item.badge !== undefined && item.badge > 0 && (
                    <span className="rounded-full bg-sage-900/80 px-2 py-0.5 text-[10px] font-bold text-gold-300">
                      {item.badge}
                    </span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-white/10 p-3">
        <Link
          to="/"
          onClick={closeMobile}
          className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-cream-200/80 transition-colors hover:bg-white/10 hover:text-white ${
            isCompact ? 'justify-center px-2' : ''
          }`}
        >
          <ExternalLink className="h-4 w-4 shrink-0" />
          {!isCompact && <span>Halaman Publik</span>}
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className={`mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/15 ${
            isCompact ? 'justify-center px-2' : ''
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!isCompact && <span>Keluar</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-cream-100 text-sage-900">
      {/* Desktop Left Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-sage-600/40 bg-sage-700 text-cream-50 transition-all duration-300 lg:block ${
          collapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(collapsed)}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileDrawerOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 bg-sage-900/55 backdrop-blur-sm"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 h-full w-72 bg-sage-700 text-cream-50 shadow-2xl"
            >
              {renderNavContent(false, () => setMobileDrawerOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Panel Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-cream-200 bg-cream-50/95 px-4 py-3 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="rounded-xl border border-cream-300 bg-white p-2 text-sage-800 hover:bg-sage-50 lg:hidden"
              aria-label="Buka menu navigasi staf"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-gold-600">
                Panel Operasional Mazaya
              </p>
              <p className="text-sm font-bold text-sage-900">
                {user?.nama}{' '}
                <span className="ml-1.5 rounded-full bg-sage-100 px-2.5 py-0.5 text-[11px] font-bold text-sage-800">
                  {user?.role}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/staff/notifikasi"
              className="relative rounded-full border border-cream-300 bg-white p-2 text-sage-700 hover:bg-sage-50"
              title="Notifikasi"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold-500 px-1 text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link to="/profil" className="btn-outline hidden px-3.5 py-1.5 text-xs sm:inline-flex">
              Profil Akun
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
