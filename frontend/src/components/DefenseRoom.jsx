import { useEffect, useRef, useState } from "react";
import { Clock, Send, ShieldAlert, Wand2 } from "lucide-react";
import CodeViewer from "./CodeViewer";

const SEGUNDOS_POR_PREGUNTA = 60;

const RESPUESTAS_DEMO_POR_FIRMA = [
  {
    firma: "correo_normalizado = payload.correo.strip().lower()",
    respuestas: [
      "Normalizamos el correo con strip y lower antes de consultar o guardar para evitar duplicados por mayúsculas o espacios accidentales, y hasheamos la contraseña con bcrypt antes de instanciar el modelo para nunca almacenar texto plano en memoria ni en base de datos.",
      "El bloque try/except captura IntegrityError cuando la restricción UNIQUE del correo falla en PostgreSQL; llamamos a db.rollback() para limpiar la transacción fallida en la sesión de SQLAlchemy antes de lanzar el HTTP 409.",
      "Devolvemos únicamente id y correo en lugar del objeto nuevo_usuario completo para no exponer el campo password_hash ni metadatos internos en la respuesta JSON de la API.",
    ],
  },
  {
    firma: "const controller = new AbortController()",
    respuestas: [
      "Pues porque así funciona React para pedir datos de una API cuando cambian las variables.",
      "El setTimeout espera un rato y luego hace el fetch normal.",
      "El return limpia el componente cuando se cierra.",
    ],
  },
];

export default function DefenseRoom({
  sesion,
  codigoFuente,
  onFinalizarDefensa,
  evaluando,
  error,
}) {
  const [indiceActual, setIndiceActual] = useState(0);
  const [respuestaActual, setRespuestaActual] = useState("");
  const [respuestasAcumuladas, setRespuestasAcumuladas] = useState([]);
  const [segundosRestantes, setSegundosRestantes] = useState(SEGUNDOS_POR_PREGUNTA);

  const [cambiosPestana, setCambiosPestana] = useState(0);
  const [pegadosDetectados, setPegadosDetectados] = useState(0);
  const tiemposRef = useRef([]);

  const preguntas = sesion.preguntas || [];
  const preguntaActiva = preguntas[indiceActual];

  const demoDetectada = RESPUESTAS_DEMO_POR_FIRMA.find((d) =>
    (codigoFuente || "").includes(d.firma)
  );

  // Detector real de abandono de pestaña
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden) {
        setCambiosPestana((prev) => prev + 1);
      }
    }
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, []);

  // Temporizador estricto por pregunta
  useEffect(() => {
    if (evaluando || !preguntaActiva) return;

    const interval = setInterval(() => {
      setSegundosRestantes((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          avanzarPregunta(true);
          return SEGUNDOS_POR_PREGUNTA;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [indiceActual, evaluando]);

  function avanzarPregunta(porTiempoAgotado = false) {
    const tiempoUsado = SEGUNDOS_POR_PREGUNTA - segundosRestantes;
    tiemposRef.current = [...tiemposRef.current, Math.max(1, tiempoUsado)];

    const textoLimpio = respuestaActual.trim();
    const nuevaEntrada = {
      pregunta_id: preguntaActiva.id,
      respuesta:
        textoLimpio ||
        (porTiempoAgotado ? "[Tiempo agotado sin respuesta]" : "[Sin respuesta]"),
    };

    const actualizadas = [...respuestasAcumuladas, nuevaEntrada];
    setRespuestasAcumuladas(actualizadas);
    setRespuestaActual("");

    if (indiceActual + 1 < preguntas.length) {
      setIndiceActual((prev) => prev + 1);
      setSegundosRestantes(SEGUNDOS_POR_PREGUNTA);
    } else {
      onFinalizarDefensa({
        respuestas: actualizadas,
        telemetria: {
          cambios_pestana: cambiosPestana,
          pegados_detectados: pegadosDetectados,
          tiempos_segundos: tiemposRef.current,
        },
      });
    }
  }

  function autocompletarRespuestaDemo() {
    if (demoDetectada?.respuestas?.[indiceActual]) {
      setRespuestaActual(demoDetectada.respuestas[indiceActual]);
    }
  }

  if (!preguntaActiva) return null;

  return (
    <div>
      {error && <div className="error-banner">{error}</div>}

      <div className="split-workspace">
        <CodeViewer
          codigo={codigoFuente}
          lineaInicio={preguntaActiva.linea_inicio}
          lineaFin={preguntaActiva.linea_fin}
          lenguaje={sesion.lenguaje}
        />

        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">
              Pregunta {indiceActual + 1} de {preguntas.length}
            </span>
            <div className={`timer-box ${segundosRestantes <= 15 ? "urgent" : ""}`}>
              <Clock size={16} />
              <span>00:{String(segundosRestantes).padStart(2, "0")}</span>
            </div>
          </div>

          <div className="telemetry-strip">
            <span className="telemetry-tag">
              Estudiante: <strong>{sesion.estudiante_nombre}</strong>
            </span>
            <span className="telemetry-tag">
              Complejidad: <strong>{sesion.nivel_complejidad}</strong>
            </span>
            <span className={`telemetry-tag ${cambiosPestana > 0 ? "flagged" : ""}`}>
              Cambios de pestaña: <strong>{cambiosPestana}</strong>
            </span>
            <span className={`telemetry-tag ${pegadosDetectados > 0 ? "flagged" : ""}`}>
              Pegados externos: <strong>{pegadosDetectados}</strong>
            </span>
          </div>

          <span className="focus-badge">
            Foco técnico: {preguntaActiva.foco_tecnico} (Líneas {preguntaActiva.linea_inicio}–{preguntaActiva.linea_fin})
          </span>

          <p className="question-prompt">{preguntaActiva.pregunta}</p>

          <div className="field-group">
            <label className="field-label" htmlFor="respuesta-estudiante">
              Explica con tus propias palabras la razón técnica de este bloque:
            </label>
            <textarea
              id="respuesta-estudiante"
              className="textarea-control"
              rows={6}
              placeholder="Escribe tu sustentación técnica aquí antes de que termine el reloj..."
              value={respuestaActual}
              onChange={(e) => setRespuestaActual(e.target.value)}
              onPaste={() => setPegadosDetectados((prev) => prev + 1)}
              disabled={evaluando}
            />
          </div>

          <div style={{ display: "flex", justifyContent: "space-between", gap: "0.75rem", flexWrap: "wrap" }}>
            {demoDetectada ? (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={autocompletarRespuestaDemo}
                disabled={evaluando}
              >
                <Wand2 size={14} />
                Rellenar respuesta de este caso demo
              </button>
            ) : (
              <span className="brand-subtitle" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                <ShieldAlert size={14} />
                Telemetría de integridad activa
              </span>
            )}

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => avanzarPregunta(false)}
              disabled={evaluando}
            >
              <Send size={15} />
              {evaluando
                ? "Enviando sustentación al instructor..."
                : indiceActual + 1 < preguntas.length
                ? "Confirmar y siguiente pregunta"
                : "Finalizar y enviar al instructor"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}