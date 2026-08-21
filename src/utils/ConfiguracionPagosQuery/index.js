import axios from "axios"
import { getUsuario } from "utils/DatosUsuarioLocalStorag"

const getHeadersWithUserContext = () => {
    return {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
        'Authorization': `Bearer ${getUsuario()}`,
    };
}

export const ListarMetodosPagoActivos = async () => {
    const { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/metodos_pago_activos", {
        headers: getHeadersWithUserContext()
    })
    return data
}

export const ListarConfiguracionPagos = async () => {
    const { data } = await axios.get("https://api.t-ickets.com/ms_login/api/v1/configuracion_pagos", {
        headers: getHeadersWithUserContext()
    })
    return data
}

export const ActualizarConfiguracionPago = async (metodo, parms) => {
    const { data } = await axios.put("https://api.t-ickets.com/ms_login/api/v1/configuracion_pagos/" + metodo, parms, {
        headers: getHeadersWithUserContext()
    })
    return data
}

export const ToggleConfiguracionPago = async (metodo, activo) => {
    const { data } = await axios.patch("https://api.t-ickets.com/ms_login/api/v1/configuracion_pagos/" + metodo + "/activo", { activo }, {
        headers: getHeadersWithUserContext()
    })
    return data
}
