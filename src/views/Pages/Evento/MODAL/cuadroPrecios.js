import { calcularPrecio, porcentajeIva, NOMBRES_METODO } from "views/Pages/TicketsImpresion/precios"
import { configComisionExtra } from "utils/comisionExtra"

/* Cuadro de precios de un evento (Evento > Cuadro de precios): para cada localidad y cada metodo de pago, el desglose de
   UN boleto con la misma formula de la venta (calcularPrecio, igual que GetValores):
     subtotal (precio de la localidad) + IVA + Servicio Em. + comision adicional + comision del metodo de pago = total
   Los valores salen de la configuracion actual: precios de la localidad, IVA del evento, Servicio Em. (Comisiones del
   evento), comision adicional del evento y el % de cada metodo para este evento (Ajustes > Metodos de pago / % por evento). */

export const TIPOS_PRECIO_CUADRO = [
    { clave: "precio_normal", texto: "Precio normal" },
    { clave: "precio_tarjeta", texto: "Precio tarjeta (TC/TD)" },
    { clave: "precio_discapacidad", texto: "Precio discapacidad" },
    { clave: "precio_descuento", texto: "Precio con descuento" },
]

export const CONFIG_CUADRO_INICIAL = { metodos: null, tipo_precio: "precio_normal" } // metodos null = todos los activos

const num = (v) => {
    const n = parseFloat(v)
    return Number.isFinite(n) ? n : 0
}
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
// % de "parte" sobre "sobre" con 2 decimales (0 si no hay base)
const pct = (parte, sobre) => (sobre > 0 ? r2((parte * 100) / sobre) : 0)

export const nombreMetodo = (m) => NOMBRES_METODO[m] || m

// Metodos que se muestran, en el orden guardado; los guardados que ya no estan activos no salen
export function metodosVisibles(metodos, config) {
    const activos = (metodos || []).filter((m) => m && m.metodo)
    if (!config || !Array.isArray(config.metodos)) return activos
    return config.metodos.map((nombre) => activos.find((m) => m.metodo === nombre)).filter(Boolean)
}

export function filaCuadro({ localidad, evento, metodo, tipoPrecio = "precio_normal" }) {
    const p = calcularPrecio({ localidad, evento, metodo, config: { tipoPrecio } })
    const extraCfg = configComisionExtra(evento)
    return {
        metodo: metodo.metodo,
        nombre: nombreMetodo(metodo.metodo),
        subtotal: p.base,
        iva: p.iva,
        iva_pct: r2(porcentajeIva(evento) * 100),
        servicio: p.comision,
        servicio_pct: pct(p.comision, p.base),
        extra: p.comision_extra,
        extra_pct: extraCfg && extraCfg.tipo === "porcentaje" ? r2(extraCfg.valor) : pct(p.comision_extra, p.base),
        banco: p.comision_bancaria,
        banco_pct: r2(num(metodo.comision_porcentaje) * 100),
        total: p.total,
        // El Servicio Em. no se cobra con este metodo (Evento > Forma de pago)
        sin_servicio: metodo.aplica_comision_boleto === false && num(localidad?.comision_boleto) > 0,
    }
}

export function cuadroPrecios({ evento, localidades, metodos, config }) {
    const tipoPrecio = (config && config.tipo_precio) || "precio_normal"
    const lista = metodosVisibles(metodos, config)
    const extraCfg = configComisionExtra(evento)
    return {
        extra_nombre: extraCfg ? extraCfg.nombre : null,
        iva_pct: r2(porcentajeIva(evento) * 100),
        localidades: (localidades || []).map((l) => ({
            id: l.id,
            nombre: l.localidad || l.nombre || "Localidad",
            // la localidad no tiene ese precio: la venta usa el precio normal
            usa_normal: tipoPrecio !== "precio_normal" && !(num(l[tipoPrecio]) > 0),
            filas: lista.map((m) => filaCuadro({ localidad: l, evento, metodo: m, tipoPrecio })),
        })),
    }
}
