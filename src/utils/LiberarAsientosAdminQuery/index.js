import { AxioBoleteria } from "utils/index"

// Herramienta de admin (Evetoespecifico.js -> ModalLiberarAsientos): libera
// asientos Reservado/Ocupado para poder revenderlos, borrando tambien el
// boleto ya generado (si existe). El backend hace todo el trabajo real; esta
// funcion solo envia los ids de las sillas seleccionadas.
export const LiberarAsientosAdmin = async (id_sillas) => {
    try {
        const { data } = await AxioBoleteria.post("api/v1/liberar_asientos_admin", { id_sillas })
        return data
    } catch (error) {
        return { success: false, message: "No se pudo liberar los asientos" }
    }
}
