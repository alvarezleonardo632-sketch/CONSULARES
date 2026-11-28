import React, { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { TramiteType } from '../types/consular';
import { formatISO, todayLocal } from '../utils/dateUtils';

interface NewProfileModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string, role: string, tramite: TramiteType) => void;
}

export const NewProfileModal: React.FC<NewProfileModalProps> = ({
  open,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('Titular');
  const [tramite, setTramite] = useState<TramiteType>('lmd');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onCreate(name.trim(), role, tramite);
    setName('');
    onClose();
  };

  const inputCls =
    'w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Nuevo Expediente Familiar"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Nuevo Expediente Familiar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Nombre / Etiqueta del expediente
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Titular LMD, Cónyuge, Hijo/a Menor..."
              className={inputCls}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Parentesco / Rol
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={inputCls}
            >
              <option value="Titular">Titular</option>
              <option value="Cónyuge">Cónyuge / Pareja</option>
              <option value="Hijo/a Menor">Hijo/a Menor</option>
              <option value="Progenitor">Progenitor</option>
              <option value="Otro">Otro familiar</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
              Plantilla de trámite
            </label>
            <select
              value={tramite}
              onChange={(e) => setTramite(e.target.value as TramiteType)}
              className={inputCls}
            >
              <option value="lmd">
                Opción A: Nacionalidad LMD + Paso a Pasaporte Español
              </option>
              <option value="vfc_rfe">
                Opción B: Visado Familiar UE / Español (VFC / RFE)
              </option>
              <option value="residencia">
                Opción C: Visado de Residencia (Reagrupación / No Lucrativa / Trabajo / Estudios)
              </option>
              <option value="matrimonio">
                Opción D: Inscripción de Matrimonio (RC Consular)
              </option>
              <option value="ley36">
                Opción E: Nacionalidad Menores (Ley 36 / Patria Potestad)
              </option>
              <option value="pasaporte">
                Opción F: Primer Pasaporte Español (Directo / Ya Inscrito)
              </option>
            </select>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
            >
              Crear Expediente
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface ExportModalProps {
  open: boolean;
  exportText: string;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  exportText,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(exportText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `CronoConsulado_Familia_${formatISO(todayLocal())}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Resumen Completo del Grupo Familiar"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-2xl w-full p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
            Resumen Completo del Grupo Familiar
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <textarea
          value={exportText}
          readOnly
          rows={15}
          className="w-full p-3 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 focus:outline-none"
        />

        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                Copiado
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copiar texto
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar .TXT
          </button>
        </div>
      </div>
    </div>
  );
};
