import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { DescargarPlantillaPublica, DocsPublico, EntregarArchivosCliente, mensajeDevolucion } from "utils/DevolucionQuery";
import { archivoABase64, tamanoLegible } from "utils/archivoBase64";
import { Cabecera } from "./index";
import "./devolucion.css";

/* Pagina privada del cliente: /devolucion/documentos/<token> (el enlace llega por correo).
   1) Descarga el/los documento(s) que debe firmar.
   2) Elige de 1 a 3 archivos (el documento firmado y la copia de su cedula, y la del titular si la cuenta es de otra persona)
      y los ENVIA con un solo boton. Una vez enviados no se pueden quitar ni cambiar: si se equivoca, el equipo le manda otro enlace. */

const ACEPTA = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
const MAX_BYTES = 4 * 1024 * 1024

const Svg = ({ children, ...p }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>{children}</svg>
const IconoArchivo = () => <Svg><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /></Svg>
const IconoCheck = () => <Svg><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.8 2.8L16 9.8" /></Svg>

export default function DevolucionDocumentos() {
    const { token } = useParams()
    const [datos, setDatos] = useState(null)
    const [error, setError] = useState("")
    const [preparados, setPreparados] = useState([]) // elegidos pero todavia NO enviados
    const [aviso, setAviso] = useState(null)
    const [leyendo, setLeyendo] = useState(false)
    const [enviando, setEnviando] = useState(false)
    const [enviado, setEnviado] = useState(false)
    const entrada = useRef(null)

    const cargar = () => DocsPublico(token).then((r) => { setDatos(r); setError("") }).catch((e) => setError(mensajeDevolucion(e, "No se pudo cargar. Revisa tu enlace o inténtalo más tarde.")))
    useEffect(() => { cargar() }, [token]) // eslint-disable-line

    if (error) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><h1>Documentos de devolución</h1><p className="dev-aviso" role="alert">{error}</p></main></div>
    if (!datos) return <div className="dev-pagina"><main className="dev-cuerpo dev-cuerpo--angosto"><p className="dev-suave">Cargando…</p></main></div>

    const abierta = datos.subida_abierta && !enviado
    const quedan = datos.maximo - preparados.length

    const elegir = async (e) => {
        const lista = Array.from(e.target.files || [])
        e.target.value = ""
        if (!lista.length) return
        setLeyendo(true); setAviso(null)
        const nuevos = []; let problema = ""
        for (const f of lista.slice(0, quedan)) {
            try {
                const { datos: base64, nombre } = await archivoABase64(f, { reducirImagenes: true })
                const bytes = Math.floor((base64.length * 3) / 4)
                if (bytes > MAX_BYTES) { problema = `«${f.name}» pesa ${tamanoLegible(bytes)}: el máximo es 4 MB. Usa un archivo más liviano.`; continue }
                nuevos.push({ id: `${Date.now()}-${nuevos.length}-${preparados.length}`, nombre, datos: base64, bytes })
            } catch (_err) { problema = `No se pudo leer «${f.name}».` }
        }
        if (lista.length > quedan) problema = problema || `Solo caben ${datos.maximo} archivos: se tomaron los primeros.`
        setPreparados((p) => [...p, ...nuevos])
        setLeyendo(false)
        if (problema) setAviso({ tipo: "error", texto: problema })
    }
    const quitarPreparado = (id) => setPreparados((p) => p.filter((x) => x.id !== id))

    const enviar = async () => {
        if (!preparados.length || enviando) return
        if (!window.confirm(`Vas a enviar ${preparados.length} archivo(s). Una vez enviados no podrás quitarlos ni cambiarlos. ¿Enviar ahora?`)) return
        setEnviando(true); setAviso(null)
        try {
            const r = await EntregarArchivosCliente(token, preparados.map((x) => ({ nombre: x.nombre, datos: x.datos })))
            if (r.success) { setEnviado(true); setPreparados([]); await cargar() } else setAviso({ tipo: "error", texto: r.message })
        } catch (err) {
            setAviso({ tipo: "error", texto: mensajeDevolucion(err, "No se pudieron enviar los archivos. Revisa tu conexión e inténtalo de nuevo.") })
        }
        setEnviando(false)
    }
    const bajar = async (d) => { try { await DescargarPlantillaPublica(token, d.id, d.generado ? `${d.nombre}.pdf` : d.nombre, d.compra) } catch (_e) { setAviso({ tipo: "error", texto: "No se pudo descargar el documento." }) } }

    return (
        <div className="dev-pagina">
            <Cabecera evento={datos.evento} />
            <main className="dev-cuerpo">
                <section className="dev-panel">
                    <h2>Hola{datos.nombre ? `, ${datos.nombre}` : ""}</h2>
                    <p className="dev-suave">Para continuar con tu devolución necesitamos tu documento firmado y la copia de tu cédula.</p>
                    {datos.cerrada ? <p className="dev-aviso" role="alert">Esta solicitud ya está cerrada ({datos.estado === "Devuelta" ? "Resuelto" : datos.estado}). Ya no se reciben archivos.</p> : null}
                </section>

                {datos.documentos.length ? (
                    <section className="dev-panel">
                        <h2>Descarga y firma</h2>
                        <ul className="dev-docs">
                            {datos.documentos.map((d) => (
                                <li key={`${d.id}-${d.compra || ""}`}><span className="dev-docs__nombre"><IconoArchivo /><span>{d.nombre} {d.generado ? null : <small className="dev-suave">({tamanoLegible(d.tamano)})</small>}</span></span>
                                    <button type="button" className="dev-btn dev-btn--suave" onClick={() => bajar(d)}>Descargar</button></li>
                            ))}
                        </ul>
                        <p className="dev-suave">Imprímelo, fírmalo y tómale una foto clara (o escanéalo).</p>
                    </section>
                ) : null}

                {abierta && !datos.cerrada ? (
                    <section className="dev-panel">
                        <h2>Sube tus archivos</h2>
                        <p className="dev-suave">Elige de <b>1 a {datos.maximo} archivos</b> (PDF, JPG o PNG, máximo 4 MB cada uno) y pulsa <b>Enviar documentos</b>. No es obligatorio llegar a {datos.maximo}; también puedes juntar todo en un solo PDF.</p>
                        <ul className="dev-lista-req">
                            <li>El <b>documento firmado</b>.</li>
                            <li>La <b>copia de tu cédula</b> (por ambos lados).</li>
                        </ul>
                        <p className={datos.titular_distinto ? "dev-aviso" : "dev-nota"} role="note">
                            <b>Si la cuenta bancaria es de otra persona</b>, sube también la <b>copia de cédula del titular de la cuenta</b>: así podrás subir las dos copias de cédula (la tuya y la del titular) junto al documento firmado.
                            {datos.titular_distinto ? " En tu solicitud la cuenta es de otra persona, por eso la necesitamos." : ""}
                        </p>

                        {preparados.length ? (
                            <ul className="dev-docs" aria-label="Archivos elegidos">
                                {preparados.map((x) => (
                                    <li key={x.id}><span className="dev-docs__nombre"><IconoArchivo /><span>{x.nombre} <small className="dev-suave">({tamanoLegible(x.bytes)})</small></span></span>
                                        <button type="button" className="dev-btn dev-btn--suave" disabled={enviando} onClick={() => quitarPreparado(x.id)}>Quitar</button></li>
                                ))}
                            </ul>
                        ) : null}

                        <input ref={entrada} type="file" accept={ACEPTA} multiple hidden onChange={elegir} />
                        <div className="dev-acciones">
                            {quedan > 0 ? (
                                <button type="button" className="dev-btn dev-btn--suave" disabled={leyendo || enviando} onClick={() => entrada.current && entrada.current.click()}>
                                    {leyendo ? "Preparando…" : preparados.length ? `Agregar otro archivo (caben ${quedan} más)` : "Elegir archivos"}
                                </button>
                            ) : null}
                            <button type="button" className="dev-btn" disabled={!preparados.length || enviando || leyendo} onClick={enviar}>
                                {enviando ? "Enviando… no cierres la página" : preparados.length ? `Enviar documentos (${preparados.length})` : "Enviar documentos"}
                            </button>
                        </div>
                        <p className="dev-suave dev-pequeno">Los archivos se envían juntos al pulsar «Enviar documentos». Después ya no se pueden quitar ni cambiar.</p>
                        {aviso ? <p className="dev-aviso" role="alert">{aviso.texto}</p> : null}
                    </section>
                ) : null}

                {!abierta && !datos.cerrada ? (
                    <section className="dev-panel dev-panel--ok" aria-live="polite">
                        <h2>{enviado ? "Recibimos tus documentos" : "Ya enviaste tus documentos"}</h2>
                        {datos.archivos.length ? (
                            <ul className="dev-docs">
                                {datos.archivos.map((a) => (
                                    <li key={a.id}><span className="dev-docs__nombre dev-docs__nombre--ok"><IconoCheck /><span>{a.nombre} <small className="dev-suave">({tamanoLegible(a.tamano)})</small></span></span></li>
                                ))}
                            </ul>
                        ) : null}
                        <p>Nuestro equipo los revisará y los usará únicamente para realizar el reembolso del dinero. Ya puedes cerrar esta página.</p>
                        <p className="dev-suave">Si te equivocaste en algún archivo, escríbenos indicando tu código: te enviaremos un nuevo enlace para subir los correctos (los que ya enviaste se conservan).</p>
                    </section>
                ) : null}

                {datos.cerrada && datos.archivos.length ? (
                    <section className="dev-panel">
                        <h2>Archivos que enviaste</h2>
                        <ul className="dev-docs">{datos.archivos.map((a) => <li key={a.id}><span className="dev-docs__nombre dev-docs__nombre--ok"><IconoCheck /><span>{a.nombre}</span></span></li>)}</ul>
                    </section>
                ) : null}

                <p className="dev-nota" role="note">Tus archivos serán <b>revisados por personal de Tickets.com.ec</b> y se usarán únicamente para <b>realizar el reembolso del dinero</b>. Solo los ve nuestro equipo.</p>
            </main>
        </div>
    )
}
