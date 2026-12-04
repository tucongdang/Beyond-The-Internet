import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Clock,
  Globe,
  Heart,
  LayoutGrid,
  Lock,
  Play,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Trophy,
  Zap,
} from 'lucide-react';
import { GameState, QuestionItem, UserResponse } from '../../types';
import { syncService } from '../../services/syncService';
import { soundFx } from '../../services/audioEffects';
import { normalizeVcnvAnswer } from '../../utils/exportUtils';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { GlobalTimerWidget } from '../GlobalTimerWidget';
import { BroadcastCommandCenter } from './BroadcastCommandCenter';
import { getUnifiedStageStatus } from '../../utils/statusPresentation';

const AudienceAnswerDistributionChart = lazyWithRetry(
  () => import('../AudienceAnswerDistributionChart').then((m) => ({ default: m.AudienceAnswerDistributionChart })),
  'AudienceAnswerDistributionChart'
);

export interface AdminLiveArenaViewProps {
  activeAdminTab: 'KDC' | 'VCNV' | 'TT' | 'VD';
  gameState: GameState;
  questionBank: QuestionItem[];
  currentResponses: Record<string, UserResponse>;
  allResponses: Record<string, Record<string, UserResponse>>;
  activeCount: number;
  totalCurrentVotes: number;
  totalAudienceForTimer: number;
  autoClearResponses: boolean;
  autoEliminateEvery10s: boolean;
  vcnvInputKeyword: string;
  setVcnvInputKeyword: (val: string) => void;
  vcnvClueTexts: string[];
  setVcnvClueTexts: React.Dispatch<React.SetStateAction<string[]>>;
  vcnvCenterStatus: boolean;
  vcnvCenterVisible: boolean;
  vcnvCenterText: string;
  setVcnvCenterText: (val: string) => void;
  riskQuestionInput: string;
  setRiskQuestionInput: (val: string) => void;
  riskAnswerInput: string;
  setRiskAnswerInput: (val: string) => void;
  stageContestantName: string;
  setStageContestantName: (val: string) => void;
  onLoadQuestion: (qId: string) => void;
  onStartQuestion: () => void;
  onLockVoting: () => void;
  onRevealResults: () => void;
  onReturnToStandby: () => void;
  onNavigateNextQuestion: () => void;
  onNavigatePrevQuestion: () => void;
  onCycleMasterState: () => void;
  onOpenShortcutsModal: () => void;
  onEliminateRandom2Options: () => void;
  onToggleEliminateOption: (optKey: string) => void;
  onToggleAutoEliminate: () => void;
  onToggleAutoClearResponses: () => void;
  onClearCurrentResponses: () => void;
  onTriggerHudToast: (keyLabel: string, actionDesc: string) => void;
  onOpenAiTranslateModal: () => void;
  onSwitchToLuckyDraw: () => void;
  onStart15sRiskBox: () => void;
  onVcnvReset: () => void;
  onVcnvOpen: () => void;
  onVcnvLock: () => void;
  onVcnvReveal: () => void;
  onToggleCenterBox: () => void;
  onToggleCenterAnswer: () => void;
  onToggleClue: (idx: number) => void;
  onUpdateClueText: (idx: number, val: string) => void;
  onContestantPressRisk: () => void;
  onRevealRiskBox: () => void;
  onBranch1Win: () => void;
  onBranch2Freeze: () => void;
  onResetRiskBox: () => void;
}

