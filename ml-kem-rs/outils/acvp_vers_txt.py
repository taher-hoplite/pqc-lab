"""Convertit les vecteurs de test officiels du NIST (format ACVP, JSON) en
un fichier texte simple, lu par tests/vecteurs_nist.rs.

Les fichiers JSON viennent du dépôt public du NIST :
  https://github.com/usnistgov/ACVP-Server, dossier gen-val/json-files/
    ML-KEM-keyGen-FIPS203/internalProjection.json
    ML-KEM-encapDecap-FIPS203/internalProjection.json

Usage :
  python outils/acvp_vers_txt.py keygen.json encapdecap.json > tests/vecteurs/nist.txt

Format de sortie, une ligne par cas (valeurs en hexadécimal) :
  keygen  <jeu> <d> <z> <ek> <dk>
  encaps  <jeu> <ek> <m> <c> <k>
  decaps  <jeu> <ok> <dk> <c> <k>      ok : 1 si le chiffré est valide, 0 s'il est trafiqué
  ekcheck <jeu> <ok> <ek>              ok : 1 si la clé doit être acceptée
  dkcheck <jeu> <ok> <dk>
"""

import json
import sys


def champ(test, groupe, nom):
    """Cherche un champ dans le cas de test, sinon dans son groupe."""
    v = test.get(nom, groupe.get(nom))
    if v is None:
        raise KeyError(f"champ {nom!r} absent (groupe {groupe.get('tgId')}, cas {test.get('tcId')})")
    return v.lower()


def main(fichiers):
    n = 0
    for f in fichiers:
        with open(f, encoding="utf-8") as fh:
            data = json.load(fh)
        for g in data["testGroups"]:
            jeu = g["parameterSet"]
            fonction = g.get("function", "keyGen").lower()
            for t in g["tests"]:
                if "d" in t and "z" in t:
                    print("keygen", jeu, *(champ(t, g, x) for x in ("d", "z", "ek", "dk")))
                elif fonction == "encapsulation":
                    print("encaps", jeu, *(champ(t, g, x) for x in ("ek", "m", "c", "k")))
                elif fonction == "encapsulationkeycheck":
                    print("ekcheck", jeu, int(t["testPassed"]), champ(t, g, "ek"))
                elif fonction == "decapsulationkeycheck":
                    print("dkcheck", jeu, int(t["testPassed"]), champ(t, g, "dk"))
                elif fonction == "decapsulation":
                    print("decaps", jeu, int(t.get("testPassed", True)), *(champ(t, g, x) for x in ("dk", "c", "k")))
                else:
                    continue
                n += 1
    print(f"{n} cas convertis", file=sys.stderr)


if __name__ == "__main__":
    main(sys.argv[1:])
