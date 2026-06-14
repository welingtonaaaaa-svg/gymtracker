"""
Gerador de SVGs para os 130+ exercícios do GymTracker.
Cria um SVG ilustrativo único para cada exercício.
"""
import re
import os

path = r"C:\Users\welin\OneDrive\Área de Trabalho\App Academia\js\exercises.js"
out_dir = r"C:\Users\welin\OneDrive\Área de Trabalho\App Academia\assets\exercises"
os.makedirs(out_dir, exist_ok=True)

with open(path, "r", encoding="utf-8") as f:
    content = f.read()

# Extrai blocos de exercícios: cada um tem id, nome, grupo, equipamento
# Encontra os objetos { ... } de EXERCISES
pattern = re.compile(
    r"\{\s*id:\s*'([^']+)',\s*"
    r"nome:\s*'([^']+)',\s*"
    r"grupo:\s*'([^']+)',\s*"
    r"equipamento:\s*'([^']+)',\s*"
    r"descricao:\s*'([^']+)',\s*"
    r"erros:\s*'([^']+)',\s*"
    r"dicas:\s*'([^']+)',\s*"
    r"imagem:\s*'([^']+)',\s*"
    r"video:.*?,\s*"
    r"nivel:\s*'([^']+)'",
    re.DOTALL
)

exercises = pattern.findall(content)
print(f"Encontrados {len(exercises)} exercícios")

# Cores por grupo muscular
GRUPO_CORES = {
    "Peito": "#5dffd1",
    "Costas": "#7c83ff",
    "Ombros": "#ffb547",
    "Bíceps": "#ff6b9d",
    "Tríceps": "#ff8a65",
    "Antebraço": "#a1887f",
    "Pernas": "#4dd0e1",
    "Glúteos": "#f06292",
    "Panturrilha": "#9575cd",
    "Abdômen": "#7cffb2",
    "Mobilidade": "#90a4ae",
    "Cardio": "#ef5350"
}

# Ícones por equipamento (genéricos)
def svg_exercicio(ex):
    ex_id, nome, grupo, equipamento, desc, erros, dicas, img, nivel = ex
    cor_principal = GRUPO_CORES.get(grupo, "#5dffd1")
    cor_secundaria = "#1a1f2e"
    cor_fundo = "#0f1419"

    # Pega nome curto (até 2 linhas)
    parts = nome.split(" com ")
    titulo = parts[0]
    if len(parts) > 1:
        subtitulo = "com " + parts[1]
    else:
        subtitulo = ""

    # Gera um pictograma baseado no equipamento
    eq_svg = equipamento_icon(equipamento, cor_principal)

    # Cria SVG
    svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">
  <defs>
    <linearGradient id="bg-{ex_id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1a1f2e"/>
      <stop offset="100%" stop-color="#0f1419"/>
    </linearGradient>
    <linearGradient id="g-{ex_id}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="{cor_principal}" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="{cor_principal}" stop-opacity="0.5"/>
    </linearGradient>
  </defs>

  <!-- Fundo -->
  <rect width="400" height="300" fill="url(#bg-{ex_id})"/>

  <!-- Grade sutil -->
  <g opacity="0.05" stroke="{cor_principal}" stroke-width="1">
    <line x1="0" y1="60" x2="400" y2="60"/>
    <line x1="0" y1="120" x2="400" y2="120"/>
    <line x1="0" y1="180" x2="400" y2="180"/>
    <line x1="0" y1="240" x2="400" y2="240"/>
    <line x1="80" y1="0" x2="80" y2="300"/>
    <line x1="160" y1="0" x2="160" y2="300"/>
    <line x1="240" y1="0" x2="240" y2="300"/>
    <line x1="320" y1="0" x2="320" y2="300"/>
  </g>

  <!-- Pictograma do equipamento -->
  <g transform="translate(200, 130)">
    <circle r="80" fill="{cor_principal}" fill-opacity="0.08" stroke="{cor_principal}" stroke-width="2" stroke-opacity="0.3"/>
    {eq_svg}
  </g>

  <!-- Título -->
  <g transform="translate(20, 260)">
    <text x="0" y="0" font-family="Arial, sans-serif" font-size="16" font-weight="bold" fill="{cor_principal}">{escape(titulo[:24])}</text>
    {f'<text x="0" y="20" font-family="Arial, sans-serif" font-size="12" fill="#8a92a6">{escape(subtitulo[:30])}</text>' if subtitulo else ''}
  </g>

  <!-- Tag do grupo -->
  <g transform="translate(280, 20)">
    <rect x="0" y="0" width="100" height="22" rx="11" fill="{cor_principal}" fill-opacity="0.2"/>
    <text x="50" y="15" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="bold" fill="{cor_principal}">{escape(grupo.upper())}</text>
  </g>
