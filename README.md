# Aplicación Móvil Híbrida Segura - To-Do List Avanzado (EVU3)

**Asignatura:** Desarrollo de Aplicaciones Móviles (IF204)  
**Institución:** Instituto Profesional San Sebastián  
**Autora:** Camila Rojo Carrasco  

## Descripción del Proyecto
Aplicación móvil híbrida desarrollada con **Ionic 8**, **Angular 22** y **Capacitor 8** que implementa gestión de tareas offline/online con integración de periféricos nativos, controles de seguridad criptográfica y pruebas automatizadas multiplataforma.

## Funcionalidades Principales
- **Seguridad Criptográfica:** Autenticación mediante tokens **SHA-256** con expiración de sesión, cifrado local simétrico **AES-256-GCM** con derivación **PBKDF2** sobre `@capacitor/preferences`, sanitización contra XSS y control de timeouts HTTP con `AbortController`.
- **Periféricos Nativos:** Captura fotográfica mediante `@capacitor/camera` (con compresión en `<canvas>`) y geolocalización mediante `@capacitor/geolocation` con mecanismos de respaldo (*fallbacks*) para emulación web.
- **Pruebas Automatizadas:** Suite de pruebas unitarias con **Vitest** (`npm run test:unit`) y pruebas de extremo a extremo (E2E) con **Playwright** (`npx playwright test`) sobre perfiles emulados de Android (Pixel 7) e iOS (iPhone 14).

## Ejecución Local
```bash
npm install
ionic serve
