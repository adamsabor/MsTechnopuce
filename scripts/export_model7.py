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

STEPS = [round(i * 0.05, 2) for i in range(0, 17)]  # 0 % → 80 % de mer, pas de 5 %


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

out = {
    "meta": {
        "source": "reference/model7.py (modèle de coûts V7 de l'équipe), exporté par scripts/export_model7.py",
        "origin": "D",
        "note": "Afrique scénario central ; la part de mer varie, toutes les autres hypothèses restent celles du modèle.",
    },
    "afrique": {
        "avant": m.AF_BASE,
        "courbe_part_mer": courbe,
        "seuil_rentabilite": m.breakeven_sea("central"),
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
}

path = os.path.join(ROOT, "reference", "model7_export.json")
with open(path, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
print("écrit", path)
for p in courbe:
    print(f"  part {p['part']:.2f}  Afrique {p['cout']:.4f} M€")
for k, v in scen.items():
    print(f"  {k:9s} ΔAf {v['delta_afrique']:+.4f}  ΔIn {v['delta_inde']:+.4f}  budget {70 + v['delta_afrique'] + v['delta_inde']:.3f}")
