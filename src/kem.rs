//! ML-KEM proprement dit (FIPS 203, section 6, algorithmes 16 à 18), avec
//! les vérifications d'entrée de la section 7.
//!
//! ML-KEM transforme K-PKE en mécanisme d'encapsulation de clé sûr même
//! contre un attaquant qui envoie des chiffrés trafiqués (sécurité IND-CCA2).
//! L'astuce (transformation de Fujisaki-Okamoto) : à la décapsulation, on
//! rechiffre le message retrouvé et on vérifie qu'on retombe exactement sur
//! le chiffré reçu. Sinon, on renvoie une clé « de rejet » pseudo-aléatoire,
//! sans signaler l'erreur (rejet implicite).

use crate::codage::{byte_decode, byte_encode};
use crate::keccak::{sha3_256, sha3_512, shake256};
use crate::kpke;
use crate::params::Params;
use crate::secret::{barrier, Secret};

/// Erreurs possibles : uniquement des entrées mal formées.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Error {
    /// Une clé ou un chiffré n'a pas la bonne taille.
    MauvaiseTaille,
    /// Clé publique invalide : un coefficient n'est pas réduit modulo q.
    ClePubliqueInvalide,
    /// Clé secrète invalide : l'empreinte H(ek) qu'elle contient ne correspond pas.
    CleSecreteInvalide,
}

impl core::fmt::Display for Error {
    fn fmt(&self, f: &mut core::fmt::Formatter<'_>) -> core::fmt::Result {
        f.write_str(match self {
            Error::MauvaiseTaille => "taille de clé ou de chiffré incorrecte",
            Error::ClePubliqueInvalide => "clé d'encapsulation invalide (coefficient non réduit modulo q)",
            Error::CleSecreteInvalide => "clé de décapsulation invalide (empreinte H(ek) incorrecte)",
        })
    }
}

impl std::error::Error for Error {}

/// H = SHA3-256, J = SHAKE256 sur 32 octets, G = SHA3-512 (section 4.1).
fn h(x: &[u8]) -> [u8; 32] {
    sha3_256(&[x])
}

fn j(z: &[u8], c: &[u8]) -> [u8; 32] {
    let mut s = shake256();
    s.absorb(z);
    s.absorb(c);
    let mut out = [0u8; 32];
    s.squeeze(&mut out);
    out
}

/// ML-KEM.KeyGen_internal (algorithme 16). Déterministe : (d, z) sont les
/// deux graines aléatoires de 32 octets.
pub fn keygen_internal(p: &Params, d: &[u8; 32], z: &[u8; 32]) -> (Vec<u8>, Vec<u8>) {
    let (ek, dk_pke) = kpke::keygen(p, d);
    // dk = dk_PKE ‖ ek ‖ H(ek) ‖ z
    let mut dk = Vec::with_capacity(p.dk_len());
    dk.extend_from_slice(&dk_pke);
    dk.extend_from_slice(&ek);
    dk.extend_from_slice(&h(&ek));
    dk.extend_from_slice(z);
    (ek, dk)
}

/// Vérification de la clé publique (section 7.2) : chaque coefficient
/// encodé sur 12 bits doit être < q, c'est-à-dire que décoder puis réencoder
/// redonne les mêmes octets.
pub fn check_ek(p: &Params, ek: &[u8]) -> Result<(), Error> {
    if ek.len() != p.ek_len() {
        return Err(Error::MauvaiseTaille);
    }
    let mut buf = [0u8; 384];
    for chunk in ek[..384 * p.k].chunks(384) {
        byte_encode(&byte_decode(chunk, 12), 12, &mut buf);
        if buf[..] != chunk[..] {
            return Err(Error::ClePubliqueInvalide);
        }
    }
    Ok(())
}

/// Vérification de la clé secrète et du chiffré (section 7.3).
pub fn check_dk_ct(p: &Params, dk: &[u8], c: &[u8]) -> Result<(), Error> {
    if dk.len() != p.dk_len() || c.len() != p.ct_len() {
        return Err(Error::MauvaiseTaille);
    }
    let k = p.k;
    if h(&dk[384 * k..768 * k + 32]) != dk[768 * k + 32..768 * k + 64] {
        return Err(Error::CleSecreteInvalide);
    }
    Ok(())
}

