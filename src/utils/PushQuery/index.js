import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

// Ajustes > Notificaciones push (backend MS-LOGIN Push.controller.js). Requiere la sesion del panel:
// el backend revisa el permiso de la pagina "push" (por defecto solo admin).
const BASE = "https://api.t-ickets.com/ms_login/api/v1/push/admin"
const headers = () => ({
    'Content-Type': 'application/json',
    'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
    'Authorization': `Bearer ${getUsuario()}`,
})

// { tabla, claves: { configuradas, origen }, activas, conCompra, porEvento: [{ codigoEvento, total }], envios: [...] }
export const ResumenPush = async () => {
    const { data } = await axios.get(`${BASE}/resumen`, { headers: headers() })
    return data
}

// Genera las claves (la primera vez). forzar: reemplaza las actuales y desconecta a TODOS los suscriptores
export const GenerarClavesPush = async (forzar = false) => {
    const { data } = await axios.post(`${BASE}/claves`, forzar ? { forzar: true } : {}, { headers: headers() })
    return data
}

// { titulo, cuerpo, url, codigoEvento (opcional: solo los de ese concierto), endpointPrueba (opcional: solo a ese navegador) }
export const EnviarPush = async (datos) => {
    const { data } = await axios.post(`${BASE}/enviar`, datos, { headers: headers() })
    return data
}

// A cuantos llegaria un filtro (sin enviar): { suscripciones, conCedula, clientes (solo con filtro de compra), muestra: [{ cedula, eventos }] }
// filtro: { codigoEvento, sinCompra, cedulas, compra: { codigoEvento, estados: ["pagado"], desde, hasta } }
export const DestinatariosPush = async (filtro) => {
    const { data } = await axios.post(`${BASE}/destinatarios`, { filtro }, { headers: headers() })
    return data
}
