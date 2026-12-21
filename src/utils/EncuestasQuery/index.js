import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Encuestas (backend MS-LOGIN-BOLETERIA, controller/Encuestas.controller.js).
   Publico: ver y responder (solo Basic). Panel: exige la sesion y el permiso de la pagina "encuestas". */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/encuestas"
const headers = () => {
    const token = getUsuario()
    return { "Content-Type": "application/json", "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==", ...(token ? { Authorization: `Bearer ${token}` } : {}) }
}
export const mensajeEncuesta = (err, porDefecto) => err?.response?.data?.message || porDefecto

// Publico
export const EncuestaPublica = async (slug, vista = false) => (await axios.get(`${BASE}/publica`, { headers: headers(), params: { slug, ...(vista ? { vista: "1" } : {}) } })).data
export const ResponderEncuesta = async (slug, respuestas, dispositivo) => (await axios.post(`${BASE}/responder`, { slug, respuestas, dispositivo }, { headers: headers() })).data

// Panel
export const EncuestasLista = async () => (await axios.get(`${BASE}/admin`, { headers: headers() })).data
export const EncuestaDetalle = async (id) => (await axios.get(`${BASE}/admin/detalle`, { headers: headers(), params: { id } })).data
export const GuardarEncuesta = async (encuesta) => (await axios.post(`${BASE}/admin/guardar`, encuesta, { headers: headers() })).data
export const EstadoEncuesta = async (id, activa) => (await axios.post(`${BASE}/admin/estado`, { id, activa }, { headers: headers() })).data
export const BorrarEncuesta = async (id) => (await axios.post(`${BASE}/admin/borrar`, { id }, { headers: headers() })).data
export const DuplicarEncuesta = async (id) => (await axios.post(`${BASE}/admin/duplicar`, { id }, { headers: headers() })).data
export const ResultadosEncuesta = async (id, desde, hasta) => (await axios.get(`${BASE}/admin/resultados`, { headers: headers(), params: { id, ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) } })).data
export const RespuestasEncuesta = async (id, desde, hasta) => (await axios.get(`${BASE}/admin/respuestas`, { headers: headers(), params: { id, ...(desde ? { desde } : {}), ...(hasta ? { hasta } : {}) }, timeout: 60000 })).data

// Direccion publica de la encuesta
export const enlaceEncuesta = (slug) => `${window.location.origin}/encuesta/${slug}`
