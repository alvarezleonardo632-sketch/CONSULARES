import {
  AppState,
  ComputedMilestone,
  ComputedPlan,
  ComputedStage,
  FamilyProfile,
  LmdAnexo,
  PlanAlert,
  StageState,
  TRAMITE_META,
  TramiteType,
} from '../types/consular';
import {
  addDays,
  diffDays,
  formatES,
  formatISO,
  maxDateOf,
  parseDate,
  todayLocal,
} from './dateUtils';

export const STORAGE_KEY = 'cronoconsulado_lmd_v3';

export function getDefaultsFor(type: TramiteType) {
  return {
    lmdAnexo: 'anexo1' as LmdAnexo,
    inscritoRegistroES: false,
    vfcModalidad: 'conjunto' as const,
    incluirSensiblesRFE: false,
    resSubtipo: 'reagrupacion' as const,
    requiereResolucionPrevia: type === 'residencia',
    requiereLegConsularRC:
      type === 'vfc_rfe' || type === 'residencia' || type === 'matrimonio',
    aportaLiteralES:
      type === 'matrimonio' ||
      type === 'ley36' ||
      type === 'pasaporte' ||
      type === 'lmd',
    requierePoderProgenitor: type === 'ley36',
    yaTieneLiteralPasaporte: true,
    vars: {
      demoraCredLeg: 60,
      margenTurnoLeg: 15,
      demoraCredenciales:
        type === 'lmd'
          ? 90
          : type === 'pasaporte'
          ? 25
          : type === 'vfc_rfe' || type === 'residencia'
          ? 50
          : 60,
      margenCitaPrincipal: type === 'pasaporte' ? 15 : 20,
      vigenciaCredenciales: 120,
      plazoPostResolucion: 60,
      demoraLiteralES:
        type === 'lmd'
          ? 120
          : type === 'matrimonio' || type === 'ley36'
          ? 90
          : 0,
      demoraCitaPasaporte: 35,
      obtencionLocal: type === 'pasaporte' ? 10 : 20,
      legalizacionMinrex: type === 'pasaporte' ? 0 : 30,
      vigenciaLiteralES: 180,
      vigenciaSensibles: 90,
    },
  };
}

export function createProfile(
  id: string,
  name: string,
  role: string,
  tramiteType: TramiteType = 'lmd',
  chainedFromId = ''
): FamilyProfile {
  const def = getDefaultsFor(tramiteType);
  const today = formatISO(todayLocal());
  return {
    id,
    name,
    role,
    tramiteType,
    ...def,
    chainedFromId,
    mode: 'forward',
    backwardTarget: 'final',
    refDate: today,
    resolucionDate: today,
    fechaInscripcionBase: today,
    optimizarSensibles: true,
    attemptedLockedAction: false,
    stagesState: {},
    expandedStages: {},
  };
}

export function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fallback to default state
  }

  const p1 = createProfile('p1', 'Titular (LMD)', 'Titular', 'lmd');
  const p2 = createProfile('p2', 'Cónyuge (VFC)', 'Cónyuge', 'vfc_rfe', 'p1');
  const p3 = createProfile('p3', 'Hijo/a Menor (Ley 36)', 'Hijo/a Menor', 'ley36', 'p1');
  return { theme: 'light', activeId: 'p1', profiles: [p1, p2, p3] };
}

export function getStageState(p: FamilyProfile, id: string): StageState {
  return p.stagesState[id] || { done: false, realDate: '', checks: {} };
}

