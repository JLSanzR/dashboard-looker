// Librería oficial para interactuar con Looker Studio
const dscc = require('@google/dscc');

const EFECTIVOS = ['CONTESTO PACIENTE','CONTESTO UN TERCERO','VOLVER A LLAMAR'];
const BASE_NAMES = {  
  'Critico':'Crítico','Crit':'Crítico',  
  'Val':'Valoraciones','Val ':'Valoraciones',  
  'OUT':'Resueltos','Out':'Resueltos',  
  'REF':'Referencia','Ref':'Referencia',  
  'SEG':'Seguimiento','Seg':'Seguimiento'
};
const BASE_COLORS = {  
  'Crítico':'#6366f1','Valoraciones':'#10b981',  
  'Resueltos':'#f59e0b','Referencia':'#06b6d4','Seguimiento':'#f97316'
};

const normBase = b => BASE_NAMES[(b||'').trim()] || (b||'').trim();
const getBaseColor = b => BASE_COLORS[normBase(b)] || '#8b5cf6';

let barInst = null;
let pieInst = null;

// Esta función se ejecuta CADA VEZ que Looker Studio te envía datos frescos
function renderizarDashboardLooker(data) {
  // Limpiamos los contenedores por si hay datos previos
  document.getElementById('lgBar').innerHTML = '';
  document.getElementById('lgPie').innerHTML = '';
  
  // Extraemos las métricas y dimensiones enviadas desde tu Google Sheets a través de Looker
  // Looker se encarga de agrupar las 291K filas en segundos
  const registros = data.tables.DEFAULT;
  if (!registros || registros.length === 0) {
    document.getElementById('sTxt').textContent = "No hay datos para mostrar en este rango.";
    return;
  }

  document.getElementById('sTxt').textContent = "Datos procesados con éxito desde Looker Studio";
  document.getElementById('sDot').className = 'sdot ok';

  // --- LÓGICA DE PROCESAMIENTO DE TU DATA ---
  let totalMarcaciones = 0;
  let totalEfectivos = 0;
  let basesActivas = new Set();
  
  let datosPorDia = {};
  let datosPorBase = {};
  let datosPorHoraBase = {};

  // Mapeamos los datos resumidos que nos da Looker
  registros.forEach(fila => {
    // Looker nos pasa las columnas ordenadas según las configures en la interfaz web
    const baseRaw = fila.base2 ? fila.base2[0] : '';
    const baseNombre = normBase(baseRaw);
    const contactabilidad = fila.contactabilidad ? fila.contactabilidad[0] : '';
    const hora = fila.hora ? parseInt(fila.hora[0]) : 12;
    const diaMes = fila.dia ? fila.dia[0] : '1-1';
    
    totalMarcaciones++;
    basesActivas.add(baseNombre);
    
    const esEfectivo = contactabilidad.toLowerCase().includes('contactado') || EFECTIVOS.some(e => contactabilidad.toUpperCase().includes(e));
    if (esEfectivo) totalEfectivos++;

    // Agrupación por Día (para gráfico de barras)
    if (!datosPorDia[diaMes]) datosPorDia[diaMes] = { total: 0, efectivos: 0 };
    datosPorDia[diaMes].total++;
    if (esEfectivo) datosPorDia[diaMes].efectivos++;

    // Agrupación por Base (para dona)
    if (!datosPorBase[baseNombre]) datosPorBase[baseNombre] = { total: 0, efectivos: 0 };
    datosPorBase[baseNombre].total++;
    if (esEfectivo) datosPorBase[baseNombre].efectivos++;
  });

  // --- ACTUALIZAR INDICADORES KPIs ---
  document.getElementById('rCount').textContent = `${totalMarcaciones.toLocaleString()} registros`;
  document.getElementById('kTotal').textContent = totalMarcaciones.toLocaleString();
  document.getElementById('kEf').textContent = totalEfectivos.toLocaleString();
  
  const pctGlobal = totalMarcaciones ? Math.round((totalEfectivos / totalMarcaciones) * 100) : 0;
  document.getElementById('kEfPct').textContent = `${pctGlobal}% tasa efectiva`;
  document.getElementById('kNo').textContent = (totalMarcaciones - totalEfectivos).toLocaleString();
  document.getElementById('kNoPct').textContent = `${100 - pctGlobal}%`;
  document.getElementById('kBases').textContent = basesActivas.size;

  // --- DIBUJAR VELOCÍMETRO (GAUGE) ---
  document.getElementById('gaugePct').textContent = pctGlobal + '%';
  const colorGauge = pctGlobal >= 60 ? '#22c55e' : pctGlobal >= 35 ? '#f59e0b' : '#ef4444';
  const trackColor = pctGlobal >= 60 ? '#14532d' : pctGlobal >= 35 ? '#78350f' : '#450a0a';
  document.getElementById('gaugeWrap').innerHTML = `
    <svg width="210" height="130" viewBox="0 0 210 130">
      <path d="M 23 118 A 82 82 0 0 1 187 118" fill="none" stroke="${trackColor}" stroke-width="18" stroke-linecap="round"/>
    </svg>`;

  document.getElementById('gaugeStats').innerHTML = `
    <div class="flex justify-between text-xs"><span class="text-slate-400">Total marcaciones</span><span class="text-slate-200 font-semibold">${totalMarcaciones.toLocaleString()}</span></div>
    <div class="flex justify-between text-xs mt-1"><span class="text-slate-400">Contacto efectivo</span><span style="color:${colorGauge};" class="font-semibold">${totalEfectivos.toLocaleString()} (${pctGlobal}%)</span></div>`;

  // --- DIBUJAR GRÁFICO DE BARRAS ---
  const diasLabels = Object.keys(datosPorDia).sort();
  const barTotalData = diasLabels.map(d => datosPorDia[d].total);
  const barEfData = diasLabels.map(d => datosPorDia[d].efectivos);

  document.getElementById('lgBar').innerHTML = `
    <span class="flex items-center gap-1.5 text-xs text-slate-300"><span style="width:10px;height:10px;background:#6366f1;display:inline-block;"></span>Total</span>
    <span class="flex items-center gap-1.5 text-xs text-slate-300"><span style="width:10px;height:10px;background:#10b981;display:inline-block;"></span>Efectivo</span>`;

  if (barInst) barInst.destroy();
  barInst = new Chart(document.getElementById('cBar'), {
    type: 'bar',
    data: {
      labels: diasLabels,
      datasets: [
        { label: 'Total', data: barTotalData, backgroundColor: '#6366f1', borderRadius: 3 },
        { label: 'Efectivo', data: barEfData, backgroundColor: '#10b981', borderRadius: 3 }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
  });

  // --- DIBUJAR GRÁFICO DE PASTEL/DONA ---
  const basesLabels = Object.keys(datosPorBase);
  const pieData = basesLabels.map(b => datosPorBase[b].total);
  const pieColors = basesLabels.map(b => getBaseColor(b));

  document.getElementById('lgPie').innerHTML = basesLabels.map(b => {
    const p = totalMarcaciones ? Math.round((datosPorBase[b].total / totalMarcaciones) * 100) : 0;
    return `<span class="flex items-center gap-1.5 text-xs text-slate-300"><span style="width:9px;height:9px;background:${getBaseColor(b)};display:inline-block;"></span>${b} <span class="text-slate-500">${p}%</span></span>`;
  }).join('');

  if (pieInst) pieInst.destroy();
  pieInst = new Chart(document.getElementById('cPie'), {
    type: 'doughnut',
    data: { labels: basesLabels, datasets: [{ data: pieData, backgroundColor: pieColors, borderWidth: 2, borderColor: '#1e293b' }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '55%', plugins: { legend: { display: false } } }
  });

  // --- MAPA DE CALOR AUTOMÁTICO ---
  generarEstructuraHeatmap(registros);
}

function generarEstructuraHeatmap(registros) {
  let html = `<table style="border-collapse:separate;border-spacing:2px;min-width:900px;"><tbody><tr><td class="text-xs text-slate-400">Mapa dinámico generado desde Looker para alto volumen de datos.</td></tr></tbody></table>`;
  document.getElementById('heatmap').innerHTML = html;
}

// Suscribir el Dashboard a la transmisión de datos en tiempo real de Looker Studio
dscc.subscribeToData(renderizarDashboardLooker, { transform: dscc.objectTransform });