import { useState } from "react";
import { Play, Sparkles, FileCode2 } from "lucide-react";
import { DEMO_CASES } from "../data/demoCases";

export default function CodeSubmission({ onIniciar, cargando, error }) {
  const [estudianteNombre, setEstudianteNombre] = useState("");
  const [lenguaje, setLenguaje] = useState("Python");
  const [codigoFuente, setCodigoFuente] = useState("");
  const [casoActivo, setCasoActivo] = useState(null);

  function cargarCasoDemo(caso) {
    setEstudianteNombre(caso.estudiante_nombre);
    setLenguaje(caso.lenguaje);
    setCodigoFuente(caso.codigo_fuente);
    setCasoActivo(caso);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!estudianteNombre.trim() || codigoFuente.trim().length < 20) return;

    onIniciar(
      {
        estudiante_nombre: estudianteNombre.trim(),
        lenguaje,
        codigo_fuente: codigoFuente,
      },
      casoActivo
    );
  }

  return (
    <div>
      <div className="demo-banner">
        <div>
          <strong>Escenarios precargados para evaluación rápida (1 clic)</strong>
          <p className="brand-subtitle">
            Carga un caso real para probar el contraste entre autoría genuina y código copiado sin comprensión.
          </p>
        </div>
        <div className="demo-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => cargarCasoDemo(DEMO_CASES.autoriaReal)}
            disabled={cargando}
          >
            <Sparkles size={15} />
            {DEMO_CASES.autoriaReal.etiqueta}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => cargarCasoDemo(DEMO_CASES.copiaCiega)}
            disabled={cargando}
          >
            <Sparkles size={15} />
            {DEMO_CASES.copiaCiega.etiqueta}
          </button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <form className="panel" onSubmit={handleSubmit}>
        <div className="panel-header">
          <span className="panel-title">
            <FileCode2 size={18} />
            Entrega de Código para Defensa Técnica
          </span>
        </div>

        <div className="form-grid">
          <div className="field-group">
            <label className="field-label" htmlFor="estudiante">
              Nombre del estudiante
            </label>
            <input
              id="estudiante"
              className="input-control"
              type="text"
              placeholder="Ej. Laura Martínez"
              value={estudianteNombre}
              onChange={(e) => {
                setEstudianteNombre(e.target.value);
                setCasoActivo(null);
              }}
              required
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="lenguaje">
              Lenguaje principal
            </label>
            <select
              id="lenguaje"
              className="select-control"
              value={lenguaje}
              onChange={(e) => setLenguaje(e.target.value)}
            >
              <option value="Python">Python</option>
              <option value="JavaScript">JavaScript / React</option>
              <option value="TypeScript">TypeScript</option>
              <option value="SQL">SQL</option>
              <option value="Java">Java</option>
            </select>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="codigo">
            Fragmento o módulo de código del proyecto (mínimo 20 caracteres)
          </label>
          <textarea
            id="codigo"
            className="textarea-control textarea-code"
            placeholder="Pega aquí el endpoint, componente React, consulta SQL o clase que el estudiante entregó..."
            value={codigoFuente}
            onChange={(e) => {
              setCodigoFuente(e.target.value);
              setCasoActivo(null);
            }}
            required
          />
        </div>

        <button
          type="submit"
          className="btn btn-primary"
          disabled={cargando || codigoFuente.trim().length < 20 || !estudianteNombre.trim()}
        >
          <Play size={16} />
          {cargando
            ? "Agente 1 analizando arquitectura y generando preguntas..."
            : "Iniciar Defensa Relámpago (3 minutos)"}
        </button>
      </form>
    </div>
  );
}