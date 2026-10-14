import { useLayoutEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { camposVacios, rellenar } from "./diseno";

// Dibuja un boleto a tamano real (mm) con los datos de un asiento. Lo usan el editor
// (con su capa interactiva encima) y la impresion.

export const cajaEstilo = (el) => ({
    position: "absolute",
    left: `${el.x}mm`,
    top: `${el.y}mm`,
    width: `${el.w}mm`,
    height: `${el.h}mm`,
})

// Contenido girado 90/270: se dibuja con ancho y alto cambiados y se rota sobre el centro,
// asi ocupa exactamente el recuadro del elemento en el papel.
function Girado({ el, children }) {
    const rot = Number(el.rot) || 0
    if (rot % 180 === 0) {
        return <div style={{ position: "absolute", inset: 0, transform: rot ? `rotate(${rot}deg)` : undefined }}>{children}</div>
    }
    return (
        <div style={{
            position: "absolute",
            width: `${el.h}mm`,
            height: `${el.w}mm`,
            left: `${(el.w - el.h) / 2}mm`,
            top: `${(el.h - el.w) / 2}mm`,
            transform: `rotate(${rot}deg)`,
        }}>
            {children}
        </div>
    )
}

const JUSTIFICAR = { top: "flex-start", middle: "center", bottom: "flex-end" }

// Texto que se achica solo si no entra en su recuadro (nombres de evento/localidad largos)
function Texto({ el, datos }) {
    const contenedor = useRef(null)
    const parrafo = useRef(null)
    const linea = useRef(null)
    const [escala, setEscala] = useState(1)
    const contenido = rellenar(el.texto, datos)

    // El tamano del texto es proporcional a la fuente: con lo que mide a la escala actual se
    // calcula lo que mediria al 100% y la escala que lo hace entrar (sin pasar del 100%).
    useLayoutEffect(() => {
        const c = contenedor.current
        if (!el.ajustar || !c || !parrafo.current || !linea.current) { setEscala(1); return }
        const anchoNatural = linea.current.offsetWidth / escala
        const altoNatural = parrafo.current.offsetHeight / escala
        const porAncho = !el.multilinea && anchoNatural > 0 ? c.clientWidth / anchoNatural : 1
        const porAlto = altoNatural > 0 ? c.clientHeight / altoNatural : 1
        const nueva = Math.max(0.3, Math.min(1, porAncho, porAlto))
        if (Math.abs(nueva - escala) > 0.01) setEscala(nueva)
    }, [contenido, el.ajustar, el.tamano, el.fuente, el.negrita, el.cursiva, el.espaciado, el.w, el.h, el.rot, el.multilinea, el.mayusculas, el.interlineado])

    return (
        <div ref={contenedor} style={{
            position: "absolute", inset: 0, overflow: "hidden", display: "flex", flexDirection: "column",
            justifyContent: JUSTIFICAR[el.vertical] || "center", background: el.fondo || "transparent",
            border: el.grosorBorde > 0 ? `${el.grosorBorde}mm solid ${el.borde || "#000"}` : "none",
            borderRadius: `${el.radio || 0}mm`, boxSizing: "border-box",
            padding: el.grosorBorde > 0 ? "0 0.8mm" : 0,
        }}>
            <div ref={parrafo} style={{
                fontFamily: `"${el.fuente}", Arial, sans-serif`,
                fontSize: `${el.tamano * escala}pt`,
                fontWeight: el.negrita ? 700 : 400,
                fontStyle: el.cursiva ? "italic" : "normal",
                textDecoration: el.subrayado ? "underline" : "none",
                textTransform: el.mayusculas ? "uppercase" : "none",
                letterSpacing: `${el.espaciado || 0}pt`,
                lineHeight: el.interlineado || 1.1,
                color: el.color,
                textAlign: el.alineacion,
                whiteSpace: el.multilinea ? "pre-wrap" : "pre",
                wordBreak: el.multilinea ? "break-word" : "normal",
            }}>
                <span ref={linea}>{contenido}</span>
            </div>
        </div>
    )
}

function Imagen({ el, datos }) {
    const src = rellenar(el.src, datos)
    // Sin enlace, o con un campo sin reemplazar ("Ver nombres de campos" en el editor)
    if (!src || /\{[a-z_]+\}/.test(src)) {
        return (
            <div style={{ position: "absolute", inset: 0, border: "0.3mm dashed #999", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "7pt", color: "#777", textAlign: "center" }}>
                {src === "{imagen_evento}" ? "Imagen del evento" : (src || "Sin imagen")}
            </div>
        )
    }
    return (
        <img src={src} alt="" draggable={false} style={{
            position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: el.ajuste || "contain",
            filter: el.grises ? "grayscale(100%)" : "none", opacity: el.opacidad ?? 1,
        }} />
    )
}

function Linea({ el }) {
    const horizontal = el.orientacion === "h"
    const borde = `${el.grosor}mm ${el.estiloLinea || "solid"} ${el.color}`
    return (
        <div style={{
            position: "absolute",
            ...(horizontal
                ? { left: 0, right: 0, top: "50%", borderTop: borde, transform: "translateY(-50%)" }
                : { top: 0, bottom: 0, left: "50%", borderLeft: borde, transform: "translateX(-50%)" }),
        }} />
    )
}

// En el editor (editor = true) un texto oculto por estar vacio se ve como un recuadro punteado
export function ContenidoElemento({ el, datos, editor }) {
    if (el.tipo === "texto" && el.ocultarVacio && camposVacios(el.texto, datos)) {
        if (!editor) return null
        return (
            <div style={{ position: "absolute", inset: 0, border: "0.3mm dashed #aaa", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "6pt", color: "#999", overflow: "hidden", textAlign: "center" }}>
                {el.texto} (vacío: no se imprime)
            </div>
        )
    }
    if (el.tipo === "texto") return <Girado el={el}><Texto el={el} datos={datos} /></Girado>
    if (el.tipo === "qr") {
        const valor = rellenar(el.valor, datos) || " "
        return (
            <Girado el={el}>
                <QRCodeSVG value={valor} size={256} level={el.nivel || "M"} fgColor={el.color} bgColor={el.fondo || "#ffffff"}
                    style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
            </Girado>
        )
    }
    if (el.tipo === "imagen") return <Girado el={el}><Imagen el={el} datos={datos} /></Girado>
    if (el.tipo === "rect") {
        return <div style={{
            position: "absolute", inset: 0, background: el.fondo || "transparent",
            border: el.grosor > 0 ? `${el.grosor}mm ${el.estiloBorde || "solid"} ${el.borde}` : "none",
            borderRadius: `${el.radio || 0}mm`, boxSizing: "border-box",
        }} />
    }
    if (el.tipo === "linea") return <Linea el={el} />
    return null
}

// Boleto completo, sin interaccion (vista previa e impresion)
export default function BoletoRender({ diseno, datos, style }) {
    return (
        <div style={{
            position: "relative", width: `${diseno.ancho}mm`, height: `${diseno.alto}mm`, overflow: "hidden",
            background: diseno.fondo || "#ffffff", color: "#000", ...style,
        }}>
            {diseno.elementos.filter((el) => el.visible !== false).map((el) => (
                <div key={el.id} style={cajaEstilo(el)}>
                    <ContenidoElemento el={el} datos={datos} />
                </div>
            ))}
        </div>
    )
}
