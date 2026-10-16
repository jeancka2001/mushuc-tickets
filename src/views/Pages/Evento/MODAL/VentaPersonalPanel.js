import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Typography } from "@mui/material";
import { Modal } from "react-bootstrap";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { logWithCallback } from "utilsstile.js/style";
import { GuardarCanalLocalidad, GuardarUsuarioSinComisiones, GuardarUsuariosLocalidad, GuardarVentaPersonalEvento, ObtenerVentaPersonalEvento } from "utils/VentaPersonalQuery";

/* Por evento:
   1) En qué canal se vende cada localidad: "Página y app normal" (público) y/o "App de venta y panel"
      (personal con su usuario). Lo aplica el backend: las apps no se actualizan.
      Ademas una localidad puede quedar "solo para algunos usuarios": la ven y venden solo ellos (y los admins).
   2) Qué cargos NO se cobran en la venta por personal. Solo para los usuarios marcados como
      "Vende sin comisiones" (Ajustes > Gestión Personal). */
const CARGOS = [
    { clave: "sin_comision_boleto", texto: "Comisión por boleto", ayuda: "El cargo fijo por entrada de la localidad." },
    { clave: "sin_comision_metodo", texto: "Comisión del método de pago", ayuda: "El % de tarjeta, Deuna, efectivo local, etc. (todos los métodos)." },
    { clave: "sin_iva", texto: "IVA", ayuda: "Ojo: la factura electrónica de esas ventas sale sin IVA." },
]

const PERFILES_ADMIN = ["admin", "super_admin"]

