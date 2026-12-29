import React from 'react';
import { CalendarDays, Grid3x3, Flame, Settings } from 'lucide-react';
import type { TabId } from '../shared/types';

interface NavigationProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  hasActiveDailyResume: boolean;
  onQuickDailyAction: () => void;
}

const NAV_ITEMS: Array<{ id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'daily', label: '每日一练', icon: CalendarDays },
  { id: 'classic', label: '等级挑战', icon: Grid3x3 },
  { id: 'killer', label: '杀手数独', icon: Flame },
  { id: 'settings', label: '设置', icon: Settings },
];

export const TopDesktopBar: React.FC<NavigationProps> = ({
  activeTab,
  onSelectTab,
  hasActiveDailyResume,
  onQuickDailyAction,
}) => {
  return (
    <header
      className="hidden md:block sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onSelectTab('daily')}
          className="font-display text-xl font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
          style={{ color: 'var(--text-ink)' }}
        >
          砚纸数独
        </button>

        <nav className="flex items-center gap-7" aria-label="主导航">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className="relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute left-0 right-0 -bottom-[17px] h-[2px]"
                    style={{ backgroundColor: 'var(--accent)' }}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={onQuickDailyAction}
          className="min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--accent-fg)',
          }}
        >
          {hasActiveDailyResume ? '继续今日' : '今日练习'}
        </button>
      </div>
    </header>
  );
};

export const BottomMobileNav: React.FC<{
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
}> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="底部导航"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t backdrop-blur-md pb-safe"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-surface) 94%, transparent)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="grid grid-cols-4 h-[60px] items-center">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className="relative h-full flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer"
              style={{ color: active ? 'var(--accent)' : 'var(--text-subtle)' }}
            >
              {active && (
                <span
                  className="absolute top-0 left-5 right-5 h-[2px]"
                  style={{ backgroundColor: 'var(--accent)' }}
                  aria-hidden="true"
                />
              )}
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
