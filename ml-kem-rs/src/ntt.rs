//! Polynômes et NTT (FIPS 203, section 4.3).
//!
//! ML-KEM manipule des polynômes de degré < 256 à coefficients dans Z_q,
//! calculés modulo X^256 + 1. Multiplier deux tels polynômes « à la main »
//! coûte 256 × 256 = 65 536 multiplications.
//!
//! La NTT (transformée en nombres) est l'équivalent de la transformée de
//! Fourier, mais dans Z_q. Comme q = 13 × 256 + 1, il existe dans Z_q une
//! racine 256-ième de l'unité, ζ = 17. Grâce à elle, un polynôme se
//! « découpe » en 128 petits morceaux de degré 1, que l'on multiplie
//! indépendamment. Coût total : quelques milliers d'opérations.

use crate::field::{Fq, Q};

/// Un polynôme : ses 256 coefficients.
pub type Poly = [Fq; 256];

pub const ZERO_POLY: Poly = [Fq::ZERO; 256];

const fn pow_mod(base: u32, mut e: u32) -> u16 {
    let q = Q as u32;
    let mut r = 1u32;
    let mut b = base % q;
    while e > 0 {
        if e & 1 == 1 {
            r = r * b % q;
        }
        b = b * b % q;
        e >>= 1;
    }
    r as u16
}

/// Inverse l'ordre des 7 bits de i (ex. 1 = 0000001 devient 1000000 = 64).
const fn bitrev7(i: u32) -> u32 {
    let mut r = 0;
    let mut k = 0;
    while k < 7 {
        r |= ((i >> k) & 1) << (6 - k);
        k += 1;
    }
    r
}

/// ζ^BitRev7(i), utilisés par la NTT (calculés à la compilation).
const ZETAS: [Fq; 128] = {
    let mut t = [Fq::ZERO; 128];
    let mut i = 0;
    while i < 128 {
        t[i] = Fq::from_reduced(pow_mod(17, bitrev7(i as u32)));
        i += 1;
    }
    t
};

/// ζ^(2·BitRev7(i)+1), utilisés pour multiplier les morceaux de degré 1.
const GAMMAS: [Fq; 128] = {
    let mut t = [Fq::ZERO; 128];
    let mut i = 0;
    while i < 128 {
        t[i] = Fq::from_reduced(pow_mod(17, 2 * bitrev7(i as u32) + 1));
        i += 1;
    }
    t
};

/// 128⁻¹ mod q = 3303.
const INV128: Fq = Fq::from_reduced(3303);

/// NTT (algorithme 9) : passe d'un polynôme à sa représentation NTT.
pub fn ntt(f: &mut Poly) {
    let mut i = 1;
    let mut len = 128;
    while len >= 2 {
        // Chaque bloc de 2·len coefficients est un « papillon » : moitié
        // basse et moitié haute, combinées avec la même racine ζ.
        for bloc in f.chunks_exact_mut(2 * len) {
            let zeta = ZETAS[i];
            i += 1;
            let (bas, haut) = bloc.split_at_mut(len);
            for (a, b) in bas.iter_mut().zip(haut.iter_mut()) {
                let t = zeta.mul(*b);
                *b = a.sub(t);
                *a = a.add(t);
            }
        }
        len /= 2;
    }
}

/// NTT inverse (algorithme 10).
pub fn ntt_inv(f: &mut Poly) {
    let mut i = 127;
    let mut len = 2;
    while len <= 128 {
        for bloc in f.chunks_exact_mut(2 * len) {
            let zeta = ZETAS[i];
            i -= 1;
            let (bas, haut) = bloc.split_at_mut(len);
            for (a, b) in bas.iter_mut().zip(haut.iter_mut()) {
                let t = *a;
                *a = t.add(*b);
                *b = zeta.mul(b.sub(t));
            }
        }
        len *= 2;
    }
    for c in f.iter_mut() {
        *c = c.mul(INV128);
    }
}

/// Produit de deux polynômes en représentation NTT (algorithmes 11 et 12) :
/// 128 produits de polynômes de degré 1 modulo X² − γ.
pub fn multiply_ntts(f: &Poly, g: &Poly) -> Poly {
    let mut h = ZERO_POLY;
    for i in 0..128 {
        let (a0, a1, b0, b1) = (f[2 * i], f[2 * i + 1], g[2 * i], g[2 * i + 1]);
        h[2 * i] = a0.mul(b0).add(a1.mul(b1).mul(GAMMAS[i]));
        h[2 * i + 1] = a0.mul(b1).add(a1.mul(b0));
    }
    h
}

pub fn add(f: &Poly, g: &Poly) -> Poly {
    let mut h = ZERO_POLY;
    for i in 0..256 {
        h[i] = f[i].add(g[i]);
    }
    h
}

pub fn sub(f: &Poly, g: &Poly) -> Poly {
    let mut h = ZERO_POLY;
    for i in 0..256 {
        h[i] = f[i].sub(g[i]);
    }
    h
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Générateur pseudo-aléatoire simple, suffisant pour des tests.
    struct Lcg(u64);
    impl Lcg {
        fn next(&mut self) -> u32 {
            self.0 = self.0.wrapping_mul(6364136223846793005).wrapping_add(1442695040888963407);
            (self.0 >> 33) as u32
        }
        fn poly(&mut self) -> Poly {
            let mut p = ZERO_POLY;
            for c in p.iter_mut() {
                *c = Fq::new(self.next() % Q as u32);
            }
            p
        }
    }

    /// Multiplication « à la main » modulo X^256 + 1 : X^256 vaut −1.
    fn schoolbook(f: &Poly, g: &Poly) -> Poly {
        let mut h = ZERO_POLY;
        for i in 0..256 {
            for j in 0..256 {
                let p = f[i].mul(g[j]);
                if i + j < 256 {
                    h[i + j] = h[i + j].add(p);
                } else {
                    h[i + j - 256] = h[i + j - 256].sub(p);
                }
            }
        }
        h
    }

    #[test]
    fn constantes() {
        assert_eq!(pow_mod(17, 128), Q - 1); // ζ^128 = −1 : ζ est d'ordre 256
        assert_eq!(ZETAS[0].value(), 1);
        assert_eq!(ZETAS[1].value(), 1729); // valeur de l'annexe A de FIPS 203
        assert_eq!(GAMMAS[0].value(), 17);
        assert_eq!(INV128.mul(Fq::new(128)).value(), 1);
    }

    #[test]
    fn aller_retour() {
        let mut r = Lcg(1);
        for _ in 0..50 {
            let f = r.poly();
            let mut g = f;
            ntt(&mut g);
            ntt_inv(&mut g);
            assert_eq!(f, g);
        }
    }

    #[test]
    fn produit_ntt_egal_produit_direct() {
        let mut r = Lcg(2);
        for _ in 0..20 {
            let (f, g) = (r.poly(), r.poly());
            let (mut fh, mut gh) = (f, g);
            ntt(&mut fh);
            ntt(&mut gh);
            let mut h = multiply_ntts(&fh, &gh);
            ntt_inv(&mut h);
            assert_eq!(h, schoolbook(&f, &g));
        }
    }
}
