// ==========================================
// js/app.js - El Controlador Principal
// ==========================================

import { fetchStudentsData } from './data.js';

// --- ESTADO GLOBAL ---
// Aquí guardamos los datos en memoria para no ir a internet en cada búsqueda
let allStudents = [];
let currentFilter = 'Todos';

// --- ELEMENTOS DEL DOM ---
const resultsGrid = document.getElementById('results-grid');
const searchInput = document.getElementById('search-input');
const courseFilters = document.getElementById('course-filters');
const themeToggle = document.getElementById('theme-toggle');
const toastContainer = document.getElementById('toast-container');

// ==========================================
// 1. INICIALIZACIÓN DE LA APP
// ==========================================
async function initApp() {
    // Mostramos un mensaje de carga mientras traemos el CSV
    resultsGrid.innerHTML = '<p style="text-align:center; grid-column: 1/-1; color: var(--text-muted);"><i data-lucide="loader-2" class="spin"></i> Cargando directorio escolar...</p>';
    lucide.createIcons();

    // Traemos los datos
    allStudents = await fetchStudentsData();

    if (allStudents.length === 0) {
        const isOffline = !navigator.onLine;
        const msg = isOffline
            ? '📴 Sin conexión. Para usar la app offline, ábrela con internet al menos una vez.'
            : '⚠️ No se pudieron cargar los datos. Revisa el enlace de Google Sheets.';
        resultsGrid.innerHTML = `<p style="text-align:center; grid-column: 1/-1; color: var(--text-muted); padding: 2rem;">${msg}</p>`;
        return;
    }

    // Generamos los "Chips" de cursos dinámicamente
    renderCourseFilters();

    // Renderizamos todas las tarjetas por primera vez
    renderCards(allStudents);

    // Configuramos los eventos (búsqueda, clics, modo oscuro)
    setupEventListeners();
    setupTheme();
}

// ==========================================
// 2. RENDERIZADO DINÁMICO
// ==========================================

function renderCourseFilters() {
    // Usamos un Set para obtener solo valores únicos de la columna "CUR"
    const uniqueCourses = [...new Set(allStudents.map(s => s['CUR']).filter(Boolean))];

    // Empezamos con el botón "Todos"
    let html = `<button class="chip active" data-course="Todos">Todos</button>`;

    // Añadimos el resto de cursos ordenados alfabéticamente
    uniqueCourses.sort().forEach(course => {
        html += `<button class="chip" data-course="${course}">${course}</button>`;
    });

    courseFilters.innerHTML = html;
}

