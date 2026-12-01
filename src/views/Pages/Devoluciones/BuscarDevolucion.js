import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Paper, TextField, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import DevolucionesCliente from "../Suscriptores/DevolucionesCliente";
import { DevolucionesDeCliente, mensajeDevolucion } from "utils/DevolucionQuery";

/* Buscar las devoluciones de una persona por cedula o RUC, en todos los eventos, y ver su detalle. */
export default function BuscarDevolucion() {
    const navigate = useNavigate()
    const [cedula, setCedula] = useState("")
    const [r, setR] = useState(null) // { cedula, lista, cargando, error }
    const valida = /^[A-Za-z0-9]{5,20}$/.test(cedula.trim())

    const buscar = async (e) => {
        e?.preventDefault()
        const c = cedula.trim()
        if (!valida) return
        setR({ cedula: c, lista: [], cargando: true, error: "" })
        try {
            const d = await DevolucionesDeCliente(c)
            setR({ cedula: c, lista: d.solicitudes || [], cargando: false, error: d.success ? "" : d.message || "No se pudieron consultar las devoluciones." })
        } catch (err) {
            setR({ cedula: c, lista: [], cargando: false, error: mensajeDevolucion(err, "No se pudieron consultar las devoluciones.") })
        }
    }

    return (
        <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
            <Box component="form" onSubmit={buscar} display="flex" gap={1.5} flexWrap="wrap" alignItems="center">
                <TextField size="small" label="Buscar devolución por cédula o RUC" value={cedula} onChange={(e) => setCedula(e.target.value)} inputProps={{ maxLength: 20 }} sx={{ flex: "1 1 260px", maxWidth: 380 }} />
                <Button type="submit" variant="contained" disableElevation startIcon={<SearchIcon />} disabled={!valida || r?.cargando}>Ver devolución</Button>
                {r ? <Button size="small" onClick={() => { setR(null); setCedula("") }}>Limpiar</Button> : null}
            </Box>
            {r ? (
                <Box mt={1}>
                    {!r.cargando && !r.error && r.lista.length ? (
                        <Typography variant="body2" color="text.secondary">
                            <b>{r.lista[0].nombre}</b> · {r.cedula} · {r.lista.length} solicitud{r.lista.length === 1 ? "" : "es"}
                        </Typography>
                    ) : null}
                    <DevolucionesCliente solicitudes={r.lista} cargando={r.cargando} error={r.error} onReintentar={buscar}
                        vacio={`No hay solicitudes de devolución con la cédula ${r.cedula}.`}
                        onGestionar={(s) => navigate(`/admin/Devoluciones/${s.codigoEvento}?buscar=${encodeURIComponent(s.cedula)}`)} />
                </Box>
            ) : null}
        </Paper>
    )
}
