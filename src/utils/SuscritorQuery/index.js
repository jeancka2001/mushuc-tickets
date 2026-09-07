import axios from "axios"
import { getDatosUsuariosLocalStorag } from "utils/DatosUsuarioLocalStorag"
import { clienteInfo } from "utils/DatosUsuarioLocalStorag"
export const GetSuscritores = async (ini, fin) => {
    const { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/listas_suscriptor?init=" + ini + "&size=" + fin, {
        headers: {
            'Content-Type': 'application/json',
            'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
        }
    })
    return data
}
/**Editar subscritores */
export const EditarSuscrito = async (id, parms) => {
    try {

        let ids = clienteInfo() != null ? clienteInfo().id : 0
        let idop = clienteInfo() != null ? 0 : getDatosUsuariosLocalStorag().id
        let parmspro = {
            "id_usuario": parseInt(idop),
            "id_operador": parseInt(ids),
        }
        const { data } = await axios.put("https://api.t-ickets.com/ms_login/api/v1/actualizar_suscriptor/" + id, { ...parms, ...parmspro }, {
            headers: {
                'Content-Type': 'application/json',
                'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
            }
        })
        return data
    } catch (error) {
    }
}
/**
 * * Eliminar suscritor especifico
 */
export const EliminarSuscrito = async (id) => {
    let ids = clienteInfo() != null ? clienteInfo().id : 0
    let idop = clienteInfo() != null ? 0 : getDatosUsuariosLocalStorag().id
    let parmspro = {
        "id_usuario": parseInt(idop),
        "id_operador": parseInt(ids),
    }
    // BUG FIX: mismo error de firma de axios.delete que en las demas EliminarX --
    // el 3er argumento (headers con authorization-ticket) se ignoraba y el
    // backend rechazaba la eliminacion con 401, atrapado silenciosamente arriba.
    const { data } = await axios.delete("https://api.t-ickets.com/ms_login/api/v1/eliminar_suscriptor/" + id, {
        headers: {
            'Content-Type': 'application/json',
            'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
        },
        data: parmspro
    })
    return data

}
export const CancelarSubscriptor = async (id) => {
    let ids = clienteInfo() != null ? clienteInfo().id : 0
    let idop = clienteInfo() != null ? 0 : getDatosUsuariosLocalStorag().id
    let parmspro = {
        "id_usuario": parseInt(idop),
        "id_operador": parseInt(ids),
    }
    const { data } = await axios.put("https://api.t-ickets.com/ms_login/api/v1/cancelation_suscriptor/" + id, parmspro, {
        headers: {
            'Content-Type': 'application/json',
            'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='

        }
    })
    return data
}