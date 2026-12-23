import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Gastos de un evento (solo admin). Backend MS-LOGIN-BOLETERIA: controller/GastosEvento.controller.js */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/evento_gastos"
const headers = () => ({
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})
const url = (codigoEvento, id) => `${BASE}/${encodeURIComponent(codigoEvento)}${id ? `/${id}` : ""}`

export const ListarGastos = async (codigoEvento) => (await axios.get(url(codigoEvento), { headers: headers() })).data

// Con id edita; sin id crea
export const GuardarGasto = async (codigoEvento, id, gasto) => {
    const { data } = await (id ? axios.put : axios.post)(url(codigoEvento, id), gasto, { headers: headers() })
    return data
}

export const EliminarGasto = async (codigoEvento, id) => (await axios.delete(url(codigoEvento, id), { headers: headers() })).data

export const DescargarComprobante = async (codigoEvento, id) =>
    (await axios.get(`${url(codigoEvento, id)}/comprobante`, { headers: headers(), responseType: "blob" })).data
