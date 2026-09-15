import React, { useMemo, useState } from "react";
import { ActualizarComisionUsuario } from "utils/QueryUser/index";
import { logWithCallback } from "utilsstile.js/style";

/* ---------------------------------------------------------------------------
 * Panel de "vendedores nivel 2" en la ficha de un usuario nivel 1. Permite
 * ver y editar, SIN salir de esta pantalla, el % de cada nivel 2 y el % que
 * ese nivel 2 le da a este nivel 1 -- lo mismo que ya se puede hacer desde
 * la ficha del nivel 2 (Usuario nivel 1 + % propio + % para nivel 1 en
 * ModalEditar), pero en el sentido inverso: desde el nivel 1, viendo a
 * todos sus nivel 2 juntos.
 *
 * Usa ActualizarComisionUsuario (PUT /actualizar_comision_usuario/:id), que
 * SOLO toca id_nivel1/comision_porcentaje/comision_nivel1_porcentaje --
 * nunca username/perfil/eventos_asignados, para no arriesgar esos datos del
 * nivel 2 por una edicion rapida hecha desde la pantalla del nivel 1.
 * ------------------------------------------------------------------------- */

function FilaNivel2({ nivel2, onGuardado }) {
  const [pctPropio, setPctPropio] = useState(nivel2.comision_porcentaje == null ? "" : String(nivel2.comision_porcentaje))
  const [pctNivel1, setPctNivel1] = useState(nivel2.comision_nivel1_porcentaje == null ? "" : String(nivel2.comision_nivel1_porcentaje))
  const [guardando, setGuardando] = useState(false)
  const [tocado, setTocado] = useState(false)

  const guardar = async () => {
    setGuardando(true)
    try {
      const data = await ActualizarComisionUsuario(nivel2.id, {
        id_nivel1: nivel2.id_nivel1,
        comision_porcentaje: pctPropio === "" ? null : Number(pctPropio),
        comision_nivel1_porcentaje: pctNivel1 === "" ? null : Number(pctNivel1),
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

  const quitarDeNivel2 = async () => {
    if (!window.confirm(`Quitar a "${nivel2.name || nivel2.username}" como nivel 2 de este usuario?`)) return
    setGuardando(true)
    try {
      const data = await ActualizarComisionUsuario(nivel2.id, {
        id_nivel1: null,
        comision_porcentaje: pctPropio === "" ? null : Number(pctPropio),
        comision_nivel1_porcentaje: null,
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
      <td>{nivel2.name || nivel2.username || `#${nivel2.id}`}</td>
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
            value={pctNivel1}
            onChange={(e) => { setPctNivel1(e.target.value); setTocado(true) }}
          />
          <span className="input-group-text">%</span>
        </div>
      </td>
      <td className="text-nowrap">
        <button className="btn btn-sm btn-success me-1" onClick={guardar} disabled={guardando || !tocado}>
          {guardando ? "..." : "Guardar"}
        </button>
        <button className="btn btn-sm btn-outline-danger" onClick={quitarDeNivel2} disabled={guardando}>
          Quitar
        </button>
      </td>
    </tr>
  )
}

function AgregarNivel2({ nivel1Id, candidatos, onAgregado }) {
  const [idSeleccionado, setIdSeleccionado] = useState("")
  const [pctPropio, setPctPropio] = useState("")
  const [pctNivel1, setPctNivel1] = useState("")
  const [guardando, setGuardando] = useState(false)

  const agregar = async () => {
    if (!idSeleccionado) return
    setGuardando(true)
    try {
      const data = await ActualizarComisionUsuario(idSeleccionado, {
        id_nivel1: nivel1Id,
        comision_porcentaje: pctPropio === "" ? null : Number(pctPropio),
        comision_nivel1_porcentaje: pctNivel1 === "" ? null : Number(pctNivel1),
      })
      if (data?.success) {
        setIdSeleccionado("")
        setPctPropio("")
        setPctNivel1("")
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
        <label className="form-label mb-1 d-block" style={{ fontSize: "0.8rem" }}>Agregar vendedor como nivel 2</label>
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
          placeholder="% para nivel 1" value={pctNivel1} onChange={(e) => setPctNivel1(e.target.value)} />
        <span className="input-group-text">%</span>
      </div>
      <button className="btn btn-sm btn-primary" onClick={agregar} disabled={guardando || !idSeleccionado}>
        {guardando ? "Agregando..." : "Agregar"}
      </button>
    </div>
  )
}

export default function Nivel2Panel({ nivel1Id, todosLosUsuarios, recargar }) {
  const nivel2s = useMemo(
    () => (todosLosUsuarios || []).filter((u) => u.id_nivel1 && String(u.id_nivel1) === String(nivel1Id)),
    [todosLosUsuarios, nivel1Id]
  )
  // Solo se puede elegir como nivel 2 a alguien que hoy es nivel 1 "libre"
  // (sin id_nivel1 propio y sin sus propios nivel 2) -- el sistema es
  // estrictamente de 2 niveles, ver resolverIdNivel1 en User.controller.js.
  const idsConNivel2Propio = useMemo(
    () => new Set((todosLosUsuarios || []).filter((u) => u.id_nivel1).map((u) => String(u.id_nivel1))),
    [todosLosUsuarios]
  )
  const candidatos = useMemo(
    () => (todosLosUsuarios || []).filter((u) =>
      String(u.id) !== String(nivel1Id) && !u.id_nivel1 && !idsConNivel2Propio.has(String(u.id))
    ),
    [todosLosUsuarios, nivel1Id, idsConNivel2Propio]
  )

  return (
    <div className="card card-outline text-left mb-3">
      <div className="card-header">
        Vendedores nivel 2 <small className="text-muted">(comisión que le dan a este usuario por sus ventas)</small>
      </div>
      <div className="card-body">
        {nivel2s.length === 0 ? (
          <p className="text-muted mb-0">Este usuario todavía no tiene vendedores nivel 2 asignados.</p>
        ) : (
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr>
                  <th>Nivel 2</th>
                  <th>% comisión propia</th>
                  <th>% para este nivel 1</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {nivel2s.map((h) => (
                  <FilaNivel2 key={h.id} nivel2={h} onGuardado={recargar} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <AgregarNivel2 nivel1Id={nivel1Id} candidatos={candidatos} onAgregado={recargar} />
      </div>
    </div>
  )
}
