import axios from "axios"

/* Chat de soporte de la página pública (backend MS-LOGIN-BOLETERIA, controller/Soporte.controller.js, migración 2026-11-27-soporte-chat.sql).
   Para abrir un chat hace falta sesión (cédula de la cuenta); después cada chat se lee/escribe con el Basic y la clave secreta de ESE chat (token), que guarda su navegador. */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/soporte/chat"
const headers = () => ({ "Content-Type": "application/json", "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==" })

export const mensajeChat = (err, porDefecto) => err?.response?.data?.message || porDefecto
export const sinConexionChat = (err) => !err?.response

export const ChatIniciar = async (datos) => (await axios.post(`${BASE}/iniciar`, datos, { headers: headers(), timeout: 20000 })).data
export const ChatMensajes = async (id, token, despues = 0) => (await axios.post(`${BASE}/mensajes`, { id, token, ...(despues ? { despues } : {}) }, { headers: headers(), timeout: 15000 })).data
export const ChatEnviar = async (id, token, texto, imagen) => (await axios.post(`${BASE}/enviar`, { id, token, texto, ...(imagen ? { imagen } : {}) }, { headers: headers(), timeout: 20000 })).data
export const ChatRecuperar = async (datos) => (await axios.post(`${BASE}/recuperar`, datos, { headers: headers(), timeout: 20000 })).data

// Chats que el equipo abrio con esta cuenta (se piden con cedula + correo/celular de la sesion)
export const ChatPendientes = async (datos) => (await axios.post(`${BASE}/pendientes`, datos, { headers: headers(), timeout: 15000 })).data

export const ChatResumen = async (chats) => (await axios.post(`${BASE}/resumen`, { chats: chats.map((c) => ({ id: c.id, token: c.token })) }, { headers: headers(), timeout: 15000 })).data

/* Chats guardados en este navegador (sobreviven a recargar la página). Cada uno lleva la cédula de la cuenta con la que se abrió, para que
   al cambiar de cuenta no se mezclen, y "visto" = id del último mensaje del equipo que el cliente ya leyó (para el punto de "respuesta nueva"). */
const CLAVE = "tickets_soporte_chats"
const CLAVE_VIEJA = "tickets_soporte_chat"
const leerTodos = () => {
    try {
        const g = JSON.parse(localStorage.getItem(CLAVE) || "null")
        if (Array.isArray(g)) return g.filter((c) => c && c.id && c.token)
    } catch (_e) { /* nada */ }
    return []
}
const escribir = (lista) => { try { localStorage.setItem(CLAVE, JSON.stringify(lista.slice(0, 30))) } catch (_e) { /* sin almacenamiento */ } }

export const leerChats = (cedula) => {
    // Migración: el chat único de antes pasa a la lista, ligado a la cuenta actual
    try {
        const vieja = JSON.parse(localStorage.getItem(CLAVE_VIEJA) || "null")
        if (vieja && vieja.id && vieja.token && cedula) {
            const todos = leerTodos()
            if (!todos.some((c) => String(c.id) === String(vieja.id))) escribir([{ ...vieja, cedula, visto: 0 }, ...todos])
            localStorage.removeItem(CLAVE_VIEJA)
        }
    } catch (_e) { /* nada */ }
    return leerTodos().filter((c) => !cedula || !c.cedula || String(c.cedula) === String(cedula))
}
export const guardarChat = (chat, cedula) => {
    const todos = leerTodos().filter((c) => String(c.id) !== String(chat.id))
    escribir([{ id: chat.id, codigo: chat.codigo, token: chat.token, cedula: cedula || chat.cedula || "", visto: chat.visto || 0 }, ...todos])
}
export const olvidarChat = (id) => escribir(leerTodos().filter((c) => String(c.id) !== String(id)))
export const marcarVisto = (id, visto) => {
    const todos = leerTodos()
    const c = todos.find((x) => String(x.id) === String(id))
    if (c && (c.visto || 0) < visto) { c.visto = visto; escribir(todos) }
}

/* Datos que se recuerdan para no volver a pedirlos (nombre, contacto) */
const CLAVE_DATOS = "tickets_soporte_datos"
export const leerDatosCliente = () => { try { return JSON.parse(localStorage.getItem(CLAVE_DATOS) || "{}") || {} } catch (_e) { return {} } }
export const guardarDatosCliente = (d) => { try { localStorage.setItem(CLAVE_DATOS, JSON.stringify(d)) } catch (_e) { /* nada */ } }
