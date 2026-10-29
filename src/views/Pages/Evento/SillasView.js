import { useState } from "react";
import "../Mesas/mesas.css"


// onCortesia(idsilla): si viene, un clic en una silla ocupada SIN compra (cortesia) la abre para moverla (devuelve true si la tomo)
export const SillasView = ({ mapa, succesLimit, cedulaPorRegistro = {}, onCortesia }) => {
    const [tooltip, setTooltip] = useState(null)

    const normalizeSillaInfo = (silla) => {
        const idRegistro =
            silla?.id_registraCompra ??
            silla?.id_registra_compra ??
            silla?.id_registroCompra ??
            silla?.idRegistro ??
            ""

        const cedulaDirecta =
            silla?.cedula ??
            silla?.usuario_cedula ??
            silla?.user ??
            ""

        const cedula = cedulaDirecta || (idRegistro ? (cedulaPorRegistro[String(idRegistro)] || "") : "")

        return {
            idRegistro: String(idRegistro || "").trim(),
            cedula: String(cedula || "").trim(),
        }
    }

    // Calcula el estado real diferenciando entre "ocupado" (con cedula/comprado) y "apartado" (sin cedula/bloqueado por admin)
    const calcularEstado = (silla) => {
        const info = normalizeSillaInfo(silla)
        const estado = String(silla?.estado || "").toLowerCase()
        
        // Si tiene cedula (es una compra) y el estado es ocupado → estado "ocupado" (rojo, no editable)
        if (info.cedula.trim() !== "" && estado === "ocupado") {
            return "ocupado"
        }
        
        // Si NO tiene cedula pero el estado es ocupado → estado "apartado" (naranja, editable por admin)
        if (info.cedula.trim() === "" && estado === "ocupado") {
            return "apartado"
        }
        
        // En otros casos devuelve el estado sin modificar
        return estado
    }

    const moveTooltip = (e, silla) => {
        const estado = String(silla?.estado || "").toLowerCase()
        if (estado === "disponible" || estado === "none") {
            setTooltip(null)
            return
        }

        const info = normalizeSillaInfo(silla)
        const offsetX = 16
        const offsetY = 16

        setTooltip({
            top: e.clientY + offsetY,
            left: e.clientX + offsetX,
            silla: String(silla?.silla || ""),
            estado: String(silla?.estado || ""),
            idRegistro: info.idRegistro,
            cedula: info.cedula,
        })

        // Diagnostico temporal para validar datos de hover en producción.
        console.debug("[SillasView.hover]", {
            silla: silla?.silla,
            estado: silla?.estado,
            id_registraCompra: silla?.id_registraCompra,
            id_registra_compra: silla?.id_registra_compra,
            cedula: silla?.cedula,
            cedula_resuelta: info.cedula,
        })
    }



    return (<>
        {mapa.asientos.map((silla, index) => {
            let numero = String(silla.silla).split("-")[2];
            const estadoReal = calcularEstado(silla)
            const infoSilla = normalizeSillaInfo(silla)
            const puedeEditar = estadoReal !== "ocupado" && silla.estado !== "none" // No editable si es "ocupado" (comprado) o "none"
                
            return (
                <div key={"silla" + index}
                    onMouseEnter={(e) => moveTooltip(e, silla)}
                    onMouseMove={(e) => moveTooltip(e, silla)}
                    onMouseLeave={() => setTooltip(null)}
                    onClick={() => {
                        if (onCortesia && estadoReal === "ocupado" && !Number(silla.id_registraCompra) && onCortesia(silla.idsilla)) return
                        if (puedeEditar) succesLimit(silla.idsilla, String(silla.silla), infoSilla.cedula, silla.estado, infoSilla.idRegistro)
                    }}
                    className={`sillas ${estadoReal}`}
                    style={{ height: '30px', width: '30px', marginLeft: '1px', cursor: puedeEditar || (onCortesia && estadoReal === "ocupado" && !Number(silla.id_registraCompra)) ? 'pointer' : 'not-allowed', display: 'flex', textAlign: 'center', justifyContent: 'center', alignItems: 'center', borderRadius: '0.5rem' }} >
                    {silla.estado !== "none" && (<div className={'px-3 ' + silla.silla + 'd-flex   text-white justify-content-center  '} >
                        <div className="d-flex justify-content-center">
                            <span style={{ fontSize: '0.7em' }}>    {numero} </span>
                        </div>
                    </div>)}
                </div>
            );
        })}
        {tooltip && (
            <div
                id="tooltip"
                style={{
                    position: "fixed",
                    top: `${tooltip.top}px`,
                    left: `${tooltip.left}px`,
                    width: "190px",
                    background: "white",
                    border: "1px solid #ddd",
                    borderRadius: "8px",
                    boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
                    zIndex: 4000,
                    padding: "8px",
                    pointerEvents: "none",
                }}
            >
                <div className="text-center border-bottom pb-1 mb-1">
                    <strong id="nomLocalidad">Stand {tooltip.silla}</strong>
                </div>
                <div className="d-flex flex-column justify-content-center align-items-start">
                    <p className="m-0"><b>Estado:</b> {tooltip.estado || "-"}</p>
                    <p className="m-0"><b>Registro:</b> {tooltip.idRegistro || "Sin registro"}</p>
                    <p className="m-0"><b>User:</b> {tooltip.cedula || "Sin cedula"}</p>
                </div>
            </div>
        )}
    </>)
}