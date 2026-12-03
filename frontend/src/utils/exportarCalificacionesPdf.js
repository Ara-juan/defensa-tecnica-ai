import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { formatearEtiquetaDictamen } from "../components/VerdictReport";

function obtenerEstadoLegible(item) {
  const estado = item.estado || (item.diagnostico_ia ? "EN_REVISION" : "ASIGNADA");
  if (estado === "CALIFICADA") return "Calificada";
  if (estado === "EN_REVISION") return "Por calificar";
  return "Pendiente del estudiante";
}

function formatearFechaHora(fechaIso) {
  if (!fechaIso) return "—";
  try {
    return new Intl.DateTimeFormat("es-CO", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(fechaIso));
  } catch {
    return "—";
  }
}

export function exportarCalificacionesPdf(sesionesSeleccionadas, etiquetaFiltro = "Todas") {
  if (!Array.isArray(sesionesSeleccionadas) || sesionesSeleccionadas.length === 0) {
    return;
  }

  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "letter",
  });

  const ahora = new Date();
  const fechaEmision = new Intl.DateTimeFormat("es-CO", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(ahora);

  const calificadas = sesionesSeleccionadas.filter(
    (s) => (s.estado || (s.diagnostico_ia ? "EN_REVISION" : "ASIGNADA")) === "CALIFICADA"
  ).length;

  const indicesValidos = sesionesSeleccionadas
    .map((s) => s.diagnostico_ia?.indice_autoria)
    .filter((val) => typeof val === "number");

  const promedioAutoria =
    indicesValidos.length > 0
      ? `${Math.round(
          indicesValidos.reduce((acc, n) => acc + n, 0) / indicesValidos.length
        )}%`
      : "N/A";

  // Encabezado superior
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 28, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("Defensa Técnica Relámpago — Reporte Oficial de Calificaciones", 14, 12);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Emitido: ${fechaEmision}   |   Vista: ${etiquetaFiltro}   |   Registros exportados: ${sesionesSeleccionadas.length}`,
    14,
    20
  );

  // Franja de resumen
  doc.setTextColor(30, 41, 59);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text(
    `Resumen del lote:  ${sesionesSeleccionadas.length} evaluaciones seleccionadas   •   ` +
      `${calificadas} calificadas oficialmente   •   ` +
      `Promedio Índice de Autoría IA: ${promedioAutoria}`,
    14,
    36
  );

  const filas = sesionesSeleccionadas.map((item, idx) => {
    const estudiante = item.contacto_estudiante
      ? `${item.estudiante_nombre}\n(${item.contacto_estudiante})`
      : item.estudiante_nombre;

    const indiceIa =
      typeof item.diagnostico_ia?.indice_autoria === "number"
        ? `${item.diagnostico_ia.indice_autoria}%`
        : "—";

    const dictamen =
      item.decision_instructor && item.decision_instructor !== "PENDIENTE"
        ? formatearEtiquetaDictamen(item.decision_instructor)
        : "PENDIENTE";

    const observacion = item.observacion_instructor?.trim() || "Sin observaciones";

    return [
      String(idx + 1),
      estudiante,
      item.lenguaje || "—",
      obtenerEstadoLegible(item),
      indiceIa,
      dictamen,
      observacion,
      formatearFechaHora(item.created_at),
    ];
  });

  autoTable(doc, {
    startY: 41,
    head: [
      [
        "#",
        "Estudiante",
        "Lenguaje",
        "Estado",
        "Índice IA",
        "Dictamen Oficial",
        "Observación del Instructor",
        "Fecha",
      ],
    ],
    body: filas,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: "middle",
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 8.5,
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 44 },
      2: { cellWidth: 26 },
      3: { cellWidth: 28 },
      4: { cellWidth: 18, halign: "center", fontStyle: "bold" },
      5: { cellWidth: 46, fontStyle: "bold" },
      6: { cellWidth: 52 },
      7: { cellWidth: 27 },
    },
    didDrawPage: (data) => {
      const totalPaginas = doc.internal.getNumberOfPages();
      const altoPagina = doc.internal.pageSize.getHeight();
      const anchoPagina = doc.internal.pageSize.getWidth();

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(
        "Documento generado desde la Consola del Instructor — Defensa Técnica Relámpago",
        14,
        altoPagina - 8
      );
      doc.text(
        `Página ${data.pageNumber} de ${totalPaginas}`,
        anchoPagina - 14,
        altoPagina - 8,
        { align: "right" }
      );
    },
  });

  const fechaArchivo = ahora.toISOString().slice(0, 10);
  doc.save(`Calificaciones_Defensa_Tecnica_${fechaArchivo}.pdf`);
}