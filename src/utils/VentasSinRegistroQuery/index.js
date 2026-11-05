import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Ventas de boletos fisicos sin registro de cliente (backend MS-LOGIN-BOLETERIA, VentasSinRegistro.controller.js).
   Las registra un admin a nombre de un vendedor; no entran en registraCompra ni en los reportes de siempre. */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/ventas_sin_registro"
const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})

const seguro = async (llamada) => {
    try {
        return (await llamada()).data
    } catch (error) {
        const data = error?.response?.data
        return data && typeof data === "object" ? data : { success: false, message: "No se pudo conectar con el servidor" }
    }
}

// { success, metodos, iva, localidades: [{ localidad, precio_normal, disponibles }], vendedores: [{ id, nombre, perfil }] }
export const OpcionesVentaSinRegistro = (codigoEvento) =>
    seguro(() => axios.get(`${BASE}/opciones`, { headers: headers(), params: { codigoEvento } }))
export const RegistrarVentaSinRegistro = (datos) =>
    seguro(() => axios.post(BASE, datos, { headers: headers() }))
// params: { fecha_init, fecha_fin, codigoEvento, id_vendedor, todas }
export const ListarVentasSinRegistro = (params = {}) =>
    seguro(() => axios.get(BASE, { headers: headers(), params }))
export const AnularVentaSinRegistro = (id, motivo = "") =>
    seguro(() => axios.post(`${BASE}/anular`, { id, motivo }, { headers: headers() }))
// Elimina definitivamente una venta que ya esta anulada
export const EliminarVentaSinRegistro = (id) =>
    seguro(() => axios.post(`${BASE}/eliminar`, { id }, { headers: headers() }))
