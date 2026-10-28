import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Button, Typography } from "@mui/material";
import { QRCodeCanvas } from "qrcode.react";
import { useDispatch } from "react-redux";
import { setToastes } from "StoreRedux/Slice/ToastSlice";
import { logWithCallback } from "utilsstile.js/style";
import {
  ListarDescuentosEvento,
  GuardarDescuentoEvento,
  EliminarDescuentoEvento,
  ReporteDescuentosEvento,
  linkPublicoDescuento,
  acortarLinkDescuento,
  GuardarLinkCortoDescuento,
  GenerarCodigoDescuento,
} from "utils/DescuentosEventoQuery";
import { GetUserList } from "utils/QueryUser";
import { valorDescuento } from "utils/descuentoTexto";

/* Tipos de descuento (%) configurables por evento -- ver
   MS-LOGIN-BOLETERIA/src/function/descuentos.js.

   - El vendedor marca UNO por venta (si esta en la lista de autorizados).
   - Opcionalmente se ofrece por un link/QR publico con vigencia y topes
     (max_usos global / usos_por_cedula).
   El % se aplica sobre el TOTAL FINAL de la compra. */

const FORM_VACIO = {
  id: null,
  nombre: "",
  porcentaje: "",
  // 'porcentaje' (como siempre) o 'monto' = un valor fijo en dolares, por entrada o por compra. El monto fijo
  // solo se ofrece por link / codigo y siempre se resta del total final.
  tipo_descuento: "porcentaje",
  monto_descuento: "",
  monto_por: "entrada",
  mensaje_motivo: "",
  activo: true,
  // 'final' (default) = el % resta del total ya armado (como siempre).
  // 'base' = el % resta del precio del boleto, y recien ahi se calculan
  // IVA/comision bancaria (sobre el precio ya reducido).
  aplica_sobre: "final",
  ofrecer_link: false,
  // Codigo que escribe el cliente en el evento (y que va dentro del link/QR). Vacio = se genera solo.
  codigo: "",
  fecha_inicio: "",
  fecha_fin: "",
  max_usos: "",
  usos_por_cedula: "1",
  usuarios: [],
};

// Mismas reglas que el servidor (DescuentosEvento.controller.js): MAYUSCULAS, sin espacios, 4 a 24 caracteres
const CODIGO_VALIDO = /^[A-Z0-9][A-Z0-9_-]{3,23}$/;
const limpiarCodigo = (v) => String(v ?? "").trim().toUpperCase().replace(/\s+/g, "");

// 'YYYY-MM-DD HH:mm:ss' (MySQL) -> 'YYYY-MM-DDTHH:mm' (input datetime-local)
const aInputDateTime = (v) => {
  if (!v) return "";
  const s = String(v).replace(" ", "T");
  return s.slice(0, 16);
};

