// ==========================================================================
// IMPRESIÓN DE FICHA CATASTRAL RURAL (DEFINIDA EN ÁMBITO GLOBAL)
// ==========================================================================
function obtenerValorRural(props, claves = []) {
    if (!props) return "-";
    const keys = Object.keys(props);

    for (let c of claves) {
        if (props[c] !== undefined && props[c] !== null && String(props[c]).trim() !== "") {
            return String(props[c]).trim();
        }
    }

    for (let c of claves) {
        const cNorm = c.toLowerCase().replace(/[^a-z0-9]/g, "");
        const encontrada = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, "").includes(cNorm));
        if (encontrada && props[encontrada] !== undefined && props[encontrada] !== null && String(props[encontrada]).trim() !== "") {
            return String(props[encontrada]).trim();
        }
    }

    return "-";
}

function dibujarGeometriaEnCanvas(ctx, geometry, estilo = {}) {
    if (!geometry || !geometry.coordinates) return;

    const {
        fillColor = null,
        fillOpacity = 0.65,
        strokeColor = '#334155',
        lineWidth = 1.5,
        dash = []
    } = estilo;

    const dibujarAnillo = (coords) => {
        if (!coords || coords.length < 2) return;
        coords.forEach((c, idx) => {
            const pt = map.latLngToContainerPoint([c[1], c[0]]);
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
        });
    };

    ctx.save();
    ctx.setLineDash(dash);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (geometry.type === 'Polygon') {
        ctx.beginPath();
        geometry.coordinates.forEach(anillo => {
            dibujarAnillo(anillo);
            ctx.closePath();
        });
        if (fillColor) {
            ctx.globalAlpha = fillOpacity;
            ctx.fillStyle = fillColor;
            ctx.fill('evenodd');
        }
        if (strokeColor && lineWidth > 0) {
            ctx.globalAlpha = 1;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = lineWidth;
            ctx.stroke();
        }
    } else if (geometry.type === 'MultiPolygon') {
        geometry.coordinates.forEach(poly => {
            ctx.beginPath();
            poly.forEach(anillo => {
                dibujarAnillo(anillo);
                ctx.closePath();
            });
            if (fillColor) {
                ctx.globalAlpha = fillOpacity;
                ctx.fillStyle = fillColor;
                ctx.fill('evenodd');
            }
            if (strokeColor && lineWidth > 0) {
                ctx.globalAlpha = 1;
                ctx.strokeStyle = strokeColor;
                ctx.lineWidth = lineWidth;
                ctx.stroke();
            }
        });
    } else if (geometry.type === 'LineString') {
        ctx.beginPath();
        dibujarAnillo(geometry.coordinates);
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
    } else if (geometry.type === 'MultiLineString') {
        geometry.coordinates.forEach(linea => {
            ctx.beginPath();
            dibujarAnillo(linea);
            ctx.globalAlpha = 0.9;
            ctx.strokeStyle = strokeColor;
            ctx.lineWidth = lineWidth;
            ctx.stroke();
        });
    }

    ctx.restore();
}

function dibujarEtiquetaPillEnCanvas(ctx, x, y, texto, opciones = {}) {
    if (!texto) return;
    const {
        font = 'bold 11px Arial, sans-serif',
        bgColor = 'rgba(255, 255, 255, 0.92)',
        borderColor = '#1e293b',
        textColor = '#0f172a',
        padX = 5,
        padY = 3
    } = opciones;

    ctx.save();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(texto).width + padX * 2;
    const h = 16 + padY;
    const rx = x - w / 2;
    const ry = y - h / 2;

    ctx.fillStyle = bgColor;
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
        ctx.roundRect(rx, ry, w, h, 3);
    } else {
        ctx.rect(rx, ry, w, h);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = textColor;
    ctx.fillText(texto, x, y + 0.5);
    ctx.restore();
}

function capturarMapaRuralCanvasNativo(feature) {
    const mapEl = document.getElementById('map');
    if (!mapEl) return null;

    const mapRect = mapEl.getBoundingClientRect();
    const width = Math.max(1, Math.round(mapRect.width));
    const height = Math.max(1, Math.round(mapRect.height));
    const scale = 2; // Alta nitidez para impresión

    const esParcelaSeleccionada = (layer) => {
        if (!layer) return false;
        if (layer === capaActivaRural) return true;
        if (feature && layer.feature === feature) return true;
        return false;
    };

    const renderizarPlano = (conTilesBase) => {
        const canvas = document.createElement('canvas');
        canvas.width = width * scale;
        canvas.height = height * scale;
        const ctx = canvas.getContext('2d');
        ctx.scale(scale, scale);

        // 1. Fondo gris claro neutro
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(0, 0, width, height);

        // 2. Tiles del mapa base en escala de grises (solo nivel de zoom actual)
        if (conTilesBase) {
            const capasTilesActivas = [];
            if (typeof satelitalActiva !== 'undefined' && satelitalActiva && typeof capaSatelital !== 'undefined' && capaSatelital) {
                capaSatelital.eachLayer(sub => {
                    if (map.hasLayer(sub)) capasTilesActivas.push(sub);
                });
            } else if (typeof capaOSM !== 'undefined' && capaOSM && map.hasLayer(capaOSM)) {
                capasTilesActivas.push(capaOSM);
            }

            ctx.save();
            if ('filter' in ctx) {
                ctx.filter = 'grayscale(100%) brightness(1.03)';
            }
            capasTilesActivas.forEach(tileLayer => {
                const levelEl = tileLayer._level && tileLayer._level.el ? tileLayer._level.el : null;
                if (!levelEl) return;
                const imgs = levelEl.querySelectorAll('img.leaflet-tile-loaded');
                imgs.forEach(img => {
                    if (!img.complete || img.naturalWidth === 0) return;
                    const r = img.getBoundingClientRect();
                    if (r.width <= 0 || r.height <= 0) return;
                    const x = r.left - mapRect.left;
                    const y = r.top - mapRect.top;
                    if (x + r.width < 0 || y + r.height < 0 || x > width || y > height) return;
                    ctx.drawImage(img, x, y, r.width, r.height);
                });
            });
            ctx.restore();
        }

        // 3. Todas las parcelas vecinas en gris neutro (sin verde, amarillo ni rojo)
        const dibujarCapaParcelasGris = (grupoCapa) => {
            if (!grupoCapa || !map.hasLayer(grupoCapa) || typeof grupoCapa.eachLayer !== 'function') return;
            grupoCapa.eachLayer(layer => {
                if (esParcelaSeleccionada(layer)) return;
                if (!layer.feature || !layer.feature.geometry) return;
                dibujarGeometriaEnCanvas(ctx, layer.feature.geometry, {
                    fillColor: '#cbd5e1',
                    fillOpacity: 0.5,
                    strokeColor: '#64748b',
                    lineWidth: 1.2
                });
            });
        };

        dibujarCapaParcelasGris(capaParcelas);
        dibujarCapaParcelasGris(capaParcelasCamino);

        // 4. Caminos rurales en tono gris oscuro neutro si están visibles en el mapa
        if (typeof capaCaminosRurales !== 'undefined' && capaCaminosRurales && map.hasLayer(capaCaminosRurales)) {
            capaCaminosRurales.eachLayer(layer => {
                if (!layer.feature || !layer.feature.geometry) return;
                dibujarGeometriaEnCanvas(ctx, layer.feature.geometry, {
                    strokeColor: '#64748b',
                    lineWidth: 3,
                    dash: [6, 6]
                });
            });
        }
        if (typeof capaCaminoResaltado !== 'undefined' && capaCaminoResaltado && map.hasLayer(capaCaminoResaltado)) {
            capaCaminoResaltado.eachLayer(layer => {
                if (!layer.feature || !layer.feature.geometry) return;
                dibujarGeometriaEnCanvas(ctx, layer.feature.geometry, {
                    strokeColor: '#475569',
                    lineWidth: 4.5
                });
            });
        }

        // 5. ÚNICAMENTE el lote seleccionado resaltado en color encima de todo
        if (feature && feature.geometry) {
            dibujarGeometriaEnCanvas(ctx, feature.geometry, {
                fillColor: '#ff0055',
                fillOpacity: 0.85,
                strokeColor: '#111111',
                lineWidth: 3.5
            });
        }

        // 6. Líneas y etiquetas de medición de lados de la parcela seleccionada
        if (typeof capaSegmentosMedidos !== 'undefined' && capaSegmentosMedidos && map.hasLayer(capaSegmentosMedidos)) {
            capaSegmentosMedidos.eachLayer(linea => {
                if (typeof linea.getLatLngs !== 'function') return;
                const latlngs = linea.getLatLngs();
                if (!latlngs || latlngs.length < 2) return;
                const p1 = map.latLngToContainerPoint(latlngs[0]);
                const p2 = map.latLngToContainerPoint(latlngs[1]);

                ctx.save();
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.strokeStyle = '#334155';
                ctx.lineWidth = 2.5;
                ctx.stroke();
                ctx.restore();

                const dist = latlngs[0].distanceTo(latlngs[1]);
                const midX = (p1.x + p2.x) / 2;
                const midY = (p1.y + p2.y) / 2;
                dibujarEtiquetaPillEnCanvas(ctx, midX, midY, `${dist.toFixed(1)} m`, {
                    font: 'bold 10px Arial, sans-serif',
                    bgColor: 'rgba(255, 255, 255, 0.94)',
                    borderColor: '#475569',
                    textColor: '#0f172a',
                    padX: 4,
                    padY: 2
                });
            });
        }

        // 7. Etiqueta TGI ÚNICAMENTE del lote seleccionado
        if (feature && feature.properties) {
            const tgiTexto = obtenerValorRural(feature.properties, ["TGIRural", "TGI Rural", "TGI"]);
            if (tgiTexto && tgiTexto !== "-" && capaActivaRural && typeof capaActivaRural.getBounds === 'function') {
                const centerLatLng = capaActivaRural.getBounds().getCenter();
                const ptCentro = map.latLngToContainerPoint(centerLatLng);
                dibujarEtiquetaPillEnCanvas(ctx, ptCentro.x, ptCentro.y, tgiTexto, {
                    font: 'bold 12px Arial, sans-serif',
                    bgColor: 'rgba(255, 255, 255, 0.96)',
                    borderColor: '#111111',
                    textColor: '#111111',
                    padX: 6,
                    padY: 3
                });
            }
        }

        return canvas.toDataURL('image/png');
    };

    try {
        return renderizarPlano(true);
    } catch (e) {
        console.warn("Canvas contaminado por CORS en tiles, generando plano vectorial en gris y color:", e);
        return renderizarPlano(false);
    }
}

