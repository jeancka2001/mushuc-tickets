import axios from "axios"
import { getDatosUsuariosLocalStorag } from "utils/DatosUsuarioLocalStorag"
import { clienteInfo } from "utils/DatosUsuarioLocalStorag"

const getHeadersWithUserContext = () => {
    const user = clienteInfo();

    return {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
        'x-user-id': String(user?.id || 0),
        'x-user-perfil': String(user?.perfil || '').toLowerCase(),
    };
}

/**Crear nuevo usuario */
export const CrearUser = async (parms) => {
    const { data } = await axios.post("https://api.t-ickets.com/ms_login/api/v1/crear_user", parms, {
        headers: getHeadersWithUserContext()
    })
    return data
}
/**Listar usuarios */
export const GetUserList = async () => {
    const { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/listas_user", {
        headers: getHeadersWithUserContext()
    })
    return data;
}

export const GetEventosDisponiblesUsuario = async () => {
    const { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/eventos_disponibles_usuario", {
        headers: getHeadersWithUserContext()
    })
    return data;
}

export const AsignarEventosUsuario = async (parms) => {
    const { data } = await axios.post("https://api.t-ickets.com/ms_login/api/v1/asignar_eventos_usuario", parms, {
        headers: getHeadersWithUserContext()
    })
    return data;
}
/**Editar User
 * @id id de usuario a editar
 * @parms campos a editar
 */
export const EditUser = async (id, parms) => {
    let ids = clienteInfo() != null ? clienteInfo().id : 0
    let idop = clienteInfo() != null ? 0 : getDatosUsuariosLocalStorag().id
    let parmspro = {
        "id_usuario": parseInt(idop),
        "id_operador": parseInt(ids),
    }
    const { data } = await axios.put("https://api.t-ickets.com/ms_login/api/v1/actualizar_user/" + id, {...parms,...parmspro}, {
        headers: getHeadersWithUserContext()
    })
    return data
}
/**Eliminar Usuario por el is */
export const EliminaUser = async (id) => {
    let ids = clienteInfo() != null ? clienteInfo().id : 0
    let idop = clienteInfo() != null ? 0 : getDatosUsuariosLocalStorag().id
    let parmspro = {
        "id_usuario": parseInt(idop),
        "id_operador": parseInt(ids),
    }
    const { data } = await axios.delete("https://api.t-ickets.com/ms_login/api/v1/eliminar/" + id,parmspro,{
        headers: getHeadersWithUserContext()
    })
    return data
}