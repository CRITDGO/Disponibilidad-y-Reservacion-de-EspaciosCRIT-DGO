// =====================================================
// 1. CONEXIÓN CON SUPABASE
// =====================================================

const SUPABASE_URL = "https://lgalgcitcbrrfyzqfihg.supabase.co";
const SUPABASE_KEY = "sb_publishable_SvFffiZdEs0L7NZ9zbgJEg_j4RlRncu";

const clienteSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);


// =====================================================
// 2. CONFIGURACIÓN GENERAL
// =====================================================

const ACCESS_PASSWORD = "418135";

const ADMIN_PASSWORD = "418105"
let reservaciones = [];
let fechaActual = new Date();
let reservaActual = null;
let accionConfirmacion = null;

let espacios = [];
let todosEspacios = [];

let recursosDisponibles = [];
let todosRecursos = [];

let sesionAutorizada = false;
let tipoElemento = "";
let idElementoEditar = null;


// Catálogos iniciales

const ESPACIOS_INICIALES = [
    "Tren",
    "Multicancha",
    "Sala de juntas",
    "Aula 1",
    "Aula 2",
    "Aula 3",
    "Aula 4",
    "Clínica Integral"
];

const RECURSOS_INICIALES = [
    "Proyector",
    "Audio",
    "Laptop",
    "Micrófonos",
    "Cámara",
    "Sillas",
    "Mesas",
    "Sillas de ruedas"
];


// Access modal

const modalSeguridad = document.getElementById("modal-seguridad");
const formularioAcceso = document.getElementById("formulario-acceso");
const accessPasswordInput = document.getElementById("access-password");

// Admin access modal

const adminAccessModal = document.getElementById("modal-admin-access");
const adminAccessForm = document.getElementById("admin-access-form");
const adminPasswordInput = document.getElementById("admin-password");
// Reservation modal

const modalReserva = document.getElementById("modal-reserva");
const formularioReserva = document.getElementById("formulario-reserva");

const selectEspacio = document.getElementById("espacio");
const inputFecha = document.getElementById("fecha");
const inputHoraInicio = document.getElementById("hora-inicio");
const inputHoraFin = document.getElementById("hora-fin");
const inputResponsable = document.getElementById("responsable");
const inputArea = document.getElementById("area");

const listaRecursos = document.getElementById("recursos-lista");
const botonEliminar = document.getElementById("eliminar-reserva");
const tituloModal = document.getElementById("titulo-modal");

// Administration

const modalAdministracion = document.getElementById("modal-administracion");
const modalElemento = document.getElementById("modal-elemento");

const formularioElemento = document.getElementById("formulario-elemento");
const inputNombreElemento = document.getElementById("nombre-elemento");
const tituloElemento = document.getElementById("titulo-elemento");

const listaEspacios = document.getElementById("lista-espacios");
const listaRecursosAdmin = document.getElementById("lista-recursos");

// Confirmation modal

const modalConfirmacion = document.getElementById("modal-confirmacion");
const tituloConfirmacion = document.getElementById("titulo-confirmacion");
const mensajeConfirmacion = document.getElementById("mensaje-confirmacion");

const botonCancelarConfirmacion = document.getElementById("cancelar-confirmacion");
const botonAceptarConfirmacion = document.getElementById("aceptar-confirmacion");





// =====================================================
// 4. FUNCIONES GENERALES
// =====================================================

function mostrarNotificacion(mensaje, tipo = "exito") {

    let notificacion = document.getElementById("notificacion");

    // Crear la notificación si no existe
    if (!notificacion) {

        notificacion = document.createElement("div");
        notificacion.id = "notificacion";
        notificacion.className = "notificacion";

        document.body.appendChild(notificacion);
    }

    notificacion.textContent = mensaje;

    notificacion.className = "notificacion mostrar " + tipo;

    clearTimeout(window.temporizadorNotificacion);

    window.temporizadorNotificacion = setTimeout(() => {

        notificacion.className = "notificacion";

    }, 3000);
}
function escaparHTML(texto) {

    return String(texto ?? "").replace(/[&<>"']/g, caracter => {
        const caracteres = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return caracteres[caracter];
    });
}


function obtenerFechaLocal(fecha) {

    const año = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, "0");
    const dia = String(fecha.getDate()).padStart(2, "0");

    return `${año}-${mes}-${dia}`;
}


function convertirFecha(fechaTexto) {

    const partes = String(fechaTexto).split("-");

    return new Date(
        Number(partes[0]),
        Number(partes[1]) - 1,
        Number(partes[2])
    );
}


