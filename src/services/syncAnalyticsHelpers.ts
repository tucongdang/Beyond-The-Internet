import type {
  EmergencyPoll,
  EmergencyPollHistoryItem,
  GameState,
  HourlyScanDataPoint,
  LatencyHistoryPoint,
  LatencyStats,
  QrScanEvent,
  QrScanTrendMetrics,
  UserResponse,
} from '../types';
import { calculateLeaderboard } from '../utils/leaderboardUtils';
import { getSecureRandomInt } from '../utils/cryptoUtils';

/**
 * Fast deep-equality check tailored for GameState properties.
 * Handles primitives, objects with toMillis(), arrays, and plain key-value objects.
 */
export function isStateValueEqual(a: any, b: any): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    return false;
  }
  if (typeof (a as any)?.toMillis === 'function' && typeof (b as any)?.toMillis === 'function') {
    return (a as any).toMillis() === (b as any).toMillis();
  }
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!isStateValueEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (Array.isArray(b)) return false;

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const key = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false;
    if (!isStateValueEqual(a[key], b[key])) return false;
  }
  return true;
}

const FORBIDDEN_WORDS = [
  'đụ', 'đù', 'cặc', 'lồn', 'buồi', 'đĩ', 'chó', 'điếm', 'phò', 'ngu',
  'fuck', 'shit', 'bitch', 'asshole', 'cút', 'địt', 'đéo', 'vcl', 'đm',
];

export function checkAndFilterSpamText(text: string): { isSpam: boolean; filteredText: string } {
  if (!text) return { isSpam: false, filteredText: text };
  let filteredText = text;
  let isSpam = false;

  FORBIDDEN_WORDS.forEach((word) => {
    const regex = new RegExp(word, 'gi');
    if (regex.test(filteredText)) {
      isSpam = true;
      filteredText = filteredText.replace(regex, '***');
    }
  });

  if (/(.)\1{4,}/.test(text)) {
    isSpam = true;
    filteredText = '*** SPAM ***';
  }

  return { isSpam, filteredText };
}

export function calculateLatencyStatsFromHistory(
  latencyHistory: LatencyHistoryPoint[],
  currentLatencyMs: number | null
): LatencyStats {
  const validPoints = latencyHistory.filter((p) => p.latencyMs !== null && p.status === 'ONLINE');
  const totalSamples = latencyHistory.length;

  if (validPoints.length === 0) {
    return {
      currentMs: currentLatencyMs,
      avgMs: 0,
      minMs: 0,
      maxMs: 0,
      jitterMs: 0,
      stabilityScore: 0,
      samplesCount: totalSamples,
    };
  }

  const latencies = validPoints.map((p) => p.latencyMs as number);
  const sum = latencies.reduce((a, b) => a + b, 0);
  const avgMs = Math.round(sum / latencies.length);
  const minMs = Math.min(...latencies);
  const maxMs = Math.max(...latencies);

  let jitterSum = 0;
  for (let i = 1; i < latencies.length; i++) {
    jitterSum += Math.abs(latencies[i] - latencies[i - 1]);
  }
  const jitterMs = latencies.length > 1 ? Math.round(jitterSum / (latencies.length - 1)) : 0;

  const healthySamples = validPoints.filter((p) => (p.latencyMs as number) < 500).length;
  const stabilityScore = totalSamples > 0 ? Math.round((healthySamples / totalSamples) * 1000) / 10 : 100;

  return {
    currentMs: currentLatencyMs,
    avgMs,
    minMs,
    maxMs,
    jitterMs,
    stabilityScore,
    samplesCount: totalSamples,
  };
}

