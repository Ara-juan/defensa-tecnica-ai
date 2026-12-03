import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ClipboardList,
  Code2,
  Hourglass,
  Moon,
  RefreshCw,
  Sun,
} from "lucide-react";
import DefenseRoom from "./components/DefenseRoom";
import InstructorDashboard from "./components/InstructorDashboard";
import VerdictReport from "./components/VerdictReport";
import { evaluarDefensa, obtenerSesionPublica } from "./services/api";

export default function App() {
  // Tema visual: "dark" | "light"
  const [tema, setTema] = useState(() => localStorage.getItem("dt_theme") || "dark");

  // Rol activo en interfaz: "estudiante" | "instructor"
  const [modoRol, setModoRol] = useState("estudiante");

  // Estados del portal estudiante
  const [codigoSesionInput, setCodigoSesionInput] = useState("");
  const [sesionEstudiante, setSesionEstudiante] = useState(null);
  const [cargandoSesion, setCargandoSesion] = useState(false);
  const [evaluando, setEvaluando] = useState(false);
  const [errorEstudiante, setErrorEstudiante] = useState("");

  // Estados del visor de revisión del instructor
  const [detalleInstructor, setDetalleInstructor] = useState(null);
  const [claveInstructorActiva, setClaveInstructorActiva] = useState("");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", tema);
    localStorage.setItem("dt_theme", tema);
  }, [tema]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const defensaId = params.get("defensa");
    if (defensaId) {
      setModoRol("estudiante");
      setCodigoSesionInput(defensaId);
      cargarSesionEstudiante(defensaId);
    }
  }, []);

  function alternarTema() {
    setTema((prev) => (prev === "dark" ? "light" : "dark"));
  }

  async function cargarSesionEstudiante(idLimpio) {
    const id = (idLimpio || codigoSesionInput).trim();
    if (!id) return;

    setCargandoSesion(true);
    setErrorEstudiante("");
    try {
      const data = await obtenerSesionPublica(id);
      setSesionEstudiante(data);
      const url = new URL(window.location.href);
      url.searchParams.set("defensa", data.sesion_id);
      window.history.replaceState({}, "", url);
    } catch (err) {
      setErrorEstudiante(err.message || "No se encontró la evaluación solicitada.");
      setSesionEstudiante(null);
    } finally {
      setCargandoSesion(false);
    }
  }

  async function handleFinalizarDefensaEstudiante(payloadEvaluacion) {
    if (!sesionEstudiante) return;
    setEvaluando(true);
    setErrorEstudiante("");
    try {
      const resp = await evaluarDefensa(sesionEstudiante.sesion_id, payloadEvaluacion);
      setSesionEstudiante({
        ...sesionEstudiante,
        estado: resp.estado || "EN_REVISION",
      });
    } catch (err) {
      setErrorEstudiante(err.message || "Error al enviar la sustentación.");
    } finally {
      setEvaluando(false);
    }
  }

  function salirDeSesionEstudiante() {
    setSesionEstudiante(null);
    setCodigoSesionInput("");
    setErrorEstudiante("");
    const url = new URL(window.location.href);
    url.searchParams.delete("defensa");
    window.history.replaceState({}, "", url);
  }

  function handleAbrirRevisionInstructor(detalle, key) {
    setDetalleInstructor(detalle);
    setClaveInstructorActiva(key);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <div className="brand-mark" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 32 32" fill="none">
                <path
                  d="M11.5 11L6.5 16L11.5 21"
                  stroke="#FAFAFA"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M20.5 11L25.5 16L20.5 21"
                  stroke="#FAFAFA"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M17.5 8.5L13.5 16.5H18L14.5 23.5"
                  stroke="#10B981"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div>
              <h1 className="brand-title">Defensa Técnica Relámpago</h1>
              <p className="brand-subtitle">
                Evaluación de autoría de código y sustentación técnica cronometrada
              </p>
            </div>
          </div>

          <nav
            aria-label="Selector de rol y tema"
            style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}
          >
            <button
              type="button"
              className={`btn ${modoRol === "estudiante" ? "btn-primary" : "btn-ghost"}`}
              onClick={() => {
                setModoRol("estudiante");
                setDetalleInstructor(null);
              }}
            >
              <Code2 size={15} />
              Portal Estudiante
            </button>

            <button
              type="button"
              className={`btn ${modoRol === "instructor" ? "btn-primary" : "btn-ghost"}`}
              onClick={() => {
                setModoRol("instructor");
                setDetalleInstructor(null);
              }}
            >
              <ClipboardList size={15} />
              Consola Instructor
            </button>

            <button
              type="button"
              className="btn btn-secondary"
              onClick={alternarTema}
              title={tema === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
            >
              {tema === "dark" ? <Sun size={15} /> : <Moon size={15} />}
              {tema === "dark" ? "Tema claro" : "Tema oscuro"}
            </button>
          </nav>
        </div>
      </header>

      <main className="main-container">
        {modoRol === "instructor" ? (
          detalleInstructor ? (
            <VerdictReport
              resultado={detalleInstructor}
              modoInstructor={true}
              instructorKey={claveInstructorActiva}
              onVolver={() => setDetalleInstructor(null)}
            />
          ) : (
            <InstructorDashboard onAbrirRevision={handleAbrirRevisionInstructor} />
          )
        ) : !sesionEstudiante ? (
          <div className="panel" style={{ maxWidth: "560px", margin: "2rem auto" }}>
            <div className="panel-header">
              <span className="panel-title">Acceso a Sustentación Asignada</span>
            </div>
            <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", marginBottom: "1rem" }}>
              Abre el enlace directo enviado por tu instructor o pega aquí el código de sesión de
              tu evaluación para iniciar tu defensa o consultar tu acta calificada.
            </p>

            {errorEstudiante && <div className="error-banner">{errorEstudiante}</div>}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                cargarSesionEstudiante(codigoSesionInput);
              }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="codigo-sesion-est">
                  Código de evaluación (UUID)
                </label>
                <input
                  id="codigo-sesion-est"
                  className="input-control"
                  type="text"
                  required
                  placeholder="Ej. 3fa85f64-5717-4562-b3fc-2c963f66afa6"
                  value={codigoSesionInput}
                  onChange={(e) => setCodigoSesionInput(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn btn-primary"
                disabled={cargandoSesion || !codigoSesionInput.trim()}
              >
                {cargandoSesion ? "Buscando evaluación..." : "Ingresar a mi evaluación"}
              </button>
            </form>
          </div>
        ) : sesionEstudiante.estado === "ASIGNADA" ? (
          <DefenseRoom
            sesion={sesionEstudiante}
            codigoFuente={sesionEstudiante.codigo_fuente}
            onFinalizarDefensa={handleFinalizarDefensaEstudiante}
            evaluando={evaluando}
            error={errorEstudiante}
          />
        ) : sesionEstudiante.estado === "EN_REVISION" ? (
          <div className="panel" style={{ maxWidth: "580px", margin: "2rem auto" }}>
            <div className="panel-header">
              <span className="panel-title">
                <Hourglass size={18} />
                Sustentación Registrada y en Revisión
              </span>
            </div>

            <div className="audit-item" style={{ marginBottom: "1rem" }}>
              <div className="audit-item-header">
                <span>Estudiante: {sesionEstudiante.estudiante_nombre}</span>
                <span className="badge-verdict badge-warn">Pendiente de dictamen</span>
              </div>
              <p style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                Tus respuestas y la evidencia técnica ya fueron procesadas y enviadas a la bandeja
                de tu instructor. Una vez el instructor emita el dictamen oficial, podrás ver tu
                resultado aquí mismo o recibirlo por WhatsApp / correo.
              </p>
            </div>

            <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={cargandoSesion}
                onClick={() => cargarSesionEstudiante(sesionEstudiante.sesion_id)}
              >
                <RefreshCw size={15} />
                {cargandoSesion ? "Verificando..." : "Comprobar si ya fue calificada"}
              </button>

              <button
                type="button"
                className="btn btn-secondary"
                onClick={salirDeSesionEstudiante}
              >
                <CheckCircle2 size={15} />
                Finalizar y salir
              </button>
            </div>
          </div>
        ) : (
          <VerdictReport
            resultado={sesionEstudiante}
            modoInstructor={false}
            onVolver={salirDeSesionEstudiante}
          />
        )}
      </main>
    </div>
  );
}