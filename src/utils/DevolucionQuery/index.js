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
export const DevolucionAdmin = async (codigoEvento) => (await axios.get(`${BASE}/admin`, { headers: headers(), params: { codigoEvento } })).data
export const GuardarDevolucion = async (codigoEvento, config) => (await axios.post(`${BASE}/config`, { codigoEvento, ...config }, { headers: headers() })).data
export const ComentarDevolucion = async (codigoEvento, id, comentario) => (await axios.post(`${BASE}/comentar`, { codigoEvento, id, comentario }, { headers: headers() })).data
export const AnularCompraDevolucion = async (codigoEvento, id) => (await axios.post(`${BASE}/anular-compra`, { codigoEvento, id }, { headers: headers() })).data
export const CambiarEstadoMasivo = async (codigoEvento, ids, estado, nota) => (await axios.post(`${BASE}/estado-masivo`, { codigoEvento, ids, estado, nota }, { headers: headers() })).data
export const CambiarEstadoDevolucion = async (codigoEvento, id, estado, nota) => (await axios.post(`${BASE}/estado`, { codigoEvento, id, estado, nota }, { headers: headers() })).data

/* Documentos para firmar (backend DevolucionesDocs.controller.js).
   Equipo: plantillas, envio por correo y archivos del cliente (con sesion). Cliente: pagina privada con su enlace (token). */
export const DocsPlantillas = async (codigoEvento) => (await axios.get(`${BASE}/docs/plantillas`, { headers: headers(), params: { codigoEvento } })).data
export const SubirPlantilla = async (codigoEvento, nombre, datos, general) => (await axios.post(`${BASE}/docs/plantilla`, { codigoEvento, nombre, datos, general: !!general }, { headers: headers() })).data
export const BorrarPlantilla = async (codigoEvento, id) => (await axios.post(`${BASE}/docs/plantilla-borrar`, { codigoEvento, id }, { headers: headers() })).data
export const EnviarDocumentos = async (codigoEvento, ids, documentos, mensaje) => (await axios.post(`${BASE}/docs/enviar`, { codigoEvento, ids, documentos, mensaje }, { headers: headers() })).data
// Archivos protegidos: se piden con la sesion como blob y se abren desde la memoria del navegador
const abrirBlob = async (url, params, nombre, descargar) => {
    const r = await axios.get(url, { headers: headers(), params, responseType: "blob" })
    const href = URL.createObjectURL(r.data)
    if (descargar) { const a = document.createElement("a"); a.href = href; a.download = nombre || "documento"; a.click() } else window.open(href, "_blank")
    setTimeout(() => URL.revokeObjectURL(href), 60000)
}
export const AbrirPlantilla = (codigoEvento, id, nombre, descargar) => abrirBlob(`${BASE}/docs/plantilla-archivo`, { codigoEvento, id }, nombre, descargar)
export const AbrirArchivoCliente = (codigoEvento, id, nombre, descargar) => abrirBlob(`${BASE}/docs/archivo-cliente`, { codigoEvento, id, ver: "1" }, nombre, descargar)

export const DocsPublico = async (token) => (await axios.get(`${BASE}/docs/publico`, { headers: headers(), params: { token } })).data
export const SubirArchivoCliente = async (token, nombre, datos) => (await axios.post(`${BASE}/docs/subir`, { token, nombre, datos }, { headers: headers() })).data
export const QuitarArchivoCliente = async (token, id) => (await axios.post(`${BASE}/docs/quitar`, { token, id }, { headers: headers() })).data
export const DescargarPlantillaPublica = async (token, id, nombre) => {
    const r = await axios.get(`${BASE}/docs/descargar`, { headers: headers(), params: { token, id }, responseType: "blob" })
    const a = document.createElement("a"); a.href = URL.createObjectURL(r.data); a.download = nombre || "documento"; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