function formatearFecha(fechaTexto) {

    if (!fechaTexto) return "";

    return convertirFecha(fechaTexto).toLocaleDateString("es-MX", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}


function formatearHora(hora) {

    if (!hora) return "";

    return String(hora).slice(0, 5);
}


function obtenerCatalogo(tipo) {

    return tipo === "espacios" ? todosEspacios : todosRecursos;
}
function solicitarConfirmacion(titulo, mensaje, accion) {

    const modal = document.getElementById("modal-confirmacion");
    const tituloModal = document.getElementById("titulo-confirmacion");
    const mensajeModal = document.getElementById("mensaje-confirmacion");

    if (!modal || !tituloModal || !mensajeModal) {
        console.error("No se encontró el HTML del modal de confirmación.");
        return;
    }

    tituloModal.textContent = titulo;
    mensajeModal.textContent = mensaje;

    accionConfirmacion = accion;

    modal.style.display = "flex";
    modal.style.zIndex = "2000";
}


function cerrarConfirmacion() {

    modalConfirmacion.style.display = "none";

    accionConfirmacion = null;
}


async function ejecutarConfirmacion() {

    const accion = accionConfirmacion;

    cerrarConfirmacion();

    if (typeof accion === "function") {
        await accion();
    }
}


// =====================================================
// 5. CARGA DE CATÁLOGOS DESDE SUPABASE
// =====================================================
async function cargarCatalogosSupabase() {

    try {

        // CONSULTAR ESPACIOS
        let { data: datosEspacios, error: errorEspacios } =
            await clienteSupabase
                .from("espacios")
                .select("*")
                .order("id");

        if (errorEspacios) throw errorEspacios;

        if (!datosEspacios || datosEspacios.length === 0) {

            const nuevosEspacios = ESPACIOS_INICIALES.map(nombre => ({
                nombre: nombre,
                activo: true
            }));

            const resultadoEspacios = await clienteSupabase
                .from("espacios")
                .insert(nuevosEspacios);

            if (resultadoEspacios.error) throw resultadoEspacios.error;

            const consultaActualizada = await clienteSupabase
                .from("espacios")
                .select("*")
                .order("id");

            if (consultaActualizada.error) throw consultaActualizada.error;

            datosEspacios = consultaActualizada.data;
        }

        // CONSULTAR RECURSOS
        let { data: datosRecursos, error: errorRecursos } =
            await clienteSupabase
                .from("recursos")
                .select("*")
                .order("id");

        if (errorRecursos) throw errorRecursos;

        if (!datosRecursos || datosRecursos.length === 0) {

            const nuevosRecursos = RECURSOS_INICIALES.map(nombre => ({
                nombre: nombre,
                activo: true
            }));

            const resultadoRecursos = await clienteSupabase
                .from("recursos")
                .insert(nuevosRecursos);

            if (resultadoRecursos.error) throw resultadoRecursos.error;

            const consultaActualizada = await clienteSupabase
                .from("recursos")
                .select("*")
                .order("id");

            if (consultaActualizada.error) throw consultaActualizada.error;

            datosRecursos = consultaActualizada.data;
        }

        todosEspacios = datosEspacios || [];
        todosRecursos = datosRecursos || [];

        espacios = todosEspacios.filter(elemento => elemento.activo);
        recursosDisponibles = todosRecursos.filter(elemento => elemento.activo);

        cargarEspacios();
        cargarListaAdministracion();

    } catch (error) {

        console.error("Error al cargar los catálogos:", error);

        mostrarNotificacion(
            "No se pudieron cargar los espacios y recursos. Revisa la conexión con Supabase.",
            "error"
        );

        throw error;
    }
}

// =====================================================
// 6. CARGAR ESPACIOS EN EL SELECTOR
// =====================================================

function cargarEspacios() {

    if (!selectEspacio) return;

    selectEspacio.innerHTML = "";

    espacios.forEach(espacio => {

        const opcion = document.createElement("option");

        opcion.value = espacio.nombre;
        opcion.textContent = espacio.nombre;

        selectEspacio.appendChild(opcion);
    });

    
}


function actualizarLeyendaEspacio() {

    const textoEspacio = document.getElementById("texto-espacio");

    if (!textoEspacio || !selectEspacio) return;

    const espacioSeleccionado = espacios.find(
        espacio => espacio.nombre === selectEspacio.value
    );

    textoEspacio.textContent = espacioSeleccionado
        ? espacioSeleccionado.nombre
        : "Selecciona un espacio";
}


// =====================================================
// 7. CARGAR RECURSOS EN EL FORMULARIO
// =====================================================

function cargarRecursos(recursosGuardados = []) {

    if (!listaRecursos) return;

    listaRecursos.innerHTML = "";

    recursosDisponibles.forEach(recurso => {

        const recursoGuardado = recursosGuardados.find(
            elemento => elemento.nombre === recurso.nombre
        );

        const cantidadGuardada = recursoGuardado
            ? Number(recursoGuardado.cantidad) || 1
            : 1;

        const contenedor = document.createElement("div");

        contenedor.className = "recurso-item";

        contenedor.innerHTML = `
            <label class="recurso-opcion">
                <input
                    type="checkbox"
                    class="recurso-checkbox"
                    value="${escaparHTML(recurso.nombre)}"
                    ${recursoGuardado ? "checked" : ""}
                >

                <span>${escaparHTML(recurso.nombre)}</span>
            </label>

            <div class="cantidad-recurso">
                <label>Cantidad:</label>

                <input
                    type="number"
                    class="recurso-cantidad"
                    min="1"
                    step="1"
                    value="${cantidadGuardada}"
                    ${recursoGuardado ? "" : "disabled"}
                >
            </div>
        `;

        const checkbox = contenedor.querySelector(".recurso-checkbox");
        const cantidad = contenedor.querySelector(".recurso-cantidad");

        checkbox.addEventListener("change", () => {

            cantidad.disabled = !checkbox.checked;

            if (checkbox.checked && Number(cantidad.value) < 1) {
                cantidad.value = 1;
            }
        });

        listaRecursos.appendChild(contenedor);
    });

    // Conservar recursos de reservaciones anteriores
    // aunque actualmente estén desactivados.

    recursosGuardados.forEach(recursoGuardado => {

        const existe = recursosDisponibles.some(
            recurso => recurso.nombre === recursoGuardado.nombre
        );

        if (existe) return;

        const contenedor = document.createElement("div");

        contenedor.className = "recurso-item";

        contenedor.innerHTML = `
            <label class="recurso-opcion">
                <input
                    type="checkbox"
                    class="recurso-checkbox"
                    value="${escaparHTML(recursoGuardado.nombre)}"
                    checked
                    disabled
                >

                <span>${escaparHTML(recursoGuardado.nombre)} (anterior)</span>
            </label>

            <div class="cantidad-recurso">
                <label>Cantidad:</label>

                <input
                    type="number"
                    class="recurso-cantidad"
                    min="1"
                    value="${Number(recursoGuardado.cantidad) || 1}"
                    disabled
                >
            </div>
        `;

        listaRecursos.appendChild(contenedor);
    });
}


function obtenerRecursosSeleccionados() {

    const seleccionados = [];

    if (!listaRecursos) return seleccionados;

    const elementos = listaRecursos.querySelectorAll(".recurso-item");

    elementos.forEach(elemento => {

        const checkbox = elemento.querySelector(".recurso-checkbox");
        const cantidad = elemento.querySelector(".recurso-cantidad");

        if (!checkbox || !checkbox.checked) return;

        seleccionados.push({
            nombre: checkbox.value,
            cantidad: Math.max(1, parseInt(cantidad.value, 10) || 1)
        });
    });

    return seleccionados;
}


// =====================================================
// 8. CARGAR RESERVACIONES DESDE SUPABASE
// =====================================================

async function cargarReservacionesSupabase() {

    try {

        const { data, error } = await clienteSupabase
            .from("reservaciones")
            .select("*")
            .order("fecha")
            .order("hora_inicio");

        if (error) throw error;

        reservaciones = (data || []).map(reserva => {

            let recursosGuardados = reserva.recursos || [];

            if (typeof recursosGuardados === "string") {

                try {
                    recursosGuardados = JSON.parse(recursosGuardados);
                } catch {
                    recursosGuardados = [];
                }
            }

            return {
                ...reserva,
                recursos: Array.isArray(recursosGuardados)
                    ? recursosGuardados
                    : []
            };
        });

    } catch (error) {

        console.error("Error al cargar reservaciones:", error);

        mostrarNotificacion(
            "No se pudieron cargar las reservaciones.",
            "error"
        );

        throw error;
    }
}


// =====================================================
// 9. CONTROL DEL MODAL DE ACCESO
// =====================================================

function verificarAcceso(evento) {
    evento.preventDefault();

    if (accessPasswordInput.value === ACCESS_PASSWORD) {
        sesionAutorizada = true;
        modalSeguridad.style.display = "none";
        accessPasswordInput.value = "";

        mostrarNotificacion("Acceso autorizado.");

    } else {
        mostrarNotificacion("Contraseña incorrecta.", "error");

        accessPasswordInput.value = "";
        accessPasswordInput.focus();
    }
}


function verificarAccesoAdmin(evento) {
    evento.preventDefault();

    console.log("Se ejecutó el acceso de administración.");

    const password = adminPasswordInput.value.trim();

    if (password === ADMIN_PASSWORD) {

        adminAccessModal.style.display = "none";
        modalAdministracion.style.display = "flex";

        adminPasswordInput.value = "";

        mostrarNotificacion("Acceso a administración autorizado.");

    } else {

        mostrarNotificacion(
            "La contraseña de administración es incorrecta.",
            "error"
        );

        adminPasswordInput.value = "";
        adminPasswordInput.focus();
    }
}
// =====================================================
// 10. ABRIR Y CERRAR EL MODAL DE RESERVACIÓN
// =====================================================

function abrirNuevaReservacion() {

    if (!sesionAutorizada) {
        modalSeguridad.style.display = "flex";
        return;
    }

    reservaActual = null;

    formularioReserva.reset();

    tituloModal.textContent = "Nueva reservación";

    botonEliminar.style.display = "none";

    cargarEspacios();
    cargarRecursos();

    inputFecha.value = obtenerFechaLocal(fechaActual);

    modalReserva.style.display = "flex";
}


function cerrarModalReserva() {

    modalReserva.style.display = "none";

    formularioReserva.reset();

    reservaActual = null;
}


// =====================================================
// 11. EDITAR UNA RESERVACIÓN
// =====================================================

function editarReservacion(id) {

    if (!sesionAutorizada) {
        modalSeguridad.style.display = "flex";
        return;
    }

    const reserva = reservaciones.find(
        elemento => String(elemento.id) === String(id)
    );

    if (!reserva) return;

    reservaActual = reserva;

    formularioReserva.reset();

    tituloModal.textContent = "Editar reservación";

    cargarEspacios();

    // Si el espacio fue desactivado, conservarlo en la edición.

    const existeEspacio = [...selectEspacio.options].some(
        opcion => opcion.value === reserva.espacio_id
    );

    if (!existeEspacio) {

        const opcion = document.createElement("option");

        opcion.value = reserva.espacio_id;
        opcion.textContent = reserva.espacio_id + " (anterior)";

        selectEspacio.appendChild(opcion);
    }

    selectEspacio.value = reserva.espacio_id;

    actualizarLeyendaEspacio();

    inputFecha.value = reserva.fecha;
    inputHoraInicio.value = formatearHora(reserva.hora_inicio);
    inputHoraFin.value = formatearHora(reserva.hora_fin);
    inputResponsable.value = reserva.nombre || "";
    inputArea.value = reserva.area || "";

    cargarRecursos(reserva.recursos || []);

    botonEliminar.style.display = "inline-block";

    modalReserva.style.display = "flex";
}


// =====================================================
// 12. COMPROBAR HORARIOS REPETIDOS
// =====================================================

function existeConflicto(espacio, fecha, horaInicio, horaFin, idExcluir = null) {

    return reservaciones.some(reserva => {

        if (idExcluir !== null && String(reserva.id) === String(idExcluir)) {
            return false;
        }

        if (
            reserva.espacio_id !== espacio ||
            reserva.fecha !== fecha
        ) {
            return false;
        }

        const inicioExistente = formatearHora(reserva.hora_inicio);
        const finExistente = formatearHora(reserva.hora_fin);

        return (
            horaInicio < finExistente &&
            horaFin > inicioExistente
        );
    });
}


// =====================================================
// 13. GUARDAR UNA RESERVACIÓN
// =====================================================

async function guardarReserva(evento) {

    evento.preventDefault();

    if (!sesionAutorizada) {
        modalSeguridad.style.display = "flex";
        return;
    }

    const espacio = selectEspacio.value;
    const fecha = inputFecha.value;
    const horaInicio = inputHoraInicio.value;
    const horaFin = inputHoraFin.value;
    const responsable = inputResponsable.value.trim();
    const area = inputArea.value.trim();

    const recursos = obtenerRecursosSeleccionados();

    if (
        !espacio ||
        !fecha ||
        !horaInicio ||
        !horaFin ||
        !responsable ||
        !area
    ) {
        mostrarNotificacion("Completa todos los campos.", "error");
        return;
    }

    if (horaInicio >= horaFin) {
        mostrarNotificacion(
            "La hora de inicio debe ser anterior a la hora de fin.",
            "error"
        );
        return;
    }

    if (existeConflicto(
        espacio,
        fecha,
        horaInicio,
        horaFin,
        reservaActual ? reservaActual.id : null
    )) {

        mostrarNotificacion(
            "Ese espacio ya tiene una reservación en ese horario.",
            "error"
        );

        return;
    }

    const datosReserva = {
        espacio_id: espacio,
        fecha: fecha,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
        nombre: responsable,
        area: area,
        recursos: recursos
    };

    try {

        let resultado;

        if (reservaActual) {

            resultado = await clienteSupabase
                .from("reservaciones")
                .update(datosReserva)
                .eq("id", reservaActual.id);

        } else {

            resultado = await clienteSupabase
                .from("reservaciones")
                .insert([datosReserva]);
        }

        if (resultado.error) throw resultado.error;

        await cargarReservacionesSupabase();

        mostrarSemana();

        cerrarModalReserva();

        mostrarNotificacion(
            reservaActual
                ? "Reservación actualizada correctamente."
                : "Reservación guardada correctamente."
        );

    } catch (error) {

        console.error("Error al guardar reservación:", error);

        mostrarNotificacion(
            "No se pudo guardar la reservación. Revisa los permisos de Supabase y los nombres de las columnas.",
            "error"
        );
    }
}


// =====================================================
// 14. ELIMINAR UNA RESERVACIÓN
// =====================================================

function eliminarReservacion() {

    if (!reservaActual) return;

    solicitarConfirmacion(
        "Eliminar reservación",
        "¿Deseas eliminar esta reservación?",
        ejecutarEliminacionReservacion
    );
}


async function ejecutarEliminacionReservacion() {

    if (!reservaActual) return;

    try {

        const idReserva = reservaActual.id;

        const { error } = await clienteSupabase
            .from("reservaciones")
            .delete()
            .eq("id", idReserva);

        if (error) throw error;

        await cargarReservacionesSupabase();

        mostrarSemana();

        cerrarModalReserva();

        mostrarNotificacion("Reservación eliminada correctamente.");

    } catch (error) {

        console.error("Error al eliminar reservación:", error);

        mostrarNotificacion(
            "No se pudo eliminar la reservación.",
            "error"
        );
    }
}
// =====================================================
// 15. MOSTRAR EL CALENDARIO MENSUAL
// =====================================================

function mostrarSemana() {

    calendario.innerHTML = "";

    const anio = fechaActual.getFullYear();
    const mes = fechaActual.getMonth();

    const primerDia = new Date(anio, mes, 1);
    const ultimoDia = new Date(anio, mes + 1, 0);

    const diasMes = ultimoDia.getDate();
    const diaInicio = primerDia.getDay();

    textoSemana.textContent = fechaActual.toLocaleDateString(
        "es-MX",
        {
            month: "long",
            year: "numeric"
        }
    );

    textoSemana.textContent =
        textoSemana.textContent.charAt(0).toUpperCase() +
        textoSemana.textContent.slice(1);

    textoFecha.textContent = `${diasMes} Días`;

    // Espacios vacíos antes del primer día

    for (let i = 0; i < diaInicio; i++) {

        const espacioVacio = document.createElement("div");

        espacioVacio.className = "dia-vacio";

        calendario.appendChild(espacioVacio);
    }

    // Crear cada día del mes

    for (let dia = 1; dia <= diasMes; dia++) {

        const fechaDia = new Date(anio, mes, dia);

        const fechaTexto = obtenerFechaLocal(fechaDia);

        const celda = document.createElement("div");

        celda.className = "dia-calendario";

        const numeroDia = document.createElement("span");

        numeroDia.className = "numero-dia";
        numeroDia.textContent = dia;

        celda.appendChild(numeroDia);

        // Buscar reservaciones del día

        const reservasDelDia = reservaciones.filter(reserva =>
            reserva.fecha === fechaTexto
        );

        // Si no hay reservaciones

        if (reservasDelDia.length === 0) {

            const indicador = document.createElement("button");

            indicador.type = "button";
            indicador.className = "disponible";
            indicador.textContent = "Disponible";

            indicador.addEventListener("click", () => {

                abrirNuevaReservacion();

                if (modalReserva.style.display === "flex") {
                    inputFecha.value = fechaTexto;
                }

            });

            celda.appendChild(indicador);

        } else {

            // Mostrar cada reservación

            reservasDelDia.forEach(reserva => {

                const indicador = document.createElement("button");

                indicador.type = "button";
                indicador.className = "ocupado";

               indicador.innerHTML = `
    <strong>${escaparHTML(reserva.espacio_id)}</strong>
    <br>
    ${new Date("2000-01-01T" + reserva.hora_inicio).toLocaleTimeString("es-MX", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    })} -
    ${new Date("2000-01-01T" + reserva.hora_fin).toLocaleTimeString("es-MX", {
        hour: "numeric",
        minute: "2-digit",
        hour12: true
    })}
`;

                indicador.title = reserva.espacio_id;

                indicador.addEventListener("click", () => {
                    editarReservacion(reserva.id);
                });

                celda.appendChild(indicador);

            });

        }

        calendario.appendChild(celda);

    }

    actualizarResumen();

}
// =====================================================
// 16. ACTUALIZAR LOS CONTADORES
// =====================================================

function actualizarResumen() {

    const anio = fechaActual.getFullYear();
    const mes = fechaActual.getMonth();

    const reservasDelMes = reservaciones.filter(reserva => {

        const fecha = convertirFecha(reserva.fecha);

        return (
            fecha.getFullYear() === anio &&
            fecha.getMonth() === mes
        );
    });

    const espaciosConReserva = new Set(
        reservasDelMes.map(reserva => reserva.espacio_id)
    );

    const total = espacios.length;

    const ocupados = espacios.filter(espacio =>
        espaciosConReserva.has(espacio.nombre)
    ).length;

    const disponibles = total - ocupados;

    if (totalEspacios) {
        totalEspacios.textContent = total;
    }

    if (espaciosDisponibles) {
        espaciosDisponibles.textContent = disponibles;
    }

    if (espaciosReservados) {
        espaciosReservados.textContent = ocupados;
    }
}


// =====================================================
// 17. ABRIR Y CERRAR ADMINISTRACIÓN
// =====================================================

function abrirAdministracion() {
    adminPasswordInput.value = "";
    adminAccessModal.style.display = "flex";
}
function cerrarAdministracion() {
    modalAdministracion.style.display = "none";
}

// =====================================================
// 18. MOSTRAR ESPACIOS Y RECURSOS EN ADMINISTRACIÓN
// =====================================================

function cargarListaAdministracion() {

    // MOSTRAR ESPACIOS
    if (listaEspacios) {

        listaEspacios.innerHTML = "";

        todosEspacios.forEach(espacio => {

            const elemento = document.createElement("div");

            elemento.className = "elemento-administracion";

            if (!espacio.activo) {
                elemento.classList.add("elemento-inactivo");
            }

            elemento.innerHTML = `
                <div>
                    <strong class="nombre-elemento-admin">
                        ${escaparHTML(espacio.nombre)}
                    </strong>

                    <span class="estado-elemento-admin">
                        ${espacio.activo ? "Activo" : "Inactivo"}
                    </span>
                </div>

                <div class="acciones-elemento-admin">

                    <button type="button"
                        class="boton-editar-elemento"
                        data-tipo="espacios"
                        data-id="${espacio.id}">
                        Editar
                    </button>

                    ${
                        espacio.activo
                            ? `<button type="button"
                                class="boton-eliminar-elemento"
                                data-tipo="espacios"
                                data-id="${espacio.id}">
                                Desactivar
                            </button>`
                            : `<button type="button"
                                class="boton-reactivar-elemento"
                                data-tipo="espacios"
                                data-id="${espacio.id}">
                                Reactivar
                            </button>`
                    }

                </div>
            `;

            listaEspacios.appendChild(elemento);
        });
    }

    // MOSTRAR RECURSOS
    if (listaRecursosAdmin) {

        listaRecursosAdmin.innerHTML = "";

        todosRecursos.forEach(recurso => {

            const elemento = document.createElement("div");

            elemento.className = "elemento-administracion";

            if (!recurso.activo) {
                elemento.classList.add("elemento-inactivo");
            }

            elemento.innerHTML = `
                <div>
                    <strong class="nombre-elemento-admin">
                        ${escaparHTML(recurso.nombre)}
                    </strong>

                    <span class="estado-elemento-admin">
                        ${recurso.activo ? "Activo" : "Inactivo"}
                    </span>
                </div>

                <div class="acciones-elemento-admin">

                    <button type="button"
                        class="boton-editar-elemento"
                        data-tipo="recursos"
                        data-id="${recurso.id}">
                        Editar
                    </button>

                    ${
                        recurso.activo
                            ? `<button type="button"
                                class="boton-eliminar-elemento"
                                data-tipo="recursos"
                                data-id="${recurso.id}">
                                Desactivar
                            </button>`
                            : `<button type="button"
                                class="boton-reactivar-elemento"
                                data-tipo="recursos"
                                data-id="${recurso.id}">
                                Reactivar
                            </button>`
                    }

                </div>
            `;

            listaRecursosAdmin.appendChild(elemento);
        });
    }
}
// =====================================================
// 19. ABRIR EL FORMULARIO PARA AGREGAR UN ELEMENTO
// =====================================================

function abrirNuevoElemento(tipo) {

    tipoElemento = tipo;
    idElementoEditar = null;

    formularioElemento.reset();

    tituloElemento.textContent =
        tipo === "espacios"
            ? "Agregar espacio"
            : "Agregar recurso";

    modalElemento.style.display = "flex";
}


// =====================================================
// 20. ABRIR EL FORMULARIO PARA EDITAR UN ELEMENTO
// =====================================================

function abrirEditarElemento(tipo, id) {

    const catalogo = obtenerCatalogo(tipo);

    const elemento = catalogo.find(
        item => String(item.id) === String(id)
    );

    if (!elemento) return;

    tipoElemento = tipo;
    idElementoEditar = id;

    inputNombreElemento.value = elemento.nombre;

    tituloElemento.textContent =
        tipo === "espacios"
            ? "Editar espacio"
            : "Editar recurso";

    modalElemento.style.display = "flex";
}


// =====================================================
// 21. CERRAR EL FORMULARIO DE ELEMENTOS
// =====================================================

function cerrarModalElemento() {

    modalElemento.style.display = "none";

    formularioElemento.reset();

    tipoElemento = "";
    idElementoEditar = null;
}


// =====================================================
// 22. GUARDAR ESPACIO O RECURSO
// =====================================================

async function guardarElemento(evento) {

    evento.preventDefault();

    const nombre = inputNombreElemento.value.trim();

    if (!nombre) {
        mostrarNotificacion("Escribe un nombre.", "error");
        return;
    }

    const catalogo = obtenerCatalogo(tipoElemento);

    const nombreDuplicado = catalogo.some(elemento => {

        return (
            elemento.nombre.toLowerCase() === nombre.toLowerCase() &&
            String(elemento.id) !== String(idElementoEditar)
        );
    });

    if (nombreDuplicado) {

        mostrarNotificacion(
            "Ya existe un elemento con ese nombre.",
            "error"
        );

        return;
    }

    try {

        let resultado;

        if (idElementoEditar !== null) {

            resultado = await clienteSupabase
                .from(tipoElemento)
                .update({ nombre: nombre })
                .eq("id", idElementoEditar);

        } else {

            resultado = await clienteSupabase
                .from(tipoElemento)
                .insert([{
                    nombre: nombre,
                    activo: true
                }]);
        }

        if (resultado.error) throw resultado.error;

        await cargarCatalogosSupabase();

        mostrarSemana();

        cerrarModalElemento();

        mostrarNotificacion(
            idElementoEditar !== null
                ? "Elemento actualizado correctamente."
                : "Elemento agregado correctamente."
        );

    } catch (error) {

        console.error("Error al guardar elemento:", error);

        mostrarNotificacion(
            "No se pudo guardar el elemento.",
            "error"
        );
    }
}


// =====================================================
// 23. DESACTIVAR UN ESPACIO O RECURSO
// =====================================================

function eliminarElemento(tipo, id) {
console.log("Se presionó desactivar:", tipo, id);
    const catalogo = obtenerCatalogo(tipo);

    const elemento = catalogo.find(
        item => String(item.id) === String(id)
    );
    console.log("Elemento encontrado:", elemento);

    if (!elemento) return;

   solicitarConfirmacion(
    "Desactivar elemento",
    `¿Deseas desactivar "${elemento.nombre}"?`,
    () => ejecutarDesactivacionElemento(tipo, id)
);
}

async function ejecutarDesactivacionElemento(tipo, id) {

    try {

        const { error } = await clienteSupabase
            .from(tipo)
            .update({ activo: false })
            .eq("id", id);

        if (error) throw error;

        await cargarCatalogosSupabase();

        mostrarSemana();

        mostrarNotificacion("Elemento desactivado correctamente.");

    } catch (error) {

        console.error("Error al desactivar:", error);

        mostrarNotificacion(
            "No se pudo desactivar el elemento.",
            "error"
        );
    }
}
// =====================================================
// 24. REACTIVAR UN ESPACIO O RECURSO
// =====================================================

async function reactivarElemento(tipo, id) {

    try {

        const { error } = await clienteSupabase
            .from(tipo)
            .update({ activo: true })
            .eq("id", id);

        if (error) throw error;

        await cargarCatalogosSupabase();

        mostrarSemana();

        mostrarNotificacion("Elemento reactivado correctamente.");

    } catch (error) {

        console.error("Error al reactivar:", error);

        mostrarNotificacion(
            "No se pudo reactivar el elemento.",
            "error"
        );
    }
}


// =====================================================
// 25. EVENTOS DE LOS BOTONES DE ADMINISTRACIÓN
// =====================================================

document.addEventListener("click", evento => {

    const botonEditar = evento.target.closest(".boton-editar-elemento");

    if (botonEditar) {

        abrirEditarElemento(
            botonEditar.dataset.tipo,
            botonEditar.dataset.id
        );

        return;
    }

    const botonDesactivar = evento.target.closest(".boton-eliminar-elemento");

    if (botonDesactivar) {

        eliminarElemento(
            botonDesactivar.dataset.tipo,
            botonDesactivar.dataset.id
        );

        return;
    }

    const botonReactivar = evento.target.closest(".boton-reactivar-elemento");

    if (botonReactivar) {

        reactivarElemento(
            botonReactivar.dataset.tipo,
            botonReactivar.dataset.id
        );
    }
});

// =====================================================
// 26. EVENTOS DE LOS FORMULARIOS Y BOTONES
// =====================================================

formularioAcceso.addEventListener("submit", verificarAcceso);

formularioReserva.addEventListener("submit", guardarReserva);

formularioElemento.addEventListener("submit", guardarElemento);

selectEspacio.addEventListener("change", actualizarLeyendaEspacio);

document.getElementById("cerrar-modal")
    .addEventListener("click", cerrarModalReserva);

document.getElementById("cancelar-reserva")
    .addEventListener("click", cerrarModalReserva);

document.getElementById("cerrar-administracion")
    .addEventListener("click", cerrarAdministracion);

document.getElementById("cerrar-elemento")
    .addEventListener("click", cerrarModalElemento);

document.getElementById("cancelar-elemento")
    .addEventListener("click", cerrarModalElemento);

botonEliminar.addEventListener("click", eliminarReservacion);

botonCancelarConfirmacion.addEventListener("click", cerrarConfirmacion);

botonAceptarConfirmacion.addEventListener("click", ejecutarConfirmacion);

document.getElementById("btnAdministrar")
    .addEventListener("click", abrirAdministracion);

document.getElementById("agregar-espacio")
    .addEventListener("click", () => abrirNuevoElemento("espacios"));

document.getElementById("agregar-recurso")
    .addEventListener("click", () => abrirNuevoElemento("recursos"));

document.getElementById("btnHoy")
    .addEventListener("click", () => {
        fechaActual = new Date();
        mostrarSemana();
    });

document.getElementById("btnSemanaAnterior")
    .addEventListener("click", () => {
        fechaActual.setMonth(fechaActual.getMonth() - 1);
        mostrarSemana();
    });

document.getElementById("btnSemanaSiguiente")
    .addEventListener("click", () => {
        fechaActual.setMonth(fechaActual.getMonth() + 1);
        mostrarSemana();
    });

document.getElementById("nueva-reserva")
    .addEventListener("click", abrirNuevaReservacion);

// Admin access
adminAccessForm.addEventListener("submit", verificarAccesoAdmin);

document.getElementById("cancel-admin-access")
    .addEventListener("click", () => {
        adminAccessModal.style.display = "none";
        adminPasswordInput.value = "";
    });

// =====================================================
// 27. INICIAR LA APLICACIÓN
// =====================================================

async function iniciarAplicacion() {

    try {

        await cargarCatalogosSupabase();

        await cargarReservacionesSupabase();

        mostrarSemana();

        modalSeguridad.style.display = "flex";

    } catch (error) {

        console.error("No se pudo iniciar la aplicación:", error);

        mostrarNotificacion(
            "No se pudo iniciar la aplicación. Revisa la conexión con Supabase.",
            "error"
        );
    }
}


iniciarAplicacion();