import { db } from './firebase-config.js';
import { collection, getDocs, query, orderBy, doc, deleteDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Función auxiliar para obtener ID de semana (debe ser idéntica en todos los archivos)
function getSemanaID(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
    return `${d.getUTCFullYear()}-W${weekNo}`;
}

async function cargarHistorial() {
    const tbody = document.getElementById('historial-body');
    if(!tbody) return;

    try {
        const q = query(collection(db, "historial_pedidos"), orderBy("fechaInicio", "desc"));
        const snapshot = await getDocs(q);
        
        tbody.innerHTML = "";

        if (snapshot.empty) {
            tbody.innerHTML = '<tr><td colspan="6">No hay eventos registrados.</td></tr>';
            return;
        }

        // Usamos un bucle for...of para poder usar await dentro y traer las extras vivas
        for (const documento of snapshot.docs) {
            const data = documento.data();
            const docId = documento.id;

            // 1. Cálculo de Pedidos (Estático del historial)
            let totalPedidosReal = 0;
            let totalPedidosExp = 0;
            if (data.registrosPedidos) {
                Object.values(data.registrosPedidos).forEach(reg => {
                    totalPedidosReal += parseFloat(reg.real) || 0;
                    totalPedidosExp += parseFloat(reg.esperado) || 0;
                });
            }

            // 2. Cálculo de Horas Extras (DINÁMICO: Consultamos la colección de extras ahora mismo)
            let totalHorasExtrasVivas = 0;
            const inicioDate = new Date(data.fechaInicio + 'T00:00:00');
            const semanaId = getSemanaID(inicioDate);
            
            const extrasDoc = await getDoc(doc(db, "extras_semanales", semanaId));
            if (extrasDoc.exists()) {
                const registros = extrasDoc.data().registros;
                Object.values(registros).forEach(colab => {
                    Object.values(colab).forEach(horas => {
                        totalHorasExtrasVivas += parseFloat(horas) || 0;
                    });
                });
            }

            const cumplimiento = totalPedidosExp > 0 
                ? ((totalPedidosReal / totalPedidosExp) * 100).toFixed(1) 
                : 0;

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${data.fechaInicio}</td>
                <td><strong>${data.evento}</strong></td>
                <td>
                    <div style="font-size: 0.85rem;">
                        Total: <strong>${totalPedidosReal}</strong> <br>
                        <small>(${cumplimiento}% cumplimiento)</small>
                    </div>
                </td>
                <td>
                    <div style="color: #e74c3c; font-weight: bold;">
                        ${totalHorasExtrasVivas.toFixed(1)} hs
                    </div>
                </td>
                <td class="actions-cell">
                    <button class="btn-secondary" onclick="window.location.href='pedidos.html?ver=${docId}'">
                        Ver Detalle
                    </button>
                    <button class="btn-danger" data-id="${docId}">
                        Borrar
                    </button>
                </td>
            `;
            tbody.appendChild(tr);
        }

        vincularEventosBorrar();

    } catch (error) {
        console.error("Error al cargar historial:", error);
    }
}

function vincularEventosBorrar() {
    document.querySelectorAll('.btn-danger').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const id = e.currentTarget.getAttribute('data-id');
            eliminarEvento(id);
        });
    });
}

async function eliminarEvento(id) {
    if (confirm("¿Estás seguro? Se borrarán los datos de pedidos del historial.")) {
        try {
            await deleteDoc(doc(db, "historial_pedidos", id));
            alert("Registro eliminado.");
            cargarHistorial(); 
        } catch (error) { console.error(error); }
    }
}

document.addEventListener('DOMContentLoaded', cargarHistorial);