import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

// Panel de La Casa 593 (solo admin / super_admin): el backend valida el perfil con el
// token de sesion (Authorization) y responde 403 a cualquier otro usuario.
const BASE = "https://api.t-ickets.com/ms_login/api/v1/casa593_admin"

const headers = () => ({
    'Content-Type': 'application/json',
    'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
    'Authorization': `Bearer ${getUsuario()}`,
})

// Quita los filtros vacios para no mandar "?estado=&buscar="
const limpiar = (params = {}) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined))

const get = async (ruta, params) => {
    const { data } = await axios.get(`${BASE}${ruta}`, { headers: headers(), params: limpiar(params) })
    return data
}

export const ResumenCasa593 = (params) => get("/resumen", params)
export const OrdenesCasa593 = (params) => get("/ordenes", params)
export const OrdenCasa593 = (ordenId) => get(`/ordenes/${encodeURIComponent(ordenId)}`)
export const ClientesCasa593 = (params) => get("/clientes", params)
// Buscar cliente por WhatsApp, cedula, correo o nombre: { data: [{ telefono, estado: VINCULADO | DESVINCULADO | ALTA_PENDIENTE | SIN_VINCULO,
// nombre, apellido, ciudad, correo, cedula, motivo, compras }] }
export const BuscarClienteCasa593 = (q) => get("/clientes/buscar", { q })
export const AltasCasa593 = (params) => get("/altas", params)
export const LiquidacionCasa593 = (params) => get("/liquidacion", params)

export const ReacreditarOrdenCasa593 = async (ordenId) => {
    const { data } = await axios.post(`${BASE}/ordenes/${encodeURIComponent(ordenId)}/reacreditar`, {}, { headers: headers() })
    return data
}

// Transferencia: el admin confirma que el dinero llego (con el numero de comprobante) y se acreditan los votos.
// Sirve para ordenes "por revisar" (comprobante enviado por el bot) o pendientes (venta desde la pagina).
// forzar: el admin ya vio el aviso de "comprobante ya usado" y confirma que es otro pago
// extra (pago incompleto): { montoRecibidoCentavos, aceptarDiferencia, comentario } -- el servidor no aprueba un pago por
// menos de lo pedido sin aceptarDiferencia + comentario (y si no cubre el precio del paquete, solo un admin)
export const AprobarTransferenciaCasa593 = async (ordenId, referencia, forzar = false, extra = null) => {
    const { data } = await axios.post(`${BASE}/ordenes/${encodeURIComponent(ordenId)}/aprobar_transferencia`,
        { referencia, ...(forzar ? { forzar: true } : {}), ...(extra || {}) }, { headers: headers() })
    return data
}

// Aprueba y, si el N° de comprobante ya se uso (en otra orden de votos o en una compra de tickets), avisa y solo
// sigue si el admin confirma que es otro pago. cancelado: true si no confirmo.
export const AprobarTransferenciaConAviso = async (ordenId, referencia, extra = null) => {
    const r = await AprobarTransferenciaCasa593(ordenId, referencia, false, extra)
    if (r?.codigo !== "COMPROBANTE_DUPLICADO") return r
    const ok = window.confirm(`⚠️ ${r.mensaje || r.message}.\n\nRevisa en el banco que sea OTRA transferencia distinta.\n¿Aprobar igual? (queda registrado que lo aprobaste con el aviso)`)
    return ok ? AprobarTransferenciaCasa593(ordenId, referencia, true, extra) : { ...r, cancelado: true }
}

// Comentario de equipo en una orden. Solo se agregan: ningun comentario se edita ni se borra
export const ComentarOrdenCasa593 = async (ordenId, texto) => {
    const { data } = await axios.post(`${BASE}/ordenes/${encodeURIComponent(ordenId)}/comentarios`, { texto }, { headers: headers() })
    return data
}
// Estado de un pago incompleto / excedido: { resolucion, nota, montoAdicionalCentavos? }. Solo admin
export const ResolucionPagoCasa593 = async (ordenId, cuerpo) => {
    const { data } = await axios.post(`${BASE}/ordenes/${encodeURIComponent(ordenId)}/resolucion_pago`, cuerpo, { headers: headers() })
    return data
}
// Unir dos ordenes del mismo cliente (pago en dos transferencias): { otraOrden, aplicar, nota }. aplicar=false solo revisa. Solo admin
export const UnirOrdenesCasa593 = async (ordenId, cuerpo) => {
    const { data } = await axios.post(`${BASE}/ordenes/${encodeURIComponent(ordenId)}/unir`, cuerpo, { headers: headers() })
    return data
}
// Guardar para despues ("guardar") o recuperar ("recuperar") transferencias por revisar: dejan de contar en el resumen y las listas. Solo admin
export const GuardarOrdenesCasa593 = async (accion, ordenIds, nota = "") => {
    const { data } = await axios.post(`${BASE}/ordenes/guardadas`, { accion, ordenIds, nota }, { headers: headers() })
    return data
}
export const RechazarTransferenciaCasa593 = async (ordenId, motivo) => {
    const { data } = await axios.post(`${BASE}/ordenes/${encodeURIComponent(ordenId)}/rechazar_transferencia`, { motivo }, { headers: headers() })
    return data
}

