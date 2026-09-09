import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Tipos de descuento por evento (backend MS-LOGIN-BOLETERIA,
   controller/DescuentosEvento.controller.js + function/descuentos.js).

   Las escrituras (crear/editar/eliminar) exigen perfil admin en el
   backend -> se manda el JWT real ademas del Basic, igual que
   ConfiguracionPagosQuery. */

const BASE = "https://api.t-ickets.com/ms_login/api/v1"

const headersConUsuario = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})

/* Vista admin: todos los tipos del evento + usuarios autorizados + usos. */
export const ListarDescuentosEvento = async (codigoEvento) => {
    const { data } = await axios.get(`${BASE}/evento_descuentos`, {
        headers: headersConUsuario(),
        params: { codigoEvento },
    })
    return data
}

/* Vista de venta: solo los ACTIVOS que ese vendedor puede aplicar. */
export const ListarDescuentosVendedor = async (codigoEvento, idOperador) => {
    const { data } = await axios.get(`${BASE}/evento_descuentos`, {
        headers: headersConUsuario(),
        params: { codigoEvento, id_operador: idOperador },
    })
    return data
}

/* Crea (sin id) o actualiza (con id). Campos: nombre, porcentaje,
   mensaje_motivo, activo, fecha_inicio, fecha_fin, max_usos,
   usos_por_cedula, generar_link, quitar_link, usuarios:[admin.id]. */
export const GuardarDescuentoEvento = async (parms) => {
    const { data } = await axios.post(`${BASE}/evento_descuentos`, parms, {
        headers: headersConUsuario(),
    })
    return data
}

export const EliminarDescuentoEvento = async (id) => {
    const { data } = await axios.post(`${BASE}/evento_descuentos/eliminar`, { id }, {
        headers: headersConUsuario(),
    })
    return data
}

/* Reporte de usos de descuentos del evento (detalle por venta + totales). */
export const ReporteDescuentosEvento = async (codigoEvento) => {
    const { data } = await axios.get(`${BASE}/evento_descuentos/reporte`, {
        headers: headersConUsuario(),
        params: { codigoEvento },
    })
    return data
}

/* Resumen del reporte de ventas: separa compras sin descuento vs con
   descuento (cantidad, $ cobrado, $ descontado) + desglose por tipo. */
export const ResumenVentasDescuentos = async (codigoEvento) => {
    const { data } = await axios.get(`${BASE}/evento_descuentos/resumen_ventas`, {
        headers: headersConUsuario(),
        params: { codigoEvento },
    })
    return data
}

export const InfoDescuentoLink = async (codigo) => {
    const { data } = await axios.get(`${BASE}/descuento_link/${encodeURIComponent(codigo)}`, {
        headers: headersConUsuario(),
    })
    return data
}

/* Link publico que abre el evento en la tienda con el descuento aplicado.
   La tienda (Flasdeticket) ya soporta ?evento=CODIGO + #CODIGO; el
   parametro desc lo consume la Etapa 4. */
export const linkPublicoDescuento = (codigoEvento, codigo) => {
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    return `${origin}/?evento=${encodeURIComponent(codigoEvento)}&desc=${encodeURIComponent(codigo)}#${encodeURIComponent(codigoEvento)}`
}
