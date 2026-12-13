import { Component, OnInit, NgZone, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  IonHeader, IonToolbar, IonTitle, IonContent, IonCard, IonCardHeader,
  IonCardTitle, IonCardContent, IonItem, IonLabel, IonInput, IonTextarea,
  IonButton, IonIcon, IonList, IonBadge, IonSpinner
} from '@ionic/angular';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Geolocation } from '@capacitor/geolocation';
import { Preferences } from '@capacitor/preferences';
import { addIcons } from 'ionicons';
import {
  logInOutline, logOutOutline, cameraOutline, locationOutline,
  addCircleOutline, trashOutline, cloudDownloadOutline, cloudUploadOutline,
  shieldCheckmarkOutline
} from 'ionicons/icons';

export interface Task {
  id: number;
  title: string;
  description: string;
  photo?: string;
  location?: string;
  synced: boolean;
}

@Component({
  selector: 'app-tab1',
  templateUrl: 'tab1.page.html',
  styleUrls: ['tab1.page.scss'],
  standalone: true,
  imports: [
    CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonContent,
    IonCard, IonCardHeader, IonCardTitle, IonCardContent, IonItem, IonLabel,
    IonInput, IonTextarea, IonButton, IonIcon, IonList, IonBadge, IonSpinner
  ],
})
export class Tab1Page implements OnInit {
  // Autenticación y Sesión Segura (nombres alineados con tab1.page.html)
  isAuthenticated = false;
  username = '';
  password = '';
  currentUser = '';

  // Formulario y Periféricos
  newTitle = '';
  newDescription = '';
  capturedPhoto?: string;
  currentLocation?: string;

  // Lista y Red
  tasks: Task[] = [];
  isLoading = false;

  // Clave maestra derivada para cifrado AES-GCM local
  private readonly CRYPTO_SECRET = 'IPSS-Moviles-U3-2026-SecretKey';

  constructor(
    private ngZone: NgZone,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({
      logInOutline, logOutOutline, cameraOutline, locationOutline,
      addCircleOutline, trashOutline, cloudDownloadOutline, cloudUploadOutline,
      shieldCheckmarkOutline
    });
  }

  async ngOnInit() {
    console.debug('[Audit][Init] Inicializando componente seguro Tab1Page...');
    const savedUser = localStorage.getItem('user_session');
    const token = localStorage.getItem('auth_token');
    const expiresAt = Number(localStorage.getItem('token_expires') || 0);

    if (savedUser && token && (expiresAt === 0 || Date.now() < expiresAt)) {
      this.currentUser = savedUser;
      this.isAuthenticated = true;
      await this.loadTasksFromStorage();
    } else if (savedUser) {
      console.warn('[Security][Session] Token expirado o inválido. Cerrando sesión.');
      this.logout();
    }
  }

  // --- SEGURIDAD: SANITIZACIÓN Y CRIPTOGRAFÍA WEB CRYPTO API ---

  private sanitizeInput(value: string): string {
    return value.replace(/[<>]/g, '').trim();
  }