</svg>'''
    return svg

def escape(s):
    return (s.replace("&", "&amp;")
             .replace("<", "&lt;")
             .replace(">", "&gt;")
             .replace("'", "&apos;")
             .replace('"', "&quot;"))

def equipamento_icon(eq, cor):
    """Retorna o pictograma do equipamento."""
    eq = eq.strip()

    # Mapeia cada equipamento para um pictograma
    icons = {
        # Barra
        "Barra": '''<g>
  <rect x="-60" y="-3" width="120" height="6" fill="#8a92a6"/>
  <rect x="-70" y="-10" width="12" height="20" rx="2" fill="#8a92a6"/>
  <rect x="58" y="-10" width="12" height="20" rx="2" fill="#8a92a6"/>
  <rect x="-65" y="-15" width="6" height="30" rx="1" fill="''' + cor + '''"/>
  <rect x="59" y="-15" width="6" height="30" rx="1" fill="''' + cor + '''"/>
  <line x1="0" y1="-15" x2="0" y2="15" stroke="''' + cor + '''" stroke-width="2" stroke-dasharray="3 2"/>
</g>''',

        # Halteres
        "Halteres": '''<g>
  <rect x="-50" y="-3" width="100" height="6" fill="#8a92a6"/>
  <rect x="-65" y="-12" width="15" height="24" rx="2" fill="#8a92a6"/>
  <rect x="50" y="-12" width="15" height="24" rx="2" fill="#8a92a6"/>
  <rect x="-58" y="-18" width="4" height="36" rx="1" fill="''' + cor + '''"/>
  <rect x="54" y="-18" width="4" height="36" rx="1" fill="''' + cor + '''"/>
</g>''',

        # Smith
        "Smith": '''<g>
  <rect x="-50" y="-3" width="100" height="6" fill="#8a92a6"/>
  <line x1="-65" y1="-50" x2="-65" y2="50" stroke="#8a92a6" stroke-width="3"/>
  <line x1="65" y1="-50" x2="65" y2="50" stroke="#8a92a6" stroke-width="3"/>
  <circle r="6" fill="''' + cor + '''"/>
  <circle cx="-65" cy="-50" r="3" fill="#8a92a6"/>
  <circle cx="65" cy="-50" r="3" fill="#8a92a6"/>
  <circle cx="-65" cy="50" r="3" fill="#8a92a6"/>
  <circle cx="65" cy="50" r="3" fill="#8a92a6"/>
</g>''',

        # Polia
        "Polia": '''<g>
  <circle r="25" fill="none" stroke="''' + cor + '''" stroke-width="3"/>
  <circle r="15" fill="''' + cor + '''" fill-opacity="0.3"/>
  <line x1="0" y1="25" x2="0" y2="50" stroke="''' + cor + '''" stroke-width="3"/>
  <rect x="-15" y="50" width="30" height="6" rx="2" fill="#8a92a6"/>
  <line x1="-25" y1="-30" x2="25" y2="-30" stroke="#8a92a6" stroke-width="2"/>
  <line x1="-25" y1="-30" x2="0" y2="-15" stroke="#8a92a6" stroke-width="2"/>
  <line x1="25" y1="-30" x2="0" y2="-15" stroke="#8a92a6" stroke-width="2"/>
