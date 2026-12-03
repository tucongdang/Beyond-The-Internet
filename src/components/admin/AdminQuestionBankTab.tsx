import React from 'react';
import {
  Clock,
  Copy,
  Download,
  Edit3,
  Heart,
  HelpCircle,
  ListPlus,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import type { GameState, QuestionItem } from '../../types';

export interface QbStatsSummary {
  total: number;
  kd: number;
  vcnv: number;
  tt: number;
  vd: number;
  tf4: number;
  elim6: number;
  short: number;
  seq: number;
  totalLikes: number;
}

export interface AdminQuestionBankTabProps {
  gameState: GameState;
  questionBank: QuestionItem[];
  filteredQbQuestions: QuestionItem[];
  qbStats: QbStatsSummary;
  qbCategoryFilter: string;
  setQbCategoryFilter: (filter: string) => void;
  qbSortBy: 'DEFAULT' | 'MOST_LIKED';
  setQbSortBy: React.Dispatch<React.SetStateAction<'DEFAULT' | 'MOST_LIKED'>>;
  qbSearchTerm: string;
  setQbSearchTerm: (term: string) => void;
  vcnvInputKeyword: string;
  setVcnvInputKeyword: (val: string) => void;
  vcnvClueTexts: string[];
  setVcnvClueTexts: (texts: string[]) => void;
  vcnvCenterText: string;
  setVcnvCenterText: (val: string) => void;
  riskQuestionInput: string;
  setRiskQuestionInput: (val: string) => void;
  riskAnswerInput: string;
  setRiskAnswerInput: (val: string) => void;
  onOpenCreateQuestion: () => void;
  onExportQuestionBankJSON: () => void;
  onImportQuestionBankJSON: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onResetDefaultQuestionBank: () => void;
  onSyncVcnvStateToLive: () => void;
  onSaveVcnvToBank: () => void;
  onApplyVcnvItemToLive: (q: QuestionItem) => void;
  onLoadQuestion: (qId: string) => void;
  onOpenEditQuestion: (q: QuestionItem) => void;
  onDuplicateQuestion: (q: QuestionItem) => void;
  onDeleteQuestion: (id: string) => void;
}

export const AdminQuestionBankTab: React.FC<AdminQuestionBankTabProps> = React.memo(({
  gameState,
  questionBank,
  filteredQbQuestions,
  qbStats,
  qbCategoryFilter,
  setQbCategoryFilter,
  qbSortBy,
  setQbSortBy,
  qbSearchTerm,
  setQbSearchTerm,
  vcnvInputKeyword,
  setVcnvInputKeyword,
  vcnvClueTexts,
  setVcnvClueTexts,
  vcnvCenterText,
  setVcnvCenterText,
  riskQuestionInput,
  setRiskQuestionInput,
  riskAnswerInput,
  setRiskAnswerInput,
  onOpenCreateQuestion,
  onExportQuestionBankJSON,
  onImportQuestionBankJSON,
  onResetDefaultQuestionBank,
  onSyncVcnvStateToLive,
  onSaveVcnvToBank,
  onApplyVcnvItemToLive,
  onLoadQuestion,
  onOpenEditQuestion,
  onDuplicateQuestion,
  onDeleteQuestion,
}) => {
  return (
    <div className="space-y-4">
      <section className="bg-[#160832] border border-white/10 rounded-[2px] p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-3 border-b border-white/10">
          <div>
            <h2 className="text-sm sm:text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
              <ListPlus className="w-4 h-4 text-[#F7CAC9]" />
              03. NGÂN HÀNG ĐỀ THI BTI 2027
            </h2>
            <p className="text-xs text-white/60 mt-1">
              Quản lý câu hỏi Khởi động • Tăng tốc • Về đích • Đúng/Sai 4 ý • Loại trừ 6 phương án
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenCreateQuestion}
              className="min-h-[44px] sm:min-h-[38px] px-4 py-2 bg-[#F7CAC9] hover:bg-[#f2b8b6] text-[#190839] rounded-[2px] text-xs font-black uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Thêm Câu Hỏi Mới
            </button>

            <button
              type="button"
              onClick={onExportQuestionBankJSON}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 bg-[#100526] hover:bg-white/10 text-white rounded-[2px] text-xs font-bold font-mono transition flex items-center gap-1.5 border border-white/15 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#92A8D1]" /> Xuất JSON
            </button>

            <label className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 bg-[#100526] hover:bg-white/10 text-white rounded-[2px] text-xs font-bold font-mono transition flex items-center gap-1.5 border border-white/15 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#92A8D1]" /> Nhập JSON
              <input
                type="file"
                accept=".json"
                onChange={onImportQuestionBankJSON}
                className="hidden"
              />
            </label>

            <button
              type="button"
              onClick={onResetDefaultQuestionBank}
              className="min-h-[44px] sm:min-h-[38px] px-3.5 py-2 bg-[#100526] hover:bg-rose-500/15 border border-rose-500/30 text-rose-300 rounded-[2px] text-xs font-bold font-mono transition flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Khôi phục Mặc định
            </button>
          </div>
        </div>

        {/* Inline ·-separated KPI Summary Strip */}
        <div className="pt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs font-mono tabular-nums text-white/75">
          <span>
            Tổng <strong className="text-white">{qbStats.total}</strong> câu
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span>
            Khởi động <strong className="text-amber-300">{qbStats.kd}/45</strong>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span>
            VCNV <strong className="text-cyan-300">{qbStats.vcnv}</strong>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span>
            Tăng tốc <strong className="text-orange-300">{qbStats.tt}/4</strong>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span>
            Về đích <strong className="text-emerald-300">{qbStats.vd}</strong>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span>
            Đúng/Sai 4 <strong className="text-purple-300">{qbStats.tf4}</strong>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span>
            Loại trừ 6 <strong className="text-rose-300">{qbStats.elim6}</strong>
          </span>
          <span className="text-white/25" aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Heart className="w-3 h-3 fill-rose-400 text-rose-400" />
            <strong className="text-rose-300">{qbStats.totalLikes}</strong> thích
          </span>
        </div>
      </section>

      <section className="bg-[#160832] border border-white/10 rounded-[2px] p-3 sm:p-4">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex overflow-x-auto custom-scrollbar gap-1 bg-[#100526] border border-white/10 p-1 rounded-[2px] whitespace-nowrap">
            {[
              { id: 'ALL', label: `Tất cả (${qbStats.total})` },
              { id: 'KD', label: `1. Khởi động (${qbStats.kd})` },
              { id: 'VCNV', label: `2. Vượt CNV (${qbStats.vcnv})` },
              { id: 'TT', label: `3. Tăng tốc (${qbStats.tt})` },
              { id: 'VD', label: `4. Về đích (${qbStats.vd})` },
              { id: 'TRUE_FALSE_4', label: `Đúng/Sai 4 (${qbStats.tf4})` },
              { id: 'ELIMINATION_6', label: `Loại trừ 6 (${qbStats.elim6})` },
              { id: 'SHORT_ANSWER', label: `Trả lời ngắn (${qbStats.short})` },
              { id: 'SEQUENCING', label: `Kéo thả (${qbStats.seq})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setQbCategoryFilter(item.id)}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-[2px] text-xs font-mono font-bold tabular-nums transition cursor-pointer ${
                  qbCategoryFilter === item.id
                    ? 'bg-[#F7CAC9] text-[#190839] font-black'
                    : 'text-white/60 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQbSortBy((prev) => (prev === 'DEFAULT' ? 'MOST_LIKED' : 'DEFAULT'))}
              className={`min-h-[40px] sm:min-h-[38px] px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold transition flex items-center gap-1.5 border shrink-0 cursor-pointer ${
                qbSortBy === 'MOST_LIKED'
                  ? 'bg-rose-500/15 text-rose-200 border-rose-500/40'
                  : 'bg-[#100526] text-white/60 hover:text-white border-white/10'
              }`}
              title={
                qbSortBy === 'MOST_LIKED'
                  ? 'Đang xếp theo lượt thích nhiều nhất'
                  : 'Nhấn để xếp theo câu hỏi nhiều lượt thích nhất'
              }
            >
              <Heart
                className={`w-3.5 h-3.5 ${
                  qbSortBy === 'MOST_LIKED' ? 'fill-rose-400 text-rose-400' : 'text-white/40'
                }`}
              />
              <span>{qbSortBy === 'MOST_LIKED' ? 'Nhiều Tim Nhất' : 'Xếp Theo Tim'}</span>
            </button>

            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 text-[#F7CAC9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Tìm theo ID, nội dung, key..."
                value={qbSearchTerm}
                onChange={(e) => setQbSearchTerm(e.target.value)}
                className="w-full min-h-[40px] sm:min-h-[38px] bg-[#100526] border border-white/10 focus:border-[#F7CAC9] pl-9 pr-8 py-1.5 rounded-[2px] text-sm sm:text-xs text-white outline-none transition placeholder:text-white/30"
              />
              {qbSearchTerm && (
                <button
                  type="button"
                  onClick={() => setQbSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-white/40 hover:text-white p-1 rounded-[2px] cursor-pointer"
                  title="Xóa tìm kiếm"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {(qbCategoryFilter === 'ALL' || qbCategoryFilter === 'VCNV') && (
        <section className="bg-[#160832] border border-white/10 rounded-[2px] p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#92A8D1] uppercase tracking-wider flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-[#92A8D1]" />
                  Soạn Thảo Gói VCNV
                </h3>
                <span className="text-[10px] font-mono font-bold text-[#92A8D1] bg-[#100526] border border-white/10 px-2 py-0.5 rounded-[2px] uppercase">
                  Studio Matrix VCNV
                </span>
              </div>
              <p className="text-[11px] text-white/60 mt-1">
                Từ khóa chính • 4 Hàng ngang • Ô Trung tâm • Ô Mạo hiểm (+120 điểm)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onSyncVcnvStateToLive}
                className="min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 bg-[#F7CAC9] hover:bg-[#f2b8b6] text-[#190839] font-black rounded-[2px] text-xs font-mono uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" /> Đồng Bộ Live VCNV
              </button>

              <button
                type="button"
                onClick={onSaveVcnvToBank}
                className="min-h-[40px] sm:min-h-[36px] px-3.5 py-1.5 bg-[#100526] hover:bg-white/10 border border-emerald-500/40 text-emerald-300 font-bold rounded-[2px] text-xs font-mono uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" /> Lưu Ngân Hàng (VCNV_01)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-3 bg-[#100526] p-3.5 rounded-[2px] border border-white/10">
              <div>
                <label className="block text-[11px] font-mono font-bold text-amber-300 uppercase mb-1">
                  Từ Khóa Chướng Ngại Vật Chính (Key CNV):
                </label>
                <input
                  type="text"
                  value={vcnvInputKeyword}
                  onChange={(e) => setVcnvInputKeyword(e.target.value)}
                  placeholder="DEEPFAKE, AN TOÀN MẠNG..."
                  className="w-full min-h-[38px] bg-[#160832] border border-amber-500/40 focus:border-amber-400 rounded-[2px] px-3 py-1.5 text-sm sm:text-xs text-amber-300 font-mono font-bold uppercase outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-bold text-[#92A8D1] uppercase mb-1.5">
                  4 Hàng Ngang Gợi Ý (Đáp án hàng ngang):
                </label>
                <div className="space-y-1.5">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <span className="w-7 h-8 shrink-0 rounded-[2px] bg-[#160832] text-[#92A8D1] font-mono font-bold text-[11px] flex items-center justify-center border border-white/10 tabular-nums">
                        #{idx + 1}
                      </span>
                      <input
                        type="text"
                        value={vcnvClueTexts[idx] || ''}
                        onChange={(e) => {
                          const newTexts = [...vcnvClueTexts];
                          newTexts[idx] = e.target.value;
                          setVcnvClueTexts(newTexts);
                        }}
                        placeholder={`Hàng ngang ${idx + 1}...`}
                        className="w-full min-h-[36px] bg-[#160832] border border-white/10 focus:border-[#F7CAC9] rounded-[2px] px-2.5 py-1 text-sm sm:text-xs text-white font-mono uppercase outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-3 bg-[#100526] p-3.5 rounded-[2px] border border-white/10">
              <div>
                <label className="block text-[11px] font-mono font-bold text-amber-300 uppercase mb-1">
                  Đáp Án Ô Trung Tâm (Center Box Text):
                </label>
                <input
                  type="text"
                  value={vcnvCenterText}
                  onChange={(e) => setVcnvCenterText(e.target.value)}
                  placeholder="CẢNH BÁO LỪA ĐẢO, AN TOÀN SỐ..."
                  className="w-full min-h-[38px] bg-[#160832] border border-white/10 focus:border-amber-400 rounded-[2px] px-3 py-1.5 text-sm sm:text-xs text-amber-200 font-mono font-bold uppercase outline-none"
                />
              </div>

              <div className="space-y-2 pt-0.5">
                <label className="block text-[11px] font-mono font-bold text-rose-300 uppercase">
                  Nội Dung Ô Mạo Hiểm (Risk Box +120 Điểm Khán Giả):
                </label>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Câu hỏi / Gợi ý Ô Mạo Hiểm:</span>
                  <textarea
                    rows={2}
                    value={riskQuestionInput}
                    onChange={(e) => setRiskQuestionInput(e.target.value)}
                    placeholder="Nhập nội dung gợi ý/câu hỏi cho Ô Mạo Hiểm..."
                    className="w-full bg-[#160832] border border-white/10 focus:border-rose-400 rounded-[2px] px-2.5 py-1.5 text-sm sm:text-xs text-white outline-none"
                  />
                </div>

                <div>
                  <span className="text-[10px] text-white/50 block mb-0.5">Đáp án Ô Mạo Hiểm:</span>
                  <input
                    type="text"
                    value={riskAnswerInput}
                    onChange={(e) => setRiskAnswerInput(e.target.value)}
                    placeholder="Nhập đáp án chuẩn cho Ô Mạo Hiểm..."
                    className="w-full min-h-[38px] bg-[#160832] border border-white/10 focus:border-rose-400 rounded-[2px] px-3 py-1.5 text-sm sm:text-xs text-rose-300 font-mono font-bold uppercase outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between text-[11px] text-white/45 font-mono tabular-nums px-1">
          <span>
            HIỂN THỊ {filteredQbQuestions.length} / {questionBank.length} CÂU HỎI
          </span>
          <span>ĐỊNH DẠNG: BTI 2027 MULTI-ROUND</span>
        </div>

        {filteredQbQuestions.length === 0 ? (
          <div className="bg-[#160832] border border-white/10 rounded-[2px] p-12 text-center text-white/45">
            <p className="text-sm">Không tìm thấy câu hỏi phù hợp với bộ lọc hiện tại.</p>
            <button
              type="button"
              onClick={() => {
                setQbCategoryFilter('ALL');
                setQbSearchTerm('');
              }}
              className="mt-3 min-h-[40px] px-4 py-1.5 bg-[#100526] border border-white/15 hover:bg-white/10 text-white text-xs rounded-[2px] transition cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {filteredQbQuestions.map((q) => {
              const isCurrent = gameState.question_id === q.id;
              const isVcnv = q.round_type === 'VCNV';
              const isTf4 = q.round_type === 'TRUE_FALSE_4';
              const isElim6 = q.round_type === 'ELIMINATION_6';
              const isShort = q.round_type === 'SHORT_ANSWER';

              return (
                <div
                  key={q.id}
                  className={`p-4 rounded-[2px] border transition-colors flex flex-col justify-between space-y-3 bg-[#160832] ${
                    isCurrent
                      ? 'border-[#F7CAC9]/70 border-l-2 border-l-[#F7CAC9]'
                      : 'border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-[#F7CAC9] bg-[#100526] border border-[#F7CAC9]/30 px-2 py-0.5 rounded-[2px] text-xs">
                          {q.id}
                        </span>
                        <span className="text-[11px] font-medium text-white/65">
                          {q.round_name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 text-[10px] font-mono font-bold tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded-[2px] flex items-center gap-1 border bg-[#100526] ${
                            (gameState.question_likes?.[q.id] || 0) > 0
                              ? 'text-rose-300 border-rose-500/35'
                              : 'text-white/40 border-white/10'
                          }`}
                          title={`${gameState.question_likes?.[q.id] || 0} lượt thích từ khán giả`}
                        >
                          <Heart
                            className={`w-2.5 h-2.5 ${
                              (gameState.question_likes?.[q.id] || 0) > 0
                                ? 'fill-rose-400 text-rose-400'
                                : 'text-white/40'
                            }`}
                          />
                          <span>{gameState.question_likes?.[q.id] || 0}</span>
                        </span>

                        <span className="px-2 py-0.5 rounded-[2px] bg-[#100526] border border-white/10 text-[#92A8D1]">
                          {isVcnv
                            ? 'VCNV'
                            : isTf4
                            ? 'ĐÚNG/SAI 4'
                            : isElim6
                            ? 'LOẠI TRỪ 6'
                            : isShort
                            ? 'TRẢ LỜI NGẮN'
                            : 'TRẮC NGHIỆM 4'}
                        </span>

                        <span className="bg-[#100526] border border-white/10 text-white/75 px-2 py-0.5 rounded-[2px] flex items-center gap-1">
                          <Clock className="w-3 h-3 text-white/50" /> {q.time_limit}s
                        </span>
                      </div>
                    </div>

                    <p className="text-sm font-semibold text-white leading-snug pt-0.5">
                      {q.question_text}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {isVcnv ? (
                      <div className="space-y-2 bg-[#100526] border border-white/10 rounded-[2px] p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono uppercase text-amber-300 font-bold">
                            Từ khóa CNV chính:
                          </span>
                          <span className="font-mono font-bold text-amber-300 bg-[#160832] border border-amber-500/30 px-2 py-0.5 rounded-[2px]">
                            {q.correct_key || q.options?.riskAnswer || 'DEEPFAKE'}
                          </span>
                        </div>

                        <div className="space-y-1 pt-1">
                          <span className="text-[10px] font-mono text-[#92A8D1] block">
                            4 Hàng ngang gợi ý:
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px] font-mono">
                            {[1, 2, 3, 4].map((num) => (
                              <div
                                key={num}
                                className="bg-[#160832] border border-white/10 px-2 py-1 rounded-[2px] text-white/80 truncate"
                              >
                                <strong className="text-[#92A8D1] mr-1">#{num}:</strong>{' '}
                                {(q.options as any)?.[`clue${num}`] || '---'}
                              </div>
                            ))}
                          </div>
                        </div>

                        {q.options?.centerText && (
                          <div className="text-[11px] text-amber-200/90 pt-1 border-t border-white/10">
                            <strong className="font-mono text-amber-300">Ô Trung Tâm:</strong>{' '}
                            {q.options.centerText}
                          </div>
                        )}

                        {q.options?.riskQuestion && (
                          <div className="text-[11px] text-rose-200/90 pt-1 border-t border-white/10">
                            <strong className="font-mono text-rose-300">Ô Mạo Hiểm:</strong>{' '}
                            {q.options.riskQuestion} (Key:{' '}
                            {q.options.riskAnswer || q.correct_key})
                          </div>
                        )}
                      </div>
                    ) : isTf4 ? (
                      <div className="space-y-1.5 bg-[#100526] border border-white/10 rounded-[2px] p-3">
                        {['a', 'b', 'c', 'd'].map((key) => {
                          const statementText = (q.options as any)?.[key] || '';
                          const keyMatch = (q.correct_key || '').match(
                            new RegExp(`${key}:([ĐS])`, 'i')
                          );
                          const isTrue = keyMatch ? keyMatch[1].toUpperCase() === 'Đ' : false;
                          return (
                            <div key={key} className="flex items-start justify-between gap-2 text-xs">
                              <span className="text-white/80 flex-1">
                                <strong className="font-mono text-purple-300 mr-1">{key})</strong>{' '}
                                {statementText}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-[2px] font-mono font-bold text-[10px] border ${
                                  isTrue
                                    ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                    : 'bg-rose-500/10 text-rose-300 border-rose-500/30'
                                }`}
                              >
                                {isTrue ? 'ĐÚNG' : 'SAI'}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : isShort ? (
                      <div className="p-3 bg-[#100526] border border-white/10 rounded-[2px]">
                        <span className="text-[10px] font-mono uppercase text-[#92A8D1] block mb-0.5">
                          Đáp án chuẩn:
                        </span>
                        <span className="text-xs font-mono font-bold text-white">
                          {q.correct_key}
                        </span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
                        {Object.entries(q.options || {}).map(([optKey, optText]) => {
                          const isKey = q.correct_key === optKey;
                          return (
                            <div
                              key={optKey}
                              className={`p-2 rounded-[2px] border flex items-center gap-2 ${
                                isKey
                                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200 font-semibold'
                                  : 'bg-[#100526] border-white/10 text-white/70'
                              }`}
                            >
                              <span
                                className={`w-5 h-5 rounded-[2px] flex items-center justify-center font-mono text-[10px] font-bold shrink-0 ${
                                  isKey ? 'bg-emerald-500 text-black' : 'bg-white/10 text-white/70'
                                }`}
                              >
                                {optKey}
                              </span>
                              <span className="truncate flex-1">{optText}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {q.explanation && (
                      <p className="text-[11px] text-white/55 bg-[#100526] border border-white/10 rounded-[2px] p-2.5 italic">
                        <strong className="text-white/75 not-italic font-medium">Căn cứ:</strong>{' '}
                        {q.explanation}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                    <div className="text-[10px] text-white/45 font-mono">{q.category}</div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          isVcnv ? onApplyVcnvItemToLive(q) : onLoadQuestion(q.id)
                        }
                        disabled={isCurrent}
                        className={`min-h-[40px] sm:min-h-[34px] px-3 py-1.5 rounded-[2px] text-xs font-bold uppercase tracking-wider transition flex items-center gap-1.5 cursor-pointer ${
                          isCurrent
                            ? 'bg-[#F7CAC9] text-[#190839] font-black cursor-default'
                            : 'bg-[#100526] border border-white/15 hover:bg-white/10 text-white'
                        }`}
                      >
                        <Play className="w-3 h-3" />{' '}
                        {isCurrent ? 'Đang chạy' : isVcnv ? 'Nạp Live VCNV' : 'Nạp Sân Khấu'}
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenEditQuestion(q)}
                        className="min-h-[40px] sm:min-h-[34px] px-2.5 bg-[#100526] border border-white/10 hover:bg-white/10 text-white rounded-[2px] transition cursor-pointer flex items-center justify-center"
                        title="Chỉnh sửa câu hỏi"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDuplicateQuestion(q)}
                        className="min-h-[40px] sm:min-h-[34px] px-2.5 bg-[#100526] border border-white/10 hover:bg-white/10 text-white rounded-[2px] transition cursor-pointer flex items-center justify-center"
                        title="Nhân bản câu hỏi"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteQuestion(q.id)}
                        className="min-h-[40px] sm:min-h-[34px] px-2.5 bg-[#100526] hover:bg-rose-500/15 text-rose-400 rounded-[2px] transition border border-rose-500/25 cursor-pointer flex items-center justify-center"
                        title="Xóa câu hỏi"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
});
AdminQuestionBankTab.displayName = 'AdminQuestionBankTab';
