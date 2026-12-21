//! Conversions et tirages (FIPS 203, sections 4.2.1 et 4.2.2).
//!
//! - `byte_encode` / `byte_decode` : ranger 256 nombres de d bits dans
//!   32·d octets, et l'inverse (algorithmes 5 et 6).
//! - `compress` / `decompress` : arrondir un nombre de Z_q sur d bits, et
//!   l'inverse. C'est ce qui raccourcit le chiffré (section 4.2.1).
//! - `sample_ntt` : tirer un polynôme uniforme (déjà en représentation NTT)
//!   à partir d'une graine, avec SHAKE128 (algorithme 7).
//! - `sample_poly_cbd` : tirer un petit polynôme « bruit », à coefficients
//!   entre −η et η (algorithme 8).

use crate::field::{Fq, Q};
use crate::keccak;
use crate::ntt::{Poly, ZERO_POLY};

/// Range 256 entiers de d bits (d ≤ 12) dans 32·d octets, bits de poids
/// faible d'abord.
pub fn byte_encode(f: &[u16; 256], d: usize, out: &mut [u8]) {
    debug_assert_eq!(out.len(), 32 * d);
    let mut acc: u32 = 0;
    let mut nbits = 0;
    let mut k = 0;
    for &a in f {
        acc |= (a as u32 & ((1 << d) - 1)) << nbits;
        nbits += d;
        while nbits >= 8 {
            out[k] = acc as u8;
            k += 1;
            acc >>= 8;
            nbits -= 8;
        }
    }
}

/// Inverse de `byte_encode`. Pour d = 12, les valeurs sont réduites modulo q.
pub fn byte_decode(b: &[u8], d: usize) -> [u16; 256] {
    debug_assert_eq!(b.len(), 32 * d);
    let mut f = [0u16; 256];
    let mut acc: u32 = 0;
    let mut nbits = 0;
    let mut k = 0;
    for x in f.iter_mut() {
        while nbits < d {
            acc |= (b[k] as u32) << nbits;
            k += 1;
            nbits += 8;
        }
        *x = (acc & ((1 << d) - 1)) as u16;
        acc >>= d;
        nbits -= d;
    }
    if d == 12 {
        for x in f.iter_mut() {
            *x = Fq::new(*x as u32).value();
        }
    }
    f
}

/// ceil(2^35 / q) : diviser par q revient à multiplier par ce nombre puis
/// décaler de 35 bits (exact pour les valeurs utilisées, vérifié par test).
const DIV_Q: u64 = ((1u64 << 35) + Q as u64 - 1) / Q as u64;

fn div_q(t: u32) -> u32 {
    ((t as u64 * DIV_Q) >> 35) as u32
}

/// Compress_d(x) = arrondi(2^d · x / q) mod 2^d, sans division : une
/// division par une valeur secrète peut prendre un temps variable (c'est
/// l'attaque « KyberSlash » de 2023).
pub fn compress(x: Fq, d: usize) -> u16 {
    let t = ((x.value() as u32) << d) + (Q as u32 / 2);
    (div_q(t) & ((1 << d) - 1)) as u16
}

/// Decompress_d(y) = arrondi(q · y / 2^d).
pub fn decompress(y: u16, d: usize) -> Fq {
    Fq::new((Q as u32 * y as u32 + (1 << (d - 1))) >> d)
}

pub fn compress_poly(f: &Poly, d: usize) -> [u16; 256] {
    let mut r = [0u16; 256];
    for i in 0..256 {
        r[i] = compress(f[i], d);
    }
    r
}

pub fn decompress_poly(y: &[u16; 256], d: usize) -> Poly {
    let mut f = ZERO_POLY;
    for i in 0..256 {
        f[i] = decompress(y[i], d);
    }
    f
}

pub fn to_u16(f: &Poly) -> [u16; 256] {
    let mut r = [0u16; 256];
    for i in 0..256 {
        r[i] = f[i].value();
    }
    r
}

pub fn from_u16(f: &[u16; 256]) -> Poly {
    let mut r = ZERO_POLY;
    for i in 0..256 {
        r[i] = Fq::new(f[i] as u32);
    }
    r
}