</g>''',

        # Cross
        "Cross": '''<g>
  <rect x="-50" y="35" width="100" height="10" rx="3" fill="#8a92a6"/>
  <rect x="-50" y="-45" width="100" height="10" rx="3" fill="#8a92a6"/>
  <circle cx="-50" cy="40" r="10" fill="''' + cor + '''"/>
  <circle cx="50" cy="40" r="10" fill="''' + cor + '''"/>
  <circle cx="-50" cy="-40" r="10" fill="''' + cor + '''"/>
  <circle cx="50" cy="-40" r="10" fill="''' + cor + '''"/>
  <line x1="0" y1="-50" x2="0" y2="50" stroke="''' + cor + '''" stroke-width="2"/>
  <line x1="-50" y1="0" x2="50" y2="0" stroke="''' + cor + '''" stroke-width="2" stroke-dasharray="3 2"/>
</g>''',

        # Máquina
        "Máquina": '''<g>
  <rect x="-40" y="-30" width="80" height="60" rx="8" fill="#8a92a6"/>
  <rect x="-30" y="-20" width="60" height="8" rx="2" fill="''' + cor + '''"/>
  <rect x="-30" y="-5" width="60" height="8" rx="2" fill="''' + cor + '''" fill-opacity="0.6"/>
  <rect x="-30" y="10" width="60" height="8" rx="2" fill="''' + cor + '''" fill-opacity="0.4"/>
  <rect x="-15" y="30" width="30" height="20" fill="#8a92a6"/>
</g>''',

        # Leg Press
        "Leg Press": '''<g>
  <rect x="-50" y="20" width="100" height="10" rx="2" fill="#8a92a6"/>
  <line x1="0" y1="0" x2="40" y2="-30" stroke="#8a92a6" stroke-width="6" stroke-linecap="round"/>
  <line x1="0" y1="0" x2="-40" y2="-30" stroke="#8a92a6" stroke-width="6" stroke-linecap="round"/>
  <rect x="-30" y="-50" width="60" height="20" rx="3" fill="''' + cor + '''"/>
  <circle cx="-20" cy="20" r="6" fill="''' + cor + '''"/>
  <circle cx="20" cy="20" r="6" fill="''' + cor + '''"/>
</g>''',

        # Hack
        "Hack": '''<g>
  <line x1="-40" y1="-50" x2="-40" y2="50" stroke="#8a92a6" stroke-width="4"/>
  <line x1="40" y1="-50" x2="40" y2="50" stroke="#8a92a6" stroke-width="4"/>
  <rect x="-30" y="0" width="60" height="6" fill="''' + cor + '''"/>
  <rect x="-50" y="30" width="100" height="10" rx="2" fill="#8a92a6"/>
  <circle cx="-20" cy="-50" r="3" fill="''' + cor + '''"/>
  <circle cx="20" cy="-50" r="3" fill="''' + cor + '''"/>
</g>''',

        # Cadeira extensora
        "Cadeira extensora": '''<g>
  <rect x="-50" y="20" width="100" height="10" rx="3" fill="#8a92a6"/>
  <rect x="-15" y="-30" width="30" height="6" fill="''' + cor + '''"/>
  <rect x="-15" y="20" width="30" height="20" fill="#8a92a6"/>
  <circle cx="0" cy="-30" r="10" fill="''' + cor + '''"/>
  <line x1="0" y1="-20" x2="0" y2="0" stroke="''' + cor + '''" stroke-width="2"/>
</g>''',

        # Cadeira flexora
        "Cadeira flexora": '''<g>
  <rect x="-50" y="20" width="100" height="10" rx="3" fill="#8a92a6"/>
  <rect x="-15" y="-20" width="30" height="6" fill="''' + cor + '''"/>
  <rect x="-15" y="-40" width="30" height="6" fill="''' + cor + '''" fill-opacity="0.6"/>
  <circle cx="0" cy="0" r="8" fill="''' + cor + '''"/>
