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

// Sillas extra por mesa (0 = ninguna): al comprar la mesa se le pueden sumar hasta estas sillas, cada una al precio de
// una silla y con su propio QR. Vale en cualquier modo, para clientes y vendedores (backend: function/sillasExtra.js).
export const MAX_SILLAS_EXTRA = 10
export function normalizarSillasExtra(v) {
    const n = parseInt(v, 10)
    return Number.isInteger(n) && n > 0 ? Math.min(n, MAX_SILLAS_EXTRA) : 0
}
export const sillasExtraDe = (config) => normalizarSillasExtra(config && config.sillas_extra)

export function normalizarVentaMesas(v) {
    if (!v || typeof v !== "object") return { ...INDIVIDUAL }
    const extra = normalizarSillasExtra(v.sillas_extra)
    const modo = ["individual", "completa", "mixto"].includes(v.modo) ? v.modo : "individual"
    const mesas = modo === "mixto" && Array.isArray(v.mesas) ? [...new Set(v.mesas.map(nombreMesa).filter(Boolean))] : []
    const config = modo === "mixto" && !mesas.length ? { ...INDIVIDUAL } : { modo, mesas }
    return extra ? { ...config, sillas_extra: extra } : config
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

/* Precio de la MESA COMPLETA para mostrar al cliente. La lista de precios del evento (ms_login ListaPreciosLocalidades)
   trae venta_mesas y sillas_mesa_min / sillas_mesa_max en las localidades de mesas que no se venden por silla.
   Solo el modo "completa" cambia lo que se muestra (en "mixto" hay mesas que se venden por silla). El cobro no cambia:
   se siguen comprando todas las sillas de la mesa (un boleto por silla), asi que el total es precio por silla x sillas. */
export function precioMesaCompleta(localidad, precioSilla) {
    if (!localidad || !localidad.venta_mesas || localidad.venta_mesas.modo !== "completa") return null
    const min = Math.floor(Number(localidad.sillas_mesa_min) || 0)
    const max = Math.floor(Number(localidad.sillas_mesa_max) || 0)
    const precio = Number(precioSilla)
    if (!(min > 0) || !(max >= min) || precioSilla === "" || precioSilla == null || !Number.isFinite(precio)) return null
    return { sillas: min, sillasMax: max, total: (precio * min).toFixed(2), desde: max > min }
}

// "$200.00 / mesa" (o "desde $200.00 / mesa" si hay mesas de distinto tamano); null si la localidad se vende por silla
export function textoPrecioMesa(localidad, precioSilla) {
    const p = precioMesaCompleta(localidad, precioSilla)
    if (!p) return null
    return `${p.desde ? "desde " : ""}$${p.total} / mesa`
}

/* Aviso de sillas extra para el encabezado del mapa: "Puedes sumar hasta 2 sillas extra por mesa ($50.00 c/u)".
   localidad.venta_mesas viene en la lista de precios (o la config ya cargada); null si la localidad no admite extra. */
export function textoSillasExtra(localidad, precioSilla) {
    const n = sillasExtraDe(localidad && normalizarVentaMesas(localidad.venta_mesas))
    if (!n) return null
    const precio = Number(precioSilla)
    const conPrecio = precioSilla !== "" && precioSilla != null && Number.isFinite(precio) ? ` ($${precio.toFixed(2)} c/u)` : ""
    return `Puedes sumar hasta ${n} silla${n === 1 ? "" : "s"} extra por mesa${conPrecio}`
}

// Detalle para el encabezado del mapa: "Mesa completa de 4 personas: $200.00"
export function detallePrecioMesa(localidad, precioSilla) {
    const p = precioMesaCompleta(localidad, precioSilla)
    if (!p) return null
    return p.desde
        ? `Mesa completa de ${p.sillas} a ${p.sillasMax} personas: desde $${p.total}`
        : `Mesa completa de ${p.sillas} personas: $${p.total}`
}