export function computePlan(
  p: FamilyProfile,
  allProfiles: FamilyProfile[],
  visited: Set<string> = new Set()
): ComputedPlan {
  const safeVisited = visited.has(p.id) ? new Set<string>() : new Set(visited);
  safeVisited.add(p.id);

  const v = p.vars;
  const t = p.tramiteType;
  const today = todayLocal();

  let parentProfile: FamilyProfile | null = null;
  let parentPlan: ComputedPlan | null = null;
  if (p.chainedFromId && !visited.has(p.chainedFromId)) {
    parentProfile = allProfiles.find((x) => x.id === p.chainedFromId) || null;
    if (parentProfile) {
      parentPlan = computePlan(parentProfile, allProfiles, safeVisited);
    }
  }

  const parentHandoffDate = parentPlan
    ? parentPlan.handoffDate || parentPlan.finalDate
    : null;

  const stages: ComputedStage[] = [];
  const milestones: ComputedMilestone[] = [];
  const alerts: PlanAlert[] = [];
  let startOverall: Date;
  let mainCita: Date;
  let finalDate: Date;
  let handoffDate: Date;
  let bottleneck = 'Equilibrado';
  let statusLevel: 'ok' | 'warn' | 'danger' = 'ok';

  const dCredLeg = Number(v.demoraCredLeg);
  const dTurnoLeg = Number(v.margenTurnoLeg);
  const dCred = Number(v.demoraCredenciales);
  const dMargenCita = Number(v.margenCitaPrincipal);
  const dVigCred = Number(v.vigenciaCredenciales);
  const dLitWait = Number(v.demoraLiteralES);
  const dPasWait = Number(v.demoraCitaPasaporte);
  const dLocal = Number(v.obtencionLocal);
  const dMinrex = Number(v.legalizacionMinrex);
  const dVigLit = Number(v.vigenciaLiteralES);
  const dVigSens = Number(v.vigenciaSensibles);
  const dPostRes = Number(v.plazoPostResolucion);

  const realOr = (id: string, fallbackDate: Date) => {
    const st = getStageState(p, id);
    return st.realDate ? parseDate(st.realDate) : fallbackDate;
  };

  if (t === 'lmd') {
    const s1St = getStageState(p, 's1_pdf');
    const s2St = getStageState(p, 's2_cred');
    const s3St = getStageState(p, 's3_docs');
    const s4St = getStageState(p, 's4_cita');
    const s5St = getStageState(p, 's5_literal');
    const s6St = getStageState(p, 's6_pasaporte');

    let s1Date: Date;
    let s2End: Date;
    let s3Start: Date;
    let s3End: Date;
    let s4End: Date;
    let s5End: Date;
    let s6End: Date;

    if (p.mode === 'forward') {
      const baseStart = parentHandoffDate
        ? maxDateOf(parseDate(p.refDate), parentHandoffDate)
        : parseDate(p.refDate);
      s1Date = s1St.realDate ? parseDate(s1St.realDate) : baseStart;
      s2End = s2St.realDate ? parseDate(s2St.realDate) : addDays(s1Date, dCred);

      if (s3St.realDate) {
        s3End = parseDate(s3St.realDate);
        s3Start = addDays(s3End, -(dLocal + dMinrex));
      } else {
        s3Start = s1Date;
        s3End = addDays(s3Start, dLocal + dMinrex);
      }

      const legExtra = p.requiereLegConsularRC ? dCredLeg + dTurnoLeg : 0;
      const citaByCred = addDays(s2End, dMargenCita);
      const citaByLeg = addDays(s1Date, legExtra);
      s4End = s4St.realDate
        ? parseDate(s4St.realDate)
        : maxDateOf(citaByCred, citaByLeg);

      s5End = s5St.realDate ? parseDate(s5St.realDate) : addDays(s4End, dLitWait);
      s6End = s6St.realDate ? parseDate(s6St.realDate) : addDays(s5End, dPasWait);
    } else {
      const target = parseDate(p.refDate);
      if (p.backwardTarget === 'cita') {
        s4End = s4St.realDate ? parseDate(s4St.realDate) : target;
        s5End = s5St.realDate ? parseDate(s5St.realDate) : addDays(s4End, dLitWait);
        s6End = s6St.realDate ? parseDate(s6St.realDate) : addDays(s5End, dPasWait);
      } else {
        s6End = s6St.realDate ? parseDate(s6St.realDate) : target;
        s5End = s5St.realDate ? parseDate(s5St.realDate) : addDays(s6End, -dPasWait);
        s4End = s4St.realDate ? parseDate(s4St.realDate) : addDays(s5End, -dLitWait);
      }
      s2End = s2St.realDate
        ? parseDate(s2St.realDate)
        : addDays(s4End, -dMargenCita);
      s1Date = s1St.realDate ? parseDate(s1St.realDate) : addDays(s2End, -dCred);
      s3End = s3St.realDate ? parseDate(s3St.realDate) : s4End;
      s3Start = addDays(s3End, -(dLocal + dMinrex));
    }

    startOverall = s1Date < s3Start ? s1Date : s3Start;
    mainCita = s4End;
    handoffDate = s5End;
    finalDate = s6End;

    const credExp = addDays(s2End, dVigCred);
    const litExp = addDays(s5End, dVigLit);

    const anexoDocMap: Record<LmdAnexo, string> = {
      anexo1:
        'Cert. nacimiento del solicitante + nacimiento/matrimonio de padre/abuelo español (MINJUS/MINREX)',
      anexo2:
        'Cert. nacimiento solicitante + nacimiento madre española + matrimonio para probar pérdida (MINREX)',
      anexo3:
        'Cert. nacimiento solicitante (MINREX) + Literal español o resguardo LMD/LMH del progenitor',
      anexo4:
        'Cert. nacimiento solicitante + documentación acreditativa del supuesto de opción (MINREX)',
    };

    stages.push({
      id: 's1_pdf',
      lane: 'consular',
      row: 0,
      title: 'Fase 1: Envío PDF / Solicitud LMD',
      start: s1Date,
      end: s1Date,
      color: '#2563eb',
      desc: 'Envío telemático del PDF único con formulario y anexos digitalizados al Consulado.',
      checks: [
        {
          id: 'c1',
          label: `Formulario oficial de ${p.lmdAnexo.toUpperCase()} cumplimentado y firmado`,
        },
        {
          id: 'c2',
          label: 'Hoja declaratoria de datos + Carnet de identidad / Pasaporte escaneado',
        },
        {
          id: 'c3',
          label: 'PDF único legible (< tamaño máximo permitido) enviado al correo consular',
        },
      ],
    });

    stages.push({
      id: 's2_cred',
      lane: 'consular',
      row: 0,
      title: 'Fase 2: Recepción Credenciales LMD',
      start: s1Date,
      end: s2End,
      color: '#1d4ed8',
      desc: 'Espera hasta recibir el correo con usuario y contraseña para elegir fecha de cita.',
      windowStart: s2End,
      windowEnd: credExp,
      windowLabel: `Vigencia cred. (${dVigCred}d)`,
      checks: [
        {
          id: 'c1',
          label: 'Revisar bandeja de entrada y spam del correo registrado',
        },
        {
          id: 'c2',
          label: 'Guardar usuario/contraseña y seleccionar turno antes de su caducidad',
        },
      ],
    });

    stages.push({
      id: 's3_docs',
      lane: 'doc',
      row: 0,
      title: 'Fase 3: Documentos Cuba (MINJUS / MINREX)',
      start: s3Start,
      end: s3End,
      color: '#ea580c',
      desc: 'Obtención de certificaciones cubanas y legalización en organismos nacionales / MINREX.',
      checks: [
        { id: 'c1', label: anexoDocMap[p.lmdAnexo] },
        {
          id: 'c2',
          label:
            'Sello y legalización completa en MINREX (verificar nombres, tomos y folios)',
        },
        ...(p.requiereLegConsularRC
          ? [
              {
                id: 'c3',
                label: 'Legalización consular adicional de documentos cubanos',
              },
            ]
          : []),
      ],
    });

    stages.push({
      id: 's4_cita',
      lane: 'consular',
      row: 1,
      title: 'Fase 4: Presentación Expediente LMD',
      start: s2End,
      end: s4End,
      color: '#0284c7',
      desc: 'Asistencia a la cita presencial y entrega del expediente físico en el Consulado.',
      checks: [
        {
          id: 'c1',
          label:
            'Comprobante de cita impreso + Originales y fotocopias de todo el expediente',
        },
        {
          id: 'c2',
          label: 'Entrega presencial y resguardo sellado de solicitud LMD',
        },
      ],
    });

    stages.push({
      id: 's5_literal',
      lane: 'doc',
      row: 1,
      title: 'Fase 5: Llegada Literal de Nacimiento Española',
      start: s4End,
      end: s5End,
      color: '#7c3aed',
      desc: 'Inscripción en el Registro Civil Consular y emisión del Certificado Literal español (habilita Pasaporte).',
      windowStart: s5End,
      windowEnd: litExp,
      windowLabel: `Ventana 6m Pasaporte (${formatES(litExp)})`,
      checks: [
        {
          id: 'c1',
          label:
            'Recepción del correo o descarga del Certificado Literal de Nacimiento español',
        },
        {
          id: 'c2',
          label:
            "Verificar que indique 'expedido para DNI/Pasaporte' o datos exactos sin errores",
        },
      ],
    });

    const phase5Done = s5St.done;
    stages.push({
      id: 's6_pasaporte',
      lane: 'consular',
      row: 2,
      title: phase5Done
        ? 'Fase 6: Cita y Pasaporte Español'
        : 'Fase 6: Pasaporte (Requiere Literal)',
      start: s5End,
      end: s6End,
      color: '#059669',
      locked: !phase5Done,
      lockReason:
        'Bloqueada hasta marcar como completada la Fase 5 (Llegada de Literal de Nacimiento Española).',
      desc: 'Alta Consular + Cita de Primer Pasaporte Español dentro de los 6 meses de vigencia de la Literal.',
      checks: [
        {
          id: 'c1',
          label: `Literal de Nacimiento específica para pasaporte (vigencia <= ${dVigLit} días / 6 meses)`,
        },
        {
          id: 'c2',
          label: '2 fotos carné recientes a color con fondo blanco liso (sin gafas)',
        },
        {
          id: 'c3',
          label:
            'Formulario de Inscripción / Alta en el Registro de Matrícula Consular',
        },
        {
          id: 'c4',
          label: 'Cita de Primer Pasaporte + Carnet de Identidad + Tasa consular',
        },
      ],
    });

    milestones.push({ date: s1Date, label: 'Envío PDF LMD', color: '#2563eb' });
    milestones.push({ date: s4End, label: 'Cita LMD', color: '#0284c7' });
    milestones.push({ date: s5End, label: 'Llegada Literal', color: '#7c3aed' });
    milestones.push({ date: s6End, label: 'Pasaporte', color: '#059669' });

    if (s3End > s4End) {
      statusLevel = 'danger';
      alerts.push({
        type: 'danger',
        title: 'Cuello de Botella Documental (MINREX)',
        msg: `Los documentos en Cuba terminan el ${formatES(
          s3End
        )}, pero la cita LMD es el ${formatES(s4End)} (${diffDays(
          s4End,
          s3End
        )} días tarde). Adelanta la solicitud en MINJUS/MINREX o ajusta la fecha de cita.`,
      });
    }

    if (p.attemptedLockedAction && !phase5Done) {
      statusLevel = 'danger';
      alerts.push({
        type: 'danger',
        title: 'Bloqueo de Pasaporte Activo',
        msg: 'No puedes agendar ni completar la Fase 6 (Pasaporte Español) sin marcar primero como completada la Fase 5 (Llegada de Literal de Nacimiento Española).',
      });
    }

    if (s4End > credExp) {
      if (statusLevel !== 'danger') statusLevel = 'warn';
      alerts.push({
        type: 'amber',
        title: 'Riesgo de Caducidad de Credenciales',
        msg: `La cita (${formatES(
          s4End
        )}) excede la vigencia máxima de credenciales (${formatES(credExp)}).`,
      });
    }

    if (s6End > litExp) {
      if (statusLevel !== 'danger') statusLevel = 'warn';
      alerts.push({
        type: 'amber',
        title: 'Riesgo de Caducidad: Literal de Nacimiento (> 6 meses)',
        msg: `Tu cita de Pasaporte (${formatES(
          s6End
        )}) supera la ventana máxima de ${dVigLit} días desde la llegada de la Literal (${formatES(
          s5End
        )} · caduca el ${formatES(litExp)}). Tendrías que pedir una nueva Literal.`,
      });
    }

    if (
      dLitWait > 150 ||
      (s5St.realDate && parseDate(s5St.realDate) > addDays(s4End, 150))
    ) {
      if (statusLevel === 'ok') statusLevel = 'warn';
      alerts.push({
        type: 'amber',
        title: 'Espera prolongada de Literal Española',
        msg: 'La emisión de la Literal supera los 150 días desde la cita LMD. Vigila las notificaciones registrales antes de solicitar pasaporte.',
      });
    }

    if (p.mode === 'backward' && startOverall < today && !s1St.done) {
      statusLevel = 'danger';
      alerts.push({
        type: 'danger',
        title: 'Plazo Objetivo Excedido (Modo Inverso)',
        msg: `Para lograr la meta el ${formatES(
          parseDate(p.refDate)
        )}, debiste enviar el PDF o iniciar documentos el ${formatES(
          startOverall
        )} (hace ${diffDays(startOverall, today)} días).`,
      });
    }

    if (statusLevel === 'ok') {
      const diasVigRestantes = diffDays(s6End, litExp);
      alerts.unshift({
        type: 'success',
        title: 'Sincronía Óptima LMD → Literal → Pasaporte',
        msg: `Tus documentos MINREX llegan listos el ${formatES(
          s3End
        )} (antes de la cita LMD del ${formatES(
          s4End
        )}). Al llegar la Literal el ${formatES(
          s5End
        )}, tendrás margen de ${diasVigRestantes} días dentro de los 6 meses para obtener tu Pasaporte el ${formatES(
          s6End
        )}.`,
      });
    }

    bottleneck =
      s3End > addDays(s2End, dMargenCita)
        ? 'Vía Documental Externa (MINJUS/MINREX)'
        : dLitWait >= dCred
        ? 'Inscripción Registral (Espera Literal)'
        : 'Credenciales LMD';
  } else {
    const isVFC = t === 'vfc_rfe';
    const isRes = t === 'residencia';
    const isMat = t === 'matrimonio';
    const isL36 = t === 'ley36';
    const isPas = t === 'pasaporte';

    const needsCubaDocs = !isPas && !(isVFC && p.inscritoRegistroES);
    const needsSensibles = isRes || (isVFC && p.incluirSensiblesRFE);
    const needsConsularLeg = isPas
      ? false
      : isVFC
      ? !p.inscritoRegistroES || p.incluirSensiblesRFE
      : isRes
      ? true
      : !!p.requiereLegConsularRC;
    const needsLitES =
      isPas ||
      isL36 ||
      (isMat && p.aportaLiteralES) ||
      (isVFC && p.inscritoRegistroES);
    const usesPostRes =
      (isVFC && p.vfcModalidad === 'autorizacion') ||
      (isRes && p.requiereResolucionPrevia);
    const hasResolutionPhase = isMat || isL36;

    let tStart: Date;
    let tCredReq: Date;
    let tCredRecv: Date;
    let tCitaLeg: Date | undefined;
    let tDocsCubaStart: Date | undefined;
    let tDocsCubaReady: Date | undefined;
    let tSensStart: Date | undefined;
    let tSensIssued: Date | undefined;
    let tSensReady: Date | undefined;
    let tLitStart: Date | undefined;
    let tLitIssued: Date | undefined;
    let tLitReady: Date | undefined;
    let tMainCita: Date;
    let tFinal: Date;

    if (p.mode === 'forward') {
      const baseRef = parseDate(p.refDate);
      tStart = parentHandoffDate
        ? maxDateOf(baseRef, parentHandoffDate)
        : baseRef;
      if (isPas && !parentHandoffDate) {
        tStart = maxDateOf(baseRef, parseDate(p.fechaInscripcionBase));
      }

      tCredReq = realOr('g_cred', tStart);
      tCredRecv = getStageState(p, 'g_cred').realDate
        ? parseDate(getStageState(p, 'g_cred').realDate)
        : addDays(tCredReq, dCred);

      if (needsCubaDocs) {
        if (getStageState(p, 'g_docs').realDate) {
          tDocsCubaReady = parseDate(getStageState(p, 'g_docs').realDate);
          tDocsCubaStart = addDays(tDocsCubaReady, -(dLocal + dMinrex));
        } else {
          tDocsCubaStart = tStart;
          tDocsCubaReady = addDays(tDocsCubaStart, dLocal + dMinrex);
        }
      }

      if (needsConsularLeg) {
        const legReq = tStart;
        const legRecv = addDays(legReq, dCredLeg);
        tCitaLeg = getStageState(p, 'g_leg').realDate
          ? parseDate(getStageState(p, 'g_leg').realDate)
          : maxDateOf(addDays(legRecv, dTurnoLeg), tDocsCubaReady || tStart);
      }

      const byCred = addDays(tCredRecv, dMargenCita);
      const byDocs =
        needsConsularLeg && tCitaLeg
          ? addDays(tCitaLeg, 5)
          : tDocsCubaReady || tStart;
      tMainCita = getStageState(p, 'g_cita').realDate
        ? parseDate(getStageState(p, 'g_cita').realDate)
        : maxDateOf(byCred, byDocs);

      if (needsLitES) {
        if (isPas) {
          tLitStart = parentHandoffDate || parseDate(p.fechaInscripcionBase);
          tLitIssued = tLitStart;
          tLitReady = addDays(tLitStart, 5);
        } else {
          const idealLit = p.optimizarSensibles
            ? maxDateOf(tStart, addDays(tMainCita, -Math.min(30, dVigLit - 30)))
            : tStart;
          tLitStart = getStageState(p, 'g_lites').realDate
            ? addDays(parseDate(getStageState(p, 'g_lites').realDate), -10)
            : idealLit;
          tLitReady = getStageState(p, 'g_lites').realDate
            ? parseDate(getStageState(p, 'g_lites').realDate)
            : addDays(tLitStart, 15);
          tLitIssued = addDays(tLitStart, 7);
        }
      }

      if (needsSensibles) {
        if (getStageState(p, 'g_sens').realDate) {
          tSensReady = parseDate(getStageState(p, 'g_sens').realDate);
          tSensStart = addDays(tSensReady, -(dLocal + dMinrex));
        } else {
          const targetS = needsConsularLeg && tCitaLeg ? tCitaLeg : tMainCita;
          tSensStart = p.optimizarSensibles
            ? maxDateOf(tStart, addDays(targetS, -(dLocal + dMinrex)))
            : tStart;
          tSensReady = addDays(tSensStart, dLocal + dMinrex);
        }
        tSensIssued = addDays(tSensStart, Math.round(dLocal * 0.6));
      }

      if (isPas) {
        tMainCita = getStageState(p, 'g_cita').realDate
          ? parseDate(getStageState(p, 'g_cita').realDate)
          : maxDateOf(addDays(tCredRecv, dMargenCita), tLitReady || tStart);
        tFinal = getStageState(p, 'g_pas_end').realDate
          ? parseDate(getStageState(p, 'g_pas_end').realDate)
          : addDays(tMainCita, dPasWait);
      } else if (hasResolutionPhase) {
        tFinal = getStageState(p, 'g_res').realDate
          ? parseDate(getStageState(p, 'g_res').realDate)
          : addDays(tMainCita, dLitWait);
      } else {
        tFinal = tMainCita;
      }
    } else {
      const target = parseDate(p.refDate);
      if ((hasResolutionPhase || isPas) && p.backwardTarget === 'final') {
        tFinal = target;
        tMainCita = addDays(tFinal, -(isPas ? dPasWait : dLitWait));
      } else {
        tMainCita = target;
        tFinal = isPas
          ? addDays(tMainCita, dPasWait)
          : hasResolutionPhase
          ? addDays(tMainCita, dLitWait)
          : tMainCita;
      }

      tCredRecv = addDays(tMainCita, -dMargenCita);
      tCredReq = addDays(tCredRecv, -dCred);

      if (needsConsularLeg) {
        tCitaLeg = addDays(tMainCita, -5);
        tDocsCubaReady = tCitaLeg;
      } else {
        tDocsCubaReady = tMainCita;
      }
      if (needsCubaDocs && tDocsCubaReady) {
        tDocsCubaStart = addDays(tDocsCubaReady, -(dLocal + dMinrex));
      }

      if (needsLitES) {
        tLitReady = addDays(tMainCita, -5);
        tLitStart = addDays(tLitReady, -15);
        tLitIssued = addDays(tLitStart, 7);
      }
      if (needsSensibles) {
        const targetS = needsConsularLeg && tCitaLeg ? tCitaLeg : tMainCita;
        tSensReady = targetS;
        tSensStart = addDays(tSensReady, -(dLocal + dMinrex));
        tSensIssued = addDays(tSensStart, Math.round(dLocal * 0.6));
      }

      const allS = [tCredReq];
      if (needsCubaDocs && tDocsCubaStart) allS.push(tDocsCubaStart);
      if (needsConsularLeg && tCitaLeg) {
        allS.push(addDays(tCitaLeg, -(dCredLeg + dTurnoLeg)));
      }
      if (needsLitES && tLitStart) allS.push(tLitStart);
      if (needsSensibles && tSensStart) allS.push(tSensStart);
      tStart = new Date(Math.min(...allS.map((x) => x.getTime())));
    }

    startOverall = tStart;
    mainCita = tMainCita;
    finalDate = tFinal;
    handoffDate = tFinal;

    if (needsCubaDocs && tDocsCubaStart && tDocsCubaReady) {
      stages.push({
        id: 'g_docs',
        lane: 'doc',
        row: 0,
        title: isMat
          ? 'Cert. Matrimonio, Nacimientos y Soltería (MINREX)'
          : isL36
          ? 'Nacimiento Menor + MINREX'
          : 'Certificaciones Cuba (MINJUS/MINREX)',
        start: tDocsCubaStart,
        end: tDocsCubaReady,
        color: '#ea580c',
        desc: 'Obtención de certificaciones locales en Cuba y legalización en MINREX.',
        checks: [
          {
            id: 'd1',
            label: isMat
              ? 'Certificado de matrimonio + nacimientos ambos contrayentes + fe de soltería'
              : 'Certificaciones cubanas solicitadas y legalizadas en MINREX',
          },
          ...(isL36 && p.requierePoderProgenitor
            ? [
                {
                  id: 'd2',
                  label:
                    'Poder notarial / autorización de ambos progenitores legalizada',
                },
              ]
            : []),
        ],
      });
    }

    if (needsSensibles && tSensStart && tSensReady && tSensIssued) {
      const sensExp = addDays(tSensIssued, dVigSens);
      stages.push({
        id: 'g_sens',
        lane: 'doc',
        row: 1,
        title: 'Penales + Certificado Médico (MINREX)',
        start: tSensStart,
        end: tSensReady,
        color: '#d97706',
        windowStart: tSensIssued,
        windowEnd: sensExp,
        windowLabel: `Caduca ${formatES(sensExp)}`,
        desc: `Documentos sensibles con vigencia máxima de ${dVigSens} días desde su emisión.`,
        checks: [
          {
            id: 's1',
            label: `Certificado de Antecedentes Penales legalizado (vigencia ${dVigSens}d)`,
          },
          {
            id: 's2',
            label: `Certificado Médico oficial legalizado (vigencia ${dVigSens}d)`,
          },
        ],
      });
      if (tMainCita > sensExp) {
        statusLevel = 'danger';
        alerts.push({
          type: 'danger',
          title: 'Caducidad de Penales / Certificado Médico',
          msg: `Caducan el ${formatES(sensExp)}, antes de la cita del ${formatES(
            tMainCita
          )}.`,
        });
      }
    }

    if (needsLitES && tLitStart && tLitReady && tLitIssued) {
      const litExp = addDays(tLitIssued, dVigLit);
      stages.push({
        id: 'g_lites',
        lane: 'doc',
        row: isPas ? 0 : 2,
        title: isPas
          ? 'Literal Nacimiento Española p/ Pasaporte'
          : 'Certificado Literal Español',
        start: tLitStart,
        end: tLitReady,
        color: '#7c3aed',
        windowStart: tLitIssued,
        windowEnd: litExp,
        windowLabel: `Vigencia 6m (${formatES(litExp)})`,
        desc: `Certificado literal español con vigencia máxima de ${dVigLit} días (6 meses).`,
        checks: [
          {
            id: 'l1',
            label: isPas
              ? 'Literal española expedida específicamente para Pasaporte (<= 6 meses)'
              : 'Certificado Literal de nacimiento español del progenitor/contrayente',
          },
        ],
      });
      if (tMainCita > litExp) {
        if (statusLevel !== 'danger') statusLevel = 'warn';
        alerts.push({
          type: 'amber',
          title: 'Riesgo de Caducidad: Literal Española',
          msg: `Supera los ${dVigLit} días el ${formatES(
            litExp
          )}, antes de la cita (${formatES(tMainCita)}).`,
        });
      }
    }

    if (needsConsularLeg && tCitaLeg) {
      const legStart = addDays(tCitaLeg, -(dCredLeg + dTurnoLeg));
      stages.push({
        id: 'g_leg',
        lane: 'consular',
        row: 0,
        title: 'Credenciales y Cita de Legalización Consular',
        start: legStart,
        end: tCitaLeg,
        color: '#1d4ed8',
        desc: 'Solicitud de credenciales y cita presencial para legalización consular de documentos cubanos.',
        checks: [
          {
            id: 'lg1',
            label: 'Credenciales de legalización recibidas y turno confirmado',
          },
          {
            id: 'lg2',
            label: 'Documentos con sello MINREX presentados en Consulado',
          },
        ],
      });
      if (tDocsCubaReady && tDocsCubaReady > tCitaLeg) {
        statusLevel = 'danger';
        alerts.push({
          type: 'danger',
          title: 'Cuello de Botella MINREX',
          msg: `MINREX termina el ${formatES(
            tDocsCubaReady
          )}, después de la cita de legalización (${formatES(tCitaLeg)}).`,
        });
      }
    }

    stages.push({
      id: 'g_cred',
      lane: 'consular',
      row: 1,
      title: `Credenciales / Acceso ${TRAMITE_META[t].short}`,
      start: tStart,
      end: tCredRecv,
      color: '#2563eb',
      windowStart: tCredRecv,
      windowEnd: addDays(tCredRecv, dVigCred),
      windowLabel: `Vigencia cred. (${dVigCred}d)`,
      desc: 'Espera de credenciales o habilitación de cita principal en Consulado / Centro de Visados.',
      checks: [{ id: 'cr1', label: 'Credenciales recibidas y vigentes' }],
    });

    const pasLocked = isPas && !p.yaTieneLiteralPasaporte && !parentHandoffDate;
    stages.push({
      id: 'g_cita',
      lane: 'consular',
      row: 1,
      title: pasLocked
        ? 'Cita Pasaporte (Falta Literal)'
        : `Cita: ${TRAMITE_META[t].short}`,
      start: tCredRecv,
      end: tMainCita,
      color: '#0284c7',
      locked: pasLocked,
      lockReason:
        "Marca '¿Ya tienes la Literal de Nacimiento española?' para desbloquear la cita de pasaporte.",
      desc: `Turno presencial para ${TRAMITE_META[t].title}.`,
      checks: isPas
        ? [
            {
              id: 'p1',
              label: '2 fotos carné fondo blanco + Alta Consular + Carnet/Tasa',
            },
          ]
        : [
            {
              id: 'ci1',
              label:
                'Expediente completo, fotocopias, formularios firmados y cita impresa',
            },
          ],
    });

    if (isPas || hasResolutionPhase) {
      stages.push({
        id: isPas ? 'g_pas_end' : 'g_res',
        lane: 'consular',
        row: 2,
        title: isPas
          ? 'Emisión y Entrega Pasaporte Español'
          : 'Inscripción Registral / Resolución',
        start: tMainCita,
        end: tFinal,
        color: '#059669',
        desc: isPas
          ? 'Entrega del primer pasaporte español.'
          : 'Resolución e inscripción en el Registro Civil Consular.',
        checks: [
          {
            id: 'fn1',
            label: isPas
              ? 'Pasaporte recogido y verificado'
              : 'Inscripción completada y Literal española disponible',
          },
        ],
      });
    }

    if (pasLocked) {
      statusLevel = 'danger';
      alerts.push({
        type: 'danger',
        title: 'Pasaporte Bloqueado sin Literal Española',
        msg: 'Debes contar con tu nacimiento inscrito y Literal española vigente antes de agendar el Pasaporte.',
      });
    }

    if (usesPostRes) {
      const lim = addDays(parseDate(p.resolucionDate), dPostRes);
      milestones.push({
        date: lim,
        label: 'Límite Extranjería',
        color: '#dc2626',
      });
      if (tCredReq > lim) {
        statusLevel = 'danger';
        alerts.push({
          type: 'danger',
          title: 'Plazo Post-Resolución Vencido',
          msg: `El límite para pedir cita era el ${formatES(
            lim
          )} (${dPostRes}d tras notificación).`,
        });
      }
    }

    if (p.mode === 'backward' && startOverall < today) {
      statusLevel = 'danger';
      alerts.push({
        type: 'danger',
        title: 'Fecha de Inicio en el Pasado',
        msg: `Para cumplir la fecha objetivo, el trámite debió iniciar el ${formatES(
          startOverall
        )}.`,
      });
    }

    if (parentProfile && parentHandoffDate) {
      alerts.push({
        type: 'purple',
        title: `Encadenado desde ${parentProfile.name}`,
        msg: `Habilitado al recibir inscripción/literal el ${formatES(
          parentHandoffDate
        )}.`,
      });
    }

    if (statusLevel === 'ok') {
      alerts.unshift({
        type: 'success',
        title: 'Sincronía Óptima',
        msg: `Todos los documentos convergen vigentes para la cita del ${formatES(
          tMainCita
        )}.`,
      });
    }

    milestones.push({
      date: tMainCita,
      label: TRAMITE_META[t].short,
      color: '#0284c7',
    });
    if (tFinal > tMainCita) {
      milestones.push({
        date: tFinal,
        label: 'Fin / Inscripción',
        color: '#059669',
      });
    }

    if (needsConsularLeg) {
      bottleneck = 'Legalización Consular / MINREX';
    } else if (needsSensibles) {
      bottleneck = 'Vigencia Documentos Sensibles (90d)';
    } else {
      bottleneck = 'Credenciales / Cita Consular';
    }
  }

  return {
    startOverall,
    mainCita,
    handoffDate,
    finalDate,
    totalDays: Math.max(1, diffDays(startOverall, finalDate)),
    statusLevel,
    bottleneck,
    stages,
    milestones,
    alerts,
    parentProfile,
    parentHandoffDate,
  };
}

