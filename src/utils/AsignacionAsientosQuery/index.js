import { AxioBoleteria } from "utils/index"

// Llamadas a los servicios nuevos de auto-asignacion de asientos por el cliente.
// Todas devuelven directamente el body de la respuesta (ya tiene success/message).

// Trae la alineacion (izquierda/centro/derecha) y el orden de sillas por fila
// que se configuraron en el admin (Evetoespecifico.js -> mesas_array), para
// que el mapa de esta pagina se vea en la misma posicion configurada, igual
// que el mapa de la pagina de venta (Modallocalida.js).
export const ObtenerConfiguracionLocalidad = async (id_localidad) => {
    try {
        const { data } = await AxioBoleteria.get("api/v1/listar_localidades/" + id_localidad)
        const row = Array.isArray(data?.data) ? data.data[0] : data?.data
        const ma = JSON.parse(row?.mesas_array || "{}")
        return { alineacion: ma.alineacion || {}, ordenSillas: ma.ordenSillas || {} }
    } catch (error) {
        return { alineacion: {}, ordenSillas: {} }
    }
}

// Lo usa el panel admin (Detalleregistro.js): boton para generarle a una
// compra ya pagada el link de un solo uso con el que el cliente elige sus
// propios asientos numerados -- el mismo link que en teoria genera el bot,
// pero disponible tambien manualmente por si el admin necesita reenviarlo.
export const GenerarLinkAsignacion = async (id_registraCompra) => {
    try {
        const { data } = await AxioBoleteria.post("api/v1/generar_link_asignacion", { id_registraCompra })
        return data
    } catch (error) {
        return { success: false, message: "No se pudo generar el link" }
    }
}

export const ValidarLinkAsignacion = async (cedula, token) => {
    try {
        const { data } = await AxioBoleteria.get("api/v1/validar_link_asignacion/" + cedula + "/" + token)
        return data
    } catch (error) {
        return { success: false, message: "No se pudo validar el link" }
    }
}

// Se llama en cada clic sobre un asiento (no hay actualizacion continua en
// segundo plano). Si no se pasa id_asiento, solo refresca el mapa completo.
export const ObtenerMapaYVerificarAsiento = async (token, cedula, id_localidad, id_asiento) => {
    try {
        const { data } = await AxioBoleteria.post("api/v1/mapa_asignacion", { token, cedula, id_localidad, id_asiento })
        return data
    } catch (error) {
        return { success: false, message: "No se pudo actualizar el mapa" }
    }
}

export const SeleccionarAsientoCliente = async (token, cedula, id_asiento) => {
    try {
        const { data } = await AxioBoleteria.post("api/v1/seleccionar_asiento_cliente", { token, cedula, id_asiento })
        return data
    } catch (error) {
        return { success: false, message: "No se pudo seleccionar el asiento" }
    }
}

export const DeseleccionarAsientoCliente = async (token, cedula, id_asiento) => {
    try {
        const { data } = await AxioBoleteria.post("api/v1/deseleccionar_asiento_cliente", { token, cedula, id_asiento })
        return data
    } catch (error) {
        return { success: false, message: "No se pudo quitar el asiento" }
    }
}

export const CancelarAsignacionAsientos = async (token, cedula) => {
    try {
        const { data } = await AxioBoleteria.post("api/v1/cancelar_asignacion_asientos", { token, cedula })
        return data
    } catch (error) {
        return { success: false, message: "No se pudo cancelar" }
    }
}

export const ConfirmarAsignacionFinal = async (token, cedula) => {
    try {
        const { data } = await AxioBoleteria.post("api/v1/confirmar_asignacion_final", { token, cedula })
        return data
    } catch (error) {
        return { success: false, message: "No se pudo confirmar la asignacion" }
    }
}
