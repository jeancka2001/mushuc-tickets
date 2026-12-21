import React, { useEffect } from "react"
import { MARCA } from "marca"
import "./mushuc.css"

/* Secciones de la pagina publica con el diseno de mushucticket.com.
   Solo presentacion: no llaman al API ni tocan la logica de compra.

   OJO: en esta pagina el "#" de la URL abre un evento por su codigo (/#CODIGO) y dispara
   una consulta al API. Por eso los botones hacen scroll con JS y NUNCA cambian el hash. */

export const irA = (id) => (e) => {
    if (e) e.preventDefault()
    const el = document.getElementById(id)
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" })
}

/* Animacion de entrada al hacer scroll (como .reveal en mushucticket.com).
   Si el navegador no tiene IntersectionObserver o el usuario pidio menos movimiento, todo queda visible. */
export function useRevelar(dependencia) {
    useEffect(() => {
        const raiz = document.documentElement
        const menosMovimiento = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches
        if (!("IntersectionObserver" in window) || menosMovimiento) return
        raiz.classList.add("mk-animar")
        const io = new IntersectionObserver((entradas) => {
            entradas.forEach((en) => {
                if (en.isIntersecting) { en.target.classList.add("mk-visible"); io.unobserve(en.target) }
            })
        }, { threshold: 0.12 })
        document.querySelectorAll(".mk-revelar:not(.mk-visible)").forEach((el) => io.observe(el))
        return () => io.disconnect()
    }, [dependencia])
}

const Etiqueta = ({ numero, texto, clara }) => (
    <p className={"mk-etiqueta" + (clara ? " mk-etiqueta--clara" : "")}>
        {numero ? <span>{numero}</span> : <i />}
        {texto}
    </p>
)

export function HeroMushuc() {
    return (
        <section className="mk-hero" aria-labelledby="mk-hero-titulo">
            <div className="mk-hero__texto mk-revelar">
                <p className="mk-ceja"><i />Boletería oficial Mushuc Runa</p>
                <h1 id="mk-hero-titulo">Tu entrada está aquí, <em>en el centro de todo.</em></h1>
                <p className="mk-hero__lead">
                    Conciertos, ferias y eventos de la {MARCA.evento}. Compra en línea, paga seguro y recibe tus entradas al instante.
                </p>
                <div className="mk-hero__acciones">
                    <a href="#!" className="mk-boton" onClick={irA("nuevoseventos")}>Ver eventos <span aria-hidden="true">↓</span></a>
                    <a href="#!" className="mk-enlace" onClick={irA("como-comprar")}>¿Cómo comprar?</a>
                </div>
                <p className="mk-hero__prueba">Conciertos <i /> Ferias <i /> Cultura</p>
            </div>
            <div className="mk-hero__escena" aria-hidden="true">
                <div className="mk-sol" />
                <div className="mk-tarjeta mk-tarjeta--principal">
                    <span className="mk-tarjeta__numero">01</span>
                    <div>
                        <small>Compra en línea</small>
                        <strong>Elige. Paga. Disfruta.</strong>
                        <div className="mk-tejido" />
                    </div>
                </div>
                <div className="mk-tarjeta mk-tarjeta--nota">
                    <small>Un país que celebra</small>
                    <strong>Ecuador se encuentra aquí.</strong>
                </div>
                <span className="mk-orbita mk-orbita--1" />
                <span className="mk-orbita mk-orbita--2" />
            </div>
        </section>
    )
}

/* Capas del fondo de "mar": mosaico de baldosas inclinadas (como reserva.mushucticket.com) que se mueve
   lento en dos profundidades, mas olas de luz. Va dentro de un contenedor con la clase "mk-mar". */
export function MarDecoracion() {
    return (
        <div className="mk-mar__fondo" aria-hidden="true">
            <span className="mk-mar__capa mk-mar__capa--lejos" />
            <span className="mk-mar__capa mk-mar__capa--cerca" />
            <span className="mk-mar__olas" />
            <span className="mk-mar__olas mk-mar__olas--2" />
            <div className="mk-mar__techo"><span className="mk-mar__sol" /></div>
        </div>
    )
}

export function EncabezadoCartelera() {
    return (
        <div className="mk-cartelera__encabezado mk-revelar">
            <Etiqueta numero="01" texto="Cartelera" clara />
            <h2>Eventos <em>en venta.</em></h2>
        </div>
    )
}