export function buildFamilyExportText(profiles: FamilyProfile[]): string {
  let out = `CRONOCONSULADO — RESUMEN DE RUTA CRÍTICA FAMILIAR\nGenerado el: ${formatES(
    todayLocal()
  )}\n========================================================\n\n`;
  profiles.forEach((prof, idx) => {
    const pl = computePlan(prof, profiles);
    out += `${idx + 1}. ${prof.name.toUpperCase()} (${prof.role}) — ${
      TRAMITE_META[prof.tramiteType].title
    }\n`;
    out += `   Modo: ${
      prof.mode === 'forward' ? 'Hacia Adelante' : 'Inverso'
    } | Inicio: ${formatES(pl.startOverall)} | Meta final: ${formatES(
      pl.finalDate
    )}\n`;
    if (pl.parentProfile && pl.parentHandoffDate) {
      out += `   Encadenado tras: ${pl.parentProfile.name} (${formatES(
        pl.parentHandoffDate
      )})\n`;
    }
    out += `   Fases:\n`;
    pl.stages.forEach((s) => {
      const st = getStageState(prof, s.id);
      out += `     - [${st.done ? 'X' : ' '}] ${s.title}: ${formatES(s.end)}${
        st.realDate ? ' (Fecha Real)' : ''
      }${s.locked ? ' [BLOQUEADA]' : ''}\n`;
    });
    out += `\n`;
  });
  return out;
}
