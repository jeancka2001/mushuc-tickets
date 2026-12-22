// Precio que sale en el boleto impreso. Misma formula que la venta (GetValores en
// utils/CarritoLocalStorang.js), para UN boleto:
//   base              precio elegido de la localidad (o escrito a mano); un descuento "sobre la base" la reduce
//   + comision        comision por boleto de la localidad (si el metodo de pago la cobra)
//   + iva             base x % de IVA del evento ("1.15" -> 15 %)
//   + comision_banco  (base + iva) x % del metodo de pago (configurado en Ajustes > Metodos de pago / por evento)
//   + comision_extra  comision adicional del evento: $ fijo por boleto o % de la base (utils/comisionExtra.js)
//   = total           un descuento "sobre el final" se resta aqui
// Las cortesias van en $0.

import { calcularComisionExtra } from "utils/comisionExtra"

export const TIPOS_PRECIO = [
    { clave: "precio_normal", texto: "Precio normal de la localidad" },
    { clave: "precio_tarjeta", texto: "Precio tarjeta" },
    { clave: "precio_discapacidad", texto: "Precio discapacidad" },
    { clave: "precio_descuento", texto: "Precio con descuento (de la localidad)" },
    { clave: "manual_base", texto: "Escribir el precio base (se suman IVA y comisiones)" },
    { clave: "manual_total", texto: "Escribir el precio final (tal cual)" },
]

export const NOMBRES_METODO = {
    "Efectivo-Local": "Efectivo local", Efectivo: "Efectivo", "Efectivo-Fisico": "Efectivo físico", "Efectivo-QR": "Efectivo QR",
    "Tarjeta-Local": "Tarjeta local", "Tarjeta-QR": "Tarjeta QR", Abitmedia: "Tarjeta (Abitmedia)", PagoPlux: "PagoPlux",
    Payphone: "Payphone", Duna: "Deuna", Transferencia: "Transferencia", Deposito: "Depósito", Stripe: "Stripe", PayPal: "PayPal",
}

export const CONFIG_PRECIO_INICIAL = {
    tipoPrecio: "precio_normal",
    manual: "",
    metodo: "Efectivo-Local",   // "" = sin metodo (sin comision bancaria)
    comisionBoleto: true,
    iva: true,
    comisionBancaria: true,
    comisionExtra: true,        // comision adicional del evento (si el evento la tiene)
    descuentoId: "",            // descuento del evento para los boletos libres ("" = ninguno)
    textoCortesia: "CORTESÍA",
    cortesiaComoTexto: true,    // en cortesias {precio} dice "CORTESÍA" en vez de "$ 0.00"
}

const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100
const num = (v) => {
    const n = parseFloat(v)
    return Number.isFinite(n) ? n : 0
}

// "1.15" -> 0.15 ; null / "1.00" / valores raros -> 0
export function porcentajeIva(evento) {
    const f = parseFloat(evento?.iva)
    return Number.isFinite(f) && f > 1 && f < 2 ? f - 1 : 0
}

/* localidad: fila de eventos_localidad (precio_normal, precio_tarjeta, ..., comision_boleto)
   metodo: { metodo, comision_porcentaje (fraccion: 0.08 = 8 %), aplica_comision_boleto } o null
   descuento: { porcentaje, aplica_sobre: "base" | "final", nombre } o null */
export function calcularPrecio({ localidad, evento, config = CONFIG_PRECIO_INICIAL, metodo = null, descuento = null, cortesia = false }) {
    const c = { ...CONFIG_PRECIO_INICIAL, ...config }
    const pct = descuento ? num(descuento.porcentaje) : 0
    const detalleBase = { metodo: metodo ? metodo.metodo : null, tipo_precio: c.tipoPrecio, descuento_nombre: pct > 0 ? descuento.nombre || null : null }

    if (cortesia) {
        return { ...detalleBase, base: 0, comision: 0, iva: 0, comision_bancaria: 0, comision_extra: 0, descuento: 0, descuento_pct: 0, total: 0, cortesia: true }
    }

    if (c.tipoPrecio === "manual_total") {
        let total = num(c.manual)
        let rebaja = 0
        if (pct > 0) { rebaja = total * pct / 100; total -= rebaja }
        return { ...detalleBase, base: r2(total + rebaja), comision: 0, iva: 0, comision_bancaria: 0, comision_extra: 0, descuento: r2(rebaja), descuento_pct: pct, total: r2(total) }
    }

    let base = c.tipoPrecio === "manual_base" ? num(c.manual) : num(localidad?.[c.tipoPrecio]) || num(localidad?.precio_normal)
    let rebaja = 0
    const sobreBase = pct > 0 && descuento.aplica_sobre === "base"
    if (sobreBase) { rebaja = base * pct / 100; base -= rebaja }
    const cobraComisionBoleto = c.comisionBoleto && (!metodo || metodo.aplica_comision_boleto !== false)
    const comision = cobraComisionBoleto ? num(localidad?.comision_boleto) : 0
    const iva = c.iva ? base * porcentajeIva(evento) : 0
    const comisionBancaria = c.comisionBancaria && metodo ? (base + iva) * num(metodo.comision_porcentaje) : 0
    // Comision adicional del evento para UN boleto (mismos boletos que pagan el Servicio Em.)
    const extra = c.comisionExtra ? calcularComisionExtra(evento, { subtotal: base, boletos: 1 }) : { monto: 0, nombre: "" }
    let total = base + comision + iva + comisionBancaria + extra.monto
    if (pct > 0 && !sobreBase) { rebaja = total * pct / 100; total -= rebaja }
    return {
        ...detalleBase,
        base: r2(base), comision: r2(comision), iva: r2(iva), comision_bancaria: r2(comisionBancaria),
        comision_extra: r2(extra.monto), comision_extra_nombre: extra.nombre || null,
        descuento: r2(rebaja), descuento_pct: pct, total: r2(total),
    }
}
