import { useEffect, useRef, useState } from "react";
import { Box, Button, IconButton, Popover, Tooltip } from "@mui/material";

/* Editor de texto del correo: negrita, cursiva, subrayado, color, tamaño, alineacion, listas, enlaces y emojis.
   Sin librerias: un div editable. El HTML sale limpio (plantilla.limpiarCuerpo lo vuelve a revisar al armar el correo). */

const EMOJIS = ["🎟️", "🔥", "🎉", "🎤", "🎶", "🎸", "🥳", "✨", "⭐", "💥", "🚨", "📢", "📍", "📅", "🕗", "💳", "✅", "❗", "👉", "👇", "👏", "🙌", "😍", "😎", "🤩", "❤️", "💜", "🩸", "👹", "🏟️", "🎁", "🚀", "💰", "🆓", "⏰", "🙏", "😊", "👋", "🤝", "🎊"]
const COLORES = ["#000000", "#333333", "#c62828", "#e65100", "#f9a825", "#2e7d32", "#1565c0", "#6a1b9a", "#ffffff"]

export default function EditorTexto({ valor, onCambio, version }) {
    const ref = useRef(null)
    const rango = useRef(null)
    const [emojis, setEmojis] = useState(null)
    const [colores, setColores] = useState(null)

    // El contenido se pone al montar y cuando el padre lo reemplaza (version), no en cada tecla: asi no salta el cursor
    useEffect(() => { if (ref.current) ref.current.innerHTML = valor || "" }, [version]) // eslint-disable-line

    const emitir = () => onCambio(ref.current ? ref.current.innerHTML : "")
    const guardarRango = () => {
        const s = window.getSelection()
        if (s && s.rangeCount && ref.current && ref.current.contains(s.anchorNode)) rango.current = s.getRangeAt(0).cloneRange()
    }
    const restaurar = () => {
        ref.current && ref.current.focus()
        const s = window.getSelection()
        if (rango.current && s) { s.removeAllRanges(); s.addRange(rango.current) }
    }
    const comando = (cmd, arg) => { restaurar(); document.execCommand(cmd, false, arg); guardarRango(); emitir() }
    const enlace = () => {
        restaurar()
        const url = window.prompt("Dirección del enlace (https://…)", "https://")
        if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) comando("createLink", url.trim())
    }
    const insertarEmoji = (e) => { comando("insertText", e) }
    const tamanos = [["Pequeño", "2"], ["Normal", "3"], ["Grande", "5"], ["Muy grande", "6"]]

    const B = ({ t, onClick, children }) => (
        <Tooltip title={t}><Button size="small" sx={{ minWidth: 34, px: 0.5 }} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>{children}</Button></Tooltip>
    )

    return (
        <Box sx={{ border: "1px solid", borderColor: "divider", borderRadius: 1, overflow: "hidden" }}>
            <Box display="flex" flexWrap="wrap" alignItems="center" gap={0.25} sx={{ p: 0.5, bgcolor: "action.hover", borderBottom: "1px solid", borderColor: "divider" }}>
                <B t="Negrita" onClick={() => comando("bold")}><b>N</b></B>
                <B t="Cursiva" onClick={() => comando("italic")}><i>C</i></B>
                <B t="Subrayado" onClick={() => comando("underline")}><u>S</u></B>
                <B t="Color del texto" onClick={(e) => { guardarRango(); setColores(e.currentTarget) }}><span style={{ borderBottom: "3px solid #c62828" }}>A</span></B>
                <select aria-label="Tamaño" defaultValue="" onMouseDown={guardarRango} onChange={(e) => { if (e.target.value) comando("fontSize", e.target.value); e.target.value = "" }} style={{ height: 30, fontSize: 13 }}>
                    <option value="">Tamaño</option>
                    {tamanos.map(([n, v]) => <option key={v} value={v}>{n}</option>)}
                </select>
                <B t="Alinear a la izquierda" onClick={() => comando("justifyLeft")}>⯇</B>
                <B t="Centrar" onClick={() => comando("justifyCenter")}>≡</B>
                <B t="Lista con viñetas" onClick={() => comando("insertUnorderedList")}>• Lista</B>
                <B t="Enlace" onClick={enlace}>🔗</B>
                <B t="Quitar enlace" onClick={() => comando("unlink")}>⛓️‍💥</B>
                <B t="Emojis" onClick={(e) => { guardarRango(); setEmojis(e.currentTarget) }}>😀</B>
                <B t="Quitar formato" onClick={() => comando("removeFormat")}>Tx</B>
                <Box flexGrow={1} />
                <Tooltip title="Se reemplaza por el nombre de cada persona"><Button size="small" onMouseDown={(e) => e.preventDefault()} onClick={() => insertarEmoji("{{nombre}}")}>{"{{nombre}}"}</Button></Tooltip>
            </Box>
            <div ref={ref} contentEditable suppressContentEditableWarning onInput={emitir} onKeyUp={guardarRango} onMouseUp={guardarRango} onBlur={guardarRango}
                style={{ minHeight: 220, padding: 14, outline: "none", fontSize: 16, lineHeight: 1.6, background: "#fff", color: "#333" }} />
            <Popover open={!!emojis} anchorEl={emojis} onClose={() => setEmojis(null)}>
                <Box display="grid" gridTemplateColumns="repeat(8, 1fr)" p={1} maxWidth={320}>
                    {EMOJIS.map((e) => <IconButton key={e} size="small" onClick={() => { insertarEmoji(e); setEmojis(null) }}><span style={{ fontSize: 20 }}>{e}</span></IconButton>)}
                </Box>
                <Box px={1.5} pb={1} fontSize={12} color="text.secondary">También puedes pegar cualquier emoji con el teclado (Windows: tecla Windows + punto).</Box>
            </Popover>
            <Popover open={!!colores} anchorEl={colores} onClose={() => setColores(null)}>
                <Box display="flex" gap={0.75} p={1.25} alignItems="center">
                    {COLORES.map((c) => <button key={c} type="button" aria-label={c} onClick={() => { comando("foreColor", c); setColores(null) }} style={{ width: 26, height: 26, background: c, border: "1px solid #bbb", borderRadius: 4, cursor: "pointer" }} />)}
                    <input type="color" aria-label="Otro color" onChange={(e) => { comando("foreColor", e.target.value) }} style={{ width: 30, height: 30, padding: 0, border: 0, background: "none" }} />
                </Box>
            </Popover>
        </Box>
    )
}
