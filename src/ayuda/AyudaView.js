import React, { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import AyudaArticulo from "./AyudaArticulo"
import { useAyuda } from "./AyudaContexto"
import { ESTILO_MARCA, buscarTema, buscarTemas, paginaDelTema, porSeccion } from "./ayuda"
import { AYUDA_MARCA } from "./marcaAyuda"
import { crearManualPdf, nombreGuia, nombreManual } from "./manualPdf"
import "./ayuda.css"

/* /admin/Ayuda -> indice con buscador. /admin/Ayuda/:tema -> la guia. */
export default function AyudaView() {
    const { tema: idTema } = useParams()
    const { temas, rutas } = useAyuda()
    const [consulta, setConsulta] = useState("")
    const [generando, setGenerando] = useState(false)

    // PDF con las mismas guias que ve el usuario (se arma en el navegador, siempre al dia)
    const descargar = (lista, nombre) => {
        setGenerando(true)
        setTimeout(() => {
            try {
                const alcance = rutas ? "Incluye las guías de las páginas que tiene tu usuario. Otras páginas del panel solo las ven ciertos usuarios, según su rol y los permisos que les dé un administrador." : undefined
                crearManualPdf(lista, AYUDA_MARCA, { alcance }).save(nombre)
            } finally {
                setGenerando(false)
            }
        }, 30)
    }
    const BotonPdf = ({ lista, nombre, texto, clase }) => (
        <button type="button" className={clase} onClick={() => descargar(lista, nombre)} disabled={generando}>
            {generando ? "Generando PDF…" : texto}
        </button>
    )

    const tema = idTema ? buscarTema(temas, idTema) : null
    const encontrados = useMemo(() => buscarTemas(temas, consulta), [temas, consulta])
    const grupos = useMemo(() => porSeccion(encontrados), [encontrados])

    useEffect(() => {
        window.scrollTo(0, 0)
    }, [idTema])

    if (idTema) {
        if (!tema) {
            return (
                <div className="ayuda" style={ESTILO_MARCA}>
                    <p className="ayuda-vacio">Esta guía no existe o no corresponde a tu usuario.</p>
                    <Link className="ayuda-enlace" to="/admin/Ayuda">Ver toda la ayuda</Link>
                </div>
            )
        }
        const relacionados = (tema.relacionados || []).map((id) => buscarTema(temas, id)).filter(Boolean)
        return (
            <div className="ayuda" style={ESTILO_MARCA}>
                <div className="ayuda-acciones">
                    <Link className="ayuda-volver" to="/admin/Ayuda">‹ Toda la ayuda</Link>
                    <BotonPdf lista={[tema]} nombre={nombreGuia(tema, AYUDA_MARCA)} texto="Descargar esta guía en PDF" clase="ayuda-pdf ayuda-pdf--claro" />
                </div>
                <AyudaArticulo tema={tema} relacionados={relacionados} irA={paginaDelTema(tema, rutas)} />
            </div>
        )
    }

    return (
        <div className="ayuda" style={ESTILO_MARCA}>
            <header className="ayuda-cabecera">
                <h1 className="ayuda-cabecera__titulo">Ayuda del panel de {AYUDA_MARCA.nombre}</h1>
                {AYUDA_MARCA.servicio && <p className="ayuda-cabecera__servicio">{AYUDA_MARCA.servicio}</p>}
                <p className="ayuda-cabecera__texto">Guías paso a paso de todo lo que puedes hacer en el panel. Solo ves las de las páginas que tienes.</p>
                <div className="ayuda-cabecera__fila">
                <input
                    type="search"
                    className="form-control ayuda-buscar"
                    placeholder="¿Qué quieres hacer? Ej.: crear evento, enviar correos, aprobar"
                    value={consulta}
                    onChange={(e) => setConsulta(e.target.value)}
                    aria-label="Buscar en la ayuda"
                />
                <BotonPdf lista={temas} nombre={nombreManual(AYUDA_MARCA)} texto="Descargar manual en PDF" clase="ayuda-pdf" />
                </div>
            </header>

            {grupos.length === 0 ? (
                <p className="ayuda-vacio">No hay guías con esas palabras. Prueba con otra, por ejemplo «evento» o «venta».</p>
            ) : (
                grupos.map((g) => (
                    <section className="ayuda-grupo" key={g.seccion}>
                        <h2 className="ayuda-grupo__titulo">{g.seccion}</h2>
                        <ul className="ayuda-lista">
                            {g.temas.map((t) => (
                                <li key={t.id}>
                                    <Link className="ayuda-lista__item" to={"/admin/Ayuda/" + t.id}>
                                        <span className="ayuda-lista__titulo">{t.titulo}</span>
                                        <span className="ayuda-lista__resumen">{t.resumen}</span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))
            )}
        </div>
    )
}
