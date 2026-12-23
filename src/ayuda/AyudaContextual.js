import React, { useEffect, useMemo, useState } from "react"
import { Link, useLocation } from "react-router-dom"
import Offcanvas from "react-bootstrap/Offcanvas"
import AyudaArticulo from "./AyudaArticulo"
import { useAyuda } from "./AyudaContexto"
import { ESTILO_MARCA, buscarTema, paginaDelTema, temasDePagina } from "./ayuda"
import "./ayuda.css"

/* Barra "¿Cómo se hace?" arriba de cada pagina del panel (layouts/Admin.js): enlaces a las guias de la pagina abierta.
   La guia se abre en un panel lateral para no perder lo que se esta haciendo. */
const VISIBLES = 4

export default function AyudaContextual() {
    const { pathname } = useLocation()
    const { temas, rutas } = useAyuda()
    const [abierto, setAbierto] = useState(null)
    const [todos, setTodos] = useState(false)

    const enAyuda = /^\/admin\/Ayuda(\/|$)/.test(pathname)
    const deEstaPagina = useMemo(() => (enAyuda ? [] : temasDePagina(temas, pathname)), [temas, pathname, enAyuda])

    useEffect(() => {
        setAbierto(null)
        setTodos(false)
    }, [pathname])

    if (!deEstaPagina.length) return null
    const mostrados = todos ? deEstaPagina : deEstaPagina.slice(0, VISIBLES)
    const resto = deEstaPagina.length - mostrados.length
    const relacionados = abierto ? (abierto.relacionados || []).map((id) => buscarTema(temas, id)).filter(Boolean) : []
    const destino = abierto ? paginaDelTema(abierto, rutas) : null

    return (
        <>
            <nav className="ayuda-barra" aria-label="Ayuda de esta página" style={ESTILO_MARCA}>
                <span className="ayuda-barra__etiqueta"><i className="nc-icon nc-bulb-63" aria-hidden="true" /> ¿Cómo se hace?</span>
                <ul className="ayuda-barra__lista">
                    {mostrados.map((t) => (
                        <li key={t.id}>
                            <button type="button" className="ayuda-barra__tema" onClick={() => setAbierto(t)}>{t.titulo}</button>
                        </li>
                    ))}
                    {resto > 0 ? (
                        <li>
                            <button type="button" className="ayuda-barra__mas" onClick={() => setTodos(true)}>+{resto} más</button>
                        </li>
                    ) : null}
                </ul>
                <Link className="ayuda-barra__todo" to="/admin/Ayuda">Toda la ayuda</Link>
            </nav>

            <Offcanvas show={!!abierto} onHide={() => setAbierto(null)} placement="end" className="ayuda-panel" style={ESTILO_MARCA}>
                <Offcanvas.Header>
                    <Offcanvas.Title as="p" className="ayuda-panel__marca">Ayuda</Offcanvas.Title>
                    <button type="button" className="ayuda-panel__cerrar" onClick={() => setAbierto(null)}>Cerrar ✕</button>
                </Offcanvas.Header>
                <Offcanvas.Body>
                    <AyudaArticulo
                        tema={abierto}
                        compacto
                        relacionados={relacionados}
                        alElegir={setAbierto}
                        irA={destino && destino !== pathname ? destino : null}
                    />
                    {abierto ? (
                        <Link className="ayuda-enlace ayuda-panel__completa" to={"/admin/Ayuda/" + abierto.id}>Abrir en página completa</Link>
                    ) : null}
                </Offcanvas.Body>
            </Offcanvas>
        </>
    )
}
