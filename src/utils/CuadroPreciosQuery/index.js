import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Cuadro de precios del evento (backend MS-LOGIN-BOLETERIA, controller/CuadroPrecios.controller.js). Solo admin.
   Se guarda QUE mostrar: { metodos: ["Payphone", ...], tipo_precio: "precio_normal" }. */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/cuadro_precios"
const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})

// { success, tabla_lista, data: null | { metodos, tipo_precio }, actualizado }
export const ObtenerCuadroPrecios = async (codigoEvento) => {
    const { data } = await axios.get(`${BASE}/${encodeURIComponent(codigoEvento)}`, { headers: headers() })
    return data
}

export const GuardarCuadroPrecios = async (codigoEvento, config) => {
    const { data } = await axios.put(`${BASE}/${encodeURIComponent(codigoEvento)}`, config, { headers: headers() })
    return data
}
