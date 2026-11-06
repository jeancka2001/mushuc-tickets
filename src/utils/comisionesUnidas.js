/* Comisiones de vendedores de un evento: junta lo vendido CON registro (reporte_comisiones_vendedores) y lo vendido
   SIN registro (ventas_sin_registro) en una sola fila por vendedor, igual que "Comisiones" de la app de ventas. */

const num = (n) => Number(n) || 0
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

// reg = filas de reporte_comisiones_vendedores (data); sr = respuesta de ventas_sin_registro; idSesion = usuario con sesion
export const unirComisiones = (reg, sr, idSesion = null) => {
    const filas = new Map()
    ;(Array.isArray(reg) ? reg : []).forEach((d) => {
        filas.set(Number(d.id), {
            id: Number(d.id),
            name: d.name,
            id_nivel1: d.id_nivel1 || null,
            comision_porcentaje: d.comision_porcentaje == null ? null : d.comision_porcentaje,
            ventas_reg: num(d.ventas_propias),
            cant_reg: num(d.cantidad_ventas_propias),
            ventas_sr: 0,
            boletos_sr: 0,
            directa_reg: num(d.comision_directa),
            directa_sr: 0,
            nivel2_reg: num(d.comision_nivel1_total),
            nivel2_sr: 0,
            sr: null,
        })
    })
    const srOk = sr && sr.success === true
    const vend = srOk ? (sr.vendedores || []) : []
    const fila = (v) => {
        const id = Number(v.id_vendedor)
        if (!filas.has(id)) {
            filas.set(id, {
                id, name: v.nombre, id_nivel1: v.id_nivel1 || null,
                comision_porcentaje: v.comision_porcentaje == null ? null : v.comision_porcentaje,
                ventas_reg: 0, cant_reg: 0, ventas_sr: 0, boletos_sr: 0,
                directa_reg: 0, directa_sr: 0, nivel2_reg: 0, nivel2_sr: 0, sr: null,
            })
        }
        return filas.get(id)
    }
    vend.forEach((v) => {
        const f = fila(v)
        f.sr = v
        f.ventas_sr = r2(f.ventas_sr + num(v.total))
        f.boletos_sr += num(v.boletos)
        f.directa_sr = r2(f.directa_sr + num(v.comision))
        if (f.comision_porcentaje == null && v.comision_porcentaje != null) f.comision_porcentaje = v.comision_porcentaje
    })
    // Lo que cada vendedor nivel 2 le genera a su nivel 1
    vend.forEach((v) => {
        const g = num(v.comision_nivel1)
        if (v.id_nivel1 && g > 0) {
            const padre = filas.get(Number(v.id_nivel1))
            if (padre) padre.nivel2_sr = r2(padre.nivel2_sr + g)
        }
    })
    // Quien no es admin no ve a sus nivel 2: el backend manda el total ya sumado
    if (srOk && idSesion != null && filas.has(Number(idSesion)) && num(sr.comision_nivel2_total) > 0) {
        const mio = filas.get(Number(idSesion))
        if (mio.nivel2_sr === 0) mio.nivel2_sr = r2(num(sr.comision_nivel2_total))
    }
    return [...filas.values()].map((f) => {
        const directa = r2(f.directa_reg + f.directa_sr)
        const nivel2 = r2(f.nivel2_reg + f.nivel2_sr)
        return { ...f, ventas_total: r2(f.ventas_reg + f.ventas_sr), directa, nivel2, total: r2(directa + nivel2) }
    })
}
