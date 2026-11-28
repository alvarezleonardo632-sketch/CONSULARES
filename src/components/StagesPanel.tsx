import React from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Lock,
} from 'lucide-react';
import { ComputedPlan, FamilyProfile } from '../types/consular';
import { diffDays, formatES, todayLocal } from '../utils/dateUtils';
import { getStageState } from '../utils/planEngine';

interface StagesPanelProps {
  profile: FamilyProfile;
  plan: ComputedPlan;
  onToggleDone: (stageId: string, checked: boolean, isLocked: boolean) => void;
  onSetRealDate: (stageId: string, val: string, isLocked: boolean) => void;
  onToggleCheck: (stageId: string, checkId: string, val: boolean) => void;
  onToggleExpand: (stageId: string) => void;
  onAttemptLockedAction: () => void;
}

export const StagesPanel: React.FC<StagesPanelProps> = ({
  profile,
  plan,
  onToggleDone,
  onSetRealDate,
  onToggleCheck,
  onToggleExpand,
  onAttemptLockedAction,
}) => {
  const today = todayLocal();

  return (
    <div className="space-y-3">
      <p className="text-xs text-slate-600 dark:text-slate-400">
        Marca cada fase como <strong className="text-slate-900 dark:text-slate-200">Completada</strong> o introduce su{' '}
        <strong className="text-slate-900 dark:text-slate-200">Fecha Real</strong> para recalcular automáticamente en cadena las fases posteriores.
      </p>

      {plan.stages.map((s) => {
        const st = getStageState(profile, s.id);
        const daysToEnd = diffDays(today, s.end);
        const countdownTxt = st.done
          ? 'Completado'
          : daysToEnd > 0
          ? `Faltan ${daysToEnd} días`
          : daysToEnd === 0
          ? 'Es hoy'
          : `Pasó hace ${Math.abs(daysToEnd)} días`;

        let vigText: string | null = null;
        let vigTone = 'text-violet-700 dark:text-violet-300';
        if (s.windowEnd) {
          const vigDaysLeft = diffDays(today, s.windowEnd);
          vigText =
            vigDaysLeft >= 0
              ? `Vigencia: ${vigDaysLeft}d restantes (hasta ${formatES(s.windowEnd)})`
              : `Caducado hace ${Math.abs(vigDaysLeft)}d`;
          if (vigDaysLeft < 0) vigTone = 'text-red-600 dark:text-red-400';
          else if (vigDaysLeft <= 30) vigTone = 'text-amber-600 dark:text-amber-400';
        }

        const checksDone = s.checks.filter((c) => st.checks[c.id]).length;
        const isExpanded = profile.expandedStages[s.id] !== false;

        return (
          <div
            key={s.id}
            id={`card-${s.id}`}
            className={`rounded-xl border p-4 transition-colors ${
              st.done
                ? 'bg-emerald-50/40 dark:bg-emerald-950/15 border-emerald-200 dark:border-emerald-900/70'
                : s.locked
                ? 'bg-slate-50 dark:bg-slate-900/60 border-red-200 dark:border-red-900/60 opacity-90'
                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-3 mb-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className={`font-semibold ${
                      s.lane === 'consular'
                        ? 'text-blue-700 dark:text-blue-300'
                        : 'text-orange-700 dark:text-orange-300'
                    }`}
                  >
                    {s.lane === 'consular' ? 'Vía Consular' : 'Vía Documental / Literal'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`inline-flex items-center gap-1 font-medium font-mono-tabular ${
                      st.done
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : daysToEnd < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {st.done ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    {countdownTxt}
                  </span>
                  {vigText && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={`font-medium font-mono-tabular ${vigTone}`}>
                        {vigText}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  {s.locked && <Lock className="w-3.5 h-3.5 text-red-600 dark:text-red-400 shrink-0" />}
                  {s.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {s.desc}
                </p>
              </div>
            </div>

            {s.locked && (
              <div className="mb-3 p-2.5 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-800 dark:text-red-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    <strong>Fase bloqueada:</strong> {s.lockReason}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onAttemptLockedAction}
                  className="px-2.5 py-1 text-xs font-semibold rounded-md bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap"
                >
                  Intentar solicitar Pasaporte
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_auto] items-center gap-3 pt-3 border-t border-dashed border-slate-200 dark:border-slate-700">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={st.done}
                  onChange={(e) =>
                    onToggleDone(s.id, e.target.checked, !!s.locked)
                  }
                  className="w-4 h-4 accent-emerald-600 cursor-pointer"
                />
                Completado
              </label>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Proyectado:{' '}
                  <strong className="font-mono-tabular text-slate-900 dark:text-slate-100">
                    {formatES(s.end)}
                  </strong>
                </span>
                <span className="text-slate-400 dark:text-slate-600">|</span>
                <label className="inline-flex items-center gap-2 text-slate-500 dark:text-slate-400">
                  <span>Fecha real:</span>
                  <input
                    type="date"
                    value={st.realDate || ''}
                    onChange={(e) =>
                      onSetRealDate(s.id, e.target.value, !!s.locked)
                    }
                    className="px-2 py-1 text-xs font-mono-tabular rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </label>
                {st.realDate && (
                  <button
                    type="button"
                    onClick={() => onSetRealDate(s.id, '', false)}
                    className="px-2 py-1 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    Limpiar
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onToggleExpand(s.id)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <span className="font-mono-tabular">
                  Checklist ({checksDone}/{s.checks.length})
                </span>
                {isExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {isExpanded && (
              <div className="mt-3 p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                {s.checks.map((c) => {
                  const ck = !!st.checks[c.id];
                  return (
                    <label
                      key={c.id}
                      className="flex items-start gap-2.5 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={ck}
                        onChange={(e) =>
                          onToggleCheck(s.id, c.id, e.target.checked)
                        }
                        className="mt-0.5 w-4 h-4 accent-emerald-600 shrink-0 cursor-pointer"
                      />
                      <span
                        className={`leading-relaxed ${
                          ck
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {c.label}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
