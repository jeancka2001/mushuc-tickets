import { useEffect, useRef, useState } from "react";
import {
    Box, Button, Checkbox, Divider, FormControlLabel, IconButton, MenuItem, Slider, TextField, ToggleButton,
    ToggleButtonGroup, Tooltip, Typography,
} from "@mui/material";
import FormatBoldIcon from "@mui/icons-material/FormatBold";
import FormatItalicIcon from "@mui/icons-material/FormatItalic";
import FormatUnderlinedIcon from "@mui/icons-material/FormatUnderlined";
import FormatAlignLeftIcon from "@mui/icons-material/FormatAlignLeft";
import FormatAlignCenterIcon from "@mui/icons-material/FormatAlignCenter";
import FormatAlignRightIcon from "@mui/icons-material/FormatAlignRight";
import VerticalAlignTopIcon from "@mui/icons-material/VerticalAlignTop";
import VerticalAlignCenterIcon from "@mui/icons-material/VerticalAlignCenter";
import VerticalAlignBottomIcon from "@mui/icons-material/VerticalAlignBottom";
import RotateRightIcon from "@mui/icons-material/RotateRight";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteIcon from "@mui/icons-material/Delete";
import FlipToFrontIcon from "@mui/icons-material/FlipToFront";
import FlipToBackIcon from "@mui/icons-material/FlipToBack";
import AlignHorizontalCenterIcon from "@mui/icons-material/AlignHorizontalCenter";
import AlignVerticalCenterIcon from "@mui/icons-material/AlignVerticalCenter";
import UploadIcon from "@mui/icons-material/Upload";
import { Obtenerlinkimagen } from "utils/Querypanel";
import { CAMPOS, FUENTES } from "../diseno";

// Numero que se puede borrar y reescribir sin que salte al valor anterior mientras se escribe
export function Num({ label, value, onChange, step = 0.5, min, max, width = 84, sufijo }) {
    const [texto, setTexto] = useState(String(value))
    const [foco, setFoco] = useState(false)
    useEffect(() => { if (!foco) setTexto(String(value)) }, [value, foco])
    return (
        <TextField
            size="small" type="number" label={label} value={texto} sx={{ width }}
            InputProps={sufijo ? { endAdornment: <Typography variant="caption" color="text.secondary">{sufijo}</Typography> } : undefined}
            inputProps={{ step, min, max }}
            onFocus={() => setFoco(true)}
            onBlur={() => setFoco(false)}
            onChange={(e) => {
                setTexto(e.target.value)
                // Fuera de rango no se aplica (al escribir "170" pasa por "1" y "17")
                const n = parseFloat(e.target.value)
                if (!Number.isFinite(n) || (min !== undefined && n < min) || (max !== undefined && n > max)) return
                onChange(n)
            }}
        />
    )
}

function Color({ label, value, onChange, permiteVacio }) {
    return (
        <Box display="flex" alignItems="center" gap={0.5}>
            <Typography variant="caption" sx={{ minWidth: 52 }}>{label}</Typography>
            <input type="color" value={value || "#ffffff"} onChange={(e) => onChange(e.target.value)}
                style={{ width: 34, height: 26, padding: 0, border: "1px solid #ccc", borderRadius: 4, background: "none", opacity: value ? 1 : 0.4 }} />
            {permiteVacio ? (
                <FormControlLabel sx={{ ml: 0 }} control={<Checkbox size="small" checked={!value} onChange={(e) => onChange(e.target.checked ? "" : "#ffffff")} />}
                    label={<Typography variant="caption">Transparente</Typography>} />
            ) : null}
        </Box>
    )
}

// Texto con plantilla + selector para insertar {campo} donde esta el cursor
function TextoConCampos({ label, value, onChange, multiline }) {
    const entrada = useRef(null)
    const insertar = (clave) => {
        const campo = `{${clave}}`
        const input = entrada.current
        const actual = String(value || "")
        if (!input || input.selectionStart === undefined || input.selectionStart === null) { onChange(actual + campo); return }
        const inicio = input.selectionStart
        const fin = input.selectionEnd
        onChange(actual.slice(0, inicio) + campo + actual.slice(fin))
        requestAnimationFrame(() => { input.focus(); input.setSelectionRange(inicio + campo.length, inicio + campo.length) })
    }
    return (
        <>
            <TextField size="small" fullWidth label={label} value={value || ""} multiline={multiline} minRows={multiline ? 2 : undefined}
                inputRef={entrada} onChange={(e) => onChange(e.target.value)} />
            <TextField size="small" select fullWidth label="Insertar campo" value="" onChange={(e) => insertar(e.target.value)}>
                {CAMPOS.map((c) => <MenuItem key={c.clave} value={c.clave}>{c.texto} <Typography component="span" variant="caption" color="text.secondary" ml={1}>{`{${c.clave}}`}</Typography></MenuItem>)}
            </TextField>
        </>
    )
}

