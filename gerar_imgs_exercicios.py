"""
Baixa fotos REAIS de exercícios de academia via Pexels API.
Substitui os SVGs genéricos por fotos de pessoas treinando.
"""
import os, re, json, urllib.request, urllib.parse, time, ssl

API_KEY = "ZlJRnvYa6O1aGq1yQltQRdTR8PZTFgzfRXPgzJGJsjFJy5f85NPDFsnc"

base = os.path.join(os.environ["USERPROFILE"], "OneDrive", u"Área de Trabalho", u"App Academia")
exercises_dir = os.path.join(base, "assets", "exercises")
exercises_js = os.path.join(base, "js", "exercises.js")

HEADERS = {"Authorization": API_KEY, "User-Agent": "Mozilla/5.0"}
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE

# Mapeamento: slug do SVG -> query de busca no Pexels
EXERCISE_SEARCH = {
    "ab_elevacao": "abdominal exercise gym",
    "ab_roda": "ab wheel rollouts gym",
    "abdominal": "sit ups abdominal exercise",
    "abducao_cabo": "cable hip abduction exercise",
    "abducao": "hip abduction machine gym",
    "adutora": "hip adduction machine gym",
    "agachamento_profundo": "deep squat stretch mobility",
    "agachamento_smith": "smith machine squat gym",
    "agachamento": "barbell squat gym",
    "alongamento_panturrilha": "calf stretch exercise",
    "arnold": "arnold press dumbbell shoulder",
    "avanco_caminhando": "walking lunges dumbbells",
    "avanco": "lunges exercise gym",
    "barra_fixa_assistida": "assisted pull up machine gym",
    "barra_fixa": "pull up bar exercise",
    "bike": "stationary bike gym cardio",
    "bulgaro": "bulgarian split squat dumbbell",
    "burpee": "burpee exercise crossfit",
    "canivete": "jackknife abs exercise",
    "cat_cow": "cat cow stretch yoga",
    "cavaleiro": "reverse lunge dumbbell exercise",
    "clean": "power clean barbell exercise",
    "coice_cabo": "cable kickback glute exercise",
    "corda": "jump rope exercise cardio",
    "crossover": "cable crossover chest exercise",
    "crucifixo_cabo": "cable fly chest exercise",
    "crucifixo_inclinado": "incline dumbbell fly chest",
    "crucifixo": "dumbbell fly chest exercise",
    "crunch_cabo": "cable crunch ab exercise",
    "desenvolvimento_halteres": "dumbbell shoulder press",
    "desenvolvimento_maquina": "shoulder press machine gym",
    "desenvolvimento": "barbell overhead press military",
    "elevacao_frontal": "front raise dumbbell exercise",
    "elevacao_lateral_polia": "cable lateral raise shoulder",
    "elevacao_lateral": "lateral raise dumbbell shoulder",
    "elevacao_pernas": "hanging leg raise abs",
    "elevacao_posterior": "reverse fly rear delt dumbbell",
    "eliptico": "elliptical machine gym cardio",
    "encolhimento_barra": "barbell shrug trap exercise",
    "encolhimento": "dumbbell shrug exercise",
    "esteira": "treadmill running gym cardio",
    "extensora": "leg extension machine gym",
    "face_pull": "face pull cable rope shoulder",
    "farmer": "farmer walk dumbbell carry",
    "flexao_declinada": "decline push up exercise",
    "flexao_diamante": "diamond push up tricep",
    "flexao_inclinada": "incline push up exercise",
    "flexao_pernas": "lying leg curl machine gym",
    "flexao": "push up exercise chest",
    "flexora": "seated leg curl machine gym",
    "front_squat": "front squat barbell exercise",
    "giro_torax": "thoracic rotation stretch",
    "gluteo_maquina": "glute kickback machine gym",
    "goblet": "goblet squat dumbbell exercise",
    "good_morning": "good morning barbell exercise",
    "hack": "hack squat machine gym",
    "hang_clean": "hang clean barbell exercise",
    "hipthrust_maquina": "hip thrust machine gym",
    "hipthrust": "barbell hip thrust glute",
    "legpress_horizontal": "horizontal leg press machine",
    "legpress": "leg press 45 degree machine",
    "mesa_flexora": "lying leg curl bench machine",
    "mountain_climber": "mountain climber exercise",
    "obliquo": "oblique crunch exercise",
    "panturrilha_halter": "dumbbell calf raise exercise",
    "panturrilha_legpress": "calf press leg press machine",
    "panturrilha_sentado": "seated calf raise machine",
    "panturrilha": "standing calf raise machine gym",
    "paralelas": "dips parallel bars chest tricep",
    "pistola": "pistol squat exercise single leg",
    "ponte_uni": "single leg glute bridge",
    "ponte": "glute bridge exercise floor",
    "prancha_lateral": "side plank exercise core",
    "prancha": "plank exercise core",
    "pullover": "dumbbell pullover chest back",
    "puxada_frontal": "lat pulldown cable machine",
    "puxada_supinada": "underhand lat pulldown",
    "puxada_triangulo": "close grip lat pulldown v bar",
    "remada_alta": "upright row barbell exercise",
    "remada_baixa": "seated cable row exercise",
    "remada_cavalinho": "t bar row back exercise",
    "remada_crucifixo": "reverse cable fly back",
    "remada_curvada": "bent over barbell row back",
    "remada_maquina": " seated row machine gym",
    "remada_unilateral": "one arm dumbbell row back",
    "remo": "rowing machine cardio gym",
    "rosca_alternada": "alternating dumbbell curl bicep",
    "rosca_cabo": "cable curl bicep exercise",
    "rosca_concentrada": "concentration curl dumbbell bicep",
    "rosca_direta": "barbell curl bicep exercise",
    "rosca_inclinada": "incline dumbbell curl bicep",
    "rosca_martelo": "hammer curl dumbbell bicep",
    "rosca_polia": "cable curl rope bicep",
    "rosca_punho_inv": "reverse wrist curl forearm",
    "rosca_punho": "wrist curl barbell forearm",
    "rosca_scott": "preacher curl bench bicep",
    "rotacao_ombro": "shoulder rotation warmup stretch",
    "russian_twist": "russian twist abs exercise",
    "sissy": "sissy squat exercise bodyweight",
    "snatch": "snatch barbell olympic lift",
    "step_up": "step up bench exercise legs",
    "stiff_unilateral": "single leg deadlift dumbbell",
    "stiff": "romanian deadlift barbell hamstrings",
    "sumo": "sumo squat dumbbell exercise",
    "supino_declinado": "decline barbell bench press",
    "supino_halteres": "dumbbell bench press chest",
    "supino_inclinado_halteres": "incline dumbbell press chest",
    "supino_inclinado_maquina": "incline chest press machine gym",
    "supino_inclinado": "incline barbell bench press",
    "supino_maquina": "chest press machine gym",
    "supino_reto": "barbell bench press chest",
    "supino_smith": "smith machine bench press",
    "swing": "kettlebell swing exercise",
    "terra": "deadlift barbell exercise back",
    "triceps_banco": "bench dips tricep exercise",
    "triceps_coice": "dumbbell kickback tricep",
    "triceps_corda": "tricep rope pushdown cable",
    "triceps_frances": "overhead tricep extension dumbbell",
    "triceps_maquina": "tricep extension machine gym",
    "triceps_pulley": "tricep pushdown cable machine",
    "triceps_testa": "skull crusher barbell tricep",
    "triceps_unilateral": "single arm cable tricep pushdown",
    "upright_row": "upright row dumbbell exercise",
    "voador": "pec deck fly machine chest",
}


