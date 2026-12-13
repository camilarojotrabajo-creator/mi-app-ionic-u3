import { test, expect } from '@playwright/test';

test.describe('Suite E2E Emuladores Móviles - To-Do List Seguro', () => {
  test('Flujo completo: Login seguro, GPS, Tarea cifrada y Persistencia tras recarga', async ({ page }) => {
    await page.goto('/tabs/tab1');

    // 1. Autenticación con generación de token SHA-256
    await page.getByLabel('Usuario').fill('Camila');
    await page.getByLabel('Contraseña').fill('ClaveSegura2026');
    await page.getByRole('button', { name: /INGRESAR/i }).click();

    await expect(page.getByText('Bienvenida, Camila')).toBeVisible();

    // 2. Verificar generación de token SHA-256 en localStorage
    const token = await page.evaluate(() => localStorage.getItem('auth_token'));
    expect(token).toContain('sha256.');

    // 3. Emulación de sensor GPS
    await page.getByRole('button', { name: /OBTENER GPS/i }).click();
    await expect(page.getByText(/Lat: -33\.51648, Lng: -70\.75877/)).toBeVisible();

    // 4. Crear tarea y verificar cifrado AES-GCM en almacenamiento
    await page.getByLabel('Título').fill('Auditoría en Emulador');
    await page.getByLabel('Descripción').fill('Prueba automatizada multiplataforma');
    await page.getByRole('button', { name: /GUARDAR TAREA/i }).click();

    await expect(page.getByText('Auditoría en Emulador')).toBeVisible();

    await expect.poll(async () => {
      return await page.evaluate(() => {
        const key = Object.keys(localStorage).find(k => k.includes('tasks_Camila'));
        return key ? localStorage.getItem(key) : null;
      });
    }, { timeout: 5000 }).not.toBeNull();

    const encryptedRaw = await page.evaluate(() => {
      const key = Object.keys(localStorage).find(k => k.includes('tasks_Camila'));
      return key ? localStorage.getItem(key) : '';
    });
    expect(encryptedRaw).not.toContain('Auditoría en Emulador');
    expect(encryptedRaw).toContain(':');

    // 5. Recarga completa (F5) para validar descifrado y persistencia offline
    await page.reload();
    await expect(page.getByText('Auditoría en Emulador')).toBeVisible();
  });
});