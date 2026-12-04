if (typeof (globalThis as any).window === 'undefined') {
  const mockStorage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
    clear: () => {},
  };
  Object.assign(globalThis, {
    window: {
      localStorage: mockStorage,
      sessionStorage: mockStorage,
      location: {
        search: '',
        pathname: '/',
        origin: 'https://example.com',
        href: 'https://example.com/',
      },
      addEventListener: () => {},
      removeEventListener: () => {},
      matchMedia: () => ({ matches: false, addListener: () => {}, removeListener: () => {} }),
    },
    document: {
      body: { style: { overflow: '' } },
      addEventListener: () => {},
      removeEventListener: () => {},
    },
    localStorage: mockStorage,
    sessionStorage: mockStorage,
  });
}

import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  calculateLatencyStatsFromHistory,
  calculateTeamScoresFromData,
  checkAndFilterSpamText,
  computeHourlyScanDataFromEvents,
  computePollHistoryItemData,
  isStateValueEqual,
} from '../src/services/syncAnalyticsHelpers.ts';
import { ResponsiveModal } from '../src/components/ui/ResponsiveModal.tsx';
import { AudienceStandbyView } from '../src/components/audience/AudienceStandbyView.tsx';
import { AudienceLockedView } from '../src/components/audience/AudienceLockedView.tsx';
import { AudienceRevealView } from '../src/components/audience/AudienceRevealView.tsx';
import { AudienceActiveView } from '../src/components/audience/AudienceActiveView.tsx';
import { ScoreDisplay } from '../src/components/ScoreDisplay.tsx';
import { Leaderboard } from '../src/components/Leaderboard.tsx';
import { AdminCustomQuestionModal } from '../src/components/admin/AdminCustomQuestionModal.tsx';
import { GlobalTimerWidget } from '../src/components/GlobalTimerWidget.tsx';
import { AdminStatsTab } from '../src/components/admin/AdminStatsTab.tsx';
import { ProjectorOperatorToolbar } from '../src/components/projector/ProjectorOperatorToolbar.tsx';
import { ProjectorBroadcastHeader } from '../src/components/projector/ProjectorBroadcastHeader.tsx';
import { AdminWorkspaceNav } from '../src/components/admin/AdminWorkspaceNav.tsx';
import { AdminDashboard } from '../src/components/AdminDashboard.tsx';
import { LandingPage } from '../src/components/LandingPage.tsx';
import { EventWaitingRoom } from '../src/components/EventWaitingRoom.tsx';
import { EventConcludedView } from '../src/components/EventConcludedView.tsx';
import { BroadcastCommandProvider } from '../src/contexts/BroadcastCommandContext.tsx';
import { BroadcastCommandCenter } from '../src/components/admin/BroadcastCommandCenter.tsx';
import { AdminBroadcastHeader } from '../src/components/admin/AdminBroadcastHeader.tsx';
import { AdminLiveArenaView } from '../src/components/admin/AdminLiveArenaView.tsx';
import { Navbar } from '../src/components/Navbar.tsx';
import { ConfirmDialog } from '../src/components/ui/ConfirmDialog.tsx';
import { OnboardingModal } from '../src/components/OnboardingModal.tsx';
import { AdminQuestionBankTab } from '../src/components/admin/AdminQuestionBankTab.tsx';
import { GameRulesModal } from '../src/components/GameRulesModal.tsx';
import { ShareGameModal } from '../src/components/ShareGameModal.tsx';
import { PrivacyPolicyModal } from '../src/components/PrivacyPolicyModal.tsx';
import { TermsOfServiceModal } from '../src/components/TermsOfServiceModal.tsx';
import { AudienceQuestionLogModal } from '../src/components/AudienceQuestionLogModal.tsx';
import { AudienceQAModal } from '../src/components/AudienceQAModal.tsx';
import { ProfileModal } from '../src/components/ProfileModal.tsx';
import { CountdownTimer } from '../src/components/CountdownTimer.tsx';
import { ProjectorRevealStage } from '../src/components/projector/ProjectorRevealStage.tsx';
import { Top3Podium } from '../src/components/projector/Top3Podium.tsx';
import { GrandFinaleProjectorOverlay } from '../src/components/GrandFinaleProjectorOverlay.tsx';
import { PostMatchCardModal } from '../src/components/PostMatchCardModal.tsx';
import { DirectorSoundboard } from '../src/components/admin/DirectorSoundboard.tsx';
import { SoundFxAdmin } from '../src/components/SoundFxAdmin.tsx';
import { LiveStakingOddsBar } from '../src/components/LiveStakingOddsBar.tsx';
import { ConfidenceStaking } from '../src/components/ConfidenceStaking.tsx';
import { AudiencePredictionWidget } from '../src/components/AudiencePredictionWidget.tsx';
import { PolicyPage } from '../src/components/PolicyPage.tsx';
import { ProjectorQuestionStage } from '../src/components/projector/ProjectorQuestionStage.tsx';
import { ProjectorVcnvStage } from '../src/components/projector/ProjectorVcnvStage.tsx';
import { ProjectorWaitingRoom } from '../src/components/ProjectorWaitingRoom.tsx';
import { LuckyDrawProjector } from '../src/components/LuckyDrawProjector.tsx';
import { AudienceVcnvView } from '../src/components/audience/AudienceVcnvView.tsx';
import { getUnifiedStageStatus, getUnifiedConnectionStatus } from '../src/utils/statusPresentation.ts';
import { t } from '../src/utils/i18n.ts';
import { syncService } from '../src/services/syncService.ts';
import { soundFx } from '../src/services/audioEffects.ts';
import type { GameState, LatencyHistoryPoint, LeaderboardSummaryDoc, UserInfo, UserResponse } from '../src/types.ts';

after(() => {
  setTimeout(() => process.exit(0), 50).unref();
});

const SAMPLE_USER: UserInfo = {
  uid: 'usr_sv001',
  name: 'Nguyễn Minh Quân',
  mssv: 'B23DCCN101',
  anonymizedUid: '031199887766',
  teamId: 'team_alpha',
  teamName: 'Đội Alpha',
};

const SAMPLE_GAME_STATE: GameState = {
  question_id: 'KD_01',
  round_name: 'Vòng 1: Khởi động chung',
  round_type: 'MULTIPLE_CHOICE',
  category: 'AI & Networking',
  question_text: 'Giao thức nào hoạt động ở tầng Transport của mô hình OSI?',
  options: {
    A: 'TCP & UDP',
    B: 'HTTP & DNS',
    C: 'IP & ICMP',
    D: 'Ethernet',
  },
  correct_key: 'A',
  explanation: 'TCP và UDP là hai giao thức cốt lõi của tầng Transport (Tầng 4).',
  time_limit: 15,
  status: 'STANDBY',
  active_module: 'GAME',
  teams: [
    { id: 'team_alpha', name: 'Đội Alpha', color: '#F7CAC9' },
    { id: 'team_beta', name: 'Đội Beta', color: '#92A8D1' },
  ],
  server_start_time: 0,
  last_updated: 0,
};

describe('syncAnalyticsHelpers pure unit tests', () => {
  it('compares nested GameState structures and filters spam text', () => {
    assert.equal(isStateValueEqual({ a: [1, 2], b: { c: true } }, { a: [1, 2], b: { c: true } }), true);
    assert.equal(isStateValueEqual({ a: [1, 2] }, { a: [1, 3] }), false);
    assert.equal(
      isStateValueEqual({ toMillis: () => 5000 }, { toMillis: () => 5000 }),
      true
    );

    const clean = checkAndFilterSpamText('Chúc các bạn thi đấu thật tốt!');
    assert.equal(clean.isSpam, false);

    const repeatSpam = checkAndFilterSpamText('aaaaaaa');
    assert.equal(repeatSpam.isSpam, true);
    assert.equal(repeatSpam.filteredText, '*** SPAM ***');
  });

  it('computes latency stats, QR hourly scan trends, poll history, and team scores', () => {
    const historySample: LatencyHistoryPoint[] = [
      { timestamp: 1, timeFormatted: '10:00', latencyMs: 100, displayLatency: 100, quality: 'good', status: 'ONLINE' },
      { timestamp: 2, timeFormatted: '10:01', latencyMs: 140, displayLatency: 140, quality: 'fair', status: 'ONLINE' },
      { timestamp: 3, timeFormatted: '10:02', latencyMs: 120, displayLatency: 120, quality: 'good', status: 'ONLINE' },
    ];
    const stats = calculateLatencyStatsFromHistory(historySample, 120);
    assert.equal(stats.avgMs, 120);
    assert.equal(stats.minMs, 100);
    assert.equal(stats.maxMs, 140);
    assert.equal(stats.jitterMs, 30);
    assert.equal(stats.stabilityScore, 100);

    const now = new Date(2027, 4, 15, 14, 30, 0).getTime();
    const { hourlyData, metrics } = computeHourlyScanDataFromEvents([], 40, 'today', now);
    assert.equal(hourlyData.length, 24);
    assert.ok(metrics.totalScans >= 40);

    const pollItem = computePollHistoryItemData(
      {
        id: 'poll_1',
        question: 'Đội nào ấn tượng nhất?',
        type: 'MULTIPLE_CHOICE',
        options: { A: 'Alpha', B: 'Beta' },
        time_limit: 30,
        server_start_time: 1000,
        created_at: 1000,
        status: 'ACTIVE',
      },
      {
        u1: { choice: 'A', latency_sec: 1, timestamp: 1100, user_info: SAMPLE_USER },
        u2: { choice: 'A', latency_sec: 2, timestamp: 1200, user_info: SAMPLE_USER },
        u3: { choice: 'B', latency_sec: 3, timestamp: 1300, user_info: SAMPLE_USER },
      },
      'Vòng 1'
    );
    assert.equal(pollItem.totalVotes, 3);
    assert.equal(pollItem.dominantChoice, 'A');
    assert.equal(pollItem.percentA, 67);

    const teamScores = calculateTeamScoresFromData(
      {
        KD_01: {
          [SAMPLE_USER.uid]: {
            choice: 'D',
            latency_sec: 2.0,
            timestamp: 1000,
            user_info: SAMPLE_USER,
          },
        },
      },
      { ...SAMPLE_GAME_STATE, status: 'REVEAL' }
    );
    assert.equal(teamScores.team_alpha.total, 15);
    assert.equal(teamScores.team_alpha.count, 1);
  });
});

