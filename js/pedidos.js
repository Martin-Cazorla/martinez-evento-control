import { db } from './firebase-config.js';
import { doc, setDoc, getDoc, collection, getDocs } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const tienda = "j5202martinez";
let fechasSemana = [];

function getSemanaID(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${weekNo}`;
}

function generarFechas() {
    const startDateInput = document.getElementById('start-date').value;
    if (!startDateInput) return;
    fechasSemana = [];
    let current = new Date(startDateInput + 'T00:00:00');
    for (let i = 0; i < 6; i++) {
        let tempDate = new Date(current);
        tempDate.setDate(current.getDate() + i);
        fechasSemana.push(tempDate.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }));
    }
    renderTable();
}

function renderTable() {
    const headerDates = document.getElementById('table-dates-header');
    const tbody = document.getElementById('orders-body');
    headerDates.innerHTML = '<th>Tienda / Sector</th><th>Tipo</th>';
    tbody.innerHTML = '';
    if (fechasSemana.length === 0) return;

    fechasSemana.forEach(fecha => {
        let th = document.createElement('th'); th.innerText = fecha;
        headerDates.appendChild(th);
    });

    let rowEsp = `<tr><td class="row-label" rowspan="3">${tienda}</td><td class="type-label">Esperado</td>`;
    let rowReal = `<tr><td class="type-label">Ingresado</td>`;
    let rowDiff = `<tr class="diff-row"><td class="type-label">Diferencia</td>`;

    fechasSemana.forEach((fecha) => {
        const idRef = `${tienda}-${fecha.replace('/', '-')}`;
        rowEsp += `<td><input type="number" class="input-table exp" data-ref="${idRef}" id="exp-${idRef}" value="0"></td>`;
        rowReal += `<td><input type="number" class="input-table real" data-ref="${idRef}" id="real-${idRef}" value="0"></td>`;
        rowDiff += `<td id="diff-${idRef}" class="diff-cell">0</td>`;
    });
    tbody.innerHTML = rowEsp + `</tr>` + rowReal + `</tr>` + rowDiff + `</tr>`;
    vincularInputs();
}

function vincularInputs() {
    document.querySelectorAll('.input-table').forEach(input => {
        input.addEventListener('input', (e) => {
            actualizarDiferencia(e.target.getAttribute('data-ref'));
        });
    });
}

function actualizarDiferencia(ref) {
    const exp = parseFloat(document.getElementById(`exp-${ref}`).value) || 0;
    const real = parseFloat(document.getElementById(`real-${ref}`).value) || 0;
    const diffElement = document.getElementById(`diff-${ref}`);
    const total = real - exp;
    if(diffElement) {
        diffElement.innerText = total;
        diffElement.className = 'diff-cell ' + (total >= 0 ? 'pos' : 'neg');
    }
}

async function mostrarDetalleHoras(semanaId) {
    const container = document.getElementById('detalle-extras-container');
    const header = document.getElementById('header-extras-detalle');
    const tbody = document.getElementById('body-extras-detalle');
    
    // Consultamos Firebase para traer los datos VIVOS de esa semana
    const extrasSnap = await getDoc(doc(db, "extras_semanales", semanaId));
    if (!extrasSnap.exists()) return container.style.display = 'none';

    const registrosExtras = extrasSnap.data().registros;
    
    container.style.display = 'block';
    header.innerHTML = '<th>Sector</th>';
    fechasSemana.forEach(f => header.innerHTML += `<th>${f}</th>`);
    header.innerHTML += '<th>Total</th>';

    const colabSnap = await getDocs(collection(db, "colaboradores"));
    const mapaSectores = {};
    colabSnap.forEach(doc => { mapaSectores[doc.id] = doc.data().puesto; });

    const resumenSectores = { picking: {}, mostrador: {}, logística: {}, gestión: {} };

    Object.keys(registrosExtras).forEach(colabId => {
        const sector = mapaSectores[colabId] || "Otros";
        if (!resumenSectores[sector]) resumenSectores[sector] = {};
        Object.keys(registrosExtras[colabId]).forEach(diaKey => {
            const horas = parseFloat(registrosExtras[colabId][diaKey]) || 0;
            resumenSectores[sector][diaKey] = (resumenSectores[sector][diaKey] || 0) + horas;
        });
    });

    tbody.innerHTML = "";
    Object.keys(resumenSectores).forEach(sector => {
        let totalSector = 0;
        let row = `<tr><td class="row-label" style="text-transform:capitalize">${sector}</td>`;
        fechasSemana.forEach(fecha => {
            const key = fecha.replace('/', '-');
            const horasDia = resumenSectores[sector][key] || 0;
            totalSector += horasDia;
            row += `<td>${horasDia} hs</td>`;
        });
        row += `<td class="total-colab">${totalSector.toFixed(1)} hs</td></tr>`;
        tbody.innerHTML += row;
    });
}

async function revisarParametrosURL() {
    const urlParams = new URLSearchParams(window.location.search);
    const eventId = urlParams.get('ver');

    if (eventId) {
        const docRef = doc(db, "historial_pedidos", eventId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            document.getElementById('event-name').value = data.evento;
            document.getElementById('start-date').value = data.fechaInicio;
            
            generarFechas();
            
            setTimeout(() => {
                const registros = data.registrosPedidos || data.registros; 
                Object.keys(registros).forEach(ref => {
                    const inputExp = document.getElementById(`exp-${ref}`);
                    const inputReal = document.getElementById(`real-${ref}`);
                    if(inputExp) inputExp.value = registros[ref].esperado;
                    if(inputReal) inputReal.value = registros[ref].real;
                    actualizarDiferencia(ref);
                });

                // Traemos el ID de la semana para buscar las extras vivas
                const inicioDate = new Date(data.fechaInicio + 'T00:00:00');
                mostrarDetalleHoras(getSemanaID(inicioDate));

            }, 200);
        }
    }
}

async function guardarEnHistorial() {
    const evento = document.getElementById('event-name').value;
    const fechaInicio = document.getElementById('start-date').value;
    if (!evento || !fechaInicio) return alert("Completa nombre y fecha");

    try {
        const dataFinal = {
            evento,
            fechaInicio,
            tienda,
            registrosPedidos: {},
            // Ya no guardamos registrosExtras, la consulta será dinámica por fecha
            fechaCarga: new Date().toISOString()
        };

        document.querySelectorAll('.exp').forEach(el => {
            const ref = el.getAttribute('data-ref');
            dataFinal.registrosPedidos[ref] = {
                esperado: el.value,
                real: document.getElementById(`real-${ref}`).value
            };
        });

        const docId = `${fechaInicio}_${evento.replace(/\s+/g, '_').toLowerCase()}`;
        await setDoc(doc(db, "historial_pedidos", docId), dataFinal);
        alert("¡Historial de Pedidos guardado!");
    } catch (e) { console.error(e); }
}

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('generate-week').addEventListener('click', generarFechas);
    document.getElementById('save-orders').addEventListener('click', guardarEnHistorial);
    revisarParametrosURL();
});