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

### Mettre à jour les vecteurs du NIST

Les vecteurs convertis sont dans `tests/vecteurs/nist.txt`. Pour les refaire :

1. Télécharger depuis https://github.com/usnistgov/ACVP-Server, dossier
   `gen-val/json-files/` :
   - `ML-KEM-keyGen-FIPS203/internalProjection.json`
   - `ML-KEM-encapDecap-FIPS203/internalProjection.json`
2. Convertir :
   `python outils/acvp_vers_txt.py keygen.json encapdecap.json > tests/vecteurs/nist.txt`
3. Lancer : `cargo test --release --test vecteurs_nist -- --nocapture`

## Limites connues

- **Non audité.** Passer les vecteurs du NIST prouve que les calculs sont
  justes, pas que le code résiste aux attaques.
- **Temps constant** : les calculs sur les secrets n'utilisent ni branchement
  ni division (réduction de Barrett, compression sans division, comparaison
  et choix final sans `if`). Ce n'est vérifié que par lecture du code, pas
  par un outil de mesure (dudect, ctgrind), et le compilateur peut en
  théorie réintroduire des branchements.
- **Effacement mémoire** : clés secrètes, clés partagées et états SHAKE sont
  effacés ; les valeurs intermédiaires (polynômes secrets pendant le calcul)
  ne le sont pas toutes.
- **Performance** : environ 0,1 ms par opération pour ML-KEM-768, sans
  optimisation (pas d'AVX2, pas de réduction de Montgomery). Les
  bibliothèques optimisées sont nettement plus rapides.
- Pas de `no_std` : la librairie utilise `Vec`.
