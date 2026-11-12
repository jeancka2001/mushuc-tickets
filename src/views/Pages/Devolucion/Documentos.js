import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { DescargarPlantillaPublica, DocsPublico, QuitarArchivoCliente, SubirArchivoCliente, mensajeDevolucion } from "utils/DevolucionQuery";
import { archivoABase64, tamanoLegible } from "utils/archivoBase64";
import { Cabecera } from "./index";
import "./devolucion.css";

/* Pagina privada del cliente: /devolucion/documentos/<token> (el enlace llega por correo).
   1) Descarga el/los documento(s) que debe firmar. 2) Sube hasta 3 archivos: el documento firmado y la copia de su cedula (PDF o foto). */

const ACEPTA = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"

export default function DevolucionDocumentos() {
    const { token } = useParams()
    const [datos, setDatos] = useState(null)
    const [error, setError] = useState("")
    const [mensaje, setMensaje] = useState(null)
    const [subiendo, setSubiendo] = useState(false)
    const entrada = useRef(null)

    const cargar = () => DocsPublico(token).then((r) => { setDatos(r); setError("") }).catch((e) => setError(mensajeDevolucion(e, "No se pudo cargar. Revisa tu enlace o inténtalo más tarde.")))
    useEffect(() => { cargar() }, [token]) // eslint-disable-line

    if (error) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><h1>Documentos de devolución</h1><p className="dev-aviso" role="alert">{error}</p></main></div>
    if (!datos) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><p className="dev-suave">Cargando…</p></main></div>

    const quedan = datos.maximo - datos.archivos.length
    const subir = async (e) => {
        const lista = Array.from(e.target.files || []).slice(0, quedan)
        e.target.value = ""
        if (!lista.length) return
        setSubiendo(true); setMensaje(null)
        let subidos = 0; let falla = ""
        for (const f of lista) {
            try {
                const { datos: base64, nombre } = await archivoABase64(f, { reducirImagenes: true })
                const r = await SubirArchivoCliente(token, nombre, base64)
                if (r.success) subidos++; else falla = r.message
            } catch (err) { falla = mensajeDevolucion(err, "No se pudo subir el archivo. Intenta con uno más liviano.") }
        }
        await cargar()
        setSubiendo(false)
        setMensaje(falla ? { tipo: "error", texto: falla } : { tipo: "ok", texto: `Listo: recibimos ${subidos} archivo(s). Ya puedes cerrar esta página; si te falta algún documento, puedes volver a este enlace y agregarlo.` })
    }
    const quitar = async (a) => {
        if (!window.confirm(`¿Quitar «${a.nombre}»?`)) return
        try { const r = await QuitarArchivoCliente(token, a.id); if (!r.success) setMensaje({ tipo: "error", texto: r.message }); await cargar() } catch (err) { setMensaje({ tipo: "error", texto: mensajeDevolucion(err, "No se pudo quitar") }) }
    }
    const bajar = async (d) => { try { await DescargarPlantillaPublica(token, d.id, d.nombre) } catch (_e) { setMensaje({ tipo: "error", texto: "No se pudo descargar el documento." }) } }

    return (
        <div className="dev-pagina">
            <Cabecera evento={datos.evento} />
            <main className="dev-cuerpo">
                <section className="dev-panel">
                    <h2>Hola{datos.nombre ? `, ${datos.nombre}` : ""}</h2>
                    <p className="dev-suave">Para continuar con tu devolución necesitamos tu documento firmado y la copia de tu cédula.</p>
                    {datos.cerrada ? <p className="dev-aviso" role="alert">Esta solicitud ya está cerrada ({datos.estado}). Ya no se reciben archivos.</p> : null}
                </section>

                <section className="dev-panel">
                    <h2>1. Descarga y firma</h2>
                    {datos.documentos.length ? (
                        <ul className="dev-docs">
                            {datos.documentos.map((d) => (
                                <li key={d.id}><span>{d.nombre} <small className="dev-suave">({tamanoLegible(d.tamano)})</small></span>
                                    <button type="button" className="dev-btn dev-btn--suave" onClick={() => bajar(d)}>Descargar</button></li>
                            ))}
                        </ul>
                    ) : <p className="dev-suave">No hay documentos disponibles en este momento.</p>}
                    <p className="dev-suave">Imprímelo, fírmalo y tómale una foto clara (o escanéalo).</p>
                </section>

                <section className="dev-panel">
                    <h2>2. Sube tus archivos</h2>
                    <p className="dev-suave">Puedes subir <b>de 1 hasta {datos.maximo} archivos</b> (PDF, JPG o PNG, máximo 4 MB cada uno). No es obligatorio subir los {datos.maximo}: sube lo que tengas y, si te falta algo, puedes volver a este enlace y agregarlo después. También puedes juntar todo en un solo PDF.</p>
                    <ul className="dev-lista-req">
                        <li>El <b>documento firmado</b>.</li>
                        <li>La <b>copia de tu cédula</b> (por ambos lados).</li>
                    </ul>
                    <p className={datos.titular_distinto ? "dev-aviso" : "dev-nota"} role="note">
                        <b>Si la cuenta bancaria es de otra persona</b>, sube también la <b>copia de cédula del titular de la cuenta</b>: así podrás subir las dos copias de cédula (la tuya y la del titular) junto al documento firmado.
                        {datos.titular_distinto ? " En tu solicitud la cuenta es de otra persona, por eso la necesitamos." : ""}
                    </p>
                    {datos.archivos.length ? (
                        <ul className="dev-docs">
                            {datos.archivos.map((a) => (
                                <li key={a.id}><span>✅ {a.nombre} <small className="dev-suave">({tamanoLegible(a.tamano)})</small></span>
                                    {!datos.cerrada ? <button type="button" className="dev-btn dev-btn--suave" onClick={() => quitar(a)}>Quitar</button> : null}</li>
                            ))}
                        </ul>
                    ) : null}
                    {!datos.cerrada ? (
                        quedan > 0 ? (
                            <>
                                <input ref={entrada} type="file" accept={ACEPTA} multiple hidden onChange={subir} />
                                <button type="button" className="dev-btn dev-btn--grande" disabled={subiendo} onClick={() => entrada.current && entrada.current.click()}>
                                    {subiendo ? "Subiendo…" : datos.archivos.length ? `Agregar otro archivo (puedes subir ${quedan} más)` : "Elegir archivo(s) para subir"}
                                </button>
                            </>
                        ) : <p className="dev-suave">Ya subiste los {datos.maximo} archivos. Si quieres cambiar uno, quítalo y sube el nuevo.</p>
                    ) : null}
                    {mensaje ? <p className={mensaje.tipo === "ok" ? "dev-ok" : "dev-aviso"} role="status">{mensaje.texto}</p> : null}
                </section>
                <p className="dev-nota" role="note">Tus archivos serán <b>revisados por personal de Tickets.com.ec</b> y se usarán únicamente para <b>realizar el reembolso del dinero</b>. Solo los ve nuestro equipo.</p>
            </main>
        </div>
    )
}
