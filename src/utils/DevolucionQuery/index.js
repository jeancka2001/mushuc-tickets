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
