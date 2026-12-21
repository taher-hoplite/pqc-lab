//! K-PKE : le chiffrement à clé publique sur lequel ML-KEM est bâti
//! (FIPS 203, section 5, algorithmes 13 à 15).
//!
//! L'idée, en une ligne : la clé publique est t = A·s + e (A public, s secret,
//! e petit bruit). Retrouver s à partir de (A, t) est le problème Module-LWE.
//! Pour chiffrer un bit, on le place « en grand » (0 ou q/2) dans un calcul
//! bruité ; le destinataire, qui connaît s, enlève presque tout le bruit et
//! regarde si le résultat est plus proche de 0 ou de q/2.
//!
//! Ce chiffrement seul n'est pas sûr contre un attaquant qui envoie des
//! chiffrés trafiqués : c'est le rôle de la couche ML-KEM (kem.rs) d'ajouter
//! cette protection.

use crate::codage::*;
use crate::keccak::sha3_512;
use crate::ntt::{self, Poly, ZERO_POLY};
use crate::params::Params;
use crate::secret::{Secret, Wipe};

type PolyVec = Vec<Poly>;

/// Â[i][j] = SampleNTT(ρ ‖ j ‖ i). Avec `transpose`, renvoie Âᵀ.
fn gen_matrix(p: &Params, rho: &[u8; 32], transpose: bool) -> Vec<PolyVec> {
    let mut a = vec![vec![ZERO_POLY; p.k]; p.k];
    let mut seed = [0u8; 34];
    seed[..32].copy_from_slice(rho);
    for i in 0..p.k {
        for j in 0..p.k {
            seed[32] = j as u8;
            seed[33] = i as u8;
            let m = sample_ntt(&seed);
            if transpose {
                a[j][i] = m;
            } else {
                a[i][j] = m;
            }
        }
    }
    a
}

/// Produit scalaire de deux vecteurs en représentation NTT.
fn dot(a: &[Poly], b: &[Poly]) -> Poly {
    let mut acc = ZERO_POLY;
    for (x, y) in a.iter().zip(b) {
        acc = ntt::add(&acc, &ntt::multiply_ntts(x, y));
    }
    acc
}

/// Tire k polynômes de bruit, en incrémentant le compteur N.
fn noise_vec(p: &Params, eta: usize, seed: &[u8; 32], n: &mut u8) -> Secret<PolyVec> {
    Secret(
        (0..p.k)
            .map(|_| {
                let f = noise(eta, seed, *n);
                *n += 1;
                f
            })
            .collect(),
    )
}

/// Un polynôme de bruit ; la sortie de la PRF est effacée aussitôt.
fn noise(eta: usize, seed: &[u8; 32], n: u8) -> Poly {
    let b = Secret(prf(eta, seed, n));
    sample_poly_cbd(&b, eta)
}

fn encode_vec12(v: &[Poly], out: &mut [u8]) {
    for (i, f) in v.iter().enumerate() {
        let mut c = Secret(to_u16(f));
        byte_encode(&c, 12, &mut out[384 * i..384 * (i + 1)]);
        c.wipe();
    }
}

fn decode_vec12(p: &Params, b: &[u8]) -> Secret<PolyVec> {
    Secret((0..p.k).map(|i| from_u16(&Secret(byte_decode(&b[384 * i..384 * (i + 1)], 12)))).collect())
}

/// K-PKE.KeyGen (algorithme 13). Renvoie (ek_PKE, dk_PKE).
pub fn keygen(p: &Params, d: &[u8; 32]) -> (Vec<u8>, Secret<Vec<u8>>) {
    // (ρ, σ) = G(d ‖ k) : le paramètre k est ajouté pour séparer les jeux.
    let g = Secret(sha3_512(&[d, &[p.k as u8]]));
    let rho: [u8; 32] = g[..32].try_into().unwrap();
    let sigma = Secret::<[u8; 32]>(g[32..].try_into().unwrap());

    let a = gen_matrix(p, &rho, false);
    let mut n = 0u8;
    let mut s = noise_vec(p, p.eta1, &sigma, &mut n);
    let mut e = noise_vec(p, p.eta1, &sigma, &mut n);
    s.iter_mut().for_each(ntt::ntt);
    e.iter_mut().for_each(ntt::ntt);

    // t̂ = Â ∘ ŝ + ê
    let t: PolyVec = (0..p.k).map(|i| ntt::add(&dot(&a[i], &s), &e[i])).collect();

    let mut ek = vec![0u8; p.ek_len()];
    encode_vec12(&t, &mut ek[..384 * p.k]);
    ek[384 * p.k..].copy_from_slice(&rho);
    let mut dk = Secret(vec![0u8; 384 * p.k]);
    encode_vec12(&s, &mut dk);
    (ek, dk)
}

