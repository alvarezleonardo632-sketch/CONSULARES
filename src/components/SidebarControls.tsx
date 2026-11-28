import React from 'react';
import { Link2, Plus } from 'lucide-react';
import {
  BackwardTarget,
  CalcMode,
  FamilyProfile,
  LmdAnexo,
  ProfileVars,
  ResSubtipo,
  TRAMITE_META,
  TramiteType,
  VfcModalidad,
} from '../types/consular';

interface SidebarControlsProps {
  profile: FamilyProfile;
  allProfiles: FamilyProfile[];
  onTramiteChange: (type: TramiteType) => void;
  onUpdateField: <K extends keyof FamilyProfile>(
    field: K,
    value: FamilyProfile[K]
  ) => void;
  onUpdateVar: (key: keyof ProfileVars, val: number) => void;
  onSetMode: (mode: CalcMode) => void;
  onChainFamilyMember: (sourceId: string, targetType: TramiteType) => void;
}

interface VarSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  numMax: number;
  onChange: (val: number) => void;
}

const VarSlider: React.FC<VarSliderProps> = ({
  label,
  value,
  min,
  max,
  numMax,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
      <span>{label}</span>
      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
        {value} d
      </span>
    </div>
    <div className="grid grid-cols-[1fr_70px] items-center gap-2.5">
      <input
        type="range"
        min={min}
        max={max}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-blue-600 dark:accent-blue-500 cursor-pointer"
      />
      <input
        type="number"
        min={0}
        max={numMax}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="w-full px-2 py-1 text-xs font-mono-tabular text-right rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
      />
    </div>
  </div>
);

export const SidebarControls: React.FC<SidebarControlsProps> = ({
  profile,
  allProfiles,
  onTramiteChange,
  onUpdateField,
  onUpdateVar,
  onSetMode,
  onChainFamilyMember,
}) => {
  const t = profile.tramiteType;
  const others = allProfiles.filter((x) => x.id !== profile.id);

  const showPostRes =
    (t === 'vfc_rfe' && profile.vfcModalidad === 'autorizacion') ||
    (t === 'residencia' && profile.requiereResolucionPrevia);
  const showLeg =
    t === 'residencia' ||
    (t === 'vfc_rfe' &&
      (!profile.inscritoRegistroES || profile.incluirSensiblesRFE)) ||
    ((t === 'lmd' || t === 'matrimonio' || t === 'ley36') &&
      profile.requiereLegConsularRC);
  const showLiteralDemora =
    t === 'lmd' || t === 'matrimonio' || t === 'ley36';
  const showPasaporteDemora = t === 'lmd' || t === 'pasaporte';
  const showCubaVars =
    t !== 'pasaporte' && !(t === 'vfc_rfe' && profile.inscritoRegistroES);
  const showVigLiteral =
    t === 'lmd' || t === 'ley36' || t === 'pasaporte' || t === 'matrimonio';
  const showSensibles =
    t === 'residencia' || (t === 'vfc_rfe' && profile.incluirSensiblesRFE);

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40';

  return (
    <aside className="space-y-4">
      {/* 1. Plantilla de Trámite */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            01. Plantilla de Trámite
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {profile.role}
          </span>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
            Tipo de Trámite
          </label>
          <select
            value={t}
            onChange={(e) => onTramiteChange(e.target.value as TramiteType)}
            className={inputCls}
          >
            <option value="lmd">
              Opción A: Nacionalidad LMD + Paso a Pasaporte Español
            </option>
            <option value="vfc_rfe">
              Opción B: Visado Familiar UE / Familiar Español (VFC / RFE)
            </option>
            <option value="residencia">
              Opción C: Visado de Residencia (Reagrupación / No Lucrativa / Trabajo / Estudios)
            </option>
            <option value="matrimonio">
              Opción D: Inscripción de Matrimonio en RC Consular
            </option>
            <option value="ley36">
              Opción E: Nacionalidad para Menores (Ley 36 / Patria Potestad)
            </option>
            <option value="pasaporte">
              Opción F: Primer Pasaporte Español (Directo / Ya Inscrito)
            </option>
          </select>
        </div>

        {/* Opciones LMD */}
        {t === 'lmd' && (
          <div className="space-y-3 pt-1">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Supuesto / Anexo LMD
              </label>
              <select
                value={profile.lmdAnexo}
                onChange={(e) =>
                  onUpdateField('lmdAnexo', e.target.value as LmdAnexo)
                }
                className={inputCls}
              >
                <option value="anexo1">
                  Anexo I (Hijos/nietos de españoles de origen)
                </option>
                <option value="anexo2">
                  Anexo II (Hijos de mujeres españolas que perdieron nacionalidad)
                </option>
                <option value="anexo3">
                  Anexo III (Hijos mayores de edad de acogidos a LMD/LMH)
                </option>
                <option value="anexo4">
                  Anexo IV (Derecho de opción adicional)
                </option>
              </select>
            </div>
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  ¿Documentos cubanos requieren legalización consular adicional?
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Por defecto en LMD basta legalización MINREX para presentar en RC Consular.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.requiereLegConsularRC}
                onChange={(e) =>
                  onUpdateField('requiereLegConsularRC', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
          </div>
        )}

        {/* Opciones VFC / RFE */}
        {t === 'vfc_rfe' && (
          <div className="space-y-2.5 pt-1">
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  ¿Vínculo inscrito en Registro Civil español?
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Exime legalización consular del certificado de matrimonio/nacimiento.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.inscritoRegistroES}
                onChange={(e) =>
                  onUpdateField('inscritoRegistroES', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Modalidad VFC / RFE
              </label>
              <select
                value={profile.vfcModalidad}
                onChange={(e) =>
                  onUpdateField('vfcModalidad', e.target.value as VfcModalidad)
                }
                className={inputCls}
              >
                <option value="conjunto">
                  Trámite conjunto / directo (VFC o EX-24 en Consulado)
                </option>
                <option value="autorizacion">
                  Con autorización previa de Extranjería en España
                </option>
              </select>
            </div>
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  Incluir Antecedentes Penales / Médico
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Actívalo si el expediente (ej. RFE mayores de 18) lo requiere.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.incluirSensiblesRFE}
                onChange={(e) =>
                  onUpdateField('incluirSensiblesRFE', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
          </div>
        )}

        {/* Opciones Residencia */}
        {t === 'residencia' && (
          <div className="space-y-2.5 pt-1">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Subtipo de Residencia
              </label>
              <select
                value={profile.resSubtipo}
                onChange={(e) =>
                  onUpdateField('resSubtipo', e.target.value as ResSubtipo)
                }
                className={inputCls}
              >
                <option value="reagrupacion">
                  Reagrupación Familiar General
                </option>
                <option value="no_lucrativa">Residencia No Lucrativa</option>
                <option value="trabajo">Residencia y Trabajo</option>
                <option value="estudios">Estancia por Estudios</option>
              </select>
            </div>
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  Autorización previa de Extranjería
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Plazo estricto (1–2 meses) tras notificación favorable para pedir cita.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.requiereResolucionPrevia}
                onChange={(e) =>
                  onUpdateField('requiereResolucionPrevia', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
          </div>
        )}

        {/* Opciones Matrimonio */}
        {t === 'matrimonio' && (
          <div className="space-y-2.5 pt-1">
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  ¿Requiere legalización consular previa?
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Desactívalo si el RC Consular admite solo MINREX.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.requiereLegConsularRC}
                onChange={(e) =>
                  onUpdateField('requiereLegConsularRC', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  Un contrayente aporta Literal español
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Vigencia máxima 180 días del certificado literal español.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.aportaLiteralES}
                onChange={(e) =>
                  onUpdateField('aportaLiteralES', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
          </div>
        )}

        {/* Opciones Ley 36 */}
        {t === 'ley36' && (
          <div className="space-y-2.5 pt-1">
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  ¿Nacimiento del menor requiere leg. consular?
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Además de MINREX en Cuba.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.requiereLegConsularRC}
                onChange={(e) =>
                  onUpdateField('requiereLegConsularRC', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  Presencia / Poder de ambos padres
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Obligatorio por patria potestad.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.requierePoderProgenitor}
                onChange={(e) =>
                  onUpdateField('requierePoderProgenitor', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
          </div>
        )}

        {/* Opciones Pasaporte Directo */}
        {t === 'pasaporte' && (
          <div className="space-y-2.5 pt-1">
            <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
              <div className="text-xs">
                <span className="font-semibold text-slate-800 dark:text-slate-200 block">
                  ¿Ya tienes la Literal de Nacimiento española?
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  Requisito obligatorio (vigencia &le; 6 meses) antes de pedir cita de pasaporte.
                </span>
              </div>
              <input
                type="checkbox"
                checked={profile.yaTieneLiteralPasaporte}
                onChange={(e) =>
                  onUpdateField('yaTieneLiteralPasaporte', e.target.checked)
                }
                className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
              />
            </label>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Fecha de emisión de la Literal para Pasaporte
              </label>
              <input
                type="date"
                value={profile.fechaInscripcionBase}
                onChange={(e) =>
                  onUpdateField('fechaInscripcionBase', e.target.value)
                }
                className={inputCls}
              />
            </div>
          </div>
        )}

        {/* Encadenamiento Familiar */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-violet-700 dark:text-violet-300">
              <Link2 className="w-3.5 h-3.5" />
              Encadenar tras hito de otro expediente
            </label>
            <select
              value={profile.chainedFromId}
              onChange={(e) => onUpdateField('chainedFromId', e.target.value)}
              className={inputCls}
            >
              <option value="">Sin encadenamiento (independiente)</option>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  Tras hito de: {o.name} ({TRAMITE_META[o.tramiteType].short})
                </option>
              ))}
            </select>
          </div>

          {(t === 'lmd' || t === 'ley36' || t === 'matrimonio') && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChainFamilyMember(profile.id, 'vfc_rfe')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-700 text-white transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Cónyuge VFC
              </button>
              <button
                type="button"
                onClick={() => onChainFamilyMember(profile.id, 'ley36')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg bg-violet-600 hover:bg-violet-700 text-white transition-colors whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Hijo Ley 36
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 2. Modo de Cálculo Dinámico */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3.5">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          02. Modo de Cálculo Dinámico
        </h2>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => onSetMode('forward')}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              profile.mode === 'forward'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Hacia Adelante
          </button>
          <button
            type="button"
            onClick={() => onSetMode('backward')}
            className={`px-3 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
              profile.mode === 'backward'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Modo Inverso
          </button>
        </div>

        {profile.mode === 'backward' &&
          (t === 'lmd' ||
            t === 'matrimonio' ||
            t === 'ley36' ||
            t === 'pasaporte') && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Fecha Objetivo corresponde a:
              </label>
              <select
                value={profile.backwardTarget}
                onChange={(e) =>
                  onUpdateField(
                    'backwardTarget',
                    e.target.value as BackwardTarget
                  )
                }
                className={inputCls}
              >
                <option value="final">
                  Meta final (Pasaporte / Inscripción / Cita Visado)
                </option>
                <option value="cita">
                  Cita presencial de presentación del expediente
                </option>
              </select>
            </div>
          )}

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
            {profile.mode === 'forward'
              ? t === 'lmd'
                ? 'Fecha de envío PDF / Inicio LMD'
                : 'Fecha de inicio de trámites'
              : 'Fecha Objetivo límite'}
          </label>
          <input
            type="date"
            value={profile.refDate}
            onChange={(e) => onUpdateField('refDate', e.target.value)}
            className={inputCls}
          />
        </div>

        {showPostRes && (
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Fecha notificación Resolución Extranjería
            </label>
            <input
              type="date"
              value={profile.resolucionDate}
              onChange={(e) => onUpdateField('resolucionDate', e.target.value)}
              className={inputCls}
            />
          </div>
        )}

        <label className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 cursor-pointer">
          <div className="text-xs">
            <span className="font-semibold text-slate-800 dark:text-slate-200 block">
              Optimizar inicio de documentos con caducidad
            </span>
            <span className="text-slate-500 dark:text-slate-400">
              Evita pedir Penales/Médico o Literales demasiado pronto para que no caduquen.
            </span>
          </div>
          <input
            type="checkbox"
            checked={profile.optimizarSensibles}
            onChange={(e) =>
              onUpdateField('optimizarSensibles', e.target.checked)
            }
            className="mt-0.5 w-4 h-4 accent-blue-600 shrink-0"
          />
        </label>
      </div>

      {/* 3. Variables Editables */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          03. Variables Editables (Días y Vigencia)
        </h2>

        <div className="space-y-3">
          <div className="text-xs font-bold text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-900 px-2.5 py-1.5 rounded-md">
            Vía Consular / Registro Civil / Centro de Visados
          </div>

          {showLeg && (
            <div className="space-y-3">
              <VarSlider
                label="Demora credenciales de legalización"
                value={profile.vars.demoraCredLeg}
                min={10}
                max={150}
                numMax={365}
                onChange={(val) => onUpdateVar('demoraCredLeg', val)}
              />
              <VarSlider
                label="Margen turno de legalización"
                value={profile.vars.margenTurnoLeg}
                min={1}
                max={60}
                numMax={180}
                onChange={(val) => onUpdateVar('margenTurnoLeg', val)}
              />
            </div>
          )}

          <VarSlider
            label="Demora credenciales tras envío PDF / solicitud"
            value={profile.vars.demoraCredenciales}
            min={10}
            max={180}
            numMax={500}
            onChange={(val) => onUpdateVar('demoraCredenciales', val)}
          />

          <VarSlider
            label="Margen credenciales → cita presencial"
            value={profile.vars.margenCitaPrincipal}
            min={1}
            max={90}
            numMax={180}
            onChange={(val) => onUpdateVar('margenCitaPrincipal', val)}
          />

          <VarSlider
            label="Vigencia máx. credenciales recibidas"
            value={profile.vars.vigenciaCredenciales}
            min={30}
            max={240}
            numMax={365}
            onChange={(val) => onUpdateVar('vigenciaCredenciales', val)}
          />

          {showPostRes && (
            <VarSlider
              label="Plazo cita tras Resolución Extranjería"
              value={profile.vars.plazoPostResolucion}
              min={30}
              max={90}
              numMax={180}
              onChange={(val) => onUpdateVar('plazoPostResolucion', val)}
            />
          )}

          {showLiteralDemora && (
            <VarSlider
              label="Demora emisión/llegada Literal Española"
              value={profile.vars.demoraLiteralES}
              min={15}
              max={300}
              numMax={730}
              onChange={(val) => onUpdateVar('demoraLiteralES', val)}
            />
          )}

          {showPasaporteDemora && (
            <VarSlider
              label="Demora cita y entrega Pasaporte Español"
              value={profile.vars.demoraCitaPasaporte}
              min={7}
              max={120}
              numMax={365}
              onChange={(val) => onUpdateVar('demoraCitaPasaporte', val)}
            />
          )}
        </div>

        <div className="space-y-3 pt-1">
          <div className="text-xs font-bold text-orange-700 dark:text-orange-300 bg-orange-50 dark:bg-orange-950/60 border border-orange-200/70 dark:border-orange-900 px-2.5 py-1.5 rounded-md">
            Vía Documental Externa (Cuba - MINJUS / MINREX / RC España)
          </div>

          {showCubaVars && (
            <div className="space-y-3">
              <VarSlider
                label="Obtención certificaciones locales (Cuba)"
                value={profile.vars.obtencionLocal}
                min={5}
                max={90}
                numMax={240}
                onChange={(val) => onUpdateVar('obtencionLocal', val)}
              />
              <VarSlider
                label="Legalización organismos / MINREX"
                value={profile.vars.legalizacionMinrex}
                min={5}
                max={90}
                numMax={240}
                onChange={(val) => onUpdateVar('legalizacionMinrex', val)}
              />
            </div>
          )}

          {showVigLiteral && (
            <VarSlider
              label="Vigencia máx. Literal Española (Pasaporte/Ley 36)"
              value={profile.vars.vigenciaLiteralES}
              min={90}
              max={180}
              numMax={365}
              onChange={(val) => onUpdateVar('vigenciaLiteralES', val)}
            />
          )}

          {showSensibles && (
            <VarSlider
              label="Vigencia máx. Penales / Médico"
              value={profile.vars.vigenciaSensibles}
              min={90}
              max={180}
              numMax={365}
              onChange={(val) => onUpdateVar('vigenciaSensibles', val)}
            />
          )}
        </div>
      </div>
    </aside>
  );
};
