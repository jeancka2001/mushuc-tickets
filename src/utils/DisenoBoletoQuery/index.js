import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Diseno del boleto impreso por evento (backend MS-LOGIN-BOLETERIA,
   controller/DisenoBoleto.controller.js). Todas las rutas exigen sesion:
   se manda el JWT ademas del Basic. */

const BASE = "https://api.t-ickets.com/ms_login"

const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})

// { success, data: [{ codigoEvento, ancho_mm, alto_mm, fechaActualizacion }] }
export const ListarDisenosBoleto = async () => {
    const { data } = await axios.get(`${BASE}/api/v1/diseno_boleto`, { headers: headers() })
    return data
}

// { success, data: null | { codigoEvento, diseno, fechaActualizacion, ... } }
export const ObtenerDisenoBoleto = async (codigoEvento) => {
    const { data } = await axios.get(`${BASE}/api/v1/diseno_boleto/${encodeURIComponent(codigoEvento)}`, { headers: headers() })
    return data
}

export const GuardarDisenoBoleto = async (codigoEvento, diseno) => {
    const { data } = await axios.post(`${BASE}/api/v1/diseno_boleto`, { codigoEvento, diseno }, { headers: headers() })
    return data
}

export const ObtenerEvento = async (codigoEvento) => {
    const { data } = await axios.get(`${BASE}/evento_por_codigo/${encodeURIComponent(codigoEvento)}`, { headers: headers() })
    return data
}

// Localidades del evento con su precio (eventos_localidad). [] si no tiene o falla.
export const LocalidadesEvento = async (codigoEvento) => {
    try {
        const { data } = await axios.get(`${BASE}/ListaPreciosLocalidades/${encodeURIComponent(codigoEvento)}`, { headers: headers() })
        return Array.isArray(data?.data) ? data.data : []
    } catch (_error) {
        return []
    }
}