export const AdminLiveArenaView: React.FC<AdminLiveArenaViewProps> = React.memo(({
  activeAdminTab,
  gameState,
  questionBank,
  currentResponses,
  allResponses,
  activeCount,
  totalCurrentVotes,
  totalAudienceForTimer,
  autoClearResponses,
  autoEliminateEvery10s,
  vcnvInputKeyword,
  setVcnvInputKeyword,
  vcnvClueTexts,
  setVcnvClueTexts,
  vcnvCenterStatus,
  vcnvCenterVisible,
  vcnvCenterText,
  setVcnvCenterText,
  riskQuestionInput,
  setRiskQuestionInput,
  riskAnswerInput,
  setRiskAnswerInput,
  stageContestantName,
  setStageContestantName,
  onLoadQuestion,
  onStartQuestion,
  onLockVoting,
  onRevealResults,
  onReturnToStandby,
  onNavigateNextQuestion,
  onNavigatePrevQuestion,
  onCycleMasterState,
  onOpenShortcutsModal,
  onEliminateRandom2Options,
  onToggleEliminateOption,
  onToggleAutoEliminate,
  onToggleAutoClearResponses,
  onClearCurrentResponses,
  onTriggerHudToast,
  onOpenAiTranslateModal,
  onSwitchToLuckyDraw,
  onStart15sRiskBox,
  onVcnvReset,
  onVcnvOpen,
  onVcnvLock,
  onVcnvReveal,
  onToggleCenterBox,
  onToggleCenterAnswer,
  onToggleClue,
  onUpdateClueText,
  onContestantPressRisk,
  onRevealRiskBox,
  onBranch1Win,
  onBranch2Freeze,
  onResetRiskBox,
}) => {
  const [sidePanelShowAll, setSidePanelShowAll] = useState(false);
  const [sidePanelSearch, setSidePanelSearch] = useState('');
  const [vcnvSearch, setVcnvSearch] = useState('');
  const [showAdvancedArenaOptions, setShowAdvancedArenaOptions] = useState(false);
  const stageStatus = getUnifiedStageStatus({
    status: gameState.status,
    eventSchedule: gameState.event_schedule,
    panicMode: gameState.panic_mode,
    language: 'vi',
  });

  const vcnvAllSubmissions = useMemo(() => {
    if (activeAdminTab !== 'VCNV') return [];
    const list = Object.values(currentResponses as Record<string, UserResponse>);
    list.sort((a, b) => b.timestamp - a.timestamp);
    return list;
  }, [currentResponses, activeAdminTab]);

  const filteredVcnvSubmissions = useMemo(() => {
    if (!vcnvSearch.trim()) return vcnvAllSubmissions;
    const term = vcnvSearch.toLowerCase().trim();
    return vcnvAllSubmissions.filter(
      (r) =>
        r.user_info.name?.toLowerCase().includes(term) ||
        r.user_info.mssv?.toLowerCase().includes(term) ||
        r.choice?.toLowerCase().includes(term)
    );
  }, [vcnvAllSubmissions, vcnvSearch]);

  const vcnvWordDistribution = useMemo(() => {
    if (activeAdminTab !== 'VCNV') return [];
    const counts: Record<string, number> = {};
    Object.values(currentResponses as Record<string, UserResponse>).forEach((r) => {
      const word = (r.choice || '').trim().toUpperCase();
      if (word) {
        counts[word] = (counts[word] || 0) + 1;
      }
    });
    return Object.entries(counts)
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [currentResponses, activeAdminTab]);

  const top5Vcnv = useMemo(() => {
    if (activeAdminTab !== 'VCNV' || !gameState.vcnv_summary_active || !gameState.vcnv_keyword) return [];
    const correctTarget = normalizeVcnvAnswer(gameState.vcnv_keyword);
    const correctResps = Object.values(currentResponses as Record<string, UserResponse>).filter(
      (r: UserResponse) => normalizeVcnvAnswer(r.choice) === correctTarget
    );
    correctResps.sort((a: UserResponse, b: UserResponse) => {
      const latA = a.latency_sec ?? 999;
      const latB = b.latency_sec ?? 999;
      if (latA !== latB) return latA - latB;
      return a.timestamp - b.timestamp;
    });
    return correctResps.slice(0, 5);
  }, [currentResponses, gameState.vcnv_summary_active, gameState.vcnv_keyword, activeAdminTab]);

  const riskSubmissions = useMemo(() => {
    if (activeAdminTab !== 'VCNV') return [];
    return Object.values((allResponses?.['VCNV_RISK'] || {}) as Record<string, UserResponse>);
  }, [allResponses, activeAdminTab]);

  const riskWordDistribution = useMemo(() => {
    if (activeAdminTab !== 'VCNV') return [];
    const counts: Record<string, number> = {};
    riskSubmissions.forEach((r) => {
      const word = (r.choice || '').trim().toUpperCase();
      if (word) counts[word] = (counts[word] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [riskSubmissions, activeAdminTab]);

  const top5Risk = useMemo(() => {
    if (activeAdminTab !== 'VCNV' || gameState.vcnv_risk_status !== 'REVEALED' || !gameState.vcnv_risk_answer) return [];
    const correctTarget = normalizeVcnvAnswer(gameState.vcnv_risk_answer);
    const correctResps = riskSubmissions.filter(
      (r: UserResponse) => normalizeVcnvAnswer(r.choice) === correctTarget
    );
    correctResps.sort((a: UserResponse, b: UserResponse) => {
      const latA = a.latency_sec ?? 999;
      const latB = b.latency_sec ?? 999;
      if (latA !== latB) return latA - latB;
      return a.timestamp - b.timestamp;
    });
    return correctResps.slice(0, 5);
  }, [riskSubmissions, gameState.vcnv_risk_status, gameState.vcnv_risk_answer, activeAdminTab]);

  const roundFilteredQuestions = useMemo(() => {
    if (sidePanelShowAll) return questionBank;
    return questionBank.filter((q) => {
      if (activeAdminTab === 'KDC') return q.round_name.includes('Khởi động') || q.id.startsWith('KDC') || q.id.startsWith('KD');
      if (activeAdminTab === 'TT') return q.round_name.includes('Tăng tốc') || q.id.startsWith('TT');
      if (activeAdminTab === 'VD') return q.round_name.includes('Về đích') || q.id.startsWith('VD');
      return true;
    });
  }, [questionBank, sidePanelShowAll, activeAdminTab]);

  const visibleBankQuestions = useMemo(() => {
    if (!sidePanelSearch.trim()) return roundFilteredQuestions;
    const s = sidePanelSearch.trim().toLowerCase();
    return roundFilteredQuestions.filter(
      (q) =>
        q.id.toLowerCase().includes(s) ||
        q.question_text.toLowerCase().includes(s) ||
        (q.correct_key && q.correct_key.toLowerCase().includes(s)) ||
        (q.category && q.category.toLowerCase().includes(s)) ||
        (q.round_name && q.round_name.toLowerCase().includes(s))
    );
  }, [roundFilteredQuestions, sidePanelSearch]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 md:gap-6 items-start">
      {/* Left Column (7 cols): Current Question Payload & Master Controls */}
      <div className="w-full lg:col-span-7 space-y-3 sm:space-y-4 md:space-y-6 min-w-0">
        <BroadcastCommandCenter />

        {activeAdminTab === 'VCNV' ? (
          <section className="space-y-3 sm:space-y-4 md:space-y-6">
            <div className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-3 sm:p-4 md:p-5 space-y-4 sm:space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-white/10 gap-2.5">
                <div>
                  <h2 className="text-xs uppercase text-cyan-400 font-bold tracking-widest font-mono flex items-center gap-2">
                    <LayoutGrid className="w-4 h-4" /> 01. Quy Trình Vượt Chướng Ngại Vật (VCNV)
                  </h2>
                  <p className="text-[11px] text-white/55 mt-0.5 font-mono">
                    1. Khán giả nhập · 2. Chốt kết quả · 3. Công bố đáp án
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  <span className="text-xs text-cyan-300 font-mono font-bold tabular-nums pr-1">
                    {totalCurrentVotes} dự đoán
                  </span>
                  <button
                    type="button"
                    onClick={onStart15sRiskBox}
                    className="min-h-[38px] px-3 py-1 fluent-acrylic-subpanel border border-amber-500/40 text-amber-300 rounded-[2px] text-[11px] sm:text-xs font-bold font-mono transition flex items-center gap-1.5 cursor-pointer"
                    title="Bắt đầu chạy đếm ngược 15 giây cho câu hỏi/gợi ý VCNV"
                  >
                    <Clock className="w-3.5 h-3.5" /> Chạy 15s đếm ngược
                  </button>
                  <button
                    type="button"
                    onClick={onVcnvReset}
                    className="min-h-[38px] px-3 py-1 fluent-acrylic-subpanel border border-rose-500/40 text-rose-300 rounded-[2px] text-[11px] sm:text-xs font-bold font-mono transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset VCNV
                  </button>
                </div>
              </div>

              {/* 3-Step Workflow Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={onVcnvOpen}
                  className={`p-3 sm:p-4 rounded-[3px] border text-left transition flex flex-col justify-between gap-2 cursor-pointer ${
                    gameState.vcnv_status === 'OPEN'
                      ? 'fluent-acrylic-subpanel border-cyan-400 ring-1 ring-cyan-400/40 text-white'
                      : 'fluent-acrylic-subpanel border-white/10 text-white/60 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-400">Bước 1</span>
                    {gameState.vcnv_status === 'OPEN' && <Play className="w-3.5 h-3.5 text-cyan-400" />}
                  </div>
                  <div>
                    <p className="font-bold text-xs sm:text-sm text-white">1. MỞ NHẬN DỰ ĐOÁN</p>
                    <p className="text-[10px] sm:text-[11px] text-white/50 mt-0.5">Khán giả tự do nhập & sửa dự đoán</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onVcnvLock}
                  className={`p-3 sm:p-4 rounded-[3px] border text-left transition flex flex-col justify-between gap-2 cursor-pointer ${
                    gameState.vcnv_status === 'LOCKED'
                      ? 'fluent-acrylic-subpanel border-amber-500 ring-1 ring-amber-500/40 text-white'
                      : 'fluent-acrylic-subpanel border-white/10 text-white/60 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-amber-400">Bước 2</span>
                    {gameState.vcnv_status === 'LOCKED' && <Lock className="w-3.5 h-3.5 text-amber-400" />}
                  </div>
                  <div>
                    <p className="font-bold text-xs sm:text-sm text-white">2. CHỐT KẾT QUẢ</p>
                    <p className="text-[10px] sm:text-[11px] text-white/50 mt-0.5">Khóa dự đoán, chưa công bố đáp án</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={onVcnvReveal}
                  className={`p-3 sm:p-4 rounded-[3px] border text-left transition flex flex-col justify-between gap-2 cursor-pointer ${
                    gameState.vcnv_status === 'REVEALED' || gameState.vcnv_summary_active
                      ? 'fluent-acrylic-subpanel border-emerald-500 ring-1 ring-emerald-500/40 text-white'
                      : 'fluent-acrylic-subpanel border-white/10 text-white/60 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400">Bước 3</span>
                    {(gameState.vcnv_status === 'REVEALED' || gameState.vcnv_summary_active) && (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </div>
                  <div>
                    <p className="font-bold text-xs sm:text-sm text-white">3. CÔNG BỐ ĐÁP ÁN</p>
                    <p className="text-[10px] sm:text-[11px] text-white/50 mt-0.5">Hiện từ khóa & vinh danh Top 5</p>
                  </div>
                </button>
              </div>

              {gameState.vcnv_status === 'LOCKED' && (
                <div className="p-3 sm:p-4 rounded-[2px] fluent-box-nested border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-[2px] fluent-box flex items-center justify-center text-amber-400 shrink-0">
                      <Lock className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-amber-300">ĐÃ CHỐT NHẬN DỰ ĐOÁN (CHƯA CÔNG BỐ ĐÁP ÁN)</p>
                      <p className="text-[10px] sm:text-[11px] text-white/60">Khán giả đang chờ thí sinh trên sân khấu trả lời.</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onVcnvOpen}
                    className="w-full sm:w-auto min-h-[36px] px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-[2px] text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Mở lại nhận dự đoán
                  </button>
                </div>
              )}

              {(gameState.vcnv_status === 'REVEALED' || gameState.vcnv_summary_active) && (
                <div className="p-3 sm:p-4 rounded-[2px] fluent-box-nested border border-emerald-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fadeIn">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-8 h-8 rounded-[2px] fluent-box flex items-center justify-center text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-emerald-300">ĐÃ CÔNG BỐ TỪ KHÓA CHƯỚNG NGẠI VẬT</p>
                      <p className="text-[10px] sm:text-[11px] text-white/70 truncate">
                        Từ khóa chính thức:{' '}
                        <strong className="text-white font-mono fluent-box px-1.5 py-0.5 rounded-[2px]">
                          {gameState.vcnv_keyword}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onVcnvLock}
                    className="w-full sm:w-auto min-h-[36px] px-3 py-1.5 fluent-box hover:bg-white/10 border border-white/20 text-white rounded-[2px] text-xs font-semibold transition text-center cursor-pointer"
                  >
                    Quay lại Chốt (Ẩn đáp án)
                  </button>
                </div>
              )}

              {/* Center Box Control */}
              <div className="p-3 sm:p-4 fluent-acrylic-subpanel border border-white/10 rounded-[3px] space-y-2.5 sm:space-y-3">
                <h3 className="text-xs font-mono font-bold text-amber-400">02. ĐIỀU KHIỂN Ô TRUNG TÂM</h3>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onToggleCenterBox}
                    className={`min-h-[38px] py-2 rounded-[2px] border text-[11px] sm:text-xs font-bold uppercase transition text-center cursor-pointer ${
                      vcnvCenterVisible
                        ? 'fluent-acrylic-subpanel border-amber-500 text-amber-300'
                        : 'fluent-acrylic-subpanel border-white/10 text-white/55 hover:border-white/30'
                    }`}
                  >
                    {vcnvCenterVisible ? 'ĐÃ HIỆN Ô TRUNG TÂM' : 'HIỆN Ô TRUNG TÂM'}
                  </button>
                  <button
                    type="button"
                    onClick={onToggleCenterAnswer}
                    className={`min-h-[38px] py-2 rounded-[2px] border text-[11px] sm:text-xs font-bold uppercase transition text-center cursor-pointer ${
                      vcnvCenterStatus
                        ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                        : 'fluent-acrylic-subpanel border-white/10 text-white/55 hover:border-white/30'
                    }`}
                  >
                    {vcnvCenterStatus ? 'ĐÃ MỞ ĐÁP ÁN' : 'MỞ ĐÁP ÁN'}
                  </button>
                </div>
                <div className="flex flex-col gap-1.5 pt-2 border-t border-white/10">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400/80">
                    Nhập đáp án Ô Trung Tâm (Không bắt buộc)
                  </span>
                  <input
                    type="text"
                    value={vcnvCenterText}
                    onChange={(e) => setVcnvCenterText(e.target.value)}
                    onBlur={(e) => syncService.updateGameState({ vcnv_center_text: e.target.value })}
                    placeholder="Nhập đáp án ô trung tâm..."
                    className="w-full fluent-acrylic-subpanel border border-white/15 focus:border-amber-500 rounded-[2px] px-3 py-2 text-sm sm:text-xs text-white font-mono uppercase outline-none"
                  />
                </div>
              </div>

              {/* Clues Controls */}
              <div className="p-3 sm:p-4 fluent-acrylic-subpanel border border-white/10 rounded-[3px] space-y-2.5 sm:space-y-3">
                <h3 className="text-xs font-mono font-bold text-blue-400">03. LẬT MỞ HÀNG NGANG (4 Gợi ý)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="flex flex-col gap-1.5 p-2.5 fluent-acrylic-subpanel border border-white/10 rounded-[3px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-white/55">
                          Hàng ngang #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleClue(idx)}
                          className={`px-2.5 py-1 rounded-[2px] border text-[10px] font-bold uppercase transition cursor-pointer ${
                            (gameState.vcnv_clues || [])[idx]
                              ? 'fluent-acrylic-subpanel border-blue-500 text-blue-300'
                              : 'fluent-acrylic-subpanel border-white/10 text-white/55 hover:border-white/30'
                          }`}
                        >
                          {(gameState.vcnv_clues || [])[idx] ? 'ĐÃ MỞ' : 'MỞ / ẨN'}
                        </button>
                      </div>
                      <input
                        type="text"
                        value={vcnvClueTexts[idx] || ''}
                        onChange={(e) => {
                          const newTexts = [...vcnvClueTexts];
                          newTexts[idx] = e.target.value;
                          setVcnvClueTexts(newTexts);
                        }}
                        onBlur={(e) => onUpdateClueText(idx, e.target.value)}
                        placeholder="Nhập đáp án hàng ngang..."
                        className="w-full bg-black/30 border border-white/15 focus:border-blue-500 rounded-[2px] px-3 py-2 text-sm sm:text-xs text-white font-mono uppercase outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Step 3 Keyword Input */}
              <div className="p-3 sm:p-4 fluent-acrylic-subpanel rounded-[3px] space-y-2.5 border border-white/10">
                <label className="block text-xs font-mono text-white/80 font-semibold">
                  Cấu hình Từ khóa CNV chính xác (Dùng để so khớp khi bấm Công bố):
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={vcnvInputKeyword}
                    onChange={(e) => setVcnvInputKeyword(e.target.value)}
                    className="flex-1 bg-black/30 border border-white/15 focus:border-cyan-500 rounded-[2px] px-3.5 py-2 text-sm text-white font-mono uppercase transition outline-none"
                    placeholder="VD: DEEPFAKE, BẢO MẬT DỮ LIỆU..."
                  />
                  <button
                    type="button"
                    onClick={onVcnvReveal}
                    className="w-full sm:w-auto min-h-[38px] px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-[2px] text-xs font-bold uppercase tracking-wider transition flex items-center justify-center gap-2 shrink-0 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> 3. Công bố đáp án
                  </button>
                </div>
              </div>

              {(gameState.vcnv_status === 'REVEALED' || gameState.vcnv_summary_active) && (
                <div className="pt-3 border-t border-white/10 space-y-2.5 animate-fadeIn">
                  <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-widest font-mono flex items-center gap-2">
                    <Trophy className="w-4 h-4" /> Top 5 Khán Giả Đoán Nhanh & Chính Xác Nhất
                  </h3>
                  {top5Vcnv.length === 0 ? (
                    <p className="text-xs text-white/45 italic p-3 fluent-box-nested rounded-[2px] border border-white/10 text-center">
                      Không có khán giả nào đoán đúng từ khóa &ldquo;{gameState.vcnv_keyword}&rdquo;.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {top5Vcnv.map((r, i) => (
                        <div key={r.user_info.uid || i} className="flex items-center justify-between p-2.5 rounded-[2px] fluent-box-nested border border-emerald-500/30">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-[2px] fluent-box text-emerald-400 font-bold font-mono tabular-nums flex items-center justify-center text-xs shrink-0">
                              #{i + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{r.user_info.name}</p>
                              <p className="text-[10px] text-white/50 font-mono tabular-nums">{r.user_info.mssv}</p>
                            </div>
                          </div>
                          <div className="text-right shrink-0 ml-2">
                            <p className="text-xs text-emerald-400 font-mono font-bold tabular-nums">{(r.latency_sec || 0).toFixed(2)}s</p>
                            <p className="text-[10px] text-white/45 font-mono uppercase">{r.choice}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* MODULE: Ô MẠO HIỂM */}
            <div className="fluent-acrylic-panel border border-amber-500/30 rounded-[4px] p-3 sm:p-4 md:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-amber-500/20 gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-[3px] fluent-acrylic-subpanel border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs uppercase text-amber-400 font-bold tracking-widest font-mono">
                      Ô MẠO HIỂM (RISK BOX) · 120 ĐIỂM
                    </h3>
                    <p className="text-[10px] sm:text-[11px] text-white/55 mt-0.5 tabular-nums">
                      10s giành quyền · 20s câu hỏi Ô Mạo Hiểm · 30s giải mã CNV
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`text-[10px] uppercase font-mono font-bold px-2.5 py-1 rounded-[2px] border ${
                      gameState.vcnv_risk_status === 'COUNTDOWN_10S'
                        ? 'fluent-acrylic-subpanel text-rose-300 border-rose-500/50'
                        : gameState.vcnv_risk_status === 'ACTIVE_ANSWER'
                        ? 'fluent-acrylic-subpanel text-amber-300 border-amber-500/40'
                        : gameState.vcnv_risk_status === 'REVEALED'
                        ? 'fluent-acrylic-subpanel text-emerald-300 border-emerald-500/40'
                        : 'fluent-acrylic-subpanel text-white/45 border-white/10'
                    }`}
                  >
                    {gameState.vcnv_risk_status === 'COUNTDOWN_10S'
                      ? 'ĐANG MỞ 10S GIÀNH QUYỀN'
                      : gameState.vcnv_risk_status === 'ACTIVE_ANSWER'
                      ? 'ĐANG TRẢ LỜI BÍ MẬT'
                      : gameState.vcnv_risk_status === 'REVEALED'
                      ? 'ĐÃ CÔNG BỐ NỘI DUNG'
                      : 'CHƯA KÍCH HOẠT'}
                  </span>
                  {gameState.vcnv_risk_status && gameState.vcnv_risk_status !== 'IDLE' && (
                    <button
                      type="button"
                      onClick={onResetRiskBox}
                      className="px-2.5 py-1 fluent-acrylic-subpanel text-white/75 hover:text-white rounded-[2px] text-xs font-mono border border-white/10 transition cursor-pointer"
                    >
                      Reset Ô Mạo Hiểm
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-mono text-white/70 mb-1">Nội dung Câu hỏi / Gợi ý Ô Mạo Hiểm:</label>
                  <textarea
                    rows={2}
                    value={riskQuestionInput}
                    onChange={(e) => setRiskQuestionInput(e.target.value)}
                    className="w-full fluent-box-nested border border-white/10 focus:border-amber-500 rounded-[2px] px-3 py-2 text-sm sm:text-xs text-white outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-mono text-white/70 mb-1">Đáp án Ô Mạo Hiểm:</label>
                    <input
                      type="text"
                      value={riskAnswerInput}
                      onChange={(e) => setRiskAnswerInput(e.target.value)}
                      className="w-full fluent-box-nested border border-white/10 focus:border-amber-500 rounded-[2px] px-3 py-2 text-sm sm:text-xs text-white font-mono uppercase outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-white/70 mb-1">Tên thí sinh chọn Ô Mạo Hiểm:</label>
                    <input
                      type="text"
                      value={stageContestantName}
                      onChange={(e) => setStageContestantName(e.target.value)}
                      placeholder="Thí sinh số 1..."
                      className="w-full fluent-box-nested border border-white/10 focus:border-amber-500 rounded-[2px] px-3 py-2 text-sm sm:text-xs text-white font-mono outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onContestantPressRisk()}
                  className="min-h-[38px] px-3.5 py-2 bg-amber-600 hover:bg-amber-500 text-slate-950 font-bold rounded-[2px] text-xs font-mono uppercase cursor-pointer"
                >
                  ⚡ Kích hoạt Thí Sinh Nhận Quyền
                </button>
                <button
                  type="button"
                  onClick={onRevealRiskBox}
                  className="min-h-[38px] px-3.5 py-2 fluent-box-nested hover:bg-white/10 border border-emerald-500/40 text-emerald-300 font-bold rounded-[2px] text-xs font-mono uppercase cursor-pointer"
                >
                  Công Bố Ô Mạo Hiểm
                </button>
                <button
                  type="button"
                  onClick={onBranch1Win}
                  className="min-h-[38px] px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-[2px] text-xs font-mono uppercase cursor-pointer"
                >
                  Nhánh 1: Đoán Đúng CNV (+120)
                </button>
                <button
                  type="button"
                  onClick={onBranch2Freeze}
                  className="min-h-[38px] px-3.5 py-2 fluent-box-nested hover:bg-white/10 border border-rose-500/40 text-rose-300 font-bold rounded-[2px] text-xs font-mono uppercase cursor-pointer"
                >
                  Nhánh 2: Sai (Đóng Băng &amp; Tiếp Tục)
                </button>
              </div>

              {riskWordDistribution.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {riskWordDistribution.map((item, i) => (
                    <div key={i} className="p-2 fluent-box-nested border border-amber-500/20 rounded-[2px] flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-white truncate max-w-[110px]">{item.word}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 fluent-box text-amber-300 rounded-[2px] font-bold tabular-nums">
                        {item.count} ({riskSubmissions.length > 0 ? Math.round((item.count / riskSubmissions.length) * 100) : 0}%)
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-white/35 italic p-3 fluent-box-nested rounded-[2px] border border-white/5 text-center">
                  (Chưa có khán giả nào gửi dự đoán Ô Mạo Hiểm)
                </p>
              )}

              {gameState.vcnv_risk_status === 'REVEALED' && (
                <div className="pt-3 border-t border-emerald-500/20 space-y-2.5 animate-fadeIn">
                  <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-widest font-mono flex items-center gap-2">
                    <Trophy className="w-4 h-4" /> Top 5 Khán Giả Đoán Đúng Ô Mạo Hiểm Nhanh Nhất
                  </h4>
                  {top5Risk.length === 0 ? (
                    <p className="text-xs text-white/45 italic p-3 fluent-box-nested rounded-[2px] border border-white/10 text-center">
                      Không có khán giả nào đoán đúng đáp án Ô Mạo Hiểm &ldquo;{gameState.vcnv_risk_answer}&rdquo;.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {top5Risk.map((r, i) => (
                        <div key={r.user_info.uid || i} className="flex items-center justify-between p-2.5 rounded-[2px] fluent-box-nested border border-emerald-500/30">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-7 h-7 rounded-[2px] fluent-box text-emerald-400 font-bold font-mono tabular-nums flex items-center justify-center text-xs shrink-0">
                              #{i + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">{r.user_info.name}</p>
                              <p className="text-[10px] text-white/50 font-mono tabular-nums">{r.user_info.mssv}</p>
                            </div>
                          </div>
                          <div className="text-right shrink-0 ml-2">
                            <p className="text-xs text-emerald-400 font-mono font-bold tabular-nums">{(r.latency_sec || 0).toFixed(2)}s</p>
                            <p className="text-[10px] text-white/45 font-mono uppercase">{r.choice}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        ) : (
          <>
            {/* Current Question Payload (Single-Elevation Broadcast Card) */}
            <section className="fluent-question-box rounded-[4px] p-3 sm:p-4 md:p-5 relative space-y-3 sm:space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-white/10">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap font-mono text-xs">
                    <span className="text-[10px] uppercase tracking-widest text-white/45 font-bold">
                      01. Tải &amp; Mở câu
                    </span>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span className="text-blue-300 font-bold truncate">
                      [{gameState.question_id || 'STANDBY'}] {gameState.round_name}
                    </span>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span className={`font-bold uppercase ${stageStatus.textColorClass}`}>
                      {stageStatus.label}
                    </span>
                    <span className="text-white/25" aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-rose-300/90 tabular-nums">
                      <Heart className={`w-3 h-3 ${(gameState.question_likes?.[gameState.question_id] || 0) > 0 ? 'fill-rose-400 text-rose-400' : 'text-white/40'}`} />
                      <span>{gameState.question_likes?.[gameState.question_id] || 0}</span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={onOpenAiTranslateModal}
                    className="min-h-[32px] px-2.5 py-1 rounded-[2px] bg-white/[0.04] hover:bg-white/10 text-sky-200 border border-sky-400/30 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                    title="Chuyển ngữ câu hỏi hiện tại sang đa ngôn ngữ"
                  >
                    <Globe className="w-3.5 h-3.5 text-sky-400" />
                    <span>Chuyển Ngữ</span>
                    {Object.keys(gameState.translations || {}).length > 0 && (
                      <span className="text-[10px] font-mono text-sky-300 tabular-nums">
                        ({Object.keys(gameState.translations || {}).length})
                      </span>
                    )}
                  </button>

                  {gameState.status === 'REVEAL' && (
                    <button
                      type="button"
                      onClick={() => {
                        soundFx.playClick();
                        soundFx.primeLuckyDrawAudio(Boolean(gameState.lucky_draw_music_muted));
                        onSwitchToLuckyDraw();
                        onTriggerHudToast('STAGE', 'Đã chuyển sang tab Quay Số May Mắn • Predictor Draw');
                      }}
                      className="min-h-[32px] px-2.5 py-1 rounded-[2px] bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/40 text-[11px] font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                      title="Mở quay số Predictor Draw"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>Predictor Draw</span>
                    </button>
                  )}

                  <button
                    type="button"
                    id="btn-arena-advanced-toggle"
                    onClick={() => setShowAdvancedArenaOptions((prev) => !prev)}
                    aria-expanded={showAdvancedArenaOptions}
                    className={`min-h-[32px] px-2.5 py-1 rounded-[2px] border text-[11px] font-mono flex items-center gap-1 transition cursor-pointer whitespace-nowrap ${
                      showAdvancedArenaOptions
                        ? 'bg-white/15 text-white border-white/25'
                        : 'bg-white/[0.03] text-white/65 hover:text-white border-white/10'
                    }`}
                  >
                    <Sliders className="w-3 h-3" />
                    <span>Tùy chọn</span>
                    <ChevronDown className={`w-3 h-3 transition-transform ${showAdvancedArenaOptions ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>

              {showAdvancedArenaOptions && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 bg-white/[0.03] border border-white/10 rounded-[2px] animate-fadeIn">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onToggleAutoClearResponses}
                      className={`min-h-[34px] px-3 py-1 rounded-[2px] text-xs font-mono font-bold flex items-center gap-2 transition border cursor-pointer ${
                        autoClearResponses
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/[0.03] border-white/10 text-white/65 hover:text-white'
                      }`}
                      title="Tự động xóa phản hồi khi đổi câu (Shift + C)"
                    >
                      <Trash2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Tự xóa khi đổi câu: {autoClearResponses ? 'BẬT' : 'TẮT'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={onClearCurrentResponses}
                      className="min-h-[34px] px-3 py-1 bg-white/[0.03] hover:bg-rose-500/15 text-rose-300 border border-rose-500/30 rounded-[2px] text-xs font-mono font-semibold tabular-nums flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Xóa votes câu này ({totalCurrentVotes})</span>
                    </button>
                  </div>

                  <div className="text-[10px] font-mono text-white/45">
                    Phím tắt nhanh: <strong className="text-white/75">Space</strong> chuyển bước · <strong className="text-white/75">Shift+C</strong> bật/tắt tự xóa
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-base sm:text-lg md:text-xl font-semibold leading-snug text-white break-words">
                  {gameState.question_text || '(Đang ở chế độ Chờ / Quan sát diễn biến sân khấu)'}
                </h3>
              </div>

              {Object.keys(gameState.options || {}).length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {Object.entries(gameState.options).map(([k, text]) => {
                    const isElim = gameState.eliminated_options?.includes(k);
                    const isCorrect = gameState.status === 'REVEAL' && gameState.correct_key === k;
                    return (
                      <div
                        key={k}
                        className={`p-3 rounded-[2px] border transition ${
                          isCorrect
                            ? 'bg-emerald-950/35 border-emerald-500/60 text-emerald-300'
                            : isElim
                            ? 'bg-white/[0.02] opacity-30 line-through border-white/5'
                            : 'bg-white/[0.03] border-white/10 text-white/90'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs text-[#F7CAC9] font-mono font-bold">Option {k}</span>
                          {gameState.round_type === 'ELIMINATION_6' && (
                            <button
                              type="button"
                              onClick={() => onToggleEliminateOption(k)}
                              className={`text-[9px] px-1.5 py-0.5 rounded-[2px] font-mono cursor-pointer ${
                                isElim
                                  ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/40'
                                  : 'bg-rose-950/60 text-rose-400 border border-rose-500/40'
                              }`}
                            >
                              {isElim ? 'RESTORE' : 'ELIMINATE'}
                            </button>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm font-semibold break-words">{text}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="space-y-3">
              <GlobalTimerWidget
                gameState={gameState}
                onStartQuestion={onStartQuestion}
                onLockVoting={onLockVoting}
                onRevealResults={onRevealResults}
                onReturnToStandby={onReturnToStandby}
                onNavigateNext={onNavigateNextQuestion}
                onCycleMasterState={onCycleMasterState}
                onOpenShortcuts={onOpenShortcutsModal}
                totalVotes={totalCurrentVotes}
                totalAudience={totalAudienceForTimer}
                onEliminateRandom2={onEliminateRandom2Options}
                autoEliminateEvery10s={autoEliminateEvery10s}
                onToggleAutoEliminate={onToggleAutoEliminate}
                onTriggerHudToast={onTriggerHudToast}
              />
            </div>
          </>
        )}
      </div>

      {/* Right Column (5 cols) */}
      <div className="w-full lg:col-span-5 space-y-3 sm:space-y-4 md:space-y-6 min-w-0">
        {activeAdminTab === 'VCNV' ? (
          <section className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-3 sm:p-4 md:p-5 space-y-3 sm:space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="text-xs uppercase text-cyan-400 font-bold tracking-widest font-mono">
                  04. Dự Đoán Khán Giả Realtime
                </h2>
                <p className="text-[10px] sm:text-[11px] text-white/50 mt-0.5">
                  Danh sách phản hồi gửi về trực tiếp
                </p>
              </div>
              <span className="text-xs font-mono font-bold tabular-nums text-cyan-300">
                {vcnvAllSubmissions.length} lượt gửi
              </span>
            </div>

            {vcnvWordDistribution.length > 0 && (
              <div className="p-2.5 fluent-acrylic-subpanel border border-white/10 rounded-[3px] space-y-2">
                <p className="text-[10px] uppercase font-mono text-white/45 font-bold">
                  Top từ khóa khán giả dự đoán:
                </p>
                <div className="flex overflow-x-auto custom-scrollbar gap-2 pb-1 whitespace-nowrap">
                  {vcnvWordDistribution.map((item) => (
                    <span
                      key={item.word}
                      className={`px-2.5 py-1 rounded-[2px] text-xs font-mono font-bold tabular-nums border ${
                        gameState.vcnv_summary_active && normalizeVcnvAnswer(item.word) === normalizeVcnvAnswer(gameState.vcnv_keyword)
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                          : 'bg-white/[0.04] text-white/80 border-white/10'
                      }`}
                    >
                      {item.word} <span className="text-[10px] opacity-60">({item.count})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="relative">
              <Search className="w-4 h-4 text-[#F7CAC9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Tìm kiếm theo Tên, MSSV, hoặc Từ khóa..."
                value={vcnvSearch}
                onChange={(e) => setVcnvSearch(e.target.value)}
                className="w-full fluent-acrylic-subpanel border border-white/15 focus:border-cyan-500 pl-9 pr-8 py-2 rounded-[3px] text-base sm:text-xs text-white outline-none transition placeholder:text-white/30"
              />
              {vcnvSearch && (
                <button
                  type="button"
                  onClick={() => setVcnvSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-white/45 hover:text-white p-0.5 rounded-[2px] cursor-pointer"
                  title="Xóa tìm kiếm"
                >
                  ✕
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-[380px] sm:max-h-[420px] overflow-y-auto pr-1">
              {filteredVcnvSubmissions.length === 0 ? (
                <div className="p-6 sm:p-8 text-center text-white/35 text-xs font-sans">
                  Chưa có dự đoán nào được gửi từ khán giả
                </div>
              ) : (
                filteredVcnvSubmissions.map((r, idx) => {
                  const isCorrect =
                    gameState.vcnv_summary_active &&
                    normalizeVcnvAnswer(r.choice) === normalizeVcnvAnswer(gameState.vcnv_keyword);
                  return (
                    <div
                      key={r.user_info?.uid || idx}
                      className={`p-2.5 sm:p-3 rounded-[3px] border transition flex items-center justify-between ${
                        isCorrect
                          ? 'fluent-acrylic-subpanel border-emerald-500/40 text-emerald-200'
                          : 'fluent-acrylic-subpanel border-white/10 text-white/90 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-[2px] flex items-center justify-center text-xs font-mono font-bold tabular-nums shrink-0 ${
                            isCorrect ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/[0.05] text-white/60'
                          }`}
                        >
                          #{filteredVcnvSubmissions.length - idx}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-white truncate">{r.user_info?.name || 'Khán giả'}</p>
                            <span className="text-[10px] text-white/45 font-mono tabular-nums shrink-0">{r.user_info?.mssv || 'N/A'}</span>
                          </div>
                          <p className="text-xs font-mono font-bold text-cyan-300 uppercase mt-0.5 truncate">{r.choice}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 ml-2">
                        <span className="text-[10px] text-white/45 font-mono tabular-nums block">
                          {(r.latency_sec || 0).toFixed(2)}s
                        </span>
                        {gameState.vcnv_summary_active && (
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[2px] font-mono ${
                              isCorrect ? 'text-emerald-400' : 'text-rose-400'
                            }`}
                          >
                            {isCorrect ? 'Đúng' : 'Sai'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        ) : (
          <section className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-3 sm:p-4 md:p-5 space-y-3 sm:space-y-4">
            <div className="flex flex-col gap-2.5 pb-3 border-b border-white/10">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h2 className="text-xs uppercase text-white/80 font-bold tracking-wider font-mono">
                    03. Ngân Hàng Câu Hỏi
                  </h2>
                  <span className="text-white/25" aria-hidden="true">·</span>
                  <span className="text-[11px] font-mono tabular-nums text-blue-300 font-bold">
                    {roundFilteredQuestions.length} / {questionBank.length} câu
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSidePanelShowAll(false)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-[2px] text-[10px] font-mono font-bold transition cursor-pointer ${
                      !sidePanelShowAll
                        ? 'bg-blue-600 text-white'
                        : 'fluent-acrylic-subpanel text-white/55 hover:text-white'
                    }`}
                    title="Chỉ hiển thị câu hỏi thuộc vòng thi đang chọn"
                  >
                    Theo Vòng
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidePanelShowAll(true)}
                    className={`min-h-[30px] px-2.5 py-1 rounded-[2px] text-[10px] font-mono font-bold tabular-nums transition cursor-pointer ${
                      sidePanelShowAll
                        ? 'bg-blue-600 text-white'
                        : 'fluent-acrylic-subpanel text-white/55 hover:text-white'
                    }`}
                    title="Hiển thị tất cả câu hỏi trong toàn bộ ngân hàng đề"
                  >
                    Tất Cả ({questionBank.length})
                  </button>
                </div>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Tìm theo ID, từ khóa, đáp án..."
                  value={sidePanelSearch}
                  onChange={(e) => setSidePanelSearch(e.target.value)}
                  className="w-full fluent-acrylic-subpanel border border-white/15 focus:border-blue-500 pl-8 pr-7 py-1.5 rounded-[3px] text-xs text-white outline-none placeholder:text-white/30 font-sans"
                />
                {sidePanelSearch && (
                  <button
                    type="button"
                    onClick={() => setSidePanelSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-white/45 hover:text-white cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2 max-h-[380px] sm:max-h-[500px] overflow-y-auto pr-1">
              {visibleBankQuestions.map((q) => {
                const isCurrent = gameState.question_id === q.id;
                return (
                  <div
                    key={q.id}
                    className={`p-2.5 sm:p-3 rounded-[3px] border transition-all ${
                      isCurrent
                        ? 'fluent-acrylic-subpanel border-blue-500/60 ring-1 ring-blue-500/40'
                        : 'fluent-acrylic-subpanel border-white/10 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-mono font-bold text-blue-400 shrink-0">{q.id}</span>
                        {sidePanelShowAll && (
                          <span className="text-[9px] text-white/55 truncate font-mono fluent-box px-1.5 py-0.5 rounded-[2px]">
                            {q.round_name}
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-white/45 font-mono tabular-nums shrink-0">{q.time_limit}s</span>
                    </div>
                    <p className="text-xs text-white/85 line-clamp-2 mb-2 font-medium break-words">
                      {q.question_text}
                    </p>

                    <div className="flex items-center justify-between pt-1.5 border-t border-white/5 gap-2">
                      <span className="text-[10px] text-emerald-400 font-mono truncate">
                        Key: [{q.correct_key || 'N/A'}]
                      </span>

                      <button
                        type="button"
                        onClick={() => onLoadQuestion(q.id)}
                        disabled={isCurrent}
                        className={`min-h-[30px] px-2.5 py-1 rounded-[2px] text-[10px] font-bold uppercase tracking-wider transition shrink-0 cursor-pointer ${
                          isCurrent
                            ? 'bg-blue-600 text-white'
                            : 'fluent-box hover:bg-white/10 text-white/85 border border-white/10'
                        }`}
                      >
                        {isCurrent ? 'Đang chạy' : 'Nạp câu này'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {activeAdminTab !== 'VCNV' && (
          <React.Suspense fallback={null}>
            <AudienceAnswerDistributionChart
              gameState={gameState}
              responses={currentResponses}
              totalAudienceCount={activeCount}
            />
          </React.Suspense>
        )}
      </div>
    </div>
  );
});
