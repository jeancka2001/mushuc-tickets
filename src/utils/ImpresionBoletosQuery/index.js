import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

/* Impresion de boletos (backend MS-LOGIN-BOLETERIA, controller/ImpresionBoletos.controller.js).
   Todas las rutas exigen sesion: se manda el JWT ademas del Basic. */

const BASE = "https://api.t-ickets.com/ms_login/api/v1/impresiones"

const headers = () => ({
    "Content-Type": "application/json",
    "authorization-ticket": "Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==",
    "Authorization": `Bearer ${getUsuario()}`,
})
const limpiar = (params = {}) => Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined))
const get = async (ruta, params) => (await axios.get(`${BASE}${ruta}`, { headers: headers(), params: limpiar(params) })).data
const post = async (ruta, body) => (await axios.post(`${BASE}${ruta}`, body, { headers: headers() })).data

// [{ id_localidades, localidad, precio_normal, tipo: fila|mesa|correlativo, total, disponibles, impresos, fallidas, reservadas }]
export const LocalidadesImpresion = (codigoEvento) => get("/localidades", { codigoEvento })
// { localidad, data: [{ id, fila, mesa, silla, numero, estado, clase, codigo, impresion }] }
export const AsientosImpresion = (codigoEvento, id_localidades) => get("/asientos", { codigoEvento, id_localidades })
export const ReporteImpresiones = (codigoEvento, filtros = {}) => get("/reporte", { codigoEvento, ...filtros })
// No numeradas: elegir sin traer todas. filtro: { desde, hasta } | { siguientes } | { ids } + { incluirVendidos, incluirImpresos, excluir }
export const ElegirCorrelativo = (codigoEvento, id_localidades, filtro = {}) => post("/correlativo/elegir", { codigoEvento, id_localidades: Number(id_localidades), ...filtro })

// ids: localidades_items.id. opciones: { tipo, texto_reservada, nombre, cedula, telefono, nota, reimprimir }
// -> { success, lote, resultados: [{ id_localidades_items, ok, message, impresion }] }
export const RegistrarImpresion = (codigoEvento, ids, opciones = {}) => post("/registrar", { codigoEvento, ids, ...opciones })
// ids: boletos_impresiones.id. cambios: { tipo, texto_reservada, nombre, cedula, telefono, nota, estado }
export const ActualizarImpresiones = (codigoEvento, ids, cambios) => post("/actualizar", { codigoEvento, ids, cambios })
export const AnularImpresiones = (codigoEvento, ids, motivo) => post("/anular", { codigoEvento, ids, motivo })
// No numerada: { cantidad }. Numerada: { fila, desde, hasta }
export const AgregarEntradas = (codigoEvento, id_localidades, datos) => post("/agregar_entradas", { codigoEvento, id_localidades, ...datos })

// Rifa del evento -> { success, activa, digitos, resumen: { total, con_numero, por_asignar, conservan_codigo } }
export const ObtenerRifa = (codigoEvento) => get("/rifa", { codigoEvento })
// datos: { activa, digitos } -> asigna el numero de rifa (QR) a los asientos libres
export const GuardarRifa = (codigoEvento, datos) => post("/rifa", { codigoEvento, ...datos })

export const mensajeErrorApi = (err, porDefecto) => {
    const status = err?.response?.status
    if (status === 401 || status === 403) return err?.response?.data?.message || "Tu sesión expiró o no tienes permiso. Extiende la sesión o vuelve a iniciarla."
    if (status === 404 && !err?.response?.data?.message) return "El servidor todavía no tiene el módulo de impresión de boletos."
    return err?.response?.data?.message || porDefecto
}
