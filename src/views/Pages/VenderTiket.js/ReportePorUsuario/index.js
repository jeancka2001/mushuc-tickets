import React, { useMemo, useState } from "react";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import { Box, Chip, Typography } from "@mui/material";
import LinearProgress from "@mui/material/LinearProgress";
import Button from "@mui/material/Button";
import { FileDownload } from "@mui/icons-material";
import moment from "moment";
import * as XLSX from "xlsx";
import FileSaver from "file-saver";
import { ReporteVentasUsuario } from "utils/pagos/Queripagos";
import { ListarVentasSinRegistro } from "utils/VentasSinRegistroQuery";
import CuadroVentasSinRegistro from "../VentasSinRegistro/CuadroVentasSinRegistro";

/* ---------------------------------------------------------------------------
 * Reporte de ventas por usuario
 * - "Operadores": quienes vendieron (usuarios admin).
 * - "Autogestion": clientes/suscriptores que compraron por si solos, unificados.
 * - Solo "Pagado" suma dinero (total_pago: lo cobrado). Pendiente / Comprobar / Expirado
 *   van en columnas aparte.
 * El backend (reporte_ventas_usuario) procesa TODO el rango sin paginar.
 * ------------------------------------------------------------------------- */

const f2 = (n) => (Number(n) || 0).toFixed(2);
const ESTADOS_OTROS = ["pendiente", "comprobar", "expirado"];

function sumaOtros(u) {
  return ESTADOS_OTROS.reduce(
    (acc, k) => {
      const b = (u && u[k]) || {};
      return {
        compras: acc.compras + (b.compras || 0),
        boletos: acc.boletos + (b.boletos || 0),
        monto: acc.monto + (b.monto || 0),
      };
    },
    { compras: 0, boletos: 0, monto: 0 }
  );
}

