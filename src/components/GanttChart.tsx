import React from 'react';
import { ComputedPlan, FamilyProfile } from '../types/consular';
import { addDays, diffDays, formatES } from '../utils/dateUtils';
import { getStageState } from '../utils/planEngine';

interface GanttChartProps {
  profile: FamilyProfile;
  plan: ComputedPlan;
  onFocusStage: (stageId: string) => void;
}

export const GanttChart: React.FC<GanttChartProps> = ({
  profile,
  plan,
  onFocusStage,
}) => {
  let minD = plan.startOverall;
  let maxD = plan.finalDate;

  plan.stages.forEach((s) => {
    if (s.start < minD) minD = s.start;
    if (s.end > maxD) maxD = s.end;
    if (s.windowEnd && s.windowEnd > maxD) maxD = s.windowEnd;
  });

  const padStart = addDays(minD, -7);
  const padEnd = addDays(maxD, 14);
  const totalSpan = Math.max(30, diffDays(padStart, padEnd));
  const pxPerDay = Math.max(3.6, Math.min(10, 900 / totalSpan));
  const canvasW = Math.max(860, Math.round(totalSpan * pxPerDay));
  const xOf = (d: Date) => Math.round(diffDays(padStart, d) * pxPerDay);

  const step = totalSpan > 240 ? 30 : 15;
  const ticks: { left: number; label: string }[] = [];
  for (let i = 0; i <= totalSpan; i += step) {
    ticks.push({
      left: i * pxPerDay,
      label: formatES(addDays(padStart, i)).slice(0, 6),
    });
  }

  const renderLaneRows = (laneKey: 'consular' | 'doc') => {
    const laneStages = plan.stages.filter((s) => s.lane === laneKey);
    return [0, 1, 2].map((rowIdx) => {
      const items = laneStages.filter((s) => s.row === rowIdx);
      if (!items.length) return null;

      return (
        <div key={rowIdx} className="relative h-9 my-1">
          {items.map((s) => {
            const st = getStageState(profile, s.id);
            const x = xOf(s.start);
            const w = Math.max(26, xOf(s.end) - x);
            const dur = diffDays(s.start, s.end);

            let winEl: React.ReactNode = null;
            if (s.windowEnd) {
              const wx1 = xOf(s.windowStart || s.end);
              const wx2 = xOf(s.windowEnd);
              winEl = (
                <div
                  className="absolute top-1.5 h-6 rounded border border-dashed border-red-600/80 dark:border-red-400/80 bg-red-500/10 text-red-700 dark:text-red-300 text-[10px] font-semibold flex items-center justify-end pr-1.5 pointer-events-none z-[1] whitespace-nowrap"
                  style={{
                    left: `${wx1}px`,
                    width: `${Math.max(12, wx2 - wx1)}px`,
                  }}
                >
                  {s.windowLabel}
                </div>
              );
            }

            return (
              <React.Fragment key={s.id}>
                {winEl}
                <button
                  type="button"
                  onClick={() => onFocusStage(s.id)}
                  title={`${s.title} (${formatES(s.start)} -> ${formatES(
                    s.end
                  )})`}
                  style={{
                    left: `${x}px`,
                    width: `${w}px`,
                    backgroundColor: s.color,
                  }}
                  className={`absolute top-1 h-[26px] rounded-md text-white text-[11px] font-semibold flex items-center px-2 whitespace-nowrap overflow-hidden text-ellipsis shadow-sm z-[3] transition-transform duration-150 hover:-translate-y-0.5 hover:brightness-110 hover:z-[6] cursor-pointer ${
                    s.locked ? 'opacity-65 gantt-locked-pattern' : ''
                  } ${
                    st.done ? 'ring-2 ring-emerald-500 ring-offset-1 dark:ring-offset-slate-900' : ''
                  }`}
                >
                  <span className="truncate">
                    {st.done ? '✓ ' : ''}
                    {s.title} {dur > 0 ? `(${dur}d)` : ''}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      );
    });
  };

  return (
    <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
      <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Línea de Tiempo Paralela (Diagrama de Gantt)
        </h2>
        <span className="text-xs font-mono-tabular font-semibold text-blue-700 dark:text-blue-300">
          {plan.totalDays} días totales
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-400 mb-3">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm bg-blue-600 inline-block" />
          Carril Consular / Registro Civil
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm bg-violet-600 inline-block" />
          Literal Española / Pasaporte
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm bg-orange-600 inline-block" />
          Vía Documental Cuba (MINJUS/MINREX)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm border border-dashed border-red-600 inline-block" />
          Ventana de Vigencia (6 meses Literal)
        </span>
      </div>

      <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-950">
        <div className="relative pb-3" style={{ width: `${canvasW}px`, minWidth: '860px' }}>
          {/* Ruler */}
          <div className="relative h-9 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-[11px] font-mono-tabular font-semibold text-slate-500 dark:text-slate-400">
            {ticks.map((tk, idx) => (
              <div
                key={idx}
                className="absolute top-0 bottom-0 border-l border-dashed border-slate-300 dark:border-slate-700 pt-2 pl-1.5 whitespace-nowrap"
                style={{ left: `${tk.left}px` }}
              >
                {tk.label}
              </div>
            ))}
          </div>

          {/* Milestones */}
          {plan.milestones.map((m, idx) => (
            <div
              key={`${m.label}-${idx}`}
              className="absolute top-9 bottom-0 w-0.5 z-[4] pointer-events-none"
              style={{ left: `${xOf(m.date)}px`, backgroundColor: m.color }}
            >
              <div
                className="absolute -translate-x-1/2 text-[10px] font-bold px-1.5 py-0.5 rounded text-white whitespace-nowrap shadow-sm"
                style={{
                  backgroundColor: m.color,
                  top: `${(idx % 2) * 18 + 2}px`,
                }}
              >
                {m.label}
              </div>
            </div>
          ))}

          {/* Lane 1: Consular */}
          <div className="relative border-b border-slate-200 dark:border-slate-800 py-3 bg-blue-50/30 dark:bg-slate-900/50">
            <div className="px-3 pb-2 text-[11px] font-bold tracking-wide text-blue-800 dark:text-blue-300 sticky left-0">
              CARRIL CONSULAR / REGISTRO CIVIL / VISADOS
            </div>
            {renderLaneRows('consular')}
          </div>

          {/* Lane 2: Documental */}
          <div className="relative py-3 bg-orange-50/20 dark:bg-violet-950/15">
            <div className="px-3 pb-2 text-[11px] font-bold tracking-wide text-orange-700 dark:text-orange-300 sticky left-0">
              CARRIL DOCUMENTAL EXTERNO (CUBA MINJUS / MINREX &amp; LITERAL ESPAÑOLA)
            </div>
            {renderLaneRows('doc')}
          </div>
        </div>
      </div>
    </section>
  );
};
