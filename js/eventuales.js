import { db } from './firebase-config.js';
import { 
    collection, addDoc, getDocs, doc, updateDoc, query, orderBy, deleteDoc, getDoc // Se agregó getDoc aquí
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const eventualCollection = collection(db, "eventuales");
const modal = document.getElementById('eventual-modal');
const form = document.getElementById('eventual-form');

document.getElementById('open-modal-eventual').addEventListener('click', () => {
    form.reset();
    document.getElementById('eventual-id').value = "";
    document.getElementById('modal-title').innerText = "Ficha de Personal Eventual";
    modal.style.display = 'flex';
});

document.getElementById('close-modal-eventual').addEventListener('click', () => {
    modal.style.display = 'none';
});

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('eventual-id').value;

    const datos = {
        nombreCompleto: document.getElementById('nombreCompleto').value,
        fechaIngreso: document.getElementById('fechaIngreso').value,
        dni: document.getElementById('dni').value,
        cuil: document.getElementById('cuil').value,
        celular: document.getElementById('celular').value,
        correo: document.getElementById('correo').value,
        calificacion: document.getElementById('calificacion').value,
        observaciones: document.getElementById('observaciones').value,
        estado: true
    };

    try {
        if (id === "") {
            await addDoc(eventualCollection, datos);
        } else {
            await updateDoc(doc(db, "eventuales", id), datos);
        }
        modal.style.display = 'none';
        cargarEventuales();
    } catch (error) { console.error(error); }
});

async function cargarEventuales() {
    const tbody = document.getElementById('eventuales-body');
    if (!tbody) return;

    const q = query(eventualCollection, orderBy("nombreCompleto", "asc"));
    const snap = await getDocs(q);
    
    tbody.innerHTML = "";
    snap.forEach(documento => {
        const e = documento.data();
        const id = documento.id;
        
        let estrellas = "★".repeat(parseInt(e.calificacion)) + "☆".repeat(5 - parseInt(e.calificacion));

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><small>DNI: ${e.dni}<br>CUIL: ${e.cuil}</small></td>
            <td><strong>${e.nombreCompleto}</strong></td>
            <td>${e.fechaIngreso}</td>
            <td style="color: #2ecc71; font-size: 1.2rem;">${estrellas}</td>
            <td><span class="status-pill active">Activo</span></td>
            <td>
                <button class="btn-secondary btn-edit" data-id="${id}">Editar</button>
                <button class="btn-danger btn-delete" data-id="${id}">Borrar</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
    
    vincularBotones();
}

function vincularBotones() {
    // BOTÓN ELIMINAR
    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.onclick = async (e) => {
            const id = e.currentTarget.dataset.id; // Cambiado a currentTarget para mayor seguridad
            if(confirm("¿Estás seguro de eliminar este eventual?")) {
                await deleteDoc(doc(db, "eventuales", id));
                cargarEventuales();
            }
        };
    });

    // BOTÓN EDITAR
    document.querySelectorAll('.btn-edit').forEach(btn => {
        btn.onclick = async (e) => {
            const id = e.currentTarget.dataset.id; // Cambiado a currentTarget
            const docRef = doc(db, "eventuales", id);
            
            try {
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const data = docSnap.data();
                    
                    document.getElementById('eventual-id').value = id;
                    document.getElementById('nombreCompleto').value = data.nombreCompleto;
                    document.getElementById('fechaIngreso').value = data.fechaIngreso;
                    document.getElementById('dni').value = data.dni;
                    document.getElementById('cuil').value = data.cuil;
                    document.getElementById('celular').value = data.celular || "";
                    document.getElementById('correo').value = data.correo || "";
                    document.getElementById('calificacion').value = data.calificacion;
                    document.getElementById('observaciones').value = data.observaciones || "";

                    document.getElementById('modal-title').innerText = "Editar Desempeño Eventual";
                    modal.style.display = 'flex';
                }
            } catch (error) {
                console.error("Error al obtener datos:", error);
            }
        };
    });
}

document.addEventListener('DOMContentLoaded', cargarEventuales);