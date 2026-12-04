import React, { useEffect } from 'react';
import { useLanguage } from '../hooks/useLanguage';
import { Shield, Users, Tv, ArrowRight } from 'lucide-react';
import { soundFx } from '../services/audioEffects';
import { vibrateTap } from '../utils/hapticUtils';
import { GameState } from '../types';
import { AnnouncerOverlay } from './AnnouncerOverlay';
import { TimeEstimator } from './TimeEstimator';
import { BrandLogo } from './BrandLogo';
import { getUnifiedStageStatus } from '../utils/statusPresentation';

interface LandingPageProps {
  onEnterAudience: () => void;
  onEnterAdmin: () => void;
  onEnterProjector: () => void;
  onEnterPolicy?: () => void;
  gameState?: GameState;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterAudience,
  onEnterAdmin,
  onEnterProjector,
  onEnterPolicy,
  gameState
}) => {
  const { localLanguage } = useLanguage();
  const isEn = localLanguage !== 'vi';

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '1') {
        e.preventDefault();
        vibrateTap();
        soundFx.playClick();
        onEnterAudience();
      } else if (e.key === '2') {
        e.preventDefault();
        vibrateTap();
        soundFx.playClick();
        onEnterProjector();
      } else if (e.key === '3') {
        e.preventDefault();
        vibrateTap();
        soundFx.playClick();
        onEnterAdmin();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onEnterAudience, onEnterProjector, onEnterAdmin]);

  const schedule = gameState?.event_schedule;
  const isScheduleActive = Boolean(schedule?.enabled || (schedule?.scheduled_start_time || 0) > 0 || schedule?.status);
  const stageStatus = gameState
    ? getUnifiedStageStatus({
        status: gameState.status,
        eventSchedule: gameState.event_schedule,
        panicMode: Boolean(gameState.panic_mode),
        language: isEn ? 'en' : 'vi',
      })
    : null;

  return (
    <div className="w-full min-h-full fluent-mica-canvas relative flex flex-col items-center justify-start text-[#F5EFF9] px-4 py-4 sm:p-6 pb-20 select-none">
      <div className="relative z-10 w-full max-w-6xl mx-auto flex flex-col items-center text-center my-auto py-2 sm:py-4">

        {/* Top Centered Brand Identity Header */}
        <div className="flex flex-col items-center text-center space-y-2.5 sm:space-y-3 max-w-3xl mx-auto mb-5 sm:mb-6">
          <div className="inline-flex items-center justify-center gap-2 text-xs font-mono font-bold tracking-widest text-[#F7CAC9]">
            <span className="text-white/90 font-mono text-[11px] uppercase tracking-wider">
              {isEn ? 'Broadcast Live Arena · BTI 2027' : 'Đấu Trường Phát Sóng Trực Tiếp · BTI 2027'}
            </span>
          </div>

          <div className="relative flex items-center justify-center w-full py-0.5">
            <BrandLogo variant="square" size="xl" />
            <h1 className="sr-only">Beyond The Internet 2027</h1>
          </div>

          <p className="text-sm sm:text-base text-[#B6A6D8] font-normal leading-relaxed max-w-2xl mx-auto">
            {isEn
              ? 'Join the live academic arena, test your wits across every round, and cheer on the contestants right from the hall.'
              : 'Cùng hòa nhịp tranh tài trực tiếp, thử sức qua từng câu hỏi hóc búa và tiếp lửa cho các thí sinh ngay tại hội trường.'}
          </p>

          {stageStatus && (
            <div
              data-stage-tone={stageStatus.tone}
              className="flex items-center justify-center gap-2 text-xs font-mono text-white/70 select-none"
            >
              <span className="text-[11px]">{isEn ? 'Arena status:' : 'Trạng thái sàn đấu:'}</span>
              <span className={`font-bold uppercase tracking-wider inline-flex items-center gap-1.5 ${stageStatus.textColorClass}`}>
                <span className={`w-1.5 h-1.5 rounded-[2px] ${stageStatus.dotColorClass}`} />
                <span>{stageStatus.label}</span>
              </span>
            </div>
          )}
        </div>

        {/* Main 2-Column Arena Hub */}
        {isScheduleActive ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 w-full max-w-6xl mx-auto mb-6 items-stretch text-left">
            <div className="lg:col-span-6 flex">
              <TimeEstimator gameState={gameState} className="w-full h-full" />
            </div>

            <div className="lg:col-span-6 flex flex-col gap-4 justify-between h-full">
              {/* Primary Focal Anchor - Audience & Players */}
              <button
                type="button"
                id="portal-btn-audience"
                onClick={() => {
                  vibrateTap();
                  soundFx.playClick();
                  onEnterAudience();
                }}
                className="group relative flex flex-col items-start text-left p-5 fluent-acrylic-panel rounded-[4px] border-[#F7CAC9]/45 transition-all duration-200 hover:border-[#F7CAC9]/85 active:scale-[0.99] cursor-pointer overflow-hidden justify-between"
              >
                <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#F7CAC9]/80 group-hover:bg-[#F7CAC9] transition-colors" />
                <span className="hidden sm:inline-block absolute top-3.5 right-4 px-1.5 py-0.5 rounded-[2px] bg-white/[0.06] border border-white/10 text-[11px] font-mono text-white/60 tabular-nums">
                  [1]
                </span>
                <div className="flex items-start gap-4 mb-4 pr-10">
                  <div className="w-11 h-11 shrink-0 bg-[#F7CAC9]/15 rounded-[3px] flex items-center justify-center text-[#F7CAC9] border border-[#F7CAC9]/35">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-[#F5EFF9] mb-1 group-hover:text-[#F7CAC9] transition-colors">
                      {isEn ? 'Audience & Players' : 'Khán Giả & Người Tham Gia'}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#E2D9F3]/85 leading-relaxed">
                      {isEn
                        ? 'Answer live questions alongside contestants, climb the leaderboard, and cheer for your favorite contestant.'
                        : 'Đồng hành giải câu hỏi cùng thí sinh, tích lũy điểm thưởng trên bảng vàng và tiếp lửa cho thí sinh yêu thích.'}
                    </p>
                  </div>
                </div>
                <div className="w-full min-h-[44px] py-2.5 px-4 rounded-[3px] bg-[#F7CAC9] text-[#190839] font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 group-hover:bg-white transition-colors mt-auto">
                  <span>{isEn ? 'Enter Arena' : 'Vào Sàn Đấu Ngay'}</span>
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>

              {/* Operations Cards Side-by-Side */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                <button
                  type="button"
                  id="portal-btn-projector"
                  onClick={() => {
                    vibrateTap();
                    soundFx.playClick();
                    onEnterProjector();
                  }}
                  className="group relative flex flex-col text-left p-4 fluent-acrylic-panel rounded-[4px] transition-all duration-200 hover:border-sky-400/60 active:scale-[0.99] cursor-pointer justify-between"
                >
                  <span className="hidden sm:inline-block absolute top-3 right-3.5 px-1.5 py-0.5 rounded-[2px] bg-white/[0.06] border border-white/10 text-[11px] font-mono text-white/55 tabular-nums">
                    [2]
                  </span>
                  <div className="flex items-start gap-3 mb-3.5 pr-9">
                    <div className="w-10 h-10 shrink-0 bg-sky-500/15 rounded-[3px] flex items-center justify-center text-sky-300 border border-sky-400/25">
                      <Tv className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#F5EFF9] mb-1 group-hover:text-sky-300 transition-colors">
                        {isEn ? 'Stage LED Screen' : 'Màn Chiếu Sân Khấu'}
                      </h3>
                      <p className="text-[11px] text-[#B6A6D8]/85 leading-relaxed line-clamp-2">
                        {isEn
                          ? 'Live stage display showing questions, countdowns, and real-time hall results.'
                          : 'Trình chiếu câu hỏi, đồng hồ đếm ngược và bảng điểm trực tiếp.'}
                      </p>
                    </div>
                  </div>
                  <div className="w-full min-h-[44px] py-2 px-3 rounded-[3px] bg-sky-500/15 border border-sky-400/30 text-sky-200 font-bold text-[11px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 group-hover:bg-sky-500/25 group-hover:text-white transition-colors mt-auto">
                    <span>{isEn ? 'Open Stage View' : 'Mở Màn Chiếu'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>

                <button
                  type="button"
                  id="portal-btn-admin"
                  onClick={() => {
                    vibrateTap();
                    soundFx.playClick();
                    onEnterAdmin();
                  }}
                  className="group relative flex flex-col text-left p-4 fluent-acrylic-panel rounded-[4px] transition-all duration-200 hover:border-[#B6A6D8]/60 active:scale-[0.99] cursor-pointer justify-between"
                >
                  <span className="hidden sm:inline-block absolute top-3 right-3.5 px-1.5 py-0.5 rounded-[2px] bg-white/[0.06] border border-white/10 text-[11px] font-mono text-white/55 tabular-nums">
                    [3]
                  </span>
                  <div className="flex items-start gap-3 mb-3.5 pr-9">
                    <div className="w-10 h-10 shrink-0 bg-purple-500/15 rounded-[3px] flex items-center justify-center text-[#B6A6D8] border border-purple-400/25">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#F5EFF9] mb-1 group-hover:text-purple-200 transition-colors">
                        {isEn ? 'Organizers & MC' : 'Ban Tổ Chức & MC'}
                      </h3>
                      <p className="text-[11px] text-[#B6A6D8]/85 leading-relaxed line-clamp-2">
                        {isEn
                          ? 'Manage contest rounds, trigger stage timers, moderate Q&A, and review scores.'
                          : 'Dẫn dắt vòng thi, mở câu hỏi sân khấu và duyệt giao lưu hỏi đáp.'}
                      </p>
                    </div>
                  </div>
                  <div className="w-full min-h-[44px] py-2 px-3 rounded-[3px] bg-purple-500/15 border border-purple-400/30 text-[#E2D9F3] font-bold text-[11px] uppercase tracking-wider inline-flex items-center justify-center gap-1.5 group-hover:bg-purple-500/25 group-hover:text-white transition-colors mt-auto">
                    <span>{isEn ? 'Control Panel' : 'Bàn Điều Khiển'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Fallback 2-Column Action Portal Cards when schedule is inactive */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 w-full max-w-4xl mx-auto mb-8 items-stretch">
            <button
              type="button"
              id="portal-btn-audience"
              onClick={() => {
                vibrateTap();
                soundFx.playClick();
                onEnterAudience();
              }}
              className="group relative flex flex-col items-center sm:items-start text-center sm:text-left p-6 sm:p-7 fluent-acrylic-panel rounded-[4px] border-[#F7CAC9]/45 transition-all duration-200 hover:border-[#F7CAC9]/85 active:scale-[0.99] cursor-pointer overflow-hidden h-full justify-between"
            >
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-[#F7CAC9]/80 group-hover:bg-[#F7CAC9] transition-colors" />
              <span className="hidden sm:inline-block absolute top-3.5 right-4 px-1.5 py-0.5 rounded-[2px] bg-white/[0.06] border border-white/10 text-[11px] font-mono text-white/60 tabular-nums">
                [1]
              </span>
              <div>
                <div className="w-14 h-14 bg-[#F7CAC9]/15 rounded-[3px] flex items-center justify-center text-[#F7CAC9] mb-4 border border-[#F7CAC9]/35 mx-auto sm:mx-0">
                  <Users className="w-7 h-7" />
                </div>
                <h2 className="text-lg sm:text-xl font-extrabold text-[#F5EFF9] mb-1.5 group-hover:text-[#F7CAC9] transition-colors">
                  {isEn ? 'Audience & Players' : 'Khán Giả & Người Tham Gia'}
                </h2>
                <p className="text-xs sm:text-sm text-[#E2D9F3]/85 mb-5 leading-relaxed">
                  {isEn
                    ? 'Answer live questions alongside contestants, climb the leaderboard, and cheer for your favorite contestant.'
                    : 'Đồng hành giải câu hỏi cùng thí sinh, tích lũy điểm thưởng trên bảng vàng và tiếp lửa cho thí sinh yêu thích.'}
                </p>
              </div>
              <div className="w-full min-h-[44px] py-2.5 px-4 rounded-[3px] bg-[#F7CAC9] text-[#190839] font-extrabold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-2 group-hover:bg-white transition-colors mt-auto">
                <span>{isEn ? 'Enter Arena' : 'Vào Sàn Đấu Ngay'}</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </button>

            <div className="flex flex-col gap-4 justify-between h-full">
              <button
                type="button"
                id="portal-btn-projector"
                onClick={() => {
                  vibrateTap();
                  soundFx.playClick();
                  onEnterProjector();
                }}
                className="group relative flex flex-col text-left p-5 sm:p-6 fluent-acrylic-panel rounded-[4px] transition-all duration-200 hover:border-sky-400/60 active:scale-[0.99] cursor-pointer flex-1 justify-between"
              >
                <span className="hidden sm:inline-block absolute top-3.5 right-4 px-1.5 py-0.5 rounded-[2px] bg-white/[0.06] border border-white/10 text-[11px] font-mono text-white/55 tabular-nums">
                  [2]
                </span>
                <div className="flex items-start gap-4 mb-3 pr-9">
                  <div className="w-11 h-11 shrink-0 bg-sky-500/15 rounded-[3px] flex items-center justify-center text-sky-300 border border-sky-400/25">
                    <Tv className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#F5EFF9] mb-1 group-hover:text-sky-300 transition-colors">
                      {isEn ? 'Stage LED Screen' : 'Màn Chiếu Sân Khấu'}
                    </h3>
                    <p className="text-xs text-[#B6A6D8]/85 leading-relaxed line-clamp-2">
                      {isEn
                        ? 'Live stage display showing questions, countdowns, and real-time hall results.'
                        : 'Trình chiếu câu hỏi, đồng hồ đếm ngược và bảng điểm trực tiếp trên màn hình lớn.'}
                    </p>
                  </div>
                </div>
                <div className="w-full min-h-[44px] py-2 px-3 rounded-[3px] bg-sky-500/15 border border-sky-400/30 text-sky-200 font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 group-hover:bg-sky-500/25 group-hover:text-white transition-colors mt-2">
                  <span>{isEn ? 'Open Stage View' : 'Mở Màn Chiếu'}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>

              <button
                type="button"
                id="portal-btn-admin"
                onClick={() => {
                  vibrateTap();
                  soundFx.playClick();
                  onEnterAdmin();
                }}
                className="group relative flex flex-col text-left p-5 sm:p-6 fluent-acrylic-panel rounded-[4px] transition-all duration-200 hover:border-[#B6A6D8]/60 active:scale-[0.99] cursor-pointer flex-1 justify-between"
              >
                <span className="hidden sm:inline-block absolute top-3.5 right-4 px-1.5 py-0.5 rounded-[2px] bg-white/[0.06] border border-white/10 text-[11px] font-mono text-white/55 tabular-nums">
                  [3]
                </span>
                <div className="flex items-start gap-4 mb-3 pr-9">
                  <div className="w-11 h-11 shrink-0 bg-purple-500/15 rounded-[3px] flex items-center justify-center text-[#B6A6D8] border border-purple-400/25">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#F5EFF9] mb-1 group-hover:text-purple-200 transition-colors">
                      {isEn ? 'Organizers & MC' : 'Ban Tổ Chức & MC'}
                    </h3>
                    <p className="text-xs text-[#B6A6D8]/85 leading-relaxed line-clamp-2">
                      {isEn
                        ? 'Manage contest rounds, trigger stage timers, moderate Q&A, and review scores.'
                        : 'Dẫn dắt nhịp độ vòng thi, mở câu hỏi sân khấu và duyệt giao lưu hỏi đáp.'}
                    </p>
                  </div>
                </div>
                <div className="w-full min-h-[44px] py-2 px-3 rounded-[3px] bg-purple-500/15 border border-purple-400/30 text-[#E2D9F3] font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 group-hover:bg-purple-500/25 group-hover:text-white transition-colors mt-2">
                  <span>{isEn ? 'Control Panel' : 'Bàn Điều Khiển'}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="mt-4 pb-6 text-center space-y-2.5">
        <div className="hidden sm:flex items-center justify-center gap-2 text-[11px] font-mono text-white/50 tabular-nums">
          <span>{isEn ? 'Shortcuts:' : 'Phím tắt:'}</span>
          <span className="text-white/75">[1] {isEn ? 'Audience' : 'Khán giả'}</span>
          <span className="text-white/25">·</span>
          <span className="text-white/75">[2] {isEn ? 'Stage LED' : 'Màn chiếu'}</span>
          <span className="text-white/25">·</span>
          <span className="text-white/75">[3] {isEn ? 'Admin' : 'Điều hành'}</span>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-xs font-mono text-[#F7CAC9]/80 px-2">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              if (onEnterPolicy) {
                onEnterPolicy();
              } else if (typeof window !== 'undefined') {
                window.location.href = '?view=policy';
              }
            }}
            className="hover:text-white underline decoration-dotted transition cursor-pointer flex items-center gap-1 py-1"
          >
            <span>{isEn ? 'Privacy Policy & Data Protection (Law 91/2025 & Decree 356/2025)' : 'Chính Sách Bảo Vệ Dữ Liệu Cá Nhân (Luật 91/2025 & NĐ 356/2025)'}</span>
          </button>
          <span>·</span>
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              if (onEnterPolicy) {
                onEnterPolicy();
              } else if (typeof window !== 'undefined') {
                window.location.href = '?view=policy';
              }
            }}
            className="hover:text-white underline decoration-dotted transition cursor-pointer py-1"
          >
            <span>{isEn ? 'Contest Terms & AI Transparency' : 'Điều Lệ Cuộc Thi & Minh Bạch AI'}</span>
          </button>
        </div>
        <p className="text-[10px] text-[#B6A6D8]/50 font-mono tracking-widest uppercase">
          {isEn
            ? 'Beyond The Internet 2027 · Academic Gameshow Live System · Version v2.0-pdpd-2027'
            : 'Beyond The Internet 2027 · Hệ Thống Đấu Trường Học Thuật Trực Tiếp · Phiên bản v2.0-pdpd-2027'}
        </p>
      </div>

      {/* Live Broadcast Announcer Marquee Overlay */}
      <AnnouncerOverlay overlay={gameState?.announcer_overlay} mode="waiting" />
    </div>
  );
};

