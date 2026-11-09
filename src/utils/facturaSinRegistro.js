/* Factura final de un evento: las ventas de boletos fisicos sin registro se valoran con su SUBTOTAL (precio base, sin IVA
   ni cargos), igual que las ventas con registro, y salen en filas aparte (tarifa SIN REGISTRO) para ver cuantos se vendieron. */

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
        const g = grupos.get(clave) || { localidad: String(v.localidad || "").trim(), tarifa: "SIN REGISTRO", valorUnitario: unitario, cantidad: 0, totalSinIva: 0, registrosOrigen: [], sinRegistro: true }
        g.cantidad += cantidad
        g.totalSinIva = r2(g.totalSinIva + subtotal)
        grupos.set(clave, g)
    })
    return [...grupos.values()]
}

// Agrega las filas sin registro al detalle (no se mezclan con las NORMAL) y devuelve todo ordenado como la factura:
// por localidad y, dentro de cada una, NORMAL, DISCAPACIDAD, PROMOCION, DESCUENTO y al final SIN REGISTRO.
export const agregarSinRegistro = (detalle, filasSr) => {
    const filas = [...(Array.isArray(detalle) ? detalle : []), ...(Array.isArray(filasSr) ? filasSr : [])]
    return filas.sort((a, b) => {
        const loc = String(a.localidad).localeCompare(String(b.localidad))
        if (loc !== 0) return loc
        const base = (t) => String(t || "NORMAL").split(" ")[0].toUpperCase()
        const ta = (ORDEN_TARIFA[base(a.tarifa)] ?? 999) - (ORDEN_TARIFA[base(b.tarifa)] ?? 999)
        if (ta !== 0) return ta
        return num(b.valorUnitario) - num(a.valorUnitario)
    })
}
