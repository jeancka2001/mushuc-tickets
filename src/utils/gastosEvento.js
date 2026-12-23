/* Gastos de un evento: totales y archivos de Excel y PDF. */

export const CATEGORIAS = ["Boletos", "Pautas / publicidad", "Impresión", "Personal", "Transporte", "Alquiler", "Otros"]
export const FORMAS_PAGO = ["Efectivo", "Transferencia", "Tarjeta", "Cheque", "Otro"]
export const ASUME = { ticketera: "La ticketera", organizador: "El organizador" }

export const dinero = (n) => `${Number(n) < 0 ? "-" : ""}$${Math.abs(Number(n) || 0).toFixed(2)}`
const sumar = (lista) => Math.round(lista.reduce((t, g) => t + (Number(g.valor) || 0) * 100, 0)) / 100

export const hoyEcuador = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Guayaquil" })

export function totalesGastos(gastos) {
    const grupos = new Map()
    gastos.forEach((g) => grupos.set(g.categoria, [...(grupos.get(g.categoria) || []), g]))
    return {
        total: sumar(gastos),
        ticketera: sumar(gastos.filter((g) => g.asume !== "organizador")),
        organizador: sumar(gastos.filter((g) => g.asume === "organizador")),
        pagado: sumar(gastos.filter((g) => g.pagado)),
        pendiente: sumar(gastos.filter((g) => !g.pagado)),
        categorias: [...grupos.entries()].map(([categoria, lista]) => ({ categoria, cantidad: lista.length, total: sumar(lista) }))
            .sort((a, b) => b.total - a.total),
    }
}

// Lineas del resumen. neto = neto de la Factura Final despues de comisiones; null = todavia no se conoce
export function lineasResumen(gastos, neto) {
    const t = totalesGastos(gastos)
    const lineas = [
        ["Gastos que asume la ticketera", t.ticketera],
        ["Gastos que se cobran al organizador", t.organizador],
        ["Total de gastos", t.total],
        ["Pagado", t.pagado],
        ["Pendiente de pago", t.pendiente],
    ]
    if (neto !== null && neto !== undefined) {
        lineas.push(["Neto de la Factura Final (después de comisiones)", neto], ["Queda después de gastos", Math.round((neto - t.total) * 100) / 100])
    }
    return lineas
}

const nombreArchivo = (codigo) => `Gastos_${String(codigo).replace(/[^A-Za-z0-9_-]/g, "")}_${hoyEcuador()}`

export const filasExcel = (gastos) => gastos.map((g) => ({
    Fecha: g.fecha, "Categoría": g.categoria, "Descripción": g.descripcion, Proveedor: g.proveedor, Valor: Number(g.valor),
    "Quién lo asume": ASUME[g.asume] || g.asume, Estado: g.pagado ? "Pagado" : "Pendiente", "Forma de pago": g.forma_pago,
    Comprobante: g.comprobante_nombre ? "Sí" : "No", "Registrado por": g.creado_por || "",
}))

export async function descargarGastosExcel({ gastos, neto, codigo }) {
    const XLSX = await import("xlsx")
    const libro = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filasExcel(gastos)), "Gastos")
    const resumen = [...lineasResumen(gastos, neto), [], ["Por categoría"], ...totalesGastos(gastos).categorias.map((c) => [c.categoria, c.total])]
    XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(resumen), "Resumen")
    XLSX.writeFile(libro, `${nombreArchivo(codigo)}.xlsx`)
}

const COLUMNAS_PDF = [
    ["Fecha", 20, (g) => g.fecha], ["Categoría", 30, (g) => g.categoria], ["Descripción", 48, (g) => g.descripcion],
    ["Proveedor", 30, (g) => g.proveedor], ["Asume", 20, (g) => (g.asume === "organizador" ? "Organizador" : "Ticketera")],
    ["Estado", 18, (g) => (g.pagado ? "Pagado" : "Pendiente")], ["Valor", 20, (g) => dinero(g.valor)],
]

export async function descargarGastosPdf({ gastos, neto, codigo, evento }) {
    const { default: JsPDF } = await import("jspdf")
    const doc = new JsPDF()
    const margen = 12
    let y = 16
    const saltar = (alto) => { if (y + alto > 285) { doc.addPage(); y = 16; return true } return false }
    const fila = (celdas, negrita) => {
        doc.setFont("helvetica", negrita ? "bold" : "normal")
        doc.setFontSize(8)
        const textos = celdas.map((c, i) => doc.splitTextToSize(String(c || ""), COLUMNAS_PDF[i][1] - 2))
        const alto = Math.max(...textos.map((t) => t.length)) * 3.6 + 2.4
        if (saltar(alto) && !negrita) fila(COLUMNAS_PDF.map((c) => c[0]), true)
        doc.setFont("helvetica", negrita ? "bold" : "normal")
        let x = margen
        textos.forEach((t, i) => {
            const ultima = i === textos.length - 1
            doc.text(t, ultima ? x + COLUMNAS_PDF[i][1] : x, y, ultima ? { align: "right" } : undefined)
            x += COLUMNAS_PDF[i][1]
        })
        y += alto
        doc.setDrawColor(220)
        doc.line(margen, y - 4, 198, y - 4)
    }
    doc.setFont("helvetica", "bold")
    doc.setFontSize(14)
    doc.text("Gastos del evento", margen, y)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)
    const titulo = doc.splitTextToSize(`${evento || codigo} (${codigo}) - ${hoyEcuador()}`, 180)
    doc.text(titulo, margen, y + 6)
    y += 10 + titulo.length * 5
    fila(COLUMNAS_PDF.map((c) => c[0]), true)
    gastos.forEach((g) => fila(COLUMNAS_PDF.map((c) => c[2](g))))
    y += 4
    lineasResumen(gastos, neto).forEach(([nombre, valor]) => {
        saltar(6)
        doc.setFont("helvetica", /^(Total|Queda)/.test(nombre) ? "bold" : "normal")
        doc.setFontSize(9)
        doc.text(nombre, margen, y)
        doc.text(dinero(valor), 198, y, { align: "right" })
        y += 6
    })
    doc.save(`${nombreArchivo(codigo)}.pdf`)
}
