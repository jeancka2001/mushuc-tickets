/* Factura final de un evento: filas de las ventas de boletos fisicos sin registro, con el mismo formato que las filas
   de DETALLE DEL EVENTO (localidad, tarifa, precio unitario, cantidad, subtotal sin IVA), para sumarlas a los totales. */

const num = (n) => Number(n) || 0
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

// ventas = `ventas` de ventas_sin_registro (se ignoran las anuladas). Agrupa por localidad y precio sin IVA.
export const filasSinRegistro = (ventas) => {
    const grupos = new Map()
    ;(Array.isArray(ventas) ? ventas : []).forEach((v) => {
        if (v.estado === "Anulado") return
        const cantidad = num(v.cantidad)
        const subtotal = num(v.subtotal)
        if (cantidad <= 0 || subtotal <= 0) return
        const unitario = r2(subtotal / cantidad)
        const clave = `${String(v.localidad || "").trim().toUpperCase()}||${unitario.toFixed(2)}`
        const g = grupos.get(clave) || { localidad: String(v.localidad || "").trim(), tarifa: "SIN REGISTRO", valorUnitario: unitario, cantidad: 0, totalSinIva: 0, registrosOrigen: [], sinRegistro: true }
        g.cantidad += cantidad
        g.totalSinIva = r2(g.totalSinIva + subtotal)
        grupos.set(clave, g)
    })
    return [...grupos.values()].sort((a, b) => a.localidad.localeCompare(b.localidad) || b.valorUnitario - a.valorUnitario)
}
