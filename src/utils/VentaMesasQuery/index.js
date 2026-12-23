import { AxioBoleteria } from "utils/index"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Metodo de venta de una localidad de mesas (backend: function/ventaMesas.js):
     individual -> sillas sueltas o mesa completa (como siempre)
     completa   -> los clientes solo compran mesas completas
     mixto      -> las mesas de la lista solo completas; las demas tambien por silla
   Solo aplica a clientes; el personal puede vender sillas sueltas. */
export const MODOS_VENTA_MESAS = [
    { valor: "individual", titulo: "Silla individual", detalle: "El cliente puede comprar sillas sueltas o la mesa completa." },
    { valor: "completa", titulo: "Solo mesa completa", detalle: "El cliente solo puede comprar mesas completas." },
    { valor: "mixto", titulo: "Mixto", detalle: "Las mesas que marques solo se venden completas; las demás también por silla." },
]
const INDIVIDUAL = { modo: "individual", mesas: [] }

const nombreMesa = (v) => String(v == null ? "" : v).trim().toUpperCase()

export function normalizarVentaMesas(v) {
    if (!v || typeof v !== "object") return { ...INDIVIDUAL }
    const modo = ["individual", "completa", "mixto"].includes(v.modo) ? v.modo : "individual"
    const mesas = modo === "mixto" && Array.isArray(v.mesas) ? [...new Set(v.mesas.map(nombreMesa).filter(Boolean))] : []
    return modo === "mixto" && !mesas.length ? { ...INDIVIDUAL } : { modo, mesas }
}

export function mesaSoloCompleta(config, mesa) {
    if (!config) return false
    if (config.modo === "completa") return true
    if (config.modo === "mixto") return config.mesas.includes(nombreMesa(mesa))
    return false
}

export async function obtenerVentaMesas(idLocalidad) {
    try {
        const { data } = await AxioBoleteria.get("api/v1/venta_mesas/" + encodeURIComponent(idLocalidad))
        return normalizarVentaMesas(data && data.data)
    } catch (_e) {
        return { ...INDIVIDUAL }
    }
}

export async function guardarVentaMesas(idLocalidad, config) {
    const { data } = await AxioBoleteria.put("api/v1/guardar_venta_mesas/" + encodeURIComponent(idLocalidad),
        normalizarVentaMesas(config), { headers: { Authorization: `Bearer ${getUsuario()}` } })
    if (data && data.success) borrarCacheVentaMesas(idLocalidad)
    return data
}

// Cache corto para la pagina de compra: cada mesa del mapa pregunta por su localidad y no debe ir al servidor
// una vez por mesa. Si el admin cambia el metodo, la pagina lo toma en menos de un minuto.
const VIGENCIA_MS = 60 * 1000
const cache = new Map() // idLocalidad -> { config, hasta, promesa }

export function cargarVentaMesas(idLocalidad) {
    if (!idLocalidad) return Promise.resolve({ ...INDIVIDUAL })
    const clave = String(idLocalidad)
    const c = cache.get(clave)
    if (c && (c.promesa || c.hasta > Date.now())) return c.promesa || Promise.resolve(c.config)
    const promesa = obtenerVentaMesas(clave).then((config) => {
        cache.set(clave, { config, hasta: Date.now() + VIGENCIA_MS })
        return config
    })
    cache.set(clave, { ...(c || {}), promesa })
    return promesa
}

// Lo que se sabe ahora mismo (null si todavia no cargo)
export function ventaMesasEnCache(idLocalidad) {
    const c = cache.get(String(idLocalidad))
    return c && c.config ? c.config : null
}

export function borrarCacheVentaMesas(idLocalidad) {
    if (idLocalidad == null) cache.clear()
    else cache.delete(String(idLocalidad))
}
