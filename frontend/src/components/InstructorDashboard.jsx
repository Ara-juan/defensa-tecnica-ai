import { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  CheckSquare,
  ClipboardList,
  Copy,
  ExternalLink,
  Eye,
  FileDown,
  KeyRound,
  ListChecks,
  LogOut,
  Mail,
  MessageCircle,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  eliminarSesionInstructor,
  iniciarDefensa,
  listarSesionesInstructor,
  obtenerDetalleSesionInstructor,
  verificarClaveInstructor,
} from "../services/api";
import { exportarCalificacionesPdf } from "../utils/exportarCalificacionesPdf";
import { formatearEtiquetaDictamen } from "./VerdictReport";

const STORAGE_KEY_LEGACY = "defensa_instructor_key";
const STORAGE_KEY_INSTRUCTOR = "defensa_instructor_session";
const DURACION_MAXIMA_MS = 20 * 60 * 1000; // 20 minutos máximo por sesión
const INACTIVIDAD_MAXIMA_MS = 10 * 60 * 1000; // 10 minutos sin actividad

function guardarSesionInstructor(clave) {
  sessionStorage.removeItem(STORAGE_KEY_LEGACY);
  const ahora = Date.now();
  sessionStorage.setItem(
    STORAGE_KEY_INSTRUCTOR,
    JSON.stringify({
      key: clave,
      expiresAt: ahora + DURACION_MAXIMA_MS,
      lastActivity: ahora,
    })
  );
}

function limpiarSesionInstructor() {
  sessionStorage.removeItem(STORAGE_KEY_LEGACY);
  sessionStorage.removeItem(STORAGE_KEY_INSTRUCTOR);
}

function leerSesionInstructor() {
  sessionStorage.removeItem(STORAGE_KEY_LEGACY);
  const raw = sessionStorage.getItem(STORAGE_KEY_INSTRUCTOR);
  if (!raw) return null;

  try {
    const data = JSON.parse(raw);
    const ahora = Date.now();
    if (
      !data?.key ||
      typeof data.expiresAt !== "number" ||
      typeof data.lastActivity !== "number" ||
      ahora > data.expiresAt ||
      ahora - data.lastActivity > INACTIVIDAD_MAXIMA_MS
    ) {
      limpiarSesionInstructor();
      return null;
    }
    return data.key;
  } catch {
    limpiarSesionInstructor();
    return null;
  }
}

const GRUPOS_LENGUAJES = [
  {
    categoria: "Backend y Empresarial",
    opciones: ["Python", "Java", "C# / .NET", "PHP", "Node.js / Express", "Go", "Ruby"],
  },
  {
    categoria: "Desarrollo Web y Frontend",
    opciones: ["JavaScript / React", "TypeScript", "HTML / CSS", "Vue / Angular"],
  },
  {
    categoria: "Desarrollo Móvil",
    opciones: ["Kotlin", "Swift", "Dart / Flutter"],
  },
  {
    categoria: "Bases de Datos, Sistemas y DevOps",
    opciones: ["SQL", "C / C++", "Rust", "Bash / Shell"],
  },
];

const CASOS_DEMO = [
  {
    id: "caso-a",
    etiqueta: "Plantilla Demo A: FastAPI + SQL",
    estudiante_nombre: "Camila Restrepo",
    contacto_estudiante: "",
    lenguaje: "Python",
    codigo_fuente: `from fastapi import APIRouter, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from models import Usuario
from schemas import UsuarioCreate

router = APIRouter(prefix="/usuarios", tags=["Usuarios"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

@router.post("/", status_code=status.HTTP_201_CREATED)
def registrar_usuario(payload: UsuarioCreate, db: Session):
    correo_normalizado = payload.correo.strip().lower()
    hash_seguro = pwd_context.hash(payload.password)

    nuevo_usuario = Usuario(
        nombre=payload.nombre.strip(),
        correo=correo_normalizado,
        password_hash=hash_seguro,
    )

    try:
        db.add(nuevo_usuario)
        db.commit()
        db.refresh(nuevo_usuario)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El correo electrónico ya se encuentra registrado.",
        )

    return {"id": nuevo_usuario.id, "correo": nuevo_usuario.correo}`,
  },
  {
    id: "caso-b",
    etiqueta: "Plantilla Demo B: React Hooks",
    estudiante_nombre: "Mateo Gómez",
    contacto_estudiante: "",
    lenguaje: "JavaScript / React",
    codigo_fuente: `import { useEffect, useState } from "react";

export function useCatalogoFiltrado(categoriaId, busqueda) {
  const [items, setItems] = useState([]);
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setCargando(true);
      try {
        const params = new URLSearchParams({ categoria: categoriaId, q: busqueda });
        const res = await fetch(\`/api/productos?\${params}\`, { signal: controller.signal });
        const data = await res.json();
        setItems(data.resultados || []);
      } catch (err) {
        if (err.name !== "AbortError") setItems([]);
      } finally {
        setCargando(false);
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [categoriaId, busqueda]);

  return { items, cargando };
}`,
  },
];

