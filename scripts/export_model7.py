"""Exporte les points du modèle V7 de l'équipe (reference/model7.py) vers reference/model7_export.json.

Le simulateur n'exécute pas de Python : il lit ces points et interpole entre eux (jamais au-delà).
Relancer après toute modification de model7.py :  python3 scripts/export_model7.py
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(ROOT, "reference"))
import model7 as m  # noqa: E402

# ---------------------------------------------------------------------------
# Décisions de l'équipe du 29 et 30/11/2026 (dossier technique du 30/11), appliquées au modèle V7
# sans toucher à ses formules :
#  - Afrique : tout le volume par mer jusqu'aux gateways, dans les trois scénarios (part mer = 100 %) ;
#  - Égypte rattachée à Johannesburg, servie en avion Johannesburg → Le Caire (dernier tronçon aérien) ;
#  - Inde : 100 % par mer jusqu'à Nhava Sheva, puis camion.
# Contrôle : Afrique 1,78 / 2,23 / 1,47 M€ et seuils 28 % / 70 %, comme le dossier (section 5.3).
# ---------------------------------------------------------------------------
m.C = [(n, t, ap, xy, port, "sa" if n == "Égypte" else hub, mode) for (n, t, ap, xy, port, hub, mode) in m.C]
for _sc in m.SC.values():
    _sc["sea"] = 1.0
m.SEA_IN = 1.0
assert abs(m.africa("central")["total"] - 1.78) < 0.01 and abs(m.breakeven_sea("central") - 0.28) < 0.005
assert abs(m.breakeven_sea("prudent") - 0.70) < 0.005

STEPS = [round(i * 0.05, 2) for i in range(0, 21)]  # 0 % → 100 % de mer, pas de 5 %


def by_hub(a):
    tot = {"co": 0.0, "sa": 0.0}
    base = {"co": 0.0, "sa": 0.0}
    for r in a["rows"]:
        tot[r["hub"]] += r["cost"]
        base[r["hub"]] += r["base"]
    return {"BZV": {"avant": base["co"], "apres": tot["co"]}, "JNB": {"avant": base["sa"], "apres": tot["sa"]}}


courbe = []
for s in STEPS:
    a = m.africa("central", s)
    h = by_hub(a)
    courbe.append({"part": s, "cout": a["total"], "BZV": h["BZV"]["apres"], "JNB": h["JNB"]["apres"]})

central = m.africa("central")
xy = {c[0]: c[3] for c in m.C}
scen = {}
for sc, label in (("prudent", "stress"), ("central", "central"), ("ambitieux", "favorable")):
    af = m.africa(sc)
    ind = m.india(sc, 1)
    scen[label] = {
        "model7": sc,
        "delta_afrique": af["total"] - af["base"],
        "delta_inde": ind["total"] - ind["base"],
    }

# ---------------------------------------------------------------------------
# Hypothèses des scénarios (personnalisation)
# Chaque hypothèse prend ses trois valeurs du modèle (ambitieux, central, prudent). Le coût Afrique est
# additif par hypothèse à part de mer donnée : on exporte, pour chaque valeur, l'écart au central sur
# toute la courbe de part de mer. Le simulateur interpole entre ces points, sans jamais en sortir.
# ---------------------------------------------------------------------------
SCN = ("ambitieux", "central", "prudent")
HYP_AF = {
    "fretMer": ["sea_mult"],
    "remiseAir": ["air_gain"],
    "coutHub": ["hub"],
    "tarifsRegion": ["air_mult", "road_mult"],
    "valeurCarte": ["val"],
}


def africa_with(over, sea):
    ref = dict(m.SC["central"])
    m.SC["central"].update(over)
    try:
        return m.africa("central", sea)
    finally:
        m.SC["central"].clear()
        m.SC["central"].update(ref)


sens_af = {}
for key, keys in HYP_AF.items():
    assert all(len({m.SC[s][k] for k in keys}) == 1 for s in SCN), key  # air_mult = road_mult dans chaque scénario
    vals = sorted({m.SC[s][keys[0]] for s in SCN})
    pts = []
    for v in vals:
        cout, bzv, jnb = [], [], []
        for i, sea in enumerate(STEPS):
            a = africa_with({k: v for k in keys}, sea)
            h = by_hub(a)
            cout.append(a["total"] - courbe[i]["cout"])
            bzv.append(h["BZV"]["apres"] - courbe[i]["BZV"])
            jnb.append(h["JNB"]["apres"] - courbe[i]["JNB"])
        pts.append({"v": v, "cout": cout, "BZV": bzv, "JNB": jnb})
    sens_af[key] = pts

# Contrôle : chaque scénario du modèle = courbe centrale + somme des écarts (exact, le modèle est additif).
for sc in SCN:
    sea = m.SC[sc]["sea"]
    i = STEPS.index(round(sea, 2))
    tot = courbe[i]["cout"]
    for key, keys in HYP_AF.items():
        v = m.SC[sc][keys[0]]
        tot += next(p for p in sens_af[key] if p["v"] == v)["cout"][i]
    assert abs(tot - m.africa(sc)["total"]) < 1e-9, (sc, tot, m.africa(sc)["total"])

# Inde : mêmes multiplicateurs que le modèle. Fret mer rendu = 0,40 €/kg × fret (0,32 / 0,40 / 0,52) ;
# valeur de la carte → coût du stock en mer (expressions de model7.india). Coûts fixes de l'entrepôt
# (loyer + exploitation 3PL + WMS, à 1 400 m²) : valeur du modèle par scénario, l'écart s'ajoute tel quel.
ic = m.india("central", 1)
IN_KG = m.IN_T * 1000
days_in = 20 + 21 - 4
sl_central = ic["P"]["sea_landed"]
fret_in = [{"v": v, "par_part_mer": IN_KG * (sl_central * v - sl_central) / 1e6} for v in sorted({m.SC[s]["sea_mult"] for s in SCN})]
assert [round(sl_central * p["v"], 2) for p in fret_in] == sorted(round(m.india(s, 1)["P"]["sea_landed"], 2) for s in SCN)
carry_in = lambda val: val * m.CARDS_PER_KG * m.CARRY_RATE * days_in / 365
val_in = [{"v": v, "par_part_mer": IN_KG * (carry_in(v) - carry_in(ic["P"]["val"])) / 1e6} for v in sorted({m.SC[s]["val"] for s in SCN})]
valeurs = {k: {sc: m.SC[sc][keys[0]] for sc in SCN} for k, keys in HYP_AF.items()}
valeurs["merAfrique"] = {sc: m.SC[sc]["sea"] for sc in SCN}
valeurs["fixesInde"] = {sc: m.india(sc, 1)["fixed"] for sc in SCN}

out = {
    "meta": {
        "source": "reference/model7.py (modèle de coûts V7 de l'équipe), exporté par scripts/export_model7.py",
        "origin": "D",
        "note": "Afrique scénario central ; la part de mer varie, toutes les autres hypothèses restent celles du modèle.",
        "decisions": "Décisions du 29 et 30/11/2026 appliquées : Afrique 100 % mer dans les trois scénarios, Égypte à Johannesburg (avion vers Le Caire), Inde 100 % mer. Rattachement des autres pays : V9.",
    },
    "afrique": {
        "avant": m.AF_BASE,
        "courbe_part_mer": courbe,
        "seuil_rentabilite": m.breakeven_sea("central"),
        "seuil_rentabilite_prudent": m.breakeven_sea("prudent"),
        "decomposition_central": {k: v for k, v in central["W"].items()},
        "pays_central": [
            {**{k: r[k] for k in ("pays", "t", "hub", "km", "mode", "aero", "port", "unit", "cost", "base")},
             "lat": xy[r["pays"]][0], "lon": xy[r["pays"]][1]}
            for r in central["rows"]
        ],
        "hubs": {"BZV": {"lat": m.KIN[0], "lon": m.KIN[1]}, "JNB": {"lat": m.JNB[0], "lon": m.JNB[1]}},
        "hub_params": {"BZV": m.HUB["co"], "JNB": m.HUB["sa"]},
    },
    "scenarios": scen,
    "hypotheses": {
        "note": "Valeurs des hypothèses par scénario du modèle V7, et écarts de coût (M€) au scénario central.",
        "valeurs": valeurs,
        "afrique": sens_af,
        "inde": {"fretMer": fret_in, "valeurCarte": val_in, "mer_modele": m.SEA_IN, "surface_modele": m.SQM},
        # Jours de transit retenus par model7.india : mer 14-18 j + dédouanement = 20 j ; avion 4 j.
        "inde_transit": {"d_sea": 20, "d_air": 4},
    },
}

path = os.path.join(ROOT, "reference", "model7_export.json")
with open(path, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print("écrit", path)
for p in courbe:
    print(f"  part {p['part']:.2f}  Afrique {p['cout']:.4f} M€")
for k, v in scen.items():
    print(f"  {k:9s} ΔAf {v['delta_afrique']:+.4f}  ΔIn {v['delta_inde']:+.4f}  budget {70 + v['delta_afrique'] + v['delta_inde']:.3f}")