/// ML-KEM.Encaps_internal (algorithme 17). `m` est l'aléa de 32 octets.
/// Renvoie (clé partagée K, chiffré c).
pub fn encaps_internal(p: &Params, ek: &[u8], m: &[u8; 32]) -> ([u8; 32], Vec<u8>) {
    // (K, r) = G(m ‖ H(ek))
    let g = Secret(sha3_512(&[m, &h(ek)]));
    let key: [u8; 32] = g[..32].try_into().unwrap();
    let r = Secret::<[u8; 32]>(g[32..].try_into().unwrap());
    let c = kpke::encrypt(p, ek, m, &r);
    (key, c)
}

/// ML-KEM.Decaps_internal (algorithme 18).
pub fn decaps_internal(p: &Params, dk: &[u8], c: &[u8]) -> [u8; 32] {
    let k = p.k;
    let dk_pke = &dk[..384 * k];
    let ek_pke = &dk[384 * k..768 * k + 32];
    let hek = &dk[768 * k + 32..768 * k + 64];
    let z = &dk[768 * k + 64..];

    let m2 = kpke::decrypt(p, dk_pke, c);
    let g = Secret(sha3_512(&[&m2[..], hek]));
    let mut key: [u8; 32] = g[..32].try_into().unwrap();
    let r2 = Secret::<[u8; 32]>(g[32..].try_into().unwrap());
    let rejet = Secret(j(z, c));
    let c2 = Secret(kpke::encrypt(p, ek_pke, &m2, &r2));

    // Si c ≠ c2, on remplace la clé par la clé de rejet. Comparaison et choix
    // sans branchement : le temps ne doit pas révéler si le chiffré était valide.
    let mask = barrier(ct_neq_mask(c, &c2));
    for i in 0..32 {
        key[i] ^= mask & (key[i] ^ rejet[i]);
    }
    key
}

/// Renvoie 0xFF si a ≠ b, 0x00 sinon, en parcourant toujours tous les octets.
fn ct_neq_mask(a: &[u8], b: &[u8]) -> u8 {
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b) {
        diff |= x ^ y;
    }
    // diff ≠ 0  ⇔  (diff | −diff) a son bit de poids fort à 1.
    let d = barrier(diff) as i16;
    (((d | -d) >> 8) & 0xFF) as u8
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::params::*;

    #[test]
    fn masque() {
        assert_eq!(ct_neq_mask(&[1, 2, 3], &[1, 2, 3]), 0x00);
        for i in 0..=255u8 {
            let m = ct_neq_mask(&[0, i], &[0, 0]);
            assert_eq!(m, if i == 0 { 0 } else { 0xFF });
        }
    }

    #[test]
    fn meme_cle_des_deux_cotes() {
        for p in [ML_KEM_512, ML_KEM_768, ML_KEM_1024] {
            for i in 0..10u8 {
                let (ek, dk) = keygen_internal(&p, &[i; 32], &[i ^ 1; 32]);
                assert_eq!((ek.len(), dk.len()), (p.ek_len(), p.dk_len()));
                check_ek(&p, &ek).unwrap();
                let (k1, c) = encaps_internal(&p, &ek, &[i ^ 2; 32]);
                check_dk_ct(&p, &dk, &c).unwrap();
                assert_eq!(decaps_internal(&p, &dk, &c), k1);
            }
        }
    }

    #[test]
    fn chiffre_trafique_rejete() {
        let p = ML_KEM_768;
        let (ek, dk) = keygen_internal(&p, &[7; 32], &[8; 32]);
        let (k1, mut c) = encaps_internal(&p, &ek, &[9; 32]);
        c[100] ^= 1;
        let k2 = decaps_internal(&p, &dk, &c);
        assert_ne!(k1, k2);
        // Le rejet est implicite : la clé renvoyée est J(z ‖ c).
        assert_eq!(k2, j(&[8; 32], &c));
    }

    #[test]
    fn verifications_entrees() {
        let p = ML_KEM_512;
        let (mut ek, mut dk) = keygen_internal(&p, &[1; 32], &[2; 32]);
        assert_eq!(check_ek(&p, &ek[1..]), Err(Error::MauvaiseTaille));
        // Coefficient 0xFFF (4095 ≥ q) dans le premier nombre.
        ek[0] = 0xFF;
        ek[1] |= 0x0F;
        assert_eq!(check_ek(&p, &ek), Err(Error::ClePubliqueInvalide));
        let c = vec![0u8; p.ct_len()];
        dk[768 * p.k + 40] ^= 1;
        assert_eq!(check_dk_ct(&p, &dk, &c), Err(Error::CleSecreteInvalide));
    }
}