function DetallePanel({ usuario }) {
  return (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        gap: 3,
        p: 2,
        bgcolor: "#f7f7f9",
      }}
    >
      <div style={{ minWidth: 260, flex: 1 }}>
        <Typography variant="subtitle2" gutterBottom>
          Por evento (pagados)
        </Typography>
        <table className="table table-sm table-bordered bg-white mb-0">
          <thead>
            <tr>
              <th>Evento</th>
              <th className="text-end">Compras</th>
              <th className="text-end">Boletos</th>
              <th className="text-end">Total $</th>
            </tr>
          </thead>
          <tbody>
            {(usuario.eventos || []).map((e, i) => (
              <tr key={i}>
                <td>{e.evento}</td>
                <td className="text-end">{e.compras}</td>
                <td className="text-end">{e.boletos}</td>
                <td className="text-end">{f2(e.monto)}</td>
              </tr>
            ))}
            {(usuario.eventos || []).length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-muted">
                  Sin datos
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ minWidth: 220, flex: 1 }}>
        <Typography variant="subtitle2" gutterBottom>
          Por localidad (pagados)
        </Typography>
        <table className="table table-sm table-bordered bg-white mb-0">
          <thead>
            <tr>
              <th>Localidad</th>
              <th className="text-end">Boletos</th>
            </tr>
          </thead>
          <tbody>
            {(usuario.localidades || []).map((l, i) => (
              <tr key={i}>
                <td>{l.localidad}</td>
                <td className="text-end">{l.boletos}</td>
              </tr>
            ))}
            {(usuario.localidades || []).length === 0 && (
              <tr>
                <td colSpan={2} className="text-center text-muted">
                  Sin datos
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ minWidth: 240, flex: 1 }}>
        <Typography variant="subtitle2" gutterBottom>
          Por metodo de pago (pagados)
        </Typography>
        <table className="table table-sm table-bordered bg-white mb-0">
          <thead>
            <tr>
              <th>Metodo</th>
              <th className="text-end">Compras</th>
              <th className="text-end">Boletos</th>
              <th className="text-end">Total $</th>
            </tr>
          </thead>
          <tbody>
            {(usuario.formas_pago || []).map((fp, i) => (
              <tr key={i}>
                <td>{fp.forma}</td>
                <td className="text-end">{fp.compras}</td>
                <td className="text-end">{fp.boletos}</td>
                <td className="text-end">{f2(fp.monto)}</td>
              </tr>
            ))}
            {(usuario.formas_pago || []).length === 0 && (
              <tr>
                <td colSpan={4} className="text-center text-muted">
                  Sin datos
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div style={{ minWidth: 260, flex: 1 }}>
        <Typography variant="subtitle2" gutterBottom>
          Otros estados (no suman al total)
        </Typography>
        <table className="table table-sm table-bordered bg-white mb-0">
          <thead>
            <tr>
              <th>Estado</th>
              <th className="text-end">Compras</th>
              <th className="text-end">Boletos</th>
              <th className="text-end">Monto $</th>
            </tr>
          </thead>
          <tbody>
            {ESTADOS_OTROS.map((k) => (
              <tr key={k}>
                <td className="text-capitalize">{k}</td>
                <td className="text-end">{usuario[k]?.compras || 0}</td>
                <td className="text-end">{usuario[k]?.boletos || 0}</td>
                <td className="text-end">{f2(usuario[k]?.monto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  );
}

const columnas = [
  { accessorKey: "nombre", header: "Usuario", size: 200 },
  {
    accessorKey: "perfil",
    header: "Rol",
    size: 110,
    Cell: ({ cell }) =>
      cell.getValue() ? (
        <Chip label={cell.getValue()} size="small" variant="outlined" />
      ) : (
        "—"
      ),
  },
  {
    id: "compras",
    header: "Compras",
    size: 90,
    accessorFn: (r) => r.pagado?.compras || 0,
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
  {
    id: "boletos",
    header: "Boletos",
    size: 90,
    accessorFn: (r) => r.pagado?.boletos || 0,
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
  {
    id: "n_eventos",
    header: "Eventos",
    size: 80,
    accessorFn: (r) => r.n_eventos || 0,
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
  {
    id: "n_localidades",
    header: "Localidades",
    size: 90,
    accessorFn: (r) => r.n_localidades || 0,
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
  {
    id: "total",
    header: "Total $ (pagado)",
    size: 120,
    accessorFn: (r) => r.pagado?.monto || 0,
    Cell: ({ cell }) => <strong>{f2(cell.getValue())}</strong>,
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
  {
    id: "comision",
    header: "Comision $",
    size: 100,
    accessorFn: (r) => r.pagado?.comision || 0,
    Cell: ({ cell }) => f2(cell.getValue()),
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
  {
    id: "otros_compras",
    header: "Otros: compras",
    size: 100,
    accessorFn: (r) => sumaOtros(r).compras,
    Cell: ({ cell }) => (
      <span className="text-muted">{cell.getValue()}</span>
    ),
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
  {
    id: "otros_boletos",
    header: "Otros: boletos",
    size: 100,
    accessorFn: (r) => sumaOtros(r).boletos,
    Cell: ({ cell }) => (
      <span className="text-muted">{cell.getValue()}</span>
    ),
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
  {
    id: "otros_monto",
    header: "Otros: monto $",
    size: 110,
    accessorFn: (r) => sumaOtros(r).monto,
    Cell: ({ cell }) => (
      <span className="text-muted">{f2(cell.getValue())}</span>
    ),
    muiTableBodyCellProps: { align: "right" },
    muiTableHeadCellProps: { align: "right" },
  },
];

function TablaUsuarios({ titulo, filas, cargando }) {
  return (
    <div className="my-3">
      <MaterialReactTable
        columns={columnas}
        data={filas || []}
        localization={MRT_Localization_ES}
        enableGlobalFilter
        enableColumnFilters
        enableStickyHeader
        initialState={{
          density: "compact",
          showColumnFilters: false,
          sorting: [{ id: "total", desc: true }],
        }}
        state={{ isLoading: cargando }}
        renderDetailPanel={({ row }) => <DetallePanel usuario={row.original} />}
        renderTopToolbarCustomActions={() => (
          <Typography variant="subtitle1" sx={{ fontWeight: 600, px: 1 }}>
            {titulo} ({(filas || []).length})
          </Typography>
        )}
        muiTableProps={{ sx: { tableLayout: "flex" } }}
      />
    </div>
  );
}

function Kpi({ label, value, sub }) {
  return (
    <div className="card text-center" style={{ minWidth: 150, flex: 1 }}>
      <div className="card-body p-2">
        <div className="text-muted" style={{ fontSize: 12 }}>
          {label}
        </div>
        <div style={{ fontSize: 20, fontWeight: 700 }}>{value}</div>
        {sub != null && (
          <div className="text-muted" style={{ fontSize: 11 }}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

export default function ReportePorUsuario() {
  const hoy = moment().format("YYYY-MM-DD");
  const inicioMes = moment().startOf("month").format("YYYY-MM-DD");

  const [desde, setDesde] = useState(inicioMes);
  const [hasta, setHasta] = useState(hoy);
  const [codigoEvento, setCodigoEvento] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [rep, setRep] = useState(null);

  const generar = async (d = desde, h = hasta, ev = codigoEvento) => {
    setCargando(true);
    setError("");
    try {
      // detalle=true: el backend agrega detalle[] (una fila por compra, con id)
      // que se usa solo para la hoja "Detalle Compras" del Excel.
      const data = await ReporteVentasUsuario(d, h, "", true, ev);
      if (!data || data.success !== true) {
        setError((data && data.message) || "No se pudo generar el reporte");
        setRep(null);
      } else {
        setRep(data);
      }
    } catch (e) {
      setError("Error de conexion al generar el reporte");
      setRep(null);
    } finally {
      setCargando(false);
    }
  };

  const aplicarRango = (d, h) => {
    setDesde(d);
    setHasta(h);
    generar(d, h);
  };

  const cambiarEvento = (ev) => {
    setCodigoEvento(ev);
    generar(desde, hasta, ev);
  };
  const rangosRapidos = [
    {
      label: "Hoy",
      calc: () => [hoy, hoy],
    },
    {
      label: "Ayer",
      calc: () => {
        const a = moment().subtract(1, "day").format("YYYY-MM-DD");
        return [a, a];
      },
    },
    {
      label: "Ultimos 7 dias",
      calc: () => [moment().subtract(6, "days").format("YYYY-MM-DD"), hoy],
    },
    {
      label: "Este mes",
      calc: () => [inicioMes, hoy],
    },
  ];

  const eventosDisponibles = rep?.eventos_disponibles || [];
  const nombreEventoActivo = codigoEvento
    ? eventosDisponibles.find((e) => e.codigoEvento === codigoEvento)
        ?.nombreConcierto || codigoEvento
    : "Todos los eventos";

  const totales = rep?.totales;
  const otrosTot = useMemo(() => {
    if (!totales) return { compras: 0, boletos: 0, monto: 0 };
    return ESTADOS_OTROS.reduce(
      (acc, k) => ({
        compras: acc.compras + (totales[k]?.compras || 0),
        boletos: acc.boletos + (totales[k]?.boletos || 0),
        monto: acc.monto + (totales[k]?.monto || 0),
      }),
      { compras: 0, boletos: 0, monto: 0 }
    );
  }, [totales]);

  const exportarExcel = async () => {
    if (!rep) return;
    const operadores = rep.operadores || [];
    const clientes = rep.autogestion?.clientes || [];
    const sinId = rep.sin_identificar ? [rep.sin_identificar] : [];

    const filaResumen = (u, grupo) => {
      const o = sumaOtros(u);
      return {
        Grupo: grupo,
        Usuario: u.nombre,
        Rol: u.perfil || "",
        Compras_Pagadas: u.pagado?.compras || 0,
        Boletos_Pagados: u.pagado?.boletos || 0,
        Eventos: u.n_eventos || 0,
        Localidades: u.n_localidades || 0,
        Total_USD: Number(f2(u.pagado?.monto)),
        Comision_USD: Number(f2(u.pagado?.comision)),
        Otros_Compras: o.compras,
        Otros_Boletos: o.boletos,
        Otros_Monto_USD: Number(f2(o.monto)),
        Pendiente_Compras: u.pendiente?.compras || 0,
        Comprobar_Compras: u.comprobar?.compras || 0,
        Expirado_Compras: u.expirado?.compras || 0,
      };
    };

    const resumen = [
      ...operadores.map((u) => filaResumen(u, "Operador (vendio)")),
      ...clientes.map((u) => filaResumen(u, "Autogestion (compro solo)")),
      ...sinId
        .filter((u) => (u.pagado?.compras || 0) + sumaOtros(u).compras > 0)
        .map((u) => filaResumen(u, "Sin identificar")),
    ];

    const porEvento = [];
    const porLocalidad = [];
    const porMetodo = [];
    const empujar = (u, grupo) => {
      (u.eventos || []).forEach((e) =>
        porEvento.push({
          Grupo: grupo,
          Usuario: u.nombre,
          Evento: e.evento,
          Compras: e.compras,
          Boletos: e.boletos,
          Total_USD: Number(f2(e.monto)),
        })
      );
      (u.localidades || []).forEach((l) =>
        porLocalidad.push({
          Grupo: grupo,
          Usuario: u.nombre,
          Localidad: l.localidad,
          Boletos: l.boletos,
        })
      );
      (u.formas_pago || []).forEach((fp) =>
        porMetodo.push({
          Grupo: grupo,
          Usuario: u.nombre,
          Metodo: fp.forma,
          Compras: fp.compras,
          Boletos: fp.boletos,
          Total_USD: Number(f2(fp.monto)),
        })
      );
    };
    operadores.forEach((u) => empujar(u, "Operador"));
    clientes.forEach((u) => empujar(u, "Autogestion"));

    // Hoja completa: una fila por compra, con ID de compra. Solo va al Excel.
    const detalleCompras = (rep.detalle || []).map((c) => ({
      ID_Compra: c.id,
      Fecha: c.fecha,
      Estado: c.estado,
      Tipo_Vendedor: c.tipo_vendedor,
      Vendedor: c.vendedor,
      Rol: c.rol || "",
      Cedula_Comprador: c.cedula_comprador || "",
      Evento: c.evento,
      Localidades: c.localidades,
      Boletos: c.boletos,
      Metodo: c.forma_pago,
      Canal: c.canal || "",
      Subtotal_USD: Number(f2(c.subtotal)),
      IVA_USD: Number(f2(c.iva)),
      Comision_Bancaria_USD: Number(f2(c.comision_bancaria)),
      Comision_USD: Number(f2(c.comision)),
      Descuento_USD: Number(f2(c.descuento)),
      Total_USD: Number(f2(c.total)),
    }));

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(resumen),
      "Resumen"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(
        detalleCompras.length ? detalleCompras : [{ ID_Compra: "sin datos" }]
      ),
      "Detalle Compras"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(porEvento),
      "Por Evento"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(porLocalidad),
      "Por Localidad"
    );
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(porMetodo),
      "Por Metodo"
    );
    // Hojas aparte con las ventas sin registro (no se suman a las hojas de arriba). Si no hay o falla, se omiten.
    try {
      const sr = await ListarVentasSinRegistro({
        fecha_init: rep.rango?.fecha_init || desde,
        fecha_fin: rep.rango?.fecha_fin || hasta,
        ...(codigoEvento ? { codigoEvento } : {}),
      });
      if (sr && sr.success && (sr.ventas || []).length) {
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(
            sr.ventas.map((v) => ({
              ID: v.id,
              Fecha: v.fecha_venta,
              Vendedor: v.vendedor,
              Evento: v.evento,
              Localidad: v.localidad,
              Metodo: v.metodo_pago,
              Cantidad: v.cantidad,
              Precio_Unitario_USD: Number(f2(v.precio_unitario)),
              Subtotal_USD: Number(f2(v.subtotal)),
              IVA_USD: Number(f2(v.iva)),
              Total_USD: Number(f2(v.total)),
              Nota: v.notas || "",
              Registrado_por: v.registrado_por,
            }))
          ),
          "Ventas Sin Registro"
        );
        XLSX.utils.book_append_sheet(
          wb,
          XLSX.utils.json_to_sheet(
            (sr.vendedores || []).flatMap((u) =>
              (u.metodos || []).map((m) => ({
                Vendedor: u.nombre,
                Metodo: m.metodo,
                Boletos: m.boletos,
                Total_USD: Number(f2(m.total)),
              }))
            )
          ),
          "Sin Registro Por Metodo"
        );
      }
    } catch (e) {
      // el Excel principal sale igual
    }
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    FileSaver.saveAs(
      new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8",
      }),
      `reporte_ventas_usuario_${desde}_a_${hasta}${
        codigoEvento ? "_" + codigoEvento : ""
      }.xlsx`
    );
  };

  return (
    <div className="container-fluid p-2">
      <div className="card mb-3">
        <div className="card-body">
          <div className="row g-2 align-items-end">
            <div className="col-6 col-md-3">
              <label className="form-label mb-1">Desde</label>
              <input
                type="date"
                className="form-control"
                value={desde}
                max={hasta}
                onChange={(e) => setDesde(e.target.value)}
              />
            </div>
            <div className="col-6 col-md-3">
              <label className="form-label mb-1">Hasta</label>
              <input
                type="date"
                className="form-control"
                value={hasta}
                min={desde}
                max={hoy}
                onChange={(e) => setHasta(e.target.value)}
              />
            </div>
            <div className="col-12 col-md-3">
              <label className="form-label mb-1">Evento</label>
              <select
                className="form-select"
                value={codigoEvento}
                disabled={cargando}
                onChange={(e) => cambiarEvento(e.target.value)}
              >
                <option value="">Todos los eventos</option>
                {eventosDisponibles.map((e) => (
                  <option key={e.codigoEvento} value={e.codigoEvento}>
                    {e.nombreConcierto}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-12 col-md-3 d-flex gap-2">
              <button
                className="btn btn-primary"
                onClick={() => generar()}
                disabled={cargando || !desde || !hasta}
              >
                {cargando ? "Generando..." : "Generar reporte"}
              </button>
              <Button
                variant="contained"
                color="success"
                size="small"
                startIcon={<FileDownload />}
                onClick={exportarExcel}
                disabled={!rep}
              >
                Exportar Excel
              </Button>
            </div>
          </div>
          <div className="d-flex flex-wrap gap-2 mt-2">
            <span className="text-muted align-self-center" style={{ fontSize: 12 }}>
              Rango rapido:
            </span>
            {rangosRapidos.map((r) => (
              <button
                key={r.label}
                className="btn btn-outline-secondary btn-sm"
                disabled={cargando}
                onClick={() => {
                  const [d, h] = r.calc();
                  aplicarRango(d, h);
                }}
              >
                {r.label}
              </button>
            ))}
          </div>
          {cargando && <LinearProgress className="mt-2" />}
          {error && (
            <div className="alert alert-warning mt-2 mb-0 py-2">{error}</div>
          )}
        </div>
      </div>

      {rep && (
        <>
          <div className="mb-2">
            <Chip
              label={`Evento: ${nombreEventoActivo}`}
              size="small"
              color={codigoEvento ? "primary" : "default"}
              variant={codigoEvento ? "filled" : "outlined"}
            />
          </div>
          <div className="d-flex flex-wrap gap-2 mb-3">
            <Kpi
              label="Total pagado"
              value={"$ " + f2(totales?.pagado?.monto)}
              sub={`${totales?.pagado?.compras || 0} compras`}
            />
            <Kpi
              label="Boletos pagados"
              value={totales?.pagado?.boletos || 0}
            />
            <Kpi
              label="Comision pagada"
              value={"$ " + f2(totales?.pagado?.comision)}
            />
            <Kpi
              label="Otros (pend/comp/exp)"
              value={"$ " + f2(otrosTot.monto)}
              sub={`${otrosTot.compras} compras · ${otrosTot.boletos} boletos`}
            />
            <Kpi
              label="Registros procesados"
              value={rep.total_registros ?? "—"}
              sub={`${rep.rango?.fecha_init || ""} a ${
                rep.rango?.fecha_fin || ""
              }`}
            />
          </div>

          <TablaUsuarios
            titulo="Ventas por usuario (operadores que vendieron)"
            filas={rep.operadores}
            cargando={cargando}
          />

          <TablaUsuarios
            titulo="Autogestion — clientes que compraron por si solos"
            filas={rep.autogestion?.clientes}
            cargando={cargando}
          />

          {rep.sin_identificar &&
            (rep.sin_identificar.pagado?.compras > 0 ||
              sumaOtros(rep.sin_identificar).compras > 0) && (
              <div className="my-3">
                <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
                  Sin identificar
                </Typography>
                <DetallePanel usuario={rep.sin_identificar} />
              </div>
            )}

          <CuadroVentasSinRegistro
            desde={rep.rango?.fecha_init || desde}
            hasta={rep.rango?.fecha_fin || hasta}
            codigoEvento={codigoEvento}
          />
        </>
      )}

      {!rep && !cargando && (
        <Typography color="text.secondary" p={3}>
          Elige un rango de fechas y pulsa <b>Generar reporte</b>.
        </Typography>
      )}
    </div>
  );
}
