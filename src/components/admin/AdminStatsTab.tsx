import React from 'react';
import {
  Trophy,
  BarChart,
  Activity,
  FileSpreadsheet,
  Download,
  Trash2,
  Search,
  CheckCircle2,
  Users,
  Shield,
  TrendingUp,
} from 'lucide-react';
import { GameState, QuestionItem, SPSSRow, UserResponse } from '../../types';
import { lazyWithRetry } from '../../utils/lazyWithRetry';
import { vibrateTap, vibrateError } from '../../utils/hapticUtils';
import { soundFx } from '../../services/audioEffects';

const Leaderboard = lazyWithRetry(
  () => import('../Leaderboard').then((m) => ({ default: m.Leaderboard })),
  'Leaderboard'
);
const NetworkStabilityChart = lazyWithRetry(
  () => import('../NetworkStabilityChart').then((m) => ({ default: m.NetworkStabilityChart })),
  'NetworkStabilityChart'
);
const QrScanTrendsChart = lazyWithRetry(
  () => import('../QrScanTrendsChart').then((m) => ({ default: m.QrScanTrendsChart })),
  'QrScanTrendsChart'
);

export type AdminStatsSubTab = 'LEADERBOARD' | 'SPSS' | 'NETWORK' | 'QR_TRENDS';

export interface AdminStatsTabProps {
  statsSubTab: AdminStatsSubTab;
  setStatsSubTab: React.Dispatch<React.SetStateAction<AdminStatsSubTab>>;
  allResponses: Record<string, Record<string, UserResponse>>;
  gameState: GameState;
  questionBank: QuestionItem[];
  activeCount: number;
  spssRows: SPSSRow[];
  filteredSpssRows: SPSSRow[];
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  isDataExported: boolean;
  onExportSessionCSV: () => void;
  onExportLeaderboardCSV: () => void;
  onExportCurrentQuestionCSV: () => void;
  onExportFullJSONDump: () => void;
  onInitiateReset: () => void;
}

