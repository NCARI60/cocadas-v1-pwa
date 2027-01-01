# Cocadas V 1.0 — PWA Móvil

Aplicación web progresiva (**PWA**, *offline-first*) para inspección de presión, remanentes de cocada, caminos y registro de cortes de neumáticos en equipos mineros, conectada con **Google Sheets** y **Google Drive** mediante Google Apps Script (`cocadas_backend.gs`).

## Características principales

- **Equipos en cuadrícula de 5 columnas** (verde = registrado, amarillo = incompleto, rojo = sin registro) con turno (`D`/`N`) y soporte para **2, 4 y 6 posiciones**.
- **Lecturas configurables de cocada** (`1` a `6`) con promedio automático redondeado al entero superior (`Math.ceil`).
- **Validación de horómetro**: alerta de horómetro negativo y comparación contra la diferencia de tiempo entre fechas (±2 hrs).
- **Calendario semanal Jueves → Miércoles** (Gestión 2027 precargada, modificable por Admin).
- **Pestaña `Caminos`**: captura fotográfica con GPS continuo, exportación KMZ y subida automática a Google Drive + `CAMINOS`.
- **Pestaña `Cortes`**: icono de neumático, sector manual (reloj 1–12), profundidad, longitud, fotos, generación automática de `.kmz`, subida a Drive y envío por WhatsApp.
- **Tema claro / oscuro** e instalable como app en celular (**PWA**).

## Despliegue rápido del backend (`cocadas_backend.gs`)

1. Abre [script.google.com](https://script.google.com) o tu carpeta de Google Drive y crea un proyecto de **Apps Script**.
2. Pega el contenido de `cocadas_backend.gs` en `Código.gs`.
3. Ejecuta **`inicializarTodo()`** una vez para crear el Google Sheets y las hojas (`Hoja 1`, `USUARIOS`, `HISTORICO_USUARIOS`, `CORTES`, `CAMINOS`, `CALENDARIO_SEMANAS`).
4. Implementa como **Aplicación web** (*Ejecutar como: Yo*, *Quién tiene acceso: Cualquier usuario*).
5. Abre la app web, ingresa el `Spreadsheet ID` y la URL `/exec` en la pantalla inicial y pulsa **Conectar y sincronizar**.