function DescuentosPanel({ codigoEvento }) {
  const dispatch = useDispatch();

  const [lista, setLista] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [form, setForm] = useState(null); // null = formulario cerrado
  const [qrVisible, setQrVisible] = useState({}); // { [id]: bool }
  // Link corto por descuento: se genera UNA sola vez, automaticamente, la
  // primera vez que la lista trae un codigo_link sin link_corto todavia
  // (ver GuardarLinkCortoDescuento). Una vez guardado en BD nunca se vuelve
  // a pedir -- los botones de abajo solo copian/muestran el que ya existe.
  // generandoLinkCorto evita disparar dos veces la misma generacion mientras
  // la primera llamada todavia no responde (el guardado en si es idempotente
  // del lado del backend, esto es solo para no gastar de mas el acortador).
  const [generandoLinkCorto, setGenerandoLinkCorto] = useState({}); // { [id]: bool }

  useEffect(() => {
    const pendientes = lista.filter((d) => d.codigo_link && !d.link_corto && !generandoLinkCorto[d.id]);
    if (!pendientes.length) return;
    pendientes.forEach((d) => {
      setGenerandoLinkCorto((g) => ({ ...g, [d.id]: true }));
      acortarLinkDescuento(linkPublicoDescuento(codigoEvento, d.codigo_link))
        .then((corto) => GuardarLinkCortoDescuento(d.id, corto))
        .then((resp) => {
          if (resp?.link_corto) {
            setLista((prev) => prev.map((x) => (x.id === d.id ? { ...x, link_corto: resp.link_corto } : x)));
          }
        })
        .catch((err) => logWithCallback(err))
        .finally(() => setGenerandoLinkCorto((g) => ({ ...g, [d.id]: false })));
    });
  }, [lista, codigoEvento]);

  const [reporte, setReporte] = useState(null); // { resumen, data } | null
  const [cargandoReporte, setCargandoReporte] = useState(false);
  const [reporteAbierto, setReporteAbierto] = useState(false);

  // 'loading' | 'ok' | 'error' -- para distinguir "aún cargando" de
  // "cargó y no hay nadie" de "falló la carga".
  const [usuariosEstado, setUsuariosEstado] = useState("loading");
  const [filtroUsuario, setFiltroUsuario] = useState("");

  const toast = (message, ok = true) =>
    dispatch(
      setToastes({
        show: true,
        message,
        color: ok ? "bg-success" : "bg-danger",
        estado: ok ? "Listo" : "Error",
      })
    );

  const cargar = useCallback(() => {
    if (!codigoEvento) return;
    setCargando(true);
    ListarDescuentosEvento(codigoEvento)
      .then((data) => setLista(Array.isArray(data?.data) ? data.data : []))
      .catch((err) => logWithCallback(err))
      .finally(() => setCargando(false));
  }, [codigoEvento]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const cargarUsuarios = useCallback(() => {
    setUsuariosEstado("loading");
    GetUserList()
      .then((data) => {
        setUsuarios(Array.isArray(data?.users) ? data.users : []);
        setUsuariosEstado("ok");
      })
      .catch((err) => {
        logWithCallback(err);
        setUsuarios([]);
        setUsuariosEstado("error");
      });
  }, []);

  useEffect(() => {
    cargarUsuarios();
  }, [cargarUsuarios]);

  const abrirNuevo = () => setForm({ ...FORM_VACIO });

  const abrirEdicion = (d) =>
    setForm({
      id: d.id,
      nombre: d.nombre || "",
      porcentaje: d.tipo_descuento === "monto" ? "" : String(d.porcentaje ?? ""),
      tipo_descuento: d.tipo_descuento === "monto" ? "monto" : "porcentaje",
      monto_descuento: d.tipo_descuento === "monto" ? String(d.monto_descuento ?? "") : "",
      monto_por: d.monto_por === "compra" ? "compra" : "entrada",
      mensaje_motivo: d.mensaje_motivo || "",
      activo: !!d.activo,
      aplica_sobre: d.aplica_sobre === "base" ? "base" : "final",
      ofrecer_link: !!d.codigo_link,
      codigo: d.codigo_link || "",
      _link_corto: d.link_corto || null,
      fecha_inicio: aInputDateTime(d.fecha_inicio),
      fecha_fin: aInputDateTime(d.fecha_fin),
      max_usos: d.max_usos == null ? "" : String(d.max_usos),
      usos_por_cedula: d.usos_por_cedula == null ? "" : String(d.usos_por_cedula),
      usuarios: (d.usuarios || []).map((u) => u.id_admin),
      _codigo_link: d.codigo_link || null,
    });

  const cerrarForm = () => setForm(null);

  // El codigo de un descuento cuyo link/QR ya se compartio no se puede cambiar (romperia esos enlaces)
  const codigoBloqueado = !!(form && form._codigo_link && form._link_corto);
  const [generandoCodigo, setGenerandoCodigo] = useState(false);
  const generarCodigo = async () => {
    setGenerandoCodigo(true);
    try {
      const data = await GenerarCodigoDescuento();
      if (data?.success && data.codigo) setForm((f) => ({ ...f, codigo: data.codigo }));
      else toast(data?.message || "No se pudo generar el código", false);
    } catch (error) {
      logWithCallback(error);
      toast("No se pudo generar el código", false);
    } finally {
      setGenerandoCodigo(false);
    }
  };

  const setCampo = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const toggleUsuario = (idAdmin) =>
    setForm((f) => ({
      ...f,
      usuarios: f.usuarios.includes(idAdmin)
        ? f.usuarios.filter((x) => x !== idAdmin)
        : [...f.usuarios, idAdmin],
    }));

  const guardar = async () => {
    if (!form) return;
    const nombre = form.nombre.trim();
    const esMonto = form.tipo_descuento === "monto";
    const pct = Number(form.porcentaje);
    const monto = Number(String(form.monto_descuento).replace(",", "."));
    if (!nombre) return toast("Ponle un nombre al descuento", false);
    if (esMonto) {
      if (!(monto > 0 && monto <= 10000)) return toast("El monto debe ser mayor a $0 y menor a $10,000", false);
    } else if (!(pct > 0 && pct <= 100)) return toast("El porcentaje debe estar entre 0 y 100", false);

    const yaTeniaLink = !!form._codigo_link;
    // Un monto fijo siempre va por link / codigo
    const ofrecerLink = esMonto || form.ofrecer_link;
    const codigoEscrito = ofrecerLink ? limpiarCodigo(form.codigo) : "";
    if (codigoEscrito && !CODIGO_VALIDO.test(codigoEscrito)) {
      return toast("El código debe tener de 4 a 24 caracteres: solo letras, números, guion o guion bajo", false);
    }
    const parms = {
      ...(form.id ? { id: form.id } : { codigoEvento }),
      nombre,
      ...(esMonto
        ? { tipo_descuento: "monto", monto_descuento: monto, monto_por: form.monto_por === "compra" ? "compra" : "entrada" }
        : { tipo_descuento: "porcentaje", porcentaje: pct }),
      mensaje_motivo: form.mensaje_motivo.trim(),
      activo: !!form.activo,
      aplica_sobre: !esMonto && form.aplica_sobre === "base" ? "base" : "final",
      fecha_inicio: ofrecerLink && form.fecha_inicio ? form.fecha_inicio : "",
      fecha_fin: ofrecerLink && form.fecha_fin ? form.fecha_fin : "",
      max_usos: ofrecerLink && form.max_usos !== "" ? parseInt(form.max_usos, 10) : null,
      usos_por_cedula:
        ofrecerLink && form.usos_por_cedula !== ""
          ? parseInt(form.usos_por_cedula, 10)
          : null,
      usuarios: esMonto ? [] : form.usuarios,
      // Generar el codigo si se pidio link y aun no hay; quitarlo si se
      // desmarco el link en un descuento que si tenia.
      generar_link: ofrecerLink && !yaTeniaLink,
      quitar_link: !ofrecerLink && yaTeniaLink,
      // Solo se manda si lo escribieron (o generaron); vacio = el servidor genera uno solo / conserva el actual
      ...(codigoEscrito ? { codigo: codigoEscrito } : {}),
    };

    setGuardando(true);
    try {
      const data = await GuardarDescuentoEvento(parms);
      if (data?.success) {
        toast(form.id ? "Descuento actualizado" : "Descuento creado");
        cerrarForm();
        cargar();
      } else {
        toast(data?.message || "No se pudo guardar", false);
      }
    } catch (error) {
      logWithCallback(error);
      toast("No se pudo guardar el descuento", false);
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (d) => {
    if (!window.confirm(`Eliminar el descuento "${d.nombre}"? Los usos ya registrados se conservan.`))
      return;
    try {
      const data = await EliminarDescuentoEvento(d.id);
      if (data?.success) {
        toast("Descuento eliminado");
        cargar();
      } else {
        toast(data?.message || "No se pudo eliminar", false);
      }
    } catch (error) {
      logWithCallback(error);
      toast("No se pudo eliminar el descuento", false);
    }
  };

  const toggleActivo = async (d) => {
    try {
      // Se reenvia el registro completo (el backend hace UPDATE de todos
      // los campos); solo cambia `activo`. No se manda generar_link /
      // quitar_link, asi el codigo del link se conserva tal cual.
      const data = await GuardarDescuentoEvento({
        id: d.id,
        nombre: d.nombre,
        ...(d.tipo_descuento === "monto"
          ? { tipo_descuento: "monto", monto_descuento: Number(d.monto_descuento), monto_por: d.monto_por === "compra" ? "compra" : "entrada" }
          : { porcentaje: Number(d.porcentaje) }),
        mensaje_motivo: d.mensaje_motivo || "",
        activo: !d.activo,
        aplica_sobre: d.aplica_sobre === "base" ? "base" : "final",
        fecha_inicio: aInputDateTime(d.fecha_inicio),
        fecha_fin: aInputDateTime(d.fecha_fin),
        max_usos: d.max_usos == null ? null : Number(d.max_usos),
        usos_por_cedula: d.usos_por_cedula == null ? null : Number(d.usos_por_cedula),
        usuarios: (d.usuarios || []).map((u) => u.id_admin),
      });
      if (data?.success) cargar();
      else toast(data?.message || "No se pudo cambiar el estado", false);
    } catch (error) {
      logWithCallback(error);
      toast("No se pudo cambiar el estado", false);
    }
  };

  const toggleReporte = () => {
    const abrir = !reporteAbierto;
    setReporteAbierto(abrir);
    if (abrir && !reporte) {
      setCargandoReporte(true);
      ReporteDescuentosEvento(codigoEvento)
        .then((data) => setReporte(data?.success ? data : { resumen: {}, data: [] }))
        .catch((err) => { logWithCallback(err); setReporte({ resumen: {}, data: [] }); })
        .finally(() => setCargandoReporte(false));
    }
  };

  const copiarLink = (url, mensaje = "Link copiado") => {
    if (!url) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(
        () => toast(mensaje),
        () => toast("No se pudo copiar", false)
      );
    } else {
      window.prompt("Copia el link:", url);
    }
  };

  // Perfiles que venden (mismo criterio que la app de ventas). Se ponen
  // primero en la lista para que sea fácil marcarlos.
  const PERFILES_VENTA = ["vendedores", "vendedor_secundario", "admin", "super_admin", "suscriptores"];
  const usuariosOrdenados = useMemo(() => {
    const q = filtroUsuario.trim().toLowerCase();
    return [...usuarios]
      .filter((u) => {
        if (!q) return true;
        return (
          String(u.name || "").toLowerCase().includes(q) ||
          String(u.username || "").toLowerCase().includes(q) ||
          String(u.perfil || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const va = PERFILES_VENTA.indexOf(String(a.perfil || "").toLowerCase());
        const vb = PERFILES_VENTA.indexOf(String(b.perfil || "").toLowerCase());
        const ra = va === -1 ? 99 : va;
        const rb = vb === -1 ? 99 : vb;
        if (ra !== rb) return ra - rb;
        return String(a.name || a.username || "").localeCompare(String(b.name || b.username || ""));
      });
  }, [usuarios, filtroUsuario]);

  const nombreUsuario = (idAdmin) => {
    const u = usuarios.find((x) => x.id === idAdmin);
    return u ? u.name || u.username || `#${idAdmin}` : `#${idAdmin}`;
  };

  return (
    <div className="py-3">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <Typography variant="h6">Tipos de descuento</Typography>
        {!form && (
          <Button variant="contained" color="primary" size="small" onClick={abrirNuevo}>
            Nuevo descuento
          </Button>
        )}
      </div>
      <Typography variant="body2" className="mb-3">
        Descuentos en % que se aplican sobre el total de la venta. El vendedor marca uno por venta
        (solo los que tenga habilitados). Si activas "Ofrecer por link/QR", se genera un enlace
        público para este evento con vigencia y topes de uso.
        <br />
        <strong>Para habilitar vendedores</strong>, usa "Nuevo descuento" o "Editar" y marca los
        usuarios en la lista "Vendedores autorizados".
      </Typography>

      {/* ---- Formulario ---- */}
      {form && (
        <div className="card card-body mb-4">
          <div className="row g-2">
            <div className="col-12 col-md-6 mb-2">
              <label className="form-label mb-1">Nombre *</label>
              <input
                className="form-control form-control-sm"
                value={form.nombre}
                onChange={(e) => setCampo("nombre", e.target.value)}
                placeholder="Ej: Promo radio X"
              />
            </div>
            <div className="col-12 mb-2">
              <label className="form-label mb-1 d-block">Tipo de descuento</label>
              <div className="d-flex flex-wrap gap-3">
                <label className="d-flex align-items-center gap-2 mb-0" style={{ cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="tipo_descuento"
                    checked={form.tipo_descuento !== "monto"}
                    onChange={() => setCampo("tipo_descuento", "porcentaje")}
                  />
                  <span>Porcentaje <small className="text-muted">(ej. 10% menos)</small></span>
                </label>
                <label className="d-flex align-items-center gap-2 mb-0" style={{ cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="tipo_descuento"
                    checked={form.tipo_descuento === "monto"}
                    onChange={() => setForm((f) => ({ ...f, tipo_descuento: "monto", ofrecer_link: true }))}
                  />
                  <span>Monto fijo en dólares <small className="text-muted">(ej. $10 menos)</small></span>
                </label>
              </div>
            </div>
            {form.tipo_descuento === "monto" ? (
              <>
                <div className="col-6 col-md-3 mb-2">
                  <label className="form-label mb-1" htmlFor="descMonto">Monto a descontar *</label>
                  <div className="input-group input-group-sm">
                    <span className="input-group-text">$</span>
                    <input
                      id="descMonto"
                      type="number"
                      step="0.01"
                      min="0"
                      className="form-control"
                      value={form.monto_descuento}
                      onChange={(e) => setCampo("monto_descuento", e.target.value)}
                    />
                  </div>
                </div>
                <div className="col-6 col-md-3 mb-2">
                  <label className="form-label mb-1" htmlFor="descMontoPor">Se descuenta</label>
                  <select
                    id="descMontoPor"
                    className="form-control form-control-sm"
                    value={form.monto_por === "compra" ? "compra" : "entrada"}
                    onChange={(e) => setCampo("monto_por", e.target.value)}
                  >
                    <option value="entrada">Por cada entrada</option>
                    <option value="compra">Una vez por compra</option>
                  </select>
                </div>
              </>
            ) : (
              <div className="col-6 col-md-3 mb-2">
                <label className="form-label mb-1">Porcentaje *</label>
                <div className="input-group input-group-sm">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    className="form-control"
                    value={form.porcentaje}
                    onChange={(e) => setCampo("porcentaje", e.target.value)}
                  />
                  <span className="input-group-text">%</span>
                </div>
              </div>
            )}
            <div className="col-6 col-md-3 mb-2 d-flex align-items-end">
              <label className="d-flex align-items-center gap-2" style={{ cursor: "pointer", marginBottom: 6 }}>
                <input
                  type="checkbox"
                  checked={form.activo}
                  onChange={(e) => setCampo("activo", e.target.checked)}
                />
                <span>Activo <small className="text-muted">(disponible para vender)</small></span>
              </label>
            </div>

            {form.tipo_descuento === "monto" ? (
              <div className="col-12 mb-2">
                <small className="text-muted">
                  El monto se resta del <b>total final</b> que paga el cliente (nunca baja de $0). Solo se ofrece por
                  link / código de descuento: no aparece en la lista de los vendedores.
                </small>
              </div>
            ) : (
            <div className="col-12 mb-2">
              <label className="form-label mb-1 d-block">¿Sobre qué se aplica el %?</label>
              <div className="d-flex flex-wrap gap-3">
                <label className="d-flex align-items-center gap-2 mb-0" style={{ cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="aplica_sobre"
                    checked={form.aplica_sobre !== "base"}
                    onChange={() => setCampo("aplica_sobre", "final")}
                  />
                  <span>Precio final <small className="text-muted">(precio + IVA + comisiones, como siempre)</small></span>
                </label>
                <label className="d-flex align-items-center gap-2 mb-0" style={{ cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="aplica_sobre"
                    checked={form.aplica_sobre === "base"}
                    onChange={() => setCampo("aplica_sobre", "base")}
                  />
                  <span>Precio base <small className="text-muted">(solo el precio del boleto; IVA y comisiones se calculan después, sobre el precio ya rebajado)</small></span>
                </label>
              </div>
            </div>
            )}

            <div className="col-12 mb-2">
              <label className="form-label mb-1">
                Mensaje / motivo (se muestra al cliente que entra por el link)
              </label>
              <textarea
                className="form-control form-control-sm"
                rows={3}
                maxLength={400}
                value={form.mensaje_motivo}
                onChange={(e) => setCampo("mensaje_motivo", e.target.value)}
                placeholder="Ej: 🎉 Obtuviste un 10% de descuento por ser oyente de Radio X"
              />
              <small className="text-muted">
                Puedes usar emojis y varias líneas (Enter): el cliente lo verá igual que lo escribes. Máximo 400 caracteres.
              </small>
            </div>

            <div className="col-12 mb-1">
              <label className="d-flex align-items-center gap-2" style={{ cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={form.ofrecer_link || form.tipo_descuento === "monto"}
                  disabled={form.tipo_descuento === "monto"}
                  onChange={(e) => setCampo("ofrecer_link", e.target.checked)}
                />
                <span>Ofrecer por link / QR público y código de descuento{form.tipo_descuento === "monto" ? " (obligatorio en un monto fijo)" : ""}</span>
              </label>
            </div>

            {(form.ofrecer_link || form.tipo_descuento === "monto") && (
              <div className="row g-2 mx-0 mb-2 p-2 rounded" style={{ background: "#f6f7fb" }}>
                <div className="col-12">
                  <label className="form-label mb-1">Código de descuento</label>
                  <div className="input-group input-group-sm">
                    <input
                      type="text"
                      className="form-control"
                      style={{ textTransform: "uppercase" }}
                      maxLength={24}
                      value={form.codigo}
                      disabled={codigoBloqueado}
                      onChange={(e) => setCampo("codigo", limpiarCodigo(e.target.value))}
                      placeholder="Ej: TICKETS1234 (vacío = se genera solo)"
                    />
                    <button
                      type="button"
                      className="btn btn-outline-secondary"
                      disabled={codigoBloqueado || generandoCodigo}
                      onClick={generarCodigo}
                    >
                      {generandoCodigo ? "..." : "Generar"}
                    </button>
                  </div>
                  <small className="text-muted">
                    {codigoBloqueado
                      ? "Este código ya se compartió en un link/QR, por eso no se puede cambiar."
                      : "Es el que el cliente escribe en el evento (y va dentro del link/QR). No se puede repetir en ningún otro descuento."}
                  </small>
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label mb-1">Válido desde</label>
                  <input
                    type="datetime-local"
                    className="form-control form-control-sm"
                    value={form.fecha_inicio}
                    onChange={(e) => setCampo("fecha_inicio", e.target.value)}
                  />
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label mb-1">Caduca</label>
                  <input
                    type="datetime-local"
                    className="form-control form-control-sm"
                    value={form.fecha_fin}
                    onChange={(e) => setCampo("fecha_fin", e.target.value)}
                  />
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label mb-1">Máx. usos (total)</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control form-control-sm"
                    value={form.max_usos}
                    onChange={(e) => setCampo("max_usos", e.target.value)}
                    placeholder="sin tope"
                  />
                </div>
                <div className="col-6 col-md-3">
                  <label className="form-label mb-1">Usos por cédula</label>
                  <input
                    type="number"
                    min="1"
                    className="form-control form-control-sm"
                    value={form.usos_por_cedula}
                    onChange={(e) => setCampo("usos_por_cedula", e.target.value)}
                    placeholder="sin tope"
                  />
                </div>
              </div>
            )}

            {form.tipo_descuento !== "monto" && (
            <div className="col-12 mb-2">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <label className="form-label mb-0">
                  Vendedores autorizados a aplicarlo
                  {form.usuarios.length > 0 && (
                    <span className="badge bg-primary ms-2">{form.usuarios.length}</span>
                  )}
                </label>
                {usuariosEstado === "ok" && usuarios.length > 0 && (
                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-0"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          usuarios: [...new Set([...f.usuarios, ...usuariosOrdenados.map((u) => u.id)])],
                        }))
                      }
                    >
                      Marcar todos{filtroUsuario ? " (filtrados)" : ""}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-link p-0 text-danger"
                      onClick={() => setForm((f) => ({ ...f, usuarios: [] }))}
                    >
                      Quitar todos
                    </button>
                  </div>
                )}
              </div>

              {usuariosEstado === "ok" && usuarios.length > 6 && (
                <input
                  className="form-control form-control-sm mb-1"
                  placeholder="Buscar por nombre, usuario o perfil…"
                  value={filtroUsuario}
                  onChange={(e) => setFiltroUsuario(e.target.value)}
                />
              )}

              <div className="border rounded p-2" style={{ maxHeight: 200, overflowY: "auto" }}>
                {usuariosEstado === "loading" && (
                  <small className="text-muted">Cargando usuarios…</small>
                )}
                {usuariosEstado === "error" && (
                  <div className="d-flex align-items-center gap-2">
                    <small className="text-danger">No se pudo cargar la lista de usuarios.</small>
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={cargarUsuarios}>
                      Reintentar
                    </button>
                  </div>
                )}
                {usuariosEstado === "ok" && usuarios.length === 0 && (
                  <small className="text-muted">No hay usuarios registrados.</small>
                )}
                {usuariosEstado === "ok" && usuarios.length > 0 && usuariosOrdenados.length === 0 && (
                  <small className="text-muted">Ningún usuario coincide con la búsqueda.</small>
                )}
                {usuariosOrdenados.map((u) => (
                  <label
                    key={u.id}
                    className="d-flex align-items-center gap-2 py-1"
                    style={{ cursor: "pointer", marginBottom: 0 }}
                  >
                    <input
                      type="checkbox"
                      checked={form.usuarios.includes(u.id)}
                      onChange={() => toggleUsuario(u.id)}
                    />
                    <span>
                      {u.name || u.username || `#${u.id}`}{" "}
                      <small className="text-muted">({u.perfil || "sin perfil"})</small>
                    </span>
                  </label>
                ))}
              </div>
              <small className="text-muted">
                Si no marcas a nadie, ningún vendedor podrá aplicarlo a mano (solo funcionaría por
                link).
              </small>
            </div>
            )}
          </div>

          <div className="d-flex gap-2 mt-2">
            <Button variant="contained" color="success" size="small" onClick={guardar} disabled={guardando}>
              {guardando ? "Guardando..." : "Guardar"}
            </Button>
            <Button variant="outlined" color="secondary" size="small" onClick={cerrarForm} disabled={guardando}>
              Cancelar
            </Button>
          </div>
        </div>
      )}

      {/* ---- Lista ---- */}
      {cargando && <Typography variant="body2">Cargando...</Typography>}
      {!cargando && lista.length === 0 && !form && (
        <Typography variant="body2">Todavía no hay descuentos para este evento.</Typography>
      )}

      {lista.length > 0 && (
        <div className="table-responsive">
          <table className="table table-sm align-middle">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>%</th>
                <th>Sobre</th>
                <th>Estado</th>
                <th>Link / QR</th>
                <th>Vigencia</th>
                <th>Usos</th>
                <th>Vendedores</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {lista.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div className="fw-bold">{d.nombre}</div>
                    {d.mensaje_motivo && (
                      <small className="text-muted" style={{ whiteSpace: "pre-line" }}>{d.mensaje_motivo}</small>
                    )}
                  </td>
                  <td>{valorDescuento(d)}</td>
                  <td>
                    {d.tipo_descuento === "monto"
                      ? <small className="badge bg-secondary">Final</small>
                      : d.aplica_sobre === "base"
                      ? <small className="badge bg-info text-dark">Base</small>
                      : <small className="badge bg-secondary">Final</small>}
                  </td>
                  <td>
                    <button
                      className={`btn btn-sm ${d.activo ? "btn-success" : "btn-outline-secondary"}`}
                      onClick={() => toggleActivo(d)}
                    >
                      {d.activo ? "Activo" : "Inactivo"}
                    </button>
                  </td>
                  <td>
                    {d.codigo_link ? (
                      <div className="d-flex flex-column gap-1">
                        <div className="d-flex align-items-center gap-1">
                          <small className="text-muted">Código:</small>
                          <code>{d.codigo_link}</code>
                          <button
                            className="btn btn-sm btn-link p-0"
                            title="Copiar el código"
                            onClick={() => copiarLink(d.codigo_link, "Código copiado")}
                          >
                            Copiar
                          </button>
                        </div>
                        <div className="d-flex gap-1">
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => copiarLink(d.link_corto)}
                            disabled={!d.link_corto}
                          >
                            Copiar link
                          </button>
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => setQrVisible((q) => ({ ...q, [d.id]: !q[d.id] }))}
                            disabled={!d.link_corto}
                          >
                            {qrVisible[d.id] ? "Ocultar QR" : "Ver QR"}
                          </button>
                        </div>
                        {/* Link corto ya generado (una sola vez, ver el useEffect de
                            generandoLinkCorto) -- se muestra siempre, no hace falta
                            volver a pedirlo para copiarlo o compartirlo a mano. */}
                        {d.link_corto ? (
                          <small>{d.link_corto}</small>
                        ) : (
                          <small className="text-muted">
                            {generandoLinkCorto[d.id] ? "Generando link corto…" : "Link corto no disponible"}
                          </small>
                        )}
                        {qrVisible[d.id] && d.link_corto && (
                          <div className="mt-1">
                            <QRCodeCanvas value={d.link_corto} size={128} />
                          </div>
                        )}
                      </div>
                    ) : (
                      <small className="text-muted">—</small>
                    )}
                  </td>
                  <td>
                    {d.codigo_link ? (
                      <small>
                        {d.fecha_inicio ? `Desde ${aInputDateTime(d.fecha_inicio).replace("T", " ")}` : "Sin inicio"}
                        <br />
                        {d.fecha_fin ? `Hasta ${aInputDateTime(d.fecha_fin).replace("T", " ")}` : "Sin caducidad"}
                      </small>
                    ) : (
                      <small className="text-muted">—</small>
                    )}
                  </td>
                  <td>
                    <small>
                      {d.usos_validos ?? 0}
                      {d.max_usos != null ? ` / ${d.max_usos}` : ""}
                      {d.usos_por_cedula != null ? ` · ${d.usos_por_cedula}/céd.` : ""}
                    </small>
                  </td>
                  <td>
                    {(d.usuarios || []).length === 0 ? (
                      <small className="text-muted">nadie</small>
                    ) : (
                      <small>
                        {(d.usuarios || [])
                          .map((u) => u.nombre || nombreUsuario(u.id_admin))
                          .join(", ")}
                      </small>
                    )}
                  </td>
                  <td className="text-nowrap">
                    <button className="btn btn-sm btn-outline-primary me-1" onClick={() => abrirEdicion(d)}>
                      Editar
                    </button>
                    <button className="btn btn-sm btn-outline-danger" onClick={() => eliminar(d)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ---- Reporte de usos ---- */}
      <div className="mt-4">
        <button className="btn btn-sm btn-outline-secondary" onClick={toggleReporte}>
          {reporteAbierto ? "Ocultar reporte de usos" : "Ver reporte de usos"}
        </button>

        {reporteAbierto && (
          <div className="mt-2">
            {cargandoReporte && <Typography variant="body2">Cargando reporte...</Typography>}
            {!cargandoReporte && reporte && (
              <>
                <div className="d-flex flex-wrap gap-3 mb-2" style={{ fontSize: "0.85rem" }}>
                  <span>Usos vigentes: <strong>{reporte.resumen?.usos_vigentes ?? 0}</strong></span>
                  <span>Pagados: <strong>{reporte.resumen?.usos_pagados ?? 0}</strong></span>
                  <span>Anulados: <strong>{reporte.resumen?.usos_anulados ?? 0}</strong></span>
                  <span>Descontado (pagado): <strong>${Number(reporte.resumen?.monto_descontado_pagado || 0).toFixed(2)}</strong></span>
                  <span>Descontado (vigente): <strong>${Number(reporte.resumen?.monto_descontado_vigente || 0).toFixed(2)}</strong></span>
                </div>
                {(reporte.data || []).length === 0 ? (
                  <Typography variant="body2">Todavía no se ha usado ningún descuento.</Typography>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm">
                      <thead>
                        <tr>
                          <th>Fecha</th>
                          <th>Compra</th>
                          <th>Cliente</th>
                          <th>Descuento</th>
                          <th>Origen</th>
                          <th>%</th>
                          <th>Descontado</th>
                          <th>Pago</th>
                          <th>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(reporte.data || []).map((r) => (
                          <tr key={r.id} className={r.vigente ? "" : "text-muted"}>
                            <td><small>{String(r.fecha || "").replace("T", " ").slice(0, 16)}</small></td>
                            <td>#{r.id_registraCompra}</td>
                            <td><small>{r.nombreCompleto || r.cedula || "—"}</small></td>
                            <td><small>{r.descuento_nombre}</small></td>
                            <td><small>{r.origen === "link" ? `link${r.codigo_link ? " " + r.codigo_link : ""}` : "vendedor"}</small></td>
                            <td>{Number(r.porcentaje) > 0 ? `${Number(r.porcentaje)}%` : "monto fijo"}</td>
                            <td>${Number(r.monto).toFixed(2)}</td>
                            <td><small>{r.forma_pago || "—"}</small></td>
                            <td><small>{r.anulado ? "Uso anulado" : (r.estado_pago || "—")}</small></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default DescuentosPanel;
