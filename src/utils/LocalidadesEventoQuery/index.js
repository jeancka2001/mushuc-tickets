import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Evento -> "Localidades y asientos" (backend MS-LOGIN LocalidadesEvento.controller.js): cambiar el tipo de una
   localidad, agregar o quitar filas/mesas/sillas y crear localidades nuevas sin perder ventas.
   diseno: { tipo: "correlativo", cantidad } | { tipo: "fila", filas: [{ fila, sillas }] }
         | { tipo: "mesa", filas: [{ fila, mesas: [{ mesa, sillas }] }] } */
const BASE = "https://api.t-ickets.com/ms_login/api/v1/evento_localidades"
const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})
// Las respuestas 409 (conflictos) traen el detalle en el cuerpo: se devuelven igual que un 200
const datos = (p) => p.then((r) => r.data).catch((err) => {
    if (err?.response?.data) return err.response.data
    throw err
})

export const LocalidadesDelEvento = (codigoEvento) => datos(axios.get(BASE, { headers: headers(), params: { codigoEvento } }))
export const RevisarDiseno = (codigoEvento, id_localidades, diseno) =>
    datos(axios.post(`${BASE}/diseno`, { codigoEvento, id_localidades, diseno, aplicar: false }, { headers: headers() }))
export const AplicarDiseno = (codigoEvento, id_localidades, diseno) =>
    datos(axios.post(`${BASE}/diseno`, { codigoEvento, id_localidades, diseno, aplicar: true }, { headers: headers() }))
// Opcion de compra de una localidad (Individual = precio normal; esto crea / edita promociones como "Promo 2x1")
// datos: { id?, nombre, precio, factor, activo }
export const GuardarOpcionCompra = (codigoEvento, id_localidades, datosOpcion) =>
    datos(axios.post(`${BASE}/modalidad`, { codigoEvento, id_localidades, ...datosOpcion }, { headers: headers() }))
export const CrearLocalidadEvento = (codigoEvento, datosLocalidad) =>
    datos(axios.post(`${BASE}/nueva`, { codigoEvento, ...datosLocalidad }, { headers: headers() }))

// Ventas y asientos de una localidad: compras con sus asientos, renumerar mesas y cambiar los asientos de una compra.
// El boleto conserva su QR; al aplicar, el backend reenvia el correo de las compras pagadas con los asientos nuevos.
export const VentasDeLocalidad = (codigoEvento, id_localidades) =>
    datos(axios.get(`${BASE}/ventas`, { headers: headers(), params: { codigoEvento, id_localidades } }))
export const RenumerarMesas = (codigoEvento, id_localidades, { letra, inicio }, aplicar) =>
    datos(axios.post(`${BASE}/ventas/renumerar`, { codigoEvento, id_localidades, letra, inicio: Number(inicio) || 1, aplicar: !!aplicar }, { headers: headers() }))
export const AsignarAsientosCompra = (codigoEvento, id_localidades, id_registraCompra, asientos) =>
    datos(axios.post(`${BASE}/ventas/asignar`, { codigoEvento, id_localidades, id_registraCompra, asientos }, { headers: headers() }))
