/* Factura final de un evento: las ventas de boletos fisicos sin registro se valoran con su SUBTOTAL (precio base, sin IVA
   ni cargos) y se unen a las filas NORMAL de la misma localidad y precio, igual que las ventas con registro. */

const num = (n) => Number(n) || 0
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const normLoc = (v) => String(v || "").replace(/\*/g, "").trim().toUpperCase()
const ORDEN_TARIFA = { NORMAL: 0, DISCAPACIDAD: 1, PROMOCION: 2, DESCUENTO: 3 }

// ventas = `ventas` de ventas_sin_registro (se ignoran las anuladas). Agrupa por localidad y precio base.
export const filasSinRegistro = (ventas) => {
    const grupos = new Map()
    ;(Array.isArray(ventas) ? ventas : []).forEach((v) => {
        if (v.estado === "Anulado") return
        const cantidad = num(v.cantidad)
        const subtotal = num(v.subtotal)
        if (cantidad <= 0 || subtotal <= 0) return
        const unitario = r2(subtotal / cantidad)
        const clave = `${normLoc(v.localidad)}||${unitario.toFixed(2)}`
        const g = grupos.get(clave) || { localidad: String(v.localidad || "").trim(), tarifa: "NORMAL", valorUnitario: unitario, cantidad: 0, totalSinIva: 0, registrosOrigen: [], sinRegistro: true }
        g.cantidad += cantidad
        g.totalSinIva = r2(g.totalSinIva + subtotal)
        grupos.set(clave, g)
    })
    return [...grupos.values()]
}

// Une las filas sin registro al detalle: si ya hay una fila NORMAL de esa localidad con el mismo precio, suma ahi
// (cantidad y subtotal); si no, queda como una fila NORMAL nueva. Devuelve el detalle ordenado como en la factura.
export const unirSinRegistro = (detalle, filasSr) => {
    const filas = (Array.isArray(detalle) ? detalle : []).map((f) => ({ ...f }))
    ;(Array.isArray(filasSr) ? filasSr : []).forEach((sr) => {
        const igual = filas.find((f) => String(f.tarifa || "NORMAL").toUpperCase() === "NORMAL"
            && normLoc(f.localidad) === normLoc(sr.localidad) && Math.abs(num(f.valorUnitario) - num(sr.valorUnitario)) < 0.005)
        if (igual) {
            igual.cantidad = num(igual.cantidad) + num(sr.cantidad)
            igual.totalSinIva = r2(num(igual.totalSinIva) + num(sr.totalSinIva))
        } else {
            filas.push({ ...sr })
        }
    })
    return filas.sort((a, b) => {
        const loc = String(a.localidad).localeCompare(String(b.localidad))
        if (loc !== 0) return loc
        const base = (t) => String(t || "NORMAL").split(" ")[0].toUpperCase()
        const ta = (ORDEN_TARIFA[base(a.tarifa)] ?? 999) - (ORDEN_TARIFA[base(b.tarifa)] ?? 999)
        if (ta !== 0) return ta
        return num(b.valorUnitario) - num(a.valorUnitario)
    })
}
