import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import BoletoRender from "./BoletoRender";
import { distribuir, leerConfigImpresora } from "./configImpresora";

// Imprime boletos con el dialogo del navegador. Las paginas (@page) salen del tamano exacto que
// arma distribuir(): un boleto por pagina (boletera) o varios por hoja A4/Carta, con el giro,
// desplazamiento y escala de la impresora de esta PC (configImpresora.js). Los boletos se montan
// fuera de pantalla (no display:none) para que el texto auto-ajustable se mida bien.

const esperarImagenes = (raiz, maximoMs = 6000) => {
    const pendientes = Array.from(raiz.querySelectorAll("img")).filter((img) => !img.complete)
    if (!pendientes.length) return Promise.resolve()
    const cargas = pendientes.map((img) => new Promise((ok) => {
        img.addEventListener("load", ok, { once: true })
        img.addEventListener("error", ok, { once: true })
    }))
    return Promise.race([Promise.all(cargas), new Promise((ok) => setTimeout(ok, maximoMs))])
}
const siguienteCuadro = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))

// Boleto ya girado/escalado dentro de su lugar en la pagina
export function BoletoEnPagina({ diseno, datos, x, y, boleto, marcas }) {
    const { escala, rotar } = boleto
    return (
        <div style={{
            position: "absolute", left: `${x}mm`, top: `${y}mm`, width: `${boleto.ancho}mm`, height: `${boleto.alto}mm`,
            overflow: "hidden", outline: marcas ? "0.1mm dashed #999" : "none",
        }}>
            <div style={{
                position: "absolute", left: 0, top: 0, transformOrigin: "0 0",
                transform: `${rotar ? `translateX(${diseno.alto * escala}mm) rotate(90deg) ` : ""}scale(${escala})`,
            }}>
                <BoletoRender diseno={diseno} datos={datos} />
            </div>
        </div>
    )
}

export function useImpresionBoletos() {
    const [trabajo, setTrabajo] = useState(null)
    const raiz = useRef(null)
    const fin = useRef(null)

    // boletos: lista de "datos" (datosBoleto en diseno.js). config: la de esta PC si no se pasa.
    const imprimir = useCallback((diseno, boletos, config) => new Promise((ok, falla) => {
        const c = config || leerConfigImpresora()
        const plan = distribuir(diseno, boletos, c)
        if (plan.error) { falla(new Error(plan.error)); return }
        fin.current = ok
        setTrabajo({ diseno, plan, marcas: c.modo === "hoja" && c.marcas })
    }), [])

    useEffect(() => {
        if (!trabajo || !raiz.current) return
        let cancelado = false
        const correr = async () => {
            await esperarImagenes(raiz.current)
            await siguienteCuadro()
            if (cancelado) return
            window.print()
            setTrabajo(null)
            if (fin.current) fin.current()
        }
        correr()
        return () => { cancelado = true }
    }, [trabajo])

    const hoja = trabajo ? createPortal(
        <div id="tkd-impresion" ref={raiz}>
            <style>{`
                @media screen { #tkd-impresion { position: fixed; left: -100000px; top: 0; } }
                @media print {
                    @page { size: ${trabajo.plan.pagina.ancho}mm ${trabajo.plan.pagina.alto}mm; margin: 0; }
                    html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
                    body > *:not(#tkd-impresion) { display: none !important; }
                    #tkd-impresion { position: static; }
                    #tkd-impresion * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
                    .tkd-pagina { break-after: page; page-break-after: always; }
                    .tkd-pagina:last-child { break-after: auto; page-break-after: auto; }
                }
            `}</style>
            {trabajo.plan.paginas.map((pagina, i) => (
                <div className="tkd-pagina" key={i} style={{
                    position: "relative", overflow: "hidden",
                    width: `${trabajo.plan.pagina.ancho}mm`, height: `${trabajo.plan.pagina.alto}mm`,
                }}>
                    {pagina.map((b, j) => (
                        <BoletoEnPagina key={j} diseno={trabajo.diseno} datos={b.datos} x={b.x} y={b.y} boleto={trabajo.plan.boleto} marcas={trabajo.marcas} />
                    ))}
                </div>
            ))}
        </div>,
        document.body
    ) : null

    return { imprimir, hoja, imprimiendo: !!trabajo }
}