async function capturarMapaRuralDataURL(feature) {
    return capturarMapaRuralCanvasNativo(feature);
}

async function imprimirFichaRural() {
    if (!parcelaActivaRural || !parcelaActivaRural.properties) {
        alert("No hay ninguna parcela seleccionada para imprimir.");
        return;
    }

    const p = parcelaActivaRural.properties;
    const tgiRural = obtenerValorRural(p, ["TGIRural", "TGI Rural", "TGI"]);
    const partida = obtenerValorRural(p, ["PARTIDA", "Partida"]);
    const titular = obtenerValorRural(p, ["Tit. Nombre", "Titular", "Contribuyente"]);

    const imgMapa = await capturarMapaRuralDataURL(parcelaActivaRural);

    let filasCatastralesHtml = "";
    for (let key in p) {
        const kLow = key.toLowerCase();
        const kNorm = kLow.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (kNorm.startsWith("nomenc")) continue;
        if (kNorm.includes("periodos deuda") || kNorm.includes("total adeudado")) continue;
        if (kNorm.includes("tit. nombre") || kNorm === "tit nombre" || kNorm === "titular") continue;
        if (kNorm.includes("periodos judiciales")) continue;
        if (kNorm.includes("deuda a la fecha")) continue;

        let val = p[key];
        if ((kLow.includes("importe") || kLow.includes("monto")) && typeof formatearMoneda === 'function') {
            val = formatearMoneda(val);
        }
        filasCatastralesHtml += `
            <p><strong>${key}:</strong> <span>${val !== null && val !== undefined && val !== "" ? val : "-"}</span></p>
        `;
    }

    const logoSrc = new URL('logo.png', window.location.href).href;
    const ventana = window.open('', '_blank', 'height=800,width=900');
    if (!ventana) {
        alert("Por favor, permita las ventanas emergentes en su navegador para imprimir.");
        return;
    }

    ventana.document.write(`
        <!DOCTYPE html>
        <html lang="es">
          <head>
            <meta charset="UTF-8">
            <title>Ficha Catastral Rural - TGI ${tgiRural}</title>
            <style>
              @page { size: A4 portrait; margin: 10mm; }
              body { font-family: Arial, sans-serif; padding: 10px; margin: 0; color: #1e293b; background: #fff; }
              .header-print { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #2c3e50; padding-bottom: 8px; margin-bottom: 12px; }
              .header-print-left { display: flex; align-items: center; gap: 12px; }
              .header-print-logo { height: 42px; width: auto; object-fit: contain; }
              .header-print h1 { margin: 0; font-size: 18px; color: #2c3e50; }
              .header-print span { font-size: 11px; color: #64748b; font-weight: bold; }
              .ficha-seccion { background: #fff; border: 1px solid #cbd5e1; padding: 8px 12px; margin-bottom: 8px; border-radius: 4px; }
              .bloque-identificacion { background: #f0f7ff; border: 1px solid #bae6fd; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
              .valor-ficha-bold, .valor-ficha-titular { font-weight: bold !important; color: #1d4ed8 !important; font-size: 13px; display: block; }
              .label-ficha { font-size: 9px; text-transform: uppercase; color: #475569; font-weight: 700; display: block; }
              .ficha-subtitulo { font-size: 12px; font-weight: bold; color: #1e293b; margin-bottom: 6px; border-bottom: 1px solid #3b82f6; text-transform: uppercase; padding-bottom: 2px; }
              .ficha-grid-2col { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; font-size: 12px; }
              p { margin: 3px 0; }
              .plano-box { border: 1px solid #cbd5e1; border-radius: 4px; padding: 8px; margin-top: 10px; text-align: center; }
              .plano-box h3 { font-size: 11px; margin: 0 0 6px 0; text-align: left; color: #334155; text-transform: uppercase; }
              .img-plano { width: 100%; max-height: 110mm; object-fit: contain; border: 1px solid #e2e8f0; }
            </style>
          </head>
          <body>
            <div class="header-print">
              <div class="header-print-left">
                <img src="${logoSrc}" alt="Logo" class="header-print-logo" onerror="this.style.display='none'" />
                <div>
                  <h1>Municipalidad de Rufino — Catastro Rural</h1>
                  <span>Ficha Catastral y Plano de Ubicación</span>
                </div>
              </div>
            </div>

            <div style="background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px; border-radius: 6px;">
              <div class="ficha-seccion bloque-identificacion">
                <div>
                  <span class="label-ficha">TGI Rural</span>
                  <span class="valor-ficha-bold"># ${tgiRural}</span>
                </div>
                <div>
                  <span class="label-ficha">Partida</span>
                  <span class="valor-ficha-bold">${partida}</span>
                </div>
                <div style="grid-column: span 2;">
                  <span class="label-ficha">Titular</span>
                  <span class="valor-ficha-titular">👤 ${titular}</span>
                </div>
              </div>

              <div class="ficha-seccion" style="margin-bottom: 0;">
                <div class="ficha-subtitulo">📍 Datos Catastrales Rurales</div>
                <div class="ficha-grid-2col">
                  ${filasCatastralesHtml}
                </div>
              </div>
            </div>

            ${imgMapa ? `
              <div class="plano-box">
                <h3>Plano Catastral de Ubicación</h3>
                <img src="${imgMapa}" class="img-plano" alt="Plano Catastral Rural" />
              </div>
            ` : ''}
          </body>
        </html>
    `);

    ventana.document.close();
    let yaImprimio = false;
    const lanzarImpresion = () => {
        if (yaImprimio || ventana.closed) return;
        yaImprimio = true;
        ventana.focus();
        ventana.print();
    };
    ventana.onload = () => setTimeout(lanzarImpresion, 200);
    setTimeout(lanzarImpresion, 600);
}

window.imprimirFichaRural = imprimirFichaRural;

// ==========================================================================
// CORRECCIÓN AUTOMÁTICA PARA ADVERTENCIAS DE FIREFOX (mozPressure / mozInputSource)
// ==========================================================================
if (typeof MouseEvent !== 'undefined') {
    if (!Object.getOwnPropertyDescriptor(MouseEvent.prototype, 'mozPressure')) {
        Object.defineProperty(MouseEvent.prototype, 'mozPressure', {
            get: function() { return this.pressure !== undefined ? this.pressure : 0; },
            configurable: true
        });
    }
    if (!Object.getOwnPropertyDescriptor(MouseEvent.prototype, 'mozInputSource')) {
        Object.defineProperty(MouseEvent.prototype, 'mozInputSource', {
            get: function() {
                if (this.pointerType === 'pen') return 2;
                if (this.pointerType === 'touch') return 3;
                return 1;
            },
            configurable: true
        });
    }
}

// ==========================================================================
// INICIALIZACIÓN DEL MAPA Y VARIABLES GLOBALES
// ==========================================================================
const map = L.map('map').setView([-34.15, -62.6], 10);
let capaZonas, capaParcelas, capaReferencias, marcadorCoordenada;
let capaSegmentosMedidos = L.featureGroup(); 
let datosRuralesGlobal = null; 
let datosReferenciasGlobal = null; 
let referenciasVisibles = false;
let graficoVisible = false;
let topDeudoresVisible = false;
let informeHectareasVisible = false;
let capaCaminosRurales = null;
let parcelaActivaRural = null;
let capaActivaRural = null;

// Variables para menú de caminos rurales y reportes
let listaCaminosGlobal = [];
let capaCaminoResaltado = null;
let capaParcelasCamino = null;
let panelCaminosVisible = false;
let parcelasCaminoActual = [];
let caminoActualSeleccionado = null;

// Capas base: OpenStreetMap y Satelital (Esri)
let capaOSM = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    crossOrigin: 'anonymous'
}).addTo(map);

let capaSatelital = L.layerGroup([
    L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Tiles &copy; Esri',
        crossOrigin: 'anonymous'
    }),
    L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', {
        crossOrigin: 'anonymous'
    }),
    L.tileLayer('https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
        crossOrigin: 'anonymous'
    })
]);

let satelitalActiva = false;

function toggleImagenSatelital() {
    const btn = document.getElementById('btn-satelital');
    if (satelitalActiva) {
        map.removeLayer(capaSatelital);
        capaOSM.addTo(map);
        if (btn) btn.classList.remove('activo');
    } else {
        map.removeLayer(capaOSM);
        capaSatelital.addTo(map);
        if (btn) btn.classList.add('activo');
    }
    satelitalActiva = !satelitalActiva;
}

const colores = ['#e6194b', '#3cb44b', '#ffe119', '#4363d8', '#f58231', '#911eb4'];

