import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

const getHeadersWithUserContext = () => {
    return {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
        'Authorization': `Bearer ${getUsuario()}`,
    };
}

export const ListarWebhookLogs = async (params = {}) => {
    const { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/webhook_logs", {
        headers: getHeadersWithUserContext(),
        params
    })
    return data
}