function SubirImagen({ onUrl, notificar }) {
    const [subiendo, setSubiendo] = useState(false)
    const elegir = async (e) => {
        const archivo = e.target.files && e.target.files[0]
        e.target.value = ""
        if (!archivo) return
        setSubiendo(true)
        const url = await Obtenerlinkimagen(archivo)
        setSubiendo(false)
        if (url) onUrl(url)
        else notificar("No se pudo subir la imagen. Intenta de nuevo o pega un enlace.", "error")
    }
    return (
        <Button size="small" variant="outlined" component="label" startIcon={<UploadIcon />} disabled={subiendo}>
            {subiendo ? "Subiendo..." : "Subir imagen"}
            <input hidden type="file" accept="image/*" onChange={elegir} />
        </Button>
    )
}

const Fila = ({ children }) => <Box display="flex" gap={1} flexWrap="wrap" alignItems="center">{children}</Box>

export default function Propiedades({ el, diseno, cambiar, acciones, notificar }) {
    if (!el) {
        return (
            <Typography variant="body2" color="text.secondary">
                Selecciona un elemento del boleto para editarlo. Arrástralo para moverlo y usa los cuadritos de las esquinas para cambiar su tamaño.
            </Typography>
        )
    }
    // grupo: los cambios seguidos de la misma propiedad cuentan como un solo paso de "deshacer"
    const set = (clave) => (valor) => cambiar({ [clave]: valor }, `${el.id}:${clave}`)
    const conmutar = (clave) => (e) => cambiar({ [clave]: e.target.checked })
    const formato = ["negrita", "cursiva", "subrayado"].filter((k) => el[k])

    return (
        <Box display="flex" flexDirection="column" gap={1.5}>
            <TextField size="small" label="Nombre de la capa" value={el.nombre || ""} onChange={(e) => set("nombre")(e.target.value)} placeholder="(opcional)" />

            <Fila>
                <Num label="X" sufijo="mm" value={el.x} onChange={set("x")} />
                <Num label="Y" sufijo="mm" value={el.y} onChange={set("y")} />
                <Num label="Ancho" sufijo="mm" value={el.w} min={1} onChange={set("w")} />
                <Num label="Alto" sufijo="mm" value={el.h} min={1} onChange={set("h")} />
            </Fila>
            <Box display="flex" gap={0.5} flexWrap="wrap">
                <Tooltip title="Girar 90° (Ctrl+R)"><IconButton size="small" onClick={acciones.rotar}><RotateRightIcon fontSize="small" /></IconButton></Tooltip>
                <Tooltip title="Centrar horizontal en el boleto"><IconButton size="small" onClick={() => cambiar({ x: Math.round((diseno.ancho - el.w) / 2 * 100) / 100 })}><AlignHorizontalCenterIcon fontSize="small" /></IconButton></Tooltip>
                <Tooltip title="Centrar vertical en el boleto"><IconButton size="small" onClick={() => cambiar({ y: Math.round((diseno.alto - el.h) / 2 * 100) / 100 })}><AlignVerticalCenterIcon fontSize="small" /></IconButton></Tooltip>
                <Tooltip title="Traer al frente"><IconButton size="small" onClick={() => acciones.ordenar("frente")}><FlipToFrontIcon fontSize="small" /></IconButton></Tooltip>
                <Tooltip title="Enviar atrás"><IconButton size="small" onClick={() => acciones.ordenar("fondo")}><FlipToBackIcon fontSize="small" /></IconButton></Tooltip>
                <Tooltip title="Duplicar (Ctrl+D)"><IconButton size="small" onClick={acciones.duplicar}><ContentCopyIcon fontSize="small" /></IconButton></Tooltip>
                <Tooltip title="Eliminar (Supr)"><IconButton size="small" color="error" onClick={acciones.eliminar}><DeleteIcon fontSize="small" /></IconButton></Tooltip>
            </Box>
            <Fila>
                <FormControlLabel control={<Checkbox size="small" checked={el.visible !== false} onChange={conmutar("visible")} />} label="Visible" />
                <FormControlLabel control={<Checkbox size="small" checked={!!el.bloqueado} onChange={conmutar("bloqueado")} />} label="Bloqueado" />
            </Fila>
            <Divider />

            {el.tipo === "texto" ? (
                <>
                    <TextoConCampos label="Texto" value={el.texto} onChange={set("texto")} multiline />
                    <Fila>
                        <TextField size="small" select label="Fuente" value={el.fuente} onChange={(e) => set("fuente")(e.target.value)} sx={{ minWidth: 150 }}>
                            {FUENTES.map((f) => <MenuItem key={f} value={f} sx={{ fontFamily: f }}>{f}</MenuItem>)}
                        </TextField>
                        <Num label="Tamaño" sufijo="pt" step={0.5} min={2} max={200} value={el.tamano} onChange={set("tamano")} width={96} />
                    </Fila>
                    <Fila>
                        <ToggleButtonGroup size="small" value={formato}
                            onChange={(_e, v) => cambiar({ negrita: v.includes("negrita"), cursiva: v.includes("cursiva"), subrayado: v.includes("subrayado") })}>
                            <ToggleButton value="negrita"><FormatBoldIcon fontSize="small" /></ToggleButton>
                            <ToggleButton value="cursiva"><FormatItalicIcon fontSize="small" /></ToggleButton>
                            <ToggleButton value="subrayado"><FormatUnderlinedIcon fontSize="small" /></ToggleButton>
                        </ToggleButtonGroup>
                        <ToggleButtonGroup size="small" exclusive value={el.alineacion} onChange={(_e, v) => v && cambiar({ alineacion: v })}>
                            <ToggleButton value="left"><FormatAlignLeftIcon fontSize="small" /></ToggleButton>
                            <ToggleButton value="center"><FormatAlignCenterIcon fontSize="small" /></ToggleButton>
                            <ToggleButton value="right"><FormatAlignRightIcon fontSize="small" /></ToggleButton>
                        </ToggleButtonGroup>
                        <ToggleButtonGroup size="small" exclusive value={el.vertical} onChange={(_e, v) => v && cambiar({ vertical: v })}>
                            <ToggleButton value="top"><VerticalAlignTopIcon fontSize="small" /></ToggleButton>
                            <ToggleButton value="middle"><VerticalAlignCenterIcon fontSize="small" /></ToggleButton>
                            <ToggleButton value="bottom"><VerticalAlignBottomIcon fontSize="small" /></ToggleButton>
                        </ToggleButtonGroup>
                    </Fila>
                    <Color label="Color" value={el.color} onChange={set("color")} />
                    <Color label="Fondo" value={el.fondo} onChange={set("fondo")} permiteVacio />
                    <Color label="Borde" value={el.borde} onChange={set("borde")} />
                    <Fila>
                        <Num label="Grosor borde" sufijo="mm" step={0.1} min={0} value={el.grosorBorde || 0} onChange={set("grosorBorde")} width={112} />
                        <Num label="Esquinas" sufijo="mm" step={0.5} min={0} value={el.radio || 0} onChange={set("radio")} width={96} />
                    </Fila>
                    <Fila>
                        <Num label="Espaciado" sufijo="pt" step={0.1} value={el.espaciado || 0} onChange={set("espaciado")} width={104} />
                        <Num label="Interlineado" step={0.05} min={0.5} max={4} value={el.interlineado || 1.1} onChange={set("interlineado")} width={104} />
                    </Fila>
                    <Box display="flex" flexDirection="column">
                        <FormControlLabel control={<Checkbox size="small" checked={!!el.mayusculas} onChange={conmutar("mayusculas")} />} label="MAYÚSCULAS" />
                        <FormControlLabel control={<Checkbox size="small" checked={!!el.multilinea} onChange={conmutar("multilinea")} />} label="Varias líneas (salto automático)" />
                        <FormControlLabel control={<Checkbox size="small" checked={!!el.ajustar} onChange={conmutar("ajustar")} />} label="Achicar si no entra" />
                        <FormControlLabel control={<Checkbox size="small" checked={!!el.ocultarVacio} onChange={conmutar("ocultarVacio")} />}
                            label="No imprimir si sus campos vienen vacíos (ej. {reservada} en un boleto normal)" />
                    </Box>
                </>
            ) : null}

            {el.tipo === "qr" ? (
                <>
                    <TextoConCampos label="Contenido del QR" value={el.valor} onChange={set("valor")} />
                    <Typography variant="caption" color="text.secondary">Por defecto {"{codigo}"}: el mismo código que valida la app de la puerta.</Typography>
                    <Color label="Color" value={el.color} onChange={set("color")} />
                    <Color label="Fondo" value={el.fondo} onChange={set("fondo")} />
                    <TextField size="small" select label="Corrección de errores" value={el.nivel || "M"} onChange={(e) => set("nivel")(e.target.value)}>
                        <MenuItem value="L">Baja (L)</MenuItem>
                        <MenuItem value="M">Media (M)</MenuItem>
                        <MenuItem value="Q">Alta (Q)</MenuItem>
                        <MenuItem value="H">Máxima (H)</MenuItem>
                    </TextField>
                </>
            ) : null}

            {el.tipo === "imagen" ? (
                <>
                    <TextField size="small" label="Enlace de la imagen" value={el.src || ""} onChange={(e) => set("src")(e.target.value)} />
                    <Fila>
                        <SubirImagen onUrl={(url) => cambiar({ src: url })} notificar={notificar} />
                        <Button size="small" onClick={() => cambiar({ src: "{imagen_evento}" })}>Usar imagen del evento</Button>
                    </Fila>
                    <TextField size="small" select label="Ajuste" value={el.ajuste || "contain"} onChange={(e) => set("ajuste")(e.target.value)}>
                        <MenuItem value="contain">Completa (sin recortar)</MenuItem>
                        <MenuItem value="cover">Rellenar (recorta lo que sobra)</MenuItem>
                        <MenuItem value="fill">Estirar</MenuItem>
                    </TextField>
                    <FormControlLabel control={<Checkbox size="small" checked={!!el.grises} onChange={conmutar("grises")} />} label="Blanco y negro" />
                    <Box px={1}>
                        <Typography variant="caption">Opacidad</Typography>
                        <Slider size="small" min={0.1} max={1} step={0.05} value={el.opacidad ?? 1} onChange={(_e, v) => set("opacidad")(v)} />
                    </Box>
                </>
            ) : null}

            {el.tipo === "rect" ? (
                <>
                    <Color label="Relleno" value={el.fondo} onChange={set("fondo")} permiteVacio />
                    <Color label="Borde" value={el.borde} onChange={set("borde")} />
                    <Fila>
                        <Num label="Grosor" sufijo="mm" step={0.1} min={0} value={el.grosor} onChange={set("grosor")} width={96} />
                        <Num label="Esquinas" sufijo="mm" step={0.5} min={0} value={el.radio || 0} onChange={set("radio")} width={96} />
                    </Fila>
                    <TextField size="small" select label="Borde" value={el.estiloBorde || "solid"} onChange={(e) => set("estiloBorde")(e.target.value)}>
                        <MenuItem value="solid">Continuo</MenuItem>
                        <MenuItem value="dashed">Guiones</MenuItem>
                        <MenuItem value="dotted">Puntos</MenuItem>
                    </TextField>
                </>
            ) : null}

            {el.tipo === "linea" ? (
                <>
                    <ToggleButtonGroup size="small" exclusive value={el.orientacion}
                        onChange={(_e, v) => v && v !== el.orientacion && cambiar({ orientacion: v, w: el.h, h: el.w })}>
                        <ToggleButton value="v">Vertical</ToggleButton>
                        <ToggleButton value="h">Horizontal</ToggleButton>
                    </ToggleButtonGroup>
                    <Color label="Color" value={el.color} onChange={set("color")} />
                    <Num label="Grosor" sufijo="mm" step={0.1} min={0.1} value={el.grosor} onChange={set("grosor")} width={96} />
                    <TextField size="small" select label="Estilo" value={el.estiloLinea || "dashed"} onChange={(e) => set("estiloLinea")(e.target.value)}>
                        <MenuItem value="dashed">Guiones (corte)</MenuItem>
                        <MenuItem value="dotted">Puntos</MenuItem>
                        <MenuItem value="solid">Continua</MenuItem>
                    </TextField>
                </>
            ) : null}
        </Box>
    )
}
