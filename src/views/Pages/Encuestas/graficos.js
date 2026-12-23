import { useState } from "react";
import { Box, Typography } from "@mui/material";

/* Graficos de las estadisticas, dibujados con SVG / CSS (sin librerias). Los colores se imprimen igual en PDF. */

export const PALETA = ["#4f46e5", "#f98017", "#10b981", "#e11d74", "#0ea5e9", "#a855f7", "#eab308", "#14b8a6", "#ef4444", "#64748b"]
export const colorDe = (i) => PALETA[i % PALETA.length]
const exacto = { WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }
export const fmtPct = (n) => `${Number(n || 0).toLocaleString("es-EC", { maximumFractionDigits: 1 })}%`

// Barras horizontales: una por opcion, con cantidad y porcentaje
export function BarrasH({ datos }) {
    const max = Math.max(1, ...datos.map((d) => d.n))
    return (
        <Box display="grid" gap={1.25}>
            {datos.map((d, i) => (
                <Box key={`${d.etiqueta}-${i}`}>
                    <Box display="flex" justifyContent="space-between" gap={2} mb={0.25}>
                        <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>{d.etiqueta}</Typography>
                        <Typography variant="body2" fontWeight={700} sx={{ whiteSpace: "nowrap" }}>{d.n} · {fmtPct(d.pct)}</Typography>
                    </Box>
                    <Box sx={{ height: 14, borderRadius: 7, bgcolor: "action.hover", overflow: "hidden", ...exacto }}>
                        <Box sx={{ height: "100%", width: `${(d.n / max) * 100}%`, minWidth: d.n ? 4 : 0, borderRadius: 7, bgcolor: d.color || colorDe(i), transition: "width .4s", ...exacto }} />
                    </Box>
                </Box>
            ))}
        </Box>
    )
}

// Pastel / dona con leyenda. Los porcentajes se calculan sobre la suma de lo que se muestra.
export function Dona({ datos, tam = 190, centro }) {
    const [sel, setSel] = useState(null)
    const total = datos.reduce((t, d) => t + d.n, 0)
    const r = 70; const c = 2 * Math.PI * r
    let acum = 0
    return (
        <Box display="flex" gap={3} alignItems="center" flexWrap="wrap" justifyContent="center">
            <Box sx={{ position: "relative", width: tam, height: tam, flex: "none" }}>
                <svg viewBox="0 0 200 200" width={tam} height={tam} role="img" aria-label="Gráfico de pastel">
                    <circle cx="100" cy="100" r={r} fill="none" stroke="#e5e7eb" strokeWidth="38" />
                    {total > 0 && datos.map((d, i) => {
                        const largo = (d.n / total) * c
                        const el = d.n > 0 ? (
                            <circle key={`${d.etiqueta}-${i}`} cx="100" cy="100" r={r} fill="none" stroke={d.color || colorDe(i)} strokeWidth={sel === i ? 44 : 38}
                                strokeDasharray={`${largo} ${c - largo}`} strokeDashoffset={-acum} transform="rotate(-90 100 100)"
                                onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)} style={{ transition: "stroke-width .15s", ...exacto }}>
                                <title>{d.etiqueta}: {d.n} ({fmtPct(d.pct)})</title>
                            </circle>
                        ) : null
                        acum += largo
                        return el
                    })}
                </svg>
                <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center", pointerEvents: "none" }}>
                    <Box>
                        <Typography variant="h5" fontWeight={800} sx={{ lineHeight: 1.1 }}>{sel !== null ? fmtPct(datos[sel].pct) : (centro ?? total)}</Typography>
                        <Typography variant="caption" color="text.secondary">{sel !== null ? datos[sel].etiqueta.slice(0, 18) : "respuestas"}</Typography>
                    </Box>
                </Box>
            </Box>
            <Box display="grid" gap={0.75} sx={{ minWidth: 160, flex: "1 1 180px" }}>
                {datos.map((d, i) => (
                    <Box key={`${d.etiqueta}-${i}`} display="flex" alignItems="center" gap={1} onMouseEnter={() => setSel(i)} onMouseLeave={() => setSel(null)}>
                        <Box sx={{ width: 12, height: 12, borderRadius: "3px", bgcolor: d.color || colorDe(i), flex: "none", ...exacto }} />
                        <Typography variant="body2" sx={{ flex: 1, overflowWrap: "anywhere" }}>{d.etiqueta}</Typography>
                        <Typography variant="body2" fontWeight={700} sx={{ whiteSpace: "nowrap" }}>{d.n} · {fmtPct(d.pct)}</Typography>
                    </Box>
                ))}
            </Box>
        </Box>
    )
}

