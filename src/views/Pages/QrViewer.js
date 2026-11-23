import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, Card, CardContent, FormControl, InputLabel, MenuItem, Select, Typography } from "@mui/material";
import { QRCodeCanvas } from "qrcode.react";
import * as XLSX from "xlsx";
import { ListarEventos, FiltrarConcierto } from "utils/Querypanel";
import { logWithCallback } from "utilsstile.js/style";
import { Triangle } from "views/Components/Loadable/TriangleTicket";

const canon = (s) => String(s || "")
  .toLowerCase()
  .trim()
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '') // remove accents
  .replace(/\s+/g, ' ') // collapse spaces
  .replace(/[\s/]+/g, ' '); // unify separators
 
const keyMatch = (obj, keys) => { 
  const map = Object.keys(obj).reduce((acc, k) => {
    acc[canon(k)] = obj[k]; 
    return acc;
  }, {});
  for (const k of keys) {
    const ck = canon(k);
    if (map.hasOwnProperty(ck)) return map[ck];
  }
  return undefined;
};

function QrViewer() {
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState("");
  const [eventTickets, setEventTickets] = useState([]);
  const [docRows, setDocRows] = useState([]);
  const [docQrs, setDocQrs] = useState([]);
  const [isParsing, setIsParsing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const fileInputRef = useRef(null);
  const [detectedCols, setDetectedCols] = useState({ codigo: "", seccion: "", asiento: "" });

  useEffect(() => {
    (async () => {
      try {
        const data = await ListarEventos();
        const list = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);
        // Normalize expected fields: nombreConcierto
        const normalized = list.map(e => ({
          nombre: e.nombreConcierto || e.nombreconcert || e.nombre || "",
          codigoEvento: e.codigoEvento || e.codigo || e.id || ""
        })).filter(e => e.nombre);
        setEvents(normalized);
        if (normalized.length) setSelectedEvent(normalized[0].nombre);
      } catch (err) {
        logWithCallback(err);
        setEvents([]);
      }
    })();
  }, []);

  useEffect(() => {
    if (!selectedEvent) return;
    (async () => {
      try {
        const datos = await FiltrarConcierto(selectedEvent);
        const list = Array.isArray(datos) ? datos : (Array.isArray(datos?.data) ? datos.data : []);
        const mapped = list.map(e => ({
          qr: e.qr || e.QR || e.codigo || "",
          cedula: e.cedula || "",
          localidad: e.localidad || e.nombreLocalidad || ""
        })).filter(e => e.qr);
        setEventTickets(mapped);
      } catch (err) {
        logWithCallback(err);
        setEventTickets([]);
      }
    })();
  }, [selectedEvent]);

  const handleFilePick = () => fileInputRef.current?.click();

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setIsParsing(true);
      setDocQrs([]);
      const data = await file.arrayBuffer();
      const wb = XLSX.read(data, { type: "array" });
      const wsName = wb.SheetNames[0];
      const ws = wb.Sheets[wsName];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: "" });
      const headers = Object.keys(rows[0] || {});
      const headersC = headers.map(h => canon(h));
      const codeKeys = ["codigo de barras", "codigodebarras", "codigo_barras", "codigo barras", "codigo", "barcode", "codigo qr", "codigoqr", "qr"]; 
      const seccionKeys = ["seccion", "section", "seccion/sala"]; 
      const asientoKeys = ["fila/asiento", "fila", "asiento", "fila_asiento", "row", "seat"]; 
      const codigoCol = headers.find((h, i) => codeKeys.map(canon).includes(headersC[i])) || "";
      const seccionCol = headers.find((h, i) => seccionKeys.map(canon).includes(headersC[i])) || "";
      const asientoCol = headers.find((h, i) => asientoKeys.map(canon).includes(headersC[i])) || "";
      setDetectedCols({ codigo: codigoCol, seccion: seccionCol, asiento: asientoCol });
      setDocRows(rows);
    } catch (err) {
      logWithCallback(err);
      setDocRows([]);
      setDocQrs([]);
    } finally {
      setIsParsing(false);
      // reset input to allow re-upload same file
      e.target.value = "";
    }
  };

  const clearDoc = () => setDocQrs([]);

  const handleGenerate = () => {
    if (!docRows.length) return;
    setIsGenerating(true);
    try {
      const codeKeys = ["codigo de barras", "codigodebarras", "codigo_barras", "codigo", "barcode", "qr", "codigo qr"]; 
      const seccionKeys = ["seccion", "section"]; 
      const asientoKeys = ["fila/asiento", "fila", "asiento", "fila_asiento", "row", "seat"]; 
      const parsed = docRows.map(r => ({
        qr: keyMatch(r, codeKeys) || "",
        seccion: keyMatch(r, seccionKeys) || "",
        asiento: keyMatch(r, asientoKeys) || ""
      })).filter(r => r.qr);
      setDocQrs(parsed);
    } catch (err) {
      logWithCallback(err);
      setDocQrs([]);
    } finally {
      setIsGenerating(false);
    }
  };

  const EventSelector = useMemo(() => (
    <FormControl fullWidth size="small">
      <InputLabel id="event-select-label">Evento</InputLabel>
      <Select
        labelId="event-select-label"
        value={selectedEvent}
        label="Evento"
        onChange={(ev) => setSelectedEvent(ev.target.value)}
      >
        {events.map((ev, idx) => (
          <MenuItem key={idx} value={ev.nombre}>{ev.nombre}</MenuItem>
        ))}
      </Select>
    </FormControl>
  ), [events, selectedEvent]);

  return (
    <div className="container-fluid">
      {(isParsing || isGenerating) && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000
        }}>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <Triangle height="80" width="80" color="#4fa94d" ariaLabel="triangle-loading" visible={true} />
            <Typography variant="body1" className="text-light mt-2">
              {isParsing ? 'Leyendo documento...' : 'Generando QRs...'}
            </Typography>
          </div>
        </div>
      )}
      <div className="row">
        <div className="col-12">
          <div className="card text-left">
            <div className="card-header d-flex justify-content-between align-items-center">
              <span>Visualizador de Códigos QR</span>
              <div className="d-flex gap-2">
                <Button variant="contained" color="primary" onClick={handleFilePick}>Cargar Excel</Button>
                <Button variant="outlined" color="secondary" onClick={clearDoc}>Limpiar documento</Button>
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls" className="d-none" onChange={handleFileChange} />
              </div>
            </div>
            <div className="card-body">
              <div className="row g-3">
                {/* <div className="col-12 col-md-6">
                  <Typography variant="h6" className="mb-2">Evento seleccionado</Typography>
                  {EventSelector}
                  <div className="row mt-3">
                    {eventTickets.length === 0 && (
                      <div className="col-12"><small>No hay QRs para este evento.</small></div>
                    )}
                    {eventTickets.map((t, idx) => (
                      <div key={`evqr-${idx}`} className="col-6 col-md-4 col-lg-3 text-center mb-3">
                        <Card>
                          <CardContent>
                            <div className="d-flex justify-content-center">
                              <QRCodeCanvas value={t.qr} size={140} />
                            </div>
                            <div className="mt-2"><small>{t.cedula}</small><br /><small>{t.localidad}</small></div>
                          </CardContent>
                        </Card>
                      </div>
                    ))}
                  </div>
                </div> */}
                <div className="col-12 col-md-6">
                  <Typography variant="h6" className="mb-2">Documento Excel</Typography>
                  <Typography variant="body2" className="mb-2">
                    Columnas esperadas: "Código de barras", "Sección", "Fila/Asiento". Se detectan cabeceras similares automáticamente.
                  </Typography>
                  {docRows.length > 0 && (
                    <div className="mb-2">
                      <Typography variant="caption">
                        Detectado: Código = {detectedCols.codigo || 'no encontrado'}, Sección = {detectedCols.seccion || 'no encontrado'}, Fila/Asiento = {detectedCols.asiento || 'no encontrado'}
                      </Typography>
                      <div className="d-flex gap-2 mt-2">
                        <Button size="small" variant="contained" color="success" onClick={handleGenerate}>Generar QRs</Button>
                      </div>
                    </div>
                  )}
                  <div className="row mt-2">
                    {docQrs.length === 0 && (
                      <div className="col-12"><small>Sube un archivo para visualizar QRs.</small></div>
                    )}
                    {docQrs.map((t, idx) => (
                      <div key={`docqr-${idx}`} className="col-6 col-md-4 col-lg-3 text-center mb-3">
                        <Card>
                          <CardContent>
                            <div className="d-flex justify-content-center">
                              <QRCodeCanvas value={t.qr} size={140} />
                            </div>
                            <div className="mt-2"><small>{t.seccion}</small><br /><small>{t.asiento}</small></div>
                          </CardContent>
                        </Card>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default QrViewer;
