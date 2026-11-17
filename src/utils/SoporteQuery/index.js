import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Tickets de soporte (backend MS-LOGIN-BOLETERIA, controller/Soporte.controller.js).
   Los crea el bot de WhatsApp de Tickets Ecuador; el panel exige sesion (JWT) y la pagina "soporte". */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/soporte"

const headers = () => {
    const token = getUsuario()
    return {
        "Content-Type": "application/json",
        "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
}

export const mensajeSoporte = (err, porDefecto) => err?.response?.data?.message || porDefecto

export const ListaSoporte = async (filtros = {}) => (await axios.get(`${BASE}/admin`, { headers: headers(), params: filtros })).data
export const DetalleSoporte = async (id) => (await axios.get(`${BASE}/admin/ticket`, { headers: headers(), params: { id } })).data
export const CambiarEstadoSoporte = async (id, estado, nota) => (await axios.post(`${BASE}/estado`, { id, estado, nota }, { headers: headers() })).data
export const ComentarSoporte = async (id, comentario, publico) => (await axios.post(`${BASE}/comentar`, { id, comentario, publico: !!publico }, { headers: headers() })).data
export const TomarSoporte = async (id) => (await axios.post(`${BASE}/tomar`, { id }, { headers: headers() })).data
