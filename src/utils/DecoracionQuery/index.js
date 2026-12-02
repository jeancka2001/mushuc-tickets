import { AxioBoleteria } from "utils/index"
import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Decoracion de la pagina (nieve y muñeco). La consulta es publica; el interruptor exige sesion del panel (pagina "decoracion"). */

const CLAVE_CACHE = "decoracion_nieve"
const VIGENCIA_MS = 5 * 60 * 1000

// ¿Esta encendida la nieve? Se recuerda 5 minutos en la sesion para no preguntar en cada pagina. Si algo falla: apagada.
export const nieveEncendida = async ({ sinCache = false } = {}) => {
    try {
        if (!sinCache) {
            const c = JSON.parse(sessionStorage.getItem(CLAVE_CACHE) || "null")
            if (c && Date.now() - c.t < VIGENCIA_MS) return !!c.v
        }
    } catch (_e) { /* sin sessionStorage */ }
    try {
        // El servidor deja que el navegador recuerde la respuesta 1 minuto: el panel necesita el valor real, asi que la pide "nueva"
        const { data } = await AxioBoleteria.get("api/v1/decoracion", sinCache ? { params: { t: Date.now() } } : undefined)
        const v = !!(data && data.nieve)
        try { sessionStorage.setItem(CLAVE_CACHE, JSON.stringify({ v, t: Date.now() })) } catch (_e) { /* sin sessionStorage */ }
        return v
    } catch (_e) {
        return false
    }
}

export const guardarNieve = async (nieve) => {
    const token = getUsuario()
    const { data } = await axios.post("https://api.t-ickets.com/ms_login/api/v1/decoracion/admin", { nieve }, {
        headers: { "Content-Type": "application/json", "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    })
    try { sessionStorage.removeItem(CLAVE_CACHE) } catch (_e) { /* sin sessionStorage */ }
    return data
}
