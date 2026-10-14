import { useEffect, useRef } from "react";
import { cajaEstilo, ContenidoElemento } from "../BoletoRender";
import { ajustar } from "../diseno";

// Lienzo del editor: el boleto a escala (zoom) con los elementos que se pueden arrastrar y
// redimensionar con el mouse. Las medidas siguen en mm; el zoom solo cambia como se ve.

export const PX_POR_MM = 96 / 25.4
const MINIMO_MM = 1
const ASAS = ["nw", "n", "ne", "e", "se", "s", "sw", "w"]
const CURSOR = { n: "ns-resize", s: "ns-resize", e: "ew-resize", w: "ew-resize", nw: "nwse-resize", se: "nwse-resize", ne: "nesw-resize", sw: "nesw-resize" }
const POSICION_ASA = {
    nw: { left: 0, top: 0 }, n: { left: "50%", top: 0 }, ne: { left: "100%", top: 0 }, e: { left: "100%", top: "50%" },
    se: { left: "100%", top: "100%" }, s: { left: "50%", top: "100%" }, sw: { left: 0, top: "100%" }, w: { left: 0, top: "50%" },
}

// Nueva caja al arrastrar desde un asa (modo = "n", "se", ...) o al mover (modo = "mover")
export function calcularCaja(modo, inicio, dx, dy, paso) {
    if (modo === "mover") return { x: ajustar(inicio.x + dx, paso), y: ajustar(inicio.y + dy, paso) }
    let { x, y, w, h } = inicio
    if (modo.includes("e")) w = Math.max(MINIMO_MM, ajustar(inicio.x + inicio.w + dx, paso) - inicio.x)
    if (modo.includes("s")) h = Math.max(MINIMO_MM, ajustar(inicio.y + inicio.h + dy, paso) - inicio.y)
    if (modo.includes("w")) {
        x = Math.min(ajustar(inicio.x + dx, paso), inicio.x + inicio.w - MINIMO_MM)
        w = inicio.x + inicio.w - x
    }
    if (modo.includes("n")) {
        y = Math.min(ajustar(inicio.y + dy, paso), inicio.y + inicio.h - MINIMO_MM)
        h = inicio.y + inicio.h - y
    }
    const r = (n) => Math.round(n * 100) / 100
    return { x: r(x), y: r(y), w: r(w), h: r(h) }
}

export default function Lienzo({ diseno, datos, zoom, seleccion, onSeleccionar, onInicioCambio, onCambio, grilla, paso, contornos }) {
    const arrastre = useRef(null)
    const actual = useRef({})
    actual.current = { zoom, paso, onInicioCambio, onCambio }

    useEffect(() => {
        const mover = (evt) => {
            const a = arrastre.current
            if (!a) return
            const escala = PX_POR_MM * actual.current.zoom
            const dx = (evt.clientX - a.px) / escala
            const dy = (evt.clientY - a.py) / escala
            if (!a.movido) {
                if (Math.abs(evt.clientX - a.px) < 3 && Math.abs(evt.clientY - a.py) < 3) return
                a.movido = true
                actual.current.onInicioCambio()
            }
            actual.current.onCambio(a.id, calcularCaja(a.modo, a.inicio, dx, dy, actual.current.paso))
        }
        const soltar = () => { arrastre.current = null }
        window.addEventListener("pointermove", mover)
        window.addEventListener("pointerup", soltar)
        window.addEventListener("pointercancel", soltar)
        return () => {
            window.removeEventListener("pointermove", mover)
            window.removeEventListener("pointerup", soltar)
            window.removeEventListener("pointercancel", soltar)
        }
    }, [])

    const iniciar = (evt, el, modo) => {
        if (evt.button !== 0) return
        evt.stopPropagation()
        onSeleccionar(el.id)
        if (el.bloqueado) return
        evt.preventDefault()
        arrastre.current = { modo, id: el.id, px: evt.clientX, py: evt.clientY, inicio: { x: el.x, y: el.y, w: el.w, h: el.h }, movido: false }
    }

    const escala = PX_POR_MM * zoom
    const sel = diseno.elementos.find((el) => el.id === seleccion)

    return (
        <div style={{ position: "relative", width: diseno.ancho * escala, height: diseno.alto * escala, flex: "none", userSelect: "none", touchAction: "none" }}>
            <style>{`.tkd-el:hover { outline: 1px dashed #1976d2; outline-offset: 0; }`}</style>
            <div
                onPointerDown={() => onSeleccionar(null)}
                style={{
                    position: "absolute", left: 0, top: 0, width: `${diseno.ancho}mm`, height: `${diseno.alto}mm`,
                    transform: `scale(${zoom})`, transformOrigin: "0 0", overflow: "hidden", color: "#000",
                    background: diseno.fondo || "#ffffff", boxShadow: "0 1px 6px rgba(0,0,0,.35)",
                }}
            >
                {grilla ? (
                    <div style={{
                        position: "absolute", inset: 0, pointerEvents: "none",
                        backgroundImage: "linear-gradient(to right, rgba(25,118,210,.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(25,118,210,.12) 1px, transparent 1px)",
                        backgroundSize: "5mm 5mm",
                    }} />
                ) : null}
                {diseno.elementos.map((el) => (el.visible === false && el.id !== seleccion ? null : (
                    <div
                        key={el.id}
                        className="tkd-el"
                        onPointerDown={(evt) => iniciar(evt, el, "mover")}
                        style={{
                            ...cajaEstilo(el),
                            cursor: el.bloqueado ? "pointer" : "move",
                            opacity: el.visible === false ? 0.35 : 1,
                            outline: contornos ? "1px dotted rgba(0,0,0,.25)" : undefined,
                        }}
                    >
                        <ContenidoElemento el={el} datos={datos} editor />
                    </div>
                )))}
            </div>

            {sel ? (
                <div style={{
                    position: "absolute", left: sel.x * escala, top: sel.y * escala, width: sel.w * escala, height: sel.h * escala,
                    outline: `2px solid ${sel.bloqueado ? "#ed6c02" : "#1976d2"}`, pointerEvents: "none",
                }}>
                    {sel.bloqueado ? null : ASAS.map((asa) => (
                        <div
                            key={asa}
                            onPointerDown={(evt) => iniciar(evt, sel, asa)}
                            style={{
                                position: "absolute", ...POSICION_ASA[asa], width: 10, height: 10, marginLeft: -5, marginTop: -5,
                                background: "#fff", border: "2px solid #1976d2", borderRadius: 2, cursor: CURSOR[asa], pointerEvents: "auto",
                            }}
                        />
                    ))}
                </div>
            ) : null}
        </div>
    )
}
