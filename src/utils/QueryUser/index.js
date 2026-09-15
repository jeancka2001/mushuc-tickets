import axios from "axios"
import { getDatosUsuariosLocalStorag, getUsuario } from "utils/DatosUsuarioLocalStorag"
import { clienteInfo } from "utils/DatosUsuarioLocalStorag"

// Antes mandaba x-user-id/x-user-perfil, que el navegador arma solo (sin firmar) y
// cualquiera podia falsificar. Ahora manda el JWT real que ya se guarda al loguearse.
const getHeadersWithUserContext = () => {
    return {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
        'Authorization': `Bearer ${getUsuario()}`,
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

/**Actualiza SOLO el nivel 1 y los % de comision de un usuario (endpoint
 * minimo, no toca username/perfil/eventos -- ver ActualizarComisionUsuario
 * en User.controller.js). Pensado para el editor rapido de "nivel 2" en la
 * ficha del nivel 1 (Usuarioid.js), donde no conviene reusar EditUser
 * porque ese si reescribe username/perfil/eventos_asignados por completo. */
export const ActualizarComisionUsuario = async (id, parms) => {
    const { data } = await axios.put("https://api.t-ickets.com/ms_login/api/v1/actualizar_comision_usuario/" + id, parms, {
        headers: getHeadersWithUserContext()
    })
    return data
}

/**Reporte de comisiones (jerarquia de 2 niveles) -- ver User.controller.js
 * ReporteComisionesVendedores. fecha_init/fecha_fin y codigoEvento son
 * opcionales (fechas en 'YYYY-MM-DD'); sin ellas trae todo el historico /
 * todos los eventos. */
export const ReporteComisionesVendedores = async (fecha_init, fecha_fin, codigoEvento) => {
    const { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/reporte_comisiones_vendedores", {
        headers: getHeadersWithUserContext(),
        params: { fecha_init, fecha_fin, codigoEvento: codigoEvento || undefined }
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
    // BUG FIX: axios.delete(url, config) solo toma 2 args -- pasar parmspro como
    // 2do arg desplazaba el config real (headers de auth) al 3er arg, que axios
    // ignora, provocando un 401 silencioso en cada intento de eliminar usuario.
    const { data } = await axios.delete("https://api.t-ickets.com/ms_login/api/v1/eliminar/" + id, {
        headers: getHeadersWithUserContext(),
        data: parmspro
    })
    return data
}