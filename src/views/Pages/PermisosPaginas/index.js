import { useEffect, useMemo, useState } from "react";
import {
    Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, FormControlLabel, Paper, Radio, RadioGroup, Snackbar, Tab,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, TextField, Typography,
} from "@mui/material";
import routes from "routesub";
import { GetRoles } from "utils/Querypanel";
import { GetUserList } from "utils/QueryUser/index";
import {
    ConfigPaginas, GuardarPaginasPerfil, GuardarPaginasUsuario, PAGINAS_CONFIGURABLES as PAGINAS, SECCIONES_CASA593, cambiarClave, filtrarRutas, puedoVer,
} from "utils/permisosPaginas";

// Ajustes > Permisos de paginas: que paginas del panel ve cada rol y cada usuario.
// Sin configuracion, cada rol ve lo de siempre. Un usuario con paginas propias ignora las de su rol
// (asi un vendedor puede ver alguna pagina de admin, o un admin ver menos).

const SECCIONES = [...new Set(PAGINAS.map((p) => p.seccion))]
const norm = (p) => String(p || "").trim().toLowerCase()

// Lo que ve un rol hoy sin configuracion (los roles escritos en cada ruta)
function paginasPorDefecto(perfil) {
    const visibles = new Set()
    const recorrer = (lista) => lista.forEach((r) => (r.collapse ? recorrer(r.views || []) : visibles.add(r.path)))
    recorrer(filtrarRutas(routes, perfil, null))
    return PAGINAS.filter((p) => visibles.has(p.rutas[0])).map((p) => p.clave)
}

const mismaLista = (a, b) => a.length === b.length && a.every((x) => b.includes(x))
const errorTexto = (err, def) => (err?.response?.status === 403 ? "No tienes permiso para configurar páginas" : err?.response?.data?.message || def)

// Pestanas de La Casa 593 que ve el usuario / rol. Ninguna marcada = todas (como siempre)
function SeccionesCasa593({ seleccion, onCambiar }) {
    const marcadas = SECCIONES_CASA593.filter((s) => seleccion.includes(s.clave))
    return (
        <Box pl={3} pb={0.5} data-testid="secciones-casa593">
            <Typography variant="caption" color="text.secondary" display="block">
                {marcadas.length ? "Solo estas pestañas de Casa 593:" : "Ninguna marcada: ve todas las pestañas de Casa 593."}
            </Typography>
            <Box display="flex" flexDirection="column">
                {SECCIONES_CASA593.map((s) => (
                    <FormControlLabel key={s.clave}
                        control={<Checkbox size="small" checked={seleccion.includes(s.clave)} onChange={(e) => onCambiar(cambiarClave(seleccion, s.clave, e.target.checked))} />}
                        label={<Typography variant="caption">{s.nombre}</Typography>} />
                ))}
            </Box>
        </Box>
    )
}

