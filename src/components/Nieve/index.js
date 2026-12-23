import { useCallback, useEffect, useRef, useState } from "react"
import { useLocation } from "react-router-dom"
import { nieveEncendida } from "utils/DecoracionQuery"
import "./Nieve.css"

/* Adorno de fiestas: copos de nieve que caen y un muñeco de nieve que explota al tocarlo. Se enciende o apaga desde
   Admin > Decoración de la página. Es solo visual: el lienzo no recibe clics, se pausa con la pestaña oculta, no se
   muestra en el panel ni con "reducir movimiento" y, si algo falla, simplemente no aparece. */

const OCULTAR = [/^\/admin(\/|$)/, /^\/auth(\/|$)/, /^\/encuesta(\/|$)/]
const VUELVE_EN_MS = 12000

const aleatorio = (a, b) => a + Math.random() * (b - a)

const nuevoCopo = (ancho, alto, arriba = false) => {
    const r = aleatorio(1, 3.4)
    return { x: aleatorio(0, ancho), y: arriba ? -r * 2 : aleatorio(0, alto), r, vy: aleatorio(0.35, 0.9) + r * 0.22, fase: aleatorio(0, Math.PI * 2), vaiven: aleatorio(0.4, 1.3) }
}

// Pedazos que salen cuando explota: nieve, un sombrero y una zanahoria
const explosion = (x, y) => {
    const pedazos = []
    for (let i = 0; i < 46; i += 1) {
        const ang = aleatorio(0, Math.PI * 2)
        const v = aleatorio(1.5, 7)
        pedazos.push({ x, y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 2.5, r: aleatorio(1.5, 6), vida: 1, dec: aleatorio(0.008, 0.02), tipo: "nieve" })
    }
    pedazos.push({ x, y: y - 20, vx: aleatorio(-2, 2), vy: -7, r: 22, vida: 1, dec: 0.007, tipo: "texto", texto: "🎩", giro: 0, vgiro: aleatorio(-0.15, 0.15) })
    pedazos.push({ x, y, vx: aleatorio(-4, 4), vy: -6, r: 16, vida: 1, dec: 0.008, tipo: "texto", texto: "🥕", giro: 0, vgiro: aleatorio(-0.3, 0.3) })
    return pedazos
}

const Muneco = () => (
    <svg viewBox="0 0 64 84" aria-hidden="true">
        <circle cx="32" cy="62" r="20" fill="#fff" stroke="#c9d6ee" strokeWidth="1.5" />
        <circle cx="32" cy="36" r="14.5" fill="#fff" stroke="#c9d6ee" strokeWidth="1.5" />
        <circle cx="32" cy="17" r="11" fill="#fff" stroke="#c9d6ee" strokeWidth="1.5" />
        <rect x="22" y="3.5" width="20" height="4" rx="1.5" fill="#2d2f4a" />
        <rect x="26" y="-5" width="12" height="10" rx="1.5" fill="#2d2f4a" />
        <rect x="26" y="-1" width="12" height="2.6" fill="#F39200" />
        <circle cx="28" cy="15.5" r="1.4" fill="#2d2f4a" />
        <circle cx="36" cy="15.5" r="1.4" fill="#2d2f4a" />
        <path d="M32 18.5 L41 21 L32 22.2 Z" fill="#F39200" />
        <path d="M27.5 23.5 Q32 27 36.5 23.5" fill="none" stroke="#2d2f4a" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M21 28 Q32 33 43 28 L43 32 Q32 37 21 32 Z" fill="#e5483f" />
        <circle cx="32" cy="46" r="1.7" fill="#2d2f4a" />
        <circle cx="32" cy="55" r="1.7" fill="#2d2f4a" />
        <circle cx="32" cy="64" r="1.7" fill="#2d2f4a" />
        <path d="M18 38 L6 30 M17 33 L9 34" stroke="#7a5230" strokeWidth="2" strokeLinecap="round" fill="none" />
        <path d="M46 38 L58 30 M47 33 L55 34" stroke="#7a5230" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
)

