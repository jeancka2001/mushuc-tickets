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

// ---------- Pixeles por concierto (Meta o TikTok de un organizador: solo reciben lo de su concierto) ----------
// [{ id, codigoEvento, plataforma, nombre, pixelId, activo, tieneToken, tokenFinal, testEventCode }] (nunca el token)
export const ListarPixelesEvento = async () => {
    const { data } = await axios.get(`${BASE}/pixeles_evento`, { headers: headers() })
    return data
}

// { codigoEvento, plataforma: "META" | "TIKTOK", pixelId, nombre, capiToken?, testEventCode?, activo }
export const CrearPixelEvento = async (datos) => {
    const { data } = await axios.post(`${BASE}/pixeles_evento`, datos, { headers: headers() })
    return data
}

// { pixelId, nombre, capiToken? (vacio = se mantiene), borrarToken, testEventCode, activo }
export const EditarPixelEvento = async (id, datos) => {
    const { data } = await axios.put(`${BASE}/pixeles_evento/${id}`, datos, { headers: headers() })
    return data
}

export const BorrarPixelEvento = async (id) => {
    const { data } = await axios.delete(`${BASE}/pixeles_evento/${id}`, { headers: headers() })
    return data
}

// Evento de PRUEBA a un pixel de Meta del concierto (necesita su token y su codigo de prueba)
export const ProbarPixelEvento = async (id) => {
    const { data } = await axios.post(`${BASE}/pixeles_evento/${id}/probar`, {}, { headers: headers() })
    return data
}

// Conciertos para elegir (activos y proximos)
export const ListarConciertosParaPixel = async () => {
    // Mismo encabezado que la lista publica de eventos (StoreRedux/Slicequery/querySlice.js)
    const pedir = (estado) => axios.get(`https://api.t-ickets.com/ms_login/listareventos/${estado}/`, {
        headers: { 'Accept': 'application/json', 'Authorization': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==' },
    })
        .then(({ data }) => (Array.isArray(data && data.data) ? data.data : []))
        .catch(() => [])
    const [activos, proximos] = await Promise.all([pedir("ACTIVO"), pedir("PROXIMO")])
    const vistos = new Set()
    return [...activos, ...proximos]
        .filter((e) => e && e.codigoEvento && !vistos.has(e.codigoEvento) && vistos.add(e.codigoEvento))
        .map((e) => ({ codigoEvento: String(e.codigoEvento).toUpperCase(), nombre: e.nombreConcierto || e.codigoEvento, fecha: e.fechaConcierto || "" }))
}

// Pixel GENERAL de TikTok (recibe toda la pagina): { activo, pixelId }
export const GuardarTiktokGeneral = async (datos) => {
    const { data } = await axios.put(`${BASE}/tiktok`, datos, { headers: headers() })
    return data
}

// Evento de PRUEBA al pixel general de TikTok (necesita su token y su codigo de prueba)
export const ProbarTiktokGeneral = async () => {
    const { data } = await axios.post(`${BASE}/tiktok/probar`, {}, { headers: headers() })
    return data
}
