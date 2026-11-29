export default function CodeViewer({ codigo, lineaInicio = null, lineaFin = null, lenguaje }) {
  const lineas = codigo.split("\n");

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

      <div className="code-viewer" role="region" aria-label="Visor de código numerado">
        {lineas.map((texto, idx) => {
          const numero = idx + 1;
          const estaResaltada =
            lineaInicio !== null &&
            lineaFin !== null &&
            numero >= lineaInicio &&
            numero <= lineaFin;

          return (
            <div
              key={numero}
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