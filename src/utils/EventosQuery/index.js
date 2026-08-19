import axios from "axios";
import { clienteInfo, getDatosUsuariosLocalStorag, getUsuario } from "utils/DatosUsuarioLocalStorag";
import { ListarLocalidad } from "utils/LocalidadesQuery";
import { boleteriaAxios } from "utils/index";

// Antes mandaba x-user-id/x-user-perfil, que el navegador arma solo (sin firmar) y
// cualquiera podia falsificar. Ahora manda el JWT real que ya se guarda al loguearse.
const getHeadersWithUserContext = () => {
    return {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
        'Authorization': `Bearer ${getUsuario()}`,
    };
}

export const Actualisardescripcionevento = async () => {
    try {
        let { data } = axios.get("https://api.t-ickets.com/ms_login/api/v1/actualisar_descripcion_evento", {
            headers: {
                'Content-Type': 'application/json',
                'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='

            }
        })
        return data
    } catch (error) {
        return error
    }
}
// Obtiene un evento por su codigoEvento sin importar su estado.
// Se usa para el flujo de compra "solo por link" (eventos en PROCESO que no
// aparecen en los listados publicos de ACTIVO/PROXIMO/CANCELADO).
export const ObtenerEventoPorCodigo = async (codigoEvento) => {
    try {
        const { data } = await axios.get("https://api.t-ickets.com/ms_login/evento_por_codigo/" + codigoEvento, {
            headers: getHeadersWithUserContext()
        })
        return data
    } catch (error) {
        return { success: false, message: "Error al obtener el evento", data: null }
    }
}
export const ListarEventosFinalizados = async () => {
    try {
        const { data } = await axios.get("https://api.t-ickets.com/ms_login/listareventos/CANCELADO/", {
            headers: getHeadersWithUserContext()
        })
        return data.data
    } catch (error) {
        return error;

    }
}
const ListarEventosLis = async () => {
    try {
        const { data } = await axios.get("https://api.t-ickets.com/ms_login/listareventos/ACTIVO/", {
            headers: getHeadersWithUserContext()
        })
        const datas = await axios.get("https://api.t-ickets.com/ms_login/listareventos/PROCESO/", {
            headers: getHeadersWithUserContext()
        })
        const event = await axios.get("https://api.t-ickets.com/ms_login/listareventos/CANCELADO/", {
            headers: getHeadersWithUserContext()
        })
        return [...data.data, ...datas.data.data, ...event.data.data]
    } catch (error) {
        return error;

    }
}

const traerprecios = async (path) => {
    try {
        let { data } = await axios.get(path, {
            headers: {
                'Content-Type': 'application/json',
                'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
            }
        })
        return data.data
    } catch (error) {
        return error
    }

}
const TraerLocalidad = async () => {
    try {
        let { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/listar_localidades/", {
            headers: {
                'Content-Type': 'application/json',
                'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
            }
        })
        // sessionStorage.setItem("nombrelocalidades", JSON.stringify(data.data))
     
        let info = data.data.map(e => {
            return {
                nombre: e.nombre,
                id: e.id
            }
        })

        sessionStorage.setItem("localidadesnombres", JSON.stringify(info))
        return info
    } catch (error) {
        return error
    }
}

export const ListaPreciosEvent = async () => {
    const resultado = await ListarEventosLis()
    const dat = await TraerLocalidad()
    let newarr = []
    const data = await Promise.all(
        resultado.map(async (e) => {
            const info = await traerprecios("https://api.t-ickets.com/ms_login/ListaPreciosLocalidades/" + e.codigoEvento)
            e.Precios = info
            return e
        }))
    let datos = await data.map((e) => {
        e.Precios.map(f => {
            newarr.push({ ...f })
        })
    })

    return sessionStorage.setItem("PreciosLocalidad", JSON.stringify(newarr))
}
/*
export const Boleteria_canje = async (codigoEvento) => {
    try {
        let { data } = await boleteriaAxios.get("Boleteria/canje/" + codigoEvento)
        return data
    } catch (error) {
        return error
    }
}*/
/*
export const Boleteria_Boletos = async (codigoEvento) => {
    try {
        let { data } = await boleteriaAxios.get("Boleteria/boletos/" + codigoEvento)
        return data
    } catch (error) {
        return error
    }
}*//*
export const Boleteria_Nombre = async (nombre) => {
    try {
        let { data } = await boleteriaAxios.post("Boleteria/evento_valor", { "nombre": nombre })
        return data
    } catch (error) {
        return error
    }
}
export const Boleteria_medios = async (nombre) => {
    try {
        let { data } = await boleteriaAxios.post("Boleteria/evento_forma", { "nombre": nombre })
        return data
    } catch (error) {
        return error
    }
}*/
export const Boleteria_voucher = async (params) => {
    let ids = clienteInfo() != null ? clienteInfo().id : 0

    let idop = clienteInfo() != null ? 0 : getDatosUsuariosLocalStorag().id
    let parmspro = {
        "id_usuario": parseInt(idop),
        "id_operador": parseInt(ids),
        ...params
    }
    try {
        let { data } = await boleteriaAxios.post("/Boleteria/voucher", parmspro)
    
        return data
    } catch (error) {
        return error
    }
}
export const Boleteria_password = async (params) => {
    let parmspro = {
        "cedula": params
    }
    try {
        let { data } = await boleteriaAxios.post("/Boleteria/resetpass", parmspro)
        return data
    } catch (error) {
        return error
    }
}