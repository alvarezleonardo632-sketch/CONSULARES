export type TramiteType =
  | 'lmd'
  | 'vfc_rfe'
  | 'residencia'
  | 'matrimonio'
  | 'ley36'
  | 'pasaporte';

export type CalcMode = 'forward' | 'backward';
export type BackwardTarget = 'final' | 'cita';
export type LmdAnexo = 'anexo1' | 'anexo2' | 'anexo3' | 'anexo4';
export type VfcModalidad = 'conjunto' | 'autorizacion';
export type ResSubtipo = 'reagrupacion' | 'no_lucrativa' | 'trabajo' | 'estudios';

export interface ProfileVars {
  demoraCredLeg: number;
  margenTurnoLeg: number;
  demoraCredenciales: number;
  margenCitaPrincipal: number;
  vigenciaCredenciales: number;
  plazoPostResolucion: number;
  demoraLiteralES: number;
  demoraCitaPasaporte: number;
  obtencionLocal: number;
  legalizacionMinrex: number;
  vigenciaLiteralES: number;
  vigenciaSensibles: number;
}

export interface StageState {
  done: boolean;
  realDate: string;
  checks: Record<string, boolean>;
}

export interface FamilyProfile {
  id: string;
  name: string;
  role: string;
  tramiteType: TramiteType;
  lmdAnexo: LmdAnexo;
  inscritoRegistroES: boolean;
  vfcModalidad: VfcModalidad;
  incluirSensiblesRFE: boolean;
  resSubtipo: ResSubtipo;
  requiereResolucionPrevia: boolean;
  requiereLegConsularRC: boolean;
  aportaLiteralES: boolean;
  requierePoderProgenitor: boolean;
  yaTieneLiteralPasaporte: boolean;
  vars: ProfileVars;
  chainedFromId: string;
  mode: CalcMode;
  backwardTarget: BackwardTarget;
  refDate: string;
  resolucionDate: string;
  fechaInscripcionBase: string;
  optimizarSensibles: boolean;
  attemptedLockedAction: boolean;
  stagesState: Record<string, StageState>;
  expandedStages: Record<string, boolean>;
}

export interface AppState {
  theme: 'light' | 'dark';
  activeId: string;
  profiles: FamilyProfile[];
}

export interface StageCheckItem {
  id: string;
  label: string;
}

export interface ComputedStage {
  id: string;
  lane: 'consular' | 'doc';
  row: number;
  title: string;
  start: Date;
  end: Date;
  color: string;
  desc: string;
  locked?: boolean;
  lockReason?: string;
  windowStart?: Date;
  windowEnd?: Date;
  windowLabel?: string;
  checks: StageCheckItem[];
}

export interface ComputedMilestone {
  date: Date;
  label: string;
  color: string;
}

export interface PlanAlert {
  type: 'danger' | 'amber' | 'success' | 'info' | 'purple';
  title: string;
  msg: string;
}

export interface ComputedPlan {
  startOverall: Date;
  mainCita: Date;
  handoffDate: Date;
  finalDate: Date;
  totalDays: number;
  statusLevel: 'ok' | 'warn' | 'danger';
  bottleneck: string;
  stages: ComputedStage[];
  milestones: ComputedMilestone[];
  alerts: PlanAlert[];
  parentProfile: FamilyProfile | null;
  parentHandoffDate: Date | null;
}

export const TRAMITE_META: Record<
  TramiteType,
  { short: string; title: string; finalLabel: string }
> = {
  lmd: {
    short: 'LMD + Pasaporte',
    title: 'Nacionalidad LMD + Pasaporte Español',
    finalLabel: 'Pasaporte Español',
  },
  vfc_rfe: {
    short: 'VFC / RFE',
    title: 'Visado Familiar UE / Español',
    finalLabel: 'Cita de Visado',
  },
  residencia: {
    short: 'Residencia',
    title: 'Visado de Residencia',
    finalLabel: 'Cita de Visado',
  },
  matrimonio: {
    short: 'Matrimonio RC',
    title: 'Inscripción de Matrimonio RC',
    finalLabel: 'Inscripción Matrimonio',
  },
  ley36: {
    short: 'Ley 36',
    title: 'Nacionalidad Menores (Ley 36)',
    finalLabel: 'Inscripción Menor',
  },
  pasaporte: {
    short: 'Pasaporte',
    title: 'Primer Pasaporte Español (Directo)',
    finalLabel: 'Pasaporte Español',
  },
};
