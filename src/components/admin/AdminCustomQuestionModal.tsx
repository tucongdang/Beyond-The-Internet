import React, { useState, useEffect, useCallback } from 'react';
import { Edit3 } from 'lucide-react';
import { QuestionItem, RoundType } from '../../types';
import { ResponsiveModal } from '../ui/ResponsiveModal';

export interface AdminCustomQuestionModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingQuestion: QuestionItem | null;
  prefill?: { roundName?: string; roundType?: RoundType };
  questionBank: QuestionItem[];
  generateNextQuestionId: (roundName: string, bank: QuestionItem[]) => string;
  onSaveQuestion: (question: QuestionItem, isEdit: boolean) => void;
  onNotify?: (message: string, intent?: 'success' | 'warning' | 'error') => void;
}

const PRESET_ROUNDS = [
  'Vòng 1: Khởi động chung',
  'Vòng 1: Khởi động',
  'Vòng 2: Vượt chướng ngại vật',
  'Vòng 3: Tăng tốc',
  'Vòng 4: Về đích',
  'Khảo sát / Phụ',
];

export const AdminCustomQuestionModal: React.FC<AdminCustomQuestionModalProps> = React.memo(({
  isOpen,
  onClose,
  editingQuestion,
  prefill,
  questionBank,
  generateNextQuestionId,
  onSaveQuestion,
  onNotify,
}) => {
  const [customRoundName, setCustomRoundName] = useState('Vòng 1: Khởi động chung');
  const [isCustomRoundMode, setIsCustomRoundMode] = useState(false);
  const [customRoundType, setCustomRoundType] = useState<RoundType>('MULTIPLE_CHOICE');
  const [customCategory, setCustomCategory] = useState('Miền IV: An toàn số');
  const [customQuestionId, setCustomQuestionId] = useState(
    () =>
      editingQuestion?.id ||
      generateNextQuestionId(prefill?.roundName || 'Vòng 1: Khởi động chung', questionBank)
  );
  const [customQuestionText, setCustomQuestionText] = useState('');
  const [customMediaType, setCustomMediaType] = useState<'NONE' | 'IMAGE' | 'AUDIO' | 'VIDEO'>('NONE');
  const [customMediaUrl, setCustomMediaUrl] = useState('');
  const [customMediaAutoplay, setCustomMediaAutoplay] = useState(false);
  const [customOptionCount, setCustomOptionCount] = useState<number>(4);
  const [customOptionA, setCustomOptionA] = useState('');
  const [customOptionB, setCustomOptionB] = useState('');
  const [customOptionC, setCustomOptionC] = useState('');
  const [customOptionD, setCustomOptionD] = useState('');
  const [customOptionE, setCustomOptionE] = useState('');
  const [customOptionF, setCustomOptionF] = useState('');
  const [customOptionG, setCustomOptionG] = useState('');
  const [customOptionH, setCustomOptionH] = useState('');
  const [customOptionI, setCustomOptionI] = useState('');
  const [customOptionJ, setCustomOptionJ] = useState('');
  const [customOptionImageA, setCustomOptionImageA] = useState('');
  const [customOptionImageB, setCustomOptionImageB] = useState('');
  const [customOptionImageC, setCustomOptionImageC] = useState('');
  const [customOptionImageD, setCustomOptionImageD] = useState('');
  const [customCorrectKey, setCustomCorrectKey] = useState('A');
  const [customTimeLimit, setCustomTimeLimit] = useState(15);
  const [customExplanation, setCustomExplanation] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    if (editingQuestion) {
      const q = editingQuestion;
      setIsCustomRoundMode(!PRESET_ROUNDS.includes(q.round_name));
      setCustomQuestionId(q.id);
      setCustomRoundName(q.round_name);
      setCustomRoundType(q.round_type);
      setCustomCategory(q.category || 'Miền IV: An toàn số');
      setCustomQuestionText(q.question_text || '');
      setCustomTimeLimit(q.time_limit || 15);
      setCustomExplanation(q.explanation || '');
      setCustomMediaType(q.media_type || 'NONE');
      setCustomMediaUrl(q.media_url || '');
      setCustomMediaAutoplay(Boolean(q.media_autoplay));

      const optKeysCount = Object.keys(q.options || {}).length;
      setCustomOptionCount(optKeysCount >= 2 ? optKeysCount : 4);

      if (q.round_type === 'TRUE_FALSE_4') {
        setCustomOptionA(q.options?.a || '');
        setCustomOptionB(q.options?.b || '');
        setCustomOptionC(q.options?.c || '');
        setCustomOptionD(q.options?.d || '');
        setCustomOptionE('');
        setCustomOptionF('');
        setCustomOptionG('');
        setCustomOptionH('');
        setCustomOptionI('');
        setCustomOptionJ('');
        setCustomOptionImageA('');
        setCustomOptionImageB('');
        setCustomOptionImageC('');
        setCustomOptionImageD('');

        const matchA = q.correct_key.match(/a\s*:\s*([ĐSđsTFtf])/i);
        const matchB = q.correct_key.match(/b\s*:\s*([ĐSđsTFtf])/i);
        const matchC = q.correct_key.match(/c\s*:\s*([ĐSđsTFtf])/i);
        const matchD = q.correct_key.match(/d\s*:\s*([ĐSđsTFtf])/i);
        const norm = (m: RegExpMatchArray | null, def: 'Đ' | 'S') =>
          m ? (m[1].toUpperCase() === 'Đ' || m[1].toUpperCase() === 'T' ? 'Đ' : 'S') : def;
        setCustomCorrectKey(
          `a:${norm(matchA, 'Đ')},b:${norm(matchB, 'S')},c:${norm(matchC, 'S')},d:${norm(matchD, 'Đ')}`
        );
      } else if (q.round_type === 'VCNV') {
        setCustomOptionA(q.options?.clue1 || '');
        setCustomOptionB(q.options?.clue2 || '');
        setCustomOptionC(q.options?.clue3 || '');
        setCustomOptionD(q.options?.clue4 || '');
        setCustomOptionE(q.options?.centerText || '');
        setCustomOptionF('');
        setCustomOptionG('');
        setCustomOptionH('');
        setCustomOptionI('');
        setCustomOptionJ('');
        setCustomQuestionText(q.options?.riskQuestion || q.question_text || '');
        setCustomCorrectKey(q.correct_key || q.options?.riskAnswer || 'DEEPFAKE');
      } else if (q.round_type === 'SHORT_ANSWER' || q.round_type === 'FILL_IN_BLANK') {
        setCustomOptionA('');
        setCustomOptionB('');
        setCustomOptionC('');
        setCustomOptionD('');
        setCustomOptionE('');
        setCustomOptionF('');
        setCustomCorrectKey(q.correct_key || '');
      } else if (q.round_type === 'SEQUENCING') {
        const optKeys = Object.keys(q.options || {});
        const count = Math.max(4, Math.min(10, optKeys.length || 4));
        setCustomOptionCount(count);
        setCustomOptionA(q.options?.A || '');
        setCustomOptionB(q.options?.B || '');
        setCustomOptionC(q.options?.C || '');
        setCustomOptionD(q.options?.D || '');
        setCustomOptionE(q.options?.E || '');
        setCustomOptionF(q.options?.F || '');
        setCustomOptionG(q.options?.G || '');
        setCustomOptionH(q.options?.H || '');
        setCustomOptionI(q.options?.I || '');
        setCustomOptionJ(q.options?.J || '');
        setCustomCorrectKey(
          q.correct_key || ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].slice(0, count).join('-')
        );
      } else {
        setCustomOptionA(q.options?.A || '');
        setCustomOptionImageA(q.option_images?.A || '');
        setCustomOptionB(q.options?.B || '');
        setCustomOptionImageB(q.option_images?.B || '');
        setCustomOptionC(q.options?.C || '');
        setCustomOptionImageC(q.option_images?.C || '');
        setCustomOptionD(q.options?.D || '');
        setCustomOptionImageD(q.option_images?.D || '');
        setCustomOptionE(q.options?.E || '');
        setCustomOptionF(q.options?.F || '');
        setCustomOptionG('');
        setCustomOptionH('');
        setCustomOptionI('');
        setCustomOptionJ('');
        setCustomCorrectKey(q.correct_key || 'A');
      }
      return;
    }

    const roundName = prefill?.roundName || 'Vòng 1: Khởi động chung';
    const roundType = prefill?.roundType || 'MULTIPLE_CHOICE';
    setIsCustomRoundMode(!PRESET_ROUNDS.includes(roundName));
    setCustomRoundName(roundName);
    setCustomRoundType(roundType);
    setCustomCategory('Miền IV: An toàn số');
    setCustomQuestionId(generateNextQuestionId(roundName, questionBank));
    setCustomQuestionText('');
    setCustomMediaType('NONE');
    setCustomMediaUrl('');
    setCustomMediaAutoplay(false);
    setCustomOptionCount(4);
    setCustomOptionA('');
    setCustomOptionB('');
    setCustomOptionC('');
    setCustomOptionD('');
    setCustomOptionE('');
    setCustomOptionF('');
    setCustomOptionG('');
    setCustomOptionH('');
    setCustomOptionI('');
    setCustomOptionJ('');
    setCustomOptionImageA('');
    setCustomOptionImageB('');
    setCustomOptionImageC('');
    setCustomOptionImageD('');
    setCustomCorrectKey(roundType === 'TRUE_FALSE_4' ? 'a:Đ,b:S,c:S,d:Đ' : 'A');
    setCustomTimeLimit(15);
    setCustomExplanation('');
  }, [isOpen, editingQuestion, prefill, questionBank, generateNextQuestionId]);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!customQuestionText.trim()) {
        onNotify?.('Vui lòng nhập nội dung câu hỏi!', 'warning');
        return;
      }

      const targetId =
        editingQuestion?.id ||
        customQuestionId.trim() ||
        `Q_${Date.now().toString().slice(-4)}`;

      let opts: Record<string, string> = {};
      const optImgs: Record<string, string> = {};
      let calculatedCorrectKey = customCorrectKey;

      if (customRoundType === 'TRUE_FALSE_4') {
        opts = {
          a: customOptionA.trim() || 'Nhận định a',
          b: customOptionB.trim() || 'Nhận định b',
          c: customOptionC.trim() || 'Nhận định c',
          d: customOptionD.trim() || 'Nhận định d',
        };
        const pairs: Record<string, string> = { a: 'Đ', b: 'S', c: 'S', d: 'Đ' };
        (customCorrectKey || '').split(',').forEach((p) => {
          const [k, v] = p.split(':');
          if (k && v) pairs[k.trim().toLowerCase()] = v.trim().toUpperCase();
        });
        calculatedCorrectKey = ['a', 'b', 'c', 'd'].map((k) => `${k}:${pairs[k] || 'Đ'}`).join(',');
      } else if (customRoundType === 'VCNV') {
        opts = {
          clue1: customOptionA.trim(),
          clue2: customOptionB.trim(),
          clue3: customOptionC.trim(),
          clue4: customOptionD.trim(),
          centerText: customOptionE.trim(),
          riskQuestion: customQuestionText.trim(),
          riskAnswer: customCorrectKey.trim().toUpperCase(),
        };
        calculatedCorrectKey = customCorrectKey.trim().toUpperCase();
      } else if (customRoundType === 'SHORT_ANSWER' || customRoundType === 'FILL_IN_BLANK') {
        opts = {};
        calculatedCorrectKey = customCorrectKey.trim().toUpperCase();
      } else if (customRoundType === 'SEQUENCING') {
        const allOptKeys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].slice(0, customOptionCount);
        const allOptVals: Record<string, string> = {
          A: customOptionA,
          B: customOptionB,
          C: customOptionC,
          D: customOptionD,
          E: customOptionE,
          F: customOptionF,
          G: customOptionG,
          H: customOptionH,
          I: customOptionI,
          J: customOptionJ,
        };
        allOptKeys.forEach((k) => {
          if (allOptVals[k]?.trim()) {
            opts[k] = allOptVals[k].trim();
          }
        });
        const defaultSeqKey = allOptKeys.join('-');
        calculatedCorrectKey = (customCorrectKey || defaultSeqKey)
          .trim()
          .toUpperCase()
          .replace(/[\s,]+/g, '-');
      } else if (customRoundType === 'TRUE_FALSE') {
        opts = {
          A: customOptionA.trim() || 'Đúng',
          B: customOptionB.trim() || 'Sai',
        };
        calculatedCorrectKey = customCorrectKey.toUpperCase() === 'B' ? 'B' : 'A';
      } else if (customRoundType === 'MULTIPLE_CHOICE' || customRoundType === 'IMAGE_POLL') {
        if (customOptionA.trim()) opts.A = customOptionA.trim();
        if (customOptionImageA.trim()) optImgs.A = customOptionImageA.trim();
        if (customOptionB.trim()) opts.B = customOptionB.trim();
        if (customOptionImageB.trim()) optImgs.B = customOptionImageB.trim();
        if (customOptionCount >= 3 && customOptionC.trim()) opts.C = customOptionC.trim();
        if (customOptionCount >= 3 && customOptionImageC.trim()) optImgs.C = customOptionImageC.trim();
        if (customOptionCount >= 4 && customOptionD.trim()) opts.D = customOptionD.trim();
        if (customOptionCount >= 4 && customOptionImageD.trim()) optImgs.D = customOptionImageD.trim();
        calculatedCorrectKey = customCorrectKey.toUpperCase();
      } else if (customRoundType === 'ELIMINATION_6') {
        if (customOptionA.trim()) opts.A = customOptionA.trim();
        if (customOptionB.trim()) opts.B = customOptionB.trim();
        if (customOptionC.trim()) opts.C = customOptionC.trim();
        if (customOptionD.trim()) opts.D = customOptionD.trim();
        if (customOptionE.trim()) opts.E = customOptionE.trim();
        if (customOptionF.trim()) opts.F = customOptionF.trim();
        calculatedCorrectKey = customCorrectKey.toUpperCase();
      } else {
        if (customOptionA.trim()) opts.A = customOptionA.trim();
        if (customOptionB.trim()) opts.B = customOptionB.trim();
        if (customOptionC.trim()) opts.C = customOptionC.trim();
        if (customOptionD.trim()) opts.D = customOptionD.trim();
        calculatedCorrectKey = customCorrectKey.toUpperCase();
      }

      const newQ: QuestionItem = {
        id: targetId,
        round_name: customRoundName.trim() || 'Vòng tùy chỉnh',
        round_type: customRoundType,
        category: customCategory,
        question_text: customQuestionText,
        options: opts,
        option_images: Object.keys(optImgs).length > 0 ? optImgs : undefined,
        correct_key: calculatedCorrectKey,
        explanation: customExplanation || 'Giải thích chuẩn theo Thông tư 02 và Luật ANM 2018.',
        time_limit: Number(customTimeLimit) || 15,
        media_type: customRoundType === 'VCNV' ? 'NONE' : customMediaType,
        media_url: customRoundType === 'VCNV' ? '' : customMediaUrl,
        media_autoplay:
          customRoundType === 'VCNV' ? false : customMediaType !== 'NONE' && customMediaAutoplay,
        translations: editingQuestion?.translations,
      };

      onSaveQuestion(newQ, Boolean(editingQuestion));
    },
    [
      customQuestionText,
      editingQuestion,
      customQuestionId,
      customCorrectKey,
      customRoundType,
      customOptionA,
      customOptionB,
      customOptionC,
      customOptionD,
      customOptionE,
      customOptionF,
      customOptionG,
      customOptionH,
      customOptionI,
      customOptionJ,
      customOptionImageA,
      customOptionImageB,
      customOptionImageC,
      customOptionImageD,
      customOptionCount,
      customRoundName,
      customCategory,
      customExplanation,
      customTimeLimit,
      customMediaType,
      customMediaUrl,
      customMediaAutoplay,
      onSaveQuestion,
      onNotify,
    ]
  );

  const isVcnvRoundName =
    customRoundName.toLowerCase().includes('chướng ngại vật') ||
    customRoundName.toLowerCase().includes('vcnv');

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="2xl"
      icon={<Edit3 className="w-4 h-4 text-[#F7CAC9]" />}
      title="Soạn Thảo / Chỉnh Sửa Câu Hỏi BTI 2027"
      subtitle="Khởi Động • Tăng Tốc • Về Đích • Đúng/Sai 4 Ý • Loại Trừ 6 Ý"
      footer={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-[2px] bg-[#100526] border border-white/15 text-white/75 hover:text-white text-xs font-medium cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            form="form-custom-question-bti"
            className="min-h-[44px] sm:min-h-[38px] px-5 py-2 rounded-[2px] bg-[#F7CAC9] hover:bg-[#f2b8b6] text-[#190839] font-black uppercase text-xs tracking-wider transition cursor-pointer"
          >
            Lưu Câu Hỏi Vào Ngân Hàng
          </button>
        </div>
      }
    >
      <form id="form-custom-question-bti" onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-white/50 font-mono font-medium">Mã câu hỏi (ID)</label>
              <button
                type="button"
                onClick={() => {
                  const newId = generateNextQuestionId(customRoundName, questionBank);
                  setCustomQuestionId(newId);
                }}
                className="text-[10px] text-blue-400 hover:text-blue-300 font-mono underline cursor-pointer"
                title="Tự động sinh lại mã theo tên vòng"
              >
                ⚡ Sinh lại mã
              </button>
            </div>
            <input
              type="text"
              value={customQuestionId}
              onChange={(e) => setCustomQuestionId(e.target.value)}
              required
              placeholder="KD-01, TT-01, VD-01..."
              className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white font-mono font-bold"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-white/50 font-mono font-medium">Loại Định Dạng</label>
              {isVcnvRoundName && (
                <span className="text-[10px] text-cyan-400 font-mono flex items-center gap-1 font-bold">
                  🔒 Khóa dạng VCNV cho Vòng 2
                </span>
              )}
            </div>
            <select
              value={customRoundType}
              disabled={isVcnvRoundName}
              onChange={(e) => {
                const newType = e.target.value as RoundType;
                setCustomRoundType(newType);
                if (newType === 'TRUE_FALSE_4' && !customCorrectKey.includes(':')) {
                  setCustomCorrectKey('a:Đ,b:S,c:S,d:Đ');
                }
              }}
              className={`w-full bg-[#100526] border rounded-[2px] px-3 py-2 text-white font-medium transition ${
                isVcnvRoundName
                  ? 'border-cyan-500/50 bg-cyan-950/40 text-cyan-200 cursor-not-allowed'
                  : 'border-white/10 focus:border-blue-500'
              }`}
            >
              <option value="MULTIPLE_CHOICE">Trắc nghiệm linh hoạt 2 - 4 lựa chọn (Khởi động / Về đích)</option>
              <option value="TRUE_FALSE">Đúng / Sai (1 mệnh đề)</option>
              <option value="TRUE_FALSE_4">Đúng / Sai 4 câu theo hình (Về đích)</option>
              <option value="SHORT_ANSWER">Trả lời ngắn / Chuỗi Text</option>
              <option value="FILL_IN_BLANK">Điền vào chỗ trống</option>
              <option value="IMAGE_POLL">Bình chọn hình ảnh</option>
              <option value="SEQUENCING">Kéo thả / Sắp xếp trình tự (Khởi động / Tăng tốc)</option>
              <option value="VCNV" disabled={!isVcnvRoundName}>
                {isVcnvRoundName
                  ? '🧩 Vượt Chướng Ngại Vật (Từ khóa, 4 hàng ngang, Ô mạo hiểm)'
                  : '🔒 Vượt Chướng Ngại Vật (Khóa - Chỉ dành riêng cho Vòng 2)'}
              </option>
              <option value="ELIMINATION_6">Loại trừ 6 phương án (Tăng tốc BTI)</option>
              <option value="BLIND_POLL">Blind Poll Khảo sát</option>
            </select>
          </div>

          <div>
            <label className="block text-white/50 mb-1 font-mono font-medium">Thời gian (giây)</label>
            <div className="flex gap-1">
              <input
                type="number"
                min={3}
                max={180}
                value={customTimeLimit}
                onChange={(e) => setCustomTimeLimit(Number(e.target.value))}
                className="w-20 bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white font-mono font-bold tabular-nums text-center"
              />
              <div className="flex flex-wrap gap-1 flex-1">
                {[5, 15, 20, 30, 60, 90].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => setCustomTimeLimit(sec)}
                    className={`min-h-[32px] px-2 py-1 rounded-[2px] text-[10px] font-mono font-bold tabular-nums cursor-pointer ${
                      customTimeLimit === sec
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#100526] text-white/60 hover:text-white'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-white/50 font-medium">Tên vòng / Phân loại kịch bản</label>
            <span className="text-[10px] text-blue-400 font-mono">
              ⚡ Đổi tên vòng sẽ tự động đổi Mã câu hỏi
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <select
              value={isCustomRoundMode ? 'CUSTOM' : customRoundName}
              onChange={(e) => {
                const selected = e.target.value;
                if (selected === 'CUSTOM') {
                  setIsCustomRoundMode(true);
                  setCustomRoundName('');
                } else {
                  setIsCustomRoundMode(false);
                  setCustomRoundName(selected);
                  const autoId = generateNextQuestionId(selected, questionBank);
                  setCustomQuestionId(autoId);
                  if (selected.toLowerCase().includes('chướng ngại vật') || selected.toLowerCase().includes('vcnv')) {
                    setCustomRoundType('VCNV');
                  } else if (customRoundType === 'VCNV') {
                    setCustomRoundType('MULTIPLE_CHOICE');
                  }
                }
              }}
              className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white font-medium"
            >
              <option value="Vòng 1: Khởi động chung">🎯 Vòng 1: Khởi động chung (Mã KDC / KD)</option>
              <option value="Vòng 2: Vượt chướng ngại vật">🧩 Vòng 2: Vượt chướng ngại vật (Mã VCNV)</option>
              <option value="Vòng 3: Tăng tốc">🚀 Vòng 3: Tăng tốc (Mã TT)</option>
              <option value="Vòng 4: Về đích">🏆 Vòng 4: Về đích (Mã VD)</option>
              <option value="Khảo sát / Phụ">📊 Khảo sát / Phụ (Mã KS)</option>
              <option value="CUSTOM">✏️ Tự nhập tên vòng tùy chỉnh...</option>
            </select>

            {isCustomRoundMode && (
              <input
                type="text"
                autoFocus
                value={customRoundName}
                onChange={(e) => {
                  const val = e.target.value;
                  setCustomRoundName(val);
                  if (val.trim()) {
                    const autoId = generateNextQuestionId(val, questionBank);
                    setCustomQuestionId(autoId);
                    if (val.toLowerCase().includes('chướng ngại vật') || val.toLowerCase().includes('vcnv')) {
                      setCustomRoundType('VCNV');
                    } else if (customRoundType === 'VCNV') {
                      setCustomRoundType('MULTIPLE_CHOICE');
                    }
                  }
                }}
                placeholder="Nhập tên vòng tùy chỉnh (VD: Vòng Phụ, Vòng Khán Giả...)"
                className="w-full bg-[#100526] border border-blue-500/60 focus:border-blue-400 rounded-[2px] px-3 py-2 text-white font-medium"
              />
            )}
          </div>
        </div>

        <div>
          <label className="block text-white/50 mb-1 font-medium">Nội dung câu hỏi / Tình huống / Đề bài hình</label>
          <textarea
            rows={3}
            value={customQuestionText}
            onChange={(e) => setCustomQuestionText(e.target.value)}
            placeholder="Nhập nội dung câu hỏi chi tiết..."
            required
            className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
          />
        </div>

        {customRoundType !== 'VCNV' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-white/50 mb-1 font-medium">Đính kèm Phương tiện (Tùy chọn)</label>
              <select
                value={customMediaType}
                onChange={(e) => setCustomMediaType(e.target.value as 'NONE' | 'IMAGE' | 'AUDIO' | 'VIDEO')}
                className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
              >
                <option value="NONE">Không đính kèm</option>
                <option value="IMAGE">Hình ảnh</option>
                <option value="AUDIO">Âm thanh</option>
                <option value="VIDEO">Video</option>
              </select>
            </div>
            {customMediaType !== 'NONE' && (
              <div>
                <label className="block text-white/50 mb-1 font-medium">Link URL phương tiện</label>
                <input
                  type="url"
                  value={customMediaUrl}
                  onChange={(e) => setCustomMediaUrl(e.target.value)}
                  placeholder={`Nhập link ${customMediaType.toLowerCase()}...`}
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
            )}
            {(customMediaType === 'VIDEO' || customMediaType === 'AUDIO') && (
              <div className="sm:col-span-2 flex items-center gap-2 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-300 cursor-pointer bg-[#100526] border border-amber-500/30 px-3.5 py-2 rounded-[2px]">
                  <input
                    type="checkbox"
                    checked={customMediaAutoplay}
                    onChange={(e) => setCustomMediaAutoplay(e.target.checked)}
                    className="w-4 h-4 rounded-[2px] border-gray-600 text-amber-500 focus:ring-amber-400"
                  />
                  <span>▶ Tự động phát {customMediaType === 'VIDEO' ? 'Video' : 'Âm thanh'} ngay khi nhấn &ldquo;BẮT ĐẦU&rdquo;</span>
                </label>
              </div>
            )}
          </div>
        )}

        {customRoundType === 'VCNV' ? (
          <div className="p-4 bg-[#100526] border border-cyan-500/30 rounded-[2px] space-y-3">
            <div className="text-cyan-300 font-mono font-bold flex items-center justify-between text-xs">
              <span>Nội Dung Gói Vượt Chướng Ngại Vật (VCNV)</span>
              <span className="text-[10px] text-cyan-200 bg-[#100526] px-2 py-0.5 rounded-[2px] border border-cyan-500/30">Gói VCNV</span>
            </div>

            <div>
              <label className="block text-amber-300 font-mono text-xs font-bold mb-1">🔑 Từ Khóa CNV Chính (Key):</label>
              <input
                type="text"
                value={customCorrectKey}
                onChange={(e) => setCustomCorrectKey(e.target.value)}
                placeholder="DEEPFAKE..."
                required
                className="w-full bg-[#100526] border border-amber-500/40 rounded-[2px] px-3 py-1.5 text-amber-300 font-mono font-bold uppercase"
              />
            </div>

            <div>
              <label className="block text-blue-300 font-mono text-xs font-bold mb-1">🧩 4 Hàng Ngang Gợi Ý:</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={customOptionA}
                  onChange={(e) => setCustomOptionA(e.target.value)}
                  placeholder="Hàng ngang 1..."
                  className="bg-[#100526] border border-white/10 rounded-[2px] px-3 py-1.5 text-white font-mono uppercase"
                />
                <input
                  type="text"
                  value={customOptionB}
                  onChange={(e) => setCustomOptionB(e.target.value)}
                  placeholder="Hàng ngang 2..."
                  className="bg-[#100526] border border-white/10 rounded-[2px] px-3 py-1.5 text-white font-mono uppercase"
                />
                <input
                  type="text"
                  value={customOptionC}
                  onChange={(e) => setCustomOptionC(e.target.value)}
                  placeholder="Hàng ngang 3..."
                  className="bg-[#100526] border border-white/10 rounded-[2px] px-3 py-1.5 text-white font-mono uppercase"
                />
                <input
                  type="text"
                  value={customOptionD}
                  onChange={(e) => setCustomOptionD(e.target.value)}
                  placeholder="Hàng ngang 4..."
                  className="bg-[#100526] border border-white/10 rounded-[2px] px-3 py-1.5 text-white font-mono uppercase"
                />
              </div>
            </div>

            <div>
              <label className="block text-amber-200 font-mono text-xs font-bold mb-1">🌟 Đáp Án Ô Trung Tâm:</label>
              <input
                type="text"
                value={customOptionE}
                onChange={(e) => setCustomOptionE(e.target.value)}
                placeholder="Nội dung Ô Trung Tâm..."
                className="w-full bg-[#100526] border border-white/10 rounded-[2px] px-3 py-1.5 text-amber-200 font-mono uppercase"
              />
            </div>
          </div>
        ) : (customRoundType === 'SHORT_ANSWER' || customRoundType === 'FILL_IN_BLANK') ? (
          <div className="p-4 bg-[#100526] border border-cyan-500/30 rounded-[2px] space-y-2">
            <label className="block text-cyan-300 font-mono font-bold">
              Từ Khóa / Chuỗi Đáp Án Đúng (Hệ thống sẽ tự so khớp không phân biệt hoa thường)
            </label>
            <input
              type="text"
              value={customCorrectKey}
              onChange={(e) => setCustomCorrectKey(e.target.value)}
              required
              placeholder="Ví dụ: 1986, NGHỊ ĐỊNH 13, CẦN THƠ..."
              className="w-full bg-[#100526] border border-cyan-500/40 focus:border-cyan-400 rounded-[2px] px-3.5 py-2 text-white font-mono font-bold uppercase"
            />
          </div>
        ) : customRoundType === 'TRUE_FALSE_4' ? (
          <div className="p-4 bg-[#100526] border border-purple-500/30 rounded-[2px] space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-purple-300 font-mono font-bold">
                4 Mệnh Đề / Ý Đánh Giá Đúng - Sai (Theo Hình / Tình Huống)
              </label>
              <span className="text-[10px] font-mono text-purple-200 bg-[#100526] px-2 py-0.5 rounded-[2px] border border-purple-500/30">
                Key format: a:Đ,b:S,c:S,d:Đ
              </span>
            </div>

            <div className="space-y-2.5">
              {[
                { key: 'a', val: customOptionA, setVal: setCustomOptionA },
                { key: 'b', val: customOptionB, setVal: setCustomOptionB },
                { key: 'c', val: customOptionC, setVal: setCustomOptionC },
                { key: 'd', val: customOptionD, setVal: setCustomOptionD },
              ].map((item) => {
                const keyMatch = (customCorrectKey || '').match(new RegExp(`${item.key}:([ĐS])`, 'i'));
                const currentVal = keyMatch ? keyMatch[1].toUpperCase() : 'Đ';

                const handleSetChoice = (ans: 'Đ' | 'S') => {
                  const pairs: Record<string, string> = { a: 'Đ', b: 'S', c: 'S', d: 'Đ' };
                  (customCorrectKey || '').split(',').forEach((p) => {
                    const [k, v] = p.split(':');
                    if (k && v) pairs[k.trim().toLowerCase()] = v.trim().toUpperCase();
                  });
                  pairs[item.key] = ans;
                  const newKeyStr = ['a', 'b', 'c', 'd'].map((k) => `${k}:${pairs[k] || 'Đ'}`).join(',');
                  setCustomCorrectKey(newKeyStr);
                };

                return (
                  <div key={item.key} className="flex items-center gap-2">
                    <span className="w-6 font-mono font-bold text-purple-300 text-center">{item.key})</span>
                    <input
                      type="text"
                      value={item.val}
                      onChange={(e) => item.setVal(e.target.value)}
                      placeholder={`Nội dung nhận định ${item.key}...`}
                      className="flex-1 bg-[#100526] border border-white/10 rounded-[2px] px-3 py-1.5 text-white"
                    />
                    <div className="flex rounded-[2px] overflow-hidden border border-white/10">
                      <button
                        type="button"
                        onClick={() => handleSetChoice('Đ')}
                        className={`px-2.5 py-1.5 text-xs font-mono font-bold transition cursor-pointer ${
                          currentVal === 'Đ'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-[#100526] text-white/50 hover:text-white'
                        }`}
                      >
                        ĐÚNG
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSetChoice('S')}
                        className={`px-2.5 py-1.5 text-xs font-mono font-bold transition cursor-pointer ${
                          currentVal === 'S'
                            ? 'bg-rose-600 text-white'
                            : 'bg-[#100526] text-white/50 hover:text-white'
                        }`}
                      >
                        SAI
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : customRoundType === 'TRUE_FALSE' ? (
          <div className="p-4 bg-[#100526] border border-purple-500/30 rounded-[2px] space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border border-blue-500/20 p-2.5 rounded-[2px]">
              <span className="text-purple-300 font-mono font-bold text-xs">
                Cấu hình Câu hỏi Đúng / Sai
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-white/50 mb-1 font-mono text-[11px]">Nội dung Đúng</label>
                <input
                  type="text"
                  value={customOptionA}
                  onChange={(e) => setCustomOptionA(e.target.value)}
                  placeholder="Mặc định: Đúng"
                  className="w-full bg-[#100526] border border-white/10 focus:border-purple-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-white/50 mb-1 font-mono text-[11px]">Nội dung Sai</label>
                <input
                  type="text"
                  value={customOptionB}
                  onChange={(e) => setCustomOptionB(e.target.value)}
                  placeholder="Mặc định: Sai"
                  className="w-full bg-[#100526] border border-white/10 focus:border-purple-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-white/50 mb-1 font-medium">Phương án Đúng (Key)</label>
                <select
                  value={customCorrectKey}
                  onChange={(e) => setCustomCorrectKey(e.target.value)}
                  className="w-full bg-[#100526] border border-white/10 focus:border-purple-500 rounded-[2px] px-3 py-2 text-white font-mono font-bold"
                >
                  <option value="A">Đáp án là ĐÚNG</option>
                  <option value="B">Đáp án là SAI</option>
                </select>
              </div>
              <div>
                <label className="block text-white/50 mb-1 font-medium">Lĩnh vực kiến thức</label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="An ninh mạng, Căn cứ pháp lý..."
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
            </div>
          </div>
        ) : (customRoundType === 'MULTIPLE_CHOICE' || customRoundType === 'IMAGE_POLL') ? (
          <div className="space-y-3 bg-[#100526] p-3.5 rounded-[2px] border border-white/10">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#100526] border border-blue-500/20 p-2.5 rounded-[2px]">
              <span className="text-blue-300 font-mono font-bold text-xs">
                Số lượng lựa chọn trắc nghiệm:
              </span>
              <div className="flex gap-1.5">
                {[2, 3, 4].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setCustomOptionCount(num);
                      if (num === 2 && (customCorrectKey === 'C' || customCorrectKey === 'D')) {
                        setCustomCorrectKey('A');
                      } else if (num === 3 && customCorrectKey === 'D') {
                        setCustomCorrectKey('A');
                      }
                    }}
                    className={`min-h-[32px] px-3 py-1 rounded-[2px] font-mono text-xs font-bold transition cursor-pointer ${
                      customOptionCount === num
                        ? 'bg-blue-600 text-white'
                        : 'bg-[#100526] text-white/60 hover:text-white'
                    }`}
                  >
                    {num} phương án ({num === 2 ? 'A, B' : num === 3 ? 'A, B, C' : 'A, B, C, D'})
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <div>
                  <label className="block text-white/50 mb-1 font-mono text-[11px]">Phương án A <span className="text-rose-400">*</span></label>
                  <input
                    type="text"
                    value={customOptionA}
                    onChange={(e) => setCustomOptionA(e.target.value)}
                    placeholder="Nội dung phương án A..."
                    required
                    className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                  />
                </div>
                {customRoundType === 'IMAGE_POLL' && (
                  <div>
                    <label className="block text-blue-300/70 mb-1 font-mono text-[11px]">Hình ảnh A (URL)</label>
                    <input
                      type="text"
                      value={customOptionImageA}
                      onChange={(e) => setCustomOptionImageA(e.target.value)}
                      placeholder="https://..."
                      required
                      className="w-full bg-[#100526] border border-blue-500/30 focus:border-blue-400 rounded-[2px] px-3 py-2 text-white text-xs"
                    />
                  </div>
                )}
              </div>
              <div className="space-y-2">
                <div>
                  <label className="block text-white/50 mb-1 font-mono text-[11px]">Phương án B <span className="text-rose-400">*</span></label>
                  <input
                    type="text"
                    value={customOptionB}
                    onChange={(e) => setCustomOptionB(e.target.value)}
                    placeholder="Nội dung phương án B..."
                    required
                    className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                  />
                </div>
                {customRoundType === 'IMAGE_POLL' && (
                  <div>
                    <label className="block text-blue-300/70 mb-1 font-mono text-[11px]">Hình ảnh B (URL)</label>
                    <input
                      type="text"
                      value={customOptionImageB}
                      onChange={(e) => setCustomOptionImageB(e.target.value)}
                      placeholder="https://..."
                      required
                      className="w-full bg-[#100526] border border-blue-500/30 focus:border-blue-400 rounded-[2px] px-3 py-2 text-white text-xs"
                    />
                  </div>
                )}
              </div>
              {customOptionCount >= 3 && (
                <div className="space-y-2">
                  <div>
                    <label className="block text-white/50 mb-1 font-mono text-[11px]">Phương án C</label>
                    <input
                      type="text"
                      value={customOptionC}
                      onChange={(e) => setCustomOptionC(e.target.value)}
                      placeholder="Nội dung phương án C..."
                      className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                    />
                  </div>
                  {customRoundType === 'IMAGE_POLL' && (
                    <div>
                      <label className="block text-blue-300/70 mb-1 font-mono text-[11px]">Hình ảnh C (URL)</label>
                      <input
                        type="text"
                        value={customOptionImageC}
                        onChange={(e) => setCustomOptionImageC(e.target.value)}
                        placeholder="https://..."
                        required
                        className="w-full bg-[#100526] border border-blue-500/30 focus:border-blue-400 rounded-[2px] px-3 py-2 text-white text-xs"
                      />
                    </div>
                  )}
                </div>
              )}
              {customOptionCount >= 4 && (
                <div className="space-y-2">
                  <div>
                    <label className="block text-white/50 mb-1 font-mono text-[11px]">Phương án D</label>
                    <input
                      type="text"
                      value={customOptionD}
                      onChange={(e) => setCustomOptionD(e.target.value)}
                      placeholder="Nội dung phương án D..."
                      className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                    />
                  </div>
                  {customRoundType === 'IMAGE_POLL' && (
                    <div>
                      <label className="block text-blue-300/70 mb-1 font-mono text-[11px]">Hình ảnh D (URL)</label>
                      <input
                        type="text"
                        value={customOptionImageD}
                        onChange={(e) => setCustomOptionImageD(e.target.value)}
                        placeholder="https://..."
                        required
                        className="w-full bg-[#100526] border border-blue-500/30 focus:border-blue-400 rounded-[2px] px-3 py-2 text-white text-xs"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-white/50 mb-1 font-medium">Phương án Đúng (Key)</label>
                <select
                  value={customCorrectKey}
                  onChange={(e) => setCustomCorrectKey(e.target.value)}
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white font-mono font-bold"
                >
                  <option value="A">Phương án A</option>
                  <option value="B">Phương án B</option>
                  {customOptionCount >= 3 && <option value="C">Phương án C</option>}
                  {customOptionCount >= 4 && <option value="D">Phương án D</option>}
                </select>
              </div>
              <div>
                <label className="block text-white/50 mb-1 font-medium">Lĩnh vực kiến thức</label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="An ninh mạng, Căn cứ pháp lý..."
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
            </div>
          </div>
        ) : customRoundType === 'SEQUENCING' ? (
          <div className="space-y-3 bg-[#100526] p-3.5 rounded-[2px] border border-white/10">
            <div className="p-2.5 bg-[#100526] border border-amber-500/20 rounded-[2px] text-amber-300 font-mono text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-bold">
                🧩 Thiết lập danh sách các mục (từ 4 đến 10) và Trình tự chuẩn
              </span>
              <span className="bg-[#100526] px-2 py-0.5 rounded-[2px] text-[10px] font-bold">Khởi động &amp; Tăng tốc</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#100526] border border-white/10 p-2.5 rounded-[2px]">
              <span className="text-white/70 font-mono font-bold text-xs">
                Số lượng mục sắp xếp (4 ➔ 10 mục):
              </span>
              <div className="flex flex-wrap gap-1">
                {[4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setCustomOptionCount(num);
                      const keys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].slice(0, num);
                      setCustomCorrectKey(keys.join('-'));
                    }}
                    className={`min-h-[32px] px-2.5 py-1 rounded-[2px] font-mono text-xs font-bold tabular-nums transition cursor-pointer ${
                      customOptionCount === num
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#100526] text-white/60 hover:text-white'
                    }`}
                  >
                    {num} mục
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: 'A', val: customOptionA, set: setCustomOptionA },
                { key: 'B', val: customOptionB, set: setCustomOptionB },
                { key: 'C', val: customOptionC, set: setCustomOptionC },
                { key: 'D', val: customOptionD, set: setCustomOptionD },
                { key: 'E', val: customOptionE, set: setCustomOptionE },
                { key: 'F', val: customOptionF, set: setCustomOptionF },
                { key: 'G', val: customOptionG, set: setCustomOptionG },
                { key: 'H', val: customOptionH, set: setCustomOptionH },
                { key: 'I', val: customOptionI, set: setCustomOptionI },
                { key: 'J', val: customOptionJ, set: setCustomOptionJ },
              ]
                .slice(0, Math.max(4, Math.min(10, customOptionCount)))
                .map(({ key, val, set }, idx) => (
                  <div key={key}>
                    <label className="block text-white/50 mb-1 font-mono text-[11px]">Mục {key} (Vị trí {idx + 1})</label>
                    <input
                      type="text"
                      value={val}
                      onChange={(e) => set(e.target.value)}
                      placeholder={`Nội dung mục ${key}...`}
                      className="w-full bg-[#100526] border border-white/10 focus:border-amber-400 rounded-[2px] px-3 py-2 text-white text-xs sm:text-sm"
                    />
                  </div>
                ))}
            </div>

            <div className="space-y-1.5 pt-1">
              <label className="block text-white/50 font-mono text-[11px]">Trình tự chính xác (Chuỗi Key nối bằng dấu -)</label>
              <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
                <input
                  type="text"
                  value={customCorrectKey}
                  onChange={(e) => setCustomCorrectKey(e.target.value.toUpperCase())}
                  placeholder="A-B-C-D"
                  className="flex-1 bg-[#100526] border border-amber-500/40 focus:border-amber-400 rounded-[2px] px-3.5 py-2 text-amber-300 font-mono font-bold uppercase text-sm"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const keys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].slice(0, customOptionCount);
                      setCustomCorrectKey(keys.join('-'));
                    }}
                    className="px-2.5 py-1.5 bg-[#100526] text-amber-300 rounded-[2px] font-mono text-[10px] font-bold border border-amber-500/30 cursor-pointer"
                  >
                    Chuẩn {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].slice(0, customOptionCount).join('-')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const keys = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].slice(0, customOptionCount).reverse();
                      setCustomCorrectKey(keys.join('-'));
                    }}
                    className="px-2.5 py-1.5 bg-[#100526] text-white rounded-[2px] font-mono text-[10px] border border-white/10 cursor-pointer"
                  >
                    Đảo {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'].slice(0, customOptionCount).reverse().join('-')}
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-white/50 mb-1 font-mono">Phương án A</label>
                <input
                  type="text"
                  value={customOptionA}
                  onChange={(e) => setCustomOptionA(e.target.value)}
                  placeholder="Nội dung phương án A..."
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-white/50 mb-1 font-mono">Phương án B</label>
                <input
                  type="text"
                  value={customOptionB}
                  onChange={(e) => setCustomOptionB(e.target.value)}
                  placeholder="Nội dung phương án B..."
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-white/50 mb-1 font-mono">Phương án C</label>
                <input
                  type="text"
                  value={customOptionC}
                  onChange={(e) => setCustomOptionC(e.target.value)}
                  placeholder="Nội dung phương án C..."
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="block text-white/50 mb-1 font-mono">Phương án D</label>
                <input
                  type="text"
                  value={customOptionD}
                  onChange={(e) => setCustomOptionD(e.target.value)}
                  placeholder="Nội dung phương án D..."
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
            </div>

            {customRoundType === 'ELIMINATION_6' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-white/50 mb-1 font-mono">Phương án E</label>
                  <input
                    type="text"
                    value={customOptionE}
                    onChange={(e) => setCustomOptionE(e.target.value)}
                    placeholder="Nội dung phương án E..."
                    className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-white/50 mb-1 font-mono">Phương án F</label>
                  <input
                    type="text"
                    value={customOptionF}
                    onChange={(e) => setCustomOptionF(e.target.value)}
                    placeholder="Nội dung phương án F..."
                    className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-white/50 mb-1 font-medium">Đáp án Đúng (Key)</label>
                <select
                  value={customCorrectKey}
                  onChange={(e) => setCustomCorrectKey(e.target.value)}
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white font-mono font-bold"
                >
                  <option value="A">Phương án A</option>
                  <option value="B">Phương án B</option>
                  <option value="C">Phương án C</option>
                  <option value="D">Phương án D</option>
                  {customRoundType === 'ELIMINATION_6' && (
                    <>
                      <option value="E">Phương án E</option>
                      <option value="F">Phương án F</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-white/50 mb-1 font-medium">Lĩnh vực kiến thức</label>
                <input
                  type="text"
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="An ninh mạng, Pháp luật, Kỹ thuật..."
                  className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
                />
              </div>
            </div>
          </div>
        )}

        <div>
          <label className="block text-white/50 mb-1 font-medium">
            Giải thích / Căn cứ pháp lý (Thông tư, Nghị định, Luật An ninh mạng...)
          </label>
          <textarea
            rows={2}
            value={customExplanation}
            onChange={(e) => setCustomExplanation(e.target.value)}
            placeholder="Căn cứ pháp lý, chuẩn kỹ thuật hoặc bài học rút ra..."
            className="w-full bg-[#100526] border border-white/10 focus:border-blue-500 rounded-[2px] px-3 py-2 text-white"
          />
        </div>
      </form>
    </ResponsiveModal>
  );
});
