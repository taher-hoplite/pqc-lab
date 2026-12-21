//! # ml-kem-rs
//!
//! ML-KEM (FIPS 203, août 2024) en Rust, sans aucune dépendance, écrit pour
//! apprendre et pour être lu.
//!
//! **Code d'apprentissage, non audité** : ne pas l'utiliser pour protéger de
//! vraies données. Voir le README pour la liste des limites.
//!
//! ## Exemple
//!
//! ```
//! use ml_kem_rs::{generate, ML_KEM_768};
//!
//! // Alice génère sa paire de clés et publie la clé d'encapsulation.
//! let (ek, dk) = generate(ML_KEM_768);
//!
//! // Bob encapsule : il obtient une clé de 32 octets et un chiffré pour Alice.
//! let (cle_bob, chiffre) = ek.encapsulate();
//!
//! // Alice décapsule et retrouve la même clé.
//! let cle_alice = dk.decapsulate(&chiffre).unwrap();
//! assert_eq!(cle_alice.as_bytes(), cle_bob.as_bytes());
//! ```
//!
//! ## Organisation du code (dans l'ordre de lecture conseillé)
//!
//! | Module | Contenu | FIPS 203 |
//! |---|---|---|
//! | [`field`] | nombres modulo q = 3329 | 2.3 |
//! | [`keccak`] | SHA3-256, SHA3-512, SHAKE128, SHAKE256 | 4.1 (FIPS 202) |
//! | [`ntt`] | polynômes et NTT | 4.3 |
//! | [`codage`] | encodage, compression, tirages | 4.2 |
//! | [`kpke`] | le chiffrement K-PKE | 5 |
//! | [`kem`] | ML-KEM et les vérifications d'entrée | 6 et 7 |
//! | [`rng`] | aléa du système | 3.3 |

pub mod codage;
pub mod field;
pub mod keccak;
pub mod kem;
pub mod kpke;
pub mod ntt;
pub mod params;
pub mod rng;

pub use kem::Error;
pub use params::{Params, ML_KEM_1024, ML_KEM_512, ML_KEM_768};

/// Efface un tampon de façon que le compilateur ne puisse pas l'omettre.
fn wipe(b: &mut [u8]) {
    for x in b.iter_mut() {
        // SAFETY : x est une référence valide.
        unsafe { core::ptr::write_volatile(x, 0) };
    }
    core::sync::atomic::compiler_fence(core::sync::atomic::Ordering::SeqCst);
}

/// Clé d'encapsulation (publique). Se transmet librement.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct EncapsulationKey {
    params: Params,
    bytes: Vec<u8>,
}

/// Clé de décapsulation (secrète). Effacée de la mémoire à sa destruction.
pub struct DecapsulationKey {
    params: Params,
    bytes: Vec<u8>,
}

/// Chiffré produit par l'encapsulation.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Ciphertext {
    params: Params,
    bytes: Vec<u8>,
}

/// Clé partagée de 32 octets. Effacée de la mémoire à sa destruction.
pub struct SharedSecret([u8; 32]);

/// Génère une paire de clés avec l'aléa du système (ML-KEM.KeyGen, algorithme 19).
pub fn generate(params: Params) -> (EncapsulationKey, DecapsulationKey) {
    let mut seed = [0u8; 64];
    rng::fill(&mut seed);
    let d: [u8; 32] = seed[..32].try_into().unwrap();
    let z: [u8; 32] = seed[32..].try_into().unwrap();
    let r = generate_from_seed(params, &d, &z);
    wipe(&mut seed);
    r
}

/// Génère une paire de clés à partir des graines d et z (déterministe).
/// Réservé aux tests et aux vecteurs de référence : en usage normal,
/// utiliser [`generate`].
pub fn generate_from_seed(params: Params, d: &[u8; 32], z: &[u8; 32]) -> (EncapsulationKey, DecapsulationKey) {
    let (ek, dk) = kem::keygen_internal(&params, d, z);
    (EncapsulationKey { params, bytes: ek }, DecapsulationKey { params, bytes: dk })
}

impl EncapsulationKey {
    /// Lit une clé reçue, en vérifiant sa taille et qu'elle est bien formée
    /// (vérification de la section 7.2).
    pub fn from_bytes(params: Params, bytes: &[u8]) -> Result<Self, Error> {
        kem::check_ek(&params, bytes)?;
        Ok(EncapsulationKey { params, bytes: bytes.to_vec() })
    }

    pub fn as_bytes(&self) -> &[u8] {
        &self.bytes
    }

