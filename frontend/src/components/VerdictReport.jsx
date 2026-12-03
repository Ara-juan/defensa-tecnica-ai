import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Mail,
  MessageCircle,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
  UserCheck,
  XCircle,
} from "lucide-react";
import { registrarDecisionInstructor } from "../services/api";
import {
  construirEnlaceDefensa,
  construirUrlCorreo,
  construirUrlWhatsApp,
} from "./InstructorDashboard";

const STORAGE_KEY_DICTAMENES = "defensa_catalogo_dictamenes";
const OPCION_PERSONALIZADA = "__PERSONALIZADO__";

const DICTAMENES_PREDETERMINADOS = [
  { valor: "APROBADO", etiqueta: "Aprobar evidencia" },
  { valor: "REFUERZO_ASIGNADO", etiqueta: "Asignar cápsula de refuerzo" },
  { valor: "SUSTENTACION_REQUERIDA", etiqueta: "Citar a sustentación oral" },
];

const ETIQUETAS_BASE = {
  APROBADO: "APROBADO — Evidencia Validada",
  REFUERZO_ASIGNADO: "REFUERZO ASIGNADO — Cápsula Técnica",
  SUSTENTACION_REQUERIDA: "SUSTENTACIÓN ORAL REQUERIDA",
  PENDIENTE: "PENDIENTE DE REVISIÓN",
};

function leerCatalogoDictamenes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DICTAMENES);
    if (!raw) return DICTAMENES_PREDETERMINADOS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Fallback a predeterminados
  }
  return DICTAMENES_PREDETERMINADOS;
}

function guardarCatalogoDictamenes(lista) {
  localStorage.setItem(STORAGE_KEY_DICTAMENES, JSON.stringify(lista));
}

export function formatearEtiquetaDictamen(valor) {
  if (!valor || valor === "PENDIENTE") return ETIQUETAS_BASE.PENDIENTE;
  if (ETIQUETAS_BASE[valor]) return ETIQUETAS_BASE[valor];

  const catalogo = leerCatalogoDictamenes();
  const encontrado = catalogo.find((item) => item.valor === valor);
  return encontrado ? encontrado.etiqueta : valor;
}