export const AdminStatsTab: React.FC<AdminStatsTabProps> = React.memo(({
  statsSubTab,
  setStatsSubTab,
  allResponses,
  gameState,
  questionBank,
  activeCount,
  spssRows,
  filteredSpssRows,
  searchTerm,
  setSearchTerm,
  isDataExported,
  onExportSessionCSV,
  onExportLeaderboardCSV,
  onExportCurrentQuestionCSV,
  onExportFullJSONDump,
  onInitiateReset,
}) => {
  return (
    <div className="space-y-4">
      {/* Top Sub-navigation Bar for Statistics */}
      <div className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[3px] fluent-acrylic-subpanel border border-white/15 text-[#F7CAC9] flex items-center justify-center shrink-0">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-black text-white uppercase tracking-wider">
              04. KẾT QUẢ &amp; SPSS
            </h2>
            <p className="text-xs text-white/60">
              Bảng xếp hạng, Nhật ký dữ liệu SPSS CSV &amp; Giám sát độ trễ mạng phát sóng
            </p>
          </div>
        </div>

        {/* Sub-tab Navigation Segmented Control */}
        <div className="flex flex-wrap items-center gap-1 fluent-acrylic-subpanel border border-white/10 p-1 rounded-[3px]">
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              soundFx.playClick();
              setStatsSubTab('LEADERBOARD');
            }}
            className={`min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              statsSubTab === 'LEADERBOARD'
                ? 'bg-[#F7CAC9] text-[#190839] font-black'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Trophy className={`w-3.5 h-3.5 shrink-0 ${statsSubTab === 'LEADERBOARD' ? 'text-[#190839]' : 'text-amber-300'}`} />
            <span>1. Bảng Xếp Hạng</span>
          </button>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              soundFx.playClick();
              setStatsSubTab('SPSS');
            }}
            className={`min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              statsSubTab === 'SPSS'
                ? 'bg-[#F7CAC9] text-[#190839] font-black'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <BarChart className={`w-3.5 h-3.5 shrink-0 ${statsSubTab === 'SPSS' ? 'text-[#190839]' : 'text-emerald-300'}`} />
            <span>2. SPSS &amp; Xuất Data</span>
          </button>

          <button
            type="button"
            onClick={() => {
              vibrateTap();
              soundFx.playClick();
              setStatsSubTab('NETWORK');
            }}
            className={`min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              statsSubTab === 'NETWORK'
                ? 'bg-[#F7CAC9] text-[#190839] font-black'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <Activity className={`w-3.5 h-3.5 shrink-0 ${statsSubTab === 'NETWORK' ? 'text-[#190839]' : 'text-sky-300'}`} />
            <span>3. Độ Trễ &amp; Ping</span>
          </button>

          <button
            type="button"
            id="btn-subtab-qr-trends"
            onClick={() => {
              vibrateTap();
              soundFx.playClick();
              setStatsSubTab('QR_TRENDS');
            }}
            className={`min-h-[40px] sm:min-h-[36px] px-3 py-1.5 rounded-[2px] text-xs font-mono font-bold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              statsSubTab === 'QR_TRENDS'
                ? 'bg-[#F7CAC9] text-[#190839] font-black'
                : 'text-white/60 hover:text-white hover:bg-white/5'
            }`}
          >
            <TrendingUp className={`w-3.5 h-3.5 shrink-0 ${statsSubTab === 'QR_TRENDS' ? 'text-[#190839]' : 'text-cyan-300'}`} />
            <span>4. Xu Hướng Quét QR</span>
          </button>
        </div>
      </div>

      {/* Sub-view Content */}
      <div key={statsSubTab}>
        {statsSubTab === 'LEADERBOARD' && (
          <div className="space-y-4">
            <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải Bảng xếp hạng...</div>}>
              <Leaderboard
                allResponses={allResponses}
                gameState={gameState}
                customQuestionBank={questionBank}
                activeCount={activeCount}
              />
            </React.Suspense>
          </div>
        )}

        {statsSubTab === 'SPSS' && (
          <div className="space-y-4">
            <section className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-4 sm:p-5 space-y-4">
              <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <h3 className="text-[11px] uppercase text-white/55 font-mono font-bold tracking-widest">
                    SPSS &amp; Academic Research Telemetry
                  </h3>
                  <p className="text-xs text-white/75 mt-0.5">
                    Tổng cộng: <strong className="text-emerald-400 font-mono tabular-nums">{spssRows.length}</strong> dòng dữ liệu chuẩn hóa
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    id="btn-export-spss-csv"
                    onClick={onExportSessionCSV}
                    className="min-h-[40px] px-3.5 py-2 bg-[#F7CAC9] hover:bg-[#f2b8b6] text-[#190839] font-black text-xs rounded-[2px] flex items-center gap-1.5 transition uppercase tracking-wider cursor-pointer whitespace-nowrap tabular-nums"
                    title="Xuất file CSV chuẩn SPSS / Excel cho toàn bộ phiên đấu (Tất cả câu trả lời của khán giả)"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> 1. Xuất CSV Tất Cả Câu Trả Lời ({spssRows.length})
                  </button>

                  <button
                    type="button"
                    id="btn-export-leaderboard-csv"
                    onClick={onExportLeaderboardCSV}
                    className="min-h-[40px] px-3.5 py-2 fluent-acrylic-subpanel hover:bg-white/10 border border-white/15 text-white font-bold text-xs rounded-[2px] flex items-center gap-1.5 transition uppercase tracking-wider cursor-pointer whitespace-nowrap"
                    title="Xuất tệp CSV Tổng kết Bảng Xếp Hạng & Điểm số từng vòng của tất cả khán giả"
                  >
                    <Trophy className="w-3.5 h-3.5 text-amber-300" /> 2. Xuất CSV Bảng Xếp Hạng
                  </button>

                  <button
                    type="button"
                    onClick={onExportCurrentQuestionCSV}
                    className="min-h-[40px] px-3 py-2 fluent-acrylic-subpanel hover:bg-white/10 text-white font-bold text-xs rounded-[2px] border border-white/15 flex items-center gap-1.5 transition uppercase tracking-wider cursor-pointer whitespace-nowrap"
                    title={`Xuất riêng dữ liệu phản hồi CSV của câu hỏi đang chọn [${gameState.question_id || 'N/A'}]`}
                  >
                    <Download className="w-3.5 h-3.5 text-[#92A8D1]" /> Xuất CSV Câu Hiện Tại
                  </button>

                  <button
                    type="button"
                    onClick={onExportFullJSONDump}
                    className="min-h-[40px] px-3 py-2 fluent-acrylic-subpanel hover:bg-white/10 text-white font-bold text-xs rounded-[2px] border border-white/15 flex items-center gap-1.5 transition uppercase tracking-wider cursor-pointer whitespace-nowrap"
                    title="Xuất bản sao lưu dữ liệu toàn bộ (JSON)"
                  >
                    <Download className="w-3.5 h-3.5 text-white/70" /> Sao Lưu JSON
                  </button>

                  {isDataExported ? (
                    <button
                      type="button"
                      onClick={() => {
                        vibrateError();
                        onInitiateReset();
                      }}
                      className="min-h-[40px] px-3.5 py-2 bg-rose-600/20 hover:bg-rose-600 border border-rose-500/40 text-rose-200 hover:text-white font-bold text-xs rounded-[2px] flex items-center gap-1.5 transition uppercase tracking-wider cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> 2. Reset Toàn Bộ Trận Đấu
                    </button>
                  ) : (
                    <div className="min-h-[40px] text-[11px] text-rose-300/90 font-mono fluent-acrylic-subpanel border border-rose-500/25 rounded-[2px] px-3 py-2 flex items-center gap-1.5">
                      <span>🔒</span> Xuất CSV để mở khóa Reset
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#F7CAC9] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Tìm kiếm theo Tên, MSSV, UID hoặc Mã câu hỏi..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full min-h-[40px] fluent-acrylic-subpanel border border-white/15 focus:border-[#F7CAC9] pl-9 pr-8 py-2 rounded-[3px] text-sm sm:text-xs text-white outline-none transition placeholder:text-white/30"
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      onClick={() => setSearchTerm('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-white/40 hover:text-white p-1 rounded-[2px] cursor-pointer"
                      title="Xóa tìm kiếm"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <div className="text-[10px] text-white/45 font-mono sm:hidden flex items-center gap-1">
                  <span>Vuốt ngang bảng để xem đủ 9 cột SPSS</span>
                </div>
              </div>

              <div className="overflow-x-auto rounded-[3px] border border-white/10 max-h-96 overflow-y-auto scrollbar-thin fluent-acrylic-subpanel">
                <table className="w-full text-left text-xs text-white/85 font-sans">
                  <thead className="fluent-acrylic-subpanel text-white/60 uppercase font-mono text-[10px] tracking-wider sticky top-0 z-10 border-b border-white/10">
                    <tr className="h-[40px]">
                      <th className="px-3 text-left">Timestamp</th>
                      <th className="px-3 text-left">UID</th>
                      <th className="px-3 text-left">Họ và Tên</th>
                      <th className="px-3 text-left">MSSV</th>
                      <th className="px-3 text-left">Question</th>
                      <th className="px-3 text-left">User Choice</th>
                      <th className="px-3 text-left">Key</th>
                      <th className="px-3 text-left">Result</th>
                      <th className="px-3 text-right">Latency (s)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 font-mono text-xs tabular-nums">
                    {filteredSpssRows.length === 0 ? (
                      <tr className="h-[40px]">
                        <td colSpan={9} className="p-6 text-center text-white/45 font-sans">
                          Chưa có phản hồi nào được ghi nhận
                        </td>
                      </tr>
                    ) : (
                      filteredSpssRows.map((row, idx) => (
                        <tr key={idx} className="h-[40px] hover:bg-white/[0.04] transition-colors">
                          <td className="px-3 text-[11px] text-white/50 whitespace-nowrap text-left">{row.Timestamp}</td>
                          <td className="px-3 font-bold text-[#92A8D1] text-left">{row.UID}</td>
                          <td className="px-3 font-sans text-white font-medium text-left">{row.FullName}</td>
                          <td className="px-3 text-white/65 text-left">{row.MSSV}</td>
                          <td className="px-3 text-white/80 text-left">{row.Question_ID}</td>
                          <td className="px-3 font-bold text-amber-300 text-left">[{row.User_Choice}]</td>
                          <td className="px-3 text-emerald-400 text-left">[{row.Correct_Choice}]</td>
                          <td className="px-3 text-left">
                            {row.Is_Correct === '1' ? (
                              <span className="text-emerald-400">1 (Đúng)</span>
                            ) : row.Is_Correct === '0' ? (
                              <span className="text-rose-400">0 (Sai)</span>
                            ) : (
                              <span className="text-white/35">NA</span>
                            )}
                          </td>
                          <td className="px-3 text-white/75 tabular-nums text-right">{row.Response_Time_Seconds}s</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {statsSubTab === 'NETWORK' && (
          <div className="space-y-4">
            <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải biểu đồ mạng...</div>}>
              <NetworkStabilityChart />
            </React.Suspense>

            <div className="grid grid-cols-1 md:grid-cols-3 fluent-acrylic-panel border border-white/15 divide-y md:divide-y-0 md:divide-x divide-white/10 rounded-[4px]">
              <div className="p-4 space-y-2">
                <div className="flex items-center gap-2 text-emerald-400 font-bold font-mono text-xs uppercase">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Hạ Tầng Cloud Realtime</span>
                </div>
                <p className="text-xs text-white/70 leading-relaxed">
                  Đồng bộ hai chiều trực tiếp qua Firestore WebSocket Stream &amp; Snapshot listeners. Tự động dự phòng khi mạng chập chờn.
                </p>
                <div className="pt-2 border-t border-white/10 text-[11px] font-mono text-white/45 flex justify-between">
                  <span>Database Node:</span>
                  <span className="text-white/80">ai-studio-beyondtheinterne</span>
                </div>
              </div>

              <div className="p-4 space-y-2">
                <div className="flex items-center gap-2 text-[#92A8D1] font-bold font-mono text-xs uppercase">
                  <Users className="w-4 h-4" />
                  <span>Khán Giả Đang Kết Nối</span>
                </div>
                <p className="text-xs text-white/70 leading-relaxed">
                  Hiện có <strong className="text-white font-mono tabular-nums">{activeCount}</strong> thiết bị khán giả và màn chiếu đang kết nối đồng bộ theo thời gian thực.
                </p>
                <div className="pt-2 border-t border-white/10 text-[11px] font-mono text-white/45 flex justify-between tabular-nums">
                  <span>Heartbeat:</span>
                  <span className="text-emerald-400 font-bold">HOẠT ĐỘNG (6s)</span>
                </div>
              </div>

              <div className="p-4 space-y-2">
                <div className="flex items-center gap-2 text-[#F7CAC9] font-bold font-mono text-xs uppercase">
                  <Shield className="w-4 h-4" />
                  <span>Khuyến Nghị Phát Sóng</span>
                </div>
                <p className="text-xs text-white/70 leading-relaxed">
                  Độ trễ tối ưu cho Game Show trực tiếp là &lt; 150ms. Nếu ping vượt 500ms, host nên tạm dừng 10s để đường truyền ổn định.
                </p>
                <div className="pt-2 border-t border-white/10 text-[11px] font-mono text-white/45 flex justify-between tabular-nums">
                  <span>Chuẩn SLA:</span>
                  <span className="text-[#F7CAC9] font-bold">RTT &lt; 250ms</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {statsSubTab === 'QR_TRENDS' && (
          <div className="space-y-4">
            <section className="fluent-acrylic-panel border border-white/15 rounded-[4px] p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
                <div>
                  <h3 className="text-[11px] uppercase text-white/55 font-mono font-bold tracking-widest flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[#F7CAC9]" />
                    <span>Biểu Đồ Xu Hướng Lượt Quét Mã QR (Recharts Analysis)</span>
                  </h3>
                  <p className="text-xs text-white/60 mt-0.5">
                    Theo dõi lưu lượng truy cập và thời điểm khán giả quét mã QR tham gia đột biến theo từng khung giờ
                  </p>
                </div>
              </div>
              <React.Suspense fallback={<div className="p-6 text-center text-white/50 font-mono text-xs">Đang tải biểu đồ QR...</div>}>
                <QrScanTrendsChart gameState={gameState} />
              </React.Suspense>
            </section>
          </div>
        )}
      </div>
    </div>
  );
});
