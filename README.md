<p align="center">
  <img src="assets/favicon.svg" width="72" alt="">
</p>

<h1 align="center">PQC·LAB</h1>

<p align="center">
  Documentation technique sur la cryptographie post-quantique,<br>
  de la norme du NIST à son implémentation.
</p>

<p align="center">
  <a href="https://taher-hoplite.github.io/pqc-lab/"><strong>Consulter le site →</strong></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/FIPS_203-ML--KEM-3ddc97?style=flat-square&labelColor=060b0e" alt="FIPS 203 ML-KEM">
  <img src="https://img.shields.io/badge/vecteurs_NIST-240%2F240-3ddc97?style=flat-square&labelColor=060b0e" alt="240 vecteurs NIST sur 240">
  <img src="https://img.shields.io/badge/Rust-sans_d%C3%A9pendance-3ddc97?style=flat-square&labelColor=060b0e" alt="Rust sans dépendance">
</p>

---

## Contenu

Le dépôt réunit deux éléments :

| | |
|---|---|
| **Le site** | Pages statiques sur la cryptographie post-quantique : pourquoi elle est nécessaire, fonctionnement de ML-KEM et implémentation. Chaque chiffre cité est sourcé. |
| **[ml-kem-rs](ml-kem-rs/)** | Implémentation complète de ML-KEM (FIPS 203) en Rust, écrite à partir de la norme, sans aucune dépendance externe, validée sur les 240 cas de test officiels du NIST. |

## Le site

| Page | Sujet |
|---|---|
| [Comprendre la cryptographie post-quantique](https://taher-hoplite.github.io/pqc-lab/comprendre.html) | Ce que l'ordinateur quantique remet en cause dans la cryptographie actuelle (algorithmes de Shor et Grover), nouveaux problèmes mathématiques, calendrier des standards |
| [ML-KEM expliqué](https://taher-hoplite.github.io/pqc-lab/ml-kem.html) | Fonctionnement de l'échange de clés, problème mathématique sous-jacent, déploiements actuels |
| [De la norme à la librairie](https://taher-hoplite.github.io/pqc-lab/demarche.html) | Démarche suivie pour développer ml-kem-rs, choix de conception, domaine d'emploi |
| [Implémenter ML-KEM](https://taher-hoplite.github.io/pqc-lab/implementer.html) | La norme FIPS 203 traduite en Rust, étape par étape |
| [Vérifier avec les vecteurs du NIST](https://taher-hoplite.github.io/pqc-lab/verifier.html) | Les 240 cas de test officiels et leur interprétation |
| [Glossaire](https://taher-hoplite.github.io/pqc-lab/glossaire.html) | Les termes techniques du site, par thème ou de A à Z |

## La librairie ml-kem-rs

```rust
use ml_kem_rs::{generate, ML_KEM_768};

let (ek, dk) = generate(ML_KEM_768);          // Alice crée sa clé publique ek et sa clé privée dk
let (cle_bob, chiffre) = ek.encapsulate();     // Bob tire une clé secrète et l'envoie, protégée, à Alice
let cle_alice = dk.decapsulate(&chiffre)?;     // Alice retrouve la même clé avec dk
```

Temps moyen par opération (compilation optimisée) :

| | ML-KEM-512 | ML-KEM-768 | ML-KEM-1024 |
|---|---|---|---|
| Génération de clés | 0,04 ms | 0,06 ms | 0,10 ms |
| Encapsulation | 0,05 ms | 0,07 ms | 0,10 ms |
| Décapsulation | 0,06 ms | 0,09 ms | 0,14 ms |

- Conformité vérifiée sur les 240 cas de test officiels du NIST.
- Temps de calcul indépendant des secrets, contrôlé par mesure statistique.
- Effacement des secrets en mémoire après usage.
- Non auditée : réservée aux prototypes, aux tests d'interopérabilité et à la formation.

Détails dans le [README de la librairie](ml-kem-rs/README.md).

Pour lancer les tests :

```sh
cd ml-kem-rs
cargo test --release
```

## Conception du site

- HTML, CSS et JavaScript, sans framework ni dépendance externe.
- Thèmes clair et sombre, trois niveaux de lecture, sources et définitions affichées au survol.
- Publication : GitHub Pages, branche `main`, dossier racine.

Pour le consulter en local :

```sh
python -m http.server 8765
```

puis ouvrir `http://localhost:8765`.

---

<sub>Site indépendant et non officiel. Les contenus n'ont pas de valeur juridique ; les sources citées font foi.</sub>
