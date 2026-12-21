<p align="center">
  <img src="assets/favicon.svg" width="72" alt="">
</p>

<h1 align="center">PQC·LAB</h1>

<p align="center">
  Documentation technique sur la cryptographie post-quantique,<br>
  de la norme du NIST à son implémentation, avec un regard sur les systèmes industriels.
</p>

<p align="center">
  <a href="https://taher-hoplite.github.io/pqc-lab/"><strong>Consulter le site →</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/FIPS_203-ML--KEM-3ddc97?style=flat-square&labelColor=060b0e" alt="FIPS 203 ML-KEM">
  <img src="https://img.shields.io/badge/vecteurs_NIST-240%2F240-3ddc97?style=flat-square&labelColor=060b0e" alt="240 vecteurs NIST sur 240">
  <img src="https://img.shields.io/badge/Rust-sans_d%C3%A9pendance-3ddc97?style=flat-square&labelColor=060b0e" alt="Rust sans dépendance">
  <img src="https://img.shields.io/badge/lecture-sans_connexion-3ddc97?style=flat-square&labelColor=060b0e" alt="Lecture possible sans connexion">
</p>

---

## Contenu

Le dépôt réunit deux éléments :

| | |
|---|---|
| **Le site** | Pages statiques sur la menace quantique, le fonctionnement de ML-KEM, sa mise en œuvre et les contraintes propres aux objets connectés et aux systèmes industriels. Chaque chiffre cité est sourcé. |
| **[ml-kem-rs](ml-kem-rs/)** | Implémentation complète de ML-KEM (FIPS 203) en Rust, écrite à partir de la norme, sans aucune dépendance externe, validée sur les 240 vecteurs officiels du NIST. |

## Le site

**Cryptographie**

| Page | Sujet |
|---|---|
| [Comprendre la PQC](comprendre.html) | Algorithmes de Shor et Grover, problème LWE, hybridation, calendrier des standards |
| [ML-KEM expliqué](ml-kem.html) | Fonctionnement d'un KEM, problème Module-LWE, démonstration, déploiements actuels |
| [De la norme à la librairie](demarche.html) | Démarche suivie pour développer ml-kem-rs, choix de conception, domaine d'emploi |
| [Implémenter ML-KEM](implementer.html) | La norme FIPS 203 traduite en Rust, étape par étape |
| [Vérifier avec les vecteurs du NIST](verifier.html) | Les 240 cas ACVP et leur interprétation |
| [Glossaire](glossaire.html) | Les termes techniques du site, par thème ou de A à Z |

**Spécialité OT et IoT**

| Page | Sujet |
|---|---|
| [Objets contraints](iot.html) | Tailles des clés, liens radio, performances sur Cortex-M4, protocoles légers |
| [OT vs IT](ot-it.html) | Modèle de Purdue, protocoles industriels, inégalité de Mosca |
| [IEC 62443](iec62443.html) | La série de normes, partie par partie |
| [Inventaire cryptographique](inventaire.html) | Recenser les usages cryptographiques (CBOM) |
| [Firmware](firmware.html) | Démarrage sécurisé, signatures à état, mise à jour |

**Autres** : [ECW 2026](ecw.html) (programme du workshop post-quantique de l'European Cyber Week) et [Réviser](reviser.html) (fiches mémo et valeurs de référence).

## La librairie ml-kem-rs

```rust
use ml_kem_rs::{generate, ML_KEM_768};

let (ek, dk) = generate(ML_KEM_768);          // Alice : paire de clés
let (cle_bob, chiffre) = ek.encapsulate();     // Bob : clé partagée + chiffré
let cle_alice = dk.decapsulate(&chiffre)?;     // Alice : même clé partagée
```

| | ML-KEM-512 | ML-KEM-768 | ML-KEM-1024 |
|---|---|---|---|
| Génération de clés | 0,04 ms | 0,06 ms | 0,10 ms |
| Encapsulation | 0,05 ms | 0,07 ms | 0,10 ms |
| Décapsulation | 0,06 ms | 0,09 ms | 0,14 ms |

Conformité vérifiée sur les vecteurs ACVP du NIST, absence de fuite temporelle mesurée par test statistique (méthode dudect), effacement des secrets en mémoire. Non auditée : usage réservé aux prototypes, tests d'interopérabilité et à la formation. Détails dans le [README de la librairie](ml-kem-rs/README.md).

```sh
cd ml-kem-rs
cargo test --release
```

## Conception du site

- HTML, CSS et JavaScript, sans framework ni dépendance externe.
- Utilisable hors ligne après une première visite, installable sur l'écran d'accueil (`sw.js`, `manifest.webmanifest`).
- Thèmes clair et sombre, trois niveaux de lecture, sources consultables au survol.
- Publication : GitHub Pages, branche `main`, dossier racine.

Pour le consulter en local :

```sh
python -m http.server 8765
```

puis ouvrir `http://localhost:8765`.

---

<sub>Site indépendant et non officiel. Les contenus n'ont pas de valeur juridique ; les sources citées font foi.</sub>
