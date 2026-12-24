/* Nombres de las mesas de una localidad de mesas.
   - "Por fila" (como siempre): cada fila usa su letra y vuelve a empezar: A1..A10, B1..B10
   - "Seguida": una sola letra y el numero sigue de una fila a la otra: A1..A10, A11..A20
   La fila de cada mesa no cambia (sigue siendo A, B, C...): solo cambia el nombre de la mesa.
   La silla de una mesa se llama "<mesa>-s-<n>": al renombrar la mesa se renombran sus sillas.
   Con seccion la mesa se llama "A1__bloque-b": se numera aparte por seccion y se conserva el sufijo. */

export const NUMERACION_POR_FILA = "fila"
export const NUMERACION_SEGUIDA = "seguida"

const SEP = "__"

// Letra (o letras) de las mesas: solo A-Z / Ñ, maximo 5. Vacio -> "A"
export function letraMesas(texto) {
    const t = String(texto ?? "").trim().toUpperCase().replace(/[^A-ZÑ]/g, "").slice(0, 5)
    return t || "A"
}

// Numero de la primera mesa (1 a 9999; si no es valido, 1)
export function inicioMesas(valor) {
    const n = parseInt(valor, 10)
    return n >= 1 && n <= 9999 ? n : 1
}

const partes = (mesa) => {
    const s = String(mesa ?? "")
    const i = s.indexOf(SEP)
    return i >= 0 ? [s.slice(0, i), s.slice(i)] : [s, ""]
}

// "B1-s-3" con la mesa "A11" -> "A11-s-3". Una silla sin "-s-" no se toca
export function sillaConMesa(silla, mesa) {
    const s = String(silla ?? "")
    const i = s.lastIndexOf("-s-")
    return i >= 0 ? mesa + s.slice(i) : s
}

/* Renombra las mesas con numeracion seguida, en el orden de las filas y de las mesas en cada fila.
   No modifica la entrada: devuelve las filas nuevas.
   opciones:
     letra, inicio
     clave: "Mesas" (editor de Espacios) o "mesas" (Localidades y asientos del evento)
     renombrar(mesa): true si esa mesa se renombra; las demas se dejan igual y sus nombres no se repiten */
export function numerarSeguidas(filas, { letra, inicio, clave = "Mesas", renombrar = () => true } = {}) {
    const L = letraMesas(letra)
    const desde = inicioMesas(inicio)
    const copia = (Array.isArray(filas) ? filas : []).map((f) => ({
        ...f,
        [clave]: (Array.isArray(f && f[clave]) ? f[clave] : []).map((m) => ({ ...m, cambia: !!renombrar(m.mesa) })),
    }))
    const usadas = new Set()
    copia.forEach((f) => f[clave].forEach((m) => { if (!m.cambia) usadas.add(String(m.mesa).toUpperCase()) }))
    const contador = {}
    copia.forEach((f) => {
        f[clave] = f[clave].map(({ cambia, ...m }) => {
            if (!cambia) return m
            const seccion = partes(m.mesa)[1]
            let n = contador[seccion] ?? desde - 1
            let nombre
            do { nombre = `${L}${++n}${seccion}` } while (usadas.has(nombre.toUpperCase()))
            contador[seccion] = n
            usadas.add(nombre.toUpperCase())
            const asientos = Array.isArray(m.asientos) ? m.asientos.map((a) => ({ ...a, silla: sillaConMesa(a.silla, nombre) })) : m.asientos
            return asientos === undefined ? { ...m, mesa: nombre } : { ...m, mesa: nombre, asientos }
        })
    })
    return copia
}

// Siguiente nombre libre con numeracion seguida ("A" y usadas A1..A10 -> "A11")
export function siguienteMesaSeguida(nombresUsados, letra) {
    const L = letraMesas(letra)
    const usadas = new Set((nombresUsados || []).map((m) => String(m).toUpperCase()))
    const patron = new RegExp(`^${L}(\\d+)$`)
    let n = 0
    usadas.forEach((m) => {
        const r = partes(m)[0].match(patron)
        if (r) n = Math.max(n, Number(r[1]))
    })
    let nombre
    do { nombre = `${L}${++n}` } while (usadas.has(nombre))
    return nombre
}

// "Fila A: A1 – A10 · Fila B: A11 – A20" (para mostrar como quedan; maximo 4 filas)
export function resumenNumeracion(filas, clave = "Mesas") {
    const lista = (Array.isArray(filas) ? filas : [])
        .map((f) => {
            const mesas = (Array.isArray(f && f[clave]) ? f[clave] : []).map((m) => partes(m.mesa)[0])
            if (!mesas.length) return ""
            return `Fila ${f.fila}: ${mesas[0]}${mesas.length > 1 ? ` – ${mesas[mesas.length - 1]}` : ""}`
        })
        .filter(Boolean)
    return lista.slice(0, 4).join(" · ") + (lista.length > 4 ? " …" : "")
}
