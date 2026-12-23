import axios from "axios"
import { GetMetodo } from "utils/CarritoLocalStorang"
import { clienteInfo } from "utils/DatosUsuarioLocalStorag"
import { getDatosUsuariosLocalStorag, getUsuario } from "utils/DatosUsuarioLocalStorag"
import { correlativosadd } from "utils/Querypanelsigui"

export const ReservaEvento = async (codigo,nombre, opciones = {}) => {
    const factor = Number(opciones?.factor_boletos || 1) > 1 ? Number(opciones.factor_boletos) : 1
    const modalidad = opciones?.modalidad_codigo || (factor > 1 ? "DOUBLE" : "SIMPLE")
    let datosPersonal = getDatosUsuariosLocalStorag().cedula
    let id = clienteInfo() != null ? clienteInfo().id : getDatosUsuariosLocalStorag().id
    let metodo = "Efectivo-Local"
    let id_localidad = codigo == "6E1FO4" ? 22 : 23
    let idespaciolocalida = codigo == "6E1FO4" ? 177 : 178
    //  si discrimino lo tengo que guardar  let total = GetMetodo() == "Tarjeta" ? parseFloat(GetValores().total) : parseFloat(GetValores().comision) + parseFloat(GetValores().subtotal)
    let concierto = [1].map((e) => {
        return {
            "nombreConcierto": codigo == "6E1FO4" ? "participante-quito" : "participantes-jessi",
            "id_localidad": id_localidad,
            "idespaciolocalida": idespaciolocalida,
            "cantidad": factor,
            "factor_boletos": factor,
            "cantidad_paquetes": 1,
            "modalidad_codigo": modalidad,
        }
    })
    let datos = {
        "cedula": datosPersonal,
        "id_usuario": parseInt(id),
        "forma_pago": metodo,
        "concierto": [...concierto],
        "valores": {
            "total": parseFloat(0.00),
            "comision": parseFloat(0.00),
            "subtotal": parseFloat(0.00),
            "comision_bancaria": parseFloat(0.00),
            "description": codigo == "6E1FO4" ? "participante-quito" :"participantes-jessi"
        },
        "idfactura": "",
        "transaccion": ""
    }
    try {
        const { data } = await axios.post("https://api.t-ickets.com/ms_login/api/v1/registraCompra ", datos, {
            headers: {
                'Content-Type': 'application/json',
                'authorization-ticket': 'Basic Ym9sZXRlcmlhOmJvbGV0ZXJpYQ==',
                ...(clienteInfo() != null ? { 'Authorization': `Bearer ${getUsuario()}` } : {})
            }
        }
        )
        return data;

    } catch (error) {
        return error

    }
}

export const agregaReserva = async (codigo, nombre, opciones = {}) => {
    const factor = Number(opciones?.factor_boletos || 1) > 1 ? Number(opciones.factor_boletos) : 1
    const modalidad = opciones?.modalidad_codigo || (factor > 1 ? "DOUBLE" : "SIMPLE")
    let datosPersonal = getDatosUsuariosLocalStorag().cedula
    let id_localidad = codigo == "6E1FO4" ? 22 : 23
    try {
        let datos = await correlativosadd({ "id": id_localidad, 
        "estado": "reservado",
            "cedula": datosPersonal, 
         "mas": "mas",
          "cantidad": factor })
        if (datos.success) {
            let reserva = await ReservaEvento(codigo, nombre, { factor_boletos: factor, modalidad_codigo: modalidad })
            return reserva   
         
        }
    } catch (error) {
        return error

    }





}