import { useEffect, useState } from "react";
import { Alert, Box, CircularProgress, Snackbar, Tab, Tabs, Typography } from "@mui/material";
import { puedoVer } from "utils/permisosPaginas";
import { CorreosInicio, mensajeCorreos } from "utils/CorreosQuery";
import Redactar from "./Redactar";
import Historial from "./Historial";

// Admin > Correos masivos: redactar y enviar correos a clientes de eventos (compraron / no compraron) o a una lista, y ver lo enviado.
export default function CorreosMasivos() {
    const permitido = puedoVer("correos")
    const [pestana, setPestana] = useState("redactar")
    const [inicio, setInicio] = useState(null)
    const [error, setError] = useState("")
    const [aviso, setAviso] = useState(null)
    const [abrirId, setAbrirId] = useState(null)

    useEffect(() => {
        if (!permitido) return
        CorreosInicio().then(setInicio).catch((e) => setError(mensajeCorreos(e, "No se pudo cargar. ¿Está desplegado el servidor y corrida la migración?")))
    }, [permitido])

    if (!permitido) return <div className="content"><Alert severity="warning">Tu usuario no tiene acceso a Correos masivos. Pídele al administrador que lo active en Ajustes → Permisos de páginas.</Alert></div>
    const notificar = (mensaje, severidad = "info") => setAviso({ mensaje, severidad })

    return (
        <div className="content">
            <Box maxWidth={1280} mx="auto">
                <Typography variant="h5" fontWeight={700}>Correos masivos</Typography>
                <Typography variant="body2" color="text.secondary" mb={2}>Envía un aviso a los clientes de un evento, a todos, o a una lista de correos. Cada persona recibe su propio correo.</Typography>
                {error ? <Alert severity="error">{error}</Alert> : !inicio ? <CircularProgress size={24} /> : (
                    <>
                        <Tabs value={pestana} onChange={(_e, v) => setPestana(v)} sx={{ mb: 2 }}>
                            <Tab value="redactar" label="Nuevo correo" />
                            <Tab value="enviados" label="Enviados" />
                        </Tabs>
                        <Box display={pestana === "redactar" ? "block" : "none"}>
                            <Redactar inicio={inicio} notificar={notificar} onEnviado={(id) => { setAbrirId(id); setPestana("enviados") }} />
                        </Box>
                        {pestana === "enviados" ? <Historial notificar={notificar} abrirId={abrirId} onAbierto={() => setAbrirId(null)} /> : null}
                    </>
                )}
            </Box>
            <Snackbar open={!!aviso} autoHideDuration={5000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }}>
                {aviso ? <Alert severity={aviso.severidad} onClose={() => setAviso(null)} variant="filled">{aviso.mensaje}</Alert> : <span />}
            </Snackbar>
        </div>
    )
}
