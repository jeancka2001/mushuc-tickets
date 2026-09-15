import axios from "../../node_modules/axios/index"

export const mikroAxios = axios.create({
    baseURL: "https://api.t-ickets.com/mikroti/",
    headers: {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
    },
    maxBodyLength: Infinity,
})
export const AxioBoleteria = axios.create({
    baseURL: "https://api.t-ickets.com/ms_login/",
    headers: {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
    },
    maxBodyLength: Infinity,  
})
export const Axiosmikroserdos = axios.create({
    baseURL: "https://api.t-ickets.com/mikrotiv2/",
    headers: {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
    },
    maxBodyLength: Infinity,
})
export const boleteriaAxios = axios.create({
    baseURL: "https://api.t-ickets.com/mikroti/", 
    headers: {
        'Content-Type': 'application/json',
        'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
    },
    maxBodyLength: Infinity,
})


export const Consultar_codigos = async (param) => {
    try {
        let { data } = await boleteriaAxios.post("Boleteria/codigos", param)
        return data;
    } catch (error) {
        return error
    }
}

export const infoOrden = async (id) => {
    try {
        let { data } = await boleteriaAxios.get("Boleteria/orden/" + id)
        return data
    } catch (error) {
        return null
    }
}

/**Info de varias ordenes de compra en 1 sola consulta (ver
 * InfoOrdenesCompraBulk en flasapi_speed_comnet). Preferir esto sobre pedir
 * infoOrden(id) en un loop/Promise.all: evita N requests en paralelo (lento
 * con historiales grandes) y evita un 404 por cada id de una orden ya
 * eliminada (el navegador loguea esos 404 en consola igual aunque el JS los
 * capture, no se puede suprimir desde el cliente -- con el bulk simplemente
 * no vienen en la respuesta, sin 404 individual).
 * Devuelve un objeto { [id]: {...} }; ids no encontrados no aparecen. */
export const infoOrdenesBulk = async (ids) => {
    try {
        if (!Array.isArray(ids) || ids.length === 0) return {}
        const { data } = await boleteriaAxios.post("Boleteria/ordenes-bulk", { ids })
        return data?.estado && data?.data ? data.data : {}
    } catch (error) {
        return {}
    }
}