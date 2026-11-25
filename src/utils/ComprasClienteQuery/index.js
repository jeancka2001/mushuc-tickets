import axios from "axios"

/* "Mis compras" del cliente (backend MS-LOGIN-BOLETERIA, controller/ClienteCompras.controller.js). El cliente no tiene JWT: se manda la cédula
   de su cuenta y su correo o celular (los de la sesión) y el servidor comprueba que coincidan. */
const URL_COMPRAS = "https://api.t-ickets.com/ms_login/api/v1/cliente/compras"
const headers = () => ({ "Content-Type": "application/json", "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==" })

export const mensajeCompras = (err, porDefecto) => err?.response?.data?.message || porDefecto

export const datosCuenta = (cliente) => ({
    cedula: String(cliente?.cedula || "").trim(),
    email: String(cliente?.email || "").trim(),
    telefono: String(cliente?.telefono || cliente?.movil || cliente?.whatsapp || "").replace(/\D/g, ""),
})

export const ListarMisCompras = async (cliente) => (await axios.post(URL_COMPRAS, datosCuenta(cliente), { headers: headers(), timeout: 20000 })).data
export const DetalleMiCompra = async (cliente, id) => (await axios.post(URL_COMPRAS, { ...datosCuenta(cliente), id }, { headers: headers(), timeout: 20000 })).data

export const dinero = (n) => `$${(Number(n) || 0).toFixed(2)}`
