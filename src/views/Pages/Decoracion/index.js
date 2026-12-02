import { useEffect, useState } from "react";
import { Alert, Box, Button, Card, CardContent, FormControlLabel, Switch, Typography } from "@mui/material";
import { puedoVer } from "utils/permisosPaginas";
import { guardarNieve, nieveEncendida } from "utils/DecoracionQuery";

/* Ajustes > Decoración de la página: enciende o apaga la nieve y el muñeco de la página pública. Es solo visual. */
export default function Decoracion() {
    const [nieve, setNieve] = useState(null) // null = cargando
    const [guardando, setGuardando] = useState(false)
    const [mensaje, setMensaje] = useState(null)

    useEffect(() => { nieveEncendida({ sinCache: true }).then(setNieve) }, [])

    if (!puedoVer("decoracion")) return <Box p={2}><Alert severity="error">No tienes acceso a esta página. Pídele a un administrador que te la dé en Ajustes → Permisos de páginas.</Alert></Box>

    const cambiar = async (e) => {
        const nuevo = e.target.checked
        setGuardando(true); setMensaje(null)
        try {
            const r = await guardarNieve(nuevo)
            if (!r?.success) { setMensaje({ tipo: "error", texto: r?.message || "No se pudo guardar" }); return }
            setNieve(!!r.nieve)
            setMensaje({ tipo: "success", texto: r.nieve ? "Nieve encendida. Los visitantes la verán en máximo 1 minuto." : "Nieve apagada." })
        } catch (err) {
            setMensaje({ tipo: "error", texto: err?.response?.data?.message || "No se pudo guardar. Revisa tu conexión." })
        } finally {
            setGuardando(false)
        }
    }

    return (
        <Box p={2} maxWidth={720}>
            <Typography variant="h5" gutterBottom>Decoración de la página</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Adorno de fiestas para la página que ven los clientes: copos de nieve que caen y un muñeco de nieve abajo a la izquierda que explota al tocarlo
                (vuelve a aparecer a los 12 segundos). Es solo visual: no cambia compras, pagos ni nada del sistema.
            </Typography>
            {mensaje ? <Alert severity={mensaje.tipo} sx={{ mb: 2 }} onClose={() => setMensaje(null)}>{mensaje.texto}</Alert> : null}
            <Card variant="outlined">
                <CardContent>
                    <FormControlLabel disabled={nieve === null || guardando} control={<Switch checked={!!nieve} onChange={cambiar} />}
                        label={nieve === null ? "Consultando…" : nieve ? "Encendida: nieve y muñeco visibles en la página" : "Apagada"} />
                    <Typography variant="caption" color="text.secondary" display="block" mt={1}>
                        No aparece dentro del panel de administración, sino en la página pública. Los visitantes pueden tardar hasta 1 minuto en notar el cambio.
                        Quien tenga activado "reducir movimiento" (animaciones apagadas en Windows, Android o iPhone) no la ve.
                    </Typography>
                    <Button sx={{ mt: 1.5 }} variant="outlined" size="small" href="/?nieve=1" target="_blank" rel="noopener">Ver cómo se ve en la página (vista previa)</Button>
                </CardContent>
            </Card>
        </Box>
    )
}
