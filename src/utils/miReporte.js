/* "Mi reporte" del panel: lo que vendio el usuario con sesion (igual que "Mi Reporte" de la app de ventas).
   Junta sus ventas con registro (reporte_ventas_usuario), su comision de vendedor (reporte_comisiones_vendedores) y
   sus ventas de boletos fisicos sin registro (ventas_sin_registro). */

const num = (n) => Number(n) || 0
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

// Fila del usuario dentro del reporte por operador (null si no vendio nada en el rango)
export const filaPropia = (operadores, idUsuario) =>
    (Array.isArray(operadores) ? operadores : []).find((o) => Number(o.id) === Number(idUsuario)) || null

// Lo del usuario a partir de la respuesta de ventas_sin_registro. null = no tiene nada (ni propio ni de su nivel 2)
export const resumenSinRegistroPropio = (resp, idUsuario) => {
    if (!resp || resp.success !== true) return null
    const mio = (resp.vendedores || []).find((v) => Number(v.id_vendedor) === Number(idUsuario)) || null
    const comisionNivel2 = r2(num(resp.comision_nivel2_total))
    if (!mio && comisionNivel2 <= 0) return null
    const comisionPropia = r2(num(mio && mio.comision))
    return {
        ventas: num(mio && mio.ventas),
        boletos: num(mio && mio.boletos),
        total: r2(num(mio && mio.total)),
        porcentaje: num(mio && mio.comision_porcentaje),
        comisionPropia,
        comisionNivel2,
        comisionTotal: r2(comisionPropia + comisionNivel2),
        neto: r2(num(mio && mio.total) - comisionPropia),
        metodos: (mio && mio.metodos) || [],
        localidades: (mio && mio.localidades) || [],
    }
}

// Totales mostrados arriba: ventas con registro + sin registro; y total a cobrar de comisiones
export const totalesMiReporte = (fila, sinRegistro, comision) => ({
    vendido: r2(num(fila && fila.pagado && fila.pagado.monto) + num(sinRegistro && sinRegistro.total)),
    boletos: num(fila && fila.pagado && fila.pagado.boletos) + num(sinRegistro && sinRegistro.boletos),
    aCobrar: r2(num(comision && comision.comision_total) + num(sinRegistro && sinRegistro.comisionTotal)),
})

// Eventos entre los que puede elegir el usuario: aquellos donde vendio (con registro, por nombre) o tiene ventas sin
// registro (por codigo). `disponibles` = eventos_disponibles del reporte (codigoEvento + nombreConcierto).
export const opcionesEventos = (nombresPropios, disponibles, sinRegistro) => {
    const mapa = new Map()
    const propios = new Set(nombresPropios || [])
    ;(disponibles || []).forEach((e) => { if (propios.has(e.nombreConcierto)) mapa.set(e.codigoEvento, e.nombreConcierto) })
    ;((sinRegistro && sinRegistro.vendedores) || []).forEach((v) =>
        (v.localidades || []).forEach((l) => { if (l.codigoEvento) mapa.set(l.codigoEvento, l.evento || l.codigoEvento) }))
    return [...mapa.entries()].map(([codigo, nombre]) => ({ codigo, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre))
}
