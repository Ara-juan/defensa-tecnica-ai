import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  MessageCircle,
  UserCheck,
  XCircle,
} from "lucide-react";
import { registrarDecisionInstructor } from "../services/api";
import {
  construirEnlaceDefensa,
  construirUrlCorreo,
  construirUrlWhatsApp,
} from "./InstructorDashboard";

const ETIQUETAS_DICTAMEN = {
  APROBADO: "APROBADO — Evidencia Validada",
  REFUERZO_ASIGNADO: "REFUERZO ASIGNADO — Cápsula Técnica",
  SUSTENTACION_REQUERIDA: "SUSTENTACIÓN ORAL REQUERIDA",
  PENDIENTE: "PENDIENTE DE REVISIÓN",
};

export default function VerdictReport({
  resultado,
  modoInstructor = false,
  instructorKey = "",
  onVolver,
}) {
  const sesionId = resultado.sesion_id || resultado.id;
  const diag = resultado.diagnostico_ia;
  const telemetria = resultado.telemetria || {
    cambios_pestana: 0,
    pegados_detectados: 0,
    tiempos_segundos: [],
  };

  const [decisionActual, setDecisionActual] = useState(
    resultado.decision_instructor || "PENDIENTE"
  );
  const [decision, setDecision] = useState(
    resultado.decision_instructor && resultado.decision_instructor !== "PENDIENTE"
      ? resultado.decision_instructor
      : diag?.veredicto_sugerido === "APROBAR_EVIDENCIA"
      ? "APROBADO"
      : diag?.veredicto_sugerido === "CAPSULA_REFUERZO"
      ? "REFUERZO_ASIGNADO"
      : "SUSTENTACION_REQUERIDA"
  );
  const [observacion, setObservacion] = useState(resultado.observacion_instructor || "");
  const [guardando, setGuardando] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(
    resultado.estado === "CALIFICADA" ||
      (resultado.decision_instructor && resultado.decision_instructor !== "PENDIENTE")
  );
  const [errorGuardar, setErrorGuardar] = useState("");
  const [copiado, setCopiado] = useState(false);

  if (!diag) return null;

  function renderBadgeVeredicto() {
    if (diag.veredicto_sugerido === "APROBAR_EVIDENCIA") {
      return (
        <span className="badge-verdict badge-ok">
          <CheckCircle2 size={15} /> Recomendación IA: Aprobar Evidencia
        </span>
      );
    }
    if (diag.veredicto_sugerido === "CAPSULA_REFUERZO") {
      return (
        <span className="badge-verdict badge-warn">
          <AlertTriangle size={15} /> Recomendación IA: Asignar Cápsula de Refuerzo
        </span>
      );
    }
    return (
      <span className="badge-verdict badge-danger">
        <XCircle size={15} /> Recomendación IA: Citar a Sustentación Oral
      </span>
    );
  }

  async function handleGuardarDecision(e) {
    e.preventDefault();
    setGuardando(true);
    setErrorGuardar("");
    try {
      const resp = await registrarDecisionInstructor(
        sesionId,
        {
          decision_instructor: decision,
          observacion_instructor: observacion,
        },
        instructorKey
      );
      setDecisionActual(resp.decision_instructor || decision);
      setGuardadoOk(true);
    } catch (err) {
      setErrorGuardar(err.message || "No se pudo registrar el dictamen.");
    } finally {
      setGuardando(false);
    }
  }

  function copiarEnlaceReporte() {
    navigator.clipboard.writeText(construirEnlaceDefensa(sesionId));
    setCopiado(true);
    setTimeout(() => setCopiado(false), 2500);
  }

  const enlacePublico = construirEnlaceDefensa(sesionId);
  const etiquetaOficial = ETIQUETAS_DICTAMEN[decisionActual] || decisionActual;
  const mensajeNotificacion =
    `Hola ${resultado.estudiante_nombre}, tu Defensa Técnica Relámpago (${resultado.lenguaje}) ya fue calificada.\n` +
    `• Dictamen oficial: ${etiquetaOficial}\n` +
    `• Índice de autoría: ${diag.indice_autoria}%\n` +
    (observacion ? `• Observación del instructor: ${observacion}\n` : "") +
    `Consulta tu acta completa aquí: ${enlacePublico}`;

  return (
    <div className="cards-stack">
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">
            Informe de Auditoría Técnica — {resultado.estudiante_nombre}
          </span>
          {onVolver && (
            <button type="button" className="btn btn-secondary" onClick={onVolver}>
              <ArrowLeft size={15} />
              {modoInstructor ? "Volver a la tabla" : "Salir"}
            </button>
          )}
        </div>

        {/* Banner de Dictamen Oficial visible cuando ya fue calificada */}
        {decisionActual !== "PENDIENTE" && (
          <div
            className="audit-item"
            style={{
              marginBottom: "1rem",
              borderColor:
                decisionActual === "APROBADO"
                  ? "var(--status-ok)"
                  : decisionActual === "REFUERZO_ASIGNADO"
                  ? "#fbbf24"
                  : "#f87171",
            }}
          >
            <div className="audit-item-header">
              <span>Dictamen Oficial del Instructor</span>
              <strong>{etiquetaOficial}</strong>
            </div>
            {observacion && (
              <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                Observación: {observacion}
              </p>
            )}
          </div>
        )}

        <div className="verdict-hero">
          <div className="score-card">
            <div className="score-value">{diag.indice_autoria}%</div>
            <div className="score-label">Índice de Autoría Verificada</div>
          </div>

          <div>
            {renderBadgeVeredicto()}
            <p style={{ marginBottom: "0.75rem" }}>{diag.resumen_ejecutivo}</p>
            <div className="telemetry-strip">
              <span className="telemetry-tag">
                Cambios de pestaña: <strong>{telemetria.cambios_pestana}</strong>
              </span>
              <span className="telemetry-tag">
                Pegados detectados: <strong>{telemetria.pegados_detectados}</strong>
              </span>
              <span className="telemetry-tag">
                Tiempos por pregunta:{" "}
                <strong>{(telemetria.tiempos_segundos || []).map((t) => `${t}s`).join(" / ")}</strong>
              </span>
            </div>
          </div>
        </div>

        {diag.alertas_integridad?.length > 0 && (
          <div className="field-group">
            <span className="field-label">Alertas de integridad y consistencia:</span>
            <ul style={{ paddingLeft: "1.2rem", color: "#fbbf24", fontSize: "0.88rem" }}>
              {diag.alertas_integridad.map((alerta, idx) => (
                <li key={idx}>{alerta}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="split-workspace">
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Contraste por Pregunta vs. Código</span>
          </div>
          <div className="cards-stack">
            {diag.analisis_por_pregunta.map((item) => (
              <div key={item.pregunta_id} className="audit-item">
                <div className="audit-item-header">
                  <span>Pregunta #{item.pregunta_id}</span>
                  <span>
                    Coherencia: {item.coherencia_con_codigo} ({item.puntaje}/100)
                  </span>
                </div>
                <p style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
                  {item.evidencia_textual}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="cards-stack">
          <div className="panel">
            <div className="panel-header">
              <span className="panel-title">Dominio por Competencia Técnica</span>
            </div>
            <div className="cards-stack">
              {diag.desglose_competencias.map((comp, idx) => (
                <div key={idx} className="audit-item">
                  <div className="audit-item-header">
                    <span>{comp.competencia}</span>
                    <span>{comp.puntaje}/100</span>
                  </div>
                  <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                    {comp.observacion}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Panel de calificación y envío habilitado ÚNICAMENTE en modoInstructor */}
          {modoInstructor && (
            <form className="panel" onSubmit={handleGuardarDecision}>
              <div className="panel-header">
                <span className="panel-title">
                  <UserCheck size={17} />
                  Calificación Oficial del Instructor (Control Humano)
                </span>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="decision-final">
                  Dictamen oficial en plataforma
                </label>
                <select
                  id="decision-final"
                  className="select-control"
                  value={decision}
                  onChange={(e) => {
                    setDecision(e.target.value);
                    setGuardadoOk(false);
                  }}
                >
                  <option value="APROBADO">Aprobar evidencia</option>
                  <option value="REFUERZO_ASIGNADO">Asignar cápsula de refuerzo</option>
                  <option value="SUSTENTACION_REQUERIDA">Citar a sustentación oral</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="obs-instructor">
                  Observación para el estudiante (opcional)
                </label>
                <input
                  id="obs-instructor"
                  className="input-control"
                  type="text"
                  placeholder="Ej. Dominio sólido en manejo de transacciones y seguridad."
                  value={observacion}
                  onChange={(e) => {
                    setObservacion(e.target.value);
                    setGuardadoOk(false);
                  }}
                />
              </div>

              {errorGuardar && <div className="error-banner">{errorGuardar}</div>}

              <button type="submit" className="btn btn-primary" disabled={guardando}>
                {guardando
                  ? "Guardando y liberando resultado..."
                  : "Confirmar calificación y liberar al estudiante"}
              </button>

              {guardadoOk && (
                <div
                  className="audit-item"
                  style={{
                    marginTop: "1rem",
                    borderColor: "var(--status-ok)",
                    background: "rgba(16, 185, 129, 0.08)",
                  }}
                >
                  <p
                    style={{
                      color: "var(--status-ok)",
                      fontSize: "0.86rem",
                      fontWeight: 600,
                      marginBottom: "0.65rem",
                    }}
                  >
                    Dictamen guardado. El estudiante ya puede consultar su resultado en su enlace o
                    puedes enviárselo directamente:
                  </p>
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <a
                      className="btn btn-primary"
                      href={construirUrlWhatsApp(
                        resultado.contacto_estudiante,
                        mensajeNotificacion
                      )}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <MessageCircle size={15} />
                      Enviar resultado por WhatsApp
                    </a>
                    <a
                      className="btn btn-secondary"
                      href={construirUrlCorreo(
                        resultado.contacto_estudiante,
                        `Resultado Defensa Técnica: ${etiquetaOficial}`,
                        mensajeNotificacion
                      )}
                    >
                      <Mail size={15} />
                      Enviar por Correo
                    </a>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={copiarEnlaceReporte}
                    >
                      {copiado ? <Check size={14} /> : <Copy size={14} />}
                      {copiado ? "Enlace copiado" : "Copiar enlace"}
                    </button>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}