const TABS_FILTRO = [
  { id: "TODOS", label: "Todas" },
  { id: "ASIGNADA", label: "Asignadas" },
  { id: "EN_REVISION", label: "Por calificar" },
  { id: "CALIFICADA", label: "Calificadas" },
];

export function construirEnlaceDefensa(sesionId) {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?defensa=${sesionId}`;
}

export function construirUrlWhatsApp(contacto, mensaje) {
  const textoCodificado = encodeURIComponent(mensaje);
  const soloDigitos = (contacto || "").replace(/\D/g, "");
  if (soloDigitos.length >= 10) {
    const numeroIntl =
      soloDigitos.length === 10 && soloDigitos.startsWith("3")
        ? `57${soloDigitos}`
        : soloDigitos;
    return `https://wa.me/${numeroIntl}?text=${textoCodificado}`;
  }
  return `https://wa.me/?text=${textoCodificado}`;
}

export function construirUrlCorreo(contacto, asunto, cuerpo) {
  const destinatario = (contacto || "").includes("@") ? contacto.trim() : "";
  return `mailto:${destinatario}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
}

export default function InstructorDashboard({ onAbrirRevision }) {
  const [instructorKey, setInstructorKey] = useState(() => leerSesionInstructor() || "");
  const [claveInput, setClaveInput] = useState("");
  const [autenticando, setAutenticando] = useState(false);
  const [errorAuth, setErrorAuth] = useState("");

  const [sesiones, setSesiones] = useState([]);
  const [cargandoLista, setCargandoLista] = useState(false);
  const [filtroEstado, setFiltroEstado] = useState("TODOS");
  const [abriendoId, setAbriendoId] = useState("");
  const [confirmarEliminarId, setConfirmarEliminarId] = useState("");
  const [eliminandoId, setEliminandoId] = useState("");
  const [errorTabla, setErrorTabla] = useState("");

  // Selección para exportación a PDF
  const [modoSeleccion, setModoSeleccion] = useState("UNO_A_UNO");
  const [idsSeleccionados, setIdsSeleccionados] = useState([]);

  // Formulario para asignar nueva defensa
  const [mostrarFormulario, setMostrarFormulario] = useState(true);
  const [estudianteNombre, setEstudianteNombre] = useState("");
  const [contactoEstudiante, setContactoEstudiante] = useState("");
  const [lenguaje, setLenguaje] = useState("Python");
  const [lenguajePersonalizado, setLenguajePersonalizado] = useState("");
  const [codigoFuente, setCodigoFuente] = useState("");
  const [creandoCaso, setCreandoCaso] = useState(false);
  const [errorCrear, setErrorCrear] = useState("");
  const [asignacionCreada, setAsignacionCreada] = useState(null);
  const [copiadoId, setCopiadoId] = useState("");

  const ultimaActualizacionActividadRef = useRef(0);

  const cerrarPorExpiracion = useCallback((mensaje) => {
    limpiarSesionInstructor();
    setInstructorKey("");
    setSesiones([]);
    setIdsSeleccionados([]);
    setAsignacionCreada(null);
    setErrorAuth(
      mensaje ||
        "Tu sesión de instructor expiró por seguridad. Ingresa nuevamente tu clave privada."
    );
  }, []);

  // Vigilancia continua de expiración e inactividad
  useEffect(() => {
    if (!instructorKey) return;

    function verificarVigencia() {
      const vigente = leerSesionInstructor();
      if (!vigente) {
        cerrarPorExpiracion();
      }
    }

    function registrarActividad() {
      const ahora = Date.now();
      if (ahora - ultimaActualizacionActividadRef.current < 15000) return;
      ultimaActualizacionActividadRef.current = ahora;

      const raw = sessionStorage.getItem(STORAGE_KEY_INSTRUCTOR);
      if (!raw) return;
      try {
        const data = JSON.parse(raw);
        if (ahora > data.expiresAt || ahora - data.lastActivity > INACTIVIDAD_MAXIMA_MS) {
          cerrarPorExpiracion();
          return;
        }
        data.lastActivity = ahora;
        sessionStorage.setItem(STORAGE_KEY_INSTRUCTOR, JSON.stringify(data));
      } catch {
        cerrarPorExpiracion();
      }
    }

    const intervalo = setInterval(verificarVigencia, 10000);
    document.addEventListener("visibilitychange", verificarVigencia);
    window.addEventListener("mousedown", registrarActividad, { passive: true });
    window.addEventListener("keydown", registrarActividad, { passive: true });
    window.addEventListener("touchstart", registrarActividad, { passive: true });

    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", verificarVigencia);
      window.removeEventListener("mousedown", registrarActividad);
      window.removeEventListener("keydown", registrarActividad);
      window.removeEventListener("touchstart", registrarActividad);
    };
  }, [instructorKey, cerrarPorExpiracion]);

  const cargarSesiones = useCallback(
    async (clave) => {
      const claveValida = leerSesionInstructor() || clave;
      if (!claveValida) {
        cerrarPorExpiracion();
        return;
      }

      setCargandoLista(true);
      setErrorTabla("");
      try {
        const data = await listarSesionesInstructor(claveValida);
        const items = data.items || [];
        setSesiones(items);
        setIdsSeleccionados((prev) =>
          prev.filter((id) => items.some((item) => item.id === id))
        );
      } catch (err) {
        if (err.message?.toLowerCase().includes("denegado")) {
          cerrarPorExpiracion("Credenciales inválidas o revocadas. Ingresa tu clave nuevamente.");
        } else {
          setErrorTabla(err.message || "No se pudo actualizar la tabla de evaluaciones.");
        }
      } finally {
        setCargandoLista(false);
      }
    },
    [cerrarPorExpiracion]
  );

  useEffect(() => {
    if (instructorKey) {
      cargarSesiones(instructorKey);
    }
  }, [instructorKey, cargarSesiones]);

  async function handleLogin(e) {
    e.preventDefault();
    const clave = claveInput.trim();
    if (!clave) return;
    setAutenticando(true);
    setErrorAuth("");
    try {
      await verificarClaveInstructor(clave);
      guardarSesionInstructor(clave);
      ultimaActualizacionActividadRef.current = Date.now();
      setInstructorKey(clave);
      setClaveInput("");
    } catch (err) {
      setErrorAuth(err.message || "Clave de instructor inválida.");
    } finally {
      setAutenticando(false);
    }
  }

  function handleLogout() {
    limpiarSesionInstructor();
    setInstructorKey("");
    setSesiones([]);
    setIdsSeleccionados([]);
    setAsignacionCreada(null);
    setErrorAuth("");
  }

  function cargarPlantillaDemo(caso) {
    setEstudianteNombre(caso.estudiante_nombre);
    setContactoEstudiante(caso.contacto_estudiante);
    setLenguaje(caso.lenguaje);
    setLenguajePersonalizado("");
    setCodigoFuente(caso.codigo_fuente);
    setErrorCrear("");
    setAsignacionCreada(null);
  }

  async function handleAsignarCaso(e) {
    e.preventDefault();
    const claveVigente = leerSesionInstructor();
    if (!claveVigente) {
      cerrarPorExpiracion();
      return;
    }

    const lenguajeFinal =
      lenguaje === "OTRO" ? lenguajePersonalizado.trim() : lenguaje;

    if (!lenguajeFinal) {
      setErrorCrear("Escribe el nombre del lenguaje o tecnología que deseas evaluar.");
      return;
    }

    if (codigoFuente.trim().length < 20) {
      setErrorCrear("Ingresa un fragmento de código de al menos 20 caracteres.");
      return;
    }

    setCreandoCaso(true);
    setErrorCrear("");
    try {
      const resp = await iniciarDefensa(
        {
          estudiante_nombre: estudianteNombre.trim(),
          contacto_estudiante: contactoEstudiante.trim(),
          lenguaje: lenguajeFinal,
          codigo_fuente: codigoFuente,
        },
        claveVigente
      );
      setAsignacionCreada(resp);
      setEstudianteNombre("");
      setContactoEstudiante("");
      setCodigoFuente("");
      await cargarSesiones(claveVigente);
    } catch (err) {
      setErrorCrear(err.message || "Error al generar la auditoría del caso.");
    } finally {
      setCreandoCaso(false);
    }
  }

  async function handleInspeccionarSesion(sesionId) {
    const claveVigente = leerSesionInstructor();
    if (!claveVigente) {
      cerrarPorExpiracion();
      return;
    }

    setAbriendoId(sesionId);
    setErrorTabla("");
    try {
      const detalle = await obtenerDetalleSesionInstructor(sesionId, claveVigente);
      onAbrirRevision(detalle, claveVigente);
    } catch (err) {
      setErrorTabla(err.message || "No se pudo cargar el detalle de la sesión.");
    } finally {
      setAbriendoId("");
    }
  }

  async function handleEliminarSesion(sesionId) {
    const claveVigente = leerSesionInstructor();
    if (!claveVigente) {
      cerrarPorExpiracion();
      return;
    }

    setEliminandoId(sesionId);
    setErrorTabla("");
    try {
      await eliminarSesionInstructor(sesionId, claveVigente);
      setSesiones((prev) => prev.filter((item) => item.id !== sesionId));
      setIdsSeleccionados((prev) => prev.filter((id) => id !== sesionId));
      if (asignacionCreada?.sesion_id === sesionId) {
        setAsignacionCreada(null);
      }
      setConfirmarEliminarId("");
    } catch (err) {
      setErrorTabla(err.message || "No se pudo eliminar el registro de la base de datos.");
    } finally {
      setEliminandoId("");
    }
  }

  function copiarEnlace(sesionId) {
    const url = construirEnlaceDefensa(sesionId);
    navigator.clipboard.writeText(url);
    setCopiadoId(sesionId);
    setTimeout(() => setCopiadoId(""), 2500);
  }

  if (!instructorKey) {
    return (
      <div className="panel" style={{ maxWidth: "480px", margin: "2rem auto" }}>
        <div className="panel-header">
          <span className="panel-title">
            <KeyRound size={18} />
            Acceso Exclusivo para Instructores
          </span>
        </div>
        <p style={{ fontSize: "0.9rem", color: "var(--text-secondary)", marginBottom: "1rem" }}>
          Ingresa tu clave privada de docente para asignar casos de código a los estudiantes,
          revisar la bandeja de sustentaciones y emitir dictámenes oficiales.
        </p>
        <form onSubmit={handleLogin}>
          <div className="field-group">
            <label className="field-label" htmlFor="clave-admin-consola">
              Clave de acceso docente
            </label>
            <input
              id="clave-admin-consola"
              className="input-control"
              type="password"
              autoComplete="current-password"
              placeholder="Ingresa tu clave privada de docente"
              value={claveInput}
              onChange={(e) => setClaveInput(e.target.value)}
            />
          </div>
          {errorAuth && <div className="error-banner">{errorAuth}</div>}
          <button type="submit" className="btn btn-primary" disabled={autenticando || !claveInput.trim()}>
            {autenticando ? "Verificando credenciales..." : "Ingresar a consola del instructor"}
          </button>
        </form>
      </div>
    );
  }

  const sesionesFiltradas = sesiones.filter((s) => {
    const est = s.estado || (s.diagnostico_ia ? "EN_REVISION" : "ASIGNADA");
    if (filtroEstado === "TODOS") return true;
    return est === filtroEstado;
  });

  const todasVisiblesSeleccionadas =
    sesionesFiltradas.length > 0 &&
    sesionesFiltradas.every((s) => idsSeleccionados.includes(s.id));

  function handleSeleccionarTodas() {
    setModoSeleccion("TODAS");
    setIdsSeleccionados(sesionesFiltradas.map((s) => s.id));
  }

  function handleModoUnoAUno() {
    setModoSeleccion("UNO_A_UNO");
    if (todasVisiblesSeleccionadas) {
      setIdsSeleccionados([]);
    }
  }

  function handleToggleFila(sesionId) {
    setModoSeleccion("UNO_A_UNO");
    setIdsSeleccionados((prev) =>
      prev.includes(sesionId)
        ? prev.filter((id) => id !== sesionId)
        : [...prev, sesionId]
    );
  }

  function handleToggleCheckboxEncabezado() {
    if (todasVisiblesSeleccionadas) {
      const idsVisibles = new Set(sesionesFiltradas.map((s) => s.id));
      setIdsSeleccionados((prev) => prev.filter((id) => !idsVisibles.has(id)));
      setModoSeleccion("UNO_A_UNO");
    } else {
      handleSeleccionarTodas();
    }
  }

  function handleExportarPdf() {
    const seleccionadas = sesiones.filter((item) => idsSeleccionados.includes(item.id));
    if (seleccionadas.length === 0) return;

    const etiquetaVista =
      TABS_FILTRO.find((t) => t.id === filtroEstado)?.label || "Todas";
    exportarCalificacionesPdf(seleccionadas, etiquetaVista);
  }

  return (
    <div className="cards-stack">
      {/* Barra superior del Instructor */}
      <div className="panel">
        <div className="panel-header" style={{ marginBottom: 0 }}>
          <div>
            <span className="panel-title">
              <ClipboardList size={18} />
              Consola del Instructor — Asignación y Calificación
            </span>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.35rem",
                fontSize: "0.76rem",
                color: "var(--text-secondary)",
                marginTop: "0.25rem",
              }}
            >
              <ShieldCheck size={13} color="var(--status-ok)" />
              Sesión protegida (bloqueo automático tras 10 min de inactividad o 20 min totales)
            </span>
          </div>
          <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setMostrarFormulario((prev) => !prev)}
            >
              <PlusCircle size={15} />
              {mostrarFormulario ? "Ocultar formulario" : "Asignar nuevo caso"}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => cargarSesiones(instructorKey)}
              disabled={cargandoLista}
            >
              <RefreshCw size={15} />
              {cargandoLista ? "Actualizando..." : "Actualizar tabla"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={handleLogout}>
              <LogOut size={15} />
              Salir
            </button>
          </div>
        </div>
      </div>

      {/* Formulario para que el Instructor asigne el código */}
      {mostrarFormulario && (
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Asignar Caso Técnico a Estudiante</span>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {CASOS_DEMO.map((caso) => (
                <button
                  key={caso.id}
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => cargarPlantillaDemo(caso)}
                >
                  <Sparkles size={14} />
                  {caso.etiqueta}
                </button>
              ))}
            </div>
          </div>

          {errorCrear && <div className="error-banner">{errorCrear}</div>}

          <form onSubmit={handleAsignarCaso}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "1rem",
              }}
            >
              <div className="field-group">
                <label className="field-label" htmlFor="est-nombre">
                  Nombre completo del estudiante *
                </label>
                <input
                  id="est-nombre"
                  className="input-control"
                  type="text"
                  required
                  placeholder="Ej. Laura Martínez"
                  value={estudianteNombre}
                  onChange={(e) => setEstudianteNombre(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="est-contacto">
                  WhatsApp o Correo del estudiante (opcional)
                </label>
                <input
                  id="est-contacto"
                  className="input-control"
                  type="text"
                  placeholder="Ej. 3104567890 o laura@correo.com"
                  value={contactoEstudiante}
                  onChange={(e) => setContactoEstudiante(e.target.value)}
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="est-lenguaje">
                  Lenguaje o stack del módulo *
                </label>
                <select
                  id="est-lenguaje"
                  className="select-control"
                  value={lenguaje}
                  onChange={(e) => setLenguaje(e.target.value)}
                >
                  {GRUPOS_LENGUAJES.map((grupo) => (
                    <optgroup key={grupo.categoria} label={grupo.categoria}>
                      {grupo.opciones.map((opcion) => (
                        <option key={opcion} value={opcion}>
                          {opcion}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                  <optgroup label="Personalizado">
                    <option value="OTRO">Otro (especificar manualmente...)</option>
                  </optgroup>
                </select>
              </div>

              {lenguaje === "OTRO" && (
                <div className="field-group">
                  <label className="field-label" htmlFor="est-lenguaje-custom">
                    Nombre del lenguaje / tecnología *
                  </label>
                  <input
                    id="est-lenguaje-custom"
                    className="input-control"
                    type="text"
                    required
                    maxLength={40}
                    placeholder="Ej. Solidity, R, MATLAB, GraphQL..."
                    value={lenguajePersonalizado}
                    onChange={(e) => setLenguajePersonalizado(e.target.value)}
                  />
                </div>
              )}
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="codigo-asignado">
                Código fuente que el estudiante deberá sustentar *
              </label>
              <textarea
                id="codigo-asignado"
                className="textarea-control"
                rows={8}
                required
                style={{ fontFamily: "monospace", fontSize: "0.86rem" }}
                placeholder="Pega aquí el módulo, endpoint, componente o consulta que asignas al estudiante..."
                value={codigoFuente}
                onChange={(e) => setCodigoFuente(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={creandoCaso}>
              {creandoCaso
                ? "Agente Auditor generando preguntas y enlace..."
                : "Generar enlace de defensa y asignar"}
            </button>
          </form>

          {asignacionCreada && (
            <div
              className="audit-item"
              style={{
                marginTop: "1.25rem",
                borderColor: "var(--status-ok)",
                background: "rgba(16, 185, 129, 0.08)",
              }}
            >
              <div className="audit-item-header">
                <span style={{ color: "var(--status-ok)", fontWeight: 600 }}>
                  Caso asignado a {asignacionCreada.estudiante_nombre} (Complejidad:{" "}
                  {asignacionCreada.nivel_complejidad})
                </span>
                <span>ID: {asignacionCreada.sesion_id.slice(0, 8)}...</span>
              </div>
              <p style={{ fontSize: "0.86rem", marginBottom: "0.75rem" }}>
                Comparte este enlace único con el estudiante para que presente su defensa
                cronometrada de 3 minutos:
              </p>

              <div
                style={{
                  display: "flex",
                  gap: "0.5rem",
                  flexWrap: "wrap",
                  alignItems: "center",
                  marginBottom: "0.75rem",
                }}
              >
                <input
                  className="input-control"
                  readOnly
                  value={construirEnlaceDefensa(asignacionCreada.sesion_id)}
                  style={{ flex: "1 1 280px", fontSize: "0.82rem" }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => copiarEnlace(asignacionCreada.sesion_id)}
                >
                  {copiadoId === asignacionCreada.sesion_id ? (
                    <>
                      <Check size={14} /> Copiado
                    </>
                  ) : (
                    <>
                      <Copy size={14} /> Copiar enlace
                    </>
                  )}
                </button>
              </div>

              <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                <a
                  className="btn btn-primary"
                  href={construirUrlWhatsApp(
                    asignacionCreada.contacto_estudiante,
                    `Hola ${asignacionCreada.estudiante_nombre}, te he asignado tu Defensa Técnica Relámpago (${asignacionCreada.lenguaje}). Ingresa aquí para sustentar tu código (3 min): ${construirEnlaceDefensa(asignacionCreada.sesion_id)}`
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <MessageCircle size={15} />
                  Enviar por WhatsApp
                </a>

                <a
                  className="btn btn-secondary"
                  href={construirUrlCorreo(
                    asignacionCreada.contacto_estudiante,
                    `Asignación: Defensa Técnica Relámpago (${asignacionCreada.lenguaje})`,
                    `Hola ${asignacionCreada.estudiante_nombre},\n\nTienes asignada una sustentación técnica de código en la plataforma Defensa Técnica Relámpago.\n\nAccede a tu evaluación en el siguiente enlace:\n${construirEnlaceDefensa(asignacionCreada.sesion_id)}\n\nRecuerda que cuentas con 60 segundos por pregunta.`
                  )}
                >
                  <Mail size={15} />
                  Enviar por Correo
                </a>

                <a
                  className="btn btn-ghost"
                  href={construirEnlaceDefensa(asignacionCreada.sesion_id)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={14} />
                  Abrir enlace en otra pestaña
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tabla de Resultados y Calificación (Solo Instructor) */}
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Bandeja de Evaluaciones de Estudiantes</span>
          <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            {TABS_FILTRO.map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`btn ${filtroEstado === tab.id ? "btn-primary" : "btn-ghost"}`}
                style={{ padding: "0.35rem 0.7rem", fontSize: "0.8rem" }}
                onClick={() => setFiltroEstado(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Barra de selección y exportación a PDF */}
        {sesionesFiltradas.length > 0 && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "0.65rem",
              flexWrap: "wrap",
              padding: "0.65rem 0.85rem",
              marginBottom: "0.85rem",
              borderRadius: "var(--radius-sm)",
              backgroundColor: "var(--bg-code)",
              border: "1px solid var(--border-subtle)",
            }}
          >
            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
              <button
                type="button"
                className={`btn ${
                  modoSeleccion === "TODAS" && todasVisiblesSeleccionadas
                    ? "btn-primary"
                    : "btn-secondary"
                }`}
                style={{ padding: "0.38rem 0.75rem", fontSize: "0.8rem" }}
                onClick={handleSeleccionarTodas}
              >
                <CheckSquare size={14} />
                Seleccionar todas ({sesionesFiltradas.length})
              </button>

              <button
                type="button"
                className={`btn ${
                  modoSeleccion === "UNO_A_UNO" ? "btn-primary" : "btn-secondary"
                }`}
                style={{ padding: "0.38rem 0.75rem", fontSize: "0.8rem" }}
                onClick={handleModoUnoAUno}
              >
                <ListChecks size={14} />
                Selección uno a uno
              </button>

              {idsSeleccionados.length > 0 && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: "0.35rem 0.65rem", fontSize: "0.78rem" }}
                  onClick={() => {
                    setIdsSeleccionados([]);
                    setModoSeleccion("UNO_A_UNO");
                  }}
                >
                  Limpiar ({idsSeleccionados.length})
                </button>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              style={{ padding: "0.42rem 0.85rem", fontSize: "0.82rem" }}
              disabled={idsSeleccionados.length === 0}
              onClick={handleExportarPdf}
            >
              <FileDown size={15} />
              {idsSeleccionados.length > 0
                ? `Exportar PDF (${idsSeleccionados.length})`
                : "Exportar PDF"}
            </button>
          </div>
        )}

        {errorTabla && <div className="error-banner">{errorTabla}</div>}

        {sesionesFiltradas.length === 0 ? (
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
            No hay evaluaciones registradas en esta categoría todavía.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.88rem" }}>
              <thead>
                <tr
                  style={{
                    borderBottom: "1px solid var(--border-subtle, #27272a)",
                    textAlign: "left",
                    color: "var(--text-secondary)",
                  }}
                >
                  <th style={{ padding: "0.65rem 0.5rem", width: "36px" }}>
                    <input
                      type="checkbox"
                      aria-label="Seleccionar todas las filas visibles"
                      checked={todasVisiblesSeleccionadas}
                      onChange={handleToggleCheckboxEncabezado}
                      style={{ width: "16px", height: "16px", cursor: "pointer" }}
                    />
                  </th>
                  <th style={{ padding: "0.65rem 0.5rem" }}>Estudiante</th>
                  <th style={{ padding: "0.65rem 0.5rem" }}>Lenguaje</th>
                  <th style={{ padding: "0.65rem 0.5rem" }}>Estado</th>
                  <th style={{ padding: "0.65rem 0.5rem" }}>Índice IA</th>
                  <th style={{ padding: "0.65rem 0.5rem" }}>Dictamen Oficial</th>
                  <th style={{ padding: "0.65rem 0.5rem", textAlign: "right" }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {sesionesFiltradas.map((item) => {
                  const estado =
                    item.estado || (item.diagnostico_ia ? "EN_REVISION" : "ASIGNADA");
                  const indiceIa = item.diagnostico_ia?.indice_autoria;
                  const enConfirmacionBorrado = confirmarEliminarId === item.id;
                  const estaEliminando = eliminandoId === item.id;
                  const estaSeleccionado = idsSeleccionados.includes(item.id);

                  return (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: "1px solid rgba(255,255,255,0.06)",
                        backgroundColor: estaSeleccionado
                          ? "rgba(59, 130, 246, 0.08)"
                          : "transparent",
                      }}
                    >
                      <td style={{ padding: "0.75rem 0.5rem" }}>
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar evaluación de ${item.estudiante_nombre}`}
                          checked={estaSeleccionado}
                          onChange={() => handleToggleFila(item.id)}
                          style={{ width: "16px", height: "16px", cursor: "pointer" }}
                        />
                      </td>
                      <td style={{ padding: "0.75rem 0.5rem" }}>
                        <strong>{item.estudiante_nombre}</strong>
                        {item.contacto_estudiante && (
                          <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                            {item.contacto_estudiante}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: "0.75rem 0.5rem" }}>{item.lenguaje}</td>
                      <td style={{ padding: "0.75rem 0.5rem" }}>
                        {estado === "ASIGNADA" && (
                          <span className="telemetry-tag">Pendiente del estudiante</span>
                        )}
                        {estado === "EN_REVISION" && (
                          <span className="badge-verdict badge-warn">Por calificar</span>
                        )}
                        {estado === "CALIFICADA" && (
                          <span className="badge-verdict badge-ok">Calificada</span>
                        )}
                      </td>
                      <td style={{ padding: "0.75rem 0.5rem" }}>
                        {typeof indiceIa === "number" ? <strong>{indiceIa}%</strong> : "—"}
                      </td>
                      <td style={{ padding: "0.75rem 0.5rem" }}>
                        {item.decision_instructor && item.decision_instructor !== "PENDIENTE"
                          ? formatearEtiquetaDictamen(item.decision_instructor)
                          : "PENDIENTE"}
                      </td>
                      <td style={{ padding: "0.75rem 0.5rem", textAlign: "right" }}>
                        <div
                          style={{
                            display: "inline-flex",
                            gap: "0.4rem",
                            alignItems: "center",
                            justifyContent: "flex-end",
                            flexWrap: "wrap",
                          }}
                        >
                          {estado === "ASIGNADA" ? (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                style={{ padding: "0.35rem 0.65rem", fontSize: "0.8rem" }}
                                onClick={() => copiarEnlace(item.id)}
                              >
                                {copiadoId === item.id ? <Check size={14} /> : <Copy size={14} />}
                                {copiadoId === item.id ? "Copiado" : "Enlace"}
                              </button>
                              <a
                                className="btn btn-ghost"
                                style={{ padding: "0.35rem 0.65rem", fontSize: "0.8rem" }}
                                href={construirUrlWhatsApp(
                                  item.contacto_estudiante,
                                  `Hola ${item.estudiante_nombre}, aquí tienes el enlace para presentar tu Defensa Técnica Relámpago (${item.lenguaje}): ${construirEnlaceDefensa(item.id)}`
                                )}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <MessageCircle size={14} />
                                WhatsApp
                              </a>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn-primary"
                              style={{ padding: "0.35rem 0.75rem", fontSize: "0.8rem" }}
                              disabled={abriendoId === item.id || estaEliminando}
                              onClick={() => handleInspeccionarSesion(item.id)}
                            >
                              <Eye size={14} />
                              {abriendoId === item.id
                                ? "Cargando..."
                                : estado === "EN_REVISION"
                                ? "Calificar entrega"
                                : "Ver acta / Enviar"}
                            </button>
                          )}

                          {!enConfirmacionBorrado ? (
                            <button
                              type="button"
                              className="btn btn-ghost"
                              style={{
                                padding: "0.35rem 0.55rem",
                                fontSize: "0.8rem",
                                color: "#f87171",
                              }}
                              title="Eliminar registro de la base de datos"
                              disabled={estaEliminando}
                              onClick={() => setConfirmarEliminarId(item.id)}
                            >
                              <Trash2 size={14} />
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="btn"
                                style={{
                                  padding: "0.35rem 0.65rem",
                                  fontSize: "0.78rem",
                                  backgroundColor: "var(--status-danger-bg)",
                                  borderColor: "var(--status-danger)",
                                  color: "#fecaca",
                                }}
                                disabled={estaEliminando}
                                onClick={() => handleEliminarSesion(item.id)}
                              >
                                <Trash2 size={13} />
                                {estaEliminando ? "Borrando..." : "Confirmar"}
                              </button>
                              <button
                                type="button"
                                className="btn btn-ghost"
                                style={{ padding: "0.35rem 0.5rem", fontSize: "0.78rem" }}
                                title="Cancelar"
                                disabled={estaEliminando}
                                onClick={() => setConfirmarEliminarId("")}
                              >
                                <X size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}