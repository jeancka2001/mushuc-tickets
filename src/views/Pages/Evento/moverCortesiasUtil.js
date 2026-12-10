/* Mover cortesias (sillas ocupadas sin compra) a otra silla libre de la misma localidad. Ayudas puras del panel. */

const numero = (it) => {
    if (String(it.typo || "").toLowerCase().startsWith("corr")) return Number(it.current) || 0
    const m = String(it.silla ?? "").match(/(\d+)\s*$/)
    return m ? Number(m[1]) : 0
}
const natural = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), "es", { numeric: true, sensitivity: "base" })
export const ordenSillas = (a, b) => natural(a.fila, b.fila) || natural(a.mesa, b.mesa) || numero(a) - numero(b)

export const idDeSilla = (it) => Number(it.id ?? it.idsilla ?? it.id_silla) || 0
const estado = (it) => String(it.estado ?? "").trim().toLowerCase()

// "Fila R silla 19" / "Mesa A1 silla 2" / "N° 15"
export const etiquetaSilla = (it) => {
    const tipo = String(it.typo || "").toLowerCase()
    if (tipo.startsWith("corr")) return `N° ${it.current}`
    if (tipo.startsWith("mesa")) return `Mesa ${String(it.mesa || "").split("__")[0]} silla ${numero(it)}`
    return `Fila ${it.fila} silla ${numero(it)}`
}

// Silla ocupada sin compra (cortesia asignada a mano o con boleto fisico). Con conNombre=false entran tambien las bloqueadas sin nombre
export const esCortesia = (it, conNombre = true) =>
    estado(it) === "ocupado" && !Number(it.id_registraCompra) && (!conNombre || String(it.cedula ?? "").trim() !== "")

export const esLibre = (it) => ["", "disponible"].includes(estado(it)) && !Number(it.id_registraCompra)

export const cortesiasDe = (items, idLocalidad, { conNombre = true, busqueda = "" } = {}) => {
    const q = String(busqueda || "").trim().toLowerCase()
    return (items || [])
        .filter((it) => Number(it.id_localidades) === Number(idLocalidad) && esCortesia(it, conNombre))
        .filter((it) => !q || [etiquetaSilla(it), it.cedula, it.id_registra_compra, it.silla].some((v) => String(v ?? "").toLowerCase().includes(q)))
        .sort(ordenSillas)
}

export const libresDe = (items, idLocalidad) =>
    (items || []).filter((it) => Number(it.id_localidades) === Number(idLocalidad) && esLibre(it)).sort(ordenSillas)

// Cuerpo del pedido: con una silla de inicio, las siguientes del mismo grupo; el servidor revisa todo
// codigoEvento: el backend lo exige en el panel de Mushuc para comprobar que la localidad es del evento
export const armarPedido = ({ idLocalidad, origenes, destinoInicial, aplicar, codigoEvento }) => ({
    id_localidad: Number(idLocalidad),
    origenes: [...origenes].map(Number),
    destino_inicial: Number(destinoInicial),
    aplicar: aplicar === true,
    ...(codigoEvento ? { codigoEvento: String(codigoEvento) } : {}),
})
