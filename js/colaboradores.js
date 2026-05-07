import { db } from './firebase-config.js';
import { 
    collection, addDoc, getDocs, doc, updateDoc, query, where, getDoc 
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const colabCollection = collection(db, "colaboradores");
let vistaActual = "activos";

const modal = document.getElementById('colab-modal');
const openModalBtn = document.getElementById('open-modal');
const closeModalBtn = document.getElementById('close-modal');
const colabForm = document.getElementById('colab-form');

openModalBtn.addEventListener('click', () => {
    colabForm.reset();
    document.getElementById('colab-id').value = '';
    document.getElementById('modal-title').innerText = 'Agregar Nuevo Colaborador';
    modal.style.display = 'flex';
});

closeModalBtn.addEventListener('click', () => { modal.style.display = 'none'; });

colabForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('colab-id').value;
    
    const datosColab = {
        legajo: document.getElementById('legajo').value,
        nombre: document.getElementById('nombre').value,
        apellido: document.getElementById('apellido').value,
        puesto: document.getElementById('puesto').value,
        baseHoraria: document.getElementById('baseHoraria').value,
        fechaIngreso: document.getElementById('fechaIngreso').value,
        estado: true,
        horarios: {
            semanaA: {
                lun: document.getElementById('semA-lun').value,
                mar: document.getElementById('semA-mar').value,
                mie: document.getElementById('semA-mie').value,
                jue: document.getElementById('semA-jue').value,
                vie: document.getElementById('semA-vie').value,
                sab: document.getElementById('semA-sab').value,
                dom: document.getElementById('semA-dom').value
            },
            semanaB: {
                lun: document.getElementById('semB-lun').value,
                mar: document.getElementById('semB-mar').value,
                mie: document.getElementById('semB-mie').value,
                jue: document.getElementById('semB-jue').value,
                vie: document.getElementById('semB-vie').value,
                sab: document.getElementById('semB-sab').value,
                dom: document.getElementById('semB-dom').value
            }
        }
    };

    try {
        if (id === "") {
            await addDoc(colabCollection, datosColab);
            alert("Colaborador creado con éxito");
        } else {
            const docRef = doc(db, "colaboradores", id);
            await updateDoc(docRef, datosColab);
            alert("Ficha actualizada");
        }
        modal.style.display = 'none';
        obtenerColaboradores();
    } catch (error) { console.error(error); }
});

async function obtenerColaboradores(filtroPuesto = "todos") {
    const tbody = document.getElementById('colaboradores-body');
    tbody.innerHTML = '<tr><td colspan="6">Cargando...</td></tr>';

    try {
        let estadoBusqueda = (vistaActual === "activos");
        let q = query(colabCollection, where("estado", "==", estadoBusqueda));

        if (filtroPuesto !== "todos") {
            q = query(colabCollection, where("estado", "==", estadoBusqueda), where("puesto", "==", filtroPuesto));
        }

        const querySnapshot = await getDocs(q);
        tbody.innerHTML = "";

        querySnapshot.forEach((docSnap) => {
            const c = docSnap.data();
            const id = docSnap.id;
            const tr = document.createElement('tr');
            const infoFechas = c.estado ? `Ingreso: ${c.fechaIngreso}` : `Baja: ${c.fechaBaja || 'N/A'}`;

            tr.innerHTML = `
                <td><strong>${c.legajo}</strong></td>
                <td>${c.apellido}, ${c.nombre}</td>
                <td style="text-transform: capitalize;">${c.puesto}</td>
                <td style="font-size: 0.85rem;">${infoFechas}</td>
                <td><span class="status-pill ${c.estado ? 'active' : 'inactive'}">${c.estado ? 'Activo' : 'Inactivo'}</span></td>
                <td>
                    ${c.estado ? 
                        `<button class="btn-secondary btn-edit" data-id="${id}">Editar</button>
                         <button class="btn-danger btn-inactivate" data-id="${id}">Baja</button>` : 
                        `<button class="btn-secondary btn-reactivate" data-id="${id}">Reactivar</button>`
                    }
                </td>
            `;
            tbody.appendChild(tr);
        });
        vincularEventos();
    } catch (error) { console.error(error); }
}

async function inactivarColaborador(id) {
    if (confirm("¿Confirmar baja del colaborador?")) {
        const fechaBaja = new Date().toLocaleDateString('es-AR');
        try {
            await updateDoc(doc(db, "colaboradores", id), { estado: false, fechaBaja: fechaBaja });
            alert("Baja registrada");
            obtenerColaboradores();
        } catch (error) { console.error(error); }
    }
}

async function reactivarColaborador(id) {
    if (confirm("¿Reactivar colaborador?")) {
        try {
            await updateDoc(doc(db, "colaboradores", id), { estado: true, fechaBaja: null });
            obtenerColaboradores();
        } catch (error) { console.error(error); }
    }
}

function vincularEventos() {
    document.querySelectorAll('.btn-inactivate').forEach(btn => btn.addEventListener('click', (e) => inactivarColaborador(e.target.dataset.id)));
    document.querySelectorAll('.btn-reactivate').forEach(btn => btn.addEventListener('click', (e) => reactivarColaborador(e.target.dataset.id)));
    document.querySelectorAll('.btn-edit').forEach(btn => {
        btn.addEventListener('click', async (e) => {
            const id = e.target.dataset.id;
            const docSnap = await getDoc(doc(db, "colaboradores", id));
            if (docSnap.exists()) {
                const c = docSnap.data();
                document.getElementById('colab-id').value = id;
                document.getElementById('legajo').value = c.legajo;
                document.getElementById('nombre').value = c.nombre;
                document.getElementById('apellido').value = c.apellido;
                document.getElementById('puesto').value = c.puesto;
                document.getElementById('baseHoraria').value = c.baseHoraria;
                document.getElementById('fechaIngreso').value = c.fechaIngreso;
                
                // Cargar Horarios Semanales
                if(c.horarios) {
                    const h = c.horarios;
                    document.getElementById('semA-lun').value = h.semanaA.lun;
                    document.getElementById('semA-mar').value = h.semanaA.mar;
                    document.getElementById('semA-mie').value = h.semanaA.mie;
                    document.getElementById('semA-jue').value = h.semanaA.jue;
                    document.getElementById('semA-vie').value = h.semanaA.vie;
                    document.getElementById('semA-sab').value = h.semanaA.sab;
                    document.getElementById('semA-dom').value = h.semanaA.dom;

                    document.getElementById('semB-lun').value = h.semanaB.lun;
                    document.getElementById('semB-mar').value = h.semanaB.mar;
                    document.getElementById('semB-mie').value = h.semanaB.mie;
                    document.getElementById('semB-jue').value = h.semanaB.jue;
                    document.getElementById('semB-vie').value = h.semanaB.vie;
                    document.getElementById('semB-sab').value = h.semanaB.sab;
                    document.getElementById('semB-dom').value = h.semanaB.dom;
                }
                
                document.getElementById('modal-title').innerText = 'Editar Colaborador';
                modal.style.display = 'flex';
            }
        });
    });
}

document.getElementById('btn-ver-activos').addEventListener('click', () => { vistaActual = "activos"; obtenerColaboradores(); });
document.getElementById('btn-ver-archivados').addEventListener('click', () => { vistaActual = "archivados"; obtenerColaboradores(); });
document.querySelectorAll('.filter-btn').forEach(btn => btn.addEventListener('click', (e) => obtenerColaboradores(e.target.dataset.puesto)));
document.addEventListener('DOMContentLoaded', () => obtenerColaboradores());