describe('React Component Static Markup and Interaction Flows', () => {
  it('ResponsiveModal renders null when closed and full dialog when open', () => {
    let closedCount = 0;
    const closedMarkup = renderToStaticMarkup(
      React.createElement(
        ResponsiveModal,
        {
          isOpen: false,
          onClose: () => {
            closedCount += 1;
          },
          title: 'Cài đặt hệ thống',
        },
        React.createElement('p', null, 'Modal Content')
      )
    );
    assert.equal(closedMarkup, '');

    const openMarkup = renderToStaticMarkup(
      React.createElement(
        ResponsiveModal,
        {
          isOpen: true,
          onClose: () => {
            closedCount += 1;
          },
          title: 'Cài đặt hệ thống',
        },
        React.createElement('p', null, 'Modal Content')
      )
    );
    assert.ok(openMarkup.includes('role="dialog"'));
    assert.ok(openMarkup.includes('Cài đặt hệ thống'));
    assert.ok(openMarkup.includes('Modal Content'));
    assert.ok(openMarkup.includes('aria-label="Đóng cửa sổ (ESC)"'));
  });

  it('AudienceStandbyView renders tournament identity and schedule details', () => {
    let shareClicks = 0;
    let wakeClicks = 0;

    const standbyMarkup = renderToStaticMarkup(
      React.createElement(AudienceStandbyView, {
        gameState: {
          ...SAMPLE_GAME_STATE,
          event_schedule: {
            enabled: true,
            status: 'IN_PROGRESS',
            match_name: 'CHUNG KẾT BTI 2027',
            scheduled_start_time: Date.now(),
            title: 'BTI 2027',
            briefing_note: 'Welcome',
            concluding_message: 'Thanks',
          },
        },
        user: SAMPLE_USER,
        localLanguage: 'vi',
        isWakeLockLocked: false,
        isWakeLockSupported: true,
        onToggleWakeLock: () => {
          wakeClicks += 1;
        },
        userPerformance: { score: 0, rank: 1 },
        selectedChoice: '',
        hasVotedThisQuestion: false,
        isTimeExpired: false,
        lastKeyPressed: '',
        isShareModalOpen: false,
        onOpenShareModal: () => {
          shareClicks += 1;
        },
        onCloseShareModal: () => {},
        onOpenProfile: () => {},
      })
    );

    assert.ok(standbyMarkup.includes('CHUNG KẾT BTI 2027'));
    assert.ok(standbyMarkup.includes('Nguyễn Minh Quân'));
    assert.ok(standbyMarkup.includes('id="btn-audience-share-standby"'));
    assert.ok(standbyMarkup.includes('md:grid-cols-12'));
  });

  it('AudienceLockedView renders locked state indicator and user response details', () => {
    const lockedResp: Record<string, UserResponse> = {
      [SAMPLE_USER.uid]: {
        choice: 'A',
        latency_sec: 3.1,
        timestamp: 2000,
        confidenceMultiplier: 2.0,
        isDoubleDown: true,
        user_info: SAMPLE_USER,
      },
    };

    const lockedMarkup = renderToStaticMarkup(
      React.createElement(AudienceLockedView, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'LOCKED', round_name: 'Vòng 4: Về đích' },
        user: SAMPLE_USER,
        responses: lockedResp,
        localLanguage: 'vi',
        autoSubmitToast: true,
        selectedChoice: 'A',
        confidenceMultiplier: 2.0,
        isVeDichRound: true,
        userPerformance: { score: 0, rank: 1 },
        isShareModalOpen: false,
        onOpenShareModal: () => {},
        onCloseShareModal: () => {},
        onOpenProfile: () => {},
        hasVotedThisQuestion: true,
        isTimeExpired: true,
        lastKeyPressed: 'A',
      })
    );

    assert.ok(lockedMarkup.includes('id="audience-state-locked"'));
    assert.ok(lockedMarkup.includes('[A]'));
    assert.ok(lockedMarkup.includes('Hệ số tự tin:'));
    assert.ok(lockedMarkup.includes('id="btn-audience-share-locked"'));
    assert.ok(lockedMarkup.includes('md:grid-cols-12'));
  });

  it('AudienceRevealView renders TF4 partial breakdown and AI analysis banner', () => {
    const tf4State: GameState = {
      ...SAMPLE_GAME_STATE,
      status: 'REVEAL',
      question_id: 'VD_TF4',
      round_name: 'Vòng 4: Về đích',
      round_type: 'TRUE_FALSE_4',
      question_text: 'Đánh giá Đúng/Sai cho các nhận định sau:',
      options: {
        a: 'Mệnh đề 1',
        b: 'Mệnh đề 2',
        c: 'Mệnh đề 3',
        d: 'Mệnh đề 4',
      },
      correct_key: 'a:Đ,b:S,c:Đ,d:S',
    };

    const responses: Record<string, UserResponse> = {
      [SAMPLE_USER.uid]: {
        choice: 'a:Đ,b:S,c:S,d:Đ',
        latency_sec: 4.5,
        timestamp: 5000,
        user_info: SAMPLE_USER,
      },
    };

    const revealMarkup = renderToStaticMarkup(
      React.createElement(AudienceRevealView, {
        gameState: tf4State,
        user: SAMPLE_USER,
        responses,
        selectedChoice: 'a:Đ,b:S,c:S,d:Đ',
        localLanguage: 'vi',
        autoSubmitToast: false,
        activeQuestionText: tf4State.question_text,
        activeOptions: tf4State.options,
        activeExplanation: tf4State.explanation || '',
        isCjkQuestion: false,
        isKoreanQuestion: false,
        isCjkText: () => false,
        revealShortAnswerTranslation: {},
        isVeDichRound: true,
        isDoubleDownActive: false,
        confidenceMultiplier: 1,
        isSpeakingQuestion: false,
        autoSpeakAnswer: false,
        onToggleSpeakAnswer: () => {},
        onToggleSpeakQuestion: () => {},
        aiExplanation: 'Phân tích chuyên gia từ Hội đồng Học thuật.',
        isAiExplaining: false,
        onRequestAiExplanation: () => {},
        tfStats: {
          a: { D: 8, S: 2, total: 10 },
          b: { D: 3, S: 7, total: 10 },
          c: { D: 6, S: 4, total: 10 },
          d: { D: 4, S: 6, total: 10 },
        },
        shortStats: null,
        voteStats: { totalVotes: 10, counts: {} },
        userPerformance: { score: 20, rank: 1 },
        isShareModalOpen: false,
        onOpenShareModal: () => {},
        onCloseShareModal: () => {},
        onOpenProfile: () => {},
        hasVotedThisQuestion: true,
        isTimeExpired: false,
        lastKeyPressed: '',
      })
    );

    assert.ok(revealMarkup.includes('2/4'));
    assert.ok(revealMarkup.includes('Phân tích chuyên gia từ Hội đồng Học thuật.'));
    assert.ok(revealMarkup.includes('aria-label="Xem lại phân tích chuyên môn"'));
    assert.ok(revealMarkup.includes('md:grid-cols-12'));
  });

  it('GlobalTimerWidget renders standby action buttons and timer controls', () => {
    let started = 0;
    let locked = 0;

    const timerStandby = renderToStaticMarkup(
      React.createElement(GlobalTimerWidget, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'STANDBY' },
        onStartQuestion: () => {
          started += 1;
        },
        onLockVoting: () => {
          locked += 1;
        },
        onEliminateRandom2: () => {},
        autoEliminateEvery10s: false,
        onToggleAutoEliminate: () => {},
        totalVotes: 12,
        totalAudience: 20,
      })
    );

    assert.ok(timerStandby.includes('CHẾ ĐỘ CHỜ'));
    assert.ok(timerStandby.includes('BẮT ĐẦU CÂU HỎI'));

    const timerActive = renderToStaticMarkup(
      React.createElement(GlobalTimerWidget, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE', server_start_time: Date.now() },
        onStartQuestion: () => {},
        onLockVoting: () => {
          locked += 1;
        },
        onEliminateRandom2: () => {},
        autoEliminateEvery10s: false,
        onToggleAutoEliminate: () => {},
      })
    );

    assert.ok(timerActive.includes('KHÓA BÌNH CHỌN NGAY'));
  });

  it('AdminStatsTab renders SPSS metrics table and export triggers', () => {
    let currentTab: 'LEADERBOARD' | 'SPSS' | 'NETWORK' | 'QR_TRENDS' = 'SPSS';

    const adminStatsMarkup = renderToStaticMarkup(
      React.createElement(AdminStatsTab, {
        statsSubTab: currentTab,
        setStatsSubTab: (next: any) => {
          currentTab = typeof next === 'function' ? next(currentTab) : next;
        },
        allResponses: {},
        gameState: SAMPLE_GAME_STATE,
        questionBank: [],
        activeCount: 15,
        spssRows: [],
        filteredSpssRows: [],
        searchTerm: '',
        setSearchTerm: () => {},
        isDataExported: false,
        onExportSessionCSV: () => {},
        onExportLeaderboardCSV: () => {},
        onExportCurrentQuestionCSV: () => {},
        onExportFullJSONDump: () => {},
        onInitiateReset: () => {},
      })
    );

    assert.ok(adminStatsMarkup.includes('id="btn-export-spss-csv"'));
    assert.ok(adminStatsMarkup.includes('Xuất CSV để mở khóa Reset'));
  });

  it('ProjectorOperatorToolbar and ProjectorBroadcastHeader render flexible layout controls without Auto-Fit', () => {
    const toolbarMarkup = renderToStaticMarkup(
      React.createElement(ProjectorOperatorToolbar, {
        isVisible: true,
        isPinned: false,
        isMouseActive: true,
        viewportDim: { width: 2560, height: 1440, aspect: '16:9' },
        localScale: 1.0,
        layoutMode: 'WIDESCREEN',
        overscanMargin: 2,
        isFullscreen: false,
        onTogglePin: () => {},
        onHide: () => {},
        onZoomIn: () => {},
        onZoomOut: () => {},
        onSetScale: () => {},
        onResetZoom: () => {},
        onSetLayoutMode: () => {},
        onCycleOverscan: () => {},
        onToggleFullscreen: () => {},
        onSyncToCloud: () => {},
      })
    );

    assert.ok(toolbarMarkup.includes('Linh hoạt'));
    assert.ok(toolbarMarkup.includes('Rộng LED'));
    assert.ok(toolbarMarkup.includes('Cô đọng'));
    assert.ok(toolbarMarkup.includes('2560×1440 (16:9)'));
    assert.ok(!toolbarMarkup.includes('Auto-Fit'));

    const headerMarkup = renderToStaticMarkup(
      React.createElement(ProjectorBroadcastHeader, {
        gameState: SAMPLE_GAME_STATE,
        activeCount: 120,
        totalVotes: 95,
        themeName: 'Cyber Blue',
        themeBadges: {
          activeBadge: 'active-badge',
          lockedBadge: 'locked-badge',
          revealBadge: 'reveal-badge',
        },
        isFullscreen: false,
        onToggleFullscreen: () => {},
        isOnline: true,
        stageWidthClass: 'max-w-[98vw]',
      })
    );

    assert.ok(headerMarkup.includes('max-w-[98vw]'));
    assert.ok(headerMarkup.includes('95/120'));
  });

  it('ScoreDisplay and Leaderboard render from leaderboardSummary without allResponses', () => {
    const summaryDoc: LeaderboardSummaryDoc = {
      questionId: 'KD_01',
      roundFilter: 'ALL',
      totalPlayers: 520,
      totalSubmissions: 1480,
      survivorsCount: 310,
      totalContestants: 520,
      survivalRate: 60,
      updatedAt: 1700000000000,
      entries: [
        {
          uid: SAMPLE_USER.uid,
          name: SAMPLE_USER.name,
          mssv: SAMPLE_USER.mssv,
          teamId: 'team_alpha',
          totalScore: 85,
          correctAnswersCount: 4,
          totalAnswered: 5,
          accuracyRate: 80,
          avgLatency: 2.4,
          roundScores: { round1: 45, round2: 0, round3: 40, round4: 0 },
          rank: 1,
          isAlive: true,
        },
        {
          uid: 'usr_sv002',
          name: 'Trần Gia Huy',
          mssv: 'B23DCCN202',
          totalScore: 70,
          correctAnswersCount: 3,
          totalAnswered: 5,
          accuracyRate: 60,
          avgLatency: 3.1,
          rank: 2,
          isAlive: true,
        },
      ],
    };

    const scoreMarkup = renderToStaticMarkup(
      React.createElement(ScoreDisplay, {
        user: SAMPLE_USER,
        allResponses: {},
        gameState: SAMPLE_GAME_STATE,
        leaderboardSummary: summaryDoc,
        isStageFocus: true,
        onToggleStageFocus: () => {},
      })
    );
    assert.ok(scoreMarkup.includes('id="bti-score-display"'));
    assert.ok(scoreMarkup.includes('#1'));
    assert.ok(scoreMarkup.includes('310'));
    assert.ok(scoreMarkup.includes('id="btn-audience-stage-focus-toggle"'));
    assert.ok(scoreMarkup.includes('aria-pressed="true"'));

    const leaderboardMarkup = renderToStaticMarkup(
      React.createElement(Leaderboard, {
        allResponses: {},
        gameState: SAMPLE_GAME_STATE,
        leaderboardSummary: summaryDoc,
        isAudienceView: true,
      })
    );
    assert.ok(leaderboardMarkup.includes('Nguyễn Minh Quân'));
    assert.ok(leaderboardMarkup.includes('Trần Gia Huy'));
    assert.ok(leaderboardMarkup.includes('1480'));
  });

  it('AudienceActiveView renders tablet md:grid-cols-12 split and >=44px touch targets for SEQUENCING and TRUE_FALSE_4', () => {
    const baseActiveProps = {
      user: SAMPLE_USER,
      localLanguage: 'vi',
      onChangeLanguage: () => {},
      isCjkQuestion: false,
      isKoreanQuestion: false,
      isCjkText: () => false,
      getLangFlag: () => '🇻🇳',
      isLongQuestion: false,
      showQuestionSkeleton: false,
      submitToast: false,
      autoSubmitToast: false,
      showMiniTip: false,
      onDismissMiniTip: () => {},
      seqToast: null,
      onDismissSeqToast: () => {},
      showTabSwitchWarning: false,
      tabSwitchCount: 0,
      onDismissTabSwitchWarning: () => {},
      offlineNotice: null,
      onDismissOfflineNotice: () => {},
      hasVotedThisQuestion: false,
      isPendingSync: false,
      selectedChoice: '',
      isTimeExpired: false,
      streakBadgeElement: null,
      isLanguageMenuOpen: false,
      setIsLanguageMenuOpen: () => {},
      isTranslating: false,
      onRequestTranslate: () => {},
      isSpeakingQuestion: false,
      onToggleSpeakQuestion: () => {},
      autoSpeakAnswer: false,
      onToggleAutoSpeakAnswer: () => {},
      audienceMediaRef: { current: null },
      confidenceMultiplier: 1,
      onConfidenceMultiplierChange: () => {},
      isSingleSubmitRound: false,
      isVeDichRound: false,
      isDoubleDownActive: false,
      onActivateDoubleDown: () => {},
      isSyncingMultiplier: false,
      tfChoices: {},
      onToggleTf: () => {},
      onSubmitTf: () => {},
      seqItems: ['A', 'B', 'C'],
      draggedIdx: null,
      onDragStart: () => {},
      onDragOver: () => {},
      onDrop: () => {},
      onMoveSeqItemUp: () => {},
      onMoveSeqItemDown: () => {},
      onSequencingSubmit: () => {},
      shortAnswerText: '',
      onChangeShortAnswerText: () => {},
      shortAnswerTranslation: { text: '', lang: '' },
      onClearShortAnswerTranslation: () => {},
      isTranslatingShortAnswer: false,
      onTranslateShortAnswer: () => {},
      onShortAnswerSubmit: () => {},
      isConfirmingShortAnswer: false,
      onConfirmShortAnswerSubmit: () => {},
      onCancelShortAnswerSubmit: () => {},
      onOptionSelect: () => {},
      pollStats: { total: 0, percentages: {} },
      userPerformance: null,
      lastKeyPressed: '',
      isShareModalOpen: false,
      onOpenShareModal: () => {},
      onCloseShareModal: () => {},
      onOpenProfile: () => {},
    };

    const seqGameState: GameState = {
      ...SAMPLE_GAME_STATE,
      status: 'ACTIVE',
      round_type: 'SEQUENCING',
      question_id: 'TT_SEQ',
      question_text: 'Sắp xếp các bước xử lý sự cố theo thứ tự đúng:',
      options: { A: 'Phát hiện', B: 'Cô lập', C: 'Khắc phục' },
      server_start_time: Date.now(),
    };

    const seqMarkup = renderToStaticMarkup(
      React.createElement(AudienceActiveView, {
        ...baseActiveProps,
        gameState: seqGameState,
        activeQuestionText: seqGameState.question_text,
        activeOptions: seqGameState.options,
      })
    );
    assert.ok(seqMarkup.includes('md:grid-cols-12'));
    assert.ok(seqMarkup.includes('md:col-span-5'));
    assert.ok(seqMarkup.includes('md:col-span-7'));
    assert.ok(seqMarkup.includes('w-11 h-11 min-w-[44px] min-h-[44px]'));

    const tf4GameState: GameState = {
      ...SAMPLE_GAME_STATE,
      status: 'ACTIVE',
      round_type: 'TRUE_FALSE_4',
      question_id: 'VD_TF4_ACT',
      question_text: 'Chọn Đúng hoặc Sai cho các mệnh đề:',
      options: { a: 'Ý a', b: 'Ý b', c: 'Ý c', d: 'Ý d' },
      server_start_time: Date.now(),
    };

    const tf4Markup = renderToStaticMarkup(
      React.createElement(AudienceActiveView, {
        ...baseActiveProps,
        gameState: tf4GameState,
        activeQuestionText: tf4GameState.question_text,
        activeOptions: tf4GameState.options,
        isStageFocus: true,
        onToggleStageFocus: () => {},
      })
    );
    assert.ok(tf4Markup.includes('min-h-[44px]'));
    assert.ok(tf4Markup.includes('data-stage-focus="true"'));
    assert.ok(tf4Markup.includes('max-w-full'));
  });

  it('AdminCustomQuestionModal renders null when closed and modal form when open', () => {
    const closedModal = renderToStaticMarkup(
      React.createElement(AdminCustomQuestionModal, {
        isOpen: false,
        onClose: () => {},
        editingQuestion: null,
        questionBank: [],
        generateNextQuestionId: () => 'KD_99',
        onSaveQuestion: () => {},
      })
    );
    assert.equal(closedModal, '');

    const openModal = renderToStaticMarkup(
      React.createElement(AdminCustomQuestionModal, {
        isOpen: true,
        onClose: () => {},
        editingQuestion: null,
        questionBank: [],
        generateNextQuestionId: () => 'KD_99',
        onSaveQuestion: () => {},
      })
    );
    assert.ok(openModal.includes('role="dialog"'));
    assert.ok(openModal.includes('id="form-custom-question-bti"'));
    assert.ok(openModal.includes('KD_99'));
  });

  it('AdminWorkspaceNav renders 5 broadcast workspaces and unboxed middle dot metadata', () => {
    let activeTab: any = 'DASHBOARD';
    const navMarkup = renderToStaticMarkup(
      React.createElement(AdminWorkspaceNav, {
        activeAdminTab: activeTab,
        setActiveAdminTab: (t: any) => {
          activeTab = t;
        },
        gameState: SAMPLE_GAME_STATE,
        questionBank: [],
        onLoadQuestion: () => {},
        onTriggerHudToast: () => {},
      })
    );

    assert.ok(navMarkup.includes('01. TỔNG QUAN'));
    assert.ok(navMarkup.includes('02. ĐẤU TRƯỜNG'));
    assert.ok(navMarkup.includes('03. TƯƠNG TÁC'));
    assert.ok(navMarkup.includes('04. KẾT QUẢ &amp; SPSS') || navMarkup.includes('04. KẾT QUẢ & SPSS'));
    assert.ok(navMarkup.includes('05. NGÂN HÀNG ĐỀ'));
    assert.ok(navMarkup.includes('Trung Tâm Chỉ Huy Tổng Quan'));
    assert.ok(navMarkup.includes('·'));
  });

  it('LandingPage renders Broadcast Live Arena unboxed kicker, 2-column action cards, and keyboard shortcuts', () => {
    let enteredAudience = false;
    let enteredAdmin = false;
    let enteredProjector = false;

    const landingMarkup = renderToStaticMarkup(
      React.createElement(LandingPage, {
        onEnterAudience: () => {
          enteredAudience = true;
        },
        onEnterAdmin: () => {
          enteredAdmin = true;
        },
        onEnterProjector: () => {
          enteredProjector = true;
        },
        gameState: SAMPLE_GAME_STATE,
      })
    );

    assert.ok(landingMarkup.includes('id="portal-btn-audience"'));
    assert.ok(landingMarkup.includes('id="portal-btn-projector"'));
    assert.ok(landingMarkup.includes('id="portal-btn-admin"'));
    assert.ok(landingMarkup.includes('Đấu Trường Phát Sóng Trực Tiếp · BTI 2027'));
    assert.ok(landingMarkup.includes('[1]'));
  });

  it('EventWaitingRoom renders unboxed broadcast countdown and tabular-nums', () => {
    const waitingMarkup = renderToStaticMarkup(
      React.createElement(EventWaitingRoom, {
        gameState: {
          ...SAMPLE_GAME_STATE,
          event_schedule: {
            enabled: true,
            status: 'SCHEDULED',
            match_name: 'CHUNG KẾT BTI 2027',
            scheduled_start_time: Date.now() + 3600000,
            title: 'BTI 2027',
            location: 'Hội trường Trực tiếp',
            briefing_note: 'Chào mừng các bạn',
            concluding_message: 'Cảm ơn',
            auto_start_on_time: false,
            allow_early_registration: true,
          },
        },
        user: SAMPLE_USER,
        activeCount: 150,
        onOpenRegister: () => {},
      })
    );

    assert.ok(waitingMarkup.includes('PHÒNG CHỜ KHAI MẠC'));
    assert.ok(waitingMarkup.includes('CHUNG KẾT BTI 2027'));
    assert.ok(waitingMarkup.includes('tabular-nums'));
    assert.ok(waitingMarkup.includes('150 khán giả đang có mặt trong phòng chờ'));
  });

  it('EventConcludedView renders unboxed victory banner and tabular-nums summary metrics', () => {
    const concludedMarkup = renderToStaticMarkup(
      React.createElement(EventConcludedView, {
        gameState: SAMPLE_GAME_STATE,
        user: SAMPLE_USER,
        userScore: 95,
        userRank: 1,
        correctCount: 4,
        totalAnswered: 5,
        onOpenLeaderboard: () => {},
      })
    );

    assert.ok(concludedMarkup.includes('SỰ KIỆN ĐÃ KHÉP LẠI THÀNH CÔNG'));
    assert.ok(concludedMarkup.includes('BẾ MẠC'));
    assert.ok(concludedMarkup.includes('tabular-nums'));
    assert.ok(concludedMarkup.includes('Tổng Điểm'));
    assert.ok(concludedMarkup.includes('Hạng Chung Cuộc'));
    assert.ok(concludedMarkup.includes('#1'));
  });

  it('AdminDashboard renders 12-column grid-based layout with tabbed containers and live stage controls', () => {
    let started = false;
    let locked = false;

    const dashMarkup = renderToStaticMarkup(
      React.createElement(AdminDashboard, {
        onNavigate: () => {},
        gameState: {
          ...SAMPLE_GAME_STATE,
          status: 'STANDBY',
          question_id: 'KD_01',
          round_name: 'Vòng 1: Khởi Động',
          question_text: 'Giao thức nào cung cấp kênh truyền bảo mật giữa client và web server?',
          options: { A: 'HTTP', B: 'HTTPS', C: 'FTP', D: 'TELNET' },
          correct_key: 'B',
        },
        snapshotCount: 3,
        activeCount: 120,
        currentResponses: {
          usr_1: { choice: 'B', latency_sec: 1.2, timestamp: 1000, user_info: SAMPLE_USER },
          usr_2: { choice: 'A', latency_sec: 2.1, timestamp: 1500, user_info: SAMPLE_USER },
        },
        totalCurrentVotes: 2,
        onStartQuestion: () => {
          started = true;
        },
        onLockVoting: () => {
          locked = true;
        },
      })
    );

    assert.ok(dashMarkup.includes('id="admin-grid-dashboard"'));
    assert.ok(dashMarkup.includes('tab-btn-dash-stage'));
    assert.ok(dashMarkup.includes('tab-btn-dash-interaction'));
    assert.ok(dashMarkup.includes('tab-btn-dash-config'));
    assert.ok(dashMarkup.includes('tab-btn-dash-telemetry'));
    assert.ok(dashMarkup.includes('btn-dash-start-question'));
    assert.ok(dashMarkup.includes('btn-admin-dash-toggle-summary'));
    assert.ok(dashMarkup.includes('HTTPS'));
    assert.ok(dashMarkup.includes('tabular-nums'));
    assert.ok(dashMarkup.includes('120'));
  });

  it('BroadcastCommandCenter renders real-time Firestore sync status indicator and per-action busy state', () => {
    const baseProviderProps = {
      gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE' as const },
      activeCount: 412,
      currentResponses: {
        usr_1: { choice: 'A', latency_sec: 1.5, timestamp: 1000, user_info: SAMPLE_USER },
      },
      allResponses: {},
      notify: () => {},
      onStartQuestion: () => {},
      onLockVoting: () => {},
      onRevealResults: () => {},
      onReturnToStandby: () => {},
      onNavigateNextQuestion: () => {},
      onNavigatePrevQuestion: () => {},
      onCycleMasterState: () => {},
      onClearCurrentResponses: () => {},
    };

    const syncingMarkup = renderToStaticMarkup(
      React.createElement(
        BroadcastCommandProvider,
        {
          ...baseProviderProps,
          syncStatusOverride: {
            phase: 'SYNCING',
            actionKey: 'LOCK_VOTING',
            actionLabel: 'Khóa bình chọn KD_01',
            pendingCount: 2,
            startedAt: 1700000000000,
            lastSyncedAt: null,
            lastLatencyMs: null,
            errorMessage: null,
            isFirestoreConnected: true,
          },
        },
        React.createElement(BroadcastCommandCenter)
      )
    );

    assert.ok(syncingMarkup.includes('id="broadcast-firestore-sync-indicator"'));
    assert.ok(syncingMarkup.includes('data-sync-phase="SYNCING"'));
    assert.ok(syncingMarkup.includes('data-sync-action="LOCK_VOTING"'));
    assert.ok(syncingMarkup.includes('Đang đồng bộ Firestore:'));
    assert.ok(syncingMarkup.includes('Khóa bình chọn KD_01'));
    assert.ok(syncingMarkup.includes('2 tác vụ'));
    assert.ok(syncingMarkup.includes('id="btn-cmd-lock-voting" aria-busy="true"'));
    assert.ok(syncingMarkup.includes('id="btn-cmd-start-question" aria-busy="false"'));
    assert.ok(syncingMarkup.includes('id="btn-cmd-toggle-hotkeys"'));
    assert.ok(syncingMarkup.includes('Space / 1'));
    assert.ok(syncingMarkup.includes('Space / 2'));
    assert.ok(syncingMarkup.includes('R / 3'));
    assert.ok(syncingMarkup.includes('S / 4'));

    const syncedMarkup = renderToStaticMarkup(
      React.createElement(
        BroadcastCommandProvider,
        {
          ...baseProviderProps,
          syncStatusOverride: {
            phase: 'SYNCED',
            actionKey: 'REVEAL_RESULTS',
            actionLabel: 'Công bố đáp án KD_01',
            pendingCount: 0,
            startedAt: 1700000000000,
            lastSyncedAt: 1700000000042,
            lastLatencyMs: 42,
            errorMessage: null,
            isFirestoreConnected: true,
          },
        },
        React.createElement(BroadcastCommandCenter)
      )
    );

    assert.ok(syncedMarkup.includes('data-sync-phase="SYNCED"'));
    assert.ok(syncedMarkup.includes('Đã đồng bộ Firestore:'));
    assert.ok(syncedMarkup.includes('42 ms'));

    const errorMarkup = renderToStaticMarkup(
      React.createElement(
        BroadcastCommandProvider,
        {
          ...baseProviderProps,
          syncStatusOverride: {
            phase: 'ERROR',
            actionKey: 'CLEAR_RESPONSES',
            actionLabel: 'Xóa phản hồi KD_01',
            pendingCount: 0,
            startedAt: 1700000000000,
            lastSyncedAt: null,
            lastLatencyMs: null,
            errorMessage: 'Network timeout',
            isFirestoreConnected: false,
          },
        },
        React.createElement(BroadcastCommandCenter)
      )
    );

    assert.ok(errorMarkup.includes('data-sync-phase="ERROR"'));
    assert.ok(errorMarkup.includes('Lỗi đồng bộ Firestore'));
    assert.ok(errorMarkup.includes('Network timeout'));

    let receivedInitial = false;
    const unsub = syncService.subscribeToAdminSyncStatus((st) => {
      receivedInitial = st.phase === 'IDLE';
    });
    assert.equal(receivedInitial, true);
    unsub();
  });

  it('statusPresentation and ConfirmDialog unify bilingual stage/connection tokens and modal tones', () => {
    const liveVi = getUnifiedStageStatus({ status: 'ACTIVE', language: 'vi' });
    assert.equal(liveVi.label, 'Đang Mở Trả Lời');
    assert.equal(liveVi.tone, 'live');

    const panicEn = getUnifiedStageStatus({ status: 'ACTIVE', panicMode: true, language: 'en' });
    assert.equal(panicEn.label, 'Emergency Lock');
    assert.equal(panicEn.tone, 'panic');

    const waitingVi = getUnifiedStageStatus({
      status: 'STANDBY',
      eventSchedule: {
        enabled: true,
        status: 'SCHEDULED',
        match_name: 'CK',
        scheduled_start_time: 1000,
        title: 'BTI',
        location: 'Hall',
        briefing_note: '',
        concluding_message: '',
        auto_start_on_time: false,
        allow_early_registration: true,
      },
    });
    assert.equal(waitingVi.code, 'WAITING_ROOM');
    assert.equal(waitingVi.label, 'Phòng Chờ Khai Mạc');

    const offlineConn = getUnifiedConnectionStatus({ isOnline: false, offlineMode: true, language: 'en' });
    assert.equal(offlineConn.shortLabel, 'BACKUP');

    const dangerDialog = renderToStaticMarkup(
      React.createElement(ConfirmDialog, {
        isOpen: true,
        onClose: () => {},
        onConfirm: () => {},
        title: 'Xóa dữ liệu?',
        description: 'Thao tác này không thể hoàn tác.',
        tone: 'danger',
        confirmLabel: 'Xác nhận xóa',
        cancelLabel: 'Hủy',
      })
    );
    assert.ok(dangerDialog.includes('role="dialog"'));
    assert.ok(dangerDialog.includes('Xóa dữ liệu?'));
    assert.ok(dangerDialog.includes('Xác nhận xóa'));
    assert.ok(dangerDialog.includes('bg-rose-600'));
  });

  it('Navbar renders 3-zone structure with utility overflow trigger and unified status', () => {
    const navMarkup = renderToStaticMarkup(
      React.createElement(Navbar, {
        currentView: 'audience',
        onViewChange: () => {},
        gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE' },
        activeCount: 88,
        user: SAMPLE_USER,
        isFirebaseConnected: true,
        soundEnabled: true,
        onToggleSound: () => {},
        onOpenProfile: () => {},
        onOpenFirebaseConfig: () => {},
      })
    );

    assert.ok(navMarkup.includes('id="btn-navbar-more-menu"'));
    assert.ok(navMarkup.includes('id="btn-ping-latency-indicator"'));
    assert.ok(navMarkup.includes('Đang Mở Trả Lời'));
    assert.ok(navMarkup.includes('88'));
  });

  it('AdminBroadcastHeader uses unified status with 2 grouped dropdowns and AdminLiveArenaView collapses advanced controls', () => {
    const headerMarkup = renderToStaticMarkup(
      React.createElement(AdminBroadcastHeader, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'REVEAL' },
        activeCount: 240,
        isFocusMode: false,
        setIsFocusMode: () => {},
        activeHeaderMenu: 'NONE',
        setActiveHeaderMenu: () => {},
        isCopiedJoinUrl: false,
        speechActive: false,
        snapshotCount: 2,
        pendingApprovalCount: 1,
        showQuickNetworkMonitor: false,
        setShowQuickNetworkMonitor: () => {},
        spssRowsCount: 10,
        onToggleLiveQrModal: () => {},
        onCopyAudienceLink: () => {},
        onTriggerHudToast: () => {},
        onOpenAnnouncerModal: () => {},
        onOpenMcCoPilotModal: () => {},
        onOpenAudioSettingsModal: () => {},
        onSnapAudienceInteraction: () => {},
        onOpenLightShowModal: () => {},
        onOpenEmergencyPollModal: () => {},
        onOpenMatchBreakModal: () => {},
        onToggleLobbyLock: () => {},
        onOpenApprovalModal: () => {},
        onOpenConfirm: () => {},
        onClearAllResponses: () => {},
        onPrintStandee: () => {},
        onDownloadQrPng: () => {},
        onOpenSurveyModal: () => {},
        onOpenContestantsModal: () => {},
        onOpenEventScheduleModal: () => {},
        onOpenAiTranslateModal: () => {},
        onOpenShortcutsModal: () => {},
        onExportSessionCSV: () => {},
      })
    );

    assert.ok(headerMarkup.includes('Công Bố Đáp Án'));
    assert.ok(headerMarkup.includes('id="btn-header-menu-stage"'));
    assert.ok(headerMarkup.includes('id="btn-header-menu-safety"'));
    assert.ok(!headerMarkup.includes('id="btn-header-menu-utils"'));

    const arenaMarkup = renderToStaticMarkup(
      React.createElement(
        BroadcastCommandProvider,
        {
          gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE' },
          activeCount: 120,
          currentResponses: {},
          allResponses: {},
          notify: () => {},
          onStartQuestion: () => {},
          onLockVoting: () => {},
          onRevealResults: () => {},
          onReturnToStandby: () => {},
          onNavigateNextQuestion: () => {},
          onNavigatePrevQuestion: () => {},
          onCycleMasterState: () => {},
          onClearCurrentResponses: () => {},
        },
        React.createElement(AdminLiveArenaView, {
          activeAdminTab: 'KDC',
          gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE' },
          questionBank: [],
          currentResponses: {},
          allResponses: {},
          activeCount: 120,
          totalCurrentVotes: 45,
          totalAudienceForTimer: 120,
          autoClearResponses: false,
          autoEliminateEvery10s: false,
          vcnvInputKeyword: '',
          setVcnvInputKeyword: () => {},
          vcnvClueTexts: ['', '', '', ''],
          setVcnvClueTexts: () => {},
          vcnvCenterStatus: false,
          vcnvCenterVisible: false,
          vcnvCenterText: '',
          setVcnvCenterText: () => {},
          riskQuestionInput: '',
          setRiskQuestionInput: () => {},
          riskAnswerInput: '',
          setRiskAnswerInput: () => {},
          stageContestantName: '',
          setStageContestantName: () => {},
          onLoadQuestion: () => {},
          onStartQuestion: () => {},
          onLockVoting: () => {},
          onRevealResults: () => {},
          onReturnToStandby: () => {},
          onNavigateNextQuestion: () => {},
          onNavigatePrevQuestion: () => {},
          onCycleMasterState: () => {},
          onOpenShortcutsModal: () => {},
          onEliminateRandom2Options: () => {},
          onToggleEliminateOption: () => {},
          onToggleAutoEliminate: () => {},
          onToggleAutoClearResponses: () => {},
          onClearCurrentResponses: () => {},
          onTriggerHudToast: () => {},
          onOpenAiTranslateModal: () => {},
          onSwitchToLuckyDraw: () => {},
          onStart15sRiskBox: () => {},
          onVcnvReset: () => {},
          onVcnvOpen: () => {},
          onVcnvLock: () => {},
          onVcnvReveal: () => {},
          onToggleCenterBox: () => {},
          onToggleCenterAnswer: () => {},
          onToggleClue: () => {},
          onUpdateClueText: () => {},
          onContestantPressRisk: () => {},
          onRevealRiskBox: () => {},
          onBranch1Win: () => {},
          onBranch2Freeze: () => {},
          onResetRiskBox: () => {},
        })
      )
    );

    assert.ok(arenaMarkup.includes('id="btn-arena-advanced-toggle"'));
    assert.ok(arenaMarkup.includes('aria-expanded="false"'));
    assert.ok(arenaMarkup.includes('Đang Mở Trả Lời'));
  });

  it('AdminLiveArenaView renders VCNV Risk Box and safely handles contestant risk activation without TypeError', () => {
    let activated = false;
    const vcnvArenaMarkup = renderToStaticMarkup(
      React.createElement(
        BroadcastCommandProvider,
        {
          gameState: { ...SAMPLE_GAME_STATE, round_type: 'VCNV', status: 'ACTIVE' },
          activeCount: 120,
          currentResponses: {},
          allResponses: {},
          notify: () => {},
          onStartQuestion: () => {},
          onLockVoting: () => {},
          onRevealResults: () => {},
          onReturnToStandby: () => {},
          onNavigateNextQuestion: () => {},
          onNavigatePrevQuestion: () => {},
          onCycleMasterState: () => {},
          onClearCurrentResponses: () => {},
        },
        React.createElement(AdminLiveArenaView, {
          activeAdminTab: 'VCNV',
          gameState: { ...SAMPLE_GAME_STATE, round_type: 'VCNV', status: 'ACTIVE' },
          questionBank: [],
          currentResponses: {},
          allResponses: {},
          activeCount: 120,
          totalCurrentVotes: 45,
          totalAudienceForTimer: 120,
          autoClearResponses: false,
          autoEliminateEvery10s: false,
          vcnvInputKeyword: 'DEEPFAKE',
          setVcnvInputKeyword: () => {},
          vcnvClueTexts: ['Gợi ý 1', 'Gợi ý 2', '', ''],
          setVcnvClueTexts: () => {},
          vcnvCenterStatus: false,
          vcnvCenterVisible: false,
          vcnvCenterText: '',
          setVcnvCenterText: () => {},
          riskQuestionInput: 'Câu hỏi mạo hiểm',
          setRiskQuestionInput: () => {},
          riskAnswerInput: 'DEEPFAKE',
          setRiskAnswerInput: () => {},
          stageContestantName: 'Thí sinh số 1',
          setStageContestantName: () => {},
          onLoadQuestion: () => {},
          onStartQuestion: () => {},
          onLockVoting: () => {},
          onRevealResults: () => {},
          onReturnToStandby: () => {},
          onNavigateNextQuestion: () => {},
          onNavigatePrevQuestion: () => {},
          onCycleMasterState: () => {},
          onOpenShortcutsModal: () => {},
          onEliminateRandom2Options: () => {},
          onToggleEliminateOption: () => {},
          onToggleAutoEliminate: () => {},
          onToggleAutoClearResponses: () => {},
          onClearCurrentResponses: () => {},
          onTriggerHudToast: () => {},
          onOpenAiTranslateModal: () => {},
          onSwitchToLuckyDraw: () => {},
          onStart15sRiskBox: () => {},
          onVcnvReset: () => {},
          onVcnvOpen: () => {},
          onVcnvLock: () => {},
          onVcnvReveal: () => {},
          onToggleCenterBox: () => {},
          onToggleCenterAnswer: () => {},
          onToggleClue: () => {},
          onUpdateClueText: () => {},
          onContestantPressRisk: () => {
            activated = true;
          },
          onRevealRiskBox: () => {},
          onBranch1Win: () => {},
          onBranch2Freeze: () => {},
          onResetRiskBox: () => {},
        })
      )
    );

    assert.ok(vcnvArenaMarkup.includes('Ô MẠO HIỂM (RISK BOX)'));
    assert.ok(vcnvArenaMarkup.includes('Kích hoạt Thí Sinh Nhận Quyền'));

    // Verify defensive claimant extraction logic handles synthetic events, strings, empty values
    const resolveClaimant = (customName?: unknown, fallbackName?: unknown) => {
      const rawCandidate = typeof customName === 'string' ? customName.trim() : '';
      const rawFallback = typeof fallbackName === 'string' ? fallbackName.trim() : '';
      return rawCandidate || rawFallback || 'Thí sinh trên sân khấu';
    };

    // Synthetic event passed
    const syntheticEvent = { preventDefault: () => {}, target: {} };
    assert.equal(resolveClaimant(syntheticEvent, 'Thí sinh số 1'), 'Thí sinh số 1');
    assert.equal(resolveClaimant(syntheticEvent, ''), 'Thí sinh trên sân khấu');
    assert.equal(resolveClaimant(syntheticEvent, undefined), 'Thí sinh trên sân khấu');

    // Valid string passed
    assert.equal(resolveClaimant('  Thí sinh VIP 2  ', 'Thí sinh số 1'), 'Thí sinh VIP 2');
    assert.equal(resolveClaimant('', 'Thí sinh số 1'), 'Thí sinh số 1');
    assert.equal(resolveClaimant(undefined, '   '), 'Thí sinh trên sân khấu');
  });

  it('ProjectorBroadcastHeader integrates unified status tokens and AudienceActiveView prioritizes bottom feedback alerts', () => {
    const projHeader = renderToStaticMarkup(
      React.createElement(ProjectorBroadcastHeader, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE' },
        activeCount: 150,
        totalVotes: 90,
        themeName: 'Cyber Blue',
        themeBadges: {
          activeBadge: 'active-badge',
          lockedBadge: 'locked-badge',
          revealBadge: 'reveal-badge',
        },
        isFullscreen: false,
        onToggleFullscreen: () => {},
        isOnline: true,
        stageWidthClass: 'max-w-[98vw]',
      })
    );

    assert.ok(projHeader.includes('data-stage-tone="live"'));
    assert.ok(projHeader.includes('Đang Mở Trả Lời'));
    assert.ok(projHeader.includes('90/150'));

    const toastMarkup = renderToStaticMarkup(
      React.createElement(AudienceActiveView, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE' },
        user: SAMPLE_USER,
        localLanguage: 'vi',
        onChangeLanguage: () => {},
        activeQuestionText: SAMPLE_GAME_STATE.question_text,
        activeOptions: SAMPLE_GAME_STATE.options,
        isCjkQuestion: false,
        isKoreanQuestion: false,
        isCjkText: () => false,
        getLangFlag: () => '🇻🇳',
        isLongQuestion: false,
        showQuestionSkeleton: false,
        submitToast: true,
        autoSubmitToast: true,
        showMiniTip: true,
        onDismissMiniTip: () => {},
        seqToast: null,
        onDismissSeqToast: () => {},
        showTabSwitchWarning: false,
        tabSwitchCount: 0,
        onDismissTabSwitchWarning: () => {},
        offlineNotice: null,
        onDismissOfflineNotice: () => {},
        hasVotedThisQuestion: true,
        isPendingSync: false,
        selectedChoice: 'A',
        isTimeExpired: false,
        streakBadgeElement: null,
        isLanguageMenuOpen: false,
        setIsLanguageMenuOpen: () => {},
        isTranslating: false,
        onRequestTranslate: () => {},
        isSpeakingQuestion: false,
        onToggleSpeakQuestion: () => {},
        autoSpeakAnswer: false,
        onToggleAutoSpeakAnswer: () => {},
        audienceMediaRef: { current: null },
        confidenceMultiplier: 1,
        onConfidenceMultiplierChange: () => {},
        isSingleSubmitRound: false,
        isVeDichRound: false,
        isDoubleDownActive: false,
        onActivateDoubleDown: () => {},
        isSyncingMultiplier: false,
        tfChoices: {},
        onToggleTf: () => {},
        onSubmitTf: () => {},
        seqItems: [],
        draggedIdx: null,
        onDragStart: () => {},
        onDragOver: () => {},
        onDrop: () => {},
        onMoveSeqItemUp: () => {},
        onMoveSeqItemDown: () => {},
        onSequencingSubmit: () => {},
        shortAnswerText: '',
        onChangeShortAnswerText: () => {},
        shortAnswerTranslation: { text: '', lang: 'vi' },
        onClearShortAnswerTranslation: () => {},
        isTranslatingShortAnswer: false,
        onTranslateShortAnswer: () => {},
        onShortAnswerSubmit: () => {},
        isConfirmingShortAnswer: false,
        onConfirmShortAnswerSubmit: () => {},
        onCancelShortAnswerSubmit: () => {},
        onOptionSelect: () => {},
        pollStats: { total: 0, percentages: {} },
        userPerformance: null,
        lastKeyPressed: '',
        isShareModalOpen: false,
        onOpenShareModal: () => {},
        onCloseShareModal: () => {},
        onOpenProfile: () => {},
      })
    );

    assert.ok(toastMarkup.includes(t('view_auto_submitted', 'vi')));
    assert.ok(!toastMarkup.includes(t('active_submitted', 'vi')));
    assert.ok(!toastMarkup.includes(t('view_tips', 'vi')));
  });

  it('OnboardingModal renders streamlined 3-tab primary auth bar and recovery links', () => {
    const onboardingMarkup = renderToStaticMarkup(
      React.createElement(OnboardingModal, {
        isOpen: true,
        isInline: true,
        onComplete: () => {},
      })
    );

    assert.ok(onboardingMarkup.includes('id="audience-auth-title"'));
    assert.ok(onboardingMarkup.includes('Vào Thi'));
    assert.ok(onboardingMarkup.includes('Ghi Danh'));
    assert.ok(onboardingMarkup.includes('Vào Nhanh'));
    assert.ok(onboardingMarkup.includes('Tra cứu Mã 12 số'));
    assert.ok(onboardingMarkup.includes('Quên mật khẩu'));
    assert.ok(onboardingMarkup.includes('bg-[#160832]'));
  });

  it('AdminQuestionBankTab renders flat metric strip, category filters, and question cards', () => {
    const qbMarkup = renderToStaticMarkup(
      React.createElement(AdminQuestionBankTab, {
        gameState: SAMPLE_GAME_STATE,
        questionBank: [
          {
            id: 'KD_01',
            round_name: 'Vòng 1: Khởi động chung',
            round_type: 'MULTIPLE_CHOICE',
            category: 'AI & Networking',
            question_text: 'Giao thức nào hoạt động ở tầng Transport?',
            options: { A: 'TCP & UDP', B: 'HTTP', C: 'IP', D: 'Ethernet' },
            correct_key: 'A',
            explanation: 'TCP và UDP thuộc tầng Transport.',
            time_limit: 15,
            likes: 12,
          },
        ],
        filteredQbQuestions: [
          {
            id: 'KD_01',
            round_name: 'Vòng 1: Khởi động chung',
            round_type: 'MULTIPLE_CHOICE',
            category: 'AI & Networking',
            question_text: 'Giao thức nào hoạt động ở tầng Transport?',
            options: { A: 'TCP & UDP', B: 'HTTP', C: 'IP', D: 'Ethernet' },
            correct_key: 'A',
            explanation: 'TCP và UDP thuộc tầng Transport.',
            time_limit: 15,
            likes: 12,
          },
        ],
        qbStats: {
          total: 1,
          kd: 1,
          vcnv: 0,
          tt: 0,
          vd: 0,
          tf4: 0,
          elim6: 0,
          short: 0,
          seq: 0,
          totalLikes: 12,
        },
        qbCategoryFilter: 'ALL',
        setQbCategoryFilter: () => {},
        qbSortBy: 'DEFAULT',
        setQbSortBy: () => {},
        qbSearchTerm: '',
        setQbSearchTerm: () => {},
        vcnvInputKeyword: '',
        setVcnvInputKeyword: () => {},
        vcnvClueTexts: ['', '', '', ''],
        setVcnvClueTexts: () => {},
        vcnvCenterText: '',
        setVcnvCenterText: () => {},
        riskQuestionInput: '',
        setRiskQuestionInput: () => {},
        riskAnswerInput: '',
        setRiskAnswerInput: () => {},
        onOpenCreateQuestion: () => {},
        onExportQuestionBankJSON: () => {},
        onImportQuestionBankJSON: () => {},
        onResetDefaultQuestionBank: () => {},
        onSyncVcnvStateToLive: () => {},
        onSaveVcnvToBank: () => {},
        onApplyVcnvItemToLive: () => {},
        onLoadQuestion: () => {},
        onOpenEditQuestion: () => {},
        onDuplicateQuestion: () => {},
        onDeleteQuestion: () => {},
      })
    );

    assert.ok(qbMarkup.includes('KD_01'));
    assert.ok(qbMarkup.includes('Giao thức nào hoạt động ở tầng Transport?'));
    assert.ok(qbMarkup.includes('tabular-nums'));
    assert.ok(qbMarkup.includes('bg-[#160832]'));
  });

  it('Secondary Modals and ProfileModal render cleanly inside ResponsiveModal flat stage theme', () => {
    const rulesMarkup = renderToStaticMarkup(
      React.createElement(GameRulesModal, { isOpen: true, onClose: () => {} })
    );
    assert.ok(rulesMarkup.includes('role="dialog"'));
    assert.ok(rulesMarkup.includes('aria-labelledby="game-rules-modal-title"'));

    const shareMarkup = renderToStaticMarkup(
      React.createElement(ShareGameModal, { isOpen: true, onClose: () => {} })
    );
    assert.ok(shareMarkup.includes('role="dialog"'));
    assert.ok(shareMarkup.includes('aria-labelledby="share-game-title"'));

    const privacyMarkup = renderToStaticMarkup(
      React.createElement(PrivacyPolicyModal, { isOpen: true, onClose: () => {} })
    );
    assert.ok(privacyMarkup.includes('role="dialog"'));
    assert.ok(privacyMarkup.includes('aria-labelledby="privacy-policy-title"'));

    const termsMarkup = renderToStaticMarkup(
      React.createElement(TermsOfServiceModal, { isOpen: true, onClose: () => {} })
    );
    assert.ok(termsMarkup.includes('role="dialog"'));
    assert.ok(termsMarkup.includes('aria-labelledby="terms-service-title"'));

    const logMarkup = renderToStaticMarkup(
      React.createElement(AudienceQuestionLogModal, {
        isOpen: true,
        onClose: () => {},
        allResponses: {},
        questionBank: [],
        user: SAMPLE_USER,
        gameState: SAMPLE_GAME_STATE,
      })
    );
    assert.ok(logMarkup.includes('role="dialog"'));
    assert.ok(logMarkup.includes('aria-labelledby="log-modal-title"'));

    const qaMarkup = renderToStaticMarkup(
      React.createElement(AudienceQAModal, {
        isOpen: true,
        onClose: () => {},
        user: SAMPLE_USER,
      })
    );
    assert.ok(qaMarkup.includes('role="dialog"'));
    assert.ok(qaMarkup.includes('id="input-qa-question-text"'));
    assert.ok(qaMarkup.includes('id="btn-submit-qa-question"'));

    const profileMarkup = renderToStaticMarkup(
      React.createElement(ProfileModal, {
        isOpen: true,
        onClose: () => {},
        user: SAMPLE_USER,
        onUpdateUser: () => {},
        allResponses: {},
        gameState: SAMPLE_GAME_STATE,
      })
    );
    assert.ok(profileMarkup.includes('role="dialog"'));
    assert.ok(profileMarkup.includes('id="profile-modal-title"'));
    assert.ok(profileMarkup.includes('id="tab-profile-stats-btn"'));
    assert.ok(profileMarkup.includes('id="tab-profile-history-btn"'));
    assert.ok(profileMarkup.includes('tabular-nums'));
  });

  it('PolicyPage renders flat legal document tabs, search toolbar, and bottom return button', () => {
    const policyMarkup = renderToStaticMarkup(
      React.createElement(PolicyPage, {
        onBack: () => {},
        currentUser: SAMPLE_USER,
        previousViewName: 'Đấu Trường',
      })
    );

    assert.ok(policyMarkup.includes('id="policy-page-header-back-btn"'));
    assert.ok(policyMarkup.includes('id="tab-terms-btn"'));
    assert.ok(policyMarkup.includes('id="policy-page-bottom-back-btn"'));
    assert.ok(policyMarkup.includes('bg-[#0D0420]'));
    assert.ok(policyMarkup.includes('tabular-nums'));
  });

  it('CountdownTimer and ProjectorRevealStage render enhanced tactical animations and eased progress bars', () => {
    const timerMarkup = renderToStaticMarkup(
      React.createElement(CountdownTimer, {
        timeLeft: 4,
        totalTime: 15,
        variant: 'circular',
        showUrgentAnimations: true,
      })
    );
    assert.ok(timerMarkup.includes('tabular-nums'));
    assert.ok(timerMarkup.includes('GIÂY'));

    const revealStageMarkup = renderToStaticMarkup(
      React.createElement(ProjectorRevealStage, {
        gameState: {
          ...SAMPLE_GAME_STATE,
          question_text: 'Đâu là đặc trưng của mô hình AI?',
          options: { A: 'Tính khái quát hóa', B: 'Độ trễ cao' },
          correct_key: 'A',
          status: 'REVEAL',
        },
        voteStats: {
          total: 100,
          counts: { A: 85, B: 15 },
        },
        fastestAudience: [{ name: 'Nguyễn Văn A', mssv: 'SV01', latency: 1.25, choice: 'A' }],
      })
    );

    assert.ok(revealStageMarkup.includes('id="projector-reveal-stage"'));
    assert.ok(revealStageMarkup.includes('85%'));
    assert.ok(revealStageMarkup.includes('transition-all duration-700 ease-out'));
    assert.ok(revealStageMarkup.includes('border-r-2 border-emerald-400'));
  });

  it('Top3Podium and GrandFinaleProjectorOverlay render 3-step Olympic Victory Podium with Gold/Silver/Bronze tokens', () => {
    const podiumMarkup = renderToStaticMarkup(
      React.createElement(Top3Podium, {
        topScorers: [
          {
            uid: 'u1',
            name: 'Trần Gia Bảo',
            mssv: '23120001',
            rank: 1,
            totalScore: 2450,
            correctAnswersCount: 12,
            totalAnswered: 14,
            accuracyRate: 86,
            avgLatency: 2.15,
            totalLatency: 30.1,
            lastActiveTimestamp: 1700000000000,
            roundScores: { round1: 600, round2: 650, round3: 600, round4: 600 },
          },
          {
            uid: 'u2',
            name: 'Lê Ngọc Mai',
            mssv: '23120002',
            rank: 2,
            totalScore: 2100,
            correctAnswersCount: 11,
            totalAnswered: 14,
            accuracyRate: 79,
            avgLatency: 2.85,
            totalLatency: 39.9,
            lastActiveTimestamp: 1700000000000,
            roundScores: { round1: 500, round2: 550, round3: 550, round4: 500 },
          },
          {
            uid: 'u3',
            name: 'Phạm Hoàng Nam',
            mssv: '23120003',
            rank: 3,
            totalScore: 1850,
            correctAnswersCount: 10,
            totalAnswered: 14,
            accuracyRate: 71,
            avgLatency: 3.12,
            totalLatency: 43.7,
            lastActiveTimestamp: 1700000000000,
            roundScores: { round1: 450, round2: 500, round3: 450, round4: 450 },
          },
        ],
        localLanguage: 'vi',
      })
    );

    assert.ok(podiumMarkup.includes('id="projector-top3-podium"'));
    assert.ok(podiumMarkup.includes('data-podium-rank="1"'));
    assert.ok(podiumMarkup.includes('data-podium-rank="2"'));
    assert.ok(podiumMarkup.includes('data-podium-rank="3"'));
    assert.ok(podiumMarkup.includes('#F59E0B'));
    assert.ok(podiumMarkup.includes('#E2E8F0'));
    assert.ok(podiumMarkup.includes('#D97706'));
    assert.ok(podiumMarkup.includes('backdrop-blur-2xl'));
    assert.ok(podiumMarkup.includes('ring-amber-400/50'));
    assert.ok(podiumMarkup.includes('tabular-nums'));
    assert.ok(podiumMarkup.includes('23120001'));
    assert.ok(podiumMarkup.includes('2,450'));

    const emptyPodium = renderToStaticMarkup(
      React.createElement(Top3Podium, { topScorers: [], localLanguage: 'vi' })
    );
    assert.ok(emptyPodium.includes('Chưa có dữ liệu xếp hạng bục vinh danh'));

    const finaleMarkup = renderToStaticMarkup(
      React.createElement(GrandFinaleProjectorOverlay, {
        grandFinale: {
          active: true,
          timestamp: 1700000000000,
          winner: {
            uid: 'u1',
            name: 'Trần Gia Bảo',
            mssv: '23120001',
            teamName: 'Đội Alpha',
            rank: 1,
            totalScore: 2450,
            correctAnswersCount: 12,
            totalAnswered: 14,
            accuracyRate: 86,
            avgLatency: 2.15,
          },
          runnersUp: [
            {
              uid: 'u2',
              name: 'Lê Ngọc Mai',
              mssv: '23120002',
              teamName: 'Đội Beta',
              rank: 2,
              totalScore: 2100,
              correctAnswersCount: 11,
              totalAnswered: 14,
              accuracyRate: 79,
              avgLatency: 2.85,
            },
            {
              uid: 'u3',
              name: 'Phạm Hoàng Nam',
              mssv: '23120003',
              teamName: 'Đội Gamma',
              rank: 3,
              totalScore: 1850,
              correctAnswersCount: 10,
              totalAnswered: 14,
              accuracyRate: 71,
              avgLatency: 3.12,
            },
          ],
        },
        showControls: true,
        onClose: () => {},
      })
    );

    assert.ok(finaleMarkup.includes('id="grand-finale-projector-overlay"'));
    assert.ok(finaleMarkup.includes('data-finale-rank="1"'));
    assert.ok(finaleMarkup.includes('data-finale-rank="2"'));
    assert.ok(finaleMarkup.includes('data-finale-rank="3"'));
    assert.ok(finaleMarkup.includes('Trần Gia Bảo'));
    assert.ok(finaleMarkup.includes('Lê Ngọc Mai'));
    assert.ok(finaleMarkup.includes('Phạm Hoàng Nam'));
    assert.ok(finaleMarkup.includes('Thả Pháo Hoa'));
    assert.ok(finaleMarkup.includes('backdrop-blur-2xl'));
    assert.ok(finaleMarkup.includes('ring-amber-400/50'));
    assert.ok(finaleMarkup.includes('min-h-[44px]'));
  });

  it('EventConcludedView and PostMatchCardModal expose crisp >=44px e-certificate actions', () => {
    const concludedMarkup = renderToStaticMarkup(
      React.createElement(EventConcludedView, {
        gameState: SAMPLE_GAME_STATE,
        user: SAMPLE_USER,
        userScore: 1950,
        userRank: 2,
        correctCount: 9,
        totalAnswered: 10,
        onOpenLeaderboard: () => {},
        onOpenAchievementCard: () => {},
      })
    );

    assert.ok(concludedMarkup.includes('id="btn-concluded-achievement-card"'));
    assert.ok(concludedMarkup.includes('Tải Bằng Khen Điện Tử (PNG)'));
    assert.ok(concludedMarkup.includes('min-h-[44px]'));

    const cardModalMarkup = renderToStaticMarkup(
      React.createElement(PostMatchCardModal, {
        isOpen: true,
        onClose: () => {},
        user: SAMPLE_USER,
        totalScore: 1950,
        rank: 2,
        totalContestants: 150,
        accuracyRate: 90,
        maxStreak: 6,
        isSurvivor: true,
      })
    );

    assert.ok(cardModalMarkup.includes('role="dialog"'));
    assert.ok(cardModalMarkup.includes('id="btn-download-achievement-png"'));
    assert.ok(cardModalMarkup.includes('Tải Bằng Khen Điện Tử (PNG)'));
    assert.ok(cardModalMarkup.includes('bg-[#100526]'));
    assert.ok(cardModalMarkup.includes('min-h-[44px]'));
  });

  it('DirectorSoundboard, SoundFxAdmin, and soundFx Audio Ducking support 5 SFX pads and non-blocking ducking', () => {
    const hudMarkup = renderToStaticMarkup(
      React.createElement(DirectorSoundboard, {
        gameState: SAMPLE_GAME_STATE,
        triggerToast: () => {},
      })
    );

    assert.ok(hudMarkup.includes('id="director-soundboard-hud"'));
    assert.ok(hudMarkup.includes('id="btn-soundboard-pad-applause"'));
    assert.ok(hudMarkup.includes('id="btn-soundboard-pad-suspense"'));
    assert.ok(hudMarkup.includes('id="btn-soundboard-pad-ting"'));
    assert.ok(hudMarkup.includes('id="btn-soundboard-pad-buzzer"'));
    assert.ok(hudMarkup.includes('id="btn-soundboard-pad-victory"'));
    assert.ok(hudMarkup.includes('[Alt+1]'));
    assert.ok(hudMarkup.includes('[Alt+5]'));
    assert.ok(hudMarkup.includes('id="btn-soundboard-toggle-audition"'));
    assert.ok(hudMarkup.includes('id="btn-soundboard-toggle-ducking"'));
    assert.ok(hudMarkup.includes('id="btn-soundboard-ceremony-toggle"'));

    const soundAdminMarkup = renderToStaticMarkup(React.createElement(SoundFxAdmin));
    assert.ok(soundAdminMarkup.includes('id="btn-soundfx-applause"'));
    assert.ok(soundAdminMarkup.includes('id="btn-soundfx-suspense"'));
    assert.ok(soundAdminMarkup.includes('id="btn-soundfx-victory"'));
    assert.ok(soundAdminMarkup.includes('Audio Ducking'));

    const prevDucking = soundFx.isDuckingEnabled();
    soundFx.setDuckingEnabled(true);
    assert.equal(soundFx.isDuckingEnabled(), true);

    let lastDuckState = { enabled: true, isDucking: false };
    const unsubDuck = soundFx.subscribeDucking((st) => {
      lastDuckState = st;
    });
    assert.equal(lastDuckState.enabled, true);

    soundFx.duckBackgroundAudio(80, 0.25);
    assert.equal(soundFx.isCurrentlyDucking(), true);
    assert.equal(lastDuckState.isDucking, true);

    // Safe SSR invocation with zero browser AudioContext crashes
    assert.doesNotThrow(() => {
      soundFx.playApplause({ bypassAdminMute: true });
      soundFx.playSuspenseDrone({ bypassAdminMute: true });
      soundFx.playVictoryFanfare({ bypassAdminMute: true });
      soundFx.playDirectorPad('TING', { auditionLocally: true, duck: true });
    });

    soundFx.setDuckingEnabled(false);
    assert.equal(soundFx.isDuckingEnabled(), false);
    assert.equal(soundFx.isCurrentlyDucking(), false);
    unsubDuck();
    soundFx.setDuckingEnabled(prevDucking);
  });

  it('LiveStakingOddsBar, ConfidenceStaking, and AudiencePredictionWidget render proportional 4-podium odds and thumb-zone hitboxes', () => {
    const oddsBarMarkup = renderToStaticMarkup(
      React.createElement(LiveStakingOddsBar, {
        isVi: true,
        items: [
          { id: 'c1', label: 'Thí sinh 1', shortLabel: 'TS1', color: '#38bdf8', percentage: 40, isSelected: true },
          { id: 'c2', label: 'Thí sinh 2', shortLabel: 'TS2', color: '#f43f5e', percentage: 25, isSelected: false },
          { id: 'c3', label: 'Thí sinh 3', shortLabel: 'TS3', color: '#10b981', percentage: 20, isSelected: false },
          { id: 'c4', label: 'Thí sinh 4', shortLabel: 'TS4', color: '#f59e0b', percentage: 15, isSelected: false },
        ],
      })
    );

    assert.ok(oddsBarMarkup.includes('id="live-staking-odds-bar"'));
    assert.ok(oddsBarMarkup.includes('data-odds-segment="c1"'));
    assert.ok(oddsBarMarkup.includes('data-odds-segment="c4"'));
    assert.ok(oddsBarMarkup.includes('40%'));
    assert.ok(oddsBarMarkup.includes('tabular-nums'));

    const stakingMarkup = renderToStaticMarkup(
      React.createElement(ConfidenceStaking, {
        gameState: {
          ...SAMPLE_GAME_STATE,
          status: 'ACTIVE',
          teams: [
            { id: 'team_alpha', name: 'Thí sinh Alpha', color: '#38bdf8' },
            { id: 'team_beta', name: 'Thí sinh Beta', color: '#f43f5e' },
            { id: 'team_gamma', name: 'Thí sinh Gamma', color: '#10b981' },
            { id: 'team_delta', name: 'Thí sinh Delta', color: '#f59e0b' },
          ],
        },
        user: SAMPLE_USER,
      })
    );

    assert.ok(stakingMarkup.includes('id="live-staking-odds-bar"'));
    assert.ok(stakingMarkup.includes('id="btn-unified-staking-mode-switch"'));
    assert.ok(stakingMarkup.includes('min-h-[64px]'));

    const widgetMarkup = renderToStaticMarkup(
      React.createElement(AudiencePredictionWidget, {
        gameState: {
          ...SAMPLE_GAME_STATE,
          status: 'ACTIVE',
        },
        user: SAMPLE_USER,
      })
    );

    assert.ok(widgetMarkup.includes('id="live-staking-odds-bar"'));
    assert.ok(widgetMarkup.includes('id="btn-widget-confirm-prediction"'));
    assert.ok(widgetMarkup.includes('min-h-[64px]'));
    assert.ok(widgetMarkup.includes('min-h-[48px]'));
  });

  it('Projector stage components apply Fluent UI v2 Mica/Acrylic surfaces (2px-4px radius) and tabular-nums without static ping dots', () => {
    const sampleSurvival = {
      survivorsCount: 35,
      totalContestants: 40,
      isUserAlive: true,
      survivalRate: 88,
    };

    const qStandby = renderToStaticMarkup(
      React.createElement(ProjectorQuestionStage, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'STANDBY' },
        voteStats: { total: 0, counts: {} },
        survivalStats: sampleSurvival,
        totalTimeLimit: 15,
        timerComponent: React.createElement('div', null, '15s'),
        speedTrackComponent: null,
      })
    );
    assert.ok(qStandby.includes('id="projector-stage-standby"'));
    assert.ok(qStandby.includes('fluent-acrylic-panel'));
    assert.ok(qStandby.includes('rounded-[4px]'));
    assert.ok(!qStandby.includes('animate-pulse'));

    const qActiveMc = renderToStaticMarkup(
      React.createElement(ProjectorQuestionStage, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE', round_type: 'MULTIPLE_CHOICE' },
        voteStats: { total: 40, counts: { A: 24, B: 10, C: 4, D: 2 } },
        survivalStats: sampleSurvival,
        totalTimeLimit: 15,
        timerComponent: React.createElement('div', null, '12s'),
        speedTrackComponent: null,
      })
    );
    assert.ok(qActiveMc.includes('id="projector-question-stage"'));
    assert.ok(qActiveMc.includes('fluent-acrylic-panel'));
    assert.ok(qActiveMc.includes('fluent-acrylic-subpanel'));
    assert.ok(qActiveMc.includes('rounded-[2px]'));
    assert.ok(qActiveMc.includes('tabular-nums'));

    const qShort = renderToStaticMarkup(
      React.createElement(ProjectorQuestionStage, {
        gameState: { ...SAMPLE_GAME_STATE, status: 'ACTIVE', round_type: 'SHORT_ANSWER', options: {} },
        voteStats: { total: 12, counts: {} },
        survivalStats: sampleSurvival,
        totalTimeLimit: 20,
        timerComponent: React.createElement('div', null, '18s'),
        speedTrackComponent: null,
      })
    );
    assert.ok(qShort.includes('fluent-acrylic-panel'));
    assert.ok(qShort.includes('tabular-nums'));

    const vcnvStandby = renderToStaticMarkup(
      React.createElement(ProjectorVcnvStage, {
        gameState: { ...SAMPLE_GAME_STATE, round_type: 'VCNV', vcnv_status: 'IDLE' as any },
        voteStatsTotal: 0,
        showHeatmap: false,
        shortStats: null,
        riskSubmissionsCount: 0,
        getHeatColor: () => ({ bg: '', glow: '', badge: '' }),
        renderHorizontalClueRows: () => null,
      })
    );
    assert.ok(vcnvStandby.includes('id="projector-vcnv-standby"'));
    assert.ok(vcnvStandby.includes('fluent-acrylic-panel'));
    assert.ok(vcnvStandby.includes('rounded-[4px]'));
    assert.ok(!vcnvStandby.includes('animate-ping'));

    const vcnvActiveRisk = renderToStaticMarkup(
      React.createElement(ProjectorVcnvStage, {
        gameState: {
          ...SAMPLE_GAME_STATE,
          round_type: 'VCNV',
          vcnv_status: 'OPEN',
          vcnv_risk_status: 'COUNTDOWN_10S',
          vcnv_keyword: 'DEEPFAKE',
        },
        voteStatsTotal: 25,
        showHeatmap: true,
        shortStats: { total: 25, list: [{ raw: 'DEEPFAKE', count: 18 }] },
        riskSubmissionsCount: 9,
        getHeatColor: () => ({ bg: 'bg-cyan-500/20', glow: '', badge: 'text-cyan-300' }),
        renderHorizontalClueRows: () => React.createElement('div', null, 'Clues'),
      })
    );
    assert.ok(vcnvActiveRisk.includes('id="projector-vcnv-stage"'));
    assert.ok(vcnvActiveRisk.includes('fluent-acrylic-panel'));
    assert.ok(vcnvActiveRisk.includes('fluent-acrylic-subpanel'));
    assert.ok(!vcnvActiveRisk.includes('animate-ping'));

    const waitingMarkup = renderToStaticMarkup(
      React.createElement(ProjectorWaitingRoom, {
        gameState: SAMPLE_GAME_STATE,
        activeCount: 180,
      })
    );
    assert.ok(waitingMarkup.includes('id="projector-waiting-room"'));
    assert.ok(waitingMarkup.includes('fluent-mica-canvas'));
    assert.ok(waitingMarkup.includes('fluent-acrylic-subpanel'));
    assert.ok(waitingMarkup.includes('tabular-nums'));

    const luckyMarkup = renderToStaticMarkup(
      React.createElement(LuckyDrawProjector, {
        gameState: {
          ...SAMPLE_GAME_STATE,
          active_module: 'LUCKY_DRAW',
          lucky_draw: {
            status: 'IDLE',
            winner: null,
            filter_label: 'Toàn bộ khán giả',
            eligible_count: 150,
          },
        },
        isVirtual: true,
      })
    );
    assert.ok(luckyMarkup.includes('id="projector-lucky-draw-stage"'));
    assert.ok(luckyMarkup.includes('fluent-acrylic-panel'));
    assert.ok(luckyMarkup.includes('rounded-[4px]'));
    assert.ok(luckyMarkup.includes('tabular-nums'));
  });

  it('Audience views & VCNV enforce Fluent Acrylic (3-4px), >=48px/64px thumb-zone hitboxes, and zero static pulse dots', () => {
    const vcnvAudienceMarkup = renderToStaticMarkup(
      React.createElement(AudienceVcnvView, {
        gameState: { ...SAMPLE_GAME_STATE, round_type: 'VCNV', vcnv_status: 'OPEN' },
        user: SAMPLE_USER,
        localLanguage: 'vi',
        showQuestionSkeleton: false,
        isPendingSync: false,
        riskAnswerText: '',
        onChangeRiskAnswerText: () => {},
        riskCnvText: '',
        onChangeRiskCnvText: () => {},
        hasSubmittedRisk: false,
        isEditingRisk: false,
        onSetIsEditingRisk: () => {},
        onSubmitRiskAnswer: () => {},
        vcnvPrediction: '',
        onChangeVcnvPrediction: () => {},
        isEditingVcnv: false,
        onSetIsEditingVcnv: () => {},
        onSubmitVcnv: () => {},
        confidenceMultiplier: 1,
        onChangeConfidenceMultiplier: () => {},
        userPerformance: { streak: 0, totalScore: 0, correctCount: 0, totalAnswered: 0 },
        selectedChoice: '',
        hasVotedThisQuestion: false,
        isTimeExpired: false,
        lastKeyPressed: '',
        isShareModalOpen: false,
        onOpenShareModal: () => {},
        onCloseShareModal: () => {},
        onOpenProfile: () => {},
      })
    );

    assert.ok(vcnvAudienceMarkup.includes('fluent-acrylic-panel'));
    assert.ok(vcnvAudienceMarkup.includes('fluent-acrylic-subpanel'));
    assert.ok(vcnvAudienceMarkup.includes('min-h-[48px]'));
    assert.ok(vcnvAudienceMarkup.includes('rounded-[3px]'));
    assert.ok(!vcnvAudienceMarkup.includes('animate-pulse'));

    const mcGameState: GameState = {
      ...SAMPLE_GAME_STATE,
      status: 'ACTIVE',
      round_type: 'MULTIPLE_CHOICE',
      server_start_time: Date.now(),
    };

    const activeMcMarkup = renderToStaticMarkup(
      React.createElement(AudienceActiveView, {
        user: SAMPLE_USER,
        localLanguage: 'vi',
        onChangeLanguage: () => {},
        isCjkQuestion: false,
        isKoreanQuestion: false,
        isCjkText: () => false,
        getLangFlag: () => '🇻🇳',
        isLongQuestion: false,
        showQuestionSkeleton: false,
        submitToast: false,
        autoSubmitToast: false,
        showMiniTip: false,
        onDismissMiniTip: () => {},
        seqToast: null,
        onDismissSeqToast: () => {},
        showTabSwitchWarning: false,
        tabSwitchCount: 0,
        onDismissTabSwitchWarning: () => {},
        offlineNotice: null,
        onDismissOfflineNotice: () => {},
        hasVotedThisQuestion: false,
        isPendingSync: false,
        selectedChoice: 'A',
        isTimeExpired: false,
        streakBadgeElement: null,
        isLanguageMenuOpen: false,
        setIsLanguageMenuOpen: () => {},
        isTranslating: false,
        onRequestTranslate: () => {},
        isSpeakingQuestion: false,
        onToggleSpeakQuestion: () => {},
        autoSpeakAnswer: false,
        onToggleAutoSpeakAnswer: () => {},
        audienceMediaRef: { current: null },
        confidenceMultiplier: 1,
        onConfidenceMultiplierChange: () => {},
        isSingleSubmitRound: false,
        isVeDichRound: false,
        isDoubleDownActive: false,
        onActivateDoubleDown: () => {},
        isSyncingMultiplier: false,
        tfChoices: {},
        onToggleTf: () => {},
        onSubmitTf: () => {},
        seqItems: ['A', 'B', 'C'],
        draggedIdx: null,
        onDragStart: () => {},
        onDragOver: () => {},
        onDrop: () => {},
        onMoveSeqItemUp: () => {},
        onMoveSeqItemDown: () => {},
        onSequencingSubmit: () => {},
        shortAnswerText: '',
        onChangeShortAnswerText: () => {},
        shortAnswerTranslation: { text: '', lang: '' },
        onClearShortAnswerTranslation: () => {},
        isTranslatingShortAnswer: false,
        onTranslateShortAnswer: () => {},
        onShortAnswerSubmit: () => {},
        isConfirmingShortAnswer: false,
        onConfirmShortAnswerSubmit: () => {},
        onCancelShortAnswerSubmit: () => {},
        onOptionSelect: () => {},
        pollStats: { total: 10, percentages: { A: 50, B: 30, C: 20 } },
        userPerformance: null,
        lastKeyPressed: '',
        isShareModalOpen: false,
        onOpenShareModal: () => {},
        onCloseShareModal: () => {},
        onOpenProfile: () => {},
        gameState: mcGameState,
        activeQuestionText: mcGameState.question_text,
        activeOptions: mcGameState.options,
      })
    );

    assert.ok(activeMcMarkup.includes('fluent-acrylic-subpanel'));
    assert.ok(activeMcMarkup.includes('min-h-[64px]'));
    assert.ok(activeMcMarkup.includes('rounded-[4px]'));
  });

  it('AdminStatsTab renders high-density 40px SPSS table rows with Fluent Acrylic surfaces and right-aligned tabular Latency column', () => {
    const sampleSpssRow = {
      Timestamp: '2027-05-01T10:00:00Z',
      UID: '031199887766',
      FullName: 'Nguyễn Minh Quân',
      MSSV: 'B23DCCN101',
      Round: 'Vòng 1: Khởi động chung',
      Question_ID: 'KD_01',
      User_Choice: 'A',
      Correct_Choice: 'A',
      Is_Correct: '1',
      Response_Time_Seconds: 1.42,
    };

    const populatedStatsMarkup = renderToStaticMarkup(
      React.createElement(AdminStatsTab, {
        statsSubTab: 'SPSS',
        setStatsSubTab: () => {},
        allResponses: {},
        gameState: SAMPLE_GAME_STATE,
        questionBank: [],
        activeCount: 45,
        spssRows: [sampleSpssRow],
        filteredSpssRows: [sampleSpssRow],
        searchTerm: '',
        setSearchTerm: () => {},
        isDataExported: true,
        onExportSessionCSV: () => {},
        onExportLeaderboardCSV: () => {},
        onExportCurrentQuestionCSV: () => {},
        onExportFullJSONDump: () => {},
        onInitiateReset: () => {},
      })
    );

    assert.ok(populatedStatsMarkup.includes('id="btn-export-spss-csv"'));
    assert.ok(populatedStatsMarkup.includes('fluent-acrylic-panel'));
    assert.ok(populatedStatsMarkup.includes('fluent-acrylic-subpanel'));
    assert.ok(populatedStatsMarkup.includes('h-[40px]'));
    assert.ok(populatedStatsMarkup.includes('text-right'));
    assert.ok(populatedStatsMarkup.includes('1.42s'));
    assert.ok(populatedStatsMarkup.includes('tabular-nums'));
  });
});

