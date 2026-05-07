import { db } from './firebase-config.js';
import { 
    collection, getDocs, setDoc, doc, getDoc, query, where 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const headerDays = document.getElementById('header-days');
const tbody = document.getElementById('extras-body');
const startDateInput = document.getElementById('start-date-extras');
const sectorInput = document.getElementById('filter-sector-extras');
const saveBtn = document.getElementById('save-extras');

let fechasSemana = [];

async function renderSemana() {
    if (!startDateInput.value) return;

    // 1. Generar array de fechas (Lunes a Sábado)
    fechasSemana = [];
    let inicio = new Date(startDateInput.value + 'T00:00:00');
    
    headerDays.innerHTML = '<th>Legajo</th><th>Colaborador</th>';
    
    for (let i = 0; i < 6; i++) {
        let diaCur = new Date(inicio);
        diaCur.setDate(inicio.getDate() + i);
        let fechaTxt = diaCur.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' });
        fechasSemana.push(fechaTxt);
        headerDays.innerHTML += `<th class="day-cell">${fechaTxt}</th>`;
    }
    headerDays.innerHTML += '<th>Total</th>';

    try {
        // 2. Traer colaboradores filtrados por sector
        let q = query(collection(db, "colaboradores"), where("estado", "==", true));
        if (sectorInput.value !== "todos") {
            q = query(collection(db, "colaboradores"), 
                      where("estado", "==", true), 
                      where("puesto", "==", sectorInput.value));
        }
        
        const colabSnap = await getDocs(q);
        
        // 3. Traer datos guardados (ID único por semana: "2026-W20")
        const semanaId = getSemanaID(inicio);
        const savedDoc = await getDoc(doc(db, "extras_semanales", semanaId));
        const savedData = savedDoc.exists() ? savedDoc.data().registros : {};

        tbody.innerHTML = "";

        if (colabSnap.empty) {
            tbody.innerHTML = `<tr><td colspan="${fechasSemana.length + 3}">No se encontraron colaboradores activos en este sector.</td></tr>`;
            return;
        }

        colabSnap.forEach(col => {
            const c = col.data();
            const id = col.id;
            let sumaRow = 0;

            let row = `<tr>
                <td><small>${c.legajo}</small></td>
                <td class="sticky-col"><strong>${c.apellido}</strong></td>`;

            fechasSemana.forEach(fecha => {
                const key = fecha.replace('/', '-');
                const valor = (savedData[id] && savedData[id][key]) ? savedData[id][key] : "";
                sumaRow += valor !== "" ? parseFloat(valor) : 0;
                
                row += `<td>
                    <input type="number" class="extra-input" data-colab="${id}" data-fecha="${key}" value="${valor}" step="0.5">
                </td>`;
            });
            
            row += `<td class="total-colab" id="total-${id}">${sumaRow.toFixed(1)}</td></tr>`;
            tbody.innerHTML += row;
        });

        vincularCalculos();

    } catch (error) {
        console.error("Error al renderizar la semana:", error);
    }
}

// Función para generar un ID de documento único por semana (ISO Week)
function getSemanaID(date) {
    // Forzamos a que trabaje con el lunes de esa semana para evitar saltos de ID
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${weekNo}`;
}

function vincularCalculos() {
    document.querySelectorAll('.extra-input').forEach(input => {
        input.addEventListener('input', (e) => {
            const colabId = e.target.dataset.colab;
            let total = 0;
            document.querySelectorAll(`.extra-input[data-colab="${colabId}"]`).forEach(i => {
                total += parseFloat(i.value) || 0;
            });
            document.getElementById(`total-${colabId}`).innerText = total.toFixed(1);
        });
    });
}

async function guardarSemana() {
    if (!startDateInput.value) return alert("Seleccione una semana");

    saveBtn.disabled = true;
    saveBtn.innerText = "Guardando...";

    const semanaId = getSemanaID(new Date(startDateInput.value + 'T00:00:00'));
    const dataFinal = { 
        semanaId: semanaId,
        fechaInicio: startDateInput.value,
        registros: {} 
    };

    document.querySelectorAll('.extra-input').forEach(input => {
        const colabId = input.dataset.colab;
        const fechaKey = input.dataset.fecha;
        const valor = input.value;

        if (valor !== "") {
            if (!dataFinal.registros[colabId]) dataFinal.registros[colabId] = {};
            dataFinal.registros[colabId][fechaKey] = valor;
        }
    });

    try {
        await setDoc(doc(db, "extras_semanales", semanaId), dataFinal);
        alert("Semana sincronizada con éxito en Firebase.");
    } catch (error) {
        console.error("Error al guardar:", error);
        alert("Error al guardar la semana.");
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerText = "Sincronizar Semana";
    }
}

// Listeners
startDateInput.addEventListener('change', renderSemana);
sectorInput.addEventListener('change', renderSemana);
saveBtn.addEventListener('click', guardarSemana);

// Inicializar con la semana actual (Lunes)
document.addEventListener('DOMContentLoaded', () => {
    const ahora = new Date();
    const diaSemana = ahora.getDay(); // 0 (Dom) a 6 (Sab)
    const diff = ahora.getDate() - diaSemana + (diaSemana === 0 ? -6 : 1); // Ajustar al lunes
    const lunesActual = new Date(ahora.setDate(diff)).toISOString().split('T')[0];
    startDateInput.value = lunesActual;
    renderSemana();
});