function renderCards(students) {
    if (students.length === 0) {
        resultsGrid.innerHTML = `
            <div style="text-align:center; grid-column: 1/-1; padding: 2rem;">
                <i data-lucide="search-x" style="width: 48px; height: 48px; color: var(--text-muted); margin-bottom: 1rem;"></i>
                <h3 style="color: var(--text-muted);">No se encontraron resultados</h3>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    // Convertimos el array de alumnos en HTML usando Template Literals
    const cardsHTML = students.map(student => {
        // Validación ninja: ¿Tiene sostenedor? Si no, no pintamos esa caja.
        const hasSostenedor = student['Nombre Sostenedor'] && student['Nombre Sostenedor'].trim() !== '';

        return `
            <article class="student-card">
                <div class="card-header">
                    <div class="student-info">
                        <span class="course-badge" title="${student['Nombre Curso']}">${student['CUR']}</span>
                        <h2>${student['Nombre Completo Alumno']}</h2>
                    </div>
                </div>

                <div class="card-body">
                    <!-- BLOQUE APODERADO -->
                    <div class="contact-group" style="margin-bottom: 1rem;">
                        <p class="role-title">Apoderado Titular</p>
                        <p class="name">${student['Nombre Apoderado']}</p>
                        
                        <div class="contact-actions">
                            <a href="tel:+${student['Móvil Apoderado']}" class="action-btn tel" title="Llamar">
                                <i data-lucide="phone"></i> Llamar
                            </a>
                            <a href="https://wa.me/${student['Móvil Apoderado']}" target="_blank" class="action-btn wa" title="WhatsApp">
                                <i data-lucide="message-circle"></i> WhatsApp
                            </a>
                        </div>
                        
                        <!-- Teléfono Visible para copiar -->
                        <div class="data-row">
                            <span class="data-text">${student['Móvil Apoderado']}</span>
                            <button class="copy-btn" data-copy="${student['Móvil Apoderado']}" title="Copiar Teléfono">
                                <i data-lucide="copy"></i>
                            </button>
                        </div>

                        <!-- Correo Visible para copiar -->
                        <div class="data-row">
                            <a href="mailto:${student['Email Apoderado']}" class="data-link">${student['Email Apoderado']}</a>
                            <button class="copy-btn" data-copy="${student['Email Apoderado']}" title="Copiar Correo">
                                <i data-lucide="copy"></i>
                            </button>
                        </div>
                    </div>

                    <!-- BLOQUE SOSTENEDOR (Condicional) -->
                    ${hasSostenedor ? `
                    <div class="contact-group" style="border-top: 1px dashed var(--border); padding-top: 1rem;">
                        <p class="role-title">Sostenedor</p>
                        <p class="name">${student['Nombre Sostenedor']}</p>
                        
                        <div class="contact-actions">
                            <a href="tel:+${student['Móvil Sostenedor']}" class="action-btn tel" title="Llamar">
                                <i data-lucide="phone"></i>
                            </a>
                            <a href="https://wa.me/${student['Móvil Sostenedor']}" target="_blank" class="action-btn wa" title="WhatsApp">
                                <i data-lucide="message-circle"></i>
                            </a>
                        </div>
                        
                        <div class="data-row">
                            <span class="data-text">${student['Móvil Sostenedor']}</span>
                            <button class="copy-btn" data-copy="${student['Móvil Sostenedor']}" title="Copiar Teléfono">
                                <i data-lucide="copy"></i>
                            </button>
                        </div>

                        <div class="data-row">
                            <a href="mailto:${student['Email Sostenedor']}" class="data-link">${student['Email Sostenedor']}</a>
                            <button class="copy-btn" data-copy="${student['Email Sostenedor']}" title="Copiar Correo">
                                <i data-lucide="copy"></i>
                            </button>
                        </div>
                    </div>
                    ` : ''}
                </div>

                <div class="card-footer">
                    <!-- Data-emails junta ambos correos separados por ; para el copiado masivo -->
                    <button class="btn-primary full-width copy-all-btn" 
                        data-emails="${[student['Email Apoderado'], student['Email Sostenedor']].filter(Boolean).join('; ')}">
                        <i data-lucide="copy-check"></i> Copiar todos los correos
                    </button>
                </div>
            </article>
        `;
    }).join('');

    resultsGrid.innerHTML = cardsHTML;

    // Le decimos a Lucide que renderice los íconos de las tarjetas recién creadas
    lucide.createIcons();
}

// ==========================================
// 3. MOTOR DE BÚSQUEDA Y FILTROS
// ==========================================

// Función para quitar tildes y pasar a minúsculas
const normalizeText = (text) => {
    if (!text) return '';
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
};

function filterData() {
    const searchTerm = normalizeText(searchInput.value);

    const filtered = allStudents.filter(student => {
        // 1. Filtro por Curso
        const matchCourse = currentFilter === 'Todos' || student['CUR'] === currentFilter;

        // 2. Filtro por Texto (busca en Alumno y Apoderado)
        const textToSearch = normalizeText(`${student['Nombre Completo Alumno']} ${student['Nombre Apoderado']}`);
        const matchText = textToSearch.includes(searchTerm);

        return matchCourse && matchText;
    });

    renderCards(filtered);
}

// ==========================================
// 4. EVENT LISTENERS (El Controlador de Tráfico)
// ==========================================

function setupEventListeners() {
    // Búsqueda en tiempo real (cada vez que levanta una tecla)
    searchInput.addEventListener('keyup', filterData);

    // Filtros de curso (Usamos Delegación de Eventos en el contenedor)
    courseFilters.addEventListener('click', (e) => {
        if (e.target.classList.contains('chip')) {
            // Quitamos la clase active a todos y se la ponemos al clickeado
            document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
            e.target.classList.add('active');

            // Actualizamos el estado y filtramos
            currentFilter = e.target.dataset.course;
            filterData();
        }
    });

    // Clics en los botones de copiar (Delegación de Eventos maestra)
    resultsGrid.addEventListener('click', async (e) => {
        // Copiar un dato individual (teléfono o email)
        const copyBtn = e.target.closest('.copy-btn');
        if (copyBtn) {
            const textToCopy = copyBtn.dataset.copy;
            await copyToClipboard(textToCopy);
            return;
        }

        // Copiar todos los correos de la tarjeta
        const copyAllBtn = e.target.closest('.copy-all-btn');
        if (copyAllBtn) {
            const emailsToCopy = copyAllBtn.dataset.emails;
            if (emailsToCopy) {
                await copyToClipboard(emailsToCopy);
            } else {
                showToast("No hay correos para copiar", "error");
            }
        }
    });

    // Botón de Modo Oscuro
    themeToggle.addEventListener('click', () => {
        const htmlDoc = document.documentElement;
        const isDark = htmlDoc.getAttribute('data-theme') === 'dark';
        const newTheme = isDark ? 'light' : 'dark';

        htmlDoc.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
        updateThemeColorMeta(newTheme);
    });
}

// ==========================================
// 5. UTILIDADES (Portapapeles, Toasts y Tema)
// ==========================================

async function copyToClipboard(text) {
    try {
        await navigator.clipboard.writeText(text);
        showToast("¡Copiado al portapapeles! 📋");
    } catch (err) {
        console.error('Error al copiar: ', err);
        showToast("Error al copiar", "error");
    }
}

function showToast(message, type = "success") {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerText = message;

    toastContainer.appendChild(toast);

    // Lo destruimos después de 3 segundos
    setTimeout(() => {
        toast.classList.add('fade-out');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

function setupTheme() {
    // Revisamos si el usuario guardó un tema antes
    const savedTheme = localStorage.getItem('theme');
    // Revisamos si su celular está en modo oscuro por defecto
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

    const finalTheme = savedTheme || (prefersDark ? 'dark' : 'light');

    document.documentElement.setAttribute('data-theme', finalTheme);
    updateThemeColorMeta(finalTheme);
}

// Cambia el color del header del navegador en móviles
function updateThemeColorMeta(theme) {
    const metaThemeColor = document.getElementById('theme-color-meta');
    if (metaThemeColor) {
        metaThemeColor.setAttribute('content', theme === 'dark' ? '#1e293b' : '#ffffff');
    }
}

// ==========================================
// ¡ARRANCAMOS EL MOTOR!
// ==========================================
initApp();

// ==========================================
// REGISTRO DEL SERVICE WORKER (PWA)
// ==========================================
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('✅ Service Worker registrado con éxito:', reg.scope))
            .catch(err => console.error('❌ Error al registrar el Service Worker:', err));
    });
}