import { TEMAS, SECCIONES } from "./temas"
import { AYUDA_MARCA } from "./marcaAyuda"

/* Logica de la ayuda (sin pantallas): que temas ve cada usuario en cada ticketera y cuales corresponden a la pagina abierta. */

const DE_ESTA_MARCA = (item, plataforma) => !item || typeof item === "string" || !item.soloEn || item.soloEn === plataforma

// Texto de un paso o nota para esta ticketera ("" si no aplica)
export function textoPara(item, marca = AYUDA_MARCA) {
    if (!DE_ESTA_MARCA(item, marca.plataforma)) return ""
    const texto = typeof item === "string" ? item : item.texto
    return String(texto || "").replace(/\{marca\}/g, marca.nombre)
}

// Tema listo para mostrar: sin pasos ni notas de la otra ticketera y con el nombre de la marca puesto
export function prepararTema(tema, marca = AYUDA_MARCA) {
    const limpiar = (lista) => (lista || []).map((x) => textoPara(x, marca)).filter(Boolean)
    return {
        ...tema,
        titulo: textoPara(tema.titulo, marca),
        resumen: textoPara(tema.resumen, marca),
        pasos: limpiar(tema.pasos),
        notas: limpiar(tema.notas),
    }
}

export const temasDeLaMarca = (marca = AYUDA_MARCA) => TEMAS.filter((t) => DE_ESTA_MARCA(t, marca.plataforma)).map((t) => prepararTema(t, marca))

// Rutas (sin /admin) que el usuario tiene en el menu. Las "oculta" no cuentan: en Mushuc son modulos de Tickets.
export function rutasDelUsuario(rutasVisibles) {
    const planas = (rutasVisibles || []).flatMap((r) => (r && r.collapse ? r.views || [] : [r]))
    return new Set(planas.filter((r) => r && r.layout === "/admin" && !r.oculta).map((r) => r.path))
}

// Un tema se ve si es general (rutas: []) o si el usuario tiene alguna de sus paginas.
// Sin lista de rutas (null) se ven todos.
export function temaVisible(tema, rutas) {
    if (!rutas) return true
    if (!tema.rutas || tema.rutas.length === 0) return true
    return tema.rutas.some((r) => rutas.has(r))
}

export function temasDelUsuario(rutasVisibles, marca = AYUDA_MARCA) {
    const rutas = rutasVisibles ? rutasDelUsuario(rutasVisibles) : null
    return temasDeLaMarca(marca).filter((t) => temaVisible(t, rutas))
}

// Agrupa por seccion en el orden de SECCIONES
export function porSeccion(temas) {
    return SECCIONES.map((seccion) => ({ seccion, temas: temas.filter((t) => t.seccion === seccion) })).filter((g) => g.temas.length)
}

const sinTildes = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()

// Busqueda por palabras: cada palabra debe aparecer en el titulo, resumen, pasos o notas
export function buscarTemas(temas, consulta) {
    const palabras = sinTildes(consulta).split(/\s+/).filter((p) => p.length > 1)
    if (!palabras.length) return temas
    const puntaje = (t) => {
        const titulo = sinTildes(t.titulo)
        const resumen = sinTildes(t.resumen)
        const cuerpo = sinTildes([...t.pasos, ...t.notas].join(" "))
        if (!palabras.every((p) => titulo.includes(p) || resumen.includes(p) || cuerpo.includes(p))) return 0
        return palabras.reduce((n, p) => n + (titulo.includes(p) ? 4 : resumen.includes(p) ? 2 : 1), 0)
    }
    return temas.map((t) => [t, puntaje(t)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).map(([t]) => t)
}

// Ruta del panel abierta, sin /admin (ej. "/admin/Evento/ABC" -> "/Evento/ABC")
const sinAdmin = (pathname) => String(pathname || "").replace(/^\/admin(?=\/|$)/, "") || "/"
// "/Evento/:id" coincide con "/Evento/ABC" (mismo numero de partes; ":algo" vale cualquier parte no vacia)
const partes = (r) => String(r || "").split("/").filter(Boolean)
const coincide = (patron, ruta) => {
    const p = partes(patron)
    const r = partes(ruta)
    return p.length === r.length && p.every((x, i) => (x.startsWith(":") ? r[i] !== "" : x.toLowerCase() === r[i].toLowerCase()))
}

// Temas de la pagina abierta: primero los que tratan de ella, despues los que la sugieren (tambienEn)
export function temasDePagina(temas, pathname) {
    const ruta = sinAdmin(pathname)
    const propios = temas.filter((t) => (t.rutas || []).some((p) => coincide(p, ruta)))
    const sugeridos = temas.filter((t) => !propios.includes(t) && (t.tambienEn || []).some((p) => coincide(p, ruta)))
    return [...propios, ...sugeridos]
}

// Colores de la marca para la ayuda (variables --ay-* de ayuda.css)
export const ESTILO_MARCA = { "--ay-tinta": AYUDA_MARCA.tinta, "--ay-acento": AYUDA_MARCA.acento, "--ay-fondo": AYUDA_MARCA.fondo }

export const buscarTema = (temas, id) => temas.find((t) => t.id === id) || null

// Pagina del panel a la que lleva el tema (la primera sin parametros)
export function paginaDelTema(tema, rutas) {
    const destino = (tema.rutas || []).find((r) => !r.includes(":") && (!rutas || rutas.has(r)))
    return destino ? "/admin" + destino : null
}