function limpiarMonto(texto) {
    if (texto === null || texto === undefined) return 0;
    if (typeof texto === 'number') return texto;
    let str = texto.toString().trim();
    if (!str) return 0;
    
    str = str.replace(/\$/g, '').replace(/\s+/g, '');
    
    const tieneComa = str.includes(',');
    const tienePunto = str.includes('.');

    if (tieneComa && tienePunto) {
        const posComa = str.lastIndexOf(',');
        const posPunto = str.lastIndexOf('.');

        if (posPunto > posComa) {
            str = str.replace(/,/g, '');
        } else {
            str = str.replace(/\./g, '').replace(',', '.');
        }
    } else if (tieneComa && !tienePunto) {
        str = str.replace(',', '.');
    } else if (tienePunto && !tieneComa) {
        const partes = str.split('.');
        const ultimaParte = partes[partes.length - 1];
        
        if (partes.length > 2 || ultimaParte.length > 2) {
            str = str.replace(/\./g, '');
        }
    }

    let resultadoFlotante = parseFloat(str);
    return isNaN(resultadoFlotante) ? 0 : resultadoFlotante;
}

function formatearMoneda(valor) {
    let numero = limpiarMonto(valor);
    return "$ " + numero.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function obtenerFechaDeuda() {
    if (!datosRuralesGlobal || !datosRuralesGlobal.features || datosRuralesGlobal.features.length === 0) {
        return "";
    }
    for (let f of datosRuralesGlobal.features) {
        if (f.properties) {
            let keyFecha = Object.keys(f.properties).find(k => k.toLowerCase().includes("deuda a la fecha"));
            if (keyFecha && f.properties[keyFecha]) {
                return f.properties[keyFecha].toString().trim();
            }
        }
    }
    return "";
}

// CÁLCULO MÉTRICO DE LONGITUD DE CAMINOS RURALES
function calcularLongitudFeature(feature) {
    let totalMetros = 0;
    let coords = feature.geometry.coordinates;
    
    function distanciaEntrePuntos(c1, c2) {
        let p1 = L.latLng(c1[1], c1[0]);
        let p2 = L.latLng(c2[1], c2[0]);
        return p1.distanceTo(p2);
    }

    if (feature.geometry.type === 'LineString') {
        for (let i = 0; i < coords.length - 1; i++) {
            totalMetros += distanciaEntrePuntos(coords[i], coords[i+1]);
        }
    } else if (feature.geometry.type === 'MultiLineString') {
        coords.forEach(linea => {
            for (let i = 0; i < linea.length - 1; i++) {
                totalMetros += distanciaEntrePuntos(linea[i], linea[i+1]);
            }
        });
    }
    return totalMetros;
}

function formatearLongitud(metros) {
    if (metros >= 1000) {
        return (metros / 1000).toFixed(2) + " km";
    }
    return Math.round(metros) + " m";
}

// DETECCION DINÁMICA DEL NOMBRE DEL CAMINO
function obtenerNombreCamino(feature, indice) {
    if (!feature || !feature.properties) return `Camino Rural ${indice + 1}`;
    const p = feature.properties;
    
    for (let key of Object.keys(p)) {
        let kLow = key.toLowerCase();
        if (kLow === 'name' || kLow === 'nombre' || kLow === 'camino' || kLow === 'ref' || kLow === 'etiqueta' || kLow.includes('nombre') || kLow.includes('camino')) {
            if (p[key] && p[key].toString().trim() !== "") {
                return p[key].toString().trim();
            }
        }
    }
    for (let key of Object.keys(p)) {
        if (p[key] && typeof p[key] === 'string' && p[key].trim() !== "") {
            return p[key].trim();
        }
    }
    return `Camino Rural ${indice + 1}`;
}

// ==========================================================================
// 1. CARGA DE ARCHIVOS GEOJSON
// ==========================================================================
fetch('zonas.geojson')
    .then(res => res.json())
    .then(data => {
        capaZonas = L.geoJSON(data, {
            style: (feature) => ({
                fillColor: colores[feature.properties.id % colores.length],
                weight: 2,
                color: 'white',
                fillOpacity: 0.5
            }),
            onEachFeature: (feature, layer) => {
                layer.bindTooltip("Hoja " + feature.properties.id, {
                    permanent: true,
                    direction: 'center',
                    className: 'etiqueta-zona'
                });
                layer.on('click', function(e) {
                    comenzarAuditoriaZona(feature.properties.id, e.target.getBounds());
                });
            }
        }).addTo(map);
        map.fitBounds(capaZonas.getBounds());
        prepararCapasAuxiliares();
    })
    .catch(err => console.error("Error zonas:", err));

fetch('rurales.geojson')
    .then(res => res.json())
    .then(data => { 
        datosRuralesGlobal = data; 
        configurarLanzadorAutomaticoDatalist();
    })
    .catch(err => console.error("Error rurales:", err));

function comenzarAuditoriaZona(idHoja, bounds) {
    if (map.hasLayer(capaZonas)) {
        map.removeLayer(capaZonas); 
    }
    const idHojaNumerico = parseInt(idHoja, 10);
    cargarParcelas(idHojaNumerico, bounds);

    generarGraficoBarrasDinamicas(idHojaNumerico);
    const modal = document.getElementById('modal-grafico-barras');
    const btn = document.getElementById('btn-grafico');
    if (modal && btn) {
        modal.style.display = 'block';
        btn.classList.add('activo');
        graficoVisible = true;
    }
}

// ==========================================================================
// 2. REFERENCIAS Y CAMINOS RURALES (LECTURA DESDE caminos.geojson)
// ==========================================================================
function prepararCapasAuxiliares() {
    fetch('referencias.geojson')
        .then(res => res.json())
        .then(data => {
            datosReferenciasGlobal = data; 
            capaReferencias = L.geoJSON(data, {
                filter: function(feature) {
                    return feature.geometry && feature.geometry.type === 'Point';
                },
                pointToLayer: function (feature, latlng) {
                    let p = feature.properties;
                    let nombreVisible = p.Name || p.nombre || p.NOMBRE || "Punto sin nombre";
                    let textoIcono = L.divIcon({
                        className: 'texto-referencia-mapa',
                        html: `<div>📍 ${nombreVisible}</div>`,
                        iconSize: null 
                    });
                    return L.marker(latlng, { icon: textoIcono });
                }
            });
        })
        .catch(err => console.error("Error referencias:", err));

    fetch('caminos.geojson')
        .then(res => res.json())
        .then(data => {
            listaCaminosGlobal = [];
            let contadorCamino = 0;

            capaCaminosRurales = L.geoJSON(data, {
                filter: function(feature) {
                    let esCamino = feature.geometry && 
                          (feature.geometry.type === 'LineString' || feature.geometry.type === 'MultiLineString');
                    
                    if (esCamino) {
                        let nombreCamino = obtenerNombreCamino(feature, contadorCamino);
                        let longitud = calcularLongitudFeature(feature);
                        
                        feature._nombreCalculado = nombreCamino;

                        listaCaminosGlobal.push({
                            id: "camino_id_" + contadorCamino++,
                            nombre: nombreCamino,
                            feature: feature,
                            longitud: longitud
                        });
                    }
                    return esCamino;
                },
                style: function(feature) {
                    return {
                        color: '#e67e22',
                        weight: 4,
                        opacity: 0.85,
                        dashArray: '6, 6'
                    };
                },
                onEachFeature: function(feature, layer) {
                    let nombreCamino = feature._nombreCalculado || obtenerNombreCamino(feature, 0);
                    let longitud = calcularLongitudFeature(feature);
                    let textoLongitud = formatearLongitud(longitud);

                    layer.bindTooltip(`
                        <div style="font-weight: 700; font-size: 12px; color: #0f172a;">${nombreCamino}</div>
                        <div style="font-size: 11px; color: #0284c7; font-weight: 600; margin-top: 2px;">📏 Longitud: ${textoLongitud}</div>
                    `, {
                        sticky: true,
                        className: 'burbuja-camino-burbuja'
                    });
                }
            }).addTo(map);

            poblarDesplegableCaminos();
        })
        .catch(err => console.error("Error cargando caminos.geojson:", err));
}

function toggleReferencias() {
    if (!capaReferencias && !capaCaminosRurales) return;
    if (referenciasVisibles) {
        if (capaReferencias) map.removeLayer(capaReferencias);
        if (capaCaminosRurales) map.removeLayer(capaCaminosRurales);
        document.getElementById('btn-referencias').innerText = "📍 Mostrar Referencias";
        document.getElementById('btn-referencias').classList.remove('activo');
    } else {
        if (capaReferencias) capaReferencias.addTo(map);
        if (capaCaminosRurales) capaCaminosRurales.addTo(map);
        document.getElementById('btn-referencias').innerText = "📍 Ocultar Referencias";
        document.getElementById('btn-referencias').classList.add('activo');
    }
    referenciasVisibles = !referenciasVisibles;
}

// 2.1 MENÚ DESPLEGABLE Y AUDITORÍA DE CAMINOS
function togglePanelCaminos() {
    const panel = document.getElementById('panel-caminos-rurales');
    const btn = document.getElementById('btn-caminos');
    if (!panel || !btn) return;

    if (panelCaminosVisible) {
        panel.style.display = 'none';
        btn.classList.remove('activo');
    } else {
        panel.style.display = 'flex';
        btn.classList.add('activo');
    }
    panelCaminosVisible = !panelCaminosVisible;
}

function poblarDesplegableCaminos() {
    const select = document.getElementById('select-camino-rural');
    if (!select) return;
    select.innerHTML = `<option value="">-- Seleccionar Camino Exacto --</option>`;

    listaCaminosGlobal.sort((a, b) => a.nombre.localeCompare(b.nombre, undefined, { numeric: true, sensitivity: 'base' }));

    listaCaminosGlobal.forEach(c => {
        let opt = document.createElement('option');
        opt.value = c.id; 
        opt.textContent = `${c.nombre} (${formatearLongitud(c.longitud)})`;
        select.appendChild(opt);
    });
}

function distanciaPuntoASegmento(p, a, b) {
    const cosLat = Math.cos(p.lat * Math.PI / 180);
    const x = (p.lng - a.lng) * 111320 * cosLat;
    const y = (p.lat - a.lat) * 111320;
    const x2 = (b.lng - a.lng) * 111320 * cosLat;
    const y2 = (b.lat - a.lat) * 111320;

    const l2 = x2 * x2 + y2 * y2;
    if (l2 === 0) return Math.hypot(x, y);

    let t = (x * x2 + y * y2) / l2;
    t = Math.max(0, Math.min(1, t));

    const projX = t * x2;
    const projY = t * y2;

    return Math.hypot(x - projX, y - projY);
}

// BÚSQUEDA OPTIMIZADA DE PARCELAS A AMBOS LADOS DEL CAMINO
function obtenerParcelasEnCamino(caminoObj, umbralMetros = 150) {
    if (!datosRuralesGlobal || !datosRuralesGlobal.features) return [];
    
    let segmentos = [];
    let geom = caminoObj.feature.geometry;
    let lineas = geom.type === 'LineString' ? [geom.coordinates] : geom.coordinates;
    
    lineas.forEach(coords => {
        for (let i = 0; i < coords.length - 1; i++) {
            segmentos.push({
                a: L.latLng(coords[i][1], coords[i][0]),
                b: L.latLng(coords[i+1][1], coords[i+1][0])
            });
        }
    });

    let parcelasEncontradas = [];

    datosRuralesGlobal.features.forEach(fParcela => {
        if (!fParcela.geometry || !fParcela.geometry.coordinates) return;
        
        let coords = fParcela.geometry.coordinates;
        let type = fParcela.geometry.type;
        let puntosAProbar = [];

        if (type === 'Polygon') {
            let sumLat = 0, sumLng = 0, count = 0;
            coords[0].forEach(c => {
                puntosAProbar.push(L.latLng(c[1], c[0]));
                sumLat += c[1];
                sumLng += c[0];
                count++;
            });
            if (count > 0) puntosAProbar.push(L.latLng(sumLat / count, sumLng / count));
        } else if (type === 'MultiPolygon') {
            coords.forEach(poly => {
                let sumLat = 0, sumLng = 0, count = 0;
                poly[0].forEach(c => {
                    puntosAProbar.push(L.latLng(c[1], c[0]));
                    sumLat += c[1];
                    sumLng += c[0];
                    count++;
                });
                if (count > 0) puntosAProbar.push(L.latLng(sumLat / count, sumLng / count));
            });
        }

        let estaCerca = false;
        for (let pt of puntosAProbar) {
            for (let seg of segmentos) {
                let dist = distanciaPuntoASegmento(pt, seg.a, seg.b);
                if (dist <= umbralMetros) {
                    estaCerca = true;
                    break;
                }
            }
            if (estaCerca) break;
        }

        if (estaCerca) {
            parcelasEncontradas.push(fParcela);
        }
    });

    return parcelasEncontradas;
}

function seleccionarCaminoExacto(idCamino) {
    if (!idCamino) {
        limpiarSeleccionCamino();
        return;
    }

    const caminoObj = listaCaminosGlobal.find(c => c.id === idCamino);
    if (!caminoObj) return;

    caminoActualSeleccionado = caminoObj;

    if (capaCaminoResaltado) map.removeLayer(capaCaminoResaltado);
    if (capaParcelasCamino) map.removeLayer(capaParcelasCamino);
    if (capaParcelas) map.removeLayer(capaParcelas);
    capaSegmentosMedidos.clearLayers();

    const parcelasAbarcadas = obtenerParcelasEnCamino(caminoObj);
    parcelasCaminoActual = parcelasAbarcadas;

    // DIBUJA LAS PARCELAS DE AMBOS LADOS EN EL MAPA CON SEMÁFORO FISCAL
    capaParcelasCamino = L.geoJSON({ type: "FeatureCollection", features: parcelasAbarcadas }, {
        style: (feature) => {
            const p = feature.properties;
            let keyPeriodos = Object.keys(p).find(k => k.toLowerCase().includes("periodos")) || "Periodos Deuda";
            let periodos = parseInt(p[keyPeriodos], 10) || 0;
            
            let colorSemaforo = '#2ecc71'; 
            if (periodos >= 2 && periodos <= 3) { 
                colorSemaforo = '#f1c40f'; 
            } else if (periodos >= 4) { 
                colorSemaforo = '#e74c3c'; 
            }

            return { 
                color: '#1e293b', 
                weight: 1.5, 
                fillColor: colorSemaforo, 
                fillOpacity: 0.75 
            };
        },
        onEachFeature: (feature, layer) => {
            const p = feature.properties;
            if (p.TGIRural) {
                layer.bindTooltip(p.TGIRural.toString(), { 
                    permanent: true, direction: 'center', className: 'etiqueta-parcela' 
                });
            }

            layer.on('click', function(e) {
                parcelaActivaRural = feature;
                capaActivaRural = layer;
                medirLadosDeParcela(feature);

                let tablaHtml = `<table class="ficha-tabla" style="width:100%; border-collapse:collapse;">`;
                for (let key in p) {
                    let keyMinuscula = key.toLowerCase();
                    if (keyMinuscula.startsWith("nomenc")) continue;

                    let valor = p[key];
                    if (keyMinuscula.includes("periodos deuda")) {
                        valor = parseInt(valor, 10) || 0;
                    } else if (keyMinuscula === "total adeudado sin judic." || keyMinuscula.includes("importe") || keyMinuscula.includes("monto")) {
                        valor = formatearMoneda(valor);
                    }
                    tablaHtml += `<tr style="border-bottom:1px solid #e2e8f0;"><td class="label" style="font-weight:bold; color:#64748b; padding:6px 10px 6px 0; font-size:11px;">${key}</td><td style="font-size:11px; color:#0f172a; font-weight: 500; padding:6px 0;">${valor !== null && valor !== undefined ? valor : '-'}</td></tr>`;
                }
                tablaHtml += `</table>`;

                document.getElementById('contenido-tabla-datos').innerHTML = tablaHtml;
                document.getElementById('panel-datos-parcela').style.display = 'flex';
                if (e && e.latlng) L.DomEvent.stopPropagation(e);
            });
        }
    }).addTo(map);

    // RESALTA EL CAMINO POR ENCIMA DE LAS PARCELAS
    capaCaminoResaltado = L.geoJSON(caminoObj.feature, {
        style: {
            color: '#0284c7',
            weight: 6,
            opacity: 0.95
        }
    }).addTo(map);

    if (map.hasLayer(capaZonas)) map.removeLayer(capaZonas);

    const bounds = capaCaminoResaltado.getBounds();
    if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [40, 40] });
    }

    document.getElementById('lbl-nombre-camino').innerText = caminoObj.nombre;
    document.getElementById('lbl-longitud-camino').innerText = `📏 Longitud Total: ${formatearLongitud(caminoObj.longitud)}`;
    document.getElementById('info-camino-detalle').style.display = 'block';
    
    generarSemaforoCaminoSeleccionado(parcelasAbarcadas);
    document.getElementById('btn-reset').style.display = 'block';
}

