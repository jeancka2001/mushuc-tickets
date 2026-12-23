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

export const VISTAS_CUADRO = [
    { clave: "localidad", texto: "Por localidad", columna: "Método de pago" },
    { clave: "metodo", texto: "Por método de pago", columna: "Localidad" },
]

// metodos null = todos los activos; vista: una tabla por localidad o una por metodo de pago
export const CONFIG_CUADRO_INICIAL = { metodos: null, tipo_precio: "precio_normal", vista: "localidad" }

/* Columnas de valores del cuadro con su color (las mismas en pantalla y en el Excel): un tono suave por concepto para
   el encabezado (color) y las celdas (suave), con su texto (tinta). El Total va con los colores de la marca (coloresMarca). */
export const CONCEPTOS_CUADRO = [
    { clave: "subtotal", titulo: "Subtotal", color: "#e4e7ec", suave: "#f6f7f9", tinta: "#344054" },
    { clave: "iva", pct: "iva_pct", titulo: "IVA", color: "#d6e6ff", suave: "#f0f6ff", tinta: "#1d3f8f" },
    { clave: "servicio", pct: "servicio_pct", titulo: "Servicio Em.", color: "#d3f2de", suave: "#effbf3", tinta: "#17603a" },
    { clave: "extra", pct: "extra_pct", titulo: "Comisión adicional", color: "#fdedc4", suave: "#fffaeb", tinta: "#7a4b06" },
    { clave: "banco", pct: "banco_pct", titulo: "Comisión del método", corto: "Com. método", color: "#fbdde9", suave: "#fff3f8", tinta: "#8a1c4a" },
    { clave: "total", titulo: "Total", total: true },
]

// Conceptos que lleva este cuadro: la comision adicional solo si el evento la tiene, con su nombre
export const conceptosCuadro = (cuadro) => CONCEPTOS_CUADRO
    .filter((c) => c.clave !== "extra" || (cuadro && cuadro.extra_nombre))
    .map((c) => (c.clave === "extra" ? { ...c, titulo: cuadro.extra_nombre } : c))

const hex6 = (h) => {
    const t = String(h || "").replace("#", "").trim()
    return /^[0-9a-f]{3}$/i.test(t) ? t.split("").map((x) => x + x).join("") : /^[0-9a-f]{6}$/i.test(t) ? t : "000000"
}
// Color mezclado con blanco: cuanto = parte del color (0 blanco, 1 el color)
export const mezclar = (hex, cuanto) => {
    const h = hex6(hex)
    return "#" + [0, 2, 4].map((i) => {
        const v = parseInt(h.slice(i, i + 2), 16)
        return Math.round(255 - (255 - v) * cuanto).toString(16).padStart(2, "0")
    }).join("")
}
// Colores de la marca para el cuadro: barra de cada tabla (tinta) y la columna Total (acento)
export const coloresMarca = (marca) => {
    const tinta = "#" + hex6(marca && marca.tinta)
    const acento = "#" + hex6((marca && marca.acento) || "#f98017")
    return { tinta, acento, totalSuave: mezclar(acento, 0.14) }
}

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

/* Bloques (tablas) del cuadro segun la vista:
   - "localidad": una tabla por localidad, una fila por metodo de pago.
   - "metodo": una tabla por metodo de pago, una fila por localidad.
   Cada bloque: { clave, titulo, notas[], columna, filas[] } y cada fila trae los valores de filaCuadro + etiqueta y nota
   (nota: la localidad no tiene el precio elegido; que el metodo no cobre el Servicio Em. lo dice sin_servicio). */
export function bloquesCuadro(cuadro, vista = "localidad") {
    const locs = (cuadro && cuadro.localidades) || []
    if (vista === "metodo") {
        const metodos = locs.length ? locs[0].filas : [] // todas las localidades tienen los mismos metodos, en el mismo orden
        return metodos.map((m, i) => {
            const filas = locs.map((l) => ({
                ...l.filas[i],
                clave: l.id || l.nombre,
                etiqueta: l.nombre,
                nota: l.usa_normal ? "se usa el precio normal" : null,
            }))
            const notas = [`Comisión del método: ${String(m.banco_pct).replace(".", ",")} %`]
            if (filas.some((f) => f.sin_servicio)) notas.push("no cobra el Servicio Em.")
            return { clave: m.metodo, titulo: m.nombre, notas, columna: "Localidad", filas }
        })
    }
    return locs.map((l) => ({
        clave: l.id || l.nombre,
        titulo: l.nombre,
        notas: l.usa_normal ? ["sin ese precio: se usa el precio normal"] : [],
        columna: "Método de pago",
        filas: l.filas.map((f) => ({ ...f, clave: f.metodo, etiqueta: f.nombre, nota: null })),
    }))
}
