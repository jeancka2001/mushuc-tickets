import React, { useState } from "react";

// Direccion exacta del evento (columna eventos.direccion_exacta, opcional).
// En la pagina publica se muestra en vez del lugar (nombre del espacio), con enlace a Google Maps.
// Si el evento no la tiene, se ve el lugar como siempre.

export const MAX_DIRECCION = 300;

export const limpiarDireccion = (v) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_DIRECCION);

export function enlaceMapa(evento = {}) {
  const direccion = limpiarDireccion(evento.direccion_exacta);
  if (!direccion) return null;
  const ciudad = String(evento.cuidadConcert || "").trim();
  const consulta = ciudad && !direccion.toLowerCase().includes(ciudad.toLowerCase()) ? `${direccion}, ${ciudad}` : direccion;
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(consulta);
}

// Texto del "Lugar" de la pagina publica
export const LugarEvento = ({ evento = {} }) => {
  const direccion = limpiarDireccion(evento.direccion_exacta);
  if (!direccion) return <>{evento.lugarConcierto}</>;
  return (
    <a href={enlaceMapa(evento)} target="_blank" rel="noopener noreferrer" className="lugar-evento-direccion"
      style={{ color: "inherit", textDecoration: "underline" }} title="Ver en Google Maps">
      {direccion}
    </a>
  );
};

// Campo del panel (crear / editar evento): un boton que abre el input de la direccion exacta
export const CampoDireccionExacta = ({ valor, onChange }) => {
  const [abierto, setAbierto] = useState(false);
  const visible = abierto || !!String(valor || "").trim();
  if (!visible) {
    return (
      <div className="col-12 mb-3">
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => setAbierto(true)}>
          <i className="bi bi-geo-alt-fill"></i> Agregar dirección exacta
        </button>
      </div>
    );
  }
  return (
    <div className="col-12">
      <label className="form-label">Dirección exacta <small className="text-muted">(se muestra en la página en vez del lugar)</small></label>
      <div className="input-group mb-3">
        <div className="input-group-prepend">
          <span className="input-group-text"><i className="bi bi-geo-alt-fill"></i></span>
        </div>
        <input type="text" name="direccion_exacta" className="form-control" maxLength={MAX_DIRECCION}
          value={valor || ""} onChange={(e) => onChange(e.target.value)}
          placeholder="Ej: Av. Amazonas N24-03 y Colón, junto al parque" />
        <button type="button" className="btn btn-outline-secondary" title="Quitar dirección"
          onClick={() => { onChange(""); setAbierto(false); }}>
          Quitar
        </button>
      </div>
    </div>
  );
};

export default LugarEvento;