const PASOS = [
    ["Crea tu cuenta", "Regístrate con tu cédula y tu correo en pocos segundos."],
    ["Elige tu evento", "Escoge la localidad y, si aplica, tus asientos en el mapa."],
    ["Paga seguro", "Con tarjeta de crédito o débito, transferencia, según el evento."],
    ["Recibe tu entrada", "Te llega al correo y la ves en Mi cuenta, lista para el ingreso."],
]

const PREGUNTAS = [
    ["¿Cómo recibo mis entradas?", "Cuando se confirma el pago te llegan al correo registrado y también las encuentras en Mi cuenta."],
    ["¿Qué medios de pago aceptan?", "Tarjeta de crédito o débito, transferencia o depósito y pago en efectivo en puntos autorizados. Los medios disponibles dependen de cada evento."],
    ["¿Necesito imprimir mi entrada?", "No. Basta con mostrar el código QR desde tu celular en el ingreso al evento."],
    ["¿Puedo pedir un reembolso?", "Solo si el evento se cancela definitivamente. Revisa los detalles en la política de reembolsos."],
]

export function SeccionesMushuc() {
    return (
        <>
            <section className="mk-seccion mk-pasos" id="como-comprar" aria-labelledby="mk-pasos-titulo">
                <div className="mk-pasos__encabezado mk-revelar">
                    <div>
                        <Etiqueta numero="02" texto="Compra en línea" />
                        <h2 id="mk-pasos-titulo">Tu entrada, en <em>cuatro pasos.</em></h2>
                    </div>
                    <p>Sin filas ni complicaciones: todo el proceso se hace desde tu celular o computadora.</p>
                </div>
                <ol className="mk-pasos__lista">
                    {PASOS.map(([titulo, texto], i) => (
                        <li key={titulo} className="mk-revelar" style={{ transitionDelay: `${i * 90}ms` }}>
                            <span>0{i + 1}</span>
                            <h3>{titulo}</h3>
                            <p>{texto}</p>
                        </li>
                    ))}
                </ol>
                <a href="#!" className="mk-boton" onClick={irA("nuevoseventos")}>Comprar ahora <span aria-hidden="true">↗</span></a>
            </section>

            <section className="mk-incluye" aria-labelledby="mk-incluye-titulo">
                <div className="mk-incluye__tarjeta mk-revelar">
                    <p className="mk-ceja"><i />Tu entrada incluye</p>
                    <h2 id="mk-incluye-titulo">Todo lo que necesitas para disfrutar.</h2>
                    <ul>
                        <li><b>01</b>Entrada digital con código QR</li>
                        <li><b>02</b>Localidad y asiento asignados</li>
                        <li><b>03</b>Soporte por WhatsApp</li>
                    </ul>
                </div>
                <div className="mk-incluye__arte" aria-hidden="true">
                    <div className="mk-puesto"><span /><span /><span /></div>
                    <p>Tu lugar<br />te espera.</p>
                </div>
            </section>

            <section className="mk-seccion mk-preguntas" id="preguntas" aria-labelledby="mk-preguntas-titulo">
                <div className="mk-preguntas__titulo mk-revelar">
                    <Etiqueta numero="03" texto="Preguntas frecuentes" />
                    <h2 id="mk-preguntas-titulo">Antes de <em>comprar.</em></h2>
                    <p>Respuestas rápidas para que compres sin dudas. ¿Algo más? Escríbenos por WhatsApp al {MARCA.whatsappVisible}.</p>
                </div>
                <div className="mk-acordeon mk-revelar">
                    {PREGUNTAS.map(([pregunta, respuesta], i) => (
                        <details key={pregunta}>
                            <summary>{pregunta}<span aria-hidden="true">+</span></summary>
                            <p>
                                {respuesta}
                                {i === PREGUNTAS.length - 1 ? <>{" "}<a href="#!" data-toggle="modal" data-target="#reembolsosModal">Ver política de reembolsos</a>.</> : null}
                            </p>
                        </details>
                    ))}
                </div>
            </section>

            <section className="mk-final" aria-labelledby="mk-final-titulo">
                <div className="mk-final__patron" aria-hidden="true" />
                <p className="mk-ceja mk-revelar"><i />Tu próximo gran plan</p>
                <h2 id="mk-final-titulo" className="mk-revelar">Compra tu entrada. <em>Vive la experiencia.</em></h2>
                <a href="#!" className="mk-boton mk-boton--sol mk-revelar" onClick={irA("nuevoseventos")}>Ver eventos <span aria-hidden="true">↗</span></a>
            </section>
        </>
    )
}
