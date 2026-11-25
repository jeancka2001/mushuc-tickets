import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Eventos a la venta para el asistente del chat (mismo listado público que usa la página de inicio). */
const BASE = "https://api.t-ickets.com/ms_login/listareventos"
const headers = () => {
    const token = getUsuario()
    return { "Content-Type": "application/json", "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==", ...(token ? { Authorization: `Bearer ${token}` } : {}) }
}

export const EventosAsistente = async () => {
    const pedir = (estado) => axios.get(`${BASE}/${estado}/`, { headers: headers(), timeout: 15000 }).then((r) => (Array.isArray(r.data?.data) ? r.data.data : [])).catch(() => [])
    const [activos, proximos] = await Promise.all([pedir("ACTIVO"), pedir("PROCESO")])
    const vistos = new Set()
    return [...activos.map((e) => ({ ...e, estado: "ACTIVO" })), ...proximos.map((e) => ({ ...e, estado: "PROCESO" }))]
        .filter((e) => e.codigoEvento && !vistos.has(e.codigoEvento) && vistos.add(e.codigoEvento))
        .slice(0, 30)
}
