import { useState } from "react";
import CodeSubmission from "./components/CodeSubmission";
import DefenseRoom from "./components/DefenseRoom";
import VerdictReport from "./components/VerdictReport";
import { evaluarDefensa, iniciarDefensa } from "./services/api";

export default function App() {
  const [paso, setPaso] = useState("envio"); // "envio" | "defensa" | "veredicto"
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");

  const [sesion, setSesion] = useState(null);
  const [codigoActual, setCodigoActual] = useState("");
  const [casoDemoActivo, setCasoDemoActivo] = useState(null);
  const [resultadoFinal, setResultadoFinal] = useState(null);

  async function handleIniciar(payload, casoDemo) {
    setCargando(true);
    setError("");
    try {
      const data = await iniciarDefensa(payload);
      setSesion(data);
      setCodigoActual(payload.codigo_fuente);
      setCasoDemoActivo(casoDemo);
      setPaso("defensa");
    } catch (err) {
      setError(err.message || "No se pudo conectar con el servidor de auditoría.");
    } finally {
      setCargando(false);
    }
  }

  async function handleFinalizarDefensa(payloadEvaluacion) {
    setCargando(true);
    setError("");
    try {
      const data = await evaluarDefensa(sesion.sesion_id, payloadEvaluacion);
      setResultadoFinal(data);
      setPaso("veredicto");
    } catch (err) {
      setError(err.message || "Error al evaluar las respuestas de la defensa.");
    } finally {
      setCargando(false);
    }
  }

  function handleReiniciar() {
    setPaso("envio");
    setSesion(null);
    setCodigoActual("");
    setCasoDemoActivo(null);
    setResultadoFinal(null);
    setError("");
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">DT</div>
          <div>
            <div className="brand-title">Defensa Técnica Relámpago</div>
            <div className="brand-subtitle">
              Auditoría de autoría de código y sustentación adaptativa con IA
            </div>
          </div>
        </div>

        <nav className="stepper" aria-label="Progreso de evaluación">
          <span className={`step-pill ${paso === "envio" ? "active" : "done"}`}>
            1. Código
          </span>
          <span
            className={`step-pill ${
              paso === "defensa" ? "active" : paso === "veredicto" ? "done" : ""
            }`}
          >
            2. Defensa (3 min)
          </span>
          <span className={`step-pill ${paso === "veredicto" ? "active" : ""}`}>
            3. Veredicto
          </span>
        </nav>
      </header>

      <main className="main-container">
        {paso === "envio" && (
          <CodeSubmission
            onIniciar={handleIniciar}
            cargando={cargando}
            error={error}
          />
        )}

        {paso === "defensa" && sesion && (
          <DefenseRoom
            sesion={sesion}
            codigoFuente={codigoActual}
            casoDemo={casoDemoActivo}
            onFinalizarDefensa={handleFinalizarDefensa}
            evaluando={cargando}
            error={error}
          />
        )}

        {paso === "veredicto" && resultadoFinal && (
          <VerdictReport
            resultado={resultadoFinal}
            onReiniciar={handleReiniciar}
          />
        )}
      </main>
    </div>
  );
}