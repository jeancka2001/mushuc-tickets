import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Rifa / sorteo en vivo (backend MS-LOGIN-BOLETERIA, controller/Sorteo.controller.js).
   La pagina publica /sorteo/<codigoEvento> solo necesita el Basic; sacar numeros y el panel exigen sesion (JWT). */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/sorteo"

const headers = () => {
    const token = getUsuario()
    return {
        "Content-Type": "application/json",
        "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
}

export const mensajeSorteo = (err, porDefecto) => err?.response?.data?.message || porDefecto

// { success, activo, evento, config:{modo,campo,premio}, digitos, quedan, resultados:[{id,ronda,numero,localidad,tipo,ganador}], puedeSortear }
export const SorteoPublico = async (codigoEvento) => (await axios.get(`${BASE}/publico`, { headers: headers(), params: { codigoEvento } })).data
// { success, data: [evento] }  (eventos activos o en proceso con el sorteo encendido)
export const SorteosActivos = async () => (await axios.get(`${BASE}/activos`, { headers: headers() })).data
// { success, resultado, quedan }
export const SacarNumero = async (codigoEvento) => (await axios.post(`${BASE}/sacar`, { codigoEvento }, { headers: headers() })).data

// Panel de administracion
export const SorteoAdmin = async (codigoEvento) => (await axios.get(`${BASE}/admin`, { headers: headers(), params: { codigoEvento } })).data
export const GuardarSorteo = async (codigoEvento, config) => (await axios.post(`${BASE}/config`, { codigoEvento, ...config }, { headers: headers() })).data
export const AnularResultado = async (codigoEvento, id) => (await axios.post(`${BASE}/anular`, { codigoEvento, id }, { headers: headers() })).data
// Panel: { success, data: { [codigoEvento]: { activo, sorteados } } }
export const ResumenSorteos = async () => (await axios.get(`${BASE}/resumen`, { headers: headers() })).data
