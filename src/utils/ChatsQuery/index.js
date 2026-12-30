import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Chats del panel (backend MS-LOGIN-BOLETERIA, controller/SoporteChats.controller.js). Permiso propio (pagina "chats"). */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/soporte/chats/admin"

const headers = () => {
    const token = getUsuario()
    return {
        "Content-Type": "application/json",
        "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
}

export const mensajeChats = (err, porDefecto) => err?.response?.data?.message || porDefecto

export const ListaChats = async (filtros = {}) => (await axios.get(BASE, { headers: headers(), params: filtros, timeout: 20000 })).data
export const MensajesChat = async (id, despues = 0) => (await axios.get(`${BASE}/mensajes`, { headers: headers(), params: { id, ...(despues ? { despues } : {}) }, timeout: 20000 })).data
export const ResponderChat = async (id, texto, imagen) => (await axios.post(`${BASE}/responder`, { id, texto, ...(imagen ? { imagen } : {}) }, { headers: headers(), timeout: 20000 })).data
// "ticketera" (tickets | mushuc) solo la usa el admin global de Tickets; para los demas el backend la ignora
export const BuscarClientesChat = async (q, ticketera) => (await axios.get(`${BASE}/clientes`, { headers: headers(), params: { q, ...(ticketera ? { ticketera } : {}) }, timeout: 20000 })).data
// El equipo abre un chat con una persona (por su cedula) que no ha escrito; si ya tiene uno activo, escribe en ese
export const IniciarChatEquipo = async (cedula, texto, ticketera) => (await axios.post(`${BASE}/iniciar`, { cedula, texto, ...(ticketera ? { ticketera } : {}) }, { headers: headers(), timeout: 20000 })).data
// Sin "desde" (null) = primera consulta: solo da el punto de partida. Con "desde" (aunque sea 0) = mensajes nuevos desde ese punto.
export const NovedadesChats = async (desde = null) => (await axios.get(`${BASE}/novedades`, { headers: headers(), params: desde === null ? {} : { desde }, timeout: 15000 })).data

/* Pitido corto de aviso (sin archivo de audio). Silencioso si el navegador no deja reproducir sonidos todavia. */
let contexto = null
export const sonidoAviso = () => {
    try {
        const AC = window.AudioContext || window.webkitAudioContext
        if (!AC) return
        contexto = contexto || new AC()
        if (contexto.state === "suspended") contexto.resume().catch(() => {})
        const t = contexto.currentTime
        ;[[880, 0], [1175, 0.14]].forEach(([frecuencia, inicio]) => {
            const o = contexto.createOscillator()
            const g = contexto.createGain()
            o.type = "sine"; o.frequency.value = frecuencia
            g.gain.setValueAtTime(0.0001, t + inicio)
            g.gain.exponentialRampToValueAtTime(0.18, t + inicio + 0.02)
            g.gain.exponentialRampToValueAtTime(0.0001, t + inicio + 0.2)
            o.connect(g); g.connect(contexto.destination)
            o.start(t + inicio); o.stop(t + inicio + 0.22)
        })
    } catch (_e) { /* sin sonido */ }
}

/* Aviso del navegador (si el equipo lo permitio) cuando la pestana no esta a la vista */
export const avisoNavegador = (titulo, cuerpo, alAbrir) => {
    try {
        if (typeof Notification === "undefined" || Notification.permission !== "granted" || !document.hidden) return
        const n = new Notification(titulo, { body: cuerpo, tag: "tickets-chats", icon: "/mushuc-icono-192.png" })
        n.onclick = () => { window.focus(); if (alAbrir) alAbrir(); n.close() }
    } catch (_e) { /* sin aviso */ }
}

export const EVENTO_PENDIENTES = "tk-chats-pendientes"
