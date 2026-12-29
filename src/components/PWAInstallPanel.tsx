import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../utils/usePWAInstall';

export const PWAInstallCard: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  return (
    <>
      <section
        aria-label="安装手机应用"
        className="rounded-2xl p-5 md:p-6 border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          boxShadow: 'var(--shadow-soft)',
        }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <h2
              className="text-base font-semibold font-display"
              style={{ color: 'var(--text-ink)' }}
            >
              安装到安卓手机桌面
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            支持离线畅玩与独立全屏启动，点击即可像原生应用一样添加至主屏幕。
          </p>
        </div>

        {isInstallable ? (
          <button
            type="button"
            onClick={() => {
              void install();
            }}
            className="self-start sm:self-auto min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-fg)',
            }}
          >
            <Download className="w-4 h-4" />
            立即安装应用
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="self-start sm:self-auto min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium border flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-ink)',
            }}
          >
            <Download className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            查看安装步骤
          </button>
        )}
      </section>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl p-6 border animate-pop"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              boxShadow: '0 20px 45px rgba(0, 0, 0, 0.18)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <h3
                id="pwa-guide-title"
                className="text-lg font-semibold font-display"
                style={{ color: 'var(--text-ink)' }}
              >
                安装「砚纸数独」到手机
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="关闭安装说明"
                className="min-h-[36px] min-w-[36px] -mr-2 -mt-2 flex items-center justify-center rounded-lg cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              {isIOS ? (
                <>
                  <p>
                    1. 使用 <strong style={{ color: 'var(--text-ink)' }}>Safari 浏览器</strong> 打开本页面。
                  </p>
                  <p>
                    2. 点击底部工具栏的 <strong style={{ color: 'var(--text-ink)' }}>分享</strong> 按钮。
                  </p>
                  <p>
                    3. 下滑选择 <strong style={{ color: 'var(--text-ink)' }}>添加到主屏幕</strong>，即可全屏启动。
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. 使用安卓手机的 <strong style={{ color: 'var(--text-ink)' }}>Chrome / Edge</strong> 浏览器打开应用分享链接。
                  </p>
                  <p>
                    2. 点击右上角菜单 <strong style={{ color: 'var(--text-ink)' }}>⋮</strong>，选择{' '}
                    <strong style={{ color: 'var(--text-ink)' }}>安装应用</strong> 或{' '}
                    <strong style={{ color: 'var(--text-ink)' }}>添加到主屏幕</strong>。
                  </p>
                  <p>
                    3. {isAndroid ? '确认添加后即可从桌面图标全屏独立运行，支持离线做题。' : '确认安装后即可在桌面像独立应用一样全屏运行并支持离线使用。'}
                  </p>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-fg)',
              }}
            >
              知道了
            </button>
          </div>
        </div>
      )}
    </>
  );
};
