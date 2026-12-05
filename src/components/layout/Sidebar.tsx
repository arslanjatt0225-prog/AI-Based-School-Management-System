import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  LogOut,
  GraduationCap,
} from 'lucide-react';
import { getNavigationForRole, NavGroup } from '../../config/navigation';
import { RoleType, School, UserProfile } from '../../types';
import { cn } from '../../lib/utils';

interface SidebarProps {
  currentRole: RoleType;
  currentNav: string;
  onSelectNav: (id: string) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  isCollapsed: boolean;
  onToggleCollapsed: () => void;
  schoolName?: string;
  school?: School;
  currentUser: UserProfile;
  onLogout: () => void;
}

interface HoveredTooltipState {
  label: string;
  badge?: string;
  top: number;
  left: number;
}

function getModuleIconTone(navId: string): string {
  if (navId === 'overview' || navId === 'student-dashboard') {
    return 'bg-sky-400/20 text-sky-300';
  }
  if (
    navId === 'students' ||
    navId === 'admissions' ||
    navId === 'schools' ||
    navId === 'student-search' ||
    navId === 'excel-import'
  ) {
    return 'bg-blue-400/20 text-blue-300';
  }
  if (navId === 'faculty' || navId === 'school-users') {
    return 'bg-emerald-400/20 text-emerald-300';
  }
  if (navId === 'classes' || navId === 'curriculum') {
    return 'bg-indigo-400/20 text-indigo-300';
  }
  if (navId === 'attendance' || navId === 'student-attendance') {
    return 'bg-violet-400/20 text-violet-300';
  }
  if (navId === 'fees' || navId === 'fee-challans' || navId === 'fee-defaulters') {
    return 'bg-amber-400/20 text-amber-300';
  }
  if (
    navId.includes('exam') ||
    navId.includes('paper') ||
    navId.includes('question') ||
    navId === 'study-material' ||
    navId === 'marks-entry' ||
    navId === 'student-results'
  ) {
    return 'bg-teal-400/20 text-teal-300';
  }
  if (
    navId === 'report-cards' ||
    navId === 'item-analysis' ||
    navId.includes('analytics')
  ) {
    return 'bg-pink-400/20 text-pink-300';
  }
  if (navId === 'notifications') {
    return 'bg-cyan-400/20 text-cyan-300';
  }
  return 'bg-purple-400/20 text-purple-300';
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentRole,
  currentNav,
  onSelectNav,
  isMobileOpen,
  onCloseMobile,
  isCollapsed,
  onToggleCollapsed,
  schoolName = 'Al Miftah Academy',
  school,
  currentUser,
  onLogout,
}) => {
  const navGroups: NavGroup[] = getNavigationForRole(currentRole);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredTooltipState | null>(null);

  const toggleGroup = (groupName: string) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupName]: !prev[groupName],
    }));
  };

  const displayName = 'Al Miftah Academy';

  const campusDisplay =
    currentRole === 'super-admin' && !school
      ? 'Multi-Tenant Cloud ERP'
      : `${school?.name || schoolName} · ${school?.campusName || 'Main Campus'}`;

  const logoUrl = school?.logoUrl || '/logo/schoolpro-logo.svg';

  const formatRoleLabel = (role: RoleType) => {
    return role
      .split('-')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  };

  const handleMouseEnterTooltip = (
    e: React.MouseEvent<HTMLButtonElement>,
    label: string,
    badge?: string
  ) => {
    if (!isCollapsed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setHoveredTooltip({
      label,
      badge,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
    });
  };

  const handleMouseLeaveTooltip = () => {
    setHoveredTooltip(null);
  };

  const renderSidebarContent = (mobileDrawer = false) => {
    const compact = isCollapsed && !mobileDrawer;

    return (
      <div
        className="flex flex-col h-full select-none relative overflow-hidden text-white border-r border-white/10"
        style={{
          background:
            'linear-gradient(175deg, var(--school-sidebar-start, #141A3B) 0%, var(--school-sidebar-mid, #1E285B) 55%, var(--school-sidebar-end, #273274) 100%)',
        }}
      >
        {/* Colorful Ambient Sidebar Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 -left-16 w-52 h-52 rounded-full opacity-30 blur-3xl"
          style={{ backgroundColor: 'var(--school-primary, #4F46E5)' }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-12 -right-20 w-44 h-44 rounded-full opacity-20 blur-3xl"
          style={{ backgroundColor: 'var(--school-accent, #7C3AED)' }}
        />

        {/* Sidebar Header: Emblem, Academy Name & Collapse Toggle */}
        <div
          className={cn(
            'relative z-10 shrink-0 flex items-center justify-between border-b border-white/10 bg-black/10',
            compact ? 'px-2 py-3.5 flex-col gap-2.5' : 'px-4 py-3.5'
          )}
        >
          <div className={cn('flex items-center gap-2.5 min-w-0', compact && 'justify-center')}>
            <div className="w-9 h-9 rounded-xl bg-white flex items-center justify-center shrink-0 shadow-lg p-1.5 ring-2 ring-white/25">
              {logoUrl ? (
                <img
                  src={logoUrl}
                  alt={displayName}
                  className="w-full h-full object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <GraduationCap
                  className="w-5 h-5"
                  style={{ color: 'var(--school-primary, #4F46E5)' }}
                />
              )}
            </div>

            {!compact && (
              <div className="flex flex-col min-w-0">
                <span className="font-extrabold text-[13.5px] leading-tight tracking-tight truncate text-white">
                  {displayName}
                </span>
                <span className="text-[10px] text-indigo-200/80 truncate mt-0.5">
                  {campusDisplay}
                </span>
              </div>
            )}
          </div>

          {!mobileDrawer && (
            <button
              type="button"
              onClick={onToggleCollapsed}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              title={compact ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden md:flex items-center justify-center w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-indigo-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              {compact ? (
                <PanelLeftOpen className="w-3.5 h-3.5" />
              ) : (
                <PanelLeftClose className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {mobileDrawer && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="md:hidden flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Primary Sidebar Navigation"
          className={cn(
            'relative z-10 flex-1 min-h-0 overflow-y-auto overflow-x-hidden py-3.5 space-y-4',
            compact ? 'px-1.5' : 'px-2.5'
          )}
        >
          {navGroups.map((group) => {
            const isGroupCollapsed = collapsedGroups[group.groupName] && !compact;
            return (
              <div key={group.groupName} className="space-y-1">
                {!compact && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.groupName)}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-indigo-200/65 hover:text-white transition-colors text-left cursor-pointer"
                  >
                    <span className="truncate">{group.groupName}</span>
                    {isGroupCollapsed ? (
                      <ChevronRight className="w-3 h-3 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3 h-3 shrink-0" />
                    )}
                  </button>
                )}

                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = currentNav === item.id;
                      const iconTone = getModuleIconTone(item.id);

                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectNav(item.id);
                            if (mobileDrawer) onCloseMobile();
                          }}
                          onMouseEnter={(e) =>
                            handleMouseEnterTooltip(e, item.label, item.badge)
                          }
                          onMouseLeave={handleMouseLeaveTooltip}
                          onFocus={(e) => {
                            if (compact) {
                              const rect = e.currentTarget.getBoundingClientRect();
                              setHoveredTooltip({
                                label: item.label,
                                badge: item.badge,
                                top: rect.top + rect.height / 2,
                                left: rect.right + 12,
                              });
                            }
                          }}
                          onBlur={handleMouseLeaveTooltip}
                          aria-current={isActive ? 'page' : undefined}
                          aria-label={compact ? item.label : undefined}
                          style={
                            isActive
                              ? {
                                  background:
                                    'linear-gradient(135deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
                                  color: 'var(--school-primary-fg, #FFFFFF)',
                                }
                              : undefined
                          }
                          className={cn(
                            'group relative w-full flex items-center text-left rounded-xl transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50',
                            compact ? 'justify-center p-1.5' : 'gap-2.5 px-2.5 py-1.5',
                            isActive
                              ? 'font-semibold shadow-lg shadow-indigo-950/40 ring-1 ring-white/25'
                              : 'text-indigo-100/85 hover:text-white hover:bg-white/10'
                          )}
                        >
                          {isActive && !compact && (
                            <span
                              aria-hidden="true"
                              className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 rounded-r-full bg-white"
                            />
                          )}

                          <span
                            className={cn(
                              'flex items-center justify-center shrink-0 rounded-lg transition-transform duration-150',
                              compact ? 'w-8 h-8' : 'w-6.5 h-6.5',
                              isActive
                                ? 'bg-white/20 text-white shadow-xs'
                                : cn(iconTone, 'group-hover:scale-105')
                            )}
                          >
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                          </span>

                          {!compact && (
                            <div className="flex items-center justify-between w-full min-w-0 gap-1.5">
                              <span className="text-[12.5px] truncate">{item.label}</span>
                              {item.badge && (
                                <span
                                  className={cn(
                                    'text-[10px] font-mono shrink-0 px-1.5 py-0.5 rounded-md',
                                    isActive
                                      ? 'bg-white/25 text-white font-semibold'
                                      : 'text-indigo-100/90 bg-white/10'
                                  )}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom User Profile & Logout Section */}
        <div
          className={cn(
            'relative z-10 shrink-0 mt-auto border-t border-white/10 bg-black/25 backdrop-blur-xs',
            compact ? 'p-2' : 'p-3',
            mobileDrawer && 'pb-[max(0.875rem,env(safe-area-inset-bottom))]'
          )}
        >
          {!compact ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="w-8.5 h-8.5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ring-2 ring-white/30 shadow-md"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
                    color: 'var(--school-primary-fg, #FFFFFF)',
                  }}
                >
                  {currentUser.name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold truncate leading-tight text-white">
                    {currentUser.name}
                  </p>
                  <p className="text-[10px] text-indigo-200/80 truncate mt-0.5">
                    {formatRoleLabel(currentRole)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onLogout();
                  if (mobileDrawer) onCloseMobile();
                }}
                className="w-full flex items-center justify-center gap-1.5 h-8 px-3 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 shrink-0" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <button
                type="button"
                onMouseEnter={(e) =>
                  handleMouseEnterTooltip(
                    e,
                    `${currentUser.name} (${formatRoleLabel(currentRole)})`
                  )
                }
                onMouseLeave={handleMouseLeaveTooltip}
                className="w-8.5 h-8.5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ring-2 ring-white/30 shadow-md cursor-default"
                style={{
                  background:
                    'linear-gradient(135deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
                  color: 'var(--school-primary-fg, #FFFFFF)',
                }}
                aria-label={`${currentUser.name} - ${formatRoleLabel(currentRole)}`}
              >
                {currentUser.name
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')}
              </button>

              <button
                type="button"
                onClick={onLogout}
                onMouseEnter={(e) => handleMouseEnterTooltip(e, 'Sign Out Session')}
                onMouseLeave={handleMouseLeaveTooltip}
                aria-label="Sign Out"
                className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop & Tablet Fixed Full-Height Sidebar (244px expanded / 64px collapsed) */}
      <aside
        className={cn(
          'hidden md:flex md:flex-col shrink-0 z-30 h-full overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
          isCollapsed ? 'w-[64px]' : 'w-[244px]'
        )}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Collapsed Floating Tooltip */}
      {isCollapsed && hoveredTooltip && (
        <div
          role="tooltip"
          style={{
            top: `${hoveredTooltip.top}px`,
            left: `${hoveredTooltip.left}px`,
            transform: 'translateY(-50%)',
          }}
          className="fixed z-50 hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#141A3B] text-white text-xs font-semibold shadow-2xl border border-indigo-400/35 pointer-events-none whitespace-nowrap sp-dropdown-enter"
        >
          <span>{hoveredTooltip.label}</span>
          {hoveredTooltip.badge && (
            <span className="text-[10px] font-mono font-bold text-cyan-300">
              · {hoveredTooltip.badge}
            </span>
          )}
        </div>
      )}

      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/65 backdrop-blur-xs md:hidden transition-opacity"
        />
      )}

      {/* Mobile Slide-In Sidebar Drawer */}
      <div
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[min(17.5rem,calc(100vw-2.5rem))] sm:w-64 h-dvh transform transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] md:hidden shadow-2xl',
          isMobileOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {renderSidebarContent(true)}
      </div>
    </>
  );
};
