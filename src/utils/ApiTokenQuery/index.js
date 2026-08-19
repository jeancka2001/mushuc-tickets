import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

const getHeadersWithUserContext = () => {
    return {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
        'Authorization': `Bearer ${getUsuario()}`,
    };
}

export const CrearApiToken = async (parms) => {
    const { data } = await axios.post("https://api.t-ickets.com/ms_login/api/v1/api_tokens", parms, {
        headers: getHeadersWithUserContext()
    })
    return data
}

export const ListarApiTokens = async () => {
    const { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/api_tokens", {
        headers: getHeadersWithUserContext()
    })
    return data
}

export const RevocarApiToken = async (id) => {
    const { data } = await axios.delete("https://api.t-ickets.com/ms_login/api/v1/api_tokens/" + id, {
        headers: getHeadersWithUserContext()
    })
    return data
}
