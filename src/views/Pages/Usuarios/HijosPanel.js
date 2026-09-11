import React, { useMemo, useState } from "react";
import { ActualizarComisionUsuario } from "utils/QueryUser/index";
import { logWithCallback } from "utilsstile.js/style";

/* ---------------------------------------------------------------------------
 * Panel de "vendedores hijo" en la ficha de un usuario padre. Permite ver y
 * editar, SIN salir de esta pantalla, el % de cada hijo y el % que ese hijo
 * le da a este padre -- lo mismo que ya se puede hacer desde la ficha del
 * hijo (Vendedor padre + % propio + % para el padre en ModalEditar), pero
 * en el sentido inverso: desde el padre, viendo a todos sus hijos juntos.
 *
 * Usa ActualizarComisionUsuario (PUT /actualizar_comision_usuario/:id), que
 * SOLO toca id_padre/comision_porcentaje/comision_padre_porcentaje -- nunca
 * username/perfil/eventos_asignados, para no arriesgar esos datos del hijo
 * por una edicion rapida hecha desde la pantalla del padre.
 * ------------------------------------------------------------------------- */

function FilaHijo({ hijo, onGuardado }) {
  const [pctPropio, setPctPropio] = useState(hijo.comision_porcentaje == null ? "" : String(hijo.comision_porcentaje))
  const [pctPadre, setPctPadre] = useState(hijo.comision_padre_porcentaje == null ? "" : String(hijo.comision_padre_porcentaje))
  const [guardando, setGuardando] = useState(false)
  const [tocado, setTocado] = useState(false)

  const guardar = async () => {
    setGuardando(true)
    try {
      const data = await ActualizarComisionUsuario(hijo.id, {
        id_padre: hijo.id_padre,
        comision_porcentaje: pctPropio === "" ? null : Number(pctPropio),
        comision_padre_porcentaje: pctPadre === "" ? null : Number(pctPadre),
      })
      if (data?.success) {
        setTocado(false)
        onGuardado()
      }
    } catch (error) {
      logWithCallback(error)
    } finally {
      setGuardando(false)
    }
  }

  const quitarDeHijo = async () => {
    if (!window.confirm(`Quitar a "${hijo.name || hijo.username}" como hijo de este usuario?`)) return
    setGuardando(true)
    try {
      const data = await ActualizarComisionUsuario(hijo.id, {
        id_padre: null,
        comision_porcentaje: pctPropio === "" ? null : Number(pctPropio),
        comision_padre_porcentaje: null,
      })
      if (data?.success) onGuardado()
    } catch (error) {
      logWithCallback(error)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <tr>
      <td>{hijo.name || hijo.username || `#${hijo.id}`}</td>
      <td>
        <div className="input-group input-group-sm" style={{ maxWidth: 110 }}>
          <input
            type="number" min="0" max="100" step="0.01"
            className="form-control"
            value={pctPropio}
            onChange={(e) => { setPctPropio(e.target.value); setTocado(true) }}
          />
          <span className="input-group-text">%</span>
        </div>
      </td>
      <td>
        <div className="input-group input-group-sm" style={{ maxWidth: 110 }}>
          <input
            type="number" min="0" max="100" step="0.01"
            className="form-control"
            value={pctPadre}
            onChange={(e) => { setPctPadre(e.target.value); setTocado(true) }}
          />
          <span className="input-group-text">%</span>
        </div>
      </td>
      <td className="text-nowrap">
        <button className="btn btn-sm btn-success me-1" onClick={guardar} disabled={guardando || !tocado}>
          {guardando ? "..." : "Guardar"}
        </button>
        <button className="btn btn-sm btn-outline-danger" onClick={quitarDeHijo} disabled={guardando}>
          Quitar
        </button>
      </td>
    </tr>
  )
}

function AgregarHijo({ padreId, candidatos, onAgregado }) {
  const [idSeleccionado, setIdSeleccionado] = useState("")
  const [pctPropio, setPctPropio] = useState("")
  const [pctPadre, setPctPadre] = useState("")
  const [guardando, setGuardando] = useState(false)

  const agregar = async () => {
    if (!idSeleccionado) return
    setGuardando(true)
    try {
      const data = await ActualizarComisionUsuario(idSeleccionado, {
        id_padre: padreId,
        comision_porcentaje: pctPropio === "" ? null : Number(pctPropio),
        comision_padre_porcentaje: pctPadre === "" ? null : Number(pctPadre),
      })
      if (data?.success) {
        setIdSeleccionado("")
        setPctPropio("")
        setPctPadre("")
        onAgregado()
      }
    } catch (error) {
      logWithCallback(error)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <div className="d-flex flex-wrap gap-2 align-items-end mt-2">
      <div>
        <label className="form-label mb-1 d-block" style={{ fontSize: "0.8rem" }}>Agregar vendedor como hijo</label>
        <select className="form-control form-control-sm" style={{ minWidth: 200 }}
          value={idSeleccionado} onChange={(e) => setIdSeleccionado(e.target.value)}>
          <option value="">Seleccione un usuario...</option>
          {candidatos.map((c) => (
            <option key={c.id} value={c.id}>{c.name || c.username || `#${c.id}`}</option>
          ))}
        </select>
      </div>
      <div className="input-group input-group-sm" style={{ maxWidth: 110 }}>
        <input type="number" min="0" max="100" step="0.01" className="form-control"
          placeholder="% propio" value={pctPropio} onChange={(e) => setPctPropio(e.target.value)} />
        <span className="input-group-text">%</span>
      </div>
      <div className="input-group input-group-sm" style={{ maxWidth: 110 }}>
        <input type="number" min="0" max="100" step="0.01" className="form-control"
          placeholder="% para mi" value={pctPadre} onChange={(e) => setPctPadre(e.target.value)} />
        <span className="input-group-text">%</span>
      </div>
      <button className="btn btn-sm btn-primary" onClick={agregar} disabled={guardando || !idSeleccionado}>
        {guardando ? "Agregando..." : "Agregar"}
      </button>
    </div>
  )
}

export default function HijosPanel({ padreId, todosLosUsuarios, recargar }) {
  const hijos = useMemo(
    () => (todosLosUsuarios || []).filter((u) => u.id_padre && String(u.id_padre) === String(padreId)),
    [todosLosUsuarios, padreId]
  )
  const candidatos = useMemo(
    () => (todosLosUsuarios || []).filter((u) => String(u.id) !== String(padreId) && !u.id_padre),
    [todosLosUsuarios, padreId]
  )

  return (
    <div className="card card-outline text-left mb-3">
      <div className="card-header">
        Vendedores hijo <small className="text-muted">(comisión que le dan a este usuario por sus ventas)</small>
      </div>
      <div className="card-body">
        {hijos.length === 0 ? (
          <p className="text-muted mb-0">Este usuario todavía no tiene vendedores hijo asignados.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Hijo</th>
                  <th>% comisión propia (del hijo)</th>
                  <th>% para este padre</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {hijos.map((h) => (
                  <FilaHijo key={h.id} hijo={h} onGuardado={recargar} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <AgregarHijo padreId={padreId} candidatos={candidatos} onAgregado={recargar} />
      </div>
    </div>
  )
}
