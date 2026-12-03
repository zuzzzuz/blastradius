import { useEffect, useState } from 'react';
import type { ComputedBlastReport } from '../../shared/types.ts';

type ConfidenceGaugeProps = {
  report: ComputedBlastReport;
};

export function ConfidenceGauge({ report }: ConfidenceGaugeProps) {
  const [displayScore, setDisplayScore] = useState(report.confidenceScore);

  useEffect(() => {
    const start = displayScore;
    const target = report.confidenceScore;
    if (start === target) return;
    let raf = 0;
    const t0 = performance.now();
    const duration = 620;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const ease = 1 - Math.pow(1 - p, 3);
      setDisplayScore(Math.round(start + (target - start) * ease));
      if (p < 1) raf = window.requestAnimationFrame(step);
    };
    raf = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(raf);
  }, [report.confidenceScore]);

  const radius = 78;
  const circumference = Math.PI * radius;
  const progress = Math.max(0, Math.min(100, displayScore)) / 100;
  const dashOffset = circumference * (1 - progress);

  const isGo = report.verdict === 'GO FOR LAUNCH';
  const isCond = report.verdict === 'CONDITIONAL REVIEW';
  const strokeColor = isGo ? '#10b981' : isCond ? '#f59e0b' : '#f43f5e';
  const glowColor = isGo
    ? 'rgba(16, 185, 129, 0.35)'
    : isCond
      ? 'rgba(245, 158, 11, 0.35)'
      : 'rgba(244, 63, 94, 0.38)';

  return (
    <div className="rounded-2xl bg-[#0c1426]/95 border border-slate-800/90 p-3.5 shadow-xl">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
          Release Confidence
        </span>
        <span
          data-testid="verdict-badge"
          className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-wide border ${
            isGo
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
              : isCond
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/40'
          }`}
        >
          {isGo ? '🟢 GO FOR LAUNCH' : isCond ? '🟡 CONDITIONAL' : '🔴 NO-GO BLOCKED'}
        </span>
      </div>

      <div className="flex flex-col items-center pt-1 pb-2">
        <div className="relative flex flex-col items-center">
          <svg width="196" height="104" viewBox="0 0 200 106" className="overflow-visible">
            <path
              d="M 22 96 A 78 78 0 0 1 178 96"
              fill="none"
              stroke="#1e293b"
              strokeWidth="13"
              strokeLinecap="round"
            />
            <path
              d="M 22 96 A 78 78 0 0 1 178 96"
              fill="none"
              stroke={strokeColor}
              strokeWidth="13"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{
                filter: `drop-shadow(0 0 10px ${glowColor})`,
                transition: 'stroke 0.35s ease',
              }}
            />
          </svg>
          <div className="absolute bottom-1 flex items-baseline gap-1">
            <span
              data-testid="confidence-score"
              className="text-4xl font-black tabular-nums tracking-tight leading-none"
              style={{ color: strokeColor }}
            >
              {displayScore}
            </span>
            <span className="text-xs font-bold text-slate-400">/ 100</span>
          </div>
        </div>
        <span className="mt-1.5 text-[10px] font-semibold text-slate-400 text-center">
          Threshold: 85+ for {report.scenario.standard}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-800/80 text-center">
        <div className="rounded-xl bg-slate-900/80 py-1.5 px-1 border border-slate-800">
          <div
            className={`text-sm font-black tabular-nums ${
              report.criticalCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {report.criticalCount}
          </div>
          <div className="text-[9px] font-bold uppercase text-slate-400">Critical</div>
        </div>
        <div className="rounded-xl bg-slate-900/80 py-1.5 px-1 border border-slate-800">
          <div
            className={`text-sm font-black tabular-nums ${
              report.specDriftCount > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            {report.specDriftCount}
          </div>
          <div className="text-[9px] font-bold uppercase text-slate-400">Spec Drift</div>
        </div>
        <div className="rounded-xl bg-slate-900/80 py-1.5 px-1 border border-slate-800">
          <div className="text-sm font-black tabular-nums text-sky-400">
            {report.estimatedMttrSavedMin}m
          </div>
          <div className="text-[9px] font-bold uppercase text-slate-400">MTTR Saved</div>
        </div>
      </div>
    </div>
  );
}