// ---------- Vender votos desde la pagina (mismos servicios que usa el bot de WhatsApp) ----------
// Responden siempre HTTP 200 con { success, codigo, ... }; el telefono puede ir como 09..., 593... o +593...
const BOT = "https://api.t-ickets.com/ms_login/api/v1/casa593"
const postBot = async (ruta, body) => {
    const { data } = await axios.post(`${BOT}${ruta}`, body, { headers: headers() })
    return data
}
const getBot = async (ruta) => {
    const { data } = await axios.get(`${BOT}${ruta}`, { headers: headers() })
    return data
}
export const EstadoCliente = (telefono) => postBot("/estado", { telefono })
export const PedirCodigo = (telefono, correo) => postBot("/vinculos/codigo", { telefono, correo })
export const ConfirmarCodigo = (telefono, codigo, correo) => postBot("/vinculos", { telefono, codigo, correo })
export const CrearCuenta = (datos) => postBot("/cuentas", { ...datos, aceptaTerminos: true })
export const Votacion = () => getBot("/votacion")
export const Paquetes = () => getBot("/paquetes")
export const OrdenesPendientes = (telefono) => postBot("/ordenes/pendientes", { telefono })
export const CrearOrden = (telefono, paqueteId) => postBot("/ordenes", { telefono, paqueteId })
// metodo: "pagoplux" (tarjeta, pide cedula) o "deuna" (app Deuna, sin cedula)
export const GenerarLink = (datos) => postBot("/ordenes/link", datos)
// comisionTicketera: el cargo del plan (solo se cobra si la transferencia tiene "cobrar cargo del plan" en Comisiones)
export const DatosTransferencia = (telefono, ordenId, comisionTicketera) => postBot("/ordenes/transferencia/datos", { telefono, ordenId, comisionTicketera })
// Foto del comprobante (URL ya subida): la orden queda "En revision" hasta que un admin la apruebe en Ordenes
export const RegistrarTransferencia = (telefono, ordenId, comprobante) => postBot("/ordenes/transferencia", { telefono, ordenId, comprobante })
export const VerificarPago = (telefono, ordenId) => postBot("/ordenes/verificar", { telefono, ordenId })
export const AnularOrden = (telefono, ordenId) => postBot("/ordenes/anular", { telefono, ordenId })
export const DarVotos = (datos) => postBot("/votos", { ...datos, tipo: "pagado" })

// Trae todas las paginas (hasta `maximo` filas) para exportar a Excel con los filtros actuales.
// Devuelve { filas, total, completo }: total = lo que dice el servidor; completo = false si quedaron filas fuera (por el tope o por un corte).
// sin_conteos: las paginas no recalculan los conteos de las pestanas (solo hacen falta en la pantalla).
export const MAX_EXPORTAR = 100000
export const TodasLasPaginasInfo = async (consulta, params = {}, maximo = MAX_EXPORTAR) => {
    const filas = []
    let total = 0
    for (let page = 1; filas.length < maximo; page++) {
        const r = await consulta({ ...params, page, limit: 500, sin_conteos: 1 })
        const data = Array.isArray(r?.data) ? r.data : []
        total = Number(r?.total || total || 0)
        filas.push(...data)
        if (data.length < 500 || filas.length >= total) break
    }
    const lista = filas.slice(0, maximo)
    return { filas: lista, total: Math.max(total, lista.length), completo: lista.length >= total }
}
export const TodasLasPaginas = async (consulta, params = {}, maximo = MAX_EXPORTAR) => (await TodasLasPaginasInfo(consulta, params, maximo)).filas

