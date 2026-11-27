"""Télécharge les cours de change mensuels de référence de la BCE (moyennes mensuelles) depuis 2015.

Sortie : reference/historique/change_mensuel.csv (mois ; EUR/INR, EUR/ZAR, EUR/CNY, EUR/USD).
Source : Banque centrale européenne, Data Portal, séries EXR.M.<devise>.EUR.SP00.A (domaine public).
Usage : python3 scripts/maj_change_bce.py
"""
import csv
import io
import os
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEVISES = ["INR", "ZAR", "CNY", "USD"]
URL = "https://data-api.ecb.europa.eu/service/data/EXR/M.{}.EUR.SP00.A?startPeriod=2015-01&format=csvdata"

series = {}
for d in DEVISES:
    with urllib.request.urlopen(URL.format(d), timeout=60) as r:
        rows = csv.DictReader(io.StringIO(r.read().decode("utf-8")))
        series[d] = {row["TIME_PERIOD"]: float(row["OBS_VALUE"]) for row in rows if row["OBS_VALUE"]}

mois = sorted(set.intersection(*(set(s) for s in series.values())))
dst = os.path.join(ROOT, "reference", "historique", "change_mensuel.csv")
with open(dst, "w", encoding="utf-8", newline="") as f:
    w = csv.writer(f)
    w.writerow(["mois"] + [f"eur_{d.lower()}" for d in DEVISES])
    for m in mois:
        w.writerow([m] + [f"{series[d][m]:.4f}" for d in DEVISES])
print("écrit", dst, len(mois), "mois", mois[0], "→", mois[-1])
