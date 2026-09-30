import React, { useEffect, useRef, useState } from "react"
import { Modal } from "react-bootstrap"
import { guardarMapaCustom, cargarMapaCustom } from "utils/MapaQuery"

const SHAPE_SELECTOR = 'path, polygon, rect, circle, ellipse, polyline, line'

// Hash simple y deterministico (djb2) de un string -> entero positivo.
const hashTexto = (texto) => {
    let hash = 5381
    for (let i = 0; i < texto.length; i++) {
        hash = ((hash << 5) + hash + texto.charCodeAt(i)) >>> 0
    }
    return hash
}

// "Huella" geometrica de una figura (tag + sus atributos de forma/posicion).
// A diferencia del ORDEN en que el parser recorre el SVG, esto no cambia si
// se vuelve a subir el mismo archivo (o una version casi identica del mismo
// diseño) -- ver ID_ATRIBUTOS_POR_TAG mas abajo para el detalle de por que
// hace falta.
const ID_ATRIBUTOS_POR_TAG = {
    path: ['d'],
    polygon: ['points'],
    polyline: ['points'],
    rect: ['x', 'y', 'width', 'height'],
    circle: ['cx', 'cy', 'r'],
    ellipse: ['cx', 'cy', 'rx', 'ry'],
    line: ['x1', 'y1', 'x2', 'y2'],
}
const huellaFigura = (node) => {
    const tag = node.tagName.toLowerCase()
    const atributos = ID_ATRIBUTOS_POR_TAG[tag] || []
    const valores = atributos.map((attr) => node.getAttribute(attr) || '').join('|')
    return `${tag}:${valores}`
}

const buildProcessedSvg = (svgText, mapName) => {
    const parser = new DOMParser()
    const xml = parser.parseFromString(svgText, 'image/svg+xml')
    const parserError = xml.querySelector('parsererror')

    if (parserError) {
        throw new Error('El archivo SVG no es valido')
    }

    const svgElement = xml.querySelector('svg')
    if (!svgElement) {
        throw new Error('No se encontro la etiqueta svg en el archivo')
    }

    const shapeNodes = Array.from(svgElement.querySelectorAll(SHAPE_SELECTOR))
    let zoneCounter = 1
    // Muchos SVG exportados de Illustrator/Figma/Inkscape traen ids con puntos,
    // dos puntos, espacios o que arrancan con un numero (ej. "1.2", "path:3").
    // Todo el sistema de pintado usa jQuery $("#" + id) para ubicar el shape --
    // eso es un selector CSS, y esos caracteres lo rompen en silencio (no tira
    // error, simplemente no encuentra nada). El resultado es que la zona pierde
    // su clase pero nunca recibe el fill nuevo, y el SVG la pinta negra por
    // default. Por eso la convencion manual de los mapas hardcodeados siempre
    // usa ids con letra adelante (m1, Mon2, etc). Aca se fuerza lo mismo:
    // se conserva el id original solo si ya es seguro para "#id" Y no esta
    // repetido (un SVG mal armado puede tener ids duplicados).
    const idSeguro = (id) => /^[A-Za-z_][A-Za-z0-9_-]*$/.test(id)
    const idsUsados = new Set()

    shapeNodes.forEach((node) => {
        const currentId = String(node.getAttribute('id') || '').trim()
        const puedeReusar = currentId && idSeguro(currentId) && !idsUsados.has(currentId)
        let generatedId
        if (puedeReusar) {
            generatedId = currentId
        } else {
            // Id de respaldo DETERMINISTICO segun la geometria de la figura, no
            // segun el orden en que el parser la recorrio. Antes era un simple
            // contador (mapName_zona_1, _2, ...): si el mismo archivo (o una
            // version casi identica) se volvia a subir mas adelante y el SVG
            // traia las figuras en otro orden, la MISMA figura visual podia
            // terminar con un numero de zona distinto al que ya tenia guardado
            // en el pathmap de un espacio -- esa asignacion de localidad quedaba
            // apuntando a un id que ya no existe, y esa zona deja de pintarse/
            // seleccionarse en silencio (mismo sintoma que un id inseguro, pero
            // con un archivo "valido"). Con una huella basada en la forma, subir
            // el mismo diseño de nuevo reproduce el mismo id para la misma figura.
            const huella = huellaFigura(node)
            let candidato = `${mapName}_zona_${hashTexto(huella).toString(36)}`
            // Colision (dos figuras con geometria identica, o hash repetido):
            // se desempata con el mismo contador de siempre, sin perder la
            // unicidad que ya garantizaba el codigo anterior.
            while (idsUsados.has(candidato)) {
                candidato = `${mapName}_zona_${hashTexto(huella).toString(36)}_${zoneCounter++}`
            }
            generatedId = candidato
        }
        idsUsados.add(generatedId)
        node.setAttribute('id', generatedId)
        node.setAttribute('data-zone-id', generatedId)
        // Guardar clase original para restaurarla en shapes no seleccionados
        node.setAttribute('data-orig-class', node.getAttribute('class') || '')
        node.classList.add('svg-map-test-zone')
        node.setAttribute('data-selected', 'false')
        node.setAttribute('style', `${node.getAttribute('style') || ''};cursor:pointer;transition:opacity .15s ease, filter .15s ease;`)
    })

    svgElement.setAttribute('width', '100%')
    svgElement.setAttribute('height', '100%')
    if (!svgElement.getAttribute('preserveAspectRatio')) {
        svgElement.setAttribute('preserveAspectRatio', 'xMidYMid meet')
    }

    const styleElement = xml.createElement('style')
    styleElement.setAttribute('data-preview-style', 'true')
    styleElement.textContent = `
        .svg-map-test-zone:hover {
            opacity: 0.78;
            filter: brightness(1.02);
        }
        .svg-map-test-zone[data-selected="true"] {
            stroke: #0d6efd !important;
            stroke-width: 3px !important;
            filter: brightness(1.05);
            opacity: 0.92;
        }
    `
    svgElement.insertBefore(styleElement, svgElement.firstChild)

    const serializer = new XMLSerializer()
    return {
        svgMarkup: serializer.serializeToString(svgElement),
        detectedZones: shapeNodes.map((node) => node.getAttribute('id')).filter(Boolean)
    }
}