/// K-PKE.Encrypt (algorithme 14) : chiffre le message m de 32 octets avec
/// l'aléa r. Déterministe : mêmes entrées, même chiffré (utile pour ML-KEM).
pub fn encrypt(p: &Params, ek: &[u8], m: &[u8; 32], r: &[u8; 32]) -> Vec<u8> {
    let t = decode_vec12(p, &ek[..384 * p.k]);
    let rho: [u8; 32] = ek[384 * p.k..].try_into().unwrap();
    let at = gen_matrix(p, &rho, true);

    let mut n = 0u8;
    let mut y = noise_vec(p, p.eta1, r, &mut n);
    let e1 = noise_vec(p, p.eta2, r, &mut n);
    let e2 = Secret(noise(p.eta2, r, n));
    y.iter_mut().for_each(ntt::ntt);

    // u = NTT⁻¹(Âᵀ ∘ ŷ) + e1
    let mut u = Secret(PolyVec::with_capacity(p.k));
    for i in 0..p.k {
        let mut ui = Secret(dot(&at[i], &y));
        ntt::ntt_inv(&mut ui);
        u.push(ntt::add(&ui, &e1[i]));
    }

    // μ : chaque bit de m devient 0 ou ⌈q/2⌋.
    let mu = Secret(decompress_poly(&Secret(byte_decode(m, 1)), 1));
    // v = NTT⁻¹(t̂ᵀ ∘ ŷ) + e2 + μ
    let mut v = Secret(dot(&t, &y));
    ntt::ntt_inv(&mut v);
    let v = Secret(ntt::add(&Secret(ntt::add(&v, &e2)), &mu));

    let mut c = vec![0u8; p.ct_len()];
    let lu = 32 * p.du;
    for (i, ui) in u.iter().enumerate() {
        byte_encode(&Secret(compress_poly(ui, p.du)), p.du, &mut c[lu * i..lu * (i + 1)]);
    }
    byte_encode(&Secret(compress_poly(&v, p.dv)), p.dv, &mut c[lu * p.k..]);
    c
}

/// K-PKE.Decrypt (algorithme 15).
pub fn decrypt(p: &Params, dk: &[u8], c: &[u8]) -> Secret<[u8; 32]> {
    let lu = 32 * p.du;
    let u: PolyVec = (0..p.k)
        .map(|i| {
            let mut f = decompress_poly(&byte_decode(&c[lu * i..lu * (i + 1)], p.du), p.du);
            ntt::ntt(&mut f);
            f
        })
        .collect();
    let v = decompress_poly(&byte_decode(&c[lu * p.k..], p.dv), p.dv);
    let s = decode_vec12(p, dk);

    // w = v − NTT⁻¹(ŝᵀ ∘ NTT(u)) : il reste μ plus un petit bruit.
    let mut su = Secret(dot(&s, &u));
    ntt::ntt_inv(&mut su);
    let w = Secret(ntt::sub(&v, &su));

    // Chaque coefficient est arrondi à 0 ou 1 selon qu'il est proche de 0 ou de q/2.
    let mut m = Secret([0u8; 32]);
    byte_encode(&Secret(compress_poly(&w, 1)), 1, &mut m[..]);
    m
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::params::*;

    #[test]
    fn dechiffre_ce_qui_est_chiffre() {
        for p in [ML_KEM_512, ML_KEM_768, ML_KEM_1024] {
            for i in 0..20u8 {
                let (ek, dk) = keygen(&p, &[i; 32]);
                let m = [i.wrapping_mul(31).wrapping_add(7); 32];
                let c = encrypt(&p, &ek, &m, &[i ^ 0x5A; 32]);
                assert_eq!(c.len(), p.ct_len());
                assert_eq!(*decrypt(&p, &dk, &c), m, "{} essai {i}", p.name);
            }
        }
    }
}
