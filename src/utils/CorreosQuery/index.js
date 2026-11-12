import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Admin > Correos masivos (backend MS-LOGIN-BOLETERIA, controller/CorreosMasivos.controller.js). Todo exige sesion. */
const BASE = "https://api.t-ickets.com/ms_login/api/v1/correos"
const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    Authorization: `Bearer ${getUsuario()}`,
})
export const mensajeCorreos = (err, porDefecto) => err?.response?.data?.message || porDefecto

export const CorreosInicio = async () => (await axios.get(`${BASE}/inicio`, { headers: headers() })).data
export const CorreosAudiencia = async (audiencia) => (await axios.post(`${BASE}/audiencia`, { audiencia }, { headers: headers() })).data
export const CorreosPrueba = async (datos) => (await axios.post(`${BASE}/prueba`, datos, { headers: headers() })).data
export const CorreosEnviar = async (datos) => (await axios.post(`${BASE}/enviar`, datos, { headers: headers() })).data
export const CorreosCampanas = async () => (await axios.get(`${BASE}/campanas`, { headers: headers() })).data
export const CorreosCampana = async (params) => (await axios.get(`${BASE}/campana`, { headers: headers(), params })).data
export const CorreosAccion = async (id, accion) => (await axios.post(`${BASE}/accion`, { id, accion }, { headers: headers() })).data