export default function Nieve() {
    const { pathname } = useLocation()
    const oculto = OCULTAR.some((r) => r.test(pathname))
    const [encendida, setEncendida] = useState(false)
    const [hayMuneco, setHayMuneco] = useState(true)
    const [aplastado, setAplastado] = useState(false)
    const [alturaBanner, setAlturaBanner] = useState(0)
    const lienzo = useRef(null)
    const boton = useRef(null)
    const pedazos = useRef([])
    const volver = useRef(null)

    // Solo se mira una vez si esta encendida (y si la persona pidio "reducir movimiento" no se muestra nada)
    useEffect(() => {
        let vigente = true
        const sinMovimiento = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches
        // /?nieve=1 la muestra al instante (vista previa desde Ajustes > Decoracion), sin esperar al servidor ni a la memoria de la sesion
        const vistaPrevia = new URLSearchParams(window.location.search).get("nieve") === "1"
        if (sinMovimiento) console.info("[Nieve] oculta: este aparato tiene activado reducir movimiento / animaciones")
        else if (vistaPrevia) setEncendida(true)
        else nieveEncendida().then((v) => { if (vigente) setEncendida(!!v) })
        return () => { vigente = false }
    }, [])

    const activa = encendida && !oculto

    // El aviso de cookies queda abajo: el muñeco se sube para no taparlo
    useEffect(() => {
        if (!activa) return undefined
        const medir = () => {
            const el = document.querySelector('[aria-label="Consentimiento de cookies"]')
            const r = el ? el.getBoundingClientRect() : null
            setAlturaBanner(r && r.left < 90 ? Math.ceil(r.height) + 12 : 0) // solo si el aviso llega hasta el muñeco (en celular ocupa todo el ancho)
        }
        medir()
        const t = setInterval(medir, 800)
        return () => clearInterval(t)
    }, [activa])

    useEffect(() => {
        if (!activa) return undefined
        const canvas = lienzo.current
        const ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null
        if (!ctx) return undefined
        let ancho = 0; let alto = 0; let copos = []; let cuadro = 0; let antes = 0; let corriendo = true

        const medir = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
            ancho = window.innerWidth; alto = window.innerHeight
            canvas.width = Math.floor(ancho * dpr); canvas.height = Math.floor(alto * dpr)
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
            const cantidad = Math.max(30, Math.min(110, Math.round(ancho / 14)))
            copos = Array.from({ length: cantidad }, () => nuevoCopo(ancho, alto))
        }

        const pintar = (t) => {
            if (!corriendo) return
            cuadro = requestAnimationFrame(pintar)
            const dt = Math.min(2.5, (t - antes) / 16.7 || 1)
            antes = t
            ctx.clearRect(0, 0, ancho, alto)
            ctx.fillStyle = "rgba(255,255,255,0.92)"
            ctx.strokeStyle = "rgba(130,160,205,0.55)"
            ctx.lineWidth = 0.7
            for (const c of copos) {
                c.y += c.vy * dt
                c.fase += 0.012 * c.vaiven * dt
                c.x += Math.sin(c.fase) * 0.45 * dt
                if (c.y > alto + 6) Object.assign(c, nuevoCopo(ancho, alto, true))
                if (c.x > ancho + 6) c.x = -6
                else if (c.x < -6) c.x = ancho + 6
                ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
            }
            // Pedazos de la explosion
            const vivos = []
            for (const p of pedazos.current) {
                p.vy += 0.22 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vida -= p.dec * dt
                if (p.vida <= 0 || p.y > alto + 40) continue
                ctx.globalAlpha = Math.max(0, Math.min(1, p.vida * 1.4))
                if (p.tipo === "nieve") {
                    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
                } else {
                    p.giro += p.vgiro * dt
                    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.giro); ctx.font = `${p.r}px serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.texto, 0, 0); ctx.restore()
                }
                ctx.globalAlpha = 1
                vivos.push(p)
            }
            pedazos.current = vivos
            ctx.fillStyle = "rgba(255,255,255,0.92)"
        }

        // Con la pestaña oculta no se dibuja (no gasta bateria)
        const alCambiarVisibilidad = () => {
            if (document.hidden) { corriendo = false; cancelAnimationFrame(cuadro) }
            else if (!corriendo) { corriendo = true; antes = performance.now(); cuadro = requestAnimationFrame(pintar) }
        }
        medir()
        cuadro = requestAnimationFrame(pintar)
        window.addEventListener("resize", medir)
        document.addEventListener("visibilitychange", alCambiarVisibilidad)
        return () => {
            corriendo = false
            cancelAnimationFrame(cuadro)
            window.removeEventListener("resize", medir)
            document.removeEventListener("visibilitychange", alCambiarVisibilidad)
        }
    }, [activa])

    useEffect(() => () => clearTimeout(volver.current), [])

    const explotar = useCallback(() => {
        if (aplastado) return
        const r = boton.current ? boton.current.getBoundingClientRect() : null
        const x = r ? r.left + r.width / 2 : 40
        const y = r ? r.top + r.height * 0.55 : window.innerHeight - 40
        setAplastado(true) // primero se aplasta un instante...
        setTimeout(() => {
            // ...y revienta
            pedazos.current = [...pedazos.current, ...explosion(x, y)]
            setHayMuneco(false); setAplastado(false)
            try { if (navigator.vibrate) navigator.vibrate(25) } catch (_e) { /* sin vibracion */ }
            volver.current = setTimeout(() => setHayMuneco(true), VUELVE_EN_MS)
        }, 120)
    }, [aplastado])

    if (!activa) return null
    return (
        <>
            <canvas ref={lienzo} className="nv-lienzo" aria-hidden="true" />
            {hayMuneco ? (
                <button ref={boton} type="button" className={`nv-muneco ${aplastado ? "nv-muneco--aplasta" : ""}`} onPointerDown={explotar}
                    onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); explotar() } }}
                    style={{ bottom: 10 + alturaBanner }} aria-label="Muñeco de nieve: tócalo y explota" title="¡Tócame!">
                    <Muneco />
                </button>
            ) : null}
        </>
    )
}
