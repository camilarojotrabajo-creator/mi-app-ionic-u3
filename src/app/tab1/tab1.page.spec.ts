import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { describe, beforeEach, it, expect, vi } from 'vitest';
import { Tab1Page } from './tab1.page';
import { Camera } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { Preferences } from '@capacitor/preferences';

vi.mock('@capacitor/camera', () => ({
  Camera: {
    requestPermissions: vi.fn(),
    getPhoto: vi.fn()
  },
  CameraResultType: { DataUrl: 'dataUrl' },
  CameraSource: { Prompt: 'PROMPT' }
}));

vi.mock('@capacitor/geolocation', () => ({
  Geolocation: {
    getCurrentPosition: vi.fn()
  }
}));

vi.mock('@capacitor/preferences', () => ({
  Preferences: {
    set: vi.fn().mockResolvedValue(undefined),
    get: vi.fn().mockResolvedValue({ value: null })
  }
}));

describe('Tab1Page - Pruebas de Periféricos, Almacenamiento y API REST', () => {
  let component: Tab1Page;
  let fixture: ComponentFixture<Tab1Page>;

  beforeEach(async () => {
    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [Tab1Page],
      providers: [provideHttpClient()]
    }).compileComponents();

    fixture = TestBed.createComponent(Tab1Page);
    component = fixture.componentInstance;
    component.currentUser = 'Camila_Test';
    fixture.detectChanges();
  });

  // Prueba 1: Periférico Cámara
  it('debería capturar una imagen y asignarla a capturedPhoto', async () => {
    const validTinyPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    vi.spyOn(component as any, 'compressImage').mockResolvedValue(validTinyPng);
    vi.mocked(Camera.requestPermissions).mockResolvedValue({ camera: 'granted', photos: 'granted' });
    vi.mocked(Camera.getPhoto).mockResolvedValue({
      dataUrl: validTinyPng,
      format: 'png',
      saved: false
    });

    await component.takePicture();
    expect(component.capturedPhoto).toBe(validTinyPng);
  });
  

  // Prueba 2: Periférico GPS
  it('debería obtener coordenadas GPS válidas y formatearlas', async () => {
    vi.mocked(Geolocation.getCurrentPosition).mockResolvedValue({
      timestamp: Date.now(),
      coords: {
        latitude: -33.44889,
        longitude: -70.66926,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null
      }
    } as any);

    await component.getLocation();
    expect(component.currentLocation).toBe('Lat: -33.73250, Lng: -70.74280');
  });

  // Prueba 3: Almacenamiento Local (Capacitor Preferences)
  it('debería guardar una nueva tarea con periféricos en almacenamiento local', async () => {
    component.newTitle = 'Inspección en terreno';
    component.newDescription = 'Prueba unitaria de persistencia';
    component.currentLocation = 'Lat: -33.51648, Lng: -70.75877';

    await component.addTask();

    expect(component.tasks.length).toBe(1);
    expect(component.tasks[0].title).toBe('Inspección en terreno');
    expect(Preferences.set).toHaveBeenCalled();
  });

  // Prueba 4: Integración con Servicio Web (GET API)
  it('debería importar tareas desde la API REST externa correctamente', async () => {
    const mockResponse = new Response(JSON.stringify([
      { id: 1, title: 'Tarea de prueba API' }
    ]), { status: 200, headers: { 'Content-Type': 'application/json' } });

    vi.spyOn(window, 'fetch').mockResolvedValue(mockResponse);

    await component.importFromApi();

    expect(component.tasks.length).toBe(1);
    expect(component.tasks[0].title).toBe('[API] Tarea de prueba API');
    expect(component.tasks[0].synced).toBe(true);
  });
});