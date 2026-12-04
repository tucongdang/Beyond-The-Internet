import React from 'react';
import {
  BarChart3,
  BookOpen,
  Camera,
  Clock,
  Cloud,
  Flame,
  History,
  LayoutDashboard,
  LayoutGrid,
  ListPlus,
  Megaphone,
  MessageSquare,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { GameState, QuestionItem } from '../../types';
import { syncService } from '../../services/syncService';
import { soundFx } from '../../services/audioEffects';
import { vibrateTap } from '../../utils/hapticUtils';

export type AdminWorkspaceTabId =
  | 'DASHBOARD'
  | 'KDC'
  | 'VCNV'
  | 'TT'
  | 'VD'
  | 'QUESTIONS'
  | 'STATS'
  | 'POLL_HISTORY'
  | 'LUCKY_DRAW'
  | 'POLL_MANAGER'
  | 'QA_MANAGER'
  | 'CHAT_MANAGER'
  | 'WORD_CLOUD'
  | 'SNAPSHOTS'
  | 'ACTIVITY_LOG'
  | 'GUIDE';

export function getWorkspaceForAdminTab(
  tab: AdminWorkspaceTabId
): 'DASHBOARD' | 'ARENA' | 'INTERACTION' | 'RESULTS' | 'STUDIO' {
  if (tab === 'DASHBOARD') return 'DASHBOARD';
  if (['KDC', 'VCNV', 'TT', 'VD'].includes(tab)) return 'ARENA';
  if (['QA_MANAGER', 'CHAT_MANAGER', 'POLL_MANAGER', 'WORD_CLOUD', 'LUCKY_DRAW'].includes(tab)) {
    return 'INTERACTION';
  }
  if (['STATS', 'POLL_HISTORY', 'SNAPSHOTS', 'ACTIVITY_LOG'].includes(tab)) return 'RESULTS';
  return 'STUDIO';
}

export interface AdminWorkspaceNavProps {
  activeAdminTab: AdminWorkspaceTabId;
  setActiveAdminTab: React.Dispatch<React.SetStateAction<AdminWorkspaceTabId>>;
  gameState: GameState;
  questionBank: QuestionItem[];
  onLoadQuestion: (qId: string) => void;
  onTriggerHudToast: (keyLabel: string, actionDesc: string) => void;
}

export const AdminWorkspaceNav: React.FC<AdminWorkspaceNavProps> = React.memo(({
  activeAdminTab,
  setActiveAdminTab,
  gameState,
  questionBank,
  onLoadQuestion,
  onTriggerHudToast,
}) => {
  const activeWorkspace = getWorkspaceForAdminTab(activeAdminTab);

  return (
    <div className="space-y-1.5">
      {/* Tier 1: 5 Broadcast Workspaces */}
      <div className="fluent-acrylic-panel rounded-[4px] p-1 border border-white/10 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'DASHBOARD', label: '01. TỔNG QUAN', hasLiveActivity: false },
            { id: 'ARENA', label: '02. ĐẤU TRƯỜNG', hasLiveActivity: gameState.status === 'ACTIVE' },
            {
              id: 'INTERACTION',
              label: '03. TƯƠNG TÁC',
              hasLiveActivity: Boolean(gameState.emergency_poll && gameState.emergency_poll.status !== 'DISMISSED'),
            },
            { id: 'RESULTS', label: '04. KẾT QUẢ & SPSS', hasLiveActivity: false },
            { id: 'STUDIO', label: '05. NGÂN HÀNG ĐỀ', hasLiveActivity: false },
          ].map((ws) => {
            const isSelected = activeWorkspace === ws.id;
            return (
              <button
                key={ws.id}
                type="button"
                onClick={() => {
                  vibrateTap();
                  soundFx.playClick();
                  if (ws.id === 'DASHBOARD') {
                    setActiveAdminTab('DASHBOARD');
                  } else if (ws.id === 'ARENA') {
                    if (!['KDC', 'VCNV', 'TT', 'VD'].includes(activeAdminTab)) setActiveAdminTab('KDC');
                  } else if (ws.id === 'INTERACTION') {
                    if (!['QA_MANAGER', 'CHAT_MANAGER', 'POLL_MANAGER', 'WORD_CLOUD', 'LUCKY_DRAW'].includes(activeAdminTab)) {
                      setActiveAdminTab('QA_MANAGER');
                    }
                  } else if (ws.id === 'RESULTS') {
                    if (!['STATS', 'POLL_HISTORY', 'SNAPSHOTS', 'ACTIVITY_LOG'].includes(activeAdminTab)) {
                      setActiveAdminTab('STATS');
                    }
                  } else if (!['QUESTIONS', 'GUIDE'].includes(activeAdminTab)) {
                    setActiveAdminTab('QUESTIONS');
                  }
                }}
                className={`min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  isSelected
                    ? 'bg-purple-600/90 text-white border border-purple-400/60'
                    : 'text-white/65 hover:text-white hover:bg-white/5 border border-transparent'
                }`}
              >
                <span>{ws.label}</span>
                {ws.hasLiveActivity && (
                  <span
                    className="w-1.5 h-1.5 rounded-[2px] bg-emerald-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Quick Summary Trigger */}
        <div className="flex items-center gap-2 px-1">
          <button
            type="button"
            onClick={() => {
              const nextState = !gameState.show_summary;
              syncService.updateGameState({ show_summary: nextState });
              onTriggerHudToast('SUMMARY', nextState ? 'Đã mở Bảng Xếp Hạng trên màn chiếu' : 'Đã đóng BXH');
            }}
            className={`min-h-[36px] px-3 py-1 rounded-[3px] text-[11px] font-mono font-bold transition flex items-center gap-1.5 cursor-pointer border whitespace-nowrap ${
              gameState.show_summary
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-white/[0.04] text-amber-300 border-amber-500/35 hover:bg-amber-400/10'
            }`}
            title="Bật/Tắt hiển thị Bảng Tổng Kết (Leaderboard) cho toàn bộ khán giả & màn chiếu"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span>{gameState.show_summary ? 'Đang Mở BXH' : 'Mở BXH Sân Khấu'}</span>
          </button>
        </div>
      </div>

      {/* Tier 2: Sub-tabs within Selected Workspace */}
      <div className="fluent-acrylic-subpanel rounded-[3px] p-1 flex flex-wrap items-center gap-1 border border-white/10">
        {activeWorkspace === 'DASHBOARD' && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-0.5 w-full text-xs font-mono text-white/65">
            <div className="flex items-center gap-2">
              <LayoutDashboard className="w-3.5 h-3.5 text-sky-400" />
              <span className="font-bold text-white/85">Trung Tâm Chỉ Huy Tổng Quan</span>
              <span className="text-white/30 hidden sm:inline">·</span>
              <span className="hidden sm:inline">Chọn nhanh module để vận hành</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] text-white/40 hidden md:inline">Vào nhanh:</span>
              <button type="button" onClick={() => setActiveAdminTab('KDC')} className="min-h-[28px] px-2 py-0.5 rounded-[2px] bg-white/5 hover:bg-white/10 text-sky-300 hover:text-white border border-white/10 cursor-pointer">Vòng 1</button>
              <button type="button" onClick={() => setActiveAdminTab('VCNV')} className="min-h-[28px] px-2 py-0.5 rounded-[2px] bg-white/5 hover:bg-white/10 text-orange-300 hover:text-white border border-white/10 cursor-pointer">VCNV</button>
              <button type="button" onClick={() => setActiveAdminTab('TT')} className="min-h-[28px] px-2 py-0.5 rounded-[2px] bg-white/5 hover:bg-white/10 text-rose-300 hover:text-white border border-white/10 cursor-pointer">Tăng Tốc</button>
              <button type="button" onClick={() => setActiveAdminTab('VD')} className="min-h-[28px] px-2 py-0.5 rounded-[2px] bg-white/5 hover:bg-white/10 text-emerald-300 hover:text-white border border-white/10 cursor-pointer">Về Đích</button>
            </div>
          </div>
        )}
        {activeWorkspace === 'ARENA' && (
          ([
            { id: 'KDC', label: '1. Khởi Động', icon: Zap },
            { id: 'VCNV', label: '2. Chướng Ngại Vật', icon: LayoutGrid },
            { id: 'TT', label: '3. Tăng Tốc', icon: Flame },
            { id: 'VD', label: '4. Về Đích', icon: Target },
          ] satisfies Array<{ id: AdminWorkspaceTabId; label: string; icon: React.ComponentType<{ className?: string }> }>).map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                vibrateTap();
                setActiveAdminTab(sub.id);
                if (sub.id === 'VCNV') {
                  const vcnvQ = questionBank.find((q) => q.round_name.includes('Vượt Chướng Ngại Vật') || q.id.startsWith('VCNV'));
                  if (vcnvQ && gameState.question_id !== vcnvQ.id) {
                    onLoadQuestion(vcnvQ.id);
                  }
                }
              }}
              className={`min-h-[34px] px-3 py-1 rounded-[2px] text-xs font-mono font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                activeAdminTab === sub.id
                  ? 'bg-white/20 text-white font-bold border border-white/30'
                  : 'text-white/65 hover:text-white hover:bg-white/10'
              }`}
            >
              <sub.icon className={`w-3.5 h-3.5 ${activeAdminTab === sub.id ? 'text-sky-300' : 'text-white/40'}`} />
              <span>{sub.label}</span>
            </button>
          ))
        )}

        {activeWorkspace === 'INTERACTION' && (
          ([
            { id: 'QA_MANAGER', label: 'Hỏi Đáp (Q&A)', icon: MessageSquare },
            { id: 'CHAT_MANAGER', label: 'Chat Khán Giả', icon: Megaphone },
            { id: 'POLL_MANAGER', label: 'Khảo Sát Live', icon: BarChart3 },
            { id: 'WORD_CLOUD', label: 'Mây Từ Khóa', icon: Cloud },
            { id: 'LUCKY_DRAW', label: 'Quay Số May Mắn', icon: Sparkles },
          ] satisfies Array<{ id: AdminWorkspaceTabId; label: string; icon: React.ComponentType<{ className?: string }> }>).map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                vibrateTap();
                if (sub.id === 'LUCKY_DRAW') {
                  soundFx.primeLuckyDrawAudio(Boolean(gameState.lucky_draw_music_muted));
                  syncService.updateGameState({ active_module: 'LUCKY_DRAW' });
                } else if (gameState.active_module === 'LUCKY_DRAW') {
                  syncService.updateGameState({ active_module: 'GAME' });
                }
                setActiveAdminTab(sub.id);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-[2px] text-xs font-mono font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                activeAdminTab === sub.id
                  ? 'bg-white/20 text-white font-bold border border-white/30'
                  : 'text-white/65 hover:text-white hover:bg-white/10'
              }`}
            >
              <sub.icon className={`w-3.5 h-3.5 ${activeAdminTab === sub.id ? 'text-amber-300' : 'text-white/40'}`} />
              <span>{sub.label}</span>
            </button>
          ))
        )}

        {activeWorkspace === 'RESULTS' && (
          ([
            { id: 'STATS', label: 'Bảng Xếp Hạng & SPSS', icon: Trophy },
            { id: 'POLL_HISTORY', label: 'Lịch Sử Khảo Sát', icon: History },
            { id: 'SNAPSHOTS', label: 'Khoảnh Khắc Phát Sóng', icon: Camera },
            { id: 'ACTIVITY_LOG', label: 'Nhật Ký Điều Hành', icon: Clock },
          ] satisfies Array<{ id: AdminWorkspaceTabId; label: string; icon: React.ComponentType<{ className?: string }> }>).map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                vibrateTap();
                setActiveAdminTab(sub.id);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-[2px] text-xs font-mono font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                activeAdminTab === sub.id
                  ? 'bg-white/20 text-white font-bold border border-white/30'
                  : 'text-white/65 hover:text-white hover:bg-white/10'
              }`}
            >
              <sub.icon className={`w-3.5 h-3.5 ${activeAdminTab === sub.id ? 'text-emerald-300' : 'text-white/40'}`} />
              <span>{sub.label}</span>
            </button>
          ))
        )}

        {activeWorkspace === 'STUDIO' && (
          ([
            { id: 'QUESTIONS', label: 'Soạn & Quản Lý Đề', icon: ListPlus },
            { id: 'GUIDE', label: 'Hướng Dẫn Vận Hành', icon: BookOpen },
          ] satisfies Array<{ id: AdminWorkspaceTabId; label: string; icon: React.ComponentType<{ className?: string }> }>).map((sub) => (
            <button
              key={sub.id}
              type="button"
              onClick={() => {
                vibrateTap();
                setActiveAdminTab(sub.id);
              }}
              className={`min-h-[34px] px-3 py-1 rounded-[2px] text-xs font-mono font-semibold transition flex items-center gap-1.5 cursor-pointer ${
                activeAdminTab === sub.id
                  ? 'bg-white/20 text-white font-bold border border-white/30'
                  : 'text-white/65 hover:text-white hover:bg-white/10'
              }`}
            >
              <sub.icon className={`w-3.5 h-3.5 ${activeAdminTab === sub.id ? 'text-purple-300' : 'text-white/40'}`} />
              <span>{sub.label}</span>
            </button>
          ))
        )}
      </div>
    </div>
  );
});
