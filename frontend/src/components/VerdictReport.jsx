import { useState } from "react";
import { CheckCircle2, AlertTriangle, XCircle, RotateCcw, UserCheck, Lock, Unlock } from "lucide-react";
import { registrarDecisionInstructor, verificarClaveInstructor } from "../services/api";

const STORAGE_KEY_INSTRUCTOR = "defensa_instructor_key";

export default function VerdictReport({ resultado, onReiniciar }) {
  const { diagnostico_ia: diag, telemetria, sesion_id, estudiante_nombre } = resultado;

  const [instructorKey, setInstructorKey] = useState(
    () => sessionStorage.getItem(STORAGE_KEY_INSTRUCTOR) || ""
  );
  const [esInstructor, setEsInstructor] = useState(
    () => Boolean(sessionStorage.getItem(STORAGE_KEY_INSTRUCTOR))
  );
  const [claveInput, setClaveInput] = useState("");
  const [verificandoClave, setVerificandoClave] = useState(false);
  const [errorInstructor, setErrorInstructor] = useState("");

  const [decisionActual, setDecisionActual] = useState(
    resultado.decision_instructor || "PENDIENTE"
  );
  const [decision, setDecision] = useState(
    resultado.decision_instructor !== "PENDIENTE"
      ? resultado.decision_instructor
      : diag.veredicto_sugerido === "APROBAR_EVIDENCIA"
      ? "APROBADO"
      : diag.veredicto_sugerido === "CAPSULA_REFUERZO"
      ? "REFUERZO_ASIGNADO"
      : "SUSTENTACION_REQUERIDA"
  );
  const [observacion, setObservacion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [guardadoOk, setGuardadoOk] = useState(false);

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

  async function handleDesbloquearInstructor(e) {
    e.preventDefault();
    const claveLimpia = claveInput.trim();
    if (!claveLimpia) return;

    setVerificandoClave(true);
    setErrorInstructor("");
    try {
      await verificarClaveInstructor(claveLimpia);
      sessionStorage.setItem(STORAGE_KEY_INSTRUCTOR, claveLimpia);
      setInstructorKey(claveLimpia);
      setEsInstructor(true);
      setClaveInput("");
    } catch (err) {
      setErrorInstructor(err.message || "Clave de instructor inválida.");
    } finally {
      setVerificandoClave(false);
    }
  }

  function handleBloquearInstructor() {
    sessionStorage.removeItem(STORAGE_KEY_INSTRUCTOR);
    setInstructorKey("");
    setEsInstructor(false);
    setGuardadoOk(false);
    setErrorInstructor("");
  }

  async function handleGuardarDecision(e) {
    e.preventDefault();
    setGuardando(true);
    setGuardadoOk(false);
    setErrorInstructor("");
    try {
      const resp = await registrarDecisionInstructor(
        sesion_id,
        {
          decision_instructor: decision,
          observacion_instructor: observacion,
        },
        instructorKey
      );
      setDecisionActual(resp.decision_instructor || decision);
      setGuardadoOk(true);
    } catch (err) {
      setErrorInstructor(err.message || "No autorizado para registrar dictamen.");
      if (err.message?.toLowerCase().includes("denegado")) {
        sessionStorage.removeItem(STORAGE_KEY_INSTRUCTOR);
        setInstructorKey("");
        setEsInstructor(false);
      }
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="cards-stack">
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">
            Informe de Auditoría Técnica — {estudiante_nombre}
          </span>
          <button type="button" className="btn btn-secondary" onClick={onReiniciar}>
            <RotateCcw size={15} />
            Nueva evaluación
          </button>
        </div>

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
                <strong>{telemetria.tiempos_segundos.map((t) => `${t}s`).join(" / ")}</strong>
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

          {!esInstructor ? (
            <form className="panel" onSubmit={handleDesbloquearInstructor}>
              <div className="panel-header">
                <span className="panel-title">
                  <Lock size={17} />
                  Validación Final del Instructor (Solo Administrador)
                </span>
              </div>

              <div className="audit-item" style={{ marginBottom: "1rem" }}>
                <div className="audit-item-header">
                  <span>Estado en plataforma</span>
                  <strong>{decisionActual}</strong>
                </div>
                <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                  Esta sección está restringida al rol de instructor. Tu evidencia ya fue registrada
                  y queda pendiente de dictamen oficial.
                </p>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="clave-instructor">
                  Clave de acceso del instructor
                </label>
                <input
                  id="clave-instructor"
                  className="input-control"
                  type="password"
                  placeholder="Ingresa la clave de administrador para calificar"
                  value={claveInput}
                  onChange={(e) => {
                    setClaveInput(e.target.value);
                    setErrorInstructor("");
                  }}
                />
              </div>

              <button
                type="submit"
                className="btn btn-secondary"
                disabled={verificandoClave || !claveInput.trim()}
              >
                <Unlock size={15} />
                {verificandoClave ? "Verificando..." : "Desbloquear panel del instructor"}
              </button>

              {errorInstructor && (
                <p style={{ color: "#f87171", fontSize: "0.85rem", marginTop: "0.65rem" }}>
                  {errorInstructor}
                </p>
              )}
            </form>
          ) : (
            <form className="panel" onSubmit={handleGuardarDecision}>
              <div className="panel-header">
                <span className="panel-title">
                  <UserCheck size={17} />
                  Validación Final del Instructor (Control Humano)
                </span>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleBloquearInstructor}
                >
                  <Lock size={14} />
                  Bloquear
                </button>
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
                  Observación para el historial del estudiante (opcional)
                </label>
                <input
                  id="obs-instructor"
                  className="input-control"
                  type="text"
                  placeholder="Ej. Dominio sólido en manejo de transacciones y seguridad."
                  value={observacion}
                  onChange={(e) => setObservacion(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-primary" disabled={guardando}>
                {guardando ? "Guardando..." : "Confirmar dictamen del instructor"}
              </button>

              {errorInstructor && (
                <p style={{ color: "#f87171", fontSize: "0.85rem", marginTop: "0.65rem" }}>
                  {errorInstructor}
                </p>
              )}

              {guardadoOk && (
                <p style={{ color: "var(--status-ok)", fontSize: "0.85rem", marginTop: "0.65rem" }}>
                  Dictamen registrado en la base de datos correctamente.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}