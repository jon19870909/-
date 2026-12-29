import React, { useState } from 'react';
import {
  Check,
  RefreshCw,
  Trash2,
  Bell,
  Palette,
  SlidersHorizontal,
  Database,
} from 'lucide-react';
import type {
  BankManifest,
  MistakeLimit,
  ProgressEntry,
  UserSettings,
} from '../shared/types';
import { calculateDailyStreaks, getTodayKey } from '../shared/sudokuRules';
import { BOARD_THEMES } from '../utils/themes';
import { ConfirmModal } from './ConfirmModal';
import { PWAInstallCard } from './PWAInstallPanel';

interface SettingsViewProps {
  settings: UserSettings;
  onUpdateSettings: (partial: Partial<UserSettings>) => void;
  manifest: BankManifest;
  bankOnline: boolean;
  isUpdatingBank: boolean;
  bankUpdateMessage: string | null;
  onCheckBankUpdate: (force?: boolean) => void;
  progressMap: Record<string, ProgressEntry>;
  onResetAllData: () => void;
}

const ToggleRow: React.FC<{
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}> = ({ label, description, checked, onChange }) => (
  <div
    className="py-3.5 flex items-center justify-between gap-4 border-b last:border-b-0"
    style={{ borderColor: 'var(--border-hairline)' }}
  >
    <div className="min-w-0">
      <p className="text-sm font-medium" style={{ color: 'var(--text-ink)' }}>
        {label}
      </p>
      <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {description}
      </p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer"
      style={{
        backgroundColor: checked ? 'var(--accent)' : 'var(--bg-subtle)',
        border: checked ? 'none' : '1px solid var(--border-cell)',
      }}
    >
      <span
        className="block w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-150"
        style={{
          transform: checked ? 'translateX(24px)' : 'translateX(3px)',
        }}
      />
    </button>
  </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  manifest,
  bankOnline,
  isUpdatingBank,
  bankUpdateMessage,
  onCheckBankUpdate,
  progressMap,
  onResetAllData,
}) => {
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const streaks = calculateDailyStreaks(progressMap, getTodayKey());
  const totalClassicDone = Object.values(progressMap).filter(
    (e) => e.mode === 'classic' && e.status === 'completed'
  ).length;
  const totalKillerDone = Object.values(progressMap).filter(
    (e) => e.mode === 'killer' && e.status === 'completed'
  ).length;

  const formattedUpdatedAt = (() => {
    try {
      const dt = new Date(manifest.updatedAt);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')} ${String(dt.getHours()).padStart(2, '0')}:${String(
        dt.getMinutes()
      ).padStart(2, '0')}`;
    } catch {
      return manifest.updatedAt;
    }
  })();

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 pt-5 md:pt-8 pb-24 md:pb-12 animate-settle">
      <div className="mb-6 md:mb-8">
        <h1
          className="text-2xl md:text-3xl font-semibold tracking-tight font-display"
          style={{ color: 'var(--text-ink)' }}
        >
          设置
        </h1>
        <p className="mt-1.5 text-sm" style={{ color: 'var(--text-muted)' }}>
          调整棋盘纸墨配色、填写提醒辅助与服务端题库同步。
        </p>
      </div>

      <div className="space-y-6">
        {/* 1. Board Color Theme */}
        <section
          aria-label="棋盘颜色主题"
          className="rounded-2xl p-5 md:p-6 border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="flex items-center gap-2 mb-4">
            <Palette className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-ink)' }}>
              棋盘配色主题
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {BOARD_THEMES.map((theme) => {
              const active = settings.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onUpdateSettings({ theme: theme.id })}
                  aria-pressed={active}
                  className="p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3.5"
                  style={{
                    backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-canvas)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-hairline)',
                  }}
                >
                  {/* Mini 3x3 board preview */}
                  <div
                    className="w-12 h-12 rounded-lg grid grid-cols-3 grid-rows-3 overflow-hidden shrink-0 border"
                    style={{
                      backgroundColor: theme.swatches.surface,
                      borderColor: theme.swatches.ink,
                    }}
                    aria-hidden="true"
                  >
                    {[5, 0, 3, 0, 9, 0, 2, 0, 7].map((n, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-center text-[10px] font-mono-num font-semibold"
                        style={{
                          backgroundColor:
                            i === 4
                              ? theme.swatches.peer
                              : i === 0
                                ? theme.swatches.canvas
                                : theme.swatches.surface,
                          color: i === 4 ? theme.swatches.accent : theme.swatches.ink,
                        }}
                      >
                        {n !== 0 ? n : ''}
                      </div>
                    ))}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold truncate" style={{ color: 'var(--text-ink)' }}>
                        {theme.name}
                      </span>
                      {active && (
                        <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                      )}
                    </div>
                    <p className="text-xs mt-0.5 truncate" style={{ color: 'var(--text-muted)' }}>
                      {theme.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Fill Assist & Reminders */}
        <section
          aria-label="填写辅助与提醒"
          className="rounded-2xl p-5 md:p-6 border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-ink)' }}>
              填写提醒与辅助
            </h2>
          </div>

          <ToggleRow
            label="同行、同列、同宫高亮"
            description="选中格子时柔和底色标记关联区域，降低扫视疲劳。"
            checked={settings.highlightPeers}
            onChange={(v) => onUpdateSettings({ highlightPeers: v })}
          />
          <ToggleRow
            label="相同数字高亮"
            description="同步凸显盘面上与当前选中格相同的数字及对应笔记。"
            checked={settings.highlightSameNumber}
            onChange={(v) => onUpdateSettings({ highlightSameNumber: v })}
          />
          <ToggleRow
            label="冲突错误实时提醒"
            description="填数出现重复或与正解不符时即时标红并记入错误次数。"
            checked={settings.liveConflictCheck}
            onChange={(v) => onUpdateSettings({ liveConflictCheck: v })}
          />
          <ToggleRow
            label="杀手数独笼子求和校验"
            description="实时检测笼内重复数字、总和超出目标以及填满总和不符。"
            checked={settings.killerCageCheck}
            onChange={(v) => onUpdateSettings({ killerCageCheck: v })}
          />
          <ToggleRow
            label="自动清除冲突候选笔记"
            description="正确填入数字后，自动移除同行、同列、同宫中对应的候选数。"
            checked={settings.autoClearNotes}
            onChange={(v) => onUpdateSettings({ autoClearNotes: v })}
          />
          <ToggleRow
            label="键盘显示剩余可填数量"
            description="在 1–9 数字按键下方提示盘面尚待填入的数量。"
            checked={settings.showRemainingCounts}
            onChange={(v) => onUpdateSettings({ showRemainingCounts: v })}
          />
          <ToggleRow
            label="轻柔纸墨音效"
            description="点击、填数、冲突、提示与完成时播放柔和的合成音效。"
            checked={settings.soundEnabled}
            onChange={(v) => onUpdateSettings({ soundEnabled: v })}
          />

          <div
            className="pt-4 mt-1 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <p className="text-sm font-medium" style={{ color: 'var(--text-ink)' }}>
                错误次数上限
              </p>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                达到上限后提示中断，可选择重新挑战或临时解除。
              </p>
            </div>
            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl self-start sm:self-auto"
              style={{ backgroundColor: 'var(--bg-subtle)' }}
              role="group"
              aria-label="选择错误次数上限"
            >
              {([0, 3, 5] as MistakeLimit[]).map((limit) => {
                const active = settings.mistakeLimit === limit;
                return (
                  <button
                    key={limit}
                    type="button"
                    onClick={() => onUpdateSettings({ mistakeLimit: limit })}
                    aria-pressed={active}
                    className="min-h-[34px] px-3.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap"
                    style={{
                      backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                      color: active ? 'var(--text-ink)' : 'var(--text-muted)',
                      boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                    }}
                  >
                    {limit === 0 ? '不限制' : `${limit} 次`}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. Daily Practice Reminder */}
        <section
          aria-label="每日打卡提醒"
          className="rounded-2xl p-5 md:p-6 border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <Bell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-ink)' }}>
              每日打卡提醒
            </h2>
          </div>

          <ToggleRow
            label="站内每日练习提醒"
            description="超过设定时间且今日尚未打卡时，在「每日一练」顶部温和提示。"
            checked={settings.dailyReminderEnabled}
            onChange={(v) => onUpdateSettings({ dailyReminderEnabled: v })}
          />

          <div
            className="pt-3.5 flex flex-wrap items-center justify-between gap-3 border-t"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <label
              htmlFor="daily-reminder-time"
              className="text-sm font-medium"
              style={{ color: 'var(--text-ink)' }}
            >
              目标提醒时间
            </label>
            <input
              id="daily-reminder-time"
              type="time"
              disabled={!settings.dailyReminderEnabled}
              value={settings.dailyReminderTime}
              onChange={(e) => onUpdateSettings({ dailyReminderTime: e.target.value })}
              className="min-h-[40px] px-3 rounded-lg border text-sm font-mono-num disabled:opacity-45"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-ink)',
              }}
            />
          </div>

          <div
            className="mt-4 pt-4 border-t grid grid-cols-3 gap-4 text-center sm:text-left"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div>
              <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>当前连胜</p>
              <p className="mt-0.5 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                {streaks.currentStreak} 天
              </p>
            </div>
            <div>
              <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>经典已完成</p>
              <p className="mt-0.5 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                {totalClassicDone} / 2000
              </p>
            </div>
            <div>
              <p className="text-xs" style={{ color: 'var(--text-subtle)' }}>杀手已完成</p>
              <p className="mt-0.5 text-lg font-semibold font-mono-num" style={{ color: 'var(--text-ink)' }}>
                {totalKillerDone} / 2000
              </p>
            </div>
          </div>
        </section>

        {/* 4. Dynamic Online Puzzle Bank Update */}
        <section
          aria-label="网络题库更新"
          className="rounded-2xl p-5 md:p-6 border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
            boxShadow: 'var(--shadow-soft)',
          }}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                <h2 className="text-base font-semibold font-display" style={{ color: 'var(--text-ink)' }}>
                  题库在线更新
                </h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                当前版本 <strong className="font-mono-num">{manifest.version}</strong>
                <span className="mx-1.5" aria-hidden="true">·</span>
                {bankOnline ? '已连接题库服务' : '离线缓存模式'}
                <span className="mx-1.5" aria-hidden="true">·</span>
                上次同步 <span className="tabular-nums">{formattedUpdatedAt}</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: 'var(--text-subtle)' }}>
                {manifest.releaseNotes}
              </p>
              {manifest.availableUpdate && (
                <p className="mt-2 text-xs font-medium" style={{ color: 'var(--accent)' }}>
                  发现新题库版本 {manifest.availableUpdate.version}：{manifest.availableUpdate.releaseNotes}
                </p>
              )}
              {bankUpdateMessage && (
                <p className="mt-2 text-xs font-medium" style={{ color: 'var(--success)' }}>
                  {bankUpdateMessage}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onCheckBankUpdate(!manifest.availableUpdate)}
              disabled={isUpdatingBank}
              className="min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              <RefreshCw className={`w-4 h-4 ${isUpdatingBank ? 'animate-spin' : ''}`} />
              {isUpdatingBank
                ? '正在更新...'
                : manifest.availableUpdate
                  ? '立即更新题库'
                  : '检查并刷新题库'}
            </button>
          </div>
        </section>

        {/* 5. Install on Android / Mobile */}
        <PWAInstallCard />

        {/* 6. Local Data Reset */}
        <section
          aria-label="本地数据管理"
          className="rounded-2xl p-5 md:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-ink)' }}>
              重置本机数据
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              清空所有打卡日历、未完成残局、通关记录及个人设置（不影响服务端题库）。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="self-start sm:self-auto min-h-[40px] px-4 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'transparent',
              borderColor: 'var(--danger)',
              color: 'var(--danger)',
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            重置进度
          </button>
        </section>
      </div>

      <ConfirmModal
        open={confirmResetOpen}
        title="确认清空本机所有进度？"
        description="此操作将永久清除本地保存的每日打卡记录、各难度通关数、进行中残局与个人偏好设置，且无法恢复。"
        primaryLabel="确认清空"
        dangerPrimary
        onPrimary={() => {
          setConfirmResetOpen(false);
          onResetAllData();
        }}
        onClose={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
