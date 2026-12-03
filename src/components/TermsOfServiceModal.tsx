import React from 'react';
import { Award, FileText, ExternalLink } from 'lucide-react';
import { TERMS_OF_SERVICE_DATA } from '../utils/policyData';
import { soundFx } from '../services/audioEffects';
import { vibrateTap } from '../utils/hapticUtils';
import { ResponsiveModal } from './ui/ResponsiveModal';

interface TermsOfServiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenFullPolicy?: () => void;
}

export const TermsOfServiceModal: React.FC<TermsOfServiceModalProps> = ({
  isOpen,
  onClose,
  onOpenFullPolicy
}) => {
  const handleClose = () => {
    soundFx.playClick();
    vibrateTap();
    onClose();
  };

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={handleClose}
      maxWidth="2xl"
      zIndexClass="z-[120]"
      panelClassName="sm:max-w-3xl"
      bodyClassName="space-y-5 text-xs sm:text-sm leading-relaxed text-white/90 font-sans custom-scrollbar select-text"
      ariaLabelledBy="terms-service-title"
      closeButtonTitle="Đóng"
      icon={
        <div className="w-9 h-9 rounded-[2px] bg-[#160832] border border-[#F7CAC9]/30 text-[#F7CAC9] flex items-center justify-center">
          <FileText className="w-5 h-5" />
        </div>
      }
      title={TERMS_OF_SERVICE_DATA.nameVi}
      subtitle="Beyond The Internet 2027 • 8 Điều khoản chuẩn mực"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/60 font-mono">
          <span>Áp dụng mùa giải BTI 2027</span>
          <button
            type="button"
            onClick={handleClose}
            className="min-h-[44px] px-5 py-2 rounded-[2px] bg-[#F7CAC9] hover:bg-[#FDE2E1] text-[#190839] font-bold transition cursor-pointer"
          >
            Đã hiểu & Đóng
          </button>
        </div>
      }
    >
      <div className="p-3.5 rounded-[2px] bg-[#100526] border border-amber-500/35 text-amber-200 text-xs leading-5">
        <div className="font-semibold flex items-center gap-1.5 mb-1 text-amber-300 font-mono">
          <Award className="w-4 h-4 shrink-0" />
          <span>Quy chế Đấu trường: Công Bằng - Minh Bạch - Liêm Chính Học Thuật</span>
        </div>
        Bằng việc tham gia đấu trường Beyond The Internet 2027, Người dùng cam kết tuân thủ toàn diện các điều khoản và quy chế thi đấu dưới đây.
      </div>

      {/* Render 8 articles from TERMS_OF_SERVICE_DATA */}
      <div className="divide-y divide-white/10">
        {TERMS_OF_SERVICE_DATA.sections.map((sec, idx) => (
          <div key={sec.id} className="space-y-2 py-4 first:pt-0 last:pb-0">
            <h3 className="text-xs sm:text-sm font-bold text-[#F7CAC9] flex items-center gap-2 font-mono">
              <span className="w-5 h-5 rounded-[2px] bg-[#100526] border border-[#F7CAC9]/30 flex items-center justify-center text-[11px] text-[#F7CAC9] font-black tabular-nums shrink-0">
                {idx + 1}
              </span>
              <span>{sec.title}</span>
            </h3>
            <div className="pl-7 space-y-1.5 text-slate-300 text-xs sm:text-[13px] leading-relaxed">
              {sec.content.map((p, pIdx) => (
                <p key={pIdx}>{p}</p>
              ))}
            </div>
          </div>
        ))}
      </div>

      {onOpenFullPolicy && (
        <div className="pt-2 flex items-center justify-end border-t border-white/10">
          <button
            type="button"
            onClick={() => {
              soundFx.playClick();
              vibrateTap();
              onClose();
              onOpenFullPolicy();
            }}
            className="min-h-[40px] text-xs font-mono text-[#F7CAC9] hover:underline flex items-center gap-1.5 cursor-pointer"
          >
            <span>Xem toàn văn tại Trang Chính sách & Pháp lý chuyên sâu</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </ResponsiveModal>
  );
};

