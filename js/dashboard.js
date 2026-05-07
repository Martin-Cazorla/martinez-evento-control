import { db } from './firebase-config.js';
import { 
    collection, getDocs, query, where, doc, getDoc 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Función auxiliar para obtener ID de semana (ISO)
function getSemanaID(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${weekNo}`;
}

let charts = {}; // Objeto para almacenar y destruir instancias de Chart.js

async function cargarDatosDashboard(fechaSeleccionada) {
    if (!fechaSeleccionada) return;

    const inicioDate = new Date(fechaSeleccionada + 'T00:00:00');
    const semanaId = getSemanaID(inicioDate);

    try {
        // 1. Obtener Pedidos (Estimados vs Reales) desde el Historial
        const pedidosQuery = query(collection(db, "historial_pedidos"), where("fechaInicio", "==", fechaSeleccionada));
        const pedidosSnap = await getDocs(pedidosQuery);
        let dataPedidos = !pedidosSnap.empty ? pedidosSnap.docs[0].data().registrosPedidos : {};

        // 2. Obtener Horas Extras (Vivas desde extras_semanales)
        const extrasDoc = await getDoc(doc(db, "extras_semanales", semanaId));
        let dataExtras = extrasDoc.exists() ? extrasDoc.data().registros : {};

        // 3. Mapeo de sectores para torta y horas autorizadas (basado en ficha de colaborador)
        const colabSnap = await getDocs(collection(db, "colaboradores"));
        const mapaSectores = {};
        const mapaHorasBase = {}; // Para comparar con horas realizadas
        
        colabSnap.forEach(d => {
            const info = d.data();
            mapaSectores[d.id] = info.puesto;
            mapaHorasBase[d.id] = info.baseHoraria || 0; 
        });

        renderizarTodosLosGraficos(dataPedidos, dataExtras, mapaSectores);
        actualizarKPIs(dataPedidos, dataExtras);

    } catch (error) {
        console.error("Error al cargar Dashboard:", error);
    }
}

function actualizarKPIs(pedidos, extras) {
    let totalPedidos = 0;
    let totalHoras = 0;

    Object.values(pedidos).forEach(p => totalPedidos += parseFloat(p.real) || 0);
    Object.values(extras).forEach(colab => {
        Object.values(colab).forEach(hs => totalHoras += parseFloat(hs) || 0);
    });

    document.getElementById('kpi-pedidos').innerText = totalPedidos;
    document.getElementById('kpi-horas').innerText = `${totalHoras.toFixed(1)} hs`;
    
    // Eficiencia: Pedidos por cada hora extra invertida
    const eficiencia = totalHoras > 0 ? (totalPedidos / totalHoras).toFixed(2) : 0;
    document.getElementById('kpi-eficiencia').innerText = eficiencia;
}

function renderizarTodosLosGraficos(pedidos, extras, sectores) {
    const labels = ["Lun", "Mar", "Mie", "Jue", "Vie", "Sab"];
    
    // Arrays de datos para gráficos
    const pedidosReal = [0,0,0,0,0,0];
    const pedidosExp = [0,0,0,0,0,0];
    const horasReal = [0,0,0,0,0,0];
    const sectorTotals = { picking: 0, mostrador: 0, logística: 0, gestión: 0 };

    // Procesar Pedidos
    Object.keys(pedidos).forEach((key, index) => {
        const i = index % 6;
        pedidosReal[i] += parseFloat(pedidos[key].real) || 0;
        pedidosExp[i] += parseFloat(pedidos[key].esperado) || 0;
    });

    // Procesar Horas y Sectores
    Object.keys(extras).forEach(colabId => {
        const sector = sectores[colabId] || "otros";
        const diasColab = extras[colabId];
        Object.keys(diasColab).forEach((dia, index) => {
            const hs = parseFloat(diasColab[dia]) || 0;
            horasReal[index % 6] += hs;
            if(sectorTotals.hasOwnProperty(sector)) sectorTotals[sector] += hs;
        });
    });

    // --- GRÁFICO 1: PEDIDOS (Estimado vs Real) ---
    const ctxOrders = document.getElementById('ordersComparisonChart').getContext('2d');
    if(charts.orders) charts.orders.destroy();
    charts.orders = new Chart(ctxOrders, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                { label: 'Esperado', data: pedidosExp, backgroundColor: '#bdc3c7' },
                { label: 'Real', data: pedidosReal, backgroundColor: '#0a8a7c' }
            ]
        },
        options: { responsive: true }
    });

    // --- GRÁFICO 2: HORAS EXTRAS REALIZADAS ---
    const ctxHours = document.getElementById('hoursComparisonChart').getContext('2d');
    if(charts.hours) charts.hours.destroy();
    charts.hours = new Chart(ctxHours, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{ label: 'Horas Realizadas', data: horasReal, backgroundColor: '#e74c3c' }]
        },
        options: { responsive: true }
    });

    // --- GRÁFICO 3: TORTA (Distribución por Sector) ---
    const ctxPie = document.getElementById('sectorPieChart').getContext('2d');
    if(charts.pie) charts.pie.destroy();
    charts.pie = new Chart(ctxPie, {
        type: 'pie',
        data: {
            labels: Object.keys(sectorTotals).map(s => s.toUpperCase()),
            datasets: [{
                data: Object.values(sectorTotals),
                backgroundColor: ['#003d40', '#0a8a7c', '#2ecc71', '#e74c3c']
            }]
        },
        options: { 
            responsive: true,
            plugins: { legend: { position: 'bottom' } }
        }
    });

    // --- GRÁFICO 4: PRODUCTIVIDAD (Línea) ---
    const ctxLine = document.getElementById('productivityLineChart').getContext('2d');
    if(charts.line) charts.line.destroy();
    charts.line = new Chart(ctxLine, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Relación Pedidos/Horas',
                data: pedidosReal.map((p, i) => horasReal[i] > 0 ? (p / horasReal[i]).toFixed(1) : 0),
                borderColor: '#003d40',
                tension: 0.3,
                fill: false
            }]
        }
    });
}

// Evento de cambio de fecha
document.getElementById('dash-week-filter').addEventListener('change', (e) => {
    cargarDatosDashboard(e.target.value);
});

// Inicialización con la semana actual
document.addEventListener('DOMContentLoaded', () => {
    const ahora = new Date();
    const diaSem = ahora.getDay();
    const diff = ahora.getDate() - diaSem + (diaSem === 0 ? -6 : 1);
    const lunes = new Date(ahora.setDate(diff)).toISOString().split('T')[0];
    
    document.getElementById('dash-week-filter').value = lunes;
    cargarDatosDashboard(lunes);
});