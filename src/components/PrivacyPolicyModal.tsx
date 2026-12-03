import React from 'react';
import { ShieldCheck, CheckCircle2, ExternalLink } from 'lucide-react';
import { PRIVACY_POLICY_DATA } from '../utils/policyData';
import { PDPD_LAW_REFERENCE, PDPD_CONSENT_VERSION } from '../utils/vnLawCompliance';
import { soundFx } from '../services/audioEffects';
import { vibrateTap } from '../utils/hapticUtils';
import { ResponsiveModal } from './ui/ResponsiveModal';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRequestDataDeletion?: () => void;
  onOpenFullPolicy?: () => void;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  onRequestDataDeletion,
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
      ariaLabelledBy="privacy-policy-title"
      closeButtonTitle="Đóng"
      icon={
        <div className="w-9 h-9 rounded-[2px] bg-[#160832] border border-[#F7CAC9]/30 text-[#F7CAC9] flex items-center justify-center">
          <ShieldCheck className="w-5 h-5" />
        </div>
      }
      title={PRIVACY_POLICY_DATA.nameVi}
      subtitle={`Căn cứ ${PDPD_LAW_REFERENCE} • Phiên bản ${PDPD_CONSENT_VERSION}`}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/60 font-mono">
          {onRequestDataDeletion ? (
            <button
              type="button"
              onClick={() => {
                soundFx.playClick();
                vibrateTap();
                onClose();
                onRequestDataDeletion();
              }}
              className="min-h-[36px] text-rose-400 hover:text-rose-300 underline cursor-pointer text-xs text-left"
            >
              Yêu cầu xóa / Ẩn danh hóa dữ liệu
            </button>
          ) : (
            <span>Tuân thủ Luật BV DLCN 91/2025</span>
          )}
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
      {/* Important Notice Box */}
      <div className="p-3.5 rounded-[2px] bg-[#100526] border border-sky-500/35 text-sky-200 text-xs leading-5">
        <div className="font-semibold flex items-center gap-1.5 mb-1 font-mono text-sky-300">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-sky-400" />
          <span>Bảo vệ quyền riêng tư & An toàn dữ liệu theo tiêu chuẩn Luật pháp Việt Nam</span>
        </div>
        Beyond The Internet 2027 tôn trọng quyền riêng tư và cam kết bảo vệ dữ liệu cá nhân của người tham gia. Chúng tôi xử lý dữ liệu minh bạch, đúng mục đích và chỉ khi nhận được sự đồng ý tự nguyện (Active Consent) của bạn.
      </div>

      {/* Render 10 articles from PRIVACY_POLICY_DATA */}
      <div className="divide-y divide-white/10">
        {PRIVACY_POLICY_DATA.sections.map((sec, idx) => (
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

