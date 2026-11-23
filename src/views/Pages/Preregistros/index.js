import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import MaterialReactTable from "material-react-table";
import { MRT_Localization_ES } from "material-react-table/locales/es";
import { ListarPreregistros } from "utils/userQuery";
import { logWithCallback } from "utilsstile.js/style";
import { Triangle } from "views/Components/Loadable/TriangleTicket";
import { clienteInfo } from "utils/DatosUsuarioLocalStorag";

const emptyValue = (v) => (v === null || v === undefined || v === "" ? "-" : String(v).trim());

// Divide string de artistas "A, B, C" en array de strings individuales limpios
const splitArtistas = (v) =>
    v && v !== "-"
        ? v.split(",").map((a) => a.trim()).filter(Boolean)
        : [];

// Barra de progreso visual para rankings
function RankBar({ value, max, color = "#4fa94d" }) {
    const pct = max > 0 ? Math.round((value / max) * 100) : 0;
    return (
        <div style={{ background: "#e9ecef", borderRadius: 4, height: 12, minWidth: 80 }}>
            <div style={{ width: `${pct}%`, background: color, height: "100%", borderRadius: 4, transition: "width .3s" }} />
        </div>
    );
}

// Tarjeta de métrica superior
function StatCard({ label, value, icon, color = "text-primary" }) {
    return (
        <div className="col-6 col-md-3 mb-3">
            <div className="card card-stats h-100">
                <div className="card-body">
                    <div className="d-flex justify-content-between align-items-center">
                        <div>
                            <p className="card-category mb-1" style={{ fontSize: "0.78em" }}>{label}</p>
                            <h4 className="card-title mb-0">{value}</h4>
                        </div>
                        <i className={`nc-icon ${icon} ${color}`} style={{ fontSize: 26 }} />
                    </div>
                </div>
            </div>
        </div>
    );
}

