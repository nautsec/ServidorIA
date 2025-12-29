import os
import sys
import base64
import uuid
import tempfile
import logging
import warnings
from flask import Flask, request, jsonify
from waitress import serve
from fast_alpr import ALPR

# Parches de estabilidad
os.environ['QT_QPA_PLATFORM'] = 'offscreen'
os.environ['KMP_DUPLICATE_LIB_OK'] = 'TRUE'
warnings.filterwarnings("ignore", category=UserWarning, module="onnxruntime")

class ALPRServer:
    def __init__(self):
        self.app = Flask(__name__)
        self.alpr = None
        self._setup_logging()
        self._init_engine()
        self._register_routes()

    def _setup_logging(self):
        log_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'logs')
        os.makedirs(log_dir, exist_ok=True)
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s [%(levelname)s] %(message)s',
            handlers=[
                logging.FileHandler(os.path.join(log_dir, 'alpr_service.log')),
                logging.StreamHandler(sys.stdout)
            ]
        )

    def _init_engine(self):
        import onnxruntime as ort
        available = ort.get_available_providers()
        # DirectML es tu mejor opción en este equipo según tus logs
        priority = ['DmlExecutionProvider', 'CPUExecutionProvider']
        selected = [p for p in priority if p in available]

        try:
            self.alpr = ALPR(
                detector_model="yolo-v9-t-384-license-plate-end2end",
                ocr_model="cct-xs-v1-global-model",
                detector_providers=selected,
                ocr_providers=selected
            )
            logging.info(f"Motor ALPR iniciado con éxito (Proveedor: {selected[0]})")
        except Exception as e:
            logging.error(f"Fallo al iniciar motor: {e}")
            self.alpr = ALPR()

    def _register_routes(self):
        @self.app.route('/api/alpr/health', methods=['GET'])
        def health():
            """Endpoint para verificar el estado del servicio."""
            if self.alpr is not None:
                return jsonify({
                    "status": "online",
                    "engine_ready": True,
                    "message": "Servicio ALPR operativo"
                }), 200
            else:
                return jsonify({
                    "status": "degraded",
                    "engine_ready": False,
                    "message": "Servidor arriba pero motor ALPR no inicializado"
                }), 503
        @self.app.route('/api/alpr/analyze', methods=['POST'])
        def analyze():
            data = request.get_json(silent=True)
            if not data or 'image_base64' not in data:
                return jsonify({"error": "No se recibió imagen"}), 400

            temp_path = os.path.join(tempfile.gettempdir(), f"alpr_{uuid.uuid4()}.jpg")
            try:
                # Decodificar
                b64_str = data['image_base64'].split(',')[-1]
                with open(temp_path, 'wb') as f:
                    f.write(base64.b64decode(b64_str))

                # Procesar
                results = self.alpr.predict(temp_path)
                return jsonify({"results": results, "success": True}), 200
            except Exception as e:
                logging.error(f"Error en endpoint: {e}")
                return jsonify({"error": str(e)}), 500
            finally:
                if os.path.exists(temp_path):
                    os.remove(temp_path)

    def start(self, host='0.0.0.0', port=8080):
        logging.info(f"Servidor ALPR escuchando en http://{host}:{port}")
        serve(self.app, host=host, port=port, threads=4)

if __name__ == '__main__':
    server = ALPRServer()
    server.start()