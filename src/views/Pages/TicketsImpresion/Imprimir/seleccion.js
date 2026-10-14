import { displayMesaNombre } from "utils/constantes";

// Logica pura para elegir asientos a imprimir: grupos del mapa, rangos escritos
// ("de la mesa A1 a la A4, sillas 1 a 6" / "de la fila A a la C, sillas 10 a 20") y el
// resumen de lo elegido.

export const comparar = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), "es", { numeric: true })

export const nombreMesa = (mesa) => displayMesaNombre(mesa)

// Tipo de la localidad segun sus asientos
export const tipoDeAsientos = (asientos) => {
    if (asientos.some((a) => a.mesa)) return "mesa"
    if (asientos.some((a) => a.typo === "correlativo" || (!a.fila && !a.mesa))) return "correlativo"
    return "fila"
}

const ordenar = (asientos) => [...asientos].sort((a, b) => comparar(a.fila, b.fila) || comparar(a.mesa, b.mesa) || comparar(a.numero, b.numero))

// Grupos para dibujar: correlativo -> uno solo; fila -> por fila; mesa -> por mesa (con su fila)
export function agrupar(asientos) {
    const grupos = []
    for (const a of ordenar(asientos)) {
        const clave = a.mesa ? `m|${a.mesa}` : a.typo === "correlativo" || !a.fila ? "" : `f|${a.fila}`
        let g = grupos[grupos.length - 1]
        if (!g || g.clave !== clave) {
            g = {
                clave,
                titulo: a.mesa ? `Mesa ${nombreMesa(a.mesa)}` : clave ? `Fila ${a.fila}` : "",
                fila: a.fila || null,
                mesa: a.mesa || null,
                asientos: [],
            }
            grupos.push(g)
        }
        g.asientos.push(a)
    }
    return grupos
}

export const filasDe = (asientos) => [...new Set(asientos.map((a) => a.fila).filter(Boolean))].sort(comparar)
export const mesasDe = (asientos) => {
    const vistas = new Map()
    for (const a of ordenar(asientos)) if (a.mesa && !vistas.has(a.mesa)) vistas.set(a.mesa, { mesa: a.mesa, nombre: nombreMesa(a.mesa), fila: a.fila })
    return [...vistas.values()]
}

export const seleccionable = (a) => a.clase !== "en_proceso"

/* Si un asiento entra al elegir en bloque (mesa/fila completa, rango, siguientes libres).
   Por defecto solo los libres sin imprimir; con opciones tambien los vendidos/asignados
   (se imprime su copia) y los ya impresos (reimpresion). A mano se puede elegir cualquiera
   que no este en un carrito. */
export function entraEnBloque(a, { incluirVendidos = false, incluirImpresos = false } = {}) {
    if (!seleccionable(a)) return false
    if (a.impresion) return incluirImpresos
    return a.clase === "disponible" || incluirVendidos
}

const entre = (lista, desde, hasta) => {
    const i = lista.indexOf(desde)
    const j = lista.indexOf(hasta === "" || hasta === undefined || hasta === null ? desde : hasta)
    if (i < 0 || j < 0) return []
    return lista.slice(Math.min(i, j), Math.max(i, j) + 1)
}

/* Asientos de un rango escrito. r = { desde, hasta, sillaDesde, sillaHasta } + opciones de entraEnBloque
   - mesa: desde/hasta son mesas (internas, ej "A1"); sin sillas = mesas completas.
   - fila: desde/hasta son filas; sin sillas = filas completas.
   - correlativo: desde/hasta son numeros de entrada.
   Que asientos del rango entran lo decide entraEnBloque. */
export function asientosDelRango(asientos, tipo, r) {
    const n = (v) => (v === "" || v === null || v === undefined ? null : Number(v))
    const sd = n(r.sillaDesde)
    const sh = n(r.sillaHasta) ?? sd
    const enSillas = (a) => sd === null || (Number(a.numero) >= Math.min(sd, sh) && Number(a.numero) <= Math.max(sd, sh))
    let candidatos
    if (tipo === "mesa") {
        const mesas = new Set(entre(mesasDe(asientos).map((m) => m.mesa), r.desde, r.hasta))
        candidatos = asientos.filter((a) => mesas.has(a.mesa) && enSillas(a))
    } else if (tipo === "fila") {
        const filas = new Set(entre(filasDe(asientos), r.desde, r.hasta))
        candidatos = asientos.filter((a) => filas.has(a.fila) && enSillas(a))
    } else {
        const d = n(r.desde)
        const h = n(r.hasta) ?? d
        if (d === null) return []
        candidatos = asientos.filter((a) => Number(a.numero) >= Math.min(d, h) && Number(a.numero) <= Math.max(d, h))
    }
    return ordenar(candidatos).filter((a) => entraEnBloque(a, r))
}

// [1,2,3,5,7,8] -> "1-3, 5, 7-8"
export function tramos(numeros) {
    const lista = [...new Set(numeros.map(Number).filter(Number.isFinite))].sort((a, b) => a - b)
    const partes = []
    for (let i = 0; i < lista.length; i++) {
        let j = i
        while (j + 1 < lista.length && lista[j + 1] === lista[j] + 1) j++
        partes.push(j > i ? `${lista[i]}-${lista[j]}` : `${lista[i]}`)
        i = j
    }
    return partes.join(", ")
}

// Resumen legible de lo elegido: ["Mesa A1: sillas 1-4", "Fila B: sillas 3, 5-9", "N° 10-25"]
export function resumirSeleccion(asientos) {
    return agrupar(asientos).map((g) => {
        const nums = tramos(g.asientos.map((a) => a.numero))
        if (!g.titulo) return `N° ${nums}`
        return `${g.titulo}: ${g.asientos.length === 1 ? "silla" : "sillas"} ${nums}`
    })
}