function obtenerColorBordeDictamen(valor) {
  const normalizado = (valor || "").toUpperCase();
  if (normalizado === "APROBADO" || normalizado.startsWith("APROBAD")) {
    return "var(--status-ok)";
  }
  if (
    normalizado === "REFUERZO_ASIGNADO" ||
    normalizado.includes("REFUERZO") ||
    normalizado.includes("OBSERVACI")
  ) {
    return "#fbbf24";
  }
  if (
    normalizado === "SUSTENTACION_REQUERIDA" ||
    normalizado.includes("SUSTENTACI") ||
    normalizado.includes("RECHAZ") ||
    normalizado.includes("NO APROBAD")
  ) {
    return "#f87171";
  }
  return "var(--accent-primary, #3b82f6)";
}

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

  const [opcionesDictamen, setOpcionesDictamen] = useState(() => leerCatalogoDictamenes());
  const [editandoLista, setEditandoLista] = useState(false);
  const [nuevaOpcionTexto, setNuevaOpcionTexto] = useState("");

  const valorSugeridoInicial =
    resultado.decision_instructor && resultado.decision_instructor !== "PENDIENTE"
      ? resultado.decision_instructor
      : diag?.veredicto_sugerido === "APROBAR_EVIDENCIA"
      ? "APROBADO"
      : diag?.veredicto_sugerido === "CAPSULA_REFUERZO"
      ? "REFUERZO_ASIGNADO"
      : "SUSTENTACION_REQUERIDA";

  const existeEnListaInicial = leerCatalogoDictamenes().some(
    (item) => item.valor === valorSugeridoInicial
  );

  const [seleccionLista, setSeleccionLista] = useState(
    existeEnListaInicial ? valorSugeridoInicial : OPCION_PERSONALIZADA
  );
  const [dictamenPersonalizado, setDictamenPersonalizado] = useState(
    existeEnListaInicial ? "" : valorSugeridoInicial
  );

  const [decisionActual, setDecisionActual] = useState(
    resultado.decision_instructor || "PENDIENTE"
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

  function handleAgregarOpcionLista() {
    const texto = nuevaOpcionTexto.trim();
    if (texto.length < 2) return;

    const yaExiste = opcionesDictamen.some(
      (item) =>
        item.valor.toLowerCase() === texto.toLowerCase() ||
        item.etiqueta.toLowerCase() === texto.toLowerCase()
    );
    if (yaExiste) {
      setNuevaOpcionTexto("");
      return;
    }

    const actualizada = [...opcionesDictamen, { valor: texto, etiqueta: texto }];
    setOpcionesDictamen(actualizada);
    guardarCatalogoDictamenes(actualizada);
    setSeleccionLista(texto);
    setNuevaOpcionTexto("");
    setGuardadoOk(false);
  }

  function handleEliminarOpcionLista(valorEliminar) {
    const actualizada = opcionesDictamen.filter((item) => item.valor !== valorEliminar);
    setOpcionesDictamen(actualizada);
    guardarCatalogoDictamenes(actualizada);

    if (seleccionLista === valorEliminar) {
      setSeleccionLista(actualizada.length > 0 ? actualizada[0].valor : OPCION_PERSONALIZADA);
    }
    setGuardadoOk(false);
  }

  function handleRestaurarLista() {
    setOpcionesDictamen(DICTAMENES_PREDETERMINADOS);
    guardarCatalogoDictamenes(DICTAMENES_PREDETERMINADOS);
    setSeleccionLista(DICTAMENES_PREDETERMINADOS[0].valor);
    setGuardadoOk(false);
  }

  async function handleGuardarDecision(e) {
    e.preventDefault();
    const decisionFinal =
      seleccionLista === OPCION_PERSONALIZADA
        ? dictamenPersonalizado.trim()
        : seleccionLista.trim();

    if (decisionFinal.length < 2) {
      setErrorGuardar("Selecciona un dictamen de la lista o escribe uno personalizado.");
      return;
    }

    setGuardando(true);
    setErrorGuardar("");
    try {
      const resp = await registrarDecisionInstructor(
        sesionId,
        {
          decision_instructor: decisionFinal,
          observacion_instructor: observacion,
        },
        instructorKey
      );
      setDecisionActual(resp.decision_instructor || decisionFinal);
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
  const etiquetaOficial = formatearEtiquetaDictamen(decisionActual);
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
              borderColor: obtenerColorBordeDictamen(decisionActual),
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
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setEditandoLista((prev) => !prev)}
                >
                  <Settings2 size={14} />
                  {editandoLista ? "Listo" : "Editar opciones"}
                </button>
              </div>

              {/* Gestor para agregar o quitar dictámenes de la lista reutilizable */}
              {editandoLista && (
                <div className="audit-item" style={{ marginBottom: "1rem" }}>
                  <div className="audit-item-header">
                    <span>Opciones disponibles en tu lista</span>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ padding: "0.25rem 0.55rem", fontSize: "0.75rem" }}
                      onClick={handleRestaurarLista}
                    >
                      <RotateCcw size={12} />
                      Restaurar base
                    </button>
                  </div>

                  {opcionesDictamen.length === 0 ? (
                    <p
                      style={{
                        fontSize: "0.82rem",
                        color: "var(--text-secondary)",
                        marginBottom: "0.65rem",
                      }}
                    >
                      La lista está vacía. Agrega nuevas opciones abajo o usa dictamen
                      personalizado.
                    </p>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.4rem",
                        marginBottom: "0.75rem",
                      }}
                    >
                      {opcionesDictamen.map((opcion) => (
                        <div
                          key={opcion.valor}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "0.5rem",
                            padding: "0.4rem 0.65rem",
                            borderRadius: "var(--radius-sm)",
                            backgroundColor: "var(--bg-code)",
                            border: "1px solid var(--border-subtle)",
                            fontSize: "0.84rem",
                          }}
                        >
                          <span>{opcion.etiqueta}</span>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            style={{ padding: "0.2rem 0.45rem", color: "#f87171" }}
                            title="Quitar de la lista"
                            onClick={() => handleEliminarOpcionLista(opcion.valor)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <input
                      className="input-control"
                      type="text"
                      maxLength={120}
                      style={{ flex: "1 1 200px", fontSize: "0.84rem" }}
                      placeholder="Ej. Aprobado con plan de mejora"
                      value={nuevaOpcionTexto}
                      onChange={(e) => setNuevaOpcionTexto(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAgregarOpcionLista();
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: "0.45rem 0.8rem", fontSize: "0.82rem" }}
                      disabled={nuevaOpcionTexto.trim().length < 2}
                      onClick={handleAgregarOpcionLista}
                    >
                      <Plus size={14} />
                      Agregar a la lista
                    </button>
                  </div>
                </div>
              )}

              <div className="field-group">
                <label className="field-label" htmlFor="decision-final">
                  Dictamen oficial en plataforma
                </label>
                <select
                  id="decision-final"
                  className="select-control"
                  value={seleccionLista}
                  onChange={(e) => {
                    setSeleccionLista(e.target.value);
                    setGuardadoOk(false);
                    setErrorGuardar("");
                  }}
                >
                  {opcionesDictamen.map((opcion) => (
                    <option key={opcion.valor} value={opcion.valor}>
                      {opcion.etiqueta}
                    </option>
                  ))}
                  <option value={OPCION_PERSONALIZADA}>
                    Escribir dictamen personalizado...
                  </option>
                </select>
              </div>

              {seleccionLista === OPCION_PERSONALIZADA && (
                <div className="field-group">
                  <label className="field-label" htmlFor="dictamen-custom">
                    Texto del dictamen oficial *
                  </label>
                  <input
                    id="dictamen-custom"
                    className="input-control"
                    type="text"
                    required
                    maxLength={120}
                    placeholder="Ej. Evidencia aprobada tras revisión de repositorio"
                    value={dictamenPersonalizado}
                    onChange={(e) => {
                      setDictamenPersonalizado(e.target.value);
                      setGuardadoOk(false);
                      setErrorGuardar("");
                    }}
                  />
                </div>
              )}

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