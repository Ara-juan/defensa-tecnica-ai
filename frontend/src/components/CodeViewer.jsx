import { useEffect, useRef } from "react";

export default function CodeViewer({ codigo, lineaInicio = null, lineaFin = null, lenguaje }) {
  const lineas = (codigo || "").split("\n");
  const contenedorRef = useRef(null);
  const primeraLineaRef = useRef(null);

  useEffect(() => {
    if (primeraLineaRef.current && contenedorRef.current) {
      primeraLineaRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [lineaInicio, lineaFin, codigo]);

  return (
    <div className="panel">
      <div className="panel-header">
        <span className="panel-title">Código Fuente Auditado ({lenguaje})</span>
        {lineaInicio && lineaFin && (
          <span className="focus-badge">
            Bloque en evaluación: líneas {lineaInicio}–{lineaFin}
          </span>
        )}
      </div>

      <div
        ref={contenedorRef}
        className="code-viewer"
        role="region"
        aria-label="Visor de código numerado"
      >
        {lineas.map((texto, idx) => {
          const numero = idx + 1;
          const estaResaltada =
            lineaInicio !== null &&
            lineaFin !== null &&
            numero >= lineaInicio &&
            numero <= lineaFin;
          const esPrimeraResaltada = lineaInicio !== null && numero === lineaInicio;

          return (
            <div
              key={numero}
              ref={esPrimeraResaltada ? primeraLineaRef : null}
              className={`code-line ${estaResaltada ? "highlighted" : ""}`}
            >
              <span className="line-number">{numero}</span>
              <span className="line-text">{texto || " "}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}