// Elegir los usuarios que pueden ver y vender una localidad (ninguno = todos los del canal)
function ModalUsuariosLocalidad({ localidad, personal, onCerrar, onGuardar }) {
    const [elegidos, setElegidos] = useState(() => new Set(localidad?.usuarios || []))
    const [buscar, setBuscar] = useState("")
    const [guardando, setGuardando] = useState(false)
    const lista = useMemo(() => {
        const t = buscar.trim().toLowerCase()
        return personal
            .filter((u) => !PERFILES_ADMIN.includes(String(u.perfil || "").toLowerCase()))
            .filter((u) => !t || `${u.nombre} ${u.usuario} ${u.perfil}`.toLowerCase().includes(t))
    }, [personal, buscar])
    const alternar = (id) => setElegidos((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
    // si guardo bien, el padre cierra el modal: no tocar el estado despues
    const guardar = async (ids) => { setGuardando(true); if (!(await onGuardar(ids))) setGuardando(false) }

    return (
        <Modal show onHide={onCerrar} centered scrollable>
            <Modal.Header closeButton>
                <Modal.Title className="h6">Solo para algunos usuarios · {localidad.localidad}</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                <small className="text-muted d-block mb-2">
                    Si eliges usuarios, la localidad se oculta para la página, la app normal y el resto del personal:
                    solo la ven y la venden ellos (los administradores siempre la ven).
                </small>
                <input className="form-control form-control-sm mb-2" placeholder="Buscar usuario..." value={buscar} onChange={(e) => setBuscar(e.target.value)} />
                <div className="border rounded" style={{ maxHeight: 320, overflowY: "auto" }}>
                    {lista.map((u) => (
                        <label key={u.id} className="d-flex align-items-center gap-2 px-2 py-1 border-bottom mb-0" style={{ cursor: "pointer" }}>
                            <input type="checkbox" checked={elegidos.has(u.id)} onChange={() => alternar(u.id)} />
                            <span>{u.nombre} <small className="text-muted">({u.usuario} · {u.perfil})</small></span>
                        </label>
                    ))}
                    {!lista.length ? <small className="text-muted d-block p-2">Sin usuarios.</small> : null}
                </div>
                <small className="text-muted d-block mt-2">{elegidos.size} elegido(s)</small>
            </Modal.Body>
            <Modal.Footer>
                <button className="btn btn-sm btn-outline-secondary me-auto" disabled={guardando} onClick={() => guardar([])}>Quitar restricción (para todos)</button>
                <button className="btn btn-sm btn-success" disabled={guardando} onClick={() => guardar([...elegidos])}>
                    {guardando ? "Guardando..." : "Guardar"}
                </button>
            </Modal.Footer>
        </Modal>
    )
}

// Vendedores que venden sin comisiones: la config del evento SOLO se aplica a ellos
function VendedoresSinComisiones({ datos, config, buscar, setBuscar, marcando, onMarcar }) {
    const marcados = new Set(datos.sin_comisiones || [])
    const vendedores = (datos.personal || []).filter((u) => !PERFILES_ADMIN.includes(String(u.perfil || "").toLowerCase()))
    const t = buscar.trim().toLowerCase()
    const lista = vendedores
        .filter((u) => !t || `${u.nombre} ${u.usuario} ${u.perfil}`.toLowerCase().includes(t))
        .sort((a, b) => Number(marcados.has(b.id)) - Number(marcados.has(a.id)))
    const algunCargo = !!(config.sin_comision_boleto || config.sin_comision_metodo || config.sin_iva)
    const nombres = vendedores.filter((u) => marcados.has(u.id)).map((u) => u.nombre)

    return (
        <div className="mt-4">
            <Typography variant="subtitle1" className="mb-1">¿Quién vende sin comisiones?</Typography>
            {algunCargo && !nombres.length ? (
                <div className="alert alert-warning py-2 mb-2">
                    Ningún vendedor está marcado: los cargos de arriba no se le quitan a nadie y la app de venta sigue cobrando todo.
                </div>
            ) : null}
            {!algunCargo && nombres.length ? (
                <div className="alert alert-info py-2 mb-2">
                    Hay vendedores marcados, pero este evento no quita ningún cargo: marca arriba qué no cobrar y pulsa Guardar.
                </div>
            ) : null}
            {algunCargo && nombres.length ? (
                <div className="alert alert-success py-2 mb-2">
                    En este evento venden sin esos cargos: <b>{nombres.join(", ")}</b>.
                </div>
            ) : null}
            <small className="text-muted d-block mb-2">
                Los administradores (admin / super_admin) siempre venden con todos los cargos. Para probar, entra a la app
                con un usuario vendedor marcado aquí y vuelve a abrir el evento.
            </small>
            {datos.puede_marcar_usuarios ? (
                <>
                    <input className="form-control form-control-sm mb-2" placeholder="Buscar vendedor..." value={buscar} onChange={(e) => setBuscar(e.target.value)} />
                    <div className="border rounded" style={{ maxHeight: 260, overflowY: "auto" }}>
                        {lista.map((u) => (
                            <label key={u.id} className="d-flex align-items-center gap-2 px-2 py-1 border-bottom mb-0" style={{ cursor: "pointer" }}>
                                <input type="checkbox" checked={marcados.has(u.id)} disabled={marcando === u.id || !datos.migracion}
                                    onChange={(e) => onMarcar(u, e.target.checked)} />
                                <span>{u.nombre} <small className="text-muted">({u.usuario} · {u.perfil})</small></span>
                            </label>
                        ))}
                        {!lista.length ? <small className="text-muted d-block p-2">Sin vendedores.</small> : null}
                    </div>
                    <small className="text-muted d-block mt-1">Es por usuario: vale para todos los eventos que quiten cargos (también en Ajustes → Gestión Personal).</small>
                </>
            ) : (
                <small className="text-muted d-block">Solo un administrador puede marcar quién vende sin comisiones.</small>
            )}
        </div>
    )
}

function VentaPersonalPanel({ codigoEvento }) {
    const dispatch = useDispatch()
    const [datos, setDatos] = useState(null)
    const [config, setConfig] = useState({ sin_comision_boleto: false, sin_comision_metodo: false, sin_iva: false })
    const [tocado, setTocado] = useState(false)
    const [guardando, setGuardando] = useState(false)
    const [cargando, setCargando] = useState(true)
    const [editandoUsuarios, setEditandoUsuarios] = useState(null)
    const [buscarVendedor, setBuscarVendedor] = useState("")
    const [marcando, setMarcando] = useState(null)

    const toast = (message, ok = true) =>
        dispatch(setToastes({ show: true, message, color: ok ? "bg-success" : "bg-danger", estado: ok ? "Listo" : "Error" }))

    const cargar = useCallback(() => {
        if (!codigoEvento) return
        setCargando(true)
        ObtenerVentaPersonalEvento(codigoEvento)
            .then((r) => {
                setDatos(r?.success ? r : null)
                if (r?.config) setConfig(r.config)
                setTocado(false)
            })
            .catch((err) => { logWithCallback(err); setDatos(null) })
            .finally(() => setCargando(false))
    }, [codigoEvento])

    useEffect(() => { cargar() }, [cargar])

    const guardarCargos = async () => {
        setGuardando(true)
        try {
            const r = await GuardarVentaPersonalEvento(codigoEvento, config)
            if (r?.success) { toast("Venta por personal guardada"); setTocado(false) } else toast(r?.message || "No se pudo guardar", false)
        } catch (err) {
            toast(err?.response?.data?.message || "No se pudo guardar", false)
        } finally {
            setGuardando(false)
        }
    }

    const cambiarCanal = async (loc, campo, valor) => {
        const nuevo = { ...loc, [campo]: valor }
        if (!nuevo.venta_publica && !nuevo.venta_personal && !window.confirm(`"${loc.localidad}" no se venderá en ningún lado. ¿Continuar?`)) return
        setDatos((d) => ({ ...d, localidades: d.localidades.map((l) => (l.localidad === loc.localidad ? nuevo : l)) }))
        try {
            const r = await GuardarCanalLocalidad(codigoEvento, loc.localidad, nuevo.venta_publica, nuevo.venta_personal)
            if (!r?.success) { toast(r?.message || "No se pudo guardar", false); cargar() }
        } catch (err) {
            toast(err?.response?.data?.message || "No se pudo guardar", false)
            cargar()
        }
    }

    const guardarUsuarios = async (ids) => {
        const loc = editandoUsuarios
        try {
            const r = await GuardarUsuariosLocalidad(codigoEvento, loc.localidad, ids)
            if (r?.success) {
                setDatos((d) => ({ ...d, localidades: d.localidades.map((l) => (l.localidad === loc.localidad ? { ...l, usuarios: r.usuarios || ids } : l)) }))
                setEditandoUsuarios(null)
                toast(ids.length ? `"${loc.localidad}" solo para ${ids.length} usuario(s)` : `"${loc.localidad}" para todos`)
                return true
            }
            toast(r?.message || "No se pudo guardar", false)
        } catch (err) {
            toast(err?.response?.data?.message || "No se pudo guardar", false)
        }
        return false
    }
    // Quien vende sin comisiones (es por usuario; los cargos de arriba son por evento: hacen falta las dos cosas)
    const marcarSinComisiones = async (u, valor) => {
        setMarcando(u.id)
        try {
            const r = await GuardarUsuarioSinComisiones(u.id, valor)
            if (r?.success) {
                setDatos((d) => ({ ...d, sin_comisiones: valor ? [...(d.sin_comisiones || []), u.id] : (d.sin_comisiones || []).filter((x) => x !== u.id) }))
                toast(valor ? `${u.nombre} vende sin comisiones` : `${u.nombre} vende con todos los cargos`)
            } else toast(r?.message || "No se pudo guardar", false)
        } catch (err) {
            toast(err?.response?.data?.message || "No se pudo guardar", false)
        } finally {
            setMarcando(null)
        }
    }
    const nombresUsuarios = (ids) => ids.map((id) => datos?.personal?.find((u) => u.id === id)?.nombre || `#${id}`).join(", ")

    if (cargando) return <div className="py-3"><small className="text-muted">Cargando…</small></div>
    if (!datos) return <div className="py-3"><small className="text-danger">No se pudo cargar la configuración (¿tienes permiso sobre este evento?).</small></div>

    return (
        <div className="py-3">
            {!datos.migracion ? (
                <div className="alert alert-warning py-2">
                    Falta correr en el servidor la migración <b>2026-10-16-venta-personal-canales.sql</b>. Hasta entonces todo se vende como siempre.
                </div>
            ) : null}

            <Typography variant="h6" className="mb-1">¿Dónde se vende cada localidad?</Typography>
            <Typography variant="body2" className="mb-3 text-muted">
                "Página y app normal" es lo que ve el público. "App de venta y panel" es lo que vende el personal con su usuario
                (app de venta y Ventas → Vender Tickets en esta página). Si apagas un canal, la localidad no se muestra ni se vende ahí.
                {datos.migracion_usuarios ? ' En "Solo para" puedes dejar una localidad visible solo para algunos usuarios.' : ""}
            </Typography>
            <div className="table-responsive mb-4">
                <table className="table table-sm align-middle">
                    <thead>
                        <tr>
                            <th>Localidad</th>
                            <th className="text-end">Precio</th>
                            <th className="text-center">Página y app normal</th>
                            <th className="text-center">App de venta y panel</th>
                            {datos.migracion_usuarios ? <th>Solo para</th> : null}
                        </tr>
                    </thead>
                    <tbody>
                        {datos.localidades.map((l) => (
                            <tr key={l.localidad}>
                                <td>
                                    {l.localidad}
                                    {!l.habilitar_cortesia ? <small className="text-muted d-block">Oculta en la página por su configuración de precios</small> : null}
                                </td>
                                <td className="text-end">$ {Number(l.precio_normal || 0).toFixed(2)}</td>
                                <td className="text-center">
                                    <div className="form-check form-switch d-inline-block">
                                        <input className="form-check-input" type="checkbox" role="switch" checked={!!l.venta_publica} disabled={!datos.migracion}
                                            onChange={(e) => cambiarCanal(l, "venta_publica", e.target.checked)} />
                                    </div>
                                </td>
                                <td className="text-center">
                                    <div className="form-check form-switch d-inline-block">
                                        <input className="form-check-input" type="checkbox" role="switch" checked={!!l.venta_personal} disabled={!datos.migracion}
                                            onChange={(e) => cambiarCanal(l, "venta_personal", e.target.checked)} />
                                    </div>
                                </td>
                                {datos.migracion_usuarios ? (
                                    <td style={{ maxWidth: 220 }}>
                                        <button className={`btn btn-sm ${l.usuarios?.length ? "btn-warning" : "btn-outline-secondary"}`} onClick={() => setEditandoUsuarios(l)}>
                                            {l.usuarios?.length ? `${l.usuarios.length} usuario(s)` : "Todos"}
                                        </button>
                                        {l.usuarios?.length ? <small className="text-muted d-block text-truncate" title={nombresUsuarios(l.usuarios)}>{nombresUsuarios(l.usuarios)}</small> : null}
                                    </td>
                                ) : null}
                            </tr>
                        ))}
                        {!datos.localidades.length ? <tr><td colSpan={datos.migracion_usuarios ? 5 : 4}><small className="text-muted">Este evento no tiene localidades con precio.</small></td></tr> : null}
                    </tbody>
                </table>
            </div>
            {editandoUsuarios ? (
                <ModalUsuariosLocalidad localidad={editandoUsuarios} personal={datos.personal || []}
                    onCerrar={() => setEditandoUsuarios(null)} onGuardar={guardarUsuarios} />
            ) : null}

            <Typography variant="h6" className="mb-1">Venta por personal sin comisiones</Typography>
            <Typography variant="body2" className="mb-3 text-muted">
                Marca qué cargos NO se cobran cuando vende un usuario con "Vende sin comisiones" (se activa por usuario en
                Ajustes → Gestión Personal). Los demás vendedores, la página y la app normal siguen cobrando todo.
            </Typography>
            <div className="border rounded p-2 mb-2">
                {CARGOS.map((c) => (
                    <label key={c.clave} className="d-flex align-items-start gap-2 mb-2" style={{ cursor: "pointer" }}>
                        <input type="checkbox" className="mt-1" checked={!!config[c.clave]} disabled={!datos.migracion}
                            onChange={(e) => { setConfig({ ...config, [c.clave]: e.target.checked }); setTocado(true) }} />
                        <span>
                            No cobrar <b>{c.texto}</b>
                            <small className="text-muted d-block">{c.ayuda}</small>
                        </span>
                    </label>
                ))}
            </div>
            <button className="btn btn-sm btn-success" onClick={guardarCargos} disabled={guardando || !tocado || !datos.migracion}>
                {guardando ? "Guardando..." : "Guardar"}
            </button>
            {tocado ? <small className="text-warning ms-2">Cambios sin guardar: pulsa Guardar.</small> : null}

            <VendedoresSinComisiones datos={datos} config={config} buscar={buscarVendedor} setBuscar={setBuscarVendedor}
                marcando={marcando} onMarcar={marcarSinComisiones} />
        </div>
    )
}

export default VentaPersonalPanel
