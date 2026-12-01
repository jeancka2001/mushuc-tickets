/* Reporte de devoluciones (todas o las filtradas): filas para la lista general y archivo de Excel con dos hojas. */
import { COLUMNAS } from "./csv";
import { ESTADOS, etiqueta } from "./estados";

export const POR_ATENDER = ["Pendiente", "En proceso", "Documentos recibidos", "Datos incorrectos"]
const CERRADAS_SIN_DEVOLVER = ["Rechazada", "Cancelada"]

// Dia en Ecuador (AAAA-MM-DD) de la fecha de la solicitud
export const diaDe = (fecha) => {
    const d = fecha ? new Date(fecha) : null
    return d && !isNaN(d.getTime()) ? d.toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" }) : ""
}
export const diasEsperando = (fecha, hoy = new Date()) => {
    const d = fecha ? new Date(fecha) : null
    return d && !isNaN(d.getTime()) ? Math.max(0, Math.floor((hoy.getTime() - d.getTime()) / 86400000)) : 0
}

const redondear = (n) => Math.round(n * 100) / 100
const sumar = (lista) => redondear(lista.reduce((t, s) => t + (Number(s.valor) || 0), 0))

export const totales = (solicitudes) => {
    const porAtender = solicitudes.filter((s) => POR_ATENDER.includes(s.estado))
    return {
        total: solicitudes.length,
        porAtender: porAtender.length,
        conDocumentos: solicitudes.filter((s) => s.estado === "Documentos recibidos").length,
        sinEnviar: porAtender.filter((s) => !s.docs_estado).length,
        valorPorDevolver: sumar(porAtender),
        valorDevuelto: sumar(solicitudes.filter((s) => s.estado === "Devuelta")),
    }
}

export const resumenPorEvento = (solicitudes) => {
    const grupos = new Map()
    for (const s of solicitudes) {
        if (!grupos.has(s.codigoEvento)) grupos.set(s.codigoEvento, [])
        grupos.get(s.codigoEvento).push(s)
    }
    return [...grupos.entries()].map(([codigoEvento, lista]) => ({
        Evento: lista[0].evento,
        "Código": codigoEvento,
        Solicitudes: lista.length,
        ...Object.fromEntries(ESTADOS.map((e) => [etiqueta(e), lista.filter((s) => s.estado === e).length])),
        "Valor solicitado": sumar(lista.filter((s) => !CERRADAS_SIN_DEVOLVER.includes(s.estado))),
        "Valor devuelto": sumar(lista.filter((s) => s.estado === "Devuelta")),
        "Por devolver": sumar(lista.filter((s) => POR_ATENDER.includes(s.estado))),
    }))
}

// Las columnas de dinero y cantidades van como numero para que Excel las pueda sumar; cuentas y cedulas como texto
const NUMERICAS = new Set(["Entradas", "Valor a devolver", "Archivos recibidos"])
export const filasDetalle = (solicitudes) => solicitudes.map((s) => ({
    Evento: s.evento,
    "Código del evento": s.codigoEvento,
    ...Object.fromEntries(COLUMNAS.map(([nombre, f]) => {
        const v = f(s)
        if (v === null || v === undefined) return [nombre, ""]
        return [nombre, NUMERICAS.has(nombre) ? Number(v) : String(v)]
    })),
}))

export async function descargarExcel(solicitudes, nombre) {
    const XLSX = await import("xlsx")
    const libro = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(resumenPorEvento(solicitudes)), "Resumen por evento")
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filasDetalle(solicitudes)), "Solicitudes")
    XLSX.writeFile(libro, `${nombre}.xlsx`)
}
