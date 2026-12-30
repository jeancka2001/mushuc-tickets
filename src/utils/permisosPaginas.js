import axios from "axios"
import { clienteInfo, getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Que paginas del panel ve cada usuario (Ajustes > Permisos de paginas; backend
   MS-LOGIN-BOLETERIA PermisosPaginas.controller.js).
   - Cada pagina del menu tiene una clave fija (PAGINAS). Sus rutas internas (detalle, editor...)
     usan la misma clave.
   - Lista configurada para el usuario o su rol -> se ve SOLO lo de esa lista.
   - Sin configuracion (null) -> lo de siempre: los roles escritos en cada ruta (permiso: [...]).
   - Rutas sin clave (detalles compartidos como /Reporte/:id) siguen con su permiso fijo. */

export const PAGINAS = [
    { clave: "inicio", nombre: "Inicio", seccion: "General", rutas: ["/Inicio"] },
    { clave: "noticias", nombre: "Noticias", seccion: "General", rutas: ["/Noticias"] },
    { clave: "casa593", nombre: "Casa 593", seccion: "General", rutas: ["/Casa593"] },
    { clave: "tickets", nombre: "Tickets (diseñar e imprimir boletos)", seccion: "General", rutas: ["/Tickets-Impresion", "/Tickets-Impresion/:codigoEvento", "/Tickets-Impresion/:codigoEvento/imprimir"] },
    { clave: "sorteo", nombre: "Rifa / Sorteo", seccion: "General", rutas: ["/Rifa-Sorteo", "/Rifa-Sorteo/:codigoEvento"] },
    { clave: "devoluciones", nombre: "Devoluciones (datos de cuentas de clientes)", seccion: "General", rutas: ["/Devoluciones", "/Devoluciones/:codigoEvento"] },
    { clave: "soporte", nombre: "Soporte (tickets de los clientes)", seccion: "General", rutas: ["/Soporte"] },
    { clave: "chats", nombre: "Chats (conversación en vivo con los clientes)", seccion: "General", rutas: ["/Chats"] },
    { clave: "correos", nombre: "Correos masivos (enviar avisos por correo)", seccion: "General", rutas: ["/Correos-Masivos"] },
    { clave: "qr_viewer", nombre: "QR Viewer", seccion: "General", rutas: ["/qr-viewer"] },
    { clave: "preregistros", nombre: "Preregistros", seccion: "General", rutas: ["/preregistros"] },
    { clave: "stand", nombre: "Venta en stand", seccion: "General", rutas: ["/Stand/:id"] },
    { clave: "espacios", nombre: "Crear espacio", seccion: "Gestión de eventos", rutas: ["/Espacio"] },
    { clave: "eventos", nombre: "Eventos", seccion: "Gestión de eventos", rutas: ["/Evento", "/Evento/:id"] },
    // Sin ruta propia: es la pestaña "Localidades y asientos" dentro de cada evento (el usuario ademas debe tener el evento asignado)
    { clave: "evento_localidades", nombre: "Eventos: pestaña Localidades y asientos (agregar/quitar asientos)", seccion: "Gestión de eventos", rutas: [] },
    // Dentro de Localidades y asientos: renumerar mesas y cambiar los asientos de una compra (reenvia el correo). Tambien vendedores
    { clave: "evento_ventas_asientos", nombre: "Eventos: Ventas y asientos de la localidad (cambiar asientos de una compra, renumerar mesas)", seccion: "Gestión de eventos", rutas: [] },
    // Dentro de Localidades y asientos: SOLO agregar o quitar sillas, mesas o filas libres (sin cambiar tipo ni precios). Con el evento asignado
    { clave: "evento_sillas", nombre: "Eventos: Agregar o quitar sillas y mesas (solo en los eventos asignados)", seccion: "Gestión de eventos", rutas: [] },
    // Aprobar > detalle de una compra con Deuna: consultar a Deuna y aceptar el pago (la compra pasa a Pagado con sus entradas)
    { clave: "verificar_deuna", nombre: "Aprobar: Verificar y aceptar pagos de Deuna", seccion: "Ventas", rutas: [] },
    { clave: "suscriptores", nombre: "Suscriptores", seccion: "Clientes", rutas: ["/suscritor"] },
    { clave: "vender", nombre: "Vender tickets", seccion: "Ventas", rutas: ["/Vender-Tickets", "/Vender-Tickets/vender/:id"] },
    { clave: "aprobar", nombre: "Ventas por aprobar", seccion: "Ventas", rutas: ["/Aprobar-Ventas", "/Aprobar/:id"] },
    { clave: "informe", nombre: "Informe de ventas", seccion: "Ventas", rutas: ["/Informe"] },
    { clave: "mi_reporte", nombre: "Mi reporte (mis ventas y comisión)", seccion: "Ventas", rutas: ["/Mi-Reporte"] },
    { clave: "reporte_usuarios", nombre: "Reporte por usuario", seccion: "Ventas", rutas: ["/Reporte-Usuarios"] },
    { clave: "comisiones", nombre: "Comisiones de vendedores", seccion: "Ventas", rutas: ["/Reporte-Comisiones"] },
    { clave: "ventas_sin_registro", nombre: "Ventas sin registro (boletos físicos)", seccion: "Ventas", rutas: ["/Ventas-Sin-Registro"] },
    { clave: "comprobantes", nombre: "Comprobantes de pago", seccion: "Ventas", rutas: ["/Comprobantes-Pago"] },
    { clave: "gestion_personal", nombre: "Gestión personal (usuarios)", seccion: "Ajustes", rutas: ["/Gestion-Personal"] },
    { clave: "historial", nombre: "Historial", seccion: "Ajustes", rutas: ["/info"] },
    { clave: "tokens_api", nombre: "Tokens API", seccion: "Ajustes", rutas: ["/Tokens-API"] },
    { clave: "metodos_pago", nombre: "Métodos de pago", seccion: "Ajustes", rutas: ["/Metodos-Pago"] },
    { clave: "webhook_logs", nombre: "Log webhooks", seccion: "Ajustes", rutas: ["/Webhook-Logs"] },
    { clave: "meta_pixel", nombre: "Pixeles de publicidad (Meta / TikTok)", seccion: "Ajustes", rutas: ["/Pixel-Meta"] },
    { clave: "push", nombre: "Notificaciones push", seccion: "Ajustes", rutas: ["/Notificaciones-Push"] },
    { clave: "encuestas", nombre: "Encuestas (crear y ver resultados)", seccion: "General", rutas: ["/Encuestas", "/Encuestas/editar/:id", "/Encuestas/resultados/:id"] },
    { clave: "decoracion", nombre: "Decoración de la página (nieve)", seccion: "Ajustes", rutas: ["/Decoracion"] },
    { clave: "permisos", nombre: "Permisos de páginas", seccion: "Ajustes", rutas: ["/Permisos-Paginas"] },
]

// Mushuc Ticket: modulos que no existen en esta ticketera (ocultos en el menu y cerrados en el backend) no se ofrecen
// en la pantalla de Permisos de paginas. PAGINAS queda completo: de el depende como se filtran las rutas.
// Metodos de pago si: Mushuc configura su propia comision y encendido por metodo (y por evento).
const NO_EN_MUSHUC = ["casa593", "qr_viewer", "preregistros", "historial", "tokens_api", "webhook_logs"]
export const PAGINAS_CONFIGURABLES = PAGINAS.filter((p) => !NO_EN_MUSHUC.includes(p.clave))

const CLAVE_POR_RUTA = new Map(PAGINAS.flatMap((p) => p.rutas.map((r) => [r, p.clave])))
export const claveDeRuta = (path) => CLAVE_POR_RUTA.get(path) || null

// Roles por defecto de las paginas que se revisan dentro de su propio componente (igual que el backend)
const PREDETERMINADAS = { tickets: ["admin"], evento_ventas_asientos: ["admin", "super_admin", "vendedores"], evento_sillas: ["admin", "super_admin"], verificar_deuna: ["admin", "super_admin"], sorteo: ["admin"], devoluciones: ["admin"], soporte: ["admin", "super_admin"], chats: ["admin", "super_admin"], correos: ["admin"], permisos: ["admin"], casa593: ["admin", "super_admin"], meta_pixel: ["admin"], push: ["admin"], decoracion: ["admin"], encuestas: ["admin"] }

const norm = (p) => String(p || "").trim().toLowerCase()
// permiso: [""] -> seccion desactivada a proposito (no se muestra a nadie)
const desactivada = (prop) => Array.isArray(prop.permiso) && prop.permiso.length > 0 && prop.permiso.every((p) => !String(p).trim())
const porRolFijo = (prop, perfil) => !(prop.permiso != null && prop.permiso.every((e) => e !== perfil))

export function puedeVerRuta(prop, perfil, paginas) {
    const clave = claveDeRuta(prop.path)
    // El admin nunca pierde Permisos de paginas (si no, nadie podria corregir una mala configuracion)
    if (clave === "permisos" && norm(perfil) === "admin") return true
    if (clave && Array.isArray(paginas)) return paginas.includes(clave)
    return porRolFijo(prop, perfil)
}

// Rutas que ve el usuario. Con configuracion, una seccion (Ventas, Ajustes...) aparece si tiene alguna pagina visible.
export function filtrarRutas(routes, perfil, paginas) {
    return routes.flatMap((prop) => {
        if (!prop) return []
        if (prop.collapse) {
            if (desactivada(prop)) return []
            if (!Array.isArray(paginas) && !porRolFijo(prop, perfil)) return []
            const views = filtrarRutas(prop.views || [], perfil, paginas)
            return views.length ? [{ ...prop, views }] : []
        }
        return puedeVerRuta(prop, perfil, paginas) ? [prop] : []
    })
}

// ---------- cache de "mis paginas" (por usuario: no se mezcla si otro inicia sesion en la misma pestana)
const CLAVE_CACHE = "misPaginas"
export function leerMisPaginas() {
    try {
        const c = JSON.parse(sessionStorage.getItem(CLAVE_CACHE) || "null")
        const u = clienteInfo()
        return c && u && String(c.id) === String(u.id) ? c.paginas : null
    } catch (_e) {
        return null
    }
}
const guardarMisPaginas = (paginas) => {
    try { sessionStorage.setItem(CLAVE_CACHE, JSON.stringify({ id: clienteInfo()?.id, paginas })) } catch (_e) { /* sin cache */ }
}

/* Secciones (pestanas) de La Casa 593 que se pueden dar por separado (mismas claves que el backend, SECCIONES_CASA593).
   Se guardan en la misma lista de paginas, junto a "casa593". Con "casa593" y ninguna seccion marcada se ve TODO (como siempre);
   en cuanto hay alguna marcada, solo esas. */
export const SECCIONES_CASA593 = [
    { clave: "casa593_resumen", nombre: "Resumen" },
    { clave: "casa593_vender", nombre: "Vender votos" },
    { clave: "casa593_ordenes", nombre: "Órdenes (y comprobantes)" },
    { clave: "casa593_clientes", nombre: "Clientes" },
    { clave: "casa593_altas", nombre: "Altas por chat" },
    { clave: "casa593_cuadre", nombre: "Cuadre con La Casa 593" },
    { clave: "casa593_comisiones", nombre: "Comisiones y aprobación automática" },
    { clave: "casa593_integracion", nombre: "Integración API" },
]
const CLAVES_SECCIONES_CASA593 = SECCIONES_CASA593.map((s) => s.clave)

// Marcar / desmarcar una clave de una lista de paginas: una seccion de Casa 593 marca tambien la pagina; quitar la pagina quita sus secciones
export function cambiarClave(lista, clave, si) {
    const actual = Array.isArray(lista) ? lista : []
    if (si) {
        const extra = CLAVES_SECCIONES_CASA593.includes(clave) ? ["casa593"] : []
        return [...new Set([...actual, ...extra, clave])]
    }
    if (clave === "casa593") return actual.filter((c) => c !== "casa593" && !CLAVES_SECCIONES_CASA593.includes(c))
    return actual.filter((c) => c !== clave)
}

// Secciones de Casa 593 que ve una lista de paginas (null = sin configuracion: las del rol por defecto -> todas)
export function seccionesCasa593De(paginas) {
    if (!Array.isArray(paginas)) return CLAVES_SECCIONES_CASA593
    if (!paginas.includes("casa593")) return []
    const marcadas = paginas.filter((c) => CLAVES_SECCIONES_CASA593.includes(c))
    return marcadas.length ? marcadas : CLAVES_SECCIONES_CASA593
}
export function puedoVerSeccionCasa593(clave) {
    if (!puedoVer("casa593")) return false
    return seccionesCasa593De(leerMisPaginas()).includes(clave)
}

// Para revisar dentro de una pagina si el usuario de la sesion la puede usar
export function puedoVer(clave) {
    const perfil = norm(clienteInfo()?.perfil)
    if (clave === "permisos" && perfil === "admin") return true
    const paginas = leerMisPaginas()
    if (Array.isArray(paginas)) return paginas.includes(clave)
    return (PREDETERMINADAS[clave] || []).includes(perfil)
}

// ---------- API
const BASE = "https://api.t-ickets.com/ms_login/api/v1/paginas"
const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})

// Si el servidor aun no tiene esta funcion, queda todo como siempre (null)
export async function cargarMisPaginas() {
    try {
        const { data } = await axios.get(`${BASE}/mias`, { headers: headers() })
        const paginas = Array.isArray(data?.paginas) ? data.paginas : null
        guardarMisPaginas(paginas)
        return paginas
    } catch (_e) {
        return leerMisPaginas()
    }
}
export const ConfigPaginas = async () => (await axios.get(`${BASE}/config`, { headers: headers() })).data
export const GuardarPaginasPerfil = async (perfil, paginas) => (await axios.post(`${BASE}/perfil`, { perfil, paginas }, { headers: headers() })).data
export const GuardarPaginasUsuario = async (id_usuario, paginas) => (await axios.post(`${BASE}/usuario`, { id_usuario, paginas }, { headers: headers() })).data