def search_photo(query):
    encoded = urllib.parse.quote(query)
    url = f"https://api.pexels.com/v1/search?query={encoded}&per_page=1&orientation=portrait"
    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=30) as resp:
            data = json.loads(resp.read())
            if data.get("photos"):
                return data["photos"][0]["src"]["large2x"]
    except Exception as e:
        print(f"  busca falhou: {e}")
    return None


def download(url, out_path):
    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, context=ctx, timeout=60) as resp:
            data = resp.read()
            if len(data) < 1000:
                return False
            with open(out_path, "wb") as f:
                f.write(data)
            return True
    except Exception as e:
        print(f"  download falhou: {e}")
    return False


def main():
    print(f"Destino: {exercises_dir}\n")
    sucessos = 0
    falhas = []

    for slug, query in EXERCISE_SEARCH.items():
        out_path = os.path.join(exercises_dir, f"{slug}.jpg")

        if os.path.exists(out_path) and os.path.getsize(out_path) > 5000:
            print(f"[{slug}] ja existe, pulando")
            sucessos += 1
            continue

        print(f"[{slug}] Buscando: {query}")
        img_url = search_photo(query)
        if not img_url:
            print(f"  FALHA: nenhuma foto encontrada")
            falhas.append(slug)
            continue

        print(f"  Baixando...")
        if download(img_url, out_path):
            size = os.path.getsize(out_path)
            print(f"  OK -> {size:,} bytes")
            sucessos += 1
        else:
            falhas.append(slug)

        time.sleep(1)

    print(f"\nResumo: {sucessos}/{len(EXERCISE_SEARCH)} sucesso(s)")
    if falhas:
        print(f"Falhas ({len(falhas)}): {falhas}")


if __name__ == "__main__":
    main()
