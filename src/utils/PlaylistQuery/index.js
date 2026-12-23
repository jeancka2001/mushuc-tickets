import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Playlist del evento (backend MS-LOGIN-BOLETERIA, function/playlistEvento.js): { activo, spotify, apple } */

const BASE = "https://api.t-ickets.com/ms_login/evento_playlist"
const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})

export const ObtenerPlaylist = async (codigoEvento) => {
    const { data } = await axios.get(`${BASE}/${encodeURIComponent(codigoEvento)}`, { headers: headers() })
    return data
}

export const GuardarPlaylist = async (codigoEvento, config) => {
    const { data } = await axios.put(`${BASE}/${encodeURIComponent(codigoEvento)}`, config, { headers: headers() })
    return data
}
