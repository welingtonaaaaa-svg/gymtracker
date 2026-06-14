"""
GymTracker - Servidor Local com QR Code
Inicia um servidor web local e gera QR Code para instalar o app no celular.
"""
import os
import sys
import socket
import threading
import webbrowser
from http.server import HTTPServer, SimpleHTTPRequestHandler

PORT = 8080


def get_local_ip():
    """Descobre o IP local da máquina."""
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


def generate_qr_html(url):
    """Gera HTML com QR Code usando a API do qrserver."""
    return f"""<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>GymTracker - Instalar no Celular</title>
  <style>
    * {{ margin: 0; padding: 0; box-sizing: border-box; }}
    body {{
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background: #0f1419;
      color: #e6e9ef;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px;
      text-align: center;
    }}
    h1 {{ font-size: 1.8rem; margin-bottom: 8px; color: #5dffd1; }}
    .subtitle {{ color: #8892a4; margin-bottom: 24px; }}
    .qr-container {{
      background: #fff;
      padding: 20px;
      border-radius: 16px;
      margin-bottom: 24px;
      box-shadow: 0 8px 32px rgba(93,255,209,0.15);
    }}
    .qr-container img {{ width: 220px; height: 220px; display: block; }}
    .url-box {{
      background: #1a1f2e;
      border: 1px solid #2a3142;
      border-radius: 12px;
      padding: 14px 20px;
      margin-bottom: 20px;
      max-width: 400px;
      width: 100%;
    }}
    .url-box code {{
      color: #5dffd1;
      font-size: 1rem;
      word-break: break-all;
    }}
    .steps {{
      text-align: left;
      max-width: 400px;
      width: 100%;
    }}
    .step {{
      display: flex;
      gap: 12px;
      margin-bottom: 16px;
      align-items: flex-start;
    }}
    .step-num {{
      background: #5dffd1;
      color: #0f1419;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 800;
      font-size: 0.85rem;
      flex-shrink: 0;
    }}
    .step-text {{ color: #c4ccd8; line-height: 1.5; }}
    .step-text strong {{ color: #e6e9ef; }}
    .status {{
      margin-top: 20px;
      padding: 12px 24px;
      background: rgba(93,255,209,0.1);
      border: 1px solid rgba(93,255,209,0.3);
      border-radius: 12px;
      color: #5dffd1;
      font-weight: 600;
    }}
    .footer {{
      margin-top: 30px;
      color: #5a6270;
      font-size: 0.8rem;
    }}
  </style>
</head>
<body>
  <h1>GymTracker</h1>
  <p class="subtitle">Personal Trainer Digital</p>

  <div class="qr-container">
    <img src="https://api.qrserver.com/v1/create-qr-code/?size=220x220&data={url}&bgcolor=ffffff&color=0f1419&qzone=1" alt="QR Code">
  </div>

  <div class="url-box">
    <code>{url}</code>
  </div>

  <div class="steps">
    <div class="step">
      <div class="step-num">1</div>
      <div class="step-text">Abra a <strong>câmera</strong> ou <strong>Google Lens</strong> no celular</div>
    </div>
    <div class="step">
      <div class="step-num">2</div>
      <div class="step-text">Aponte para o <strong>QR Code</strong> acima</div>
    </div>
    <div class="step">
      <div class="step-num">3</div>
      <div class="step-text">Toque no <strong>link</strong> que aparecer</div>
    </div>
    <div class="step">
      <div class="step-num">4</div>
      <div class="step-text">No Chrome, toque em <strong>⋮ → Instalar app</strong></div>
    </div>
  </div>

  <div class="status">Servidor rodando</div>
  <p class="footer">Mantenha esta janela aberta. Para parar: feche e pressione Ctrl+C</p>
</body>
</html>"""


class QuietHandler(SimpleHTTPRequestHandler):
    """Handler que não loga cada requisição."""
    def log_message(self, format, *args):
        pass  # Silencia logs


def main():
    ip = get_local_ip()
    url = f"http://{ip}:{PORT}"

    # Muda para o diretório do script
    os.chdir(os.path.dirname(os.path.abspath(sys.argv[0])))

    # Cria o servidor
    server = HTTPServer(("0.0.0.0", PORT), QuietHandler)

    # Gera o HTML com QR Code e abre no navegador
    html = generate_qr_html(url)
    qr_path = os.path.join(os.path.dirname(os.path.abspath(sys.argv[0])), "_qr_temp.html")
    with open(qr_path, "w", encoding="utf-8") as f:
        f.write(html)

    print("=" * 50)
    print("  GYMTRACKER - Servidor Local")
    print("=" * 50)
    print()
    print(f"  URL: {url}")
    print()
    print("  Abra a camera do celular e escaneie")
    print("  o QR Code que abriu no navegador.")
    print()
    print("  Para parar: Ctrl+C")
    print("=" * 50)

    # Abre o navegador com o QR Code
    threading.Timer(0.5, webbrowser.open, args=[qr_path]).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor encerrado.")
        server.server_close()
        # Limpa arquivo temporário
        try:
            os.remove(qr_path)
        except Exception:
            pass


if __name__ == "__main__":
    main()
