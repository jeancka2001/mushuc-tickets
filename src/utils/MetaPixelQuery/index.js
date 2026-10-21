import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

// Ajustes > Pixel de Meta (backend MS-LOGIN Meta.controller.js). Requiere la sesion del panel:
// el backend revisa el permiso de la pagina "meta_pixel" (por defecto solo admin).
const BASE = "https://api.t-ickets.com/ms_login/api/v1/meta/admin"
const headers = () => ({
    'Content-Type': 'application/json',
    'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
    'Authorization': `Bearer ${getUsuario()}`,
})

// { activo, pixelId, pixelOrigen, tieneToken, tokenFinal, tokenOrigen, testEventCode, estado, ... } (nunca el token)
export const VerConfigMeta = async () => {
    const { data } = await axios.get(`${BASE}/config`, { headers: headers() })
    return data
}

// { activo, pixelId, capiToken (vacio = se mantiene el guardado), borrarToken, testEventCode }
export const GuardarConfigMeta = async (datos) => {
    const { data } = await axios.put(`${BASE}/config`, datos, { headers: headers() })
    return data
}

// Envia un evento de PRUEBA a Meta (pestana "Probar eventos" del pixel)
export const ProbarConexionMeta = async () => {
    const { data } = await axios.post(`${BASE}/probar`, {}, { headers: headers() })
    return data
}
