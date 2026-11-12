import { useCallback, useEffect, useState } from "react";
import { Box, Button, CircularProgress, Dialog, IconButton, Tooltip, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DownloadIcon from "@mui/icons-material/Download";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import { guardarBlob } from "utils/DevolucionQuery";

/* Visor dentro de la pagina: muestra PDF e imagenes sin salir de la pantalla. Navega entre los archivos de la lista (flechas del teclado
   o botones), descarga el actual y, en imagenes, acerca con un toque. Word y otros tipos solo se pueden descargar.
   archivos: [{ clave, nombre, tipo, cargar: () => Promise<Blob> }] */

const esPdf = (a, blob) => /pdf/i.test(blob?.type || a.tipo || "") || /\.pdf$/i.test(a.nombre || "")
const esImagen = (a, blob) => /^image\//i.test(blob?.type || a.tipo || "") || /\.(jpe?g|png|webp|gif)$/i.test(a.nombre || "")

export default function VisorArchivo({ archivos, indice, onIndice, onCerrar }) {
    const actual = archivos[indice]
    const [estado, setEstado] = useState("cargando") // cargando | listo | error
    const [blob, setBlob] = useState(null)
    const [url, setUrl] = useState("")
    const [acercado, setAcercado] = useState(false)

    const cargar = useCallback(async () => {
        if (!actual) return
        setEstado("cargando"); setBlob(null); setAcercado(false)
        try { setBlob(await actual.cargar()); setEstado("listo") } catch (_e) { setEstado("error") }
    }, [actual?.clave]) // eslint-disable-line
    useEffect(() => { cargar() }, [cargar])

    // La direccion temporal del archivo se libera al cambiar de archivo o cerrar
    useEffect(() => {
        if (!blob) { setUrl(""); return undefined }
        const u = URL.createObjectURL(blob)
        setUrl(u)
        return () => URL.revokeObjectURL(u)
    }, [blob])

    const ir = useCallback((d) => { const n = indice + d; if (n >= 0 && n < archivos.length) onIndice(n) }, [indice, archivos.length, onIndice])
    useEffect(() => {
        const tecla = (e) => { if (e.key === "ArrowLeft") ir(-1); else if (e.key === "ArrowRight") ir(1) }
        window.addEventListener("keydown", tecla)
        return () => window.removeEventListener("keydown", tecla)
    }, [ir])

    if (!actual) return null
    const pdf = estado === "listo" && esPdf(actual, blob)
    const imagen = estado === "listo" && !pdf && esImagen(actual, blob)

    return (
        <Dialog open onClose={onCerrar} fullWidth maxWidth="lg" PaperProps={{ sx: { height: { xs: "100%", md: "92vh" }, m: { xs: 0, md: 2 }, maxHeight: "none", bgcolor: "#151a22", color: "#fff", borderRadius: { xs: 0, md: 2 } } }} fullScreen={false} aria-label={`Vista de ${actual.nombre}`}>
            <Box display="flex" alignItems="center" gap={1} px={2} py={1} sx={{ borderBottom: "1px solid rgba(255,255,255,0.12)", flex: "none" }}>
                <Box minWidth={0} flexGrow={1}>
                    <Typography variant="subtitle1" fontWeight={600} noWrap title={actual.nombre}>{actual.nombre}</Typography>
                    <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.7)" }}>{archivos.length > 1 ? `Archivo ${indice + 1} de ${archivos.length}` : "1 archivo"}{actual.detalle ? ` · ${actual.detalle}` : ""}</Typography>
                </Box>
                {imagen ? (
                    <Tooltip title={acercado ? "Ajustar a la pantalla" : "Acercar"}>
                        <IconButton color="inherit" onClick={() => setAcercado((v) => !v)} aria-label={acercado ? "Ajustar a la pantalla" : "Acercar"}>{acercado ? <ZoomOutIcon /> : <ZoomInIcon />}</IconButton>
                    </Tooltip>
                ) : null}
                <Tooltip title="Descargar"><span><IconButton color="inherit" disabled={!blob} onClick={() => guardarBlob(blob, actual.nombre)} aria-label="Descargar"><DownloadIcon /></IconButton></span></Tooltip>
                <Tooltip title="Cerrar"><IconButton color="inherit" onClick={onCerrar} aria-label="Cerrar visor"><CloseIcon /></IconButton></Tooltip>
            </Box>

            <Box position="relative" flexGrow={1} minHeight={0} display="flex" alignItems="center" justifyContent="center" sx={{ overflow: acercado ? "auto" : "hidden" }}>
                {estado === "cargando" ? <Box textAlign="center"><CircularProgress color="inherit" size={30} /><Typography variant="body2" sx={{ mt: 1.5, color: "rgba(255,255,255,0.75)" }}>Cargando archivo…</Typography></Box> : null}
                {estado === "error" ? (
                    <Box textAlign="center" px={3}>
                        <Typography>No se pudo abrir el archivo.</Typography>
                        <Button sx={{ mt: 1.5 }} variant="outlined" color="inherit" onClick={cargar}>Reintentar</Button>
                    </Box>
                ) : null}
                {pdf && url ? <iframe title={actual.nombre} src={url} style={{ border: 0, width: "100%", height: "100%", background: "#fff" }} /> : null}
                {imagen && url ? (
                    <img src={url} alt={actual.nombre} onClick={() => setAcercado((v) => !v)}
                        style={acercado ? { width: "auto", maxWidth: "none", minWidth: "160%", cursor: "zoom-out", margin: "auto" } : { maxWidth: "100%", maxHeight: "100%", objectFit: "contain", cursor: "zoom-in" }} />
                ) : null}
                {estado === "listo" && !pdf && !imagen ? (
                    <Box textAlign="center" px={3}>
                        <Typography>Este tipo de archivo no se puede ver aquí.</Typography>
                        <Button sx={{ mt: 1.5 }} variant="contained" startIcon={<DownloadIcon />} onClick={() => guardarBlob(blob, actual.nombre)}>Descargar para abrirlo</Button>
                    </Box>
                ) : null}

                {indice > 0 ? <IconButton onClick={() => ir(-1)} aria-label="Archivo anterior" sx={{ position: "absolute", left: 8, top: "50%", transform: "translateY(-50%)", color: "#fff", bgcolor: "rgba(0,0,0,0.45)", "&:hover": { bgcolor: "rgba(0,0,0,0.7)" } }}><ChevronLeftIcon /></IconButton> : null}
                {indice < archivos.length - 1 ? <IconButton onClick={() => ir(1)} aria-label="Archivo siguiente" sx={{ position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)", color: "#fff", bgcolor: "rgba(0,0,0,0.45)", "&:hover": { bgcolor: "rgba(0,0,0,0.7)" } }}><ChevronRightIcon /></IconButton> : null}
            </Box>
        </Dialog>
    )
}
