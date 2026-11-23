import axios from "axios"

/* Chat de soporte de la página pública (backend MS-LOGIN-BOLETERIA, controller/Soporte.controller.js, migración 2026-11-27-soporte-chat.sql).
   El cliente NO tiene sesión: solo manda el Basic y la clave secreta de SU chat (token), que guarda su navegador. */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/soporte/chat"
const headers = () => ({ "Content-Type": "application/json", "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==" })

export const mensajeChat = (err, porDefecto) => err?.response?.data?.message || porDefecto
export const sinConexionChat = (err) => !err?.response

export const ChatIniciar = async (datos) => (await axios.post(`${BASE}/iniciar`, datos, { headers: headers(), timeout: 20000 })).data
export const ChatMensajes = async (id, token, despues = 0) => (await axios.post(`${BASE}/mensajes`, { id, token, ...(despues ? { despues } : {}) }, { headers: headers(), timeout: 15000 })).data
export const ChatEnviar = async (id, token, texto) => (await axios.post(`${BASE}/enviar`, { id, token, texto }, { headers: headers(), timeout: 20000 })).data
export const ChatRecuperar = async (datos) => (await axios.post(`${BASE}/recuperar`, datos, { headers: headers(), timeout: 20000 })).data

/* Conversación guardada en este navegador (sobrevive a recargar la página) */
const CLAVE = "tickets_soporte_chat"
export const leerChatGuardado = () => {
    try {
        const g = JSON.parse(localStorage.getItem(CLAVE) || "null")
        return g && g.id && g.token ? g : null
    } catch (_e) {
        return null
    }
}
export const guardarChat = (g) => { try { localStorage.setItem(CLAVE, JSON.stringify(g)) } catch (_e) { /* sin almacenamiento */ } }
export const olvidarChat = () => { try { localStorage.removeItem(CLAVE) } catch (_e) { /* nada */ } }

/* Datos que se recuerdan para no volver a pedirlos (nombre, contacto) */
const CLAVE_DATOS = "tickets_soporte_datos"
export const leerDatosCliente = () => { try { return JSON.parse(localStorage.getItem(CLAVE_DATOS) || "{}") || {} } catch (_e) { return {} } }
export const guardarDatosCliente = (d) => { try { localStorage.setItem(CLAVE_DATOS, JSON.stringify(d)) } catch (_e) { /* nada */ } }
