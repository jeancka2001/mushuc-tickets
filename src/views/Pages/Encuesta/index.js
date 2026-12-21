import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { EncuestaPublica, ResponderEncuesta } from "utils/EncuestasQuery";
import Vista from "./Vista";

/* Pagina publica de una encuesta: /encuesta/<direccion>. El navegador guarda un codigo propio para que una persona
   no responda dos veces la misma encuesta (si el panel lo tiene activado). */

const CLAVE = "tk_dispositivo_encuestas"
const dispositivo = () => {
    try {
        let c = localStorage.getItem(CLAVE)
        if (!c) { c = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}${Math.random().toString(36).slice(2, 12)}`; localStorage.setItem(CLAVE, c) }
        return c
    } catch (_e) { return "" }
}
const claveRespondida = (slug) => `tk_encuesta_${slug}`

export default function Encuesta() {
    const { slug } = useParams()
    const [datos, setDatos] = useState(null)
    const [falla, setFalla] = useState("")
    const [yaRespondio, setYaRespondio] = useState(false)
    const vistaEquipo = new URLSearchParams(window.location.search).get("vista") === "1"

    useEffect(() => {
        document.title = "Encuesta"
        EncuestaPublica(slug, vistaEquipo)
            .then((r) => { if (r?.success) { setDatos(r); if (r.encuesta?.titulo) document.title = r.encuesta.titulo } else setFalla(r?.message || "No se pudo cargar la encuesta") })
            .catch((err) => setFalla(err?.response?.status === 404 ? "Esta encuesta no existe o ya no está disponible." : "No se pudo cargar la encuesta. Revisa tu conexión."))
        try { setYaRespondio(localStorage.getItem(claveRespondida(slug)) === "1") } catch (_e) { /* sin storage */ }
    }, [slug, vistaEquipo])

    if (falla) return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, fontFamily: "system-ui, sans-serif", textAlign: "center", background: "#f2f4f7", color: "#1c2140" }}><div><div style={{ fontSize: 44 }}>🔎</div><h2>{falla}</h2></div></div>
    if (!datos) return <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "system-ui, sans-serif", background: "#f2f4f7", color: "#6b7599" }}>Cargando encuesta…</div>

    const conVistaEquipo = String(datos.estado).endsWith("_vista")
    const estado = conVistaEquipo ? "activa" : datos.estado
    const enviar = async (respuestas) => {
        const r = await ResponderEncuesta(slug, respuestas, dispositivo())
        if (r?.success) { try { localStorage.setItem(claveRespondida(slug), "1") } catch (_e) { /* sin storage */ } return { ok: true, mensaje: r.mensaje } }
        if (r?.ya_respondio) { setYaRespondio(true); return { ok: false, mensaje: r.message } }
        return { ok: false, mensaje: r?.message }
    }
    return (
        <>
            {conVistaEquipo ? <div style={{ background: "#fff4d6", color: "#7a5200", textAlign: "center", padding: "8px 12px", fontSize: 13, fontFamily: "system-ui, sans-serif" }}>Vista del equipo: esta encuesta está {datos.estado.replace("_vista", "").replace("pausada", "deshabilitada")}. Los visitantes no la pueden responder todavía.</div> : null}
            <Vista encuesta={datos.encuesta} preguntas={datos.preguntas} estado={yaRespondio && datos.encuesta?.una_por_dispositivo && !conVistaEquipo ? "respondida" : estado} onEnviar={enviar} preview={conVistaEquipo} />
        </>
    )
}