function generarSemaforoCaminoSeleccionado(parcelas) {
    let counts = { Verde: 0, Amarillo: 0, Rojo: 0 };
    let totalAdeudadoMonto = 0;
    let total = parcelas.length;

    parcelas.forEach(f => {
        let p = f.properties;
        let keyPeriodos = Object.keys(p).find(k => k.toLowerCase().includes("periodos")) || "Periodos Deuda";
        let periodos = parseInt(p[keyPeriodos], 10) || 0;
        
        let keyMonto = Object.keys(p).find(k => k.toLowerCase().includes("total adeudado") || k.toLowerCase().includes("importe") || k.toLowerCase().includes("monto")) || "Total Adeudado sin judic.";
        let monto = limpiarMonto(p[keyMonto]);

        totalAdeudadoMonto += monto;
        counts[obtenerCategoriaSemaforo(periodos)]++;
    });

    let pctV = total > 0 ? ((counts.Verde / total) * 100).toFixed(1) : 0;
    let pctA = total > 0 ? ((counts.Amarillo / total) * 100).toFixed(1) : 0;
    let pctR = total > 0 ? ((counts.Rojo / total) * 100).toFixed(1) : 0;

    document.getElementById('contenedor-semaforo-camino').innerHTML = `
        <div style="font-weight: 700; font-size: 12px; color: #1e293b; margin-bottom: 6px; text-align: center;">
            📊 Semáforo Fiscal de Ambos Lados (${total} parcelas)
        </div>
        <div class="tarjeta-metrica-global" style="background: #ffffff; padding: 10px; border-radius: 8px; border: 1px solid #e2e8f0;">
            <div class="item-barra-progreso">
                <div class="info-barra"><span>🟢 Al Día</span> <strong>${pctV}% (${counts.Verde})</strong></div>
                <div class="linea-progreso-fondo"><div class="linea-progreso-relleno verde" style="width: ${pctV}%"></div></div>
            </div>
            <div class="item-barra-progreso">
                <div class="info-barra"><span>🟡 Mediana</span> <strong>${pctA}% (${counts.Amarillo})</strong></div>
                <div class="linea-progreso-fondo"><div class="linea-progreso-relleno amarillo" style="width: ${pctA}%"></div></div>
            </div>
            <div class="item-barra-progreso">
                <div class="info-barra"><span>🔴 Deuda</span> <strong>${pctR}% (${counts.Rojo})</strong></div>
                <div class="linea-progreso-fondo"><div class="linea-progreso-relleno rojo" style="width: ${pctR}%"></div></div>
            </div>
            <div style="margin-top: 10px; padding-top: 8px; border-top: 1px solid #cbd5e1; font-size: 11px; text-align: center; font-weight: 700; color: #dc2626;">
                💰 Deuda Total: ${formatearMoneda(totalAdeudadoMonto)}
            </div>
            
            <!-- BOTÓN INFORME PDF (Ubicado justo debajo de la deuda) -->
            <button onclick="generarInformeCaminoPDF()" style="margin-top: 10px; width: 100%; background: #0284c7; color: white; border: none; padding: 8px 12px; border-radius: 6px; font-weight: 700; font-size: 11px; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); transition: all 0.2s ease;">
                📄 Informe PDF
            </button>
        </div>
    `;
}

