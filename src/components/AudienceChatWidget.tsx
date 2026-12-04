import React, { useState } from 'react';
import { Bot, Globe, Sparkles } from 'lucide-react';
import { GameState, UserInfo } from '../types';
import { soundFx } from '../services/audioEffects';
import { vibrateTap } from '../utils/hapticUtils';
import { lazyWithRetry } from '../utils/lazyWithRetry';
import { AudienceAiTab } from './AudienceAiModal';

const AudienceAiModal = lazyWithRetry(
  () => import('./AudienceAiModal').then((m) => ({ default: m.AudienceAiModal })),
  'AudienceAiModal'
);

export interface AudienceChatWidgetProps {
  gameState: GameState;
  user?: UserInfo | null;
  currentView?: string;
  className?: string;
  onMessageSent?: () => void;
  onMessageReceived?: () => void;
  initialTab?: AudienceAiTab | string;
}

export const AudienceChatWidget: React.FC<AudienceChatWidgetProps> = React.memo(({
  gameState,
  user,
  currentView,
  className = '',
  onMessageSent,
  onMessageReceived,
  initialTab = 'chat'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [hasOpenedOnce, setHasOpenedOnce] = useState(false);
  const [activeTab, setActiveTab] = useState<AudienceAiTab>(
    initialTab === 'translate' ? 'translate' : initialTab === 'facts' ? 'facts' : 'chat'
  );

  if (currentView === 'projector' || currentView === 'policy' || currentView === 'admin') {
    return null;
  }

  const activeRoundName = gameState?.round_name?.trim() || 'Khởi động';
  const activeStatus = gameState?.status || 'STANDBY';
  const isQuestionActive = activeStatus === 'ACTIVE';

  const openModalToTab = (tab: AudienceAiTab) => {
    vibrateTap();
    soundFx.playTing();
    setActiveTab(tab);
    setHasOpenedOnce(true);
    setIsOpen(true);
  };

  return (
    <>
      {!isOpen && (
        <div
          role="region"
          aria-label="Thanh trợ lý khán giả BTI"
          className={`fixed bottom-[calc(62px+env(safe-area-inset-bottom,0px))] right-2.5 sm:bottom-6 sm:right-6 z-40 flex items-center gap-1 p-1 rounded-[4px] bg-[#160832]/85 backdrop-blur-[24px] border border-white/18 shadow-2xl ${className}`}
        >
          {/* Main Audience Q&A Trigger (>=44px mobile touch hitbox) */}
          <button
            type="button"
            id="btn-audience-chat-widget"
            onClick={() => openModalToTab('chat')}
            className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 py-2 rounded-[3px] hover:bg-white/10 active:scale-[0.98] text-[#F5EFF9] transition cursor-pointer flex items-center justify-center gap-2.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7CAC9]"
            title={`Hỏi đáp khán giả BTI (${activeRoundName} · ${activeStatus})`}
            aria-label={`Hỏi đáp khán giả BTI - Vòng ${activeRoundName}`}
          >
            <div className="relative flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5 text-[#F7CAC9] stroke-[2.25]" />
              <span
                className={`absolute -top-1 -right-1 w-2 h-2 rounded-[2px] ${
                  isQuestionActive ? 'bg-emerald-400' : 'bg-[#F7CAC9]'
                }`}
              />
            </div>

            <div className="hidden sm:flex flex-col text-left">
              <span className="text-[11px] font-bold font-mono tracking-tight text-[#F5EFF9] flex items-center gap-1">
                <span>Hỏi Đáp BTI</span>
                <Sparkles className="w-3 h-3 text-[#F7CAC9] stroke-[2.25]" />
              </span>
              <span className="text-[9px] text-white/70 font-mono truncate max-w-[130px] tabular-nums">
                {activeRoundName} · {activeStatus}
              </span>
            </div>
          </button>

          {/* Direct Live Translation Quick Button (>=44px mobile touch hitbox) */}
          <button
            type="button"
            id="btn-audience-translate-widget"
            onClick={() => openModalToTab('translate')}
            className="min-h-[44px] min-w-[44px] px-2.5 sm:px-3 py-2 rounded-[3px] bg-cyan-950/75 hover:bg-cyan-900/85 active:scale-[0.98] text-cyan-200 border border-cyan-400/35 transition cursor-pointer flex items-center justify-center gap-1.5 text-[11px] font-mono font-bold whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
            title="Dịch thuật trực tiếp câu hỏi hiện tại"
            aria-label="Dịch thuật trực tiếp"
          >
            <Globe className="w-4 h-4 stroke-[2.25] shrink-0" />
            <span className="hidden xs:inline sm:inline">Dịch</span>
          </button>
        </div>
      )}

      {hasOpenedOnce && (
        <React.Suspense fallback={null}>
          <AudienceAiModal
            isOpen={isOpen}
            onClose={() => setIsOpen(false)}
            gameState={gameState}
            user={user}
            activeRoundName={activeRoundName}
            activeStatus={activeStatus}
            onMessageSent={onMessageSent || (() => soundFx.playMessageSent())}
            onMessageReceived={onMessageReceived || (() => soundFx.playMessageReceived())}
            initialTab={activeTab}
          />
        </React.Suspense>
      )}
    </>
  );
});

AudienceChatWidget.displayName = 'AudienceChatWidget';
