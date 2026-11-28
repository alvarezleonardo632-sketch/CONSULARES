import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Link2,
  Lock,
  Moon,
  Plus,
  Printer,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import { GanttChart } from './components/GanttChart';
import { ExportModal, NewProfileModal } from './components/Modals';
import { SidebarControls } from './components/SidebarControls';
import { StagesPanel } from './components/StagesPanel';
import {
  AppState,
  CalcMode,
  FamilyProfile,
  ProfileVars,
  TRAMITE_META,
  TramiteType,
} from './types/consular';
import { formatES } from './utils/dateUtils';
import {
  STORAGE_KEY,
  buildFamilyExportText,
  computePlan,
  createProfile,
  getDefaultsFor,
  getStageState,
  loadInitialState,
} from './utils/planEngine';

type SubTab = 'stages' | 'roadmap' | 'family';

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialState());
  const [subTab, setSubTab] = useState<SubTab>('stages');
  const [newProfileOpen, setNewProfileOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota exceeded or private browsing
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  const activeProfile = useMemo(
    () =>
      state.profiles.find((p) => p.id === state.activeId) || state.profiles[0],
    [state.profiles, state.activeId]
  );

  const plan = useMemo(
    () => computePlan(activeProfile, state.profiles),
    [activeProfile, state.profiles]
  );

  const updateActiveProfile = (
    updater: (prev: FamilyProfile) => FamilyProfile
  ) => {
    setState((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === activeProfile.id ? updater(p) : p
      ),
    }));
  };

  const handleTramiteChange = (type: TramiteType) => {
    const def = getDefaultsFor(type);
    updateActiveProfile((p) => ({
      ...p,
      ...def,
      tramiteType: type,
      stagesState: {},
      attemptedLockedAction: false,
    }));
  };

  const handleUpdateField = <K extends keyof FamilyProfile>(
    field: K,
    value: FamilyProfile[K]
  ) => {
    updateActiveProfile((p) => ({
      ...p,
      [field]: value,
      attemptedLockedAction:
        field === 'yaTieneLiteralPasaporte' && value
          ? false
          : p.attemptedLockedAction,
    }));
  };

  const handleUpdateVar = (key: keyof ProfileVars, val: number) => {
    updateActiveProfile((p) => ({
      ...p,
      vars: {
        ...p.vars,
        [key]: Math.max(0, Number(val) || 0),
      },
    }));
  };

  const handleSetMode = (mode: CalcMode) => {
    updateActiveProfile((p) => ({ ...p, mode }));
  };

  const handleToggleDone = (
    stageId: string,
    checked: boolean,
    isLocked: boolean
  ) => {
    if (isLocked && checked) {
      updateActiveProfile((p) => ({ ...p, attemptedLockedAction: true }));
      return;
    }
    updateActiveProfile((p) => {
      const current = getStageState(p, stageId);
      return {
        ...p,
        attemptedLockedAction:
          stageId === 's5_literal' && checked ? false : p.attemptedLockedAction,
        stagesState: {
          ...p.stagesState,
          [stageId]: { ...current, done: checked },
        },
      };
    });
  };

  const handleSetRealDate = (
    stageId: string,
    val: string,
    isLocked: boolean
  ) => {
    if (isLocked && val) {
      updateActiveProfile((p) => ({ ...p, attemptedLockedAction: true }));
      return;
    }
    updateActiveProfile((p) => {
      const current = getStageState(p, stageId);
      return {
        ...p,
        attemptedLockedAction:
          stageId === 's5_literal' && val ? false : p.attemptedLockedAction,
        stagesState: {
          ...p.stagesState,
          [stageId]: {
            ...current,
            realDate: val,
            done: val ? true : current.done,
          },
        },
      };
    });
  };

  const handleToggleCheck = (
    stageId: string,
    checkId: string,
    val: boolean
  ) => {
    updateActiveProfile((p) => {
      const current = getStageState(p, stageId);
      return {
        ...p,
        stagesState: {
          ...p.stagesState,
          [stageId]: {
            ...current,
            checks: {
              ...current.checks,
              [checkId]: val,
            },
          },
        },
      };
    });
  };

  const handleToggleExpand = (stageId: string) => {
    updateActiveProfile((p) => ({
      ...p,
      expandedStages: {
        ...p.expandedStages,
        [stageId]: p.expandedStages[stageId] === false,
      },
    }));
  };

  const handleAttemptLockedAction = () => {
    updateActiveProfile((p) => ({ ...p, attemptedLockedAction: true }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleFocusStage = (stageId: string) => {
    setSubTab('stages');
    setTimeout(() => {
      const el = document.getElementById(`card-${stageId}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  };

  const handleSelectProfile = (id: string) => {
    setState((prev) => ({ ...prev, activeId: id }));
  };

  const handleDeleteProfile = (id: string) => {
    setState((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const filtered = prev.profiles
        .filter((p) => p.id !== id)
        .map((p) =>
          p.chainedFromId === id ? { ...p, chainedFromId: '' } : p
        );
      return {
        ...prev,
        profiles: filtered,
        activeId: prev.activeId === id ? filtered[0].id : prev.activeId,
      };
    });
  };

  const handleCreateProfile = (
    nameInput: string,
    role: string,
    tramite: TramiteType
  ) => {
    const id = `p_${Date.now()}`;
    setState((prev) => {
      const label = nameInput || `Expediente ${prev.profiles.length + 1}`;
      const np = createProfile(id, label, role, tramite);
      return {
        ...prev,
        profiles: [...prev.profiles, np],
        activeId: id,
      };
    });
  };

  const handleChainFamilyMember = (
    sourceId: string,
    targetType: TramiteType
  ) => {
    const id = `p_${Date.now()}`;
    const label =
      targetType === 'vfc_rfe' ? 'Cónyuge (VFC)' : 'Hijo/a Menor (Ley 36)';
    const role = targetType === 'vfc_rfe' ? 'Cónyuge' : 'Hijo/a Menor';
    const np = createProfile(id, label, role, targetType, sourceId);
    setState((prev) => ({
      ...prev,
      profiles: [...prev.profiles, np],
      activeId: id,
    }));
  };

  const handleResetCurrent = () => {
    updateActiveProfile((p) =>
      createProfile(p.id, p.name, p.role, p.tramiteType, p.chainedFromId)
    );
  };

  const handleToggleTheme = () => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  };

  const sortedRoadmapStages = useMemo(
    () => [...plan.stages].sort((a, b) => a.end.getTime() - b.end.getTime()),
    [plan.stages]
  );

  const statusText =
    plan.statusLevel === 'ok'
      ? 'Óptimo'
      : plan.statusLevel === 'warn'
      ? 'Riesgo Caducidad'
      : 'Bloqueo / Desfase';

  const statusColor =
    plan.statusLevel === 'ok'
      ? 'text-emerald-700 dark:text-emerald-400'
      : plan.statusLevel === 'warn'
      ? 'text-amber-600 dark:text-amber-400'
      : 'text-red-600 dark:text-red-400';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar (3-zone contract) */}
      <header className="no-print bg-slate-900 dark:bg-slate-950 text-white border-b border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSubTab('stages');
            }}
            className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CronoConsulado
          </a>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-300">
            <button
              type="button"
              onClick={() => setSubTab('stages')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fases y Checklists
            </button>
            <button
              type="button"
              onClick={() => setSubTab('roadmap')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Hoja de Ruta
            </button>
            <button
              type="button"
              onClick={() => setSubTab('family')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Grupo Familiar
            </button>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Exportar
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setNewProfileOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir familiar
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Toolbar: Profiles Switcher & Utilities */}
      <div className="no-print bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
              Expedientes:
            </span>
            {state.profiles.map((prof) => {
              const pl = computePlan(prof, state.profiles);
              const active = prof.id === activeProfile.id;
              const statusLabel =
                pl.statusLevel === 'ok'
                  ? 'Sincronizado'
                  : pl.statusLevel === 'warn'
                  ? 'Riesgo'
                  : 'Bloqueo';

              return (
                <div
                  key={prof.id}
                  onClick={() => handleSelectProfile(prof.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectProfile(prof.id);
                    }
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 dark:bg-blue-600 text-white border-slate-900 dark:border-blue-600'
                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                  }`}
                >
                  {prof.chainedFromId && (
                    <Link2 className="w-3 h-3 opacity-80 shrink-0" />
                  )}
                  <span>{prof.name}</span>
                  <span
                    className={`font-normal ${
                      active
                        ? 'text-slate-300 dark:text-blue-100'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    · {TRAMITE_META[prof.tramiteType].short} · {statusLabel}
                  </span>
                  {state.profiles.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteProfile(prof.id);
                      }}
                      aria-label={`Eliminar ${prof.name}`}
                      className="ml-0.5 p-0.5 rounded hover:bg-red-500/20 hover:text-red-400 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleToggleTheme}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              {state.theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5" />
                  Modo Claro
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  Modo Oscuro
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              Exportar Resumen
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimir / PDF
            </button>
            <button
              type="button"
              onClick={handleResetCurrent}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restablecer
            </button>
          </div>
        </div>
      </div>

      {/* Main Workspace Grid */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 lg:grid-cols-[380px_1fr] gap-5 items-start print-full">
        <div className="no-print">
          <SidebarControls
            profile={activeProfile}
            allProfiles={state.profiles}
            onTramiteChange={handleTramiteChange}
            onUpdateField={handleUpdateField}
            onUpdateVar={handleUpdateVar}
            onSetMode={handleSetMode}
            onChainFamilyMember={handleChainFamilyMember}
          />
        </div>

        <section className="space-y-4 min-w-0">
          {/* Context Title */}
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                {activeProfile.name}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {TRAMITE_META[activeProfile.tramiteType].title} · Consulado de España / MINJUS · MINREX
              </p>
            </div>
          </div>

          {/* Alerts Banner */}
          <div className="space-y-2">
            {plan.alerts.map((a, idx) => {
              const cls =
                a.type === 'danger'
                  ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
                  : a.type === 'amber'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
                  : a.type === 'purple'
                  ? 'bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-900 text-violet-900 dark:text-violet-200'
                  : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-900 dark:text-emerald-200';

              const Icon =
                a.type === 'danger'
                  ? a.title.includes('Bloqueo')
                    ? Lock
                    : AlertTriangle
                  : a.type === 'amber'
                  ? AlertTriangle
                  : a.type === 'purple'
                  ? Link2
                  : CheckCircle2;

              return (
                <div
                  key={`${a.title}-${idx}`}
                  className={`flex items-start gap-2.5 p-3.5 rounded-xl border text-xs leading-relaxed ${cls}`}
                >
                  <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                  <div>
                    <strong className="font-bold">{a.title}:</strong> {a.msg}
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4-Column KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeProfile.mode === 'forward'
                  ? 'Inicio / Envío'
                  : 'Máx. Inicio'}
              </div>
              <div className="text-base font-extrabold font-mono-tabular text-slate-900 dark:text-white mt-1">
                {formatES(plan.startOverall)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {plan.parentProfile
                  ? `Tras ${plan.parentProfile.name}`
                  : 'Punto de arranque'}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Cita Presencial Principal
              </div>
              <div className="text-base font-extrabold font-mono-tabular text-slate-900 dark:text-white mt-1">
                {formatES(plan.mainCita)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {TRAMITE_META[activeProfile.tramiteType].short}
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {activeProfile.tramiteType === 'lmd'
                  ? 'Llegada Literal → Pasaporte'
                  : TRAMITE_META[activeProfile.tramiteType].finalLabel}
              </div>
              <div className="text-base font-extrabold font-mono-tabular text-violet-700 dark:text-violet-300 mt-1">
                {formatES(plan.finalDate)}
              </div>
              <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 mt-0.5">
                Total ruta: {plan.totalDays} días
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Diagnóstico y Cuello de Botella
              </div>
              <div className={`text-base font-extrabold mt-1 ${statusColor}`}>
                {statusText}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {plan.bottleneck}
              </div>
            </div>
          </div>

          {/* Two-Lane Gantt Chart */}
          <GanttChart
            profile={activeProfile}
            plan={plan}
            onFocusStage={handleFocusStage}
          />

          {/* Subtabs: Fases / Hoja de Ruta / Resumen Familiar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <div className="no-print flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3 mb-4">
              <button
                type="button"
                onClick={() => setSubTab('stages')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  subTab === 'stages'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Fases Interactivas, Fechas Reales y Checklists
              </button>
              <button
                type="button"
                onClick={() => setSubTab('roadmap')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  subTab === 'roadmap'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Hoja de Ruta Cronológica
              </button>
              <button
                type="button"
                onClick={() => setSubTab('family')}
                className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  subTab === 'family'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                Resumen Familiar y Cadenas
              </button>
            </div>

            {subTab === 'stages' && (
              <StagesPanel
                profile={activeProfile}
                plan={plan}
                onToggleDone={handleToggleDone}
                onSetRealDate={handleSetRealDate}
                onToggleCheck={handleToggleCheck}
                onToggleExpand={handleToggleExpand}
                onAttemptLockedAction={handleAttemptLockedAction}
              />
            )}

            {subTab === 'roadmap' && (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400">
                      <th className="text-left py-2.5 px-3 font-bold">
                        Fecha Hito
                      </th>
                      <th className="text-left py-2.5 px-3 font-bold">
                        Carril
                      </th>
                      <th className="text-left py-2.5 px-3 font-bold">
                        Etapa / Acción
                      </th>
                      <th className="text-left py-2.5 px-3 font-bold">
                        Estado
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedRoadmapStages.map((s) => {
                      const st = getStageState(activeProfile, s.id);
                      return (
                        <tr
                          key={s.id}
                          className="border-b border-slate-100 dark:border-slate-800/80 hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                        >
                          <td className="py-2.5 px-3 font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {formatES(s.end)}
                            {st.realDate && (
                              <span className="ml-2 text-emerald-600 dark:text-emerald-400 font-sans font-semibold">
                                · Real
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`font-semibold ${
                                s.lane === 'consular'
                                  ? 'text-blue-700 dark:text-blue-300'
                                  : 'text-orange-700 dark:text-orange-300'
                              }`}
                            >
                              {s.lane === 'consular'
                                ? 'Consular'
                                : 'Documental'}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800 dark:text-slate-200">
                            {s.title}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            {st.done ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                Completado
                              </span>
                            ) : s.locked ? (
                              <span className="text-red-600 dark:text-red-400 font-semibold">
                                Bloqueado
                              </span>
                            ) : (
                              <span className="text-slate-500 dark:text-slate-400">
                                Pendiente
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {subTab === 'family' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Comparativa simultánea del grupo familiar y seguimiento de dependencias encadenadas (<em>Titular LMD → Literal → Pasaporte</em> + <em>VFC Cónyuge</em> + <em>Ley 36 Menor</em>).
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                  {state.profiles.map((prof) => {
                    const pl = computePlan(prof, state.profiles);
                    const doneCount = pl.stages.filter(
                      (s) => getStageState(prof, s.id).done
                    ).length;
                    const stCls =
                      pl.statusLevel === 'ok'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : pl.statusLevel === 'warn'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400';
                    const stTxt =
                      pl.statusLevel === 'ok'
                        ? 'Sincronizado'
                        : pl.statusLevel === 'warn'
                        ? 'Riesgo'
                        : 'Bloqueo';

                    return (
                      <div
                        key={prof.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {prof.name}
                          </h3>
                          <span className={`text-xs font-bold ${stCls}`}>
                            {stTxt}
                          </span>
                        </div>

                        <div className="text-xs text-slate-500 dark:text-slate-400 space-y-1">
                          <div>{TRAMITE_META[prof.tramiteType].title}</div>
                          {pl.parentProfile && (
                            <div className="text-violet-700 dark:text-violet-300 font-medium flex items-center gap-1">
                              <Link2 className="w-3 h-3" />
                              Tras hito de: {pl.parentProfile.name}
                            </div>
                          )}
                        </div>

                        <div className="text-xs space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700/70 font-mono-tabular">
                          <div className="flex justify-between">
                            <span className="font-sans text-slate-500 dark:text-slate-400">
                              Inicio:
                            </span>
                            <strong className="text-slate-900 dark:text-slate-100">
                              {formatES(pl.startOverall)}
                            </strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans text-slate-500 dark:text-slate-400">
                              Cita principal:
                            </span>
                            <strong className="text-slate-900 dark:text-slate-100">
                              {formatES(pl.mainCita)}
                            </strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans text-slate-500 dark:text-slate-400">
                              Meta final:
                            </span>
                            <strong className="text-slate-900 dark:text-slate-100">
                              {formatES(pl.finalDate)}
                            </strong>
                          </div>
                          <div className="flex justify-between">
                            <span className="font-sans text-slate-500 dark:text-slate-400">
                              Progreso:
                            </span>
                            <strong className="text-slate-900 dark:text-slate-100">
                              {doneCount}/{pl.stages.length} fases
                            </strong>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSelectProfile(prof.id)}
                          className="w-full py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          Abrir expediente
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      <NewProfileModal
        open={newProfileOpen}
        onClose={() => setNewProfileOpen(false)}
        onCreate={handleCreateProfile}
      />

      <ExportModal
        open={exportOpen}
        exportText={exportOpen ? buildFamilyExportText(state.profiles) : ''}
        onClose={() => setExportOpen(false)}
      />
    </div>
  );
}
