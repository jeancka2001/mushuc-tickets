import { useEffect, useState } from "react"
import { estadoAvisos, suscribirPush } from "utils/pushNotificaciones"

/* Dentro del chat: si el navegador todavia no puede recibir avisos, se le dice al cliente (cuando ya escribio) que los active
   para saber cuando el equipo le responde. El cuadro del navegador solo sale si toca el boton. Si ya los habia aceptado,
   se liga el navegador a su cuenta sin mostrar nada. Si lo cierra, vuelve a salir al enviar otro mensaje. */

const TEXTOS = {
    preguntar: "Activa las notificaciones para avisarte cuando el equipo de Mushuc Ticket te responda.",
    bloqueado: "Las notificaciones están bloqueadas: no podremos avisarte cuando el equipo responda. Actívalas tocando el candado junto a la dirección de la página y recárgala.",
    instalar: "Para avisarte en este iPhone cuando te respondan, toca Compartir y «Agregar a pantalla de inicio», y abre Mushuc Ticket desde ese icono.",
}

export default function AvisoRespuestas({ sesion, mensajesCliente }) {
    const [estado, setEstado] = useState("no")
    const [cerradoEn, setCerradoEn] = useState(-1)
    const [ocupado, setOcupado] = useState(false)
    const [listo, setListo] = useState(false)
    const cedula = sesion?.cedula || ""
    const datos = { cedula, email: sesion?.email || "", telefono: sesion?.telefono || "" }

    useEffect(() => {
        if (!cedula) return undefined
        let vigente = true
        estadoAvisos().then((e) => {
            if (!vigente) return
            setEstado(e)
            if (e === "activo") suscribirPush(datos)
        })
        return () => { vigente = false }
    }, [cedula, mensajesCliente]) // eslint-disable-line

    if (listo) return <div className="tkc-aviso" role="status">🔔 Listo: te avisaremos cuando te respondan.</div>
    if (!cedula || !mensajesCliente || !TEXTOS[estado] || cerradoEn === mensajesCliente) return null

    const activar = async () => {
        setOcupado(true)
        const r = await suscribirPush({ ...datos, pedirPermiso: true })
        setOcupado(false)
        if (r.ok) setListo(true)
        else setEstado(await estadoAvisos())
    }

    return (
        <div className="tkc-aviso tkc-avisos" role="status">
            <span>🔔 {TEXTOS[estado]}</span>
            {estado === "preguntar" && <button type="button" className="tkc-boton" onClick={activar} disabled={ocupado}>{ocupado ? "Activando…" : "Activar notificaciones"}</button>}
            <button type="button" className="tkc-link" onClick={() => setCerradoEn(mensajesCliente)}>Ahora no</button>
        </div>
    )
}