function ListaPaginas({ seleccion, onCambiar, bloqueadas = [] }) {
    const cambiar = (clave, si) => onCambiar(cambiarClave(seleccion, clave, si))
    return (
        <Box display="grid" gap={2} sx={{ gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)", xl: "repeat(3, 1fr)" } }}>
            {SECCIONES.map((seccion) => {
                const paginas = PAGINAS.filter((p) => p.seccion === seccion)
                const todas = paginas.every((p) => seleccion.includes(p.clave))
                return (
                    <Paper key={seccion} variant="outlined" sx={{ p: 1.5 }}>
                        <FormControlLabel
                            control={<Checkbox size="small" checked={todas} indeterminate={!todas && paginas.some((p) => seleccion.includes(p.clave))}
                                onChange={(e) => onCambiar(e.target.checked
                                    ? [...new Set([...seleccion, ...paginas.map((p) => p.clave)])]
                                    : seleccion.filter((c) => bloqueadas.includes(c) || !paginas.some((p) => p.clave === c)))} />}
                            label={<Typography variant="subtitle2">{seccion}</Typography>} />
                        <Box pl={3} display="flex" flexDirection="column">
                            {paginas.map((p) => (
                                <Box key={p.clave} display="flex" flexDirection="column">
                                    <FormControlLabel disabled={bloqueadas.includes(p.clave)}
                                        control={<Checkbox size="small" checked={seleccion.includes(p.clave)} onChange={(e) => cambiar(p.clave, e.target.checked)} />}
                                        label={<Typography variant="body2">{p.nombre}</Typography>} />
                                    {p.clave === "casa593" && seleccion.includes("casa593") ? <SeccionesCasa593 seleccion={seleccion} onCambiar={onCambiar} /> : null}
                                </Box>
                            ))}
                        </Box>
                    </Paper>
                )
            })}
        </Box>
    )
}

export default function PermisosPaginas() {
    const permitido = puedoVer("permisos")
    const [pestana, setPestana] = useState(0)
    const [roles, setRoles] = useState([])
    const [usuarios, setUsuarios] = useState([])
    const [config, setConfig] = useState({ perfiles: [], usuarios: [] })
    const [borrador, setBorrador] = useState({})
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState(null)
    const [aviso, setAviso] = useState(null)
    const [usuarioSel, setUsuarioSel] = useState(null)
    const [propias, setPropias] = useState(false)
    const [listaUsuario, setListaUsuario] = useState([])
    const [recarga, setRecarga] = useState(0)

    useEffect(() => {
        if (!permitido) return
        setCargando(true)
        Promise.all([
            GetRoles().catch(() => ({ data: [] })),
            GetUserList().catch(() => ({ users: [] })),
            ConfigPaginas(),
        ]).then(([r, u, c]) => {
            const nombres = [...new Set([...(r?.data || []).map((x) => norm(x.roles)), "stand"].filter(Boolean))]
            setRoles(nombres)
            setUsuarios(Array.isArray(u?.users) ? u.users : [])
            setConfig({ perfiles: c?.perfiles || [], usuarios: c?.usuarios || [] })
            setError(null)
        }).catch((err) => setError(errorTexto(err, "No se pudo cargar la configuración. ¿Ya se corrió la migración de permisos en el servidor?")))
            .finally(() => setCargando(false))
    }, [permitido, recarga])

    const configRol = (perfil) => config.perfiles.find((p) => p.perfil === perfil)
    const paginasRol = (perfil) => (configRol(perfil) ? configRol(perfil).paginas : paginasPorDefecto(perfil))
    const actualRol = (perfil) => borrador[perfil] || paginasRol(perfil)

    useEffect(() => { setBorrador({}) }, [config])

    const guardarRol = async (perfil, paginas) => {
        try {
            const r = await GuardarPaginasPerfil(perfil, paginas)
            if (!r?.success) throw new Error(r?.message)
            setAviso({ tipo: "success", texto: paginas === null ? `El rol ${perfil} vuelve a ver lo de siempre` : `Páginas del rol ${perfil} guardadas` })
            setRecarga((n) => n + 1)
        } catch (err) {
            setAviso({ tipo: "error", texto: errorTexto(err, err.message || "No se pudo guardar") })
        }
    }

    const configUsuario = (id) => config.usuarios.find((u) => String(u.id_usuario) === String(id))
    const elegirUsuario = (u) => {
        setUsuarioSel(u)
        if (!u) return
        const propia = configUsuario(u.id)
        setPropias(!!propia)
        setListaUsuario(propia ? propia.paginas : paginasRol(norm(u.perfil)))
    }
    const guardarUsuario = async () => {
        try {
            const r = await GuardarPaginasUsuario(usuarioSel.id, propias ? listaUsuario : null)
            if (!r?.success) throw new Error(r?.message)
            setAviso({ tipo: "success", texto: propias ? `Páginas de ${usuarioSel.name || usuarioSel.username} guardadas` : `${usuarioSel.name || usuarioSel.username} vuelve a usar las páginas de su rol` })
            setRecarga((n) => n + 1)
        } catch (err) {
            setAviso({ tipo: "error", texto: errorTexto(err, err.message || "No se pudo guardar") })
        }
    }

    const usuariosConPropias = useMemo(() => config.usuarios.map((c) => ({ ...c, usuario: usuarios.find((u) => String(u.id) === String(c.id_usuario)) })), [config, usuarios])
    const nombreUsuario = (u) => (u ? `${u.name || u.username || "Usuario"}${u.username && u.name ? ` (${u.username})` : ""}` : "")

    if (!permitido) return <Box p={2}><Alert severity="error">Solo un administrador puede configurar las páginas.</Alert></Box>

    return (
        <Box p={2}>
            <Typography variant="h5">Permisos de páginas</Typography>
            <Typography variant="body2" color="text.secondary" mb={2}>
                Elige qué páginas del panel ve cada rol y, si hace falta, cada usuario. Mientras no guardes nada, cada rol ve lo de siempre.
                Los cambios se aplican la próxima vez que esa persona abra o recargue el panel.
                {/* La Casa 593 comentada: En Casa 593 puedes dar solo algunas pestañas (por ejemplo, solo el Resumen): si no marcas ninguna, ve todas. */}
            </Typography>
            {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}

            <Tabs value={pestana} onChange={(_e, v) => setPestana(v)} sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}>
                <Tab label="Por rol" />
                <Tab label="Por usuario" />
            </Tabs>

            {cargando ? <Box p={4} display="flex" justifyContent="center"><CircularProgress /></Box> : null}

            {!cargando && pestana === 0 ? (
                <TableContainer component={Paper} variant="outlined">
                    <Table size="small" stickyHeader>
                        <TableHead>
                            <TableRow>
                                <TableCell>Página</TableCell>
                                {roles.map((perfil) => (
                                    <TableCell key={perfil} align="center">
                                        <Typography variant="body2" fontWeight={700}>{perfil}</Typography>
                                        <Chip size="small" sx={{ mt: 0.5 }} variant="outlined" color={configRol(perfil) ? "primary" : "default"}
                                            label={configRol(perfil) ? "Personalizado" : "Lo de siempre"} />
                                    </TableCell>
                                ))}
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {SECCIONES.map((seccion) => [
                                <TableRow key={`s-${seccion}`}>
                                    <TableCell colSpan={roles.length + 1} sx={{ background: "#f5f5f5", fontWeight: 700 }}>{seccion}</TableCell>
                                </TableRow>,
                                ...PAGINAS.filter((p) => p.seccion === seccion).flatMap((p) => [
                                    <TableRow key={p.clave} hover>
                                        <TableCell>{p.nombre}</TableCell>
                                        {roles.map((perfil) => {
                                            const lista = actualRol(perfil)
                                            const fija = perfil === "admin" && p.clave === "permisos"
                                            return (
                                                <TableCell key={perfil} align="center" padding="checkbox">
                                                    <Checkbox size="small" checked={fija || lista.includes(p.clave)} disabled={fija}
                                                        onChange={(e) => setBorrador({ ...borrador, [perfil]: cambiarClave(lista, p.clave, e.target.checked) })} />
                                                </TableCell>
                                            )
                                        })}
                                    </TableRow>,
                                    ...(p.clave === "casa593" ? SECCIONES_CASA593.map((s) => (
                                        <TableRow key={s.clave} hover>
                                            <TableCell sx={{ pl: 5 }}><Typography variant="caption">Casa 593 › {s.nombre}</Typography></TableCell>
                                            {roles.map((perfil) => {
                                                const lista = actualRol(perfil)
                                                return (
                                                    <TableCell key={perfil} align="center" padding="checkbox">
                                                        <Checkbox size="small" checked={lista.includes(s.clave)}
                                                            onChange={(e) => setBorrador({ ...borrador, [perfil]: cambiarClave(lista, s.clave, e.target.checked) })} />
                                                    </TableCell>
                                                )
                                            })}
                                        </TableRow>
                                    )) : []),
                                ]),
                            ])}
                            <TableRow>
                                <TableCell />
                                {roles.map((perfil) => {
                                    const cambiado = borrador[perfil] && !mismaLista(borrador[perfil], paginasRol(perfil))
                                    return (
                                        <TableCell key={perfil} align="center">
                                            <Box display="flex" flexDirection="column" gap={0.5} alignItems="center">
                                                <Button size="small" variant="contained" disabled={!cambiado} onClick={() => guardarRol(perfil, borrador[perfil])}>Guardar</Button>
                                                {cambiado ? <Button size="small" onClick={() => setBorrador({ ...borrador, [perfil]: undefined })}>Deshacer</Button> : null}
                                                {configRol(perfil) && !cambiado ? (
                                                    <Button size="small" color="inherit" onClick={() => window.confirm(`¿Volver a lo de siempre para el rol ${perfil}?`) && guardarRol(perfil, null)}>
                                                        Lo de siempre
                                                    </Button>
                                                ) : null}
                                            </Box>
                                        </TableCell>
                                    )
                                })}
                            </TableRow>
                        </TableBody>
                    </Table>
                </TableContainer>
            ) : null}

            {!cargando && pestana === 1 ? (
                <Box>
                    <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
                        <Autocomplete
                            options={usuarios}
                            value={usuarioSel}
                            onChange={(_e, u) => elegirUsuario(u)}
                            getOptionLabel={(u) => `${nombreUsuario(u)} · ${u.perfil || ""}`}
                            isOptionEqualToValue={(a, b) => a.id === b.id}
                            renderOption={(props, u) => (
                                <li {...props} key={u.id}>
                                    <Box>
                                        <Typography variant="body2">{nombreUsuario(u)}</Typography>
                                        <Typography variant="caption" color="text.secondary">{u.perfil}{configUsuario(u.id) ? " · tiene páginas propias" : ""}</Typography>
                                    </Box>
                                </li>
                            )}
                            renderInput={(params) => <TextField {...params} size="small" label="Buscar usuario" />}
                            sx={{ maxWidth: 520 }}
                        />
                        {usuarioSel ? (
                            <Box mt={2}>
                                <RadioGroup value={propias ? "propias" : "rol"} onChange={(e) => {
                                    const si = e.target.value === "propias"
                                    setPropias(si)
                                    if (si && !configUsuario(usuarioSel.id)) setListaUsuario(paginasRol(norm(usuarioSel.perfil)))
                                }}>
                                    <FormControlLabel value="rol" control={<Radio size="small" />}
                                        label={`Usar las páginas de su rol (${usuarioSel.perfil}): ${paginasRol(norm(usuarioSel.perfil)).length} páginas`} />
                                    <FormControlLabel value="propias" control={<Radio size="small" />} label="Elegir páginas solo para este usuario" />
                                </RadioGroup>
                                {propias ? (
                                    <Box mt={1}>
                                        <ListaPaginas seleccion={listaUsuario} onCambiar={setListaUsuario}
                                            bloqueadas={norm(usuarioSel.perfil) === "admin" ? ["permisos"] : []} />
                                        {listaUsuario.some((c) => !paginasRol(norm(usuarioSel.perfil)).includes(c)) ? (
                                            <Alert severity="info" sx={{ mt: 2 }}>
                                                Le estás dando páginas que su rol no tiene. Las de Tickets funcionan completas (con los eventos que tenga asignados);
                                                en otras páginas de administración, algunas acciones pueden seguir pidiendo el rol de admin.
                                            </Alert>
                                        ) : null}
                                    </Box>
                                ) : null}
                                <Button variant="contained" sx={{ mt: 2 }} onClick={guardarUsuario}>Guardar</Button>
                            </Box>
                        ) : null}
                    </Paper>

                    <Typography variant="subtitle2" mb={1}>Usuarios con páginas propias</Typography>
                    {usuariosConPropias.length ? (
                        <TableContainer component={Paper} variant="outlined">
                            <Table size="small">
                                <TableHead>
                                    <TableRow><TableCell>Usuario</TableCell><TableCell>Rol</TableCell><TableCell>Páginas</TableCell><TableCell /></TableRow>
                                </TableHead>
                                <TableBody>
                                    {usuariosConPropias.map((c) => (
                                        <TableRow key={c.id_usuario}>
                                            <TableCell>{c.usuario ? nombreUsuario(c.usuario) : `#${c.id_usuario}`}</TableCell>
                                            <TableCell>{c.usuario?.perfil || "—"}</TableCell>
                                            <TableCell>
                                                <Box display="flex" gap={0.5} flexWrap="wrap">
                                                    {c.paginas.map((clave) => <Chip key={clave} size="small" label={PAGINAS.find((p) => p.clave === clave)?.nombre || (SECCIONES_CASA593.find((s) => s.clave === clave) ? `Casa 593 › ${SECCIONES_CASA593.find((s) => s.clave === clave).nombre}` : clave)} />)}
                                                </Box>
                                            </TableCell>
                                            <TableCell align="right">
                                                {c.usuario ? <Button size="small" onClick={() => { setPestana(1); elegirUsuario(c.usuario) }}>Editar</Button> : null}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    ) : <Typography variant="body2" color="text.secondary">Ninguno: todos usan las páginas de su rol.</Typography>}
                </Box>
            ) : null}

            <Snackbar open={!!aviso} autoHideDuration={5000} onClose={() => setAviso(null)} anchorOrigin={{ vertical: "bottom", horizontal: "right" }}>
                {aviso ? <Alert severity={aviso.tipo} onClose={() => setAviso(null)} variant="filled">{aviso.texto}</Alert> : <span />}
            </Snackbar>
        </Box>
    )
}