    pub fn params(&self) -> Params {
        self.params
    }

    /// Encapsule avec l'aléa du système (ML-KEM.Encaps, algorithme 20).
    /// Renvoie la clé partagée et le chiffré à envoyer.
    pub fn encapsulate(&self) -> (SharedSecret, Ciphertext) {
        let mut m = [0u8; 32];
        rng::fill(&mut m);
        let r = self.encapsulate_with(&m);
        wipe(&mut m);
        r
    }

    /// Encapsule avec un aléa fourni (déterministe). Réservé aux tests et aux
    /// vecteurs de référence : en usage normal, utiliser [`Self::encapsulate`].
    pub fn encapsulate_with(&self, m: &[u8; 32]) -> (SharedSecret, Ciphertext) {
        let (k, c) = kem::encaps_internal(&self.params, &self.bytes, m);
        (SharedSecret(k), Ciphertext { params: self.params, bytes: c })
    }
}

impl DecapsulationKey {
    /// Lit une clé secrète stockée, en vérifiant sa taille et son empreinte
    /// interne (vérification de la section 7.3).
    pub fn from_bytes(params: Params, bytes: &[u8]) -> Result<Self, Error> {
        let ct_vide = vec![0u8; params.ct_len()];
        kem::check_dk_ct(&params, bytes, &ct_vide)?;
        Ok(DecapsulationKey { params, bytes: bytes.to_vec() })
    }

    /// Les octets de la clé secrète, à stocker avec soin.
    pub fn as_bytes(&self) -> &[u8] {
        &self.bytes
    }

    pub fn params(&self) -> Params {
        self.params
    }

    /// Décapsule (ML-KEM.Decaps, algorithme 21). Un chiffré trafiqué ne
    /// produit pas d'erreur mais une clé sans rapport (rejet implicite) :
    /// l'échange échouera plus loin, sans rien révéler à l'attaquant.
    pub fn decapsulate(&self, c: &Ciphertext) -> Result<SharedSecret, Error> {
        if c.params != self.params {
            return Err(Error::MauvaiseTaille);
        }
        kem::check_dk_ct(&self.params, &self.bytes, &c.bytes)?;
        Ok(SharedSecret(kem::decaps_internal(&self.params, &self.bytes, &c.bytes)))
    }
}

impl Drop for DecapsulationKey {
    fn drop(&mut self) {
        wipe(&mut self.bytes);
    }
}

impl core::fmt::Debug for DecapsulationKey {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        write!(f, "DecapsulationKey({}, secret)", self.params.name)
    }
}

impl Ciphertext {
    /// Lit un chiffré reçu, en vérifiant sa taille.
    pub fn from_bytes(params: Params, bytes: &[u8]) -> Result<Self, Error> {
        if bytes.len() != params.ct_len() {
            return Err(Error::MauvaiseTaille);
        }
        Ok(Ciphertext { params, bytes: bytes.to_vec() })
    }

    pub fn as_bytes(&self) -> &[u8] {
        &self.bytes
    }
}

impl SharedSecret {
    pub fn as_bytes(&self) -> &[u8; 32] {
        &self.0
    }
}

impl Drop for SharedSecret {
    fn drop(&mut self) {
        wipe(&mut self.0);
    }
}

impl core::fmt::Debug for SharedSecret {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.write_str("SharedSecret(secret)")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn echange_complet() {
        for p in [ML_KEM_512, ML_KEM_768, ML_KEM_1024] {
            let (ek, dk) = generate(p);
            // Passage par les octets, comme sur un vrai réseau.
            let ek = EncapsulationKey::from_bytes(p, ek.as_bytes()).unwrap();
            let (k1, c) = ek.encapsulate();
            let c = Ciphertext::from_bytes(p, c.as_bytes()).unwrap();
            let dk = DecapsulationKey::from_bytes(p, dk.as_bytes()).unwrap();
            assert_eq!(dk.decapsulate(&c).unwrap().as_bytes(), k1.as_bytes());
        }
    }

    #[test]
    fn jeux_de_parametres_melanges() {
        let (_, dk) = generate(ML_KEM_512);
        let (ek, _) = generate(ML_KEM_768);
        let (_, c) = ek.encapsulate();
        assert_eq!(dk.decapsulate(&c).unwrap_err(), Error::MauvaiseTaille);
    }

    #[test]
    fn pas_de_secret_dans_debug() {
        let (_, dk) = generate(ML_KEM_512);
        assert_eq!(format!("{dk:?}"), "DecapsulationKey(ML-KEM-512, secret)");
    }
}