// Cargos por metodo de pago de Casa 593 (cargo del plan, % sobre el precio y valor fijo en centavos).
// metodos: { PAGOPLUX: { cargoPlan, porcentaje, fijoCentavos }, DEUNA, RECAUDACION, TRANSFERENCIA }
export const ComisionesCasa593 = () => get("/comisiones")
export const GuardarComisionesCasa593 = async (metodos) => {
    const { data } = await axios.post(`${BASE}/comisiones`, { metodos }, { headers: headers() })
    return data
}

// ---------- Integracion API (la pagina de La Casa 593 cobra con nuestras pasarelas) ----------
const post = async (ruta, body = {}) => {
    const { data } = await axios.post(`${BASE}${ruta}`, body, { headers: headers() })
    return data
}
export const IntegracionCasa593 = () => get("/integracion")
export const GuardarWebhookCasa593 = (url, urlPrueba) => post("/integracion/webhook", { url, urlPrueba })
export const NuevoSecretoCasa593 = () => post("/integracion/secreto")
export const CrearTokenCasa593 = (modo, nombre) => post("/integracion/token", { modo, nombre })
export const RevocarTokenCasa593 = (id) => post(`/integracion/token/${encodeURIComponent(id)}/revocar`)
export const ProbarAvisoCasa593 = (modo) => post("/integracion/probar", { modo })

// ---------- Acciones sobre ordenes (panel Casa 593 -> Ordenes) ----------
// Anular una orden pendiente / por revisar (con o sin N° de comprobante). Si ya estaba pagada por su link, el servidor la acredita en vez de anularla.
export const AnularOrdenCasa593 = (ordenId, motivo) => post(`/ordenes/${encodeURIComponent(ordenId)}/anular`, { motivo })
// Guardar el N° de comprobante de una transferencia sin aprobarla: { success, numero, duplicado, message }
export const GuardarComprobanteCasa593 = (ordenId, numero) => post(`/ordenes/${encodeURIComponent(ordenId)}/comprobante`, { numero })
// Aprobacion automatica de transferencias: { activo, porServidor, porPagina, topes: { maxUsd, maxPorDia, bancos } }. Cambiarla: solo admin
export const AprobacionAutomaticaCasa593 = () => get("/transferencia_auto")
export const GuardarAprobacionAutomaticaCasa593 = (activo) => post("/transferencia_auto", { activo })
// Analizar el pago de una orden en la pasarela (Deuna / banco / tarjeta): { conclusion, resultados: [{ metodo, enviado, respuesta, estado, pagado, montoCentavos, error, avisoDeuna }] }. Solo consulta
export const AnalizarPagoCasa593 = (ordenId) => post(`/ordenes/${encodeURIComponent(ordenId)}/analizar_pago`)
// Leer con el OCR los comprobantes sin N° (no aprueba nada): { leidos, conNumero, sinNumero, noLeidos, repetidos, quedan }
export const LeerComprobantesOcrCasa593 = (limite = 20) => post("/comprobantes/leer_ocr", { limite })
// Volver a preguntar a Deuna por las ordenes anuladas / pendientes de los ultimos dias: { revisadas, acreditadas: [ordenId], conProblema }
export const RevisarPagosDeunaCasa593 = (dias = 3) => post("/deuna/revisar", { dias })

// ---------- Comprobantes repetidos, correo al cliente y galeria de comprobantes ----------
// Quien mas uso el N° de comprobante de una orden (otros clientes, pagados o no): { veredicto, gravedad, conclusion, recomendacion, coincidencias, resumen }. Solo consulta
export const AnalizarComprobanteCasa593 = (ordenId) => get(`/ordenes/${encodeURIComponent(ordenId)}/analisis_comprobante`)
// Todos los N° de comprobante usados en mas de una orden / compra, del mas grave al menos: { total, altas, medias, bajas, grupos }
export const ComprobantesRepetidosCasa593 = () => get("/comprobantes/repetidos")
// Correo al cliente de la orden (el servidor toma el destinatario de la orden): { success, destino, message }
export const EnviarCorreoCasa593 = (ordenId, asunto, mensaje) => post(`/ordenes/${encodeURIComponent(ordenId)}/enviar_correo`, { asunto, mensaje })
// Galeria "Comprobantes de pago -> Casa 593": { data: [{ orden_id, comprobante_url, estado, numero_comprobante, comprobante_repetido, foto_repetida, cuenta_externa, ... }] }
export const ComprobantesCasa593 = (params) => get("/comprobantes", params)