// Convierte el SVG de preview al formato del editor respetando las zonas seleccionadas.
// - Shapes en selectedZones → class="<origClass> none" (clickeables en el editor)
// - Shapes fuera de selectedZones → clase original restaurada (decorativos)
// - Si selectedZones está vacío → todos los shapes se tratan como zonas (fallback)
const prepareSvgForSave = (markup, selectedZones) => {
    const parser = new DOMParser()
    const xml = parser.parseFromString(markup, 'image/svg+xml')
    const svgElement = xml.querySelector('svg')
    if (!svgElement) return markup

    // Eliminar el bloque <style> que agregamos para preview
    Array.from(xml.querySelectorAll('style[data-preview-style]')).forEach(s => s.remove())

    const useAll = !selectedZones || selectedZones.length === 0
    const shapes = Array.from(svgElement.querySelectorAll(SHAPE_SELECTOR))

    shapes.forEach(node => {
        const zoneId = node.getAttribute('data-zone-id') || node.getAttribute('id') || ''
        const origClass = node.getAttribute('data-orig-class') || ''

        // Limpiar atributos de preview
        node.removeAttribute('data-selected')
        node.removeAttribute('data-zone-id')
        node.removeAttribute('data-orig-class')

        // Limpiar propiedades de estilo que se agregaron solo para preview
        const rawStyle = node.getAttribute('style') || ''
        const cleanStyle = rawStyle
            .split(';')
            .map(s => s.trim())
            .filter(s => s && !s.startsWith('cursor:') && !s.startsWith('transition:'))
            .join(';')
        if (cleanStyle) node.setAttribute('style', cleanStyle)
        else node.removeAttribute('style')

        const isZone = useAll || selectedZones.includes(zoneId)

        if (isZone) {
            // Zona interactiva: agrega 'none' conservando la clase original
            node.setAttribute('class', origClass ? `${origClass} none` : 'none')
        } else {
            // Shape decorativo: restaurar clase original
            if (origClass) node.setAttribute('class', origClass)
            else node.removeAttribute('class')
        }
    })

    const serializer = new XMLSerializer()
    return serializer.serializeToString(svgElement)
}

