import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Evento > Precios > Editar: marcar la localidad del evento como gratis y el maximo de boletos gratis por persona.
   Backend MS-LOGIN-BOLETERIA: PUT /api/v1/localidad_gratis/:id (controller/LocalidadGratis.controller.js). */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/localidad_gratis"
const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})

// { success, data: { id, gratis, max_gratis_por_persona } } o { success: false, message, tabla_lista? }
export const GuardarLocalidadGratis = async (idPrecio, { codigoEvento, gratis, max_por_persona }) => {
    const { data } = await axios.put(`${BASE}/${encodeURIComponent(String(idPrecio))}`, {
        codigoEvento: String(codigoEvento || ""),
        gratis: gratis === true,
        max_por_persona: parseInt(max_por_persona, 10) || 2,
    }, { headers: headers() })
    return data
}