</g>''',

        # Mesa flexora
        "Mesa flexora": '''<g>
  <rect x="-50" y="0" width="100" height="10" rx="2" fill="#8a92a6"/>
  <rect x="-30" y="-20" width="60" height="10" fill="''' + cor + '''"/>
  <rect x="-10" y="-40" width="20" height="20" fill="''' + cor + '''"/>
  <rect x="-10" y="-50" width="20" height="6" fill="#8a92a6"/>
</g>''',

        # Banco
        "Banco": '''<g>
  <rect x="-50" y="-3" width="100" height="10" rx="2" fill="#8a92a6"/>
  <line x1="-40" y1="7" x2="-40" y2="40" stroke="#8a92a6" stroke-width="4"/>
  <line x1="40" y1="7" x2="40" y2="40" stroke="#8a92a6" stroke-width="4"/>
  <rect x="-50" y="-3" width="30" height="6" fill="''' + cor + '''"/>
  <circle cx="-40" cy="40" r="4" fill="''' + cor + '''"/>
  <circle cx="40" cy="40" r="4" fill="''' + cor + '''"/>
</g>''',

        # Máquina específica
        "Máquina específica": '''<g>
  <rect x="-40" y="-35" width="80" height="70" rx="10" fill="#8a92a6"/>
  <rect x="-30" y="-25" width="60" height="12" rx="2" fill="''' + cor + '''"/>
  <rect x="-30" y="-5" width="60" height="12" rx="2" fill="''' + cor + '''" fill-opacity="0.7"/>
  <rect x="-30" y="15" width="60" height="12" rx="2" fill="''' + cor + '''" fill-opacity="0.4"/>
  <rect x="-10" y="35" width="20" height="15" fill="#8a92a6"/>
</g>''',

        # Peso corporal
        "Peso corporal": '''<g>
  <circle cx="0" cy="-20" r="15" fill="''' + cor + '''"/>
  <line x1="0" y1="-5" x2="0" y2="30" stroke="''' + cor + '''" stroke-width="8" stroke-linecap="round"/>
  <line x1="0" y1="0" x2="-25" y2="20" stroke="''' + cor + '''" stroke-width="6" stroke-linecap="round"/>
  <line x1="0" y1="0" x2="25" y2="20" stroke="''' + cor + '''" stroke-width="6" stroke-linecap="round"/>
  <line x1="0" y1="30" x2="-15" y2="50" stroke="''' + cor + '''" stroke-width="6" stroke-linecap="round"/>
  <line x1="0" y1="30" x2="15" y2="50" stroke="''' + cor + '''" stroke-width="6" stroke-linecap="round"/>
  <circle cx="-25" cy="20" r="4" fill="''' + cor + '''"/>
  <circle cx="25" cy="20" r="4" fill="''' + cor + '''"/>
</g>''',
    }
    return icons.get(eq, '''<g>
  <circle r="40" fill="''' + cor + '''" fill-opacity="0.2" stroke="''' + cor + '''" stroke-width="3"/>
  <text y="8" text-anchor="middle" font-family="Arial" font-size="20" font-weight="bold" fill="''' + cor + '''">⚡</text>
</g>''')

# Gera todos os SVGs
gerados = 0
for ex in exercises:
    ex_id = ex[0]
    img_path = ex[7]  # 'assets/exercises/xxx.svg'
    fname = os.path.basename(img_path)
    full_path = os.path.join(out_dir, fname)
    svg_content = svg_exercicio(ex)
    with open(full_path, "w", encoding="utf-8") as f:
        f.write(svg_content)
    gerados += 1

print(f"\n✓ {gerados} SVGs gerados em {out_dir}")
print(f"Lista de arquivos: {len(os.listdir(out_dir))}")