// Tabla de ranking con barra
function RankingTable({ title, data, labelKey = "nombre", countKey = "total", color }) {
    const max = data.length > 0 ? data[0][countKey] : 0;
    return (
        <div className="card mb-3">
            <div className="card-header py-2">
                <strong>{title}</strong>
            </div>
            <div className="card-body p-0">
                <table className="table table-sm mb-0">
                    <thead className="thead-light">
                        <tr>
                            <th>#</th>
                            <th>{labelKey === "nombre" ? "Nombre" : labelKey}</th>
                            <th style={{ width: 120 }}>Cantidad</th>
                            <th style={{ width: 160 }}>%</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.map((row, idx) => (
                            <tr key={idx}>
                                <td className="text-muted">{idx + 1}</td>
                                <td>{row[labelKey]}</td>
                                <td><strong>{row[countKey]}</strong></td>
                                <td>
                                    <div className="d-flex align-items-center gap-2">
                                        <RankBar value={row[countKey]} max={max} color={color} />
                                        <span style={{ fontSize: "0.8em", minWidth: 34 }}>
                                            {max > 0 ? ((row[countKey] / max) * 100).toFixed(0) : 0}%
                                        </span>
                                    </div>
                                </td>
                            </tr>
                        ))}
                        {data.length === 0 && (
                            <tr><td colSpan={4} className="text-center text-muted">Sin datos</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default function PreregistrosView() {
    const navigate = useNavigate();
    const useradmin = clienteInfo();
    const canAccessPreregistros = useradmin && ["admin", "super_admin"].includes(useradmin.perfil);

    const [loading, setLoading] = useState(false);
    const [rows, setRows] = useState([]);
    const [total, setTotal] = useState(0);
    const [artistaFilter, setArtistaFilter] = useState("TODOS");
    const [localidadFilter, setLocalidadFilter] = useState("TODOS");
    const [direccionFilter, setDireccionFilter] = useState("TODOS");
    const [sexoFilter, setSexoFilter] = useState("TODOS");
    const [edadMin, setEdadMin] = useState("");
    const [edadMax, setEdadMax] = useState("");

    useEffect(() => {
        if (!canAccessPreregistros) {
            navigate("/admin/Evento", { replace: true });
        }
    }, [canAccessPreregistros, navigate]);

    const columns = useMemo(() => [
        { accessorKey: "id", header: "ID", size: 30 },
        { accessorKey: "name", header: "Nombre" },
        { accessorKey: "telefono", header: "Teléfono" },
        { accessorKey: "cedula", header: "Cédula" },
        { accessorKey: "email", header: "Email" },
        { accessorKey: "sexo", header: "Sexo", size: 50 },
        { accessorKey: "edad", header: "Edad", size: 30 },
        { accessorKey: "estado_civil", header: "Est. Civil" },
        { accessorKey: "direccion", header: "Dirección" },
        { accessorKey: "artista", header: "Artista" },
        { accessorKey: "localidad", header: "Localidad" },
        { accessorKey: "countentradas", header: "Entradas", size: 50 }
    ], []);

    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const output = await ListarPreregistros();
                if (output && output.estado) {
                    setTotal(output.total || 0);
                    const normalized = (output.data || []).map((item) => ({
                        id: emptyValue(item.id),
                        cedula: emptyValue(item.cedula),
                        discapacidad: emptyValue(item.discapacidad),
                        edad: emptyValue(item.edad),
                        email: emptyValue(item.email),
                        genero: emptyValue(item.genero),
                        name: emptyValue(item.name),
                        sexo: emptyValue(item.sexo),
                        telefono: emptyValue(item.telefono),
                        estado_civil: emptyValue(item.estado_civil),
                        direccion: emptyValue(item.direccion ?? item.ciudad),
                        fecha_nacimiento: emptyValue(item.fecha_nacimiento),
                        artista: emptyValue(item.artista),
                        localidad: emptyValue(item.localidad),
                        countentradas: emptyValue(item.countentradas)
                    }));
                    setRows(normalized);
                } else {
                    setRows([]);
                    setTotal(0);
                }
            } catch (err) {
                logWithCallback(err);
                setRows([]);
                setTotal(0);
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    // Listas únicas para filtros — artistas se separan por coma
    const artistasUnicos = useMemo(() => {
        const set = new Set();
        rows.forEach((r) => splitArtistas(r.artista).forEach((a) => set.add(a)));
        return [...set].sort((a, b) => a.localeCompare(b));
    }, [rows]);

    const localidadesUnicas = useMemo(() => {
        const set = new Set(
            rows.map((r) => r.localidad).filter((v) => v && v !== "-")
        );
        return [...set].sort((a, b) => a.localeCompare(b));
    }, [rows]);

    const sexosUnicos = useMemo(() => {
        const set = new Set(
            rows.map((r) => r.sexo).filter((v) => v && v !== "-")
        );
        return [...set].sort();
    }, [rows]);

    const direccionesUnicas = useMemo(() => {
        const set = new Set(
            rows.map((r) => r.direccion).filter((v) => v && v !== "-")
        );
        return [...set].sort((a, b) => a.localeCompare(b));
    }, [rows]);

    // Filtrado — artista se busca dentro de la lista dividida por coma
    const filteredRows = useMemo(() => {
        const min = edadMin === "" ? null : Number(edadMin);
        const max = edadMax === "" ? null : Number(edadMax);
        return rows.filter((r) => {
            const matchArtista = artistaFilter === "TODOS"
                ? true
                : splitArtistas(r.artista).includes(artistaFilter);
            const matchLocalidad = localidadFilter === "TODOS"
                ? true
                : r.localidad === localidadFilter;
            const matchDireccion = direccionFilter === "TODOS"
                ? true
                : r.direccion === direccionFilter;
            const matchSexo = sexoFilter === "TODOS"
                ? true
                : r.sexo === sexoFilter;
            let matchEdad = true;
            if (min !== null || max !== null) {
                const edad = Number(r.edad);
                if (Number.isNaN(edad)) {
                    matchEdad = false;
                } else {
                    if (min !== null && edad < min) matchEdad = false;
                    if (max !== null && edad > max) matchEdad = false;
                }
            }
            return matchArtista && matchLocalidad && matchDireccion && matchSexo && matchEdad;
        });
    }, [rows, artistaFilter, localidadFilter, direccionFilter, sexoFilter, edadMin, edadMax]);

    // ── Analítica sobre filteredRows ──────────────────────────────────────

    // Ranking de localidades
    const rankLocalidades = useMemo(() => {
        const acc = {};
        filteredRows.forEach((r) => {
            if (r.localidad && r.localidad !== "-") {
                acc[r.localidad] = (acc[r.localidad] || 0) + 1;
            }
        });
        return Object.entries(acc)
            .map(([nombre, total]) => ({ nombre, total }))
            .sort((a, b) => b.total - a.total);
    }, [filteredRows]);

    // Ranking de artistas individuales
    const rankArtistas = useMemo(() => {
        const acc = {};
        filteredRows.forEach((r) => {
            splitArtistas(r.artista).forEach((a) => {
                acc[a] = (acc[a] || 0) + 1;
            });
        });
        return Object.entries(acc)
            .map(([nombre, total]) => ({ nombre, total }))
            .sort((a, b) => b.total - a.total);
    }, [filteredRows]);

    // Distribución por sexo
    const rankSexo = useMemo(() => {
        const acc = {};
        filteredRows.forEach((r) => {
            const s = r.sexo && r.sexo !== "-" ? r.sexo : "Sin dato";
            acc[s] = (acc[s] || 0) + 1;
        });
        return Object.entries(acc)
            .map(([nombre, total]) => ({ nombre, total }))
            .sort((a, b) => b.total - a.total);
    }, [filteredRows]);

    // Distribución por estado civil
    const rankEstadoCivil = useMemo(() => {
        const acc = {};
        filteredRows.forEach((r) => {
            const s = r.estado_civil && r.estado_civil !== "-" ? r.estado_civil : "Sin dato";
            acc[s] = (acc[s] || 0) + 1;
        });
        return Object.entries(acc)
            .map(([nombre, total]) => ({ nombre, total }))
            .sort((a, b) => b.total - a.total);
    }, [filteredRows]);

    // Estadísticas de edad
    const estadisticasEdad = useMemo(() => {
        const edades = filteredRows
            .map((r) => Number(r.edad))
            .filter((e) => !Number.isNaN(e) && e > 0);
        if (!edades.length) return { promedio: "-", min: "-", max: "-" };
        const sum = edades.reduce((a, b) => a + b, 0);
        return {
            promedio: (sum / edades.length).toFixed(1),
            min: Math.min(...edades),
            max: Math.max(...edades),
        };
    }, [filteredRows]);

    // Total entradas
    const totalEntradas = useMemo(() => {
        return filteredRows.reduce((acc, r) => {
            const n = Number(r.countentradas);
            return acc + (Number.isNaN(n) ? 0 : n);
        }, 0);
    }, [filteredRows]);

    const limpiarFiltros = () => {
        setArtistaFilter("TODOS");
        setLocalidadFilter("TODOS");
        setDireccionFilter("TODOS");
        setSexoFilter("TODOS");
        setEdadMin("");
        setEdadMax("");
    };

    if (!canAccessPreregistros) {
        return null;
    }

    return (
        <div className="container-fluid py-2">

            {/* ── Tarjetas superiores ── */}
            <div className="row mb-2">
                <StatCard label="Total preregistros" value={total} icon="nc-single-02" color="text-primary" />
                <StatCard label="Filtrados" value={filteredRows.length} icon="nc-zoom-split" color="text-success" />
                <StatCard label="Entradas estimadas" value={totalEntradas || "-"} icon="nc-tag-content" color="text-warning" />
                <StatCard
                    label="Edad promedio"
                    value={estadisticasEdad.promedio !== "-" ? `${estadisticasEdad.promedio} años` : "-"}
                    icon="nc-time-alarm"
                    color="text-info"
                />
            </div>

            {/* ── Tabla principal ── */}
            <div className="card">
                <div className="card-header">
                    <h5 className="mb-0">Dashboard de Preregistros</h5>
                </div>
                <div className="card-body">

                    {/* Filtros */}
                    <div className="row mb-3">
                        <div className="col-12 col-md-3 mb-2">
                            <label className="form-label mb-1">Artista</label>
                            <select className="form-control" value={artistaFilter} onChange={(e) => setArtistaFilter(e.target.value)}>
                                <option value="TODOS">Todos</option>
                                {artistasUnicos.map((a) => <option key={a} value={a}>{a}</option>)}
                            </select>
                        </div>
                        <div className="col-12 col-md-3 mb-2">
                            <label className="form-label mb-1">Localidad</label>
                            <select className="form-control" value={localidadFilter} onChange={(e) => setLocalidadFilter(e.target.value)}>
                                <option value="TODOS">Todas</option>
                                {localidadesUnicas.map((l) => <option key={l} value={l}>{l}</option>)}
                            </select>
                        </div>
                        <div className="col-12 col-md-2 mb-2">
                            <label className="form-label mb-1">Dirección</label>
                            <select className="form-control" value={direccionFilter} onChange={(e) => setDireccionFilter(e.target.value)}>
                                <option value="TODOS">Todas</option>
                                {direccionesUnicas.map((d) => <option key={d} value={d}>{d}</option>)}
                            </select>
                        </div>
                        <div className="col-12 col-md-2 mb-2">
                            <label className="form-label mb-1">Sexo</label>
                            <select className="form-control" value={sexoFilter} onChange={(e) => setSexoFilter(e.target.value)}>
                                <option value="TODOS">Todos</option>
                                {sexosUnicos.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                        </div>
                        <div className="col-6 col-md-1 mb-2">
                            <label className="form-label mb-1">Edad min</label>
                            <input type="number" className="form-control" value={edadMin} min="0" onChange={(e) => setEdadMin(e.target.value)} placeholder="18" />
                        </div>
                        <div className="col-6 col-md-1 mb-2">
                            <label className="form-label mb-1">Edad max</label>
                            <input type="number" className="form-control" value={edadMax} min="0" onChange={(e) => setEdadMax(e.target.value)} placeholder="60" />
                        </div>
                        <div className="col-12 col-md-2 mb-2 d-flex align-items-end">
                            <button className="btn btn-outline-secondary w-100" onClick={limpiarFiltros}>
                                <i className="nc-icon nc-simple-remove mr-1" /> Limpiar
                            </button>
                        </div>
                    </div>

                    {loading ? (
                        <div className="d-flex justify-content-center align-items-center" style={{ minHeight: 220 }}>
                            <div className="text-center">
                                <Triangle height="80" width="80" color="#4fa94d" ariaLabel="triangle-loading" visible={true} />
                                <p className="mt-2 mb-0">Cargando preregistros...</p>
                            </div>
                        </div>
                    ) : (
                        <MaterialReactTable
                            columns={columns}
                            data={filteredRows}
                            enableColumnOrdering
                            enablePinning
                            initialState={{ density: "compact" }}
                            muiTableProps={{ sx: { tableLayout: "fixed" } }}
                            localization={MRT_Localization_ES}
                        />
                    )}
                </div>
            </div>

            {/* ── Analítica ── */}
            {!loading && filteredRows.length > 0 && (
                <div className="mt-4">
                    <h5 className="mb-3">Analítica de preregistros filtrados</h5>

                    <div className="row">
                        {/* Localidades */}
                        <div className="col-12 col-md-6">
                            <RankingTable
                                title={`Localidades más solicitadas (${rankLocalidades.length})`}
                                data={rankLocalidades}
                                labelKey="nombre"
                                countKey="total"
                                color="#007bff"
                            />
                        </div>

                        {/* Artistas */}
                        <div className="col-12 col-md-6">
                            <RankingTable
                                title={`Artistas más elegidos (${rankArtistas.length})`}
                                data={rankArtistas}
                                labelKey="nombre"
                                countKey="total"
                                color="#28a745"
                            />
                        </div>

                        {/* Sexo */}
                        <div className="col-12 col-md-4">
                            <RankingTable
                                title="Distribución por sexo"
                                data={rankSexo}
                                labelKey="nombre"
                                countKey="total"
                                color="#fd7e14"
                            />
                        </div>

                        {/* Estado civil */}
                        <div className="col-12 col-md-4">
                            <RankingTable
                                title="Distribución por estado civil"
                                data={rankEstadoCivil}
                                labelKey="nombre"
                                countKey="total"
                                color="#6f42c1"
                            />
                        </div>

                        {/* Estadísticas de edad */}
                        <div className="col-12 col-md-4">
                            <div className="card mb-3">
                                <div className="card-header py-2"><strong>Estadísticas de edad</strong></div>
                                <div className="card-body">
                                    <table className="table table-sm mb-0">
                                        <tbody>
                                            <tr>
                                                <td>Promedio</td>
                                                <td><strong>{estadisticasEdad.promedio} años</strong></td>
                                            </tr>
                                            <tr>
                                                <td>Mínima</td>
                                                <td><strong>{estadisticasEdad.min} años</strong></td>
                                            </tr>
                                            <tr>
                                                <td>Máxima</td>
                                                <td><strong>{estadisticasEdad.max} años</strong></td>
                                            </tr>
                                            <tr>
                                                <td>Entradas totales</td>
                                                <td><strong>{totalEntradas}</strong></td>
                                            </tr>
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
