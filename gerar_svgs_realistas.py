"""
Gerador de SVGs realistas para os 14 equipamentos do GymTracker.
Cria ilustracoes detalhadas de cada equipamento de academia, com
perspectiva, sombras, detalhes de pecas (anilhas, pinos, estofamento).
Fundo escuro com gradient. Visual de foto de produto.
"""
import os
import re
import html

# Caminhos
out_dir = r"C:\Users\welin\OneDrive\Área de Trabalho\App Academia\assets\exercises\equipment"
os.makedirs(out_dir, exist_ok=True)

VB_W, VB_H = 800, 600

BG_TOP = "#1a1f2e"
BG_BOT = "#0a0d14"
METAL_DARK = "#3a4050"
METAL = "#6b7385"
METAL_LIGHT = "#9ba3b5"
RUBBER = "#1a1d24"
PAD = "#2a3142"
PAD_LIGHT = "#3d4660"
ACCENT_GREEN = "#5dffd1"


def svg_header(s: str) -> str:
    """Cabecalho do SVG: viewBox, defs, fundo, grid, chao."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {VB_W} {VB_H}" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="bg-{s}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{BG_TOP}"/>
      <stop offset="100%" stop-color="{BG_BOT}"/>
    </linearGradient>
    <radialGradient id="spot-{s}" cx="50%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#2a3142" stop-opacity="0.6"/>
      <stop offset="100%" stop-color="#0a0d14" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="metal-{s}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{METAL_LIGHT}"/>
      <stop offset="50%" stop-color="{METAL}"/>
      <stop offset="100%" stop-color="{METAL_DARK}"/>
    </linearGradient>
    <linearGradient id="metal-h-{s}" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="{METAL_DARK}"/>
      <stop offset="50%" stop-color="{METAL_LIGHT}"/>
      <stop offset="100%" stop-color="{METAL_DARK}"/>
    </linearGradient>
    <linearGradient id="pad-{s}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{PAD_LIGHT}"/>
      <stop offset="100%" stop-color="{PAD}"/>
    </linearGradient>
    <radialGradient id="plate-{s}" cx="35%" cy="35%" r="65%">
      <stop offset="0%" stop-color="#3a4050"/>
      <stop offset="100%" stop-color="#15181f"/>
    </radialGradient>
  </defs>
  <rect width="{VB_W}" height="{VB_H}" fill="url(#bg-{s})"/>
  <rect width="{VB_W}" height="{VB_H}" fill="url(#spot-{s})"/>
  <g opacity="0.06" stroke="{ACCENT_GREEN}" stroke-width="1">
    <line x1="0" y1="100" x2="800" y2="100"/>
    <line x1="0" y1="200" x2="800" y2="200"/>
    <line x1="0" y1="300" x2="800" y2="300"/>
    <line x1="0" y1="400" x2="800" y2="400"/>
    <line x1="0" y1="500" x2="800" y2="500"/>
    <line x1="100" y1="0" x2="100" y2="600"/>
    <line x1="200" y1="0" x2="200" y2="600"/>
    <line x1="300" y1="0" x2="300" y2="600"/>
    <line x1="400" y1="0" x2="400" y2="600"/>
    <line x1="500" y1="0" x2="500" y2="600"/>
    <line x1="600" y1="0" x2="600" y2="600"/>
    <line x1="700" y1="0" x2="700" y2="600"/>
  </g>
'''


def svg_footer(label: str) -> str:
    """Rotulo do equipamento no canto inferior esquerdo."""
    return f'''  <g transform="translate(40, 560)">
    <rect x="0" y="-22" width="240" height="32" rx="16" fill="{ACCENT_GREEN}" fill-opacity="0.12" stroke="{ACCENT_GREEN}" stroke-opacity="0.4" stroke-width="1"/>
    <circle cx="20" cy="-6" r="5" fill="{ACCENT_GREEN}"/>
    <text x="38" y="0" font-family="Arial, sans-serif" font-size="13" font-weight="bold" fill="{ACCENT_GREEN}" letter-spacing="1.5">{html.escape(label.upper())}</text>
  </g>
</svg>
'''


def shadow(w: int = 280) -> str:
    return f'<ellipse cx="400" cy="490" rx="{w}" ry="14" fill="#000" opacity="0.55"/>'


# =========================================================================
# SVGs individuais
# =========================================================================

def svg_dumbbell() -> str:
    s = "halteres"
    out = [svg_header(s), shadow(220)]
    # Barra central
    out.append('<rect x="280" y="293" width="240" height="14" rx="2" fill="url(#metal-h-' + s + ')"/>')
    out.append('<rect x="280" y="293" width="240" height="3" fill="#c8d0e0" opacity="0.7"/>')
    out.append('<g fill="#2a3142" opacity="0.5">')
    for i in range(360, 460, 6):
        out.append(f'<rect x="{i}" y="293" width="2" height="14"/>')
    out.append('</g>')
    # Cabeca esquerda
    out.append('''
<g>
  <ellipse cx="220" cy="300" rx="55" ry="78" fill="url(#plate-halteres)"/>
  <ellipse cx="220" cy="300" rx="55" ry="78" fill="none" stroke="#0a0d14" stroke-width="2"/>
  <ellipse cx="220" cy="300" rx="38" ry="56" fill="none" stroke="#0a0d14" stroke-width="2" opacity="0.5"/>
  <ellipse cx="220" cy="300" rx="22" ry="34" fill="none" stroke="#0a0d14" stroke-width="2" opacity="0.5"/>
  <ellipse cx="205" cy="275" rx="15" ry="22" fill="#5a6070" opacity="0.35"/>
  <rect x="265" y="290" width="20" height="20" fill="url(#metal-h-halteres)"/>
  <rect x="258" y="285" width="6" height="30" rx="1" fill="#0a0d14"/>
</g>
''')
    # Cabeca direita
    out.append('''
<g>
  <ellipse cx="580" cy="300" rx="55" ry="78" fill="url(#plate-halteres)"/>
  <ellipse cx="580" cy="300" rx="55" ry="78" fill="none" stroke="#0a0d14" stroke-width="2"/>
  <ellipse cx="580" cy="300" rx="38" ry="56" fill="none" stroke="#0a0d14" stroke-width="2" opacity="0.5"/>
  <ellipse cx="580" cy="300" rx="22" ry="34" fill="none" stroke="#0a0d14" stroke-width="2" opacity="0.5"/>
  <ellipse cx="565" cy="275" rx="15" ry="22" fill="#5a6070" opacity="0.35"/>
  <rect x="515" y="290" width="20" height="20" fill="url(#metal-h-halteres)"/>
  <rect x="536" y="285" width="6" height="30" rx="1" fill="#0a0d14"/>
</g>
''')
    out.append('<g transform="translate(400, 410)"><text text-anchor="middle" font-family="Arial" font-size="20" font-weight="bold" fill="#5dffd1" opacity="0.75">AJUSTAVEL</text></g>')
    out.append(svg_footer("Halter"))
    return "\n".join(out)


def svg_barbell() -> str:
    s = "barra"
    out = [svg_header(s), shadow(320)]
    out.append(f'<rect x="120" y="294" width="560" height="12" rx="2" fill="url(#metal-h-{s})"/>')
    out.append(f'<rect x="120" y="294" width="560" height="3" fill="#c8d0e0" opacity="0.6"/>')
    out.append('<g fill="#2a3142" opacity="0.5">')
    for i in range(280, 520, 5):
        out.append(f'<rect x="{i}" y="294" width="2" height="12"/>')
    out.append('</g>')
    # Anilhas esquerda
    for x_off, radius in [(75, 50), (40, 45), (15, 38)]:
        out.append(f'<ellipse cx="{x_off}" cy="300" rx="{radius}" ry="{radius-2}" fill="url(#plate-barra)"/>')
        out.append(f'<ellipse cx="{x_off}" cy="300" rx="{radius}" ry="{radius-2}" fill="none" stroke="#0a0d14" stroke-width="2"/>')
        out.append(f'<ellipse cx="{x_off}" cy="300" rx="{radius-15}" ry="{radius-17}" fill="none" stroke="#0a0d14" stroke-width="1" opacity="0.5"/>')
        out.append(f'<ellipse cx="{x_off-8}" cy="290" rx="8" ry="10" fill="#5a6070" opacity="0.3"/>')
    # Anilhas direita
    for x_off, radius in [(725, 50), (760, 45), (785, 38)]:
        out.append(f'<ellipse cx="{x_off}" cy="300" rx="{radius}" ry="{radius-2}" fill="url(#plate-barra)"/>')
        out.append(f'<ellipse cx="{x_off}" cy="300" rx="{radius}" ry="{radius-2}" fill="none" stroke="#0a0d14" stroke-width="2"/>')
        out.append(f'<ellipse cx="{x_off}" cy="300" rx="{radius-15}" ry="{radius-17}" fill="none" stroke="#0a0d14" stroke-width="1" opacity="0.5"/>')
        out.append(f'<ellipse cx="{x_off-8}" cy="290" rx="8" ry="10" fill="#5a6070" opacity="0.3"/>')
    out.append('<rect x="105" y="280" width="14" height="40" rx="2" fill="#0a0d14"/>')
    out.append('<rect x="105" y="285" width="14" height="3" fill="#5dffd1" opacity="0.6"/>')
    out.append('<rect x="681" y="280" width="14" height="40" rx="2" fill="#0a0d14"/>')
    out.append('<rect x="681" y="285" width="14" height="3" fill="#5dffd1" opacity="0.6"/>')
    out.append(svg_footer("Barra Olimpica"))
    return "\n".join(out)


def svg_bodyweight() -> str:
    s = "peso_corporal"
    out = [svg_header(s), shadow(280)]
    # Tapete
    out.append('''
<rect x="80" y="460" width="640" height="40" rx="6" fill="#1a2236"/>
<rect x="80" y="460" width="640" height="6" rx="3" fill="#2a3450"/>
<rect x="80" y="460" width="640" height="40" rx="6" fill="none" stroke="#0a0d14" stroke-width="1"/>
<text x="400" y="485" text-anchor="middle" font-family="Arial" font-size="10" fill="#5dffd1" opacity="0.5" letter-spacing="2">GYMTRACKER</text>
''')
    # Silhueta em flexao
    out.append('''
<g transform="translate(400, 320)" opacity="0.92">
  <circle cx="-160" cy="0" r="22" fill="url(#metal-peso_corporal)"/>
  <rect x="-152" y="20" width="8" height="10" fill="url(#metal-peso_corporal)"/>
  <path d="M -145 30 L 80 30 L 90 45 L -135 45 Z" fill="url(#metal-peso_corporal)"/>
  <rect x="-145" y="20" width="14" height="90" fill="url(#metal-peso_corporal)" rx="3"/>
  <rect x="-145" y="105" width="14" height="30" fill="url(#metal-peso_corporal)" rx="2"/>
  <ellipse cx="-138" cy="140" rx="14" ry="8" fill="url(#metal-peso_corporal)"/>
  <path d="M 80 35 L 200 50 L 195 60 L 75 45 Z" fill="url(#metal-peso_corporal)"/>
  <ellipse cx="210" cy="55" rx="15" ry="8" fill="url(#metal-peso_corporal)"/>
  <ellipse cx="-138" cy="70" rx="10" ry="18" fill="#5dffd1" opacity="0.2"/>
</g>
<g transform="translate(680, 180)" opacity="0.7">
  <circle r="40" fill="none" stroke="#5dffd1" stroke-width="2" stroke-opacity="0.4"/>
  <text y="14" text-anchor="middle" font-family="Arial" font-size="44" fill="#5dffd1">&#9889;</text>
</g>
''')
    out.append(svg_footer("Peso Corporal"))
    return "\n".join(out)


def svg_machine_plateloaded() -> str:
    s = "maquina_especifica"
    out = [svg_header(s), shadow(280)]
    out.append('''
<rect x="180" y="430" width="440" height="40" rx="4" fill="url(#metal-maquina_especifica)"/>
<rect x="180" y="430" width="440" height="6" fill="#c8d0e0" opacity="0.4" rx="3"/>
<rect x="180" y="466" width="440" height="4" fill="#0a0d14"/>
<rect x="190" y="470" width="50" height="20" rx="2" fill="#0a0d14"/>
<rect x="560" y="470" width="50" height="20" rx="2" fill="#0a0d14"/>
<rect x="200" y="200" width="32" height="230" fill="url(#metal-maquina_especifica)"/>
<rect x="200" y="200" width="6" height="230" fill="#c8d0e0" opacity="0.3"/>
<rect x="568" y="200" width="32" height="230" fill="url(#metal-maquina_especifica)"/>
<rect x="568" y="200" width="6" height="230" fill="#c8d0e0" opacity="0.3"/>
<rect x="200" y="180" width="400" height="20" rx="2" fill="url(#metal-maquina_especifica)"/>
<rect x="200" y="180" width="400" height="3" fill="#c8d0e0" opacity="0.4"/>
<rect x="350" y="350" width="100" height="60" rx="6" fill="url(#pad-maquina_especifica)"/>
<rect x="350" y="350" width="100" height="6" rx="3" fill="#5dffd1" opacity="0.3"/>
<rect x="450" y="280" width="30" height="80" rx="4" fill="url(#pad-maquina_especifica)"/>
<rect x="300" y="280" width="20" height="100" fill="url(#metal-h-maquina_especifica)" rx="3"/>
<rect x="270" y="270" width="80" height="14" rx="7" fill="url(#metal-h-maquina_especifica)"/>
<rect x="270" y="270" width="80" height="3" rx="2" fill="#c8d0e0" opacity="0.5"/>
<rect x="232" y="320" width="6" height="80" fill="url(#metal-maquina_especifica)"/>
<ellipse cx="220" cy="360" rx="35" ry="45" fill="url(#plate-maquina_especifica)"/>
<ellipse cx="220" cy="360" rx="35" ry="45" fill="none" stroke="#0a0d14" stroke-width="2"/>
<ellipse cx="220" cy="360" rx="22" ry="30" fill="none" stroke="#0a0d14" stroke-width="1" opacity="0.5"/>
<ellipse cx="212" cy="345" rx="8" ry="12" fill="#5a6070" opacity="0.4"/>
<rect x="562" y="320" width="6" height="80" fill="url(#metal-maquina_especifica)"/>
<ellipse cx="580" cy="360" rx="35" ry="45" fill="url(#plate-maquina_especifica)"/>
<ellipse cx="580" cy="360" rx="35" ry="45" fill="none" stroke="#0a0d14" stroke-width="2"/>
<ellipse cx="580" cy="360" rx="22" ry="30" fill="none" stroke="#0a0d14" stroke-width="1" opacity="0.5"/>
<ellipse cx="572" cy="345" rx="8" ry="12" fill="#5a6070" opacity="0.4"/>
<circle cx="400" cy="190" r="14" fill="url(#metal-maquina_especifica)"/>
<circle cx="400" cy="190" r="5" fill="#0a0d14"/>
''')
    out.append(svg_footer("Maquina Plate-Loaded"))
    return "\n".join(out)


def svg_pulley() -> str:
    s = "polia"
    out = [svg_header(s), shadow(180)]
    out.append('''
<rect x="320" y="450" width="160" height="30" rx="3" fill="url(#metal-polia)"/>
<rect x="320" y="450" width="160" height="4" fill="#c8d0e0" opacity="0.4"/>
<rect x="320" y="476" width="160" height="4" fill="#0a0d14"/>
<rect x="380" y="80" width="40" height="370" fill="url(#metal-polia)"/>
<rect x="380" y="80" width="6" height="370" fill="#c8d0e0" opacity="0.4"/>
<rect x="414" y="80" width="6" height="370" fill="#0a0d14" opacity="0.5"/>
<rect x="365" y="70" width="70" height="14" rx="2" fill="url(#metal-polia)"/>
<rect x="365" y="70" width="70" height="3" fill="#5dffd1" opacity="0.3"/>
<g fill="#0a0d14">
''')
    for i in range(15):
        y = 120 + i * 20
        out.append(f'<circle cx="400" cy="{y}" r="2"/>')
    out.append('</g>')
    out.append('''
<rect x="418" y="220" width="100" height="20" rx="3" fill="url(#metal-polia)"/>
<rect x="418" y="220" width="100" height="3" fill="#c8d0e0" opacity="0.5"/>
<circle cx="525" cy="230" r="22" fill="url(#metal-polia)"/>
<circle cx="525" cy="230" r="22" fill="none" stroke="#0a0d14" stroke-width="2"/>
<circle cx="525" cy="230" r="10" fill="#0a0d14"/>
<circle cx="525" cy="230" r="3" fill="#5dffd1"/>
<path d="M 525 252 Q 525 350 500 400" stroke="#0a0d14" stroke-width="3" fill="none" opacity="0.7"/>
<g transform="translate(500, 405)">
  <rect x="-22" y="-3" width="44" height="10" rx="5" fill="url(#metal-h-polia)"/>
  <rect x="-18" y="7" width="36" height="3" rx="1" fill="#0a0d14"/>
</g>
<g transform="translate(440, 230)">
''')
    for i in range(8):
        y = -i * 6
        w = 30 - i * 1
        out.append(f'<rect x="{-w//2}" y="{y}" width="{w}" height="5" fill="url(#metal-polia)"/>')
    out.append('</g>')
    out.append(svg_footer("Polia"))
    return "\n".join(out)


def svg_smith() -> str:
    s = "smith"
    out = [svg_header(s), shadow(320)]
    out.append('''
<rect x="120" y="440" width="50" height="50" rx="3" fill="url(#metal-smith)"/>
<rect x="630" y="440" width="50" height="50" rx="3" fill="url(#metal-smith)"/>
<rect x="125" y="60" width="40" height="380" fill="url(#metal-smith)"/>
<rect x="125" y="60" width="6" height="380" fill="#c8d0e0" opacity="0.4"/>
<rect x="635" y="60" width="40" height="380" fill="url(#metal-smith)"/>
<rect x="635" y="60" width="6" height="380" fill="#c8d0e0" opacity="0.4"/>
''')
    for side_x in [145, 655]:
        for i in range(20):
            y = 90 + i * 18
            out.append(f'<circle cx="{side_x}" cy="{y}" r="2.5" fill="#0a0d14"/>')
    out.append(f'<rect x="160" y="296" width="480" height="14" rx="2" fill="url(#metal-h-{s})"/>')
    out.append(f'<rect x="160" y="296" width="480" height="3" fill="#c8d0e0" opacity="0.5"/>')
    for i in range(200, 600, 5):
        out.append(f'<rect x="{i}" y="296" width="2" height="14" fill="#0a0d14" opacity="0.5"/>')
    out.append('''
<rect x="115" y="285" width="60" height="36" rx="3" fill="#0a0d14"/>
<rect x="115" y="285" width="60" height="4" fill="#5dffd1" opacity="0.5"/>
<rect x="625" y="285" width="60" height="36" rx="3" fill="#0a0d14"/>
<rect x="625" y="285" width="60" height="4" fill="#5dffd1" opacity="0.5"/>
''')
    for x in [105, 75, 55]:
        out.append(f'<ellipse cx="{x}" cy="303" rx="20" ry="35" fill="url(#plate-smith)" stroke="#0a0d14" stroke-width="1.5"/>')
    for x in [695, 725, 745]:
        out.append(f'<ellipse cx="{x}" cy="303" rx="20" ry="35" fill="url(#plate-smith)" stroke="#0a0d14" stroke-width="1.5"/>')
    out.append('''
<rect x="320" y="395" width="160" height="40" rx="5" fill="url(#pad-smith)"/>
<rect x="320" y="395" width="160" height="5" fill="#5dffd1" opacity="0.3"/>
<rect x="330" y="430" width="140" height="8" fill="url(#metal-smith)"/>
<rect x="335" y="438" width="6" height="35" fill="url(#metal-smith)"/>
<rect x="459" y="438" width="6" height="35" fill="url(#metal-smith)"/>
''')
    out.append(svg_footer("Smith Machine"))
    return "\n".join(out)


def svg_legpress() -> str:
    s = "legpress"
    out = [svg_header(s), shadow(320)]
    out.append('''
<path d="M 100 200 L 700 200 L 730 360 L 70 360 Z" fill="url(#metal-legpress)"/>
<path d="M 100 200 L 700 200 L 720 220 L 80 220 Z" fill="#c8d0e0" opacity="0.3"/>
<rect x="120" y="180" width="560" height="40" rx="6" fill="url(#pad-legpress)"/>
<rect x="120" y="180" width="560" height="6" fill="#5dffd1" opacity="0.3"/>
<rect x="80" y="200" width="14" height="200" fill="url(#metal-legpress)"/>
<rect x="706" y="200" width="14" height="200" fill="url(#metal-legpress)"/>
<rect x="120" y="440" width="560" height="40" rx="4" fill="url(#metal-legpress)"/>
<rect x="120" y="440" width="560" height="6" fill="#c8d0e0" opacity="0.3"/>
<rect x="120" y="476" width="560" height="6" fill="#0a0d14"/>
<rect x="130" y="482" width="50" height="18" fill="#0a0d14" rx="2"/>
<rect x="620" y="482" width="50" height="18" fill="#0a0d14" rx="2"/>
<rect x="120" y="400" width="200" height="50" rx="5" fill="url(#pad-legpress)"/>
<rect x="120" y="400" width="200" height="5" fill="#5dffd1" opacity="0.3"/>
<path d="M 120 400 L 120 320 L 160 320 L 160 400 Z" fill="url(#pad-legpress)"/>
<rect x="120" y="320" width="40" height="6" fill="#5dffd1" opacity="0.3"/>
<rect x="320" y="220" width="8" height="100" fill="url(#metal-legpress)"/>
<rect x="472" y="220" width="8" height="100" fill="url(#metal-legpress)"/>
''')
    for i, y in enumerate([240, 252, 264, 276, 288, 300]):
        r = 28 - i * 1
        out.append(f'<ellipse cx="290" cy="{y}" rx="{r}" ry="{r-2}" fill="url(#plate-legpress)" stroke="#0a0d14" stroke-width="1.5"/>')
    for i, y in enumerate([240, 252, 264, 276, 288, 300]):
        r = 28 - i * 1
        out.append(f'<ellipse cx="510" cy="{y}" rx="{r}" ry="{r-2}" fill="url(#plate-legpress)" stroke="#0a0d14" stroke-width="1.5"/>')
    out.append(svg_footer("Leg Press 45"))
    return "\n".join(out)


def svg_machine_pin() -> str:
    s = "maquina"
    out = [svg_header(s), shadow(280)]
    out.append('''
<rect x="200" y="420" width="400" height="50" rx="4" fill="url(#metal-maquina)"/>
<rect x="200" y="420" width="400" height="6" fill="#c8d0e0" opacity="0.3"/>
<rect x="200" y="466" width="400" height="4" fill="#0a0d14"/>
<rect x="220" y="100" width="120" height="320" fill="url(#metal-maquina)"/>
<rect x="220" y="100" width="120" height="6" fill="#c8d0e0" opacity="0.3"/>
''')
    for i in range(10):
        y = 140 + i * 26
        out.append(f'<rect x="225" y="{y}" width="110" height="22" rx="2" fill="url(#pad-maquina)" stroke="#0a0d14" stroke-width="1"/>')
        if i % 2 == 0:
            out.append(f'<rect x="225" y="{y}" width="110" height="3" fill="#5dffd1" opacity="0.4"/>')
        weight = (10 - i) * 5
        out.append(f'<text x="280" y="{y+15}" font-family="Arial" font-size="10" font-weight="bold" fill="#5dffd1" opacity="0.6">{weight}kg</text>')
    out.append('''
<circle cx="335" cy="270" r="5" fill="#5dffd1"/>
<line x1="335" y1="270" x2="360" y2="270" stroke="#5dffd1" stroke-width="2"/>
<path d="M 280 140 Q 400 180 470 280" stroke="#0a0d14" stroke-width="3" fill="none"/>
<path d="M 280 140 Q 400 180 470 280" stroke="#3a4050" stroke-width="1" fill="none"/>
<circle cx="470" cy="280" r="18" fill="url(#metal-maquina)"/>
<circle cx="470" cy="280" r="6" fill="#0a0d14"/>
<rect x="420" y="370" width="100" height="50" rx="5" fill="url(#pad-maquina)"/>
<rect x="420" y="370" width="100" height="5" fill="#5dffd1" opacity="0.3"/>
<rect x="500" y="290" width="20" height="100" rx="3" fill="url(#pad-maquina)"/>
<rect x="500" y="290" width="20" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="455" y="320" width="50" height="10" rx="5" fill="url(#metal-h-maquina)"/>
''')
    out.append(svg_footer("Maquina Selectorized"))
    return "\n".join(out)


def svg_crossover() -> str:
    s = "cross"
    out = [svg_header(s), shadow(350)]
    out.append('''
<rect x="80" y="60" width="36" height="400" fill="url(#metal-cross)"/>
<rect x="80" y="60" width="6" height="400" fill="#c8d0e0" opacity="0.3"/>
<rect x="110" y="60" width="6" height="400" fill="#0a0d14" opacity="0.5"/>
<rect x="70" y="50" width="56" height="14" rx="2" fill="url(#metal-cross)"/>
<rect x="70" y="50" width="56" height="3" fill="#5dffd1" opacity="0.4"/>
<rect x="80" y="460" width="36" height="30" fill="url(#metal-cross)"/>
<rect x="684" y="60" width="36" height="400" fill="url(#metal-cross)"/>
<rect x="684" y="60" width="6" height="400" fill="#c8d0e0" opacity="0.3"/>
<rect x="714" y="60" width="6" height="400" fill="#0a0d14" opacity="0.5"/>
<rect x="674" y="50" width="56" height="14" rx="2" fill="url(#metal-cross)"/>
<rect x="674" y="50" width="56" height="3" fill="#5dffd1" opacity="0.4"/>
<rect x="684" y="460" width="36" height="30" fill="url(#metal-cross)"/>
<rect x="80" y="60" width="640" height="14" fill="url(#metal-h-cross)"/>
<rect x="80" y="60" width="640" height="3" fill="#5dffd1" opacity="0.3"/>
''')
    for y in [200, 320]:
        out.append(f'<circle cx="98" cy="{y}" r="14" fill="url(#metal-cross)"/><circle cx="98" cy="{y}" r="14" fill="none" stroke="#0a0d14" stroke-width="2"/><circle cx="98" cy="{y}" r="5" fill="#0a0d14"/>')
    for y in [200, 320]:
        out.append(f'<circle cx="702" cy="{y}" r="14" fill="url(#metal-cross)"/><circle cx="702" cy="{y}" r="14" fill="none" stroke="#0a0d14" stroke-width="2"/><circle cx="702" cy="{y}" r="5" fill="#0a0d14"/>')
    out.append('''
<path d="M 98 200 Q 300 280 500 380" stroke="#0a0d14" stroke-width="3" fill="none" opacity="0.7"/>
<path d="M 98 320 Q 300 280 500 200" stroke="#0a0d14" stroke-width="3" fill="none" opacity="0.7"/>
<path d="M 702 200 Q 500 280 300 380" stroke="#0a0d14" stroke-width="3" fill="none" opacity="0.7"/>
<path d="M 702 320 Q 500 280 300 200" stroke="#0a0d14" stroke-width="3" fill="none" opacity="0.7"/>
''')
    for x, y in [(300, 380), (500, 380), (300, 200), (500, 200)]:
        out.append(f'<g transform="translate({x}, {y})"><rect x="-18" y="-4" width="36" height="8" rx="4" fill="url(#metal-h-cross)"/><rect x="-12" y="4" width="24" height="2" fill="#0a0d14"/></g>')
    out.append(svg_footer("Cable Cross"))
    return "\n".join(out)


def svg_hack() -> str:
    s = "hack"
    out = [svg_header(s), shadow(260)]
    out.append('''
<rect x="180" y="420" width="440" height="50" rx="4" fill="url(#metal-hack)"/>
<rect x="180" y="420" width="440" height="6" fill="#c8d0e0" opacity="0.3"/>
<rect x="180" y="466" width="440" height="4" fill="#0a0d14"/>
<rect x="190" y="470" width="50" height="20" rx="2" fill="#0a0d14"/>
<rect x="560" y="470" width="50" height="20" rx="2" fill="#0a0d14"/>
<rect x="200" y="120" width="32" height="300" fill="url(#metal-hack)"/>
<rect x="200" y="120" width="6" height="300" fill="#c8d0e0" opacity="0.3"/>
<rect x="568" y="120" width="32" height="300" fill="url(#metal-hack)"/>
<rect x="568" y="120" width="6" height="300" fill="#c8d0e0" opacity="0.3"/>
<rect x="200" y="100" width="400" height="20" rx="2" fill="url(#metal-hack)"/>
<rect x="200" y="100" width="400" height="3" fill="#5dffd1" opacity="0.3"/>
<rect x="280" y="160" width="240" height="100" rx="10" fill="url(#pad-hack)"/>
<rect x="280" y="160" width="240" height="6" fill="#5dffd1" opacity="0.3"/>
<rect x="320" y="120" width="160" height="40" rx="8" fill="url(#pad-hack)"/>
<rect x="320" y="120" width="160" height="5" fill="#5dffd1" opacity="0.3"/>
<rect x="232" y="280" width="6" height="100" fill="url(#metal-hack)"/>
<rect x="562" y="280" width="6" height="100" fill="url(#metal-hack)"/>
''')
    for i, y in enumerate([300, 312, 324, 336, 348, 360]):
        r = 26 - i * 1
        out.append(f'<ellipse cx="220" cy="{y}" rx="{r}" ry="{r-2}" fill="url(#plate-hack)" stroke="#0a0d14" stroke-width="1.5"/>')
    for i, y in enumerate([300, 312, 324, 336, 348, 360]):
        r = 26 - i * 1
        out.append(f'<ellipse cx="580" cy="{y}" rx="{r}" ry="{r-2}" fill="url(#plate-hack)" stroke="#0a0d14" stroke-width="1.5"/>')
    out.append(svg_footer("Hack Squat"))
    return "\n".join(out)


def svg_cadeira_extensora() -> str:
    s = "cadeira_extensora"
    out = [svg_header(s), shadow(220)]
    out.append('''
<rect x="200" y="420" width="400" height="50" rx="4" fill="url(#metal-cadeira_extensora)"/>
<rect x="200" y="420" width="400" height="6" fill="#c8d0e0" opacity="0.3"/>
<rect x="200" y="466" width="400" height="4" fill="#0a0d14"/>
<rect x="210" y="470" width="40" height="20" rx="2" fill="#0a0d14"/>
<rect x="550" y="470" width="40" height="20" rx="2" fill="#0a0d14"/>
<rect x="320" y="280" width="160" height="150" rx="8" fill="url(#pad-cadeira_extensora)"/>
<rect x="320" y="280" width="160" height="6" fill="#5dffd1" opacity="0.3"/>
<rect x="330" y="290" width="140" height="20" fill="url(#pad-cadeira_extensora)"/>
<rect x="330" y="290" width="140" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="220" y="380" width="40" height="40" fill="url(#pad-cadeira_extensora)"/>
<rect x="220" y="380" width="40" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="540" y="380" width="40" height="40" fill="url(#pad-cadeira_extensora)"/>
<rect x="540" y="380" width="40" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="260" y="160" width="20" height="120" fill="url(#metal-cadeira_extensora)"/>
<rect x="520" y="160" width="20" height="120" fill="url(#metal-cadeira_extensora)"/>
<rect x="220" y="160" width="100" height="40" rx="8" fill="url(#pad-cadeira_extensora)"/>
<rect x="220" y="160" width="100" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="480" y="160" width="100" height="40" rx="8" fill="url(#pad-cadeira_extensora)"/>
<rect x="480" y="160" width="100" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="280" y="150" width="240" height="14" rx="3" fill="url(#metal-h-cadeira_extensora)"/>
<rect x="280" y="150" width="240" height="3" fill="#c8d0e0" opacity="0.5"/>
<circle cx="400" cy="120" r="14" fill="url(#metal-cadeira_extensora)"/>
<circle cx="400" cy="120" r="5" fill="#0a0d14"/>
''')
    out.append(svg_footer("Cadeira Extensora"))
    return "\n".join(out)


def svg_cadeira_flexora() -> str:
    s = "cadeira_flexora"
    out = [svg_header(s), shadow(220)]
    out.append('''
<rect x="200" y="420" width="400" height="50" rx="4" fill="url(#metal-cadeira_flexora)"/>
<rect x="200" y="420" width="400" height="6" fill="#c8d0e0" opacity="0.3"/>
<rect x="200" y="466" width="400" height="4" fill="#0a0d14"/>
<rect x="210" y="470" width="40" height="20" rx="2" fill="#0a0d14"/>
<rect x="550" y="470" width="40" height="20" rx="2" fill="#0a0d14"/>
<rect x="300" y="280" width="200" height="150" rx="8" fill="url(#pad-cadeira_flexora)"/>
<rect x="300" y="280" width="200" height="6" fill="#5dffd1" opacity="0.3"/>
<rect x="310" y="290" width="180" height="20" fill="url(#pad-cadeira_flexora)"/>
<rect x="310" y="290" width="180" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="220" y="220" width="60" height="60" rx="8" fill="url(#pad-cadeira_flexora)"/>
<rect x="220" y="220" width="60" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="320" y="350" width="20" height="80" fill="url(#metal-cadeira_flexora)"/>
<circle cx="330" cy="430" r="20" fill="url(#metal-cadeira_flexora)"/>
<circle cx="330" cy="430" r="8" fill="#0a0d14"/>
<rect x="380" y="180" width="20" height="100" fill="url(#metal-cadeira_flexora)"/>
<rect x="380" y="170" width="40" height="14" rx="3" fill="url(#metal-h-cadeira_flexora)"/>
<rect x="360" y="184" width="60" height="20" rx="3" fill="url(#pad-cadeira_flexora)"/>
<rect x="360" y="184" width="60" height="3" fill="#5dffd1" opacity="0.3"/>
<rect x="450" y="220" width="60" height="60" rx="8" fill="url(#pad-cadeira_flexora)"/>
<rect x="450" y="220" width="60" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="220" y="200" width="280" height="10" fill="url(#metal-h-cadeira_flexora)"/>
''')
    out.append(svg_footer("Cadeira Flexora"))
    return "\n".join(out)


def svg_mesa_flexora() -> str:
    s = "mesa_flexora"
    out = [svg_header(s), shadow(260)]
    out.append('''
<rect x="160" y="420" width="480" height="50" rx="4" fill="url(#metal-mesa_flexora)"/>
<rect x="160" y="420" width="480" height="6" fill="#c8d0e0" opacity="0.3"/>
<rect x="160" y="466" width="480" height="4" fill="#0a0d14"/>
<rect x="170" y="470" width="50" height="20" rx="2" fill="#0a0d14"/>
<rect x="580" y="470" width="50" height="20" rx="2" fill="#0a0d14"/>
<rect x="220" y="280" width="360" height="150" rx="8" fill="url(#pad-mesa_flexora)"/>
<rect x="220" y="280" width="360" height="6" fill="#5dffd1" opacity="0.3"/>
<rect x="540" y="200" width="60" height="100" rx="6" fill="url(#pad-mesa_flexora)"/>
<rect x="540" y="200" width="60" height="4" fill="#5dffd1" opacity="0.3"/>
<circle cx="500" cy="200" r="20" fill="url(#metal-mesa_flexora)"/>
<circle cx="500" cy="200" r="6" fill="#0a0d14"/>
<rect x="220" y="180" width="100" height="100" rx="8" fill="url(#pad-mesa_flexora)"/>
<rect x="220" y="180" width="100" height="4" fill="#5dffd1" opacity="0.3"/>
<rect x="220" y="260" width="100" height="20" rx="3" fill="url(#metal-mesa_flexora)"/>
''')
    out.append(svg_footer("Mesa Flexora"))
    return "\n".join(out)


def svg_banco() -> str:
    s = "banco"
    out = [svg_header(s), shadow(220)]
    out.append('''
<rect x="280" y="240" width="240" height="50" rx="6" fill="url(#pad-banco)"/>
<rect x="280" y="240" width="240" height="5" fill="#5dffd1" opacity="0.3"/>
<rect x="290" y="250" width="220" height="3" fill="#5dffd1" opacity="0.2"/>
<rect x="320" y="290" width="160" height="10" fill="url(#metal-h-banco)"/>
<rect x="320" y="290" width="160" height="3" fill="#c8d0e0" opacity="0.5"/>
<rect x="325" y="300" width="10" height="120" fill="url(#metal-banco)"/>
<rect x="465" y="300" width="10" height="120" fill="url(#metal-banco)"/>
<rect x="325" y="415" width="10" height="6" fill="url(#metal-banco)"/>
<rect x="465" y="415" width="10" height="6" fill="url(#metal-banco)"/>
<rect x="320" y="420" width="20" height="20" fill="#0a0d14" rx="2"/>
<rect x="460" y="420" width="20" height="20" fill="#0a0d14" rx="2"/>
<rect x="240" y="280" width="50" height="14" rx="7" fill="url(#metal-banco)"/>
<rect x="240" y="280" width="50" height="3" fill="#c8d0e0" opacity="0.5"/>
<rect x="260" y="280" width="6" height="100" fill="url(#metal-banco)"/>
''')
    out.append(svg_footer("Banco"))
    return "\n".join(out)


# =========================================================================
# Mapa e execucao
# =========================================================================

EQUIPAMENTOS = [
    ("Halteres", "halteres", svg_dumbbell),
    ("Barra", "barra", svg_barbell),
    ("Peso corporal", "peso_corporal", svg_bodyweight),
    ("Máquina específica", "maquina_especifica", svg_machine_plateloaded),
    ("Polia", "polia", svg_pulley),
    ("Smith", "smith", svg_smith),
    ("Leg Press", "legpress", svg_legpress),
    ("Máquina", "maquina", svg_machine_pin),
    ("Cross", "cross", svg_crossover),
    ("Hack", "hack", svg_hack),
    ("Cadeira extensora", "cadeira_extensora", svg_cadeira_extensora),
    ("Cadeira flexora", "cadeira_flexora", svg_cadeira_flexora),
    ("Mesa flexora", "mesa_flexora", svg_mesa_flexora),
    ("Banco", "banco", svg_banco),
]


def main():
    print(f"Destino: {out_dir}\n")
    for label, slug, fn in EQUIPAMENTOS:
        out_path = os.path.join(out_dir, f"{slug}.svg")
        try:
            content = fn()
            with open(out_path, "w", encoding="utf-8") as f:
                f.write(content)
            size = os.path.getsize(out_path)
            print(f"  OK  {label:20s}  ->  {slug}.svg  ({size:,} bytes)")
        except Exception as e:
            print(f"  ERRO {label}: {e}")
            import traceback
            traceback.print_exc()
    print(f"\nTotal de SVGs gerados: {len(EQUIPAMENTOS)}")


if __name__ == "__main__":
    main()