/// SampleNTT (algorithme 7) : lit la sortie de SHAKE128 trois octets à la
/// fois, en tire deux nombres de 12 bits, et garde ceux qui sont < q.
/// Les données d'entrée (ρ, i, j) sont publiques : ce rejet ne fuit rien.
pub fn sample_ntt(seed: &[u8; 34]) -> Poly {
    let mut xof = keccak::shake128();
    xof.absorb(seed);
    let mut a = ZERO_POLY;
    let mut j = 0;
    // Un bloc de SHAKE128 fait 168 octets, soit 56 groupes de 3 octets.
    let mut bloc = [0u8; 168];
    'tirage: loop {
        xof.squeeze(&mut bloc);
        for c in bloc.chunks_exact(3) {
            let d1 = c[0] as u16 | ((c[1] as u16 & 0x0F) << 8);
            let d2 = (c[1] as u16 >> 4) | ((c[2] as u16) << 4);
            if d1 < Q {
                a[j] = Fq::from_reduced(d1);
                j += 1;
            }
            if d2 < Q && j < 256 {
                a[j] = Fq::from_reduced(d2);
                j += 1;
            }
            if j == 256 {
                break 'tirage;
            }
        }
    }
    a
}

/// SamplePolyCBD_η (algorithme 8) : chaque coefficient est la différence de
/// deux sommes de η bits aléatoires, donc compris entre −η et η.
pub fn sample_poly_cbd(b: &[u8], eta: usize) -> Poly {
    debug_assert_eq!(b.len(), 64 * eta);
    let bit = |i: usize| ((b[i / 8] >> (i % 8)) & 1) as u16;
    let mut f = ZERO_POLY;
    for i in 0..256 {
        let mut x = 0;
        let mut y = 0;
        for j in 0..eta {
            x += bit(2 * i * eta + j);
            y += bit(2 * i * eta + eta + j);
        }
        f[i] = Fq::new(x as u32).sub(Fq::new(y as u32));
    }
    f
}

/// PRF_η(s, b) = SHAKE256(s ‖ b), 64·η octets.
pub fn prf(eta: usize, s: &[u8; 32], b: u8) -> Vec<u8> {
    let mut x = keccak::shake256();
    x.absorb(s);
    x.absorb(&[b]);
    let mut out = vec![0u8; 64 * eta];
    x.squeeze(&mut out);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn division_par_q_exacte() {
        // Plus grande valeur utilisée : (q − 1) · 2^11 + q/2.
        for t in 0..=((Q as u32 - 1) << 11) + Q as u32 / 2 {
            assert_eq!(div_q(t), t / Q as u32, "t = {t}");
        }
    }

    /// Compress/Decompress comparés à la définition avec des fractions exactes.
    #[test]
    fn compress_decompress_definition() {
        let q = Q as u64;
        for d in [1usize, 4, 5, 10, 11] {
            for x in 0..Q {
                // arrondi(a / b) = floor((2a + b) / 2b)
                let attendu = ((2 * (x as u64) * (1 << d) + q) / (2 * q)) % (1 << d);
                assert_eq!(compress(Fq::new(x as u32), d) as u64, attendu);
            }
            for y in 0..(1u64 << d) {
                let attendu = (2 * q * y + (1 << d)) / (2 << d);
                assert_eq!(decompress(y as u16, d).value() as u64, attendu % q);
            }
        }
    }

    /// Decompress puis Compress redonne la valeur de départ.
    #[test]
    fn compress_inverse_decompress() {
        for d in [1usize, 4, 5, 10, 11] {
            for y in 0..(1u16 << d) {
                assert_eq!(compress(decompress(y, d), d), y);
            }
        }
    }

    #[test]
    fn encode_decode() {
        for d in 1..=12usize {
            let mut f = [0u16; 256];
            for (i, x) in f.iter_mut().enumerate() {
                let m = if d == 12 { Q as usize } else { 1 << d };
                *x = ((i * 2654435761) % m) as u16;
            }
            let mut b = vec![0u8; 32 * d];
            byte_encode(&f, d, &mut b);
            assert_eq!(byte_decode(&b, d), f, "d = {d}");
        }
        // Ordre des bits : le premier nombre occupe les bits de poids faible.
        let mut f = [0u16; 256];
        f[0] = 1;
        f[1] = 1;
        let mut b = [0u8; 32];
        byte_encode(&f, 1, &mut b);
        assert_eq!(b[0], 0b11);
    }

    #[test]
    fn cbd_dans_l_intervalle() {
        for eta in [2usize, 3] {
            let b: Vec<u8> = (0..64 * eta).map(|i| (i * 37 + 11) as u8).collect();
            for c in sample_poly_cbd(&b, eta) {
                let v = c.value() as i32;
                let v = if v > Q as i32 / 2 { v - Q as i32 } else { v };
                assert!(v.abs() <= eta as i32);
            }
        }
    }
}
