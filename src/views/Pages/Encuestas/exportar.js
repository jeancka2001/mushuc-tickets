/* Excel de una encuesta: hojas "Resumen", "Estadísticas" (con barras hechas de bloques para verlas sin graficos) y "Respuestas". */

const quitarInvalidos = (t) => String(t ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
// Un texto que empieza con = + - @ lo toma Excel como formula
const seguro = (t) => { const s = quitarInvalidos(t); return /^[=+\-@]/.test(s) ? `'${s}` : s }
const barra = (pct) => "█".repeat(Math.round((Number(pct) || 0) / 4))
const fechaLarga = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d.getTime()) ? d.toLocaleString("es-EC", { timeZone: "America/Guayaquil", dateStyle: "short", timeStyle: "short" }) : "" }
const NOMBRE_TIPO = { texto: "Respuesta corta", parrafo: "Párrafo", una: "Una opción", lista: "Lista", varias: "Varias opciones", escala: "Escala" }

export const filasEstadisticas = (resultados) => {
    const filas = [["Pregunta", "Tipo", "Opción / valor", "Cantidad", "Porcentaje (%)", "Gráfico"]]
    resultados.forEach((r, i) => {
        const cab = `${i + 1}. ${r.texto}`
        if (r.opciones) r.opciones.forEach((o) => filas.push([cab, NOMBRE_TIPO[r.tipo], o.opcion + (o.eliminada ? " (opción eliminada)" : ""), o.n, o.pct, barra(o.pct)]))
        else if (r.valores) {
            r.valores.forEach((v) => filas.push([cab, NOMBRE_TIPO[r.tipo], String(v.valor), v.n, v.pct, barra(v.pct)]))
            if (r.promedio !== null && r.promedio !== undefined) filas.push([cab, "", "PROMEDIO", r.promedio, "", ""])
            if (r.nps) filas.push([cab, "", "ÍNDICE NPS (promotores − detractores)", r.nps.indice, "", `Promotores ${r.nps.promotores} · Pasivos ${r.nps.pasivos} · Detractores ${r.nps.detractores}`])
        } else filas.push([cab, NOMBRE_TIPO[r.tipo], "(respuestas de texto: ver hoja Respuestas)", r.respondieron, "", ""])
        filas.push([cab, "", "Personas que respondieron / omitieron", r.respondieron, "", `${r.omitieron} omitieron`])
        filas.push([])
    })
    return filas
}

export const filasRespuestas = (datos) => {
    const cab = ["N.º", "Fecha", ...datos.preguntas.map((p, i) => `${i + 1}. ${p.texto}`)]
    const filas = datos.filas.slice().reverse().map((f, n) => [n + 1, fechaLarga(f.fecha), ...datos.preguntas.map((p) => {
        const v = f.valores[p.id]
        if (v === undefined) return ""
        if (p.tipo === "escala") return Number(v)
        return seguro(Array.isArray(v) ? v.join("; ") : v)
    })])
    return [cab, ...filas]
}

const anchos = (filas, tope = 60) => {
    const n = Math.max(...filas.map((f) => f.length), 0)
    return Array.from({ length: n }, (_, c) => ({ wch: Math.min(tope, Math.max(10, ...filas.map((f) => String(f[c] ?? "").length)) + 2) }))
}

export async function descargarExcel({ encuesta, resultados, total, porDia, respuestas, desde, hasta, enlace }) {
    const XLSX = await import("xlsx")
    const libro = XLSX.utils.book_new()
    const resumen = [
        ["Encuesta", seguro(encuesta.titulo)],
        ["Evento", seguro(encuesta.nombre_evento || "")],
        ["Dirección", enlace],
        ["Estado", encuesta.activa ? "Habilitada" : "Deshabilitada"],
        ["Fechas del reporte", desde || hasta ? `${desde || "inicio"} a ${hasta || "hoy"}` : "Todas"],
        ["Total de respuestas", total],
        ["Preguntas", resultados.length],
        ["Generado", fechaLarga(new Date())],
        [],
        ["Respuestas por día"],
        ["Día", "Respuestas"],
        ...porDia.map((d) => [d.dia, d.n]),
    ]
    const hojaResumen = XLSX.utils.aoa_to_sheet(resumen)
    hojaResumen["!cols"] = [{ wch: 24 }, { wch: 60 }]
    XLSX.utils.book_append_sheet(libro, hojaResumen, "Resumen")

    const est = filasEstadisticas(resultados)
    const hojaEst = XLSX.utils.aoa_to_sheet(est)
    hojaEst["!cols"] = [{ wch: 48 }, { wch: 16 }, { wch: 42 }, { wch: 10 }, { wch: 14 }, { wch: 40 }]
    hojaEst["!freeze"] = { xSplit: 0, ySplit: 1 }
    XLSX.utils.book_append_sheet(libro, hojaEst, "Estadísticas")

    if (respuestas) {
        const filas = filasRespuestas(respuestas)
        const hojaResp = XLSX.utils.aoa_to_sheet(filas)
        hojaResp["!cols"] = anchos(filas, 50)
        hojaResp["!freeze"] = { xSplit: 2, ySplit: 1 }
        XLSX.utils.book_append_sheet(libro, hojaResp, "Respuestas")
    }
    const nombre = `encuesta-${encuesta.slug}-${new Date().toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" })}`
    XLSX.writeFile(libro, `${nombre}.xlsx`)
}