export function generateSeedScanEventsData(count = 42, now = Date.now()): QrScanEvent[] {
  const today = new Date(now);
  const currentHour = today.getHours();
  const events: QrScanEvent[] = [];

  const weights = [
    0, 0, 0, 0, 0, 0, 1, 2,
    5, 12, 18, 14, 8, 6,
    10, 16, 20, 24, 18, 12,
    8, 4, 2, 1,
  ];

  const sources = ['mobile_qr', 'mobile_qr', 'audience_link', 'mobile_qr', 'admin_test'];
  const devices = ['iOS Safari', 'Android Chrome', 'Mobile Web', 'iOS Chrome'];

  let eventIdx = 0;
  const maxHour = Math.min(23, Math.max(8, currentHour));

  for (let h = 0; h <= maxHour; h++) {
    const weight = weights[h] || 1;
    const hourScans = Math.max(0, Math.round((weight / 150) * count));

    for (let s = 0; s < hourScans; s++) {
      if (eventIdx >= count) break;
      const minute = getSecureRandomInt(0, 57);
      const sec = getSecureRandomInt(0, 57);
      const eventDate = new Date(today.getFullYear(), today.getMonth(), today.getDate(), h, minute, sec);
      const timestamp = eventDate.getTime();
      if (timestamp > now) continue;

      const hoursStr = `${String(h).padStart(2, '0')}:00`;
      const dayStr = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}`;

      events.push({
        id: `seed_scan_${h}_${s}_${eventIdx}`,
        timestamp,
        timestamp_iso: eventDate.toISOString(),
        hour_key: `${dayStr} ${hoursStr}`,
        hour_number: h,
        day_str: dayStr,
        source: sources[eventIdx % sources.length],
        device_type: devices[eventIdx % devices.length],
        round_context: h >= 14 ? 'Vòng 2: Vượt Chướng Ngại Vật' : 'Vòng 1: Khởi Động Trực Tiếp',
      });
      eventIdx++;
    }
  }

  events.sort((a, b) => a.timestamp - b.timestamp);
  return events;
}

export function computeHourlyScanDataFromEvents(
  eventsList: QrScanEvent[],
  qrScanCount: number,
  timeRange: 'today' | 'last12h' | 'all' = 'today',
  now = Date.now()
): { hourlyData: HourlyScanDataPoint[]; metrics: QrScanTrendMetrics } {
  const today = new Date(now);
  const currentHour = today.getHours();

  let effectiveEvents = eventsList;
  if (effectiveEvents.length === 0 && Number(qrScanCount) > 0) {
    effectiveEvents = generateSeedScanEventsData(Number(qrScanCount) || 35, now);
  }

  const hourlyMap: Record<number, { count: number; sources: Record<string, number> }> = {};
  for (let h = 0; h < 24; h++) {
    hourlyMap[h] = { count: 0, sources: {} };
  }

  effectiveEvents.forEach((evt) => {
    const evtDate = new Date(evt.timestamp);
    if (timeRange === 'today') {
      if (
        evtDate.getDate() === today.getDate() &&
        evtDate.getMonth() === today.getMonth() &&
        evtDate.getFullYear() === today.getFullYear()
      ) {
        const h = evtDate.getHours();
        if (hourlyMap[h]) {
          hourlyMap[h].count += 1;
          const src = evt.source || 'mobile_qr';
          hourlyMap[h].sources[src] = (hourlyMap[h].sources[src] || 0) + 1;
        }
      }
    } else {
      const h = evtDate.getHours();
      if (hourlyMap[h]) {
        hourlyMap[h].count += 1;
        const src = evt.source || 'mobile_qr';
        hourlyMap[h].sources[src] = (hourlyMap[h].sources[src] || 0) + 1;
      }
    }
  });

  let peakCount = 0;
  let peakHourNum = currentHour;
  Object.entries(hourlyMap).forEach(([hStr, data]) => {
    if (data.count > peakCount) {
      peakCount = data.count;
      peakHourNum = Number(hStr);
    }
  });

  let cumulative = 0;
  const hourlyData: HourlyScanDataPoint[] = [];

  let startHour = 0;
  let endHour = 23;
  if (timeRange === 'last12h') {
    startHour = Math.max(0, currentHour - 11);
    endHour = Math.min(23, currentHour + 1);
  }

  for (let h = startHour; h <= endHour; h++) {
    const entry = hourlyMap[h] || { count: 0, sources: {} };
    cumulative += entry.count;
    const hourStr = `${String(h).padStart(2, '0')}:00`;

    hourlyData.push({
      hour: hourStr,
      displayLabel: `${hourStr}${h === currentHour ? ' (Hiện tại)' : ''}`,
      hourNumber: h,
      scans: entry.count,
      cumulativeScans: cumulative,
      isCurrentHour: h === currentHour,
      peakRatio: peakCount > 0 ? Math.round((entry.count / peakCount) * 100) : 0,
      sources: entry.sources,
    });
  }

  const totalScans = Math.max(
    effectiveEvents.length,
    hourlyData.reduce((acc, curr) => acc + curr.scans, 0),
    Number(qrScanCount) || 0
  );

  const activeHours = hourlyData.filter((d) => d.scans > 0);
  const avgPerHour = activeHours.length > 0 ? Math.round(totalScans / activeHours.length) : 0;
  const currentHourScans = hourlyMap[currentHour]?.count || 0;
  const prevHourScans = currentHour > 0 ? hourlyMap[currentHour - 1]?.count || 0 : 0;

  let velocityTrend: 'UP' | 'DOWN' | 'STABLE' = 'STABLE';
  if (currentHourScans > prevHourScans) velocityTrend = 'UP';
  else if (currentHourScans < prevHourScans) velocityTrend = 'DOWN';

  const peakHourFormatted = `${String(peakHourNum).padStart(2, '0')}:00 - ${String((peakHourNum + 1) % 24).padStart(2, '0')}:00`;

  const metrics: QrScanTrendMetrics = {
    totalScans,
    peakHour: peakHourFormatted,
    peakCount,
    avgPerHour,
    currentHourScans,
    activeHoursCount: activeHours.length,
    velocityTrend,
  };

  return { hourlyData, metrics };
}

export function computePollHistoryItemData(
  poll: EmergencyPoll,
  responses: Record<string, UserResponse>,
  roundContext: string
): EmergencyPollHistoryItem {
  const votesList = Object.values(responses);
  const totalVotes = votesList.length;

  const counts: Record<string, number> = {};
  const percentages: Record<string, number> = {};

  Object.keys(poll.options || {}).forEach((optKey) => {
    counts[optKey] = 0;
    percentages[optKey] = 0;
  });

  votesList.forEach((v) => {
    if (v.choice && counts[v.choice] !== undefined) {
      counts[v.choice] = (counts[v.choice] || 0) + 1;
    }
  });

  let highestCount = -1;
  let dominantChoice = 'NONE';
  let isTie = false;

  Object.entries(counts).forEach(([key, count]) => {
    percentages[key] = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
    if (count > highestCount) {
      highestCount = count;
      dominantChoice = key;
      isTie = false;
    } else if (count === highestCount && count > 0) {
      isTie = true;
    }
  });

  if (isTie) {
    dominantChoice = 'EQUAL';
  }

  return {
    id: poll.id,
    question: poll.question,
    type: poll.type,
    options: poll.options,
    time_limit: poll.time_limit,
    source_type: poll.source_type,
    source_name: poll.source_name,
    context_note: poll.context_note,
    correct_option: poll.correct_option,
    created_at: poll.created_at,
    completed_at: Date.now(),
    totalVotes,
    countA: counts['A'] || 0,
    countB: counts['B'] || 0,
    percentA: percentages['A'] || 0,
    percentB: percentages['B'] || 0,
    counts,
    percentages,
    dominantChoice,
    round_context: roundContext || 'Khảo sát trực tiếp',
    responses,
  };
}

export function calculateTeamScoresFromData(
  allResponses: Record<string, Record<string, UserResponse>>,
  gameState: GameState
): Record<string, { total: number; count: number; average: number }> {
  const teamScores: Record<string, { total: number; count: number; average: number }> = {};
  if (!gameState.teams || gameState.teams.length === 0) return teamScores;

  gameState.teams.forEach((team) => {
    teamScores[team.id] = { total: 0, count: 0, average: 0 };
  });

  const leaderboard = calculateLeaderboard(allResponses, undefined, gameState);

  leaderboard.forEach((player) => {
    const teamId = player.teamId;
    if (teamId && teamScores[teamId]) {
      teamScores[teamId].total += player.totalScore;
      teamScores[teamId].count += 1;
    }
  });

  Object.keys(teamScores).forEach((teamId) => {
    const ts = teamScores[teamId];
    if (ts.count > 0) {
      ts.average = Math.round(ts.total / ts.count);
    }
  });

  return teamScores;
}
