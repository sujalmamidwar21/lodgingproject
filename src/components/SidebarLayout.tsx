import React, { useState } from 'react';
import {
  BarChart3,
  BedDouble,
  ClipboardCheck,
  Languages,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Receipt,
  Users,
  X,
} from 'lucide-react';
import { BLOSSOM_LOGO_DATA_URI } from '../assets/blossomLogo';
import type { BranchScope, Language, NavTab, UserProfile } from '../types/lodge';
import { canAccessTab, I18N } from '../utils/lodgeLogic';

interface SidebarLayoutProps {
  profile: UserProfile;
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  selectedBranch: BranchScope;
  onSelectBranch: (branch: BranchScope) => void;
  lang: Language;
  onToggleLang: () => void;
  onSignOut: () => void;
  pendingApprovalCount: number;
  pendingReviewCount: number;
  children: React.ReactNode;
}

export function SidebarLayout({
  profile,
  activeTab,
  onSelectTab,
  selectedBranch,
  onSelectBranch,
  lang,
  onToggleLang,
  onSignOut,
  pendingApprovalCount,
  pendingReviewCount,
  children,
}: SidebarLayoutProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const t = I18N[lang];

  const allNavItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeCount?: number;
  }> = [
    { id: 'dashboard', label: t.navDash, icon: LayoutDashboard },
    { id: 'entry', label: t.navEntry, icon: Plus },
    { id: 'customers', label: t.navCust, icon: Users },
    { id: 'rooms', label: t.navRooms, icon: BedDouble },
    { id: 'expenses', label: t.navExpenses, icon: Receipt },
    { id: 'reports', label: t.navReports, icon: BarChart3 },
    {
      id: 'review',
      label: t.navReview,
      icon: ClipboardCheck,
      badgeCount:
        profile.role === 'admin'
          ? pendingApprovalCount + pendingReviewCount
          : pendingReviewCount,
    },
  ];
  const navItems = allNavItems.filter((item) => canAccessTab(profile.role, item.id));

  const activeNav = navItems.find((n) => n.id === activeTab);

  const handleNavClick = (tab: NavTab) => {
    onSelectTab(tab);
    setMobileNavOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="px-5 py-5 border-b border-slate-200 flex items-center gap-3">
        <img
          src={BLOSSOM_LOGO_DATA_URI}
          alt="Blossom Inn Lodge"
          className="w-10 h-10 rounded-lg object-contain shrink-0"
        />
        <div className="min-w-0">
          <div className="font-display font-bold text-base text-slate-900 truncate">
            {t.appTitle}
          </div>
          <div className="text-[11px] text-slate-500 truncate">{t.subtitle}</div>
        </div>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`w-full flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                active
                  ? 'bg-[#9D174D] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {Boolean(item.badgeCount && item.badgeCount > 0) && (
                <span
                  className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded-md ${
                    active ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {item.badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 space-y-3">
        <div className="space-y-0.5">
          <div className="text-sm font-semibold text-slate-900 truncate">{profile.displayName}</div>
          <div className="text-xs text-slate-500 truncate">
            <span className="uppercase font-semibold text-rose-800">{profile.role}</span>
            {' · '}
            {profile.branch === 'all' ? 'All Branches' : profile.branch}
          </div>
          <div className="text-[11px] font-mono text-slate-400 truncate">{profile.email}</div>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          {t.logout}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FBF9FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] bg-white h-full border-r border-slate-200">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="text-xs text-slate-500 hidden sm:block">
                Blossom Inn Lodge ·{' '}
                <span className="text-slate-700 font-medium">
                  {profile.role === 'staff'
                    ? `${profile.branch} Branch (2-Day View)`
                    : selectedBranch === 'all'
                    ? 'Dhankawadi & Nahre'
                    : `${selectedBranch} Branch`}
                </span>
              </div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {activeNav?.label || t.navDash}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {profile.role !== 'staff' && (
              <select
                aria-label={t.branchView}
                value={selectedBranch}
                onChange={(e) => onSelectBranch(e.target.value as BranchScope)}
                className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-700"
              >
                <option value="all">All Branches</option>
                <option value="Dhankawadi">Dhankawadi</option>
                <option value="Nahre">Nahre</option>
              </select>
            )}

            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap shrink-0 transition cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-slate-500" />
              {lang === 'en' ? 'मराठी' : 'EN'}
            </button>

            {activeTab !== 'entry' && (
              <button
                type="button"
                onClick={() => onSelectTab('entry')}
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9D174D] hover:bg-[#831843] text-white text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.navEntry}
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