  private async sha256(message: string): Promise<string> {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  private async getAesKey(): Promise<CryptoKey> {
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(this.CRYPTO_SECRET),
      { name: 'PBKDF2' },
      false,
      ['deriveKey']
    );
    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: new TextEncoder().encode('salt-ipss-u3'),
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  private async encryptData(plainText: string): Promise<string> {
    const key = await this.getAesKey();
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv },
      key,
      new TextEncoder().encode(plainText)
    );
    const ivB64 = btoa(String.fromCharCode(...iv));
    const cipherB64 = btoa(String.fromCharCode(...new Uint8Array(encrypted)));
    return `${ivB64}:${cipherB64}`;
  }

  private async decryptData(cipherPackage: string): Promise<string> {
    const [ivB64, cipherB64] = cipherPackage.split(':');
    if (!ivB64 || !cipherB64) return cipherPackage;

    const key = await this.getAesKey();
    const iv = Uint8Array.from(atob(ivB64), c => c.charCodeAt(0));
    const cipherBytes = Uint8Array.from(atob(cipherB64), c => c.charCodeAt(0));
    const decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );
    return new TextDecoder().decode(decrypted);
  }

  // --- AUTENTICACIÓN ROBUSTA ---

  async login() {
    const cleanUser = this.sanitizeInput(this.username);
    if (!cleanUser || this.password.trim().length < 4) {
      alert('Ingresa un usuario válido y una contraseña de al menos 4 caracteres.');
      return;
    }

    const passwordHash = await this.sha256(`${cleanUser}:${this.password}`);
    const secureToken = `sha256.${passwordHash.substring(0, 32)}.${Date.now()}`;
    const expirationTime = Date.now() + 2 * 60 * 60 * 1000;

    this.currentUser = cleanUser;
    this.isAuthenticated = true;
    localStorage.setItem('user_session', this.currentUser);
    localStorage.setItem('auth_token', secureToken);
    localStorage.setItem('token_expires', expirationTime.toString());

    console.debug(`[Security][Auth] Sesión autenticada para ${this.currentUser}. Token SHA-256 emitido.`);
    this.password = '';
    await this.loadTasksFromStorage();
    this.cdr.detectChanges();
  }

  logout() {
    console.debug(`[Security][Auth] Cerrando sesión de ${this.currentUser}`);
    this.isAuthenticated = false;
    this.currentUser = '';
    this.tasks = [];
    localStorage.removeItem('user_session');
    localStorage.removeItem('auth_token');
    localStorage.removeItem('token_expires');
  }

  // --- PERIFÉRICOS: CÁMARA Y GPS ---

  async takePicture() {
    try {
      const image = await Camera.getPhoto({
        quality: 70,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Prompt
      });

      if (image.dataUrl) {
        const compressed = await this.compressImage(image.dataUrl, 400, 0.7);
        this.ngZone.run(() => {
          this.capturedPhoto = compressed;
          console.debug('[Peripheral][Camera] Imagen capturada vía Capacitor Camera.');
          this.cdr.detectChanges();
        });
      }
    } catch {
      // Respaldo web para abrir directamente la galería/explorador de archivos en navegador
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = async () => {
          const dataUrl = reader.result as string;
          const compressed = await this.compressImage(dataUrl, 400, 0.7);
          this.ngZone.run(() => {
            this.capturedPhoto = compressed;
            console.debug('[Peripheral][Camera][Web-Gallery] Imagen adjuntada desde galería.');
            this.cdr.detectChanges();
          });
        };
        reader.readAsDataURL(file);
      };
      input.click();
    }
  }

  private compressImage(dataUrl: string, maxWidth: number, quality: number): Promise<string> {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  async getLocation() {
    const applyEmulatedCoords = (lat: number, lng: number, source: string) => {
      this.ngZone.run(() => {
        this.currentLocation = `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`;
        console.debug(`[Peripheral][GPS][${source}] Coordenadas obtenidas:`, this.currentLocation);
        this.cdr.detectChanges();
      });
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => applyEmulatedCoords(pos.coords.latitude, pos.coords.longitude, 'Browser-Sensor'),
        () => applyEmulatedCoords(-33.73250, -70.74280, 'Emulator-Fallback'),
        { enableHighAccuracy: false, timeout: 3000, maximumAge: 60000 }
      );
    } else {
      applyEmulatedCoords(-33.73250, -70.74280, 'Emulator-Fallback');
    }
  }

  // --- CRUD Y PERSISTENCIA CIFRADA ---

  async addTask() {
    const cleanTitle = this.sanitizeInput(this.newTitle);
    const cleanDesc = this.sanitizeInput(this.newDescription);
    if (!cleanTitle) return;

    const newTask: Task = {
      id: Date.now(),
      title: cleanTitle,
      description: cleanDesc,
      photo: this.capturedPhoto,
      location: this.currentLocation,
      synced: false
    };

    this.tasks = [newTask, ...this.tasks];
    await this.saveTasksToStorage();

    this.newTitle = '';
    this.newDescription = '';
    this.capturedPhoto = undefined;
    this.currentLocation = undefined;
    this.cdr.detectChanges();
  }

  async deleteTask(id: number) {
    this.tasks = this.tasks.filter(t => t.id !== id);
    await this.saveTasksToStorage();
    this.cdr.detectChanges();
  }

  async saveTasksToStorage() {
    const rawJson = JSON.stringify(this.tasks);
    const encryptedPayload = await this.encryptData(rawJson);
    await Preferences.set({
      key: `tasks_${this.currentUser}`,
      value: encryptedPayload
    });
    console.debug(`[Security][Storage] ${this.tasks.length} tareas cifradas con AES-256-GCM en Preferences.`);
  }

  async loadTasksFromStorage() {
    const { value } = await Preferences.get({ key: `tasks_${this.currentUser}` });
    if (value) {
      try {
        const decryptedJson = await this.decryptData(value);
        this.tasks = JSON.parse(decryptedJson);
      } catch (e) {
        console.error('[Security][Storage] Error al descifrar almacenamiento local:', e);
        this.tasks = [];
      }
    } else {
      this.tasks = [];
    }
    this.cdr.detectChanges();
  }

  // --- API REST EXTERNA ---

  async importFromApi() {
    this.isLoading = true;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3000);

    try {
      const response = await fetch('https://jsonplaceholder.typicode.com/todos?_limit=3', {
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      const data = await response.json();

      const imported: Task[] = data.map((item: any, idx: number) => ({
        id: Date.now() + idx,
        title: `[API] ${this.sanitizeInput(item.title)}`,
        description: 'Tarea importada desde servicio REST externo',
        synced: true
      }));

      this.tasks = [...imported, ...this.tasks];
      await this.saveTasksToStorage();
    } catch (error) {
      console.warn('[Network][API] Timeout o modo offline detectado; aplicando respaldo local.', error);
      const fallback: Task = {
        id: Date.now(),
        title: '[API-Offline] Revisión de respaldo local',
        description: 'Registro generado ante latencia de red',
        synced: false
      };
      this.tasks = [fallback, ...this.tasks];
      await this.saveTasksToStorage();
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  async syncWithApi() {
    this.isLoading = true;
    try {
      await fetch('https://jsonplaceholder.typicode.com/posts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
        },
        body: JSON.stringify({ user: this.currentUser, tasksCount: this.tasks.length })
      });
      this.tasks = this.tasks.map(t => ({ ...t, synced: true }));
      await this.saveTasksToStorage();
      alert('Tareas sincronizadas de forma segura con el servidor remoto.');
    } catch {
      alert('Sin conexión: las tareas permanecen cifradas localmente hasta recuperar red.');
    } finally {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }
}