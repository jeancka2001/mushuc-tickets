import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Devoluciones de un evento (backend MS-LOGIN-BOLETERIA, controller/Devoluciones.controller.js).
   La pagina publica /devolucion/<codigoEvento> solo usa el Basic; el panel exige sesion (JWT). */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/devolucion"

const headers = () => {
    const token = getUsuario()
    return {
        "Content-Type": "application/json",
        "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
}

export const mensajeDevolucion = (err, porDefecto) => err?.response?.data?.message || porDefecto

// Publico
export const DevolucionPublica = async (codigoEvento) => (await axios.get(`${BASE}/publico`, { headers: headers(), params: { codigoEvento } })).data
export const DevolucionesActivas = async () => (await axios.get(`${BASE}/activos`, { headers: headers() })).data
export const VerificarCompra = async (codigoEvento, cedula) => (await axios.post(`${BASE}/verificar`, { codigoEvento, cedula }, { headers: headers() })).data
export const SolicitarDevolucion = async (codigoEvento, datos) => (await axios.post(`${BASE}/solicitar`, { codigoEvento, ...datos }, { headers: headers() })).data

// Panel de administracion
export const DevolucionesTodas = async () => (await axios.get(`${BASE}/todas`, { headers: headers() })).data
export const GuardarAutoDocs = async (codigoEvento, auto) => (await axios.post(`${BASE}/auto-docs`, { codigoEvento, ...auto }, { headers: headers() })).data
// Devoluciones de UN cliente en todos sus eventos (ficha del cliente); 403 si el usuario no tiene la pagina "devoluciones"
export const DevolucionesDeCliente = async (cedula) => (await axios.get(`${BASE}/cliente`, { headers: headers(), params: { cedula } })).data
export const DevolucionAdmin = async (codigoEvento) => (await axios.get(`${BASE}/admin`, { headers: headers(), params: { codigoEvento } })).data
export const GuardarDevolucion = async (codigoEvento, config) => (await axios.post(`${BASE}/config`, { codigoEvento, ...config }, { headers: headers() })).data
export const ComentarDevolucion = async (codigoEvento, id, comentario) => (await axios.post(`${BASE}/comentar`, { codigoEvento, id, comentario }, { headers: headers() })).data
export const AnularCompraDevolucion = async (codigoEvento, id, compras) => (await axios.post(`${BASE}/anular-compra`, { codigoEvento, id, ...(compras && compras.length ? { compras } : {}) }, { headers: headers() })).data
export const CambiarEstadoMasivo = async (codigoEvento, ids, estado, nota) => (await axios.post(`${BASE}/estado-masivo`, { codigoEvento, ids, estado, nota }, { headers: headers() })).data
export const CambiarEstadoDevolucion = async (codigoEvento, id, estado, nota) => (await axios.post(`${BASE}/estado`, { codigoEvento, id, estado, nota }, { headers: headers() })).data

/* Documentos para firmar (backend DevolucionesDocs.controller.js).
   Equipo: plantillas, envio por correo y archivos del cliente (con sesion). Cliente: pagina privada con su enlace (token). */
export const DocsPlantillas = async (codigoEvento) => (await axios.get(`${BASE}/docs/plantillas`, { headers: headers(), params: { codigoEvento } })).data
export const SubirPlantilla = async (codigoEvento, nombre, datos, general) => (await axios.post(`${BASE}/docs/plantilla`, { codigoEvento, nombre, datos, general: !!general }, { headers: headers() })).data
export const BorrarPlantilla = async (codigoEvento, id) => (await axios.post(`${BASE}/docs/plantilla-borrar`, { codigoEvento, id }, { headers: headers() })).data
// nuevaRonda: nuevo enlace para que el cliente suba otros archivos (los anteriores se conservan)
export const EnviarDocumentos = async (codigoEvento, ids, documentos, mensaje, nuevaRonda = false) => (await axios.post(`${BASE}/docs/enviar`, { codigoEvento, ids, documentos, mensaje, nuevaRonda }, { headers: headers() })).data

// Archivos protegidos: se piden con la sesion como blob (el visor los muestra dentro de la pagina)
const pedirBlob = async (url, params) => (await axios.get(url, { headers: headers(), params, responseType: "blob" })).data
// solicitud: para un acta generada, la arma con los datos de esa solicitud (sin ella usa datos de ejemplo)
export const BlobPlantilla = (codigoEvento, id, solicitud) => pedirBlob(`${BASE}/docs/plantilla-archivo`, { codigoEvento, id, ...(solicitud ? { solicitud } : {}) })
// Actas que se llenan solas con los datos del cliente
export const GuardarActa = async (codigoEvento, { id, nombre, general, config }) => (await axios.post(`${BASE}/docs/acta`, { codigoEvento, ...(id ? { id } : {}), nombre, general: !!general, config }, { headers: headers() })).data
export const BlobVistaActa = async (codigoEvento, nombre, config, solicitud) => (await axios.post(`${BASE}/docs/acta-vista`, { codigoEvento, nombre, config, ...(solicitud ? { solicitud } : {}) }, { headers: headers(), responseType: "blob" })).data
export const BlobArchivoCliente = (codigoEvento, id) => pedirBlob(`${BASE}/docs/archivo-cliente`, { codigoEvento, id, ver: "1" })
export const guardarBlob = (blob, nombre) => {
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob); a.download = nombre || "documento"; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}

export const DocsPublico = async (token) => (await axios.get(`${BASE}/docs/publico`, { headers: headers(), params: { token } })).data
// El cliente entrega todo de una vez: archivos = [{ nombre, datos(base64) }]
export const EntregarArchivosCliente = async (token, archivos) => (await axios.post(`${BASE}/docs/entregar`, { token, archivos }, { headers: headers(), timeout: 120000 })).data
// Resolver: pasa la solicitud a Resuelto; datos = { nota, monto, mensaje, notificar, comprobantes: [{ nombre, datos(base64) }] }
export const ResolverDevolucion = async (codigoEvento, id, datos) => (await axios.post(`${BASE}/resolver`, { codigoEvento, id, ...datos }, { headers: headers(), timeout: 120000 })).data
export const BlobComprobante = (codigoEvento, id) => pedirBlob(`${BASE}/resuelto/archivo`, { codigoEvento, id })
// Pagina privada del cliente con su comprobante
export const ResueltoPublico = async (token) => (await axios.get(`${BASE}/resuelto/publico`, { headers: headers(), params: { token } })).data
export const BlobComprobantePublico = async (token, id) => (await axios.get(`${BASE}/resuelto/comprobante`, { headers: headers(), params: { token, id }, responseType: "blob" })).data
export const DescargarPlantillaPublica = async (token, id, nombre, compra) => {
    const r = await axios.get(`${BASE}/docs/descargar`, { headers: headers(), params: { token, id, ...(compra ? { compra } : {}) }, responseType: "blob" })
    guardarBlob(r.data, nombre)
}
// Panel: { success, data: { [codigoEvento]: { activo, vencida, total, por_revisar } } }
export const ResumenDevoluciones = async () => (await axios.get(`${BASE}/resumen`, { headers: headers() })).data
