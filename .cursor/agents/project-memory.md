# 🧠 ServidorIA - Project Memory & Context
**Última actualización:** 2026-04-28
**Estado del Proyecto:** Producción
**Propósito:** Servidor de reconocimiento de patentes (ALPR) — expone API REST para MasterServer.

---

## 🔧 Stack Tecnológico
- **Lenguaje:** Python 3.13
- **Framework web:** Flask `>=3.0.0`
- **Servidor WSGI:** Waitress `>=3.0.0` — 4 threads, producción
- **Motor ALPR:** `fast-alpr >=0.1.0`
- **Inferencia:** `onnxruntime >=1.18.0`
- **Puerto:** `8080` — escucha en `127.0.0.1`
- **Distribución:** `main.exe` (standalone empaquetado) + `_internal/` (deps bundleadas)

## 📦 requirements.txt
```
flask>=3.0.0
waitress>=3.0.0
fast-alpr>=0.1.0
onnxruntime>=1.18.0
```

## 📁 Estructura
```
ServidorIA/
├── main.py          ← Todo el servidor en un solo archivo (clase ALPRServer)
├── requirements.txt
├── main.exe         ← Ejecutable standalone (distribución empaquetada)
├── _internal/       ← Dependencias bundleadas (opencv, numpy, onnxruntime, etc.)
└── logs/
    └── alpr_service.log  ← Generado en runtime (directorio creado automáticamente)
```

## 🌐 Endpoints HTTP Expuestos
| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/alpr/health` | Estado del motor |
| POST | `/api/alpr/analyze` | Analizar imagen base64 |

### GET `/api/alpr/health` — Motor OK (HTTP 200)
```json
{
  "status": "online",
  "engine_ready": true,
  "message": "Servicio ALPR operativo",
  "metrics": {
    "requests_total": 42,
    "requests_ok": 41,
    "requests_error": 1
  },
  "config": {
    "model_detector": "yolo-v9-t-384-license-plate-end2end",
    "model_ocr": "cct-xs-v1-global-model",
    "provider": "DmlExecutionProvider"
  }
}
```
> Motor NO disponible → HTTP 503, `"status": "degraded"`, `"engine_ready": false`

### POST `/api/alpr/analyze` — Request
```json
{ "image_base64": "data:image/jpeg;base64,/9j/4AAQ..." }
```
> Soporta prefijo `data:image/...;base64,` — se hace `split(',')[-1]` antes de decodificar

### POST `/api/alpr/analyze` — Response (HTTP 200)
```json
{
  "success": true,
  "results": [
    {
      "detection": { "bounding_box": [...], "confidence": 0.97 },
      "ocr": { "text": "ABC123", "confidence": [0.99, 0.98, 0.97, 0.95, 0.99, 0.96] }
    }
  ]
}
```
> `ocr.confidence` es un **array por carácter** — MasterServer normaliza con promedio: `arr.reduce((s,v)=>s+v,0)/arr.length`

## 🤖 Motor ALPR — Modelos y Providers
| Componente | Valor |
|---|---|
| Modelo detector | `yolo-v9-t-384-license-plate-end2end` |
| Modelo OCR | `cct-xs-v1-global-model` |
| Provider 1 (prioritario) | `DmlExecutionProvider` (DirectML — GPU Windows) |
| Provider 2 (fallback) | `CPUExecutionProvider` |
| Fallback 3 | `ALPR()` sin parámetros de proveedor (CPU puro) |
| Fallback 4 | `self.alpr = None` — servidor arranca, devuelve HTTP 503 |

## 🔄 Flujo de Análisis (`POST /api/alpr/analyze`)
```
1. Validar engine_ready  →  else HTTP 503
2. Parsear JSON, extraer image_base64  →  else HTTP 400
3. Decodificar base64 → bytes  (maneja binascii.Error → HTTP 400)
4. Guardar en tempfile.gettempdir()/alpr_{uuid4()}.jpg
5. self.alpr.predict(temp_path)  →  raw_results (dataclasses)
6. [_result_to_dict(r) for r in raw_results]  →  lista JSON-serializable
7. Retornar { results, success: true }  →  HTTP 200
8. finally: eliminar archivo temporal
```

## 🏗️ Arquitectura (Clase única)
```python
class ALPRServer:
    self.app                    # Flask app
    self.alpr                   # Motor (fast_alpr.ALPR) o None
    self._provider              # Proveedor ONNX activo
    self._detector_model        # Nombre del modelo detector
    self._ocr_model             # Nombre del modelo OCR
    self._requests_total        # Contador en memoria (resetea al reiniciar)
    self._requests_ok
    self._requests_error

    _setup_logging()            # FileHandler + StreamHandler
    _init_engine()              # Carga ONNX con fallbacks
    _register_routes()          # Define /health y /analyze
    start(host, port)           # waitress.serve(threads=4)
```

## ⚙️ Variables de Entorno (Parches de Estabilidad)
```python
os.environ['QT_QPA_PLATFORM'] = 'offscreen'       # Qt sin pantalla (headless)
os.environ['KMP_DUPLICATE_LIB_OK'] = 'TRUE'       # Evita crash por OMP duplicado
warnings.filterwarnings("ignore", ..., "onnxruntime")  # Suprime warnings ONNX
```

## 📊 Logging
- Archivo: `logs/alpr_service.log`
- Directorio creado automáticamente con `os.makedirs(exist_ok=True)`
- Formato: `YYYY-MM-DD HH:MM:SS [LEVEL] mensaje`
- Handlers: FileHandler + StreamHandler (stdout)

## 🔗 Integración con MasterServer
- Config key en MasterServer: `IA_IP_SERVER` (ej: `http://localhost:8080`)
- MasterServer llama `POST /api/alpr/analyze` con frame capturado de cámara IP
- MasterServer extrae: `results[0].ocr.text` (patente)
- Confianza normalizada por MasterServer: `arr.reduce((s,v)=>s+v,0)/arr.length` → multiplica por 100 si ≤1
- MasterServer guarda confianza como porcentaje (0–100) en DB

## 📝 Decisiones Técnicas Notables
- `_result_to_dict()` maneja `dataclass` (`asdict()`), objetos con `__dict__` y listas — garantiza serialización JSON
- Los contadores de métricas son **en memoria** — se resetean al reiniciar el servicio
- Sin autenticación en las rutas (red interna/localhost)
- UUID en nombre del tempfile para evitar colisiones en concurrencia
- Waitress con 4 threads permite concurrencia básica
- `main.exe` usa PyInstaller (distribución sin Python instalado)

## 🚧 Pendientes
- [ ] Los contadores de métricas se pierden al reiniciar — considerar persistencia en archivo JSON si se necesita histórico
- [ ] Sin autenticación — agregar API key si se expone fuera de localhost

## 📝 Instrucciones para Agentes
- El servidor es un archivo único (`main.py`). No crear módulos adicionales salvo que se justifique.
- El motor puede estar no disponible — siempre verificar `engine_ready` antes de operar.
- Si se cambia el endpoint de `/api/alpr/analyze`, actualizar también `HttpPlateRecognitionAdapter.js` en MasterServer.