// Columnas verticales (escala 1-5, 0-10...)
export function Columnas({ datos }) {
    const max = Math.max(1, ...datos.map((d) => d.n))
    return (
        <Box display="flex" alignItems="flex-end" gap={{ xs: 0.75, sm: 1.5 }} sx={{ height: 170 }}>
            {datos.map((d, i) => (
                <Box key={d.etiqueta} sx={{ flex: 1, minWidth: 0, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center" }}>
                    <Typography variant="caption" fontWeight={700}>{d.n}</Typography>
                    <Box title={`${d.etiqueta}: ${d.n} (${fmtPct(d.pct)})`} sx={{ width: "100%", maxWidth: 46, height: `${Math.max(d.n ? 3 : 0, (d.n / max) * 100)}%`, borderRadius: "8px 8px 0 0", bgcolor: d.color || colorDe(0), transition: "height .4s", ...exacto }} />
                    <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>{d.etiqueta}</Typography>
                </Box>
            ))}
        </Box>
    )
}

// Respuestas por dia (area + linea)
export function Linea({ puntos }) {
    if (!puntos.length) return <Typography variant="body2" color="text.secondary">Todavía no hay respuestas en estas fechas.</Typography>
    const W = 600; const H = 140; const m = { l: 28, r: 8, t: 10, b: 22 }
    const max = Math.max(1, ...puntos.map((p) => p.n))
    const x = (i) => m.l + (puntos.length === 1 ? (W - m.l - m.r) / 2 : (i / (puntos.length - 1)) * (W - m.l - m.r))
    const y = (n) => m.t + (1 - n / max) * (H - m.t - m.b)
    const linea = puntos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.n).toFixed(1)}`).join(" ")
    const area = `${linea} L${x(puntos.length - 1).toFixed(1)} ${H - m.b} L${x(0).toFixed(1)} ${H - m.b} Z`
    const corto = (d) => d.slice(5).split("-").reverse().join("/")
    const saltos = Math.max(1, Math.ceil(puntos.length / 8))
    return (
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Respuestas por día" style={{ display: "block", maxHeight: 190 }}>
            {[0, 0.5, 1].map((f) => <g key={f}><line x1={m.l} x2={W - m.r} y1={y(max * f)} y2={y(max * f)} stroke="#e5e7eb" /><text x={m.l - 4} y={y(max * f) + 4} textAnchor="end" fontSize="10" fill="#6b7280">{Math.round(max * f)}</text></g>)}
            <path d={area} fill="#4f46e5" opacity="0.14" style={exacto} />
            <path d={linea} fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinejoin="round" style={exacto} />
            {puntos.map((p, i) => (
                <g key={p.dia}>
                    <circle cx={x(i)} cy={y(p.n)} r="3.5" fill="#4f46e5" style={exacto}><title>{p.dia}: {p.n} respuesta(s)</title></circle>
                    {i % saltos === 0 ? <text x={x(i)} y={H - 6} textAnchor="middle" fontSize="10" fill="#6b7280">{corto(p.dia)}</text> : null}
                </g>
            ))}
        </svg>
    )
}