// GENERACIÓN DEL REPORTE/INFORME DE PARCELAS DEL CAMINO (FORMATO IGUAL A TOP DEUDORES)
function generarInformeCaminoPDF() {
    if (!parcelasCaminoActual || parcelasCaminoActual.length === 0) {
        alert("No hay parcelas seleccionadas en este camino para generar el informe.");
        return;
    }

    let mapTGI = {};
    let totalAdeudadoCamino = 0;

    parcelasCaminoActual.forEach(f => {
        let p = f.properties;
        let tgiRaw = p["TGIRural"] ? p["TGIRural"].toString().trim() : "S/D";
        
        let keyPeriodos = Object.keys(p).find(k => k.toLowerCase().includes("periodos")) || "Periodos Deuda";
        let periodos = parseInt(p[keyPeriodos], 10) || 0;

        let keyMonto = Object.keys(p).find(k => k.toLowerCase().includes("total adeudado") || k.toLowerCase().includes("importe") || k.toLowerCase().includes("monto")) || "Total Adeudado sin judic.";
        let montoLimpio = limpiarMonto(p[keyMonto]);

        if (!mapTGI[tgiRaw]) {
            mapTGI[tgiRaw] = {
                tgi: tgiRaw,
                titular: p["Tit. Nombre"] || "Sin Titular Registrado",
                periodos: periodos,
                monto: montoLimpio
            };
        } else {
            if (montoLimpio > mapTGI[tgiRaw].monto) mapTGI[tgiRaw].monto = montoLimpio;
            if (periodos > mapTGI[tgiRaw].periodos) mapTGI[tgiRaw].periodos = periodos;
        }
    });

    let listaParcelas = Object.values(mapTGI);
    listaParcelas.sort((a, b) => b.monto - a.monto);

    listaParcelas.forEach(d => totalAdeudadoCamino += d.monto);

    let fechaTexto = obtenerFechaDeuda();
    let badgeFecha = fechaTexto ? `📅 Deuda a la fecha: ${fechaTexto}` : "📅 Deudas a la fecha";
    let columnaMontoTitulo = fechaTexto ? `Deuda Total TGI (al ${fechaTexto})` : "Deuda Total TGI a la Fecha";
    let nombreCamino = caminoActualSeleccionado ? caminoActualSeleccionado.nombre : "Camino Rural";
    let longCamino = caminoActualSeleccionado ? formatearLongitud(caminoActualSeleccionado.longitud) : "";

    let filasHtml = "";
    listaParcelas.forEach((d) => {
        let badgeClass = "badge-rojo";
        if (d.periodos <= 1) badgeClass = "badge-verde";
        else if (d.periodos <= 3) badgeClass = "badge-amarillo";

        filasHtml += `
            <tr onclick="hacerClicFilaTop('${d.tgi}')">
                <td style="padding: 14px 18px;"><span class="celda-tgi-resaltada">${d.tgi}</span></td>
                <td style="padding: 14px 18px; color: #0f172a; font-weight: 600; text-transform: uppercase; font-size: 12px;">${d.titular}</td>
                <td style="text-align: center; padding: 14px 18px;"><span class="badge-periodos ${badgeClass}">${d.periodos} Períodos</span></td>
                <td style="text-align: right; font-weight: 800; color: #dc2626; font-size: 14px; padding: 14px 18px; font-family: 'Courier New', Courier, monospace;">${formatearMoneda(d.monto)}</td>
            </tr>
        `;
    });

    const vistaCompleta = document.getElementById('pantalla-completa-top');
    const contenedorTabla = document.getElementById('contenedor-tabla-grande-top');
    const elemTitulo = document.getElementById('titulo-reporte-pantalla');
    if (elemTitulo) elemTitulo.innerText = `🛣️ Informe Catastral: ${nombreCamino}`;

    contenedorTabla.style.width = "100%";

    contenedorTabla.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px; flex-wrap: wrap; gap: 10px;">
            <div>
                <span style="font-size: 13px; color: #64748b;">Longitud total trazada: <strong>${longCamino}</strong> | Lotes Linderos: <strong>${listaParcelas.length}</strong></span>
            </div>
            <div style="display: flex; gap: 10px; align-items: center;">
                <span style="font-weight: 700; color: #0284c7; background-color: #e0f2fe; padding: 6px 12px; border-radius: 6px; font-size: 12px;">${badgeFecha}</span>
            </div>
        </div>
        <table class="gran-tabla-reporte">
            <thead>
                <tr>
                    <th style="padding: 14px 18px; text-align: left;">Identificador TGI</th>
                    <th style="padding: 14px 18px; text-align: left;">Contribuyente / Titular Registral</th>
                    <th style="padding: 14px 18px; text-align: center; width: 200px;">Periodos Adeudados</th>
                    <th style="padding: 14px 18px; text-align: right; width: 260px;">${columnaMontoTitulo}</th>
                </tr>
            </thead>
            <tbody>
                ${filasHtml}
            </tbody>
            <tfoot>
                <tr style="background: #f8fafc; font-weight: bold;">
                    <td colspan="3" style="padding: 14px 18px; text-align: right; font-size: 13px; color: #1e293b;">DEUDA TOTAL ACUMULADA DEL CAMINO:</td>
                    <td style="padding: 14px 18px; text-align: right; color: #dc2626; font-size: 15px; font-family: 'Courier New', Courier, monospace;">${formatearMoneda(totalAdeudadoCamino)}</td>
                </tr>
            </tfoot>
        </table>
    `;

    vistaCompleta.style.display = 'block';
    topDeudoresVisible = true;
}

function limpiarSeleccionCamino() {
    if (capaCaminoResaltado) map.removeLayer(capaCaminoResaltado);
    if (capaParcelasCamino) map.removeLayer(capaParcelasCamino);
    document.getElementById('select-camino-rural').value = "";
    document.getElementById('info-camino-detalle').style.display = 'none';
    parcelasCaminoActual = [];
    caminoActualSeleccionado = null;
}

function obtenerRumbo(pt1, pt2) {
    let dLng = (pt2.lng - pt1.lng) * Math.cos(Math.PI / 180 * pt1.lat);
    let dLat = pt2.lat - pt1.lat;
    let angle = Math.atan2(dLng, dLat) * 180 / Math.PI;
    return (angle + 360) % 360;
}

function medirLadosDeParcela(feature) {
    capaSegmentosMedidos.clearLayers(); 
    if (!feature.geometry || (feature.geometry.type !== 'Polygon' && feature.geometry.type !== 'MultiPolygon')) return;
    const poligonos = feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates;

    poligonos.forEach(anilloExterior => {
        const coordenadas = feature.geometry.type === 'Polygon' ? anilloExterior : anilloExterior[0];
        if (coordenadas.length < 3) return;

        let verticesSimplificados = [];
        let puntosOriginales = coordenadas.map(c => L.latLng(c[1], c[0]));
        let pActual = puntosOriginales[0];
        verticesSimplificados.push(pActual);

        for (let i = 1; i < puntosOriginales.length; i++) {
            let pSiguiente = puntosOriginales[i];
            if (i === puntosOriginales.length - 1) break;

            let rumboCorteActual = obtenerRumbo(pActual, pSiguiente);
            let pFuturo = puntosOriginales[i + 1];
            let rumboCorteSiguiente = obtenerRumbo(pSiguiente, pFuturo);

            let diferenciaAngulo = Math.abs(rumboCorteActual - rumboCorteSiguiente);
            if (diferenciaAngulo > 180) diferenciaAngulo = 360 - diferenciaAngulo;

            if (diferenciaAngulo > 6) {
                verticesSimplificados.push(pSiguiente);
                pActual = pSiguiente;
            }
        }
        verticesSimplificados.push(puntosOriginales[puntosOriginales.length - 1]);

        for (let j = 0; j < verticesSimplificados.length - 1; j++) {
            let esquina1 = verticesSimplificados[j];
            let esquina2 = verticesSimplificados[j + 1];

            let distanciaLadoCompleto = esquina1.distanceTo(esquina2);
            if (distanciaLadoCompleto < 3) continue;

            let lineaLado = L.polyline([esquina1, esquina2], { color: '#2980b9', weight: 4, opacity: 0.85 });
            lineaLado.bindTooltip(`${distanciaLadoCompleto.toFixed(1)} m`, {
                permanent: true, direction: 'center', className: 'etiqueta-medida-segmento'
            });
            capaSegmentosMedidos.addLayer(lineaLado);
        }
    });
    capaSegmentosMedidos.addTo(map);
}

// ==========================================================================
// 3. CAPA PARCELAS Y SEMÁFORO FISCAL
// ==========================================================================
function cargarParcelas(idHoja, bounds, valorBuscadoOriginal = null) {
    if (capaParcelas) map.removeLayer(capaParcelas);
    capaSegmentosMedidos.clearLayers(); 
    renderizarCapaParcelas(idHoja, bounds, valorBuscadoOriginal);
}

function renderizarCapaParcelas(idHoja, bounds, valorBuscadoOriginal) {
    let unLoteYaAbrioFicha = false; 

    capaParcelas = L.geoJSON(datosRuralesGlobal, {
        filter: (feature) => {
            if (!feature.properties || !feature.properties.Hoja) return false;
            if (!feature.geometry || !feature.geometry.coordinates || feature.geometry.coordinates.length === 0) return false;
            return parseInt(feature.properties.Hoja, 10) === parseInt(idHoja, 10);
        },
        style: (feature) => {
            const p = feature.properties;
            
            let coincideBusqueda = false;
            if (valorBuscadoOriginal) {
                const v = valorBuscadoOriginal.toLowerCase();
                const partida = p["PARTIDA"] ? p["PARTIDA"].toString().toLowerCase() : "";
                const tgi = p["TGIRural"] ? p["TGIRural"].toString().toLowerCase() : "";
                const titular = p["Tit. Nombre"] ? p["Tit. Nombre"].toString().toLowerCase() : "";
                if (partida === v || tgi === v || titular === v || titular.includes(v)) {
                    coincideBusqueda = true;
                }
            }

            if (coincideBusqueda) {
                return { color: '#002855', weight: 4, fillColor: '#00b4d8', fillOpacity: 0.85 };
            }

            let keyPeriodos = Object.keys(p).find(k => k.toLowerCase().includes("periodos")) || "Periodos Deuda";
            let periodos = parseInt(p[keyPeriodos], 10) || 0;
            
            let colorSemaforo = '#2ecc71'; 

            if (periodos >= 2 && periodos <= 3) { 
                colorSemaforo = '#f1c40f'; 
            } else if (periodos >= 4) { 
                colorSemaforo = '#e74c3c'; 
            }

            return { 
                color: '#334155', 
                weight: 1.2, 
                fillColor: colorSemaforo, 
                fillOpacity: 0.65 
            };
        },
        onEachFeature: (feature, layer) => {
            const p = feature.properties;
            if (p.TGIRural && typeof layer.getBounds === 'function') {
                try {
                    const boundsLayer = layer.getBounds();
                    if (boundsLayer.isValid()) {
                        layer.bindTooltip(p.TGIRural.toString(), { 
                            permanent: true, direction: 'center', className: 'etiqueta-parcela' 
                        });
                    }
                } catch (e) {}
            }

            layer.on('click', function(e) {
                parcelaActivaRural = feature;
                capaActivaRural = layer;
                medirLadosDeParcela(feature);

                let tablaHtml = `<table class="ficha-tabla" style="width:100%; border-collapse:collapse;">`;
                for (let key in p) {
                    let keyMinuscula = key.toLowerCase();
                    if (keyMinuscula.startsWith("nomenc")) continue;

                    let valor = p[key];
                    if (keyMinuscula.includes("periodos deuda")) {
                        valor = parseInt(valor, 10) || 0;
                    } else if (keyMinuscula === "total adeudado sin judic." || keyMinuscula.includes("importe") || keyMinuscula.includes("monto")) {
                        valor = formatearMoneda(valor);
                    }
                    tablaHtml += `<tr style="border-bottom:1px solid #e2e8f0;"><td class="label" style="font-weight:bold; color:#64748b; padding:6px 10px 6px 0; font-size:11px;">${key}</td><td style="font-size:11px; color:#0f172a; font-weight: 500; padding:6px 0;">${valor !== null && valor !== undefined ? valor : '-'}</td></tr>`;
                }
                tablaHtml += `</table>`;

                document.getElementById('contenido-tabla-datos').innerHTML = tablaHtml;
                document.getElementById('panel-datos-parcela').style.display = 'flex';
                if (e && e.latlng) L.DomEvent.stopPropagation(e);
            });

            if (valorBuscadoOriginal) {
                const v = valorBuscadoOriginal.toLowerCase();
                const partida = p["PARTIDA"] ? p["PARTIDA"].toString().toLowerCase() : "";
                const tgi = p["TGIRural"] ? p["TGIRural"].toString().toLowerCase() : "";
                const titular = p["Tit. Nombre"] ? p["Tit. Nombre"].toString().toLowerCase() : "";
                
                if (partida === v || tgi === v || titular === v || titular.includes(v)) {
                    setTimeout(() => {
                        if (layer._path) layer._path.classList.add('parcela-titilando');
                        
                        if (!unLoteYaAbrioFicha) {
                            medirLadosDeParcela(feature); 
                            layer.fireEvent('click'); 
                            unLoteYaAbrioFicha = true;
                        }
                    }, 600);
                }
            }
        }
    }).addTo(map);

    if (map.hasLayer(capaZonas)) map.removeLayer(capaZonas);
    
    if (bounds && typeof bounds.isValid === 'function' && bounds.isValid()) {
        map.fitBounds(bounds, { padding: [30, 30] });
    }
    document.getElementById('btn-reset').style.display = 'block';
}

function cerrarPanelDatos() {
    document.getElementById('panel-datos-parcela').style.display = 'none';
    document.getElementById('contenido-tabla-datos').innerHTML = "";
    document.getElementById('input-busqueda').value = "";
    parcelaActivaRural = null;
    capaActivaRural = null;
}

// ==========================================================================
// 4. AUTOCOMPLETADO ROBUSTO Y BÚSQUEDA CATASTRAL / COORDENADAS UNIFICADA
// ==========================================================================
function actualizarCoincidencias() {
    const input = document.getElementById('input-busqueda');
    const valor = input.value.trim().toLowerCase();
    const datalist = document.getElementById('coincidencias');
    
    // Limpiar opciones previas
    datalist.innerHTML = ""; 
    
    // Si el texto es muy corto, es coordenada o no hay datos, no genera lista
    if (valor.length < 2 || !datosRuralesGlobal || (typeof esTextoCoordenadas === 'function' && esTextoCoordenadas(valor))) {
        return;
    }
    
    let contador = 0;
    let opcionesAgregadas = new Set(); // Evita registros duplicados

    for (let f of datosRuralesGlobal.features) {
        const p = f.properties;
        if (!p) continue;

        const partida = p["PARTIDA"] ? p["PARTIDA"].toString().toLowerCase() : "";
        const tgi = p["TGIRural"] ? p["TGIRural"].toString().toLowerCase() : "";
        const titular = p["Tit. Nombre"] ? p["Tit. Nombre"].toString().toLowerCase() : "";
        
        // Verifica si el texto ingresado (apellido o nombre) está presente en el Titular, Partida o TGI
        if (titular.includes(valor) || partida.includes(valor) || tgi.includes(valor)) {
            let nombreTitular = p["Tit. Nombre"] ? p["Tit. Nombre"].toString().trim() : "";
            let tgiVal = p["TGIRural"] ? p["TGIRural"].toString().trim() : "S/D";
            let partidaVal = p["PARTIDA"] ? p["PARTIDA"].toString().trim() : "S/D";

            // Se usa el Titular como valor primario si existe, de lo contrario TGI o Partida
            let valorInput = nombreTitular || tgiVal || partidaVal;
            let claveUnica = valorInput.toUpperCase();

            if (!opcionesAgregadas.has(claveUnica)) {
                opcionesAgregadas.add(claveUnica);
                
                const option = document.createElement('option');
                // Asignar el valor principal
                option.value = valorInput;
                // Formato de etiqueta compatible con Firefox y Chrome
                option.textContent = `${valorInput} — [TGI: ${tgiVal} | Partida: ${partidaVal}]`;
                
                datalist.appendChild(option);
                contador++; 
                if (contador >= 15) break; // Límite de 15 sugerencias
            }
        }
    }
}

function configurarLanzadorAutomaticoDatalist() {
    const input = document.getElementById('input-busqueda');
    if(!input) return;
    input.addEventListener('input', function(e) {
        const datalist = document.getElementById('coincidencias');
        for (let option of datalist.options) {
            if (input.value === option.value) {
                ejecutarBusqueda();
                input.blur(); 
                break;
            }
        }
    });
}

function parsearDMSToDecimal(strInput) {
    if (!isNaN(parseFloat(strInput)) && !strInput.includes('°') && !strInput.includes("'")) return parseFloat(strInput);
    let partes = strInput.split(/[^\d\w\.]+/);
    let grados = parseFloat(partes[0]) || 0;
    let minutes = parseFloat(partes[1]) || 0;
    let segundos = parseFloat(partes[2]) || 0;
    let orientacion = strInput.toUpperCase();
    let res = grados + (minutes / 60) + (segundos / 3600);
    if (orientacion.includes('S') || orientacion.includes('W') || orientacion.includes('O')) res = res * -1;
    return res;
}

function esTextoCoordenadas(texto) {
    return texto.includes(',') || texto.includes('°') || texto.includes("'");
}

function ejecutarBusqueda() {
    let valorBuscado = document.getElementById('input-busqueda').value.trim();
    if (!valorBuscado) { alert("Ingrese un término para buscar."); return; }

    // DETECCION DE BUSQUEDA POR COORDENADAS
    if (esTextoCoordenadas(valorBuscado)) {
        let partes = valorBuscado.split(',');
        if (partes.length === 2) {
            let lat = parsearDMSToDecimal(partes[0].trim());
            let lng = parsearDMSToDecimal(partes[1].trim());
            if (!isNaN(lat) && !isNaN(lng)) {
                if (marcadorCoordenada) map.removeLayer(marcadorCoordenada);
                marcadorCoordenada = L.marker([lat, lng]).addTo(map).bindPopup(`Lat: ${lat}<br>Lng: ${lng}`).openPopup();
                map.setView([lat, lng], 14);
                document.getElementById('btn-reset').style.display = 'block';
                cerrarMenuMovilSiCorresponde();
                return;
            }
        }
    }

    // BUSQUEDA CATASTRAL HABITUAL (PARTIDA, TGI, TITULAR)
    let vLow = valorBuscado.toLowerCase();
    const parcelasEncontradas = datosRuralesGlobal.features.filter(f => {
        const p = f.properties;
        const partida = p["PARTIDA"] ? p["PARTIDA"].toString().toLowerCase() : "";
        const tgi = p["TGIRural"] ? p["TGIRural"].toString().toLowerCase() : "";
        const titular = p["Tit. Nombre"] ? p["Tit. Nombre"].toString().toLowerCase() : "";
        return partida === vLow || tgi === vLow || titular === vLow || titular.includes(vLow);
    });

    if (parcelasEncontradas.length > 0) {
        const idHoja = parcelasEncontradas[0].properties.Hoja;
        const grupoTemporal = L.featureGroup(parcelasEncontradas.map(f => L.geoJSON(f)));
        const boundsGlobales = grupoTemporal.getBounds();
        
        comenzarAuditoriaZona(idHoja, boundsGlobales);
        setTimeout(() => { cargarParcelas(idHoja, boundsGlobales, valorBuscado); }, 200);
    } else { 
        alert("No se encontró ningún registro catastral coincidente."); 
    }
    
    cerrarMenuMovilSiCorresponde();
}

// ==========================================================================
// 5. CONTROLADORES DE REPORTES, GRÁFICOS, TOP DEUDORES Y HECTÁREAS
// ==========================================================================
function toggleGraficoSemaforo() {
    const modal = document.getElementById('modal-grafico-barras');
    const btn = document.getElementById('btn-grafico');
    
    if (graficoVisible) {
        modal.style.display = 'none';
        btn.classList.remove('activo');
    } else {
        generarGraficoBarrasDinamicas();
        modal.style.display = 'block';
        btn.classList.add('activo');
    }
    graficoVisible = !graficoVisible;
}

function obtenerCategoriaSemaforo(periodos) {
    if (periodos >= 2 && periodos <= 3) return 'Amarillo';
    if (periodos >= 4) return 'Rojo';
    return 'Verde';
}

function generarGraficoBarrasDinamicas(idHojaFiltro = null) {
    if (!datosRuralesGlobal) return;
    
    let counts = { Verde: 0, Amarillo: 0, Rojo: 0 };
    let total = 0;
    
    datosRuralesGlobal.features.forEach(f => {
        let p = f.properties;
        if (idHojaFiltro !== null) {
            if (!p.Hoja || parseInt(p.Hoja, 10) !== parseInt(idHojaFiltro, 10)) return; 
        }

        let keyPeriodos = Object.keys(p).find(k => k.toLowerCase().includes("periodos")) || "Periodos Deuda";
        let periodos = parseInt(p[keyPeriodos], 10) || 0;
        counts[obtenerCategoriaSemaforo(periodos)]++;
        total++;
    });

    let pctV = total > 0 ? ((counts.Verde / total) * 100).toFixed(1) : 0;
    let pctA = total > 0 ? ((counts.Amarillo / total) * 100).toFixed(1) : 0;
    let pctR = total > 0 ? ((counts.Rojo / total) * 100).toFixed(1) : 0;

    let tituloGrafico = idHojaFiltro !== null ? `Sección / Hoja ${idHojaFiltro}` : "Estado Global Catastral";
    let fechaTexto = obtenerFechaDeuda();
    let subtituloFecha = fechaTexto ? `📅 Deuda a la fecha: ${fechaTexto}` : "📅 Deudas a la fecha";

    document.getElementById('contenedor-barras-dinamicas').innerHTML = `
        <div style="text-align: center; margin-bottom: 4px; font-weight: bold; color: #1e293b; font-size: 13px;">
            📊 ${tituloGrafico} (${total} u.)
        </div>
        <div style="text-align: center; margin-bottom: 12px; font-size: 11px; color: #0284c7; font-weight: 600;">
            ${subtituloFecha}
        </div>
        <div class="tarjeta-metrica-global">
            <div class="item-barra-progreso">
                <div class="info-barra"><span>🟢 Al Día</span> <strong>${pctV}%</strong></div>
                <div class="linea-progreso-fondo"><div class="linea-progreso-relleno verde" style="width: ${pctV}%"></div></div>
            </div>
            <div class="item-barra-progreso">
                <div class="info-barra"><span>🟡 Mediana</span> <strong>${pctA}%</strong></div>
                <div class="linea-progreso-fondo"><div class="linea-progreso-relleno amarillo" style="width: ${pctA}%"></div></div>
            </div>
            <div class="item-barra-progreso">
                <div class="info-barra"><span>🔴 Deuda</span> <strong>${pctR}%</strong></div>
                <div class="linea-progreso-fondo"><div class="linea-progreso-relleno rojo" style="width: ${pctR}%"></div></div>
            </div>
        </div>
        <div style="margin-top: 14px; padding-top: 10px; border-top: 1px solid #e2e8f0; display: flex; flex-direction: column; gap: 4px; font-size: 11px; color: #64748b;">
            <div style="display: flex; align-items: center; gap: 6px;">
                <span style="width: 10px; height: 10px; background-color: #2ecc71; border-radius: 50%; display: inline-block;"></span>
                <span><strong>Al Día:</strong> 0 a 1 período adeudado.</span>
            </div>
            <div style="display: flex; align-items: center; gap: 6px;">
                <span style="width: 10px; height: 10px; background-color: #f1c40f; border-radius: 50%; display: inline-block;"></span>
                <span><strong>Mediana:</strong> 2 a 3 períodos adeudados.</span>
            </div>
            <div style="display: flex; align-items: center; gap: 6px;">
                <span style="width: 10px; height: 10px; background-color: #e74c3c; border-radius: 50%; display: inline-block;"></span>
                <span><strong>Deuda:</strong> 4 o más períodos adeudados.</span>
            </div>
        </div>
    `;
}

function toggleTopDeudores() {
    const vistaCompleta = document.getElementById('pantalla-completa-top');
    const btn = document.getElementById('btn-top-deudores');
    const btnHectareas = document.getElementById('btn-informe-hectareas');
    
    if (topDeudoresVisible) {
        vistaCompleta.style.display = 'none';
        btn.classList.remove('activo');
        topDeudoresVisible = false;
    } else {
        if (informeHectareasVisible) {
            informeHectareasVisible = false;
            if (btnHectareas) btnHectareas.classList.remove('activo');
        }
        generarGranTablaTop50Unificada();
        vistaCompleta.style.display = 'block';
        btn.classList.add('activo');
        topDeudoresVisible = true;
    }
}

function generarGranTablaTop50Unificada() {
    if (!datosRuralesGlobal) return;

    const elemTitulo = document.getElementById('titulo-reporte-pantalla');
    if (elemTitulo) elemTitulo.innerText = "Grandes Deudores: Cuentas con Mayor Deuda Fiscal Acumulada";

    const contenedorTabla = document.getElementById('contenedor-tabla-grande-top');
    if (contenedorTabla) {
        contenedorTabla.style.width = "100%";
        contenedorTabla.style.maxWidth = "100%";
    }
    
    let mapTGI = {};
    
    datosRuralesGlobal.features.forEach(f => {
        let p = f.properties;
        let tgiRaw = p["TGIRural"] ? p["TGIRural"].toString().trim() : "S/D";
        
        let keyPeriodos = Object.keys(p).find(k => k.toLowerCase().includes("periodos")) || "Periodos Deuda";
        let periodos = parseInt(p[keyPeriodos], 10) || 0;

        let keyMonto = Object.keys(p).find(k => k.toLowerCase().includes("total adeudado") || k.toLowerCase().includes("importe") || k.toLowerCase().includes("monto")) || "Total Adeudado sin judic.";
        let montoLimpio = limpiarMonto(p[keyMonto]);

        if (montoLimpio > 0) {
            if (!mapTGI[tgiRaw]) {
                mapTGI[tgiRaw] = {
                    tgi: tgiRaw,
                    titular: p["Tit. Nombre"] || "Sin Titular Registrado",
                    periodos: periodos, 
                    monto: montoLimpio  
                };
            } else {
                if (montoLimpio > mapTGI[tgiRaw].monto) mapTGI[tgiRaw].monto = montoLimpio;
                if (periodos > mapTGI[tgiRaw].periodos) mapTGI[tgiRaw].periodos = periodos;
            }
        }
    });

    let deudoresUnificados = Object.values(mapTGI);
    let deudoresFiltrados = deudoresUnificados.filter(d => d.periodos >= 6);
    deudoresFiltrados.sort((a, b) => b.monto - a.monto);

    let fechaTexto = obtenerFechaDeuda();
    let badgeFecha = fechaTexto ? `📅 Deuda a la fecha: ${fechaTexto}` : "📅 Deudas a la fecha";
    let columnaMontoTitulo = fechaTexto ? `Deuda Total TGI (al ${fechaTexto})` : "Deuda Total TGI a la Fecha";

    let filasTopHtml = "";
    deudoresFiltrados.forEach((d) => {
        filasTopHtml += `
            <tr onclick="hacerClicFilaTop('${d.tgi}')">
                <td style="padding: 14px 18px;"><span class="celda-tgi-resaltada">${d.tgi}</span></td>
                <td style="padding: 14px 18px; color: #0f172a; font-weight: 600; text-transform: uppercase; font-size: 12px;">${d.titular}</td>
                <td style="text-align: center; padding: 14px 18px;"><span class="badge-periodos badge-rojo">${d.periodos} Períodos</span></td>
                <td style="text-align: right; font-weight: 800; color: #dc2626; font-size: 14px; padding: 14px 18px; font-family: 'Courier New', Courier, monospace;">${formatearMoneda(d.monto)}</td>
            </tr>
        `;
    });

    document.getElementById('contenedor-tabla-grande-top').innerHTML = `
        <div style="margin-bottom: 15px; font-size: 13px; color: #64748b; font-style: italic; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;">
            <span>* El presente informe detalla las obligaciones tributarias rurales por Código TGI que registran un estado de mora igual o superior a los 6 períodos fiscales.</span>
            <span style="font-weight: 700; color: #0284c7; background-color: #e0f2fe; padding: 4px 10px; border-radius: 4px; font-style: normal; font-size: 12px;">${badgeFecha}</span>
        </div>
        <table class="gran-tabla-reporte">
            <thead>
                <tr>
                    <th style="padding: 14px 18px; text-align: left;">Identificador TGI</th>
                    <th style="padding: 14px 18px; text-align: left;">Contribuyente / Titular Registral</th>
                    <th style="padding: 14px 18px; text-align: center; width: 200px;">Periodos Adeudados</th>
                    <th style="padding: 14px 18px; text-align: right; width: 260px;">${columnaMontoTitulo}</th>
                </tr>
            </thead>
            <tbody>
                ${filasTopHtml || '<tr><td colspan="4" style="text-align: center; padding: 40px; color: #94a3b8; font-size: 13px;">No se registran cuentas tributarias rurales activas que cumplan con los criterios de auditoría previstos.</td></tr>'}
            </tbody>
        </table>
    `;
}

// ==========================================================================
// 5.1 INFORME DE CANTIDAD DE HECTÁREAS POR HOJA Y TOTAL GENERAL
// ==========================================================================
function toggleInformeHectareas() {
    const vistaCompleta = document.getElementById('pantalla-completa-top');
    const btnHectareas = document.getElementById('btn-informe-hectareas');
    const btnTop = document.getElementById('btn-top-deudores');

    if (informeHectareasVisible) {
        vistaCompleta.style.display = 'none';
        if (btnHectareas) btnHectareas.classList.remove('activo');
        informeHectareasVisible = false;
    } else {
        if (topDeudoresVisible) {
            topDeudoresVisible = false;
            if (btnTop) btnTop.classList.remove('activo');
        }
        generarInformeHectareasPorHoja();
        vistaCompleta.style.display = 'block';
        if (btnHectareas) btnHectareas.classList.add('activo');
        informeHectareasVisible = true;
    }
}

function generarInformeHectareasPorHoja() {
    if (!datosRuralesGlobal || !datosRuralesGlobal.features) {
        alert("Los datos catastrales aún no han sido cargados.");
        return;
    }

    const elemTitulo = document.getElementById('titulo-reporte-pantalla');
    if (elemTitulo) {
        elemTitulo.innerText = "🌾 Total Hectáreas Zona Rural Rufino";
    }

    let acumuladoHojas = {};
    let totalHectareasGeneral = 0;

    datosRuralesGlobal.features.forEach(f => {
        let p = f.properties;
        if (!p) return;

        let numHoja = p.Hoja !== undefined && p.Hoja !== null ? p.Hoja.toString().trim() : "";
        if (!numHoja || numHoja.toUpperCase() === "S/D") return;

        let keyHas = Object.keys(p).find(k => k.toLowerCase().includes("superficie has.") || k.toLowerCase().includes("superficie has"));
        let superficie = keyHas ? limpiarMonto(p[keyHas]) : (p["Superficie Has."] ? limpiarMonto(p["Superficie Has."]) : 0);

        if (!acumuladoHojas[numHoja]) {
            acumuladoHojas[numHoja] = {
                hoja: numHoja,
                totalHas: 0
            };
        }

        acumuladoHojas[numHoja].totalHas += superficie;
        totalHectareasGeneral += superficie;
    });

    let listaHojas = Object.values(acumuladoHojas);
    listaHojas.sort((a, b) => {
        let nA = parseInt(a.hoja, 10);
        let nB = parseInt(b.hoja, 10);
        if (!isNaN(nA) && !isNaN(nB)) return nA - nB;
        return a.hoja.localeCompare(b.hoja);
    });

    let filasHtml = "";
    listaHojas.forEach(item => {
        let hectareasFormateadas = item.totalHas.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        filasHtml += `
            <tr onclick="seleccionarHojaDesdeInforme('${item.hoja}')">
                <td style="padding: 10px 16px; font-weight: 700; color: #0ea5e9; font-size: 13px;">Hoja ${item.hoja}</td>
                <td style="text-align: right; font-weight: 800; color: #0f172a; font-size: 13px; padding: 10px 16px; font-family: 'Courier New', Courier, monospace;">${hectareasFormateadas} Has.</td>
            </tr>
        `;
    });

    let totalHasFormateadas = totalHectareasGeneral.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    const contenedorTabla = document.getElementById('contenedor-tabla-grande-top');
    if (contenedorTabla) {
        contenedorTabla.style.width = "fit-content";
        contenedorTabla.style.maxWidth = "100%";
        contenedorTabla.style.margin = "0 auto";
    }

    contenedorTabla.innerHTML = `
        <div style="margin-bottom: 12px; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; width: 100%;">
            <span>* Sumatoria del campo <strong>"Superficie Has."</strong> por hoja. Haz clic para auditar la zona en el mapa.</span>
            <span style="font-weight: 700; color: #0284c7; background-color: #e0f2fe; padding: 3px 8px; border-radius: 4px; font-size: 11px;">📊 Total Hojas: ${listaHojas.length}</span>
        </div>
        <table class="gran-tabla-reporte" style="width: 100%; border-collapse: separate; border-spacing: 0;">
            <thead>
                <tr>
                    <th style="padding: 10px 16px; text-align: left;">Plano / Hoja Catastral</th>
                    <th style="padding: 10px 16px; text-align: right; min-width: 200px;">Superficie Acumulada (Has.)</th>
                </tr>
            </thead>
            <tbody>
                ${filasHtml || '<tr><td colspan="2" style="text-align: center; padding: 20px; color: #94a3b8; font-size: 12px;">No se encontraron registros de superficie catastral.</td></tr>'}
            </tbody>
            <tfoot>
                <tr style="background: #f8fafc; font-weight: bold;">
                    <td style="padding: 12px 16px; text-align: left; font-size: 12px; color: #1e293b;">TOTAL GENERAL DISTRITO RURAL:</td>
                    <td style="padding: 12px 16px; text-align: right; color: #0284c7; font-size: 14px; font-family: 'Courier New', Courier, monospace;">${totalHasFormateadas} Has.</td>
                </tr>
            </tfoot>
        </table>
    `;
}

function seleccionarHojaDesdeInforme(idHoja) {
    cerrarReportePantallaCompleta();
    const idHojaNum = parseInt(idHoja, 10);
    
    if (capaZonas) {
        let zonaEncontrada = null;
        capaZonas.eachLayer(layer => {
            if (layer.feature && parseInt(layer.feature.properties.id, 10) === idHojaNum) {
                zonaEncontrada = layer;
            }
        });

        if (zonaEncontrada) {
            comenzarAuditoriaZona(idHojaNum, zonaEncontrada.getBounds());
            return;
        }
    }
    
    const parcelasHoja = datosRuralesGlobal.features.filter(f => f.properties && parseInt(f.properties.Hoja, 10) === idHojaNum);
    if (parcelasHoja.length > 0) {
        const grupoTemp = L.featureGroup(parcelasHoja.map(f => L.geoJSON(f)));
        comenzarAuditoriaZona(idHojaNum, grupoTemp.getBounds());
    }
}

function cerrarReportePantallaCompleta() {
    document.getElementById('pantalla-completa-top').style.display = 'none';
    
    const btnTop = document.getElementById('btn-top-deudores');
    if (btnTop) btnTop.classList.remove('activo');
    topDeudoresVisible = false;

    const btnHectareas = document.getElementById('btn-informe-hectareas');
    if (btnHectareas) btnHectareas.classList.remove('activo');
    informeHectareasVisible = false;
}

function hacerClicFilaTop(tgiBuscado) {
    cerrarReportePantallaCompleta();
    document.getElementById('input-busqueda').value = tgiBuscado;
    ejecutarBusqueda();
}

// ==========================================================================
// 6. HERRAMIENTAS GENERALES Y RESPONSIVE MÓVIL
// ==========================================================================
function volverAlMapa() {
    if (capaParcelas) map.removeLayer(capaParcelas);
    if (marcadorCoordenada) map.removeLayer(marcadorCoordenada);
    limpiarSeleccionCamino();
    capaSegmentosMedidos.clearLayers(); 
    cerrarPanelDatos();
    if (!map.hasLayer(capaZonas)) capaZonas.addTo(map);
    document.getElementById('btn-reset').style.display = 'none';
    document.getElementById('input-busqueda').value = ""; 
    
    const modal = document.getElementById('modal-grafico-barras');
    const btn = document.getElementById('btn-grafico');
    if(modal && btn) {
        modal.style.display = 'none';
        btn.classList.remove('activo');
        graficoVisible = false;
    }

    map.fitBounds(capaZonas.getBounds());
}

function toggleMenuMovil() {
    const contenedor = document.getElementById('controles-colapsables');
    const boton = document.getElementById('btn-hamburguesa');
    if (!contenedor || !boton) return;
    
    if (contenedor.classList.contains('mostrar-menu')) {
        contenedor.classList.remove('mostrar-menu');
        boton.innerText = "☰";
    } else {
        contenedor.classList.add('mostrar-menu');
        boton.innerText = "✕";
    }
}

function cerrarMenuMovilSiCorresponde() {
    const contenedor = document.getElementById('controles-colapsables');
    const boton = document.getElementById('btn-hamburguesa');
    if (contenedor && contenedor.classList.contains('mostrar-menu')) {
        contenedor.classList.remove('mostrar-menu');
        if (boton) boton.innerText = "☰";
    }
}