// Catalogo fijo de provincias de Ecuador -- se define aca en vez de
// importar ProvinciasMap de utils/Mapassvg.js (ese archivo pesa ~3MB, son
// los SVG de los mapas hardcodeados; traerlo solo para esta lista inflaria
// el bundle de este modal sin necesidad).
const PROVINCIAS_ECUADOR = [
    'Azuay', 'Bolivar', 'Cañar', 'Carchi', 'Chimborazo', 'Cotopaxi',
    'El Oro', 'Esmeraldas', 'Galapagos', 'Guayas', 'Imbabura', 'Loja',
    'Los Rios', 'Manabi', 'Morona Santiago', 'Napo', 'Orellana', 'Pastaza',
    'Pichincha', 'Santa Elena', 'Santo Domingo de los Tsachilas', 'Sucumbios',
    'Tungurahua', 'Zamora Chinchipe',
]

const CargarMapaSvgPrueba = ({ show, onHide }) => {
    const previewRef = useRef(null)
    const fileInputRef = useRef(null)
    const [mapName, setMapName] = useState('mapa_prueba')
    const [provincia, setProvincia] = useState('')
    const [ciudad, setCiudad] = useState('')
    const [svgMarkup, setSvgMarkup] = useState('')
    // SVG tal cual se subio, sin la clase "none" ni los estilos de edicion --
    // se guarda aparte para poder mostrar una miniatura con los colores reales
    // del mapa (svg_content ya no sirve para eso, ver handleGuardar).
    const [svgOriginal, setSvgOriginal] = useState('')
    const [selectedZones, setSelectedZones] = useState([])
    const [detectedZones, setDetectedZones] = useState([])
    const [errorMessage, setErrorMessage] = useState('')
    const [saving, setSaving] = useState(false)
    const [saveResult, setSaveResult] = useState(null)

    const resetState = () => {
        setSvgMarkup('')
        setSvgOriginal('')
        setSelectedZones([])
        setDetectedZones([])
        setErrorMessage('')
        setSaveResult(null)
        if (fileInputRef.current) {
            fileInputRef.current.value = ''
        }
    }

    useEffect(() => {
        if (!show) {
            resetState()
        }
    }, [show])

    useEffect(() => {
        if (!previewRef.current || !svgMarkup) return

        const container = previewRef.current
        const handleClick = (event) => {
            const shape = event.target.closest(SHAPE_SELECTOR)
            if (!shape || !container.contains(shape)) return

            const zoneId = String(shape.getAttribute('data-zone-id') || shape.getAttribute('id') || '').trim()
            if (!zoneId) return

            setSelectedZones((currentZones) => {
                const exists = currentZones.includes(zoneId)
                const nextZones = exists
                    ? currentZones.filter((item) => item !== zoneId)
                    : [...currentZones, zoneId]

                shape.setAttribute('data-selected', exists ? 'false' : 'true')
                return nextZones
            })
        }

        container.addEventListener('click', handleClick)
        return () => container.removeEventListener('click', handleClick)
    }, [svgMarkup])

    const handleFileChange = (event) => {
        const file = event.target.files && event.target.files[0]
        if (!file) return

        const reader = new FileReader()
        reader.onload = (loadEvent) => {
            try {
                const rawSvg = String(loadEvent.target?.result || '')
                const safeName = String(mapName || 'mapa_prueba').trim().replace(/\s+/g, '_').toLowerCase()
                const processed = buildProcessedSvg(rawSvg, safeName || 'mapa_prueba')
                setSvgMarkup(processed.svgMarkup)
                setSvgOriginal(rawSvg)
                setDetectedZones(processed.detectedZones)
                setSelectedZones([])
                setErrorMessage('')
                setSaveResult(null)
            } catch (error) {
                setSvgMarkup('')
                setSvgOriginal('')
                setDetectedZones([])
                setSelectedZones([])
                setErrorMessage(error.message || 'No se pudo procesar el SVG')
            }
        }
        reader.readAsText(file)
    }

    const handleGuardar = async () => {
        if (!svgMarkup) {
            setSaveResult({ ok: false, message: 'Primero carga un archivo SVG.' })
            return
        }
        if (selectedZones.length === 0) {
            setSaveResult({ ok: false, message: 'Selecciona al menos una zona del mapa antes de guardar. Haz clic en las secciones que quieres usar como localidades.' })
            return
        }
        setSaving(true)
        setSaveResult(null)
        try {
            const nombreLimpio = String(mapName || 'mapa_custom').trim()
            // Antes esto insertaba sin chequear si ya existia un mapa con el mismo
            // nombre -- guardar dos veces el mismo mapa (o un doble click) creaba
            // filas duplicadas en mapas_custom en vez de avisar o actualizar.
            // Solo se compara contra plantillas SIN asignar (nombre_espacio vacio):
            // una vez que una plantilla se clona a un espacio (Seleccionar locacion),
            // esa fila clonada se queda con el mismo nombre_mapa a proposito -- no
            // es un duplicado real, es la copia de ESE espacio.
            const existentes = await cargarMapaCustom()
            const yaExiste = Array.isArray(existentes?.data) && existentes.data.some(
                (m) => !m.nombre_espacio
                    && String(m.nombre_mapa || '').trim().toLowerCase() === nombreLimpio.toLowerCase()
            )
            if (yaExiste) {
                setSaveResult({ ok: false, message: `Ya existe un mapa guardado con el nombre "${nombreLimpio}". Cambia el nombre antes de guardar.` })
                setSaving(false)
                return
            }
            const svgParaSave = prepareSvgForSave(svgMarkup, selectedZones)
            const result = await guardarMapaCustom({
                mapasvg: nombreLimpio,
                nombre_espacio: '',
                svg_content: svgParaSave,
                // Copia intacta del SVG tal cual se subio (colores reales), para
                // que la miniatura en "Mapas subidos" no se vea gris por la
                // clase "none" que svg_content si necesita para ser clickeable.
                svg_original: svgOriginal || svgParaSave,
                pathmap: '[]',
                localidad: '[]',
                provincia: String(provincia || '').trim(),
                ciudad: String(ciudad || '').trim(),
            })
            if (result?.success) {
                setSaveResult({ ok: true, message: 'Mapa guardado como plantilla. Puedes seleccionarlo en "Seleccionar locacion" para asignarlo a un espacio.' })
            } else {
                setSaveResult({ ok: false, message: result?.message || 'Error al guardar el mapa.' })
            }
        } catch (_) {
            setSaveResult({ ok: false, message: 'Error inesperado al guardar.' })
        }
        setSaving(false)
    }

    return (
        <Modal show={show} onHide={onHide} size="xl">
            {/* El body de este modal creció (vista previa del SVG + provincia/
                ciudad + panel de zonas) y en pantallas mas bajas ya no entraba
                completo en el alto visible -- como el modal no se desplazaba
                internamente, el pie con "Limpiar"/"Guardar mapa" quedaba
                empujado fuera de la vista (solo "Cerrar", que esta al final,
                se alcanzaba a ver a veces). Con .modal-content como columna
                flex topada a 90vh y SOLO el body con scroll propio, el header
                y el footer quedan siempre visibles sin importar que tan alto
                sea el contenido de adentro. */}
            <div className="modal-content" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
                <div className="modal-header py-3">
                    <h5 className="modal-title">Cargar mapa SVG</h5>
                    <button type="button" className="close" onClick={onHide}>
                        ×
                    </button>
                </div>

                <div className="modal-body" style={{ overflowY: 'auto', flex: '1 1 auto' }}>
                    <div className="row">
                        <div className="col-md-6">
                            <label className="form-label"><b>Nombre base del mapa</b></label>
                            <input
                                type="text"
                                className="form-control"
                                value={mapName}
                                onChange={(event) => setMapName(event.target.value)}
                                placeholder="mapa_prueba"
                            />
                        </div>
                        <div className="col-md-6">
                            <label className="form-label"><b>Archivo SVG</b></label>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".svg,image/svg+xml"
                                className="form-control"
                                onChange={handleFileChange}
                            />
                        </div>
                    </div>

                    <div className="row mt-2">
                        <div className="col-md-6">
                            <label className="form-label"><b>Provincia</b> <small className="text-muted">(opcional)</small></label>
                            <select
                                className="form-control"
                                value={provincia}
                                onChange={(event) => setProvincia(event.target.value)}
                            >
                                <option value="">Sin provincia</option>
                                {PROVINCIAS_ECUADOR.map((p) => (
                                    <option key={p} value={p}>{p}</option>
                                ))}
                            </select>
                        </div>
                        <div className="col-md-6">
                            <label className="form-label"><b>Ciudad</b> <small className="text-muted">(opcional)</small></label>
                            <input
                                type="text"
                                className="form-control"
                                value={ciudad}
                                onChange={(event) => setCiudad(event.target.value)}
                                placeholder="Ej: Guayaquil"
                            />
                        </div>
                    </div>

                    {svgMarkup && selectedZones.length === 0 && (
                        <div className="alert alert-warning mt-3 mb-0 py-2">
                            <b>Haz clic en las secciones del mapa que quieres usar como zonas de localidades.</b> Las secciones no seleccionadas quedaran como decorado fijo del mapa.
                        </div>
                    )}

                    <div className="row mt-3">
                        <div className="col-md-8">
                            <div className="card border">
                                <div className="card-header bg-light">
                                    <b>Vista previa seleccionable</b>
                                </div>
                                <div className="card-body" style={{ minHeight: '520px', background: '#f8f9fa' }}>
                                    {svgMarkup ? (
                                        <div
                                            ref={previewRef}
                                            style={{ width: '100%', height: '500px', overflow: 'auto' }}
                                            dangerouslySetInnerHTML={{ __html: svgMarkup }}
                                        />
                                    ) : (
                                        <div className="text-muted pt-4">
                                            Carga un archivo SVG para detectar figuras y probar seleccion de localidades.
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="col-md-4">
                            <div className="card border mb-3">
                                <div className="card-header bg-light">
                                    <b>Resumen</b>
                                </div>
                                <div className="card-body">
                                    <p className="mb-2"><b>Figuras detectadas:</b> {detectedZones.length}</p>
                                    <p className="mb-0"><b>Zonas seleccionadas:</b> {selectedZones.length}</p>
                                </div>
                            </div>

                            <div className="card border">
                                <div className="card-header bg-light">
                                    <b>Zonas seleccionadas</b>
                                </div>
                                <div className="card-body" style={{ maxHeight: '360px', overflowY: 'auto' }}>
                                    {selectedZones.length ? selectedZones.map((zoneId) => (
                                        <div key={zoneId} className="badge bg-primary text-wrap w-100 mb-2 text-start">
                                            {zoneId}
                                        </div>
                                    )) : (
                                        <div className="text-muted">Haz clic en las zonas del SVG para marcarlas como localidades.</div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {errorMessage ? (
                        <div className="alert alert-danger mt-3 mb-0">{errorMessage}</div>
                    ) : null}

                    {saveResult ? (
                        <div className={`alert ${saveResult.ok ? 'alert-success' : 'alert-danger'} mt-3 mb-0`}>
                            {saveResult.message}
                        </div>
                    ) : null}
                </div>

                <div className="modal-footer">
                    <button type="button" className="btn btn-secondary" onClick={resetState} disabled={saving}>
                        Limpiar
                    </button>
                    <button
                        type="button"
                        className="btn btn-success"
                        onClick={handleGuardar}
                        disabled={!svgMarkup || saving}
                    >
                        {saving
                            ? <><i className="fa fa-spinner fa-spin mr-1"></i>Guardando...</>
                            : <><i className="fa fa-save mr-1"></i>Guardar mapa</>
                        }
                    </button>
                    <button type="button" className="btn btn-primary" onClick={onHide} disabled={saving}>
                        Cerrar
                    </button>
                </div>
            </div>
        </Modal>
    )
}

export default CargarMapaSvgPrueba
