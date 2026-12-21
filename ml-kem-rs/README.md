# ml-kem-rs

ML-KEM, le mécanisme d'échange de clés post-quantique normalisé par le NIST
(FIPS 203, août 2024), écrit en Rust sans aucune dépendance.

> **Code d'apprentissage, non audité.** Il ne doit pas protéger de vraies
> données. Pour un usage réel, prendre une bibliothèque auditée (aws-lc,
> BoringSSL, liboqs, RustCrypto `ml-kem`).

## Ce que fait la librairie

- Les trois jeux de paramètres : ML-KEM-512, ML-KEM-768 et ML-KEM-1024.
- Génération de clés, encapsulation, décapsulation.
- Les vérifications d'entrée de la norme (section 7) : taille, clé publique
  bien formée, empreinte de la clé secrète.
- Le rejet implicite : un chiffré trafiqué donne une clé sans rapport, sans
  erreur visible.
- SHA-3 et SHAKE écrits à la main (FIPS 202).
- L'aléa vient du système (BCryptGenRandom sous Windows, `/dev/urandom`
  ailleurs).
- Les clés secrètes et les clés partagées sont effacées de la mémoire quand
  elles ne servent plus.

## Utilisation

```rust
use ml_kem_rs::{generate, ML_KEM_768};

let (ek, dk) = generate(ML_KEM_768);          // Alice
let (cle_bob, chiffre) = ek.encapsulate();     // Bob
let cle_alice = dk.decapsulate(&chiffre)?;     // Alice
assert_eq!(cle_alice.as_bytes(), cle_bob.as_bytes());
```

Pour transmettre les clés et le chiffré : `as_bytes()` pour écrire,
`EncapsulationKey::from_bytes`, `DecapsulationKey::from_bytes` et
`Ciphertext::from_bytes` pour relire (avec vérification).

Tailles, en octets :

| Jeu | Clé publique | Clé secrète | Chiffré | Clé partagée |
|---|---|---|---|---|
| ML-KEM-512 | 800 | 1 632 | 768 | 32 |
| ML-KEM-768 | 1 184 | 2 400 | 1 088 | 32 |
| ML-KEM-1024 | 1 568 | 3 168 | 1 568 | 32 |

## Commandes

```
cargo test --release                                   # tous les tests
cargo run --release --example echange                  # échange Alice/Bob et temps
cargo run --release --example temps_constant           # mesure statistique des fuites
cargo run --release --example profil                   # temps de chaque brique
cargo run --release --example controle | python outils/reference.py
cargo doc --open                                       # documentation
```

## Lire le code

Chaque fichier correspond à une partie de FIPS 203. Ordre conseillé :

| Fichier | Contenu | FIPS 203 |
|---|---|---|
| `src/field.rs` | nombres modulo q = 3329, réduction de Barrett | 2.3 |
| `src/keccak.rs` | SHA3-256, SHA3-512, SHAKE128, SHAKE256 | 4.1 |
| `src/ntt.rs` | polynômes et NTT | 4.3 |
| `src/codage.rs` | encodage, compression, tirages | 4.2 |
| `src/params.rs` | les trois jeux de paramètres | 8 |
| `src/kpke.rs` | le chiffrement K-PKE | 5 |
| `src/kem.rs` | ML-KEM, vérifications, rejet implicite | 6 et 7 |
| `src/rng.rs` | aléa du système | 3.3 |
| `src/secret.rs` | effacement des secrets, barrières | 3.3 |
| `src/lib.rs` | l'API publique | 7 |

## Comment c'est vérifié

1. **Tests de chaque brique** (`cargo test`) : arithmétique modulo q sur
   toutes les valeurs possibles, SHA-3 contre les valeurs publiées par le NIST,
   NTT comparée à la multiplication directe, compression comparée à sa
   définition, échanges complets sur les trois jeux.
