import axios from "axios"

/**
 * 
 * @returns 
 * status:200
 * mensage:"Mensaje enviado con exito"
 */
export const Whatsappsend= async(parms)=>{
    // Antes llamaba directo a whatsapp_qr con la x-api-key embebida aca; ahora pasa por
    // nuestro backend, que guarda esa key en el servidor.
    try {
        let { data } = await axios.post("https://api.t-ickets.com/ms_login/api/v1/whatsapp/enviar", {
            "telefono": parms.movil,
            "mensaje": "prueba",
            "link": ""
        },
             {
                headers: {
                     'Content-Type': 'application/json',
                     'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ=='
                }
            }
        )
        return data

    } catch (error) {
        return error

    }
}