// ==========================================
// js/data.js - El Músculo de Datos
// ==========================================

// 1. AQUÍ PEGARÁS TU LINK DE GOOGLE SHEETS
const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRBIIMFfIiu0LFy2S_k7BknFEq3bnS7k-4znRNZWcSf6yon4MgS5zN2xqGrWqAEaw/pub?gid=1629361559&single=true&output=csv';

// Clave para el respaldo en localStorage
const LOCAL_CACHE_KEY = 'directorio_students_cache';

/**
 * Función principal que va a internet, trae el CSV y lo convierte en JSON.
 * Incluye respaldo en localStorage para funcionar offline de forma garantizada.
 */
export async function fetchStudentsData() {
    try {
        // 1. Intentamos traer los datos frescos desde Google Sheets
        const response = await fetch(SHEET_CSV_URL);

        if (!response.ok) {
            throw new Error(`Error HTTP: ${response.status}`);
        }

        const csvText = await response.text();
        const data = parseCSVtoJSON(csvText);

        // 2. Éxito: guardamos una copia en localStorage como respaldo offline
        try {
            localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(data));
            console.log('[App] ✅ Datos guardados en localStorage para uso offline.');
        } catch (storageErr) {
            console.warn('[App] No se pudo guardar en localStorage:', storageErr);
        }

        return data;

    } catch (error) {
        console.error('Houston, tenemos un problema cargando los datos:', error);

        // 3. Fallo de red: intentamos recuperar desde localStorage
        try {
            const cached = localStorage.getItem(LOCAL_CACHE_KEY);
            if (cached) {
                console.log('[App] 📴 Modo offline: datos recuperados desde localStorage.');
                return JSON.parse(cached);
            }
        } catch (parseErr) {
            console.warn('[App] No se pudo leer localStorage:', parseErr);
        }

        // 4. Sin red y sin localStorage: devolvemos vacío para que la app no explote
        return [];
    }
}

/**
 * Función utilitaria para convertir texto CSV a un Array de Objetos de JavaScript.
 * Magia pura de Vanilla JS, sin librerías pesadas.
 */
function parseCSVtoJSON(csvText) {
    // Dividimos el texto por saltos de línea para obtener las filas
    // El .trim() evita que filas vacías al final rompan el código
    const rows = csvText.trim().split('\n');

    // Extraemos la primera fila (los encabezados) y los limpiamos
    // Usamos split(',') pero tenemos cuidado con los retornos de carro (\r) que a veces deja Windows
    const headers = rows[0].split(',').map(header => header.trim().replace('\r', ''));

    const data = [];

    // Recorremos desde la fila 1 (saltando la 0 que son los encabezados)
    for (let i = 1; i < rows.length; i++) {
        // Expresión regular ninja: Separa por comas, pero ignora las comas que estén dentro de comillas
        // (Por si alguna vez escribes en el excel: "Pérez, Juan")
        const currentLine = rows[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);

        const obj = {};

        for (let j = 0; j < headers.length; j++) {
            // Limpiamos los datos de comillas extrañas y espacios
            let value = currentLine[j] ? currentLine[j].trim().replace(/^"|"$/g, '').replace('\r', '') : '';
            obj[headers[j]] = value;
        }

        data.push(obj);
    }

    return data;
}