2. **Seconde implémentation** (`outils/reference.py`) : ML-KEM recopié
   directement des algorithmes de la norme en Python, avec le SHA-3 de la
   bibliothèque standard. Les deux versions donnent les mêmes clés, chiffrés
   et clés partagées sur 24 cas.
3. **Vecteurs officiels du NIST** (`tests/vecteurs_nist.rs`) : les 240 cas
   ACVP pour FIPS 203 passent, sur les trois jeux de paramètres :
   75 générations de clés, 75 encapsulations, 30 décapsulations (dont des
   chiffrés trafiqués, donc le rejet implicite) et 60 vérifications de clés
   (clés publiques mal formées, clés secrètes à l'empreinte modifiée).
4. **Robustesse** (`tests/robustesse.rs`) : tailles fausses, clés publiques
   et chiffrés aléatoires, bits inversés, clés secrètes altérées, 1 000
   échanges complets. Aucune panique, aucun échec de déchiffrement.
5. **Temps constant** (`examples/temps_constant.rs`) : test statistique sur le
   principe de dudect (test t de Welch, seuil |t| = 4,5, 20 000 mesures).
   Décapsulation d'un chiffré valide contre un chiffré trafiqué, et
   encapsulation à aléa fixe contre aléa variable : aucune fuite détectée sur
   les trois jeux (|t| < 3,5). Une comparaison naïve, utilisée comme témoin,
   est détectée (|t| > 2 000).

### Mettre à jour les vecteurs du NIST

Les vecteurs convertis sont dans `tests/vecteurs/nist.txt`. Pour les refaire :

1. Télécharger depuis https://github.com/usnistgov/ACVP-Server, dossier
   `gen-val/json-files/` :
   - `ML-KEM-keyGen-FIPS203/internalProjection.json`
   - `ML-KEM-encapDecap-FIPS203/internalProjection.json`
2. Convertir :
   `python outils/acvp_vers_txt.py keygen.json encapdecap.json > tests/vecteurs/nist.txt`
3. Lancer : `cargo test --release --test vecteurs_nist -- --nocapture`

## Domaine d'emploi

| Critère | Situation |
|---|---|
| Statut de sécurité | Conforme à FIPS 203 (240 vecteurs du NIST), non audité, non certifié |
| Plateformes | Windows, Linux, macOS (système d'exploitation requis) |
| Langages | Rust uniquement, pas d'interface C |
| Fonction | Établissement de clé seul, à intégrer dans un protocole (TLS, VPN) |

**Usages possibles** : prototypes et démonstrations, tests d'interopérabilité,
référence pour évaluer ou auditer d'autres implémentations, formation,
recherche, mesures de performances.

**Usages exclus** : protection de données réelles ; marchés soumis à
certification (CSPN, FIPS 140-3) ; microcontrôleurs et automates sans système
d'exploitation ; navigateur (WebAssembly) ; applications dans un autre langage
que Rust.

## Limites connues

- **Non audité.** Passer les vecteurs du NIST prouve que les calculs sont
  justes, pas que le code résiste aux attaques.
- **Temps constant** : les calculs sur les secrets n'utilisent ni branchement
  ni division (réduction de Barrett, compression sans division, comparaison
  et choix final sans `if`, masques protégés par une barrière contre
  l'optimiseur). La mesure statistique ne détecte pas de fuite sur une
  machine x86-64 ; elle ne couvre ni les autres processeurs ni les fuites
  par le cache ou la consommation électrique.
- **Effacement mémoire** : clés secrètes, clés partagées, états SHAKE et
  valeurs intermédiaires secrètes (bruit, message, aléa) sont effacés. Les
  copies faites par le compilateur lors des déplacements de valeurs ne sont
  pas toutes maîtrisées.
- **Performance** : de 0,04 à 0,14 ms par opération selon le jeu
  (ML-KEM-768 : 0,06 ms en génération, 0,07 en encapsulation, 0,09 en
  décapsulation), sans instructions vectorielles (AVX2). Les bibliothèques
  qui les utilisent sont plus rapides.
- Pas de `no_std` : la librairie utilise `Vec`.
