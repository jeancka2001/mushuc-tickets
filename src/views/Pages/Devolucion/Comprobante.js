import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { BlobComprobantePublico, ResueltoPublico, guardarBlob, mensajeDevolucion } from "utils/DevolucionQuery";
import { Cabecera } from "./index";
import "./devolucion.css";

/* Pagina privada del cliente: /devolucion/comprobante/<token> (el enlace llega en el correo de "ya realizamos tu devolucion").
   Muestra el valor devuelto, la cuenta (oculta) y la imagen del comprobante que subio el equipo. */

const dinero = (n) => `$ ${(Number(n) || 0).toFixed(2)}`
const fecha = (v) => {
    const d = v ? new Date(v) : null
    return d && !isNaN(d.getTime()) ? d.toLocaleDateString("es-EC", { timeZone: "America/Guayaquil", day: "numeric", month: "long", year: "numeric" }) : ""
}

function Imagen({ token, item }) {
    const [url, setUrl] = useState("")
    const [blob, setBlob] = useState(null)
    const [falla, setFalla] = useState(false)
    useEffect(() => {
        let vivo = true; let propia = ""
        BlobComprobantePublico(token, item.id).then((b) => { if (!vivo) return; setBlob(b); propia = URL.createObjectURL(b); setUrl(propia) }).catch(() => vivo && setFalla(true))
        return () => { vivo = false; if (propia) URL.revokeObjectURL(propia) }
    }, [token, item.id])
    if (falla) return <p className="dev-aviso" role="alert">No se pudo cargar «{item.nombre}».</p>
    if (!url) return <p className="dev-suave">Cargando comprobante…</p>
    const esPdf = /pdf/i.test(item.tipo || "") || /pdf/i.test(blob?.type || "")
    return (
        <figure style={{ margin: "0 0 16px" }}>
            {esPdf ? <iframe title={item.nombre} src={url} style={{ width: "100%", height: 520, border: "1px solid #d5d9e0", borderRadius: 8 }} /> : <img src={url} alt={`Comprobante ${item.nombre}`} style={{ maxWidth: "100%", borderRadius: 8, border: "1px solid #d5d9e0", display: "block" }} />}
            <button type="button" className="dev-btn dev-btn--suave" style={{ marginTop: 8 }} onClick={() => guardarBlob(blob, item.nombre)}>Descargar</button>
        </figure>
    )
}

export default function DevolucionComprobante() {
    const { token } = useParams()
    const [datos, setDatos] = useState(null)
    const [error, setError] = useState("")
    useEffect(() => { ResueltoPublico(token).then(setDatos).catch((e) => setError(mensajeDevolucion(e, "No se pudo cargar. Revisa tu enlace o inténtalo más tarde."))) }, [token])

    if (error) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><h1>Comprobante de devolución</h1><p className="dev-aviso" role="alert">{error}</p></main></div>
    if (!datos) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><p className="dev-suave">Cargando…</p></main></div>

    return (
        <div className="dev-pagina">
            <Cabecera evento={datos.evento} />
            <main className="dev-cuerpo">
                <section className="dev-panel dev-panel--ok" aria-live="polite">
                    <h2>Ya realizamos tu devolución</h2>
                    <p>Hola{datos.nombre ? `, ${datos.nombre}` : ""}. Te confirmamos que la devolución de tus entradas fue realizada.</p>
                    <p className="dev-codigo" style={{ fontSize: "1.6rem" }}>{dinero(datos.monto)}</p>
                    <p className="dev-suave">{[datos.banco ? `Cuenta de ${datos.banco}` : "", datos.cuenta ? `terminada en ${String(datos.cuenta).slice(-4)}` : "", datos.fecha ? `· ${fecha(datos.fecha)}` : ""].filter(Boolean).join(" ")}</p>
                    {datos.mensaje ? <p className="dev-nota" role="note">{datos.mensaje}</p> : null}
                </section>

                {datos.comprobantes.length ? (
                    <section className="dev-panel">
                        <h2>Comprobante</h2>
                        {datos.comprobantes.map((c) => <Imagen key={c.id} token={token} item={c} />)}
                    </section>
                ) : null}

                <p className="dev-suave dev-pequeno">Según tu banco, el dinero puede tardar en verse reflejado. Si pasado ese tiempo no lo ves, escríbenos.</p>
            </main>
        </div>
    )
}
