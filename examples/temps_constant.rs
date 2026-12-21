//! Mesure statistique du temps constant, sur le principe de dudect
//! (Reparaz, Balasch, Verbauwhede, 2017).
//!
//! On chronomètre une opération des milliers de fois sur deux classes
//! d'entrées, mélangées au hasard. Si le temps ne dépend pas des entrées, les
//! deux distributions de durées sont les mêmes. Le test t de Welch mesure
//! l'écart entre leurs moyennes : au-delà de |t| = 4,5, on conclut à une fuite.
//! Pour rendre le test plus sensible aux fuites qui ne touchent que les
//! durées extrêmes, on le refait sur plusieurs seuils de rognage.
//!
//!   cargo run --release --example temps_constant

use ml_kem_rs::*;
use std::hint::black_box;
use std::time::Instant;

/// Moyenne et variance en ligne (algorithme de Welford).
#[derive(Default, Clone, Copy)]
struct Stat {
    n: f64,
    mean: f64,
    m2: f64,
}

impl Stat {
    fn push(&mut self, x: f64) {
        self.n += 1.0;
        let d = x - self.mean;
        self.mean += d / self.n;
        self.m2 += d * (x - self.mean);
    }
    fn var(&self) -> f64 {
        self.m2 / (self.n - 1.0)
    }
}

fn welch_t(a: &Stat, b: &Stat) -> f64 {
    (a.mean - b.mean) / (a.var() / a.n + b.var() / b.n).sqrt()
}

/// Petit générateur rapide pour choisir les classes et fabriquer les entrées.
struct Xs(u64);
impl Xs {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }
}

/// Lance la mesure : `prep(classe)` prépare une entrée, `run` est chronométré.
/// Renvoie le plus grand |t| sur l'ensemble des rognages.
fn mesurer<I>(n: usize, mut prep: impl FnMut(usize, &mut Xs) -> I, mut run: impl FnMut(&I)) -> f64 {
    let mut rng = Xs(0x9E3779B97F4A7C15);
    let mut durees: Vec<(usize, f64)> = Vec::with_capacity(n);
    // Préchauffage : caches et fréquence du processeur.
    for _ in 0..n / 20 {
        let e = prep(0, &mut rng);
        run(&e);
    }
    for _ in 0..n {
        let c = (rng.next() & 1) as usize;
        let e = prep(c, &mut rng);
        let t0 = Instant::now();
        run(black_box(&e));
        durees.push((c, t0.elapsed().as_nanos() as f64));
    }
    // Seuils de rognage : on écarte les mesures au-dessus de certains centiles,
    // perturbées par le système (interruptions, changements de tâche).
    let mut tri: Vec<f64> = durees.iter().map(|d| d.1).collect();
    tri.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let mut pire: f64 = 0.0;
    for centile in [1.0, 0.99, 0.95, 0.90, 0.80, 0.70, 0.50] {
        let seuil = tri[((tri.len() - 1) as f64 * centile) as usize];
        let mut s = [Stat::default(); 2];
        for &(c, d) in &durees {
            if d <= seuil {
                s[c].push(d);
            }
        }
        pire = pire.max(welch_t(&s[0], &s[1]).abs());
    }
    pire
}

fn verdict(nom: &str, t: f64) {
    let v = if t < 4.5 { "pas de fuite détectée" } else { "FUITE probable" };
    println!("{nom:<58} |t| = {t:>7.2}   {v}");
}

fn main() {
    let n = 20_000;
    println!("{n} mesures par test, seuil |t| = 4,5\n");

    // Témoin : une comparaison qui s'arrête au premier octet différent.
    // Le test doit la détecter, sinon il ne vaut rien.
    let secret = [0x42u8; 4096];
    let t = mesurer(
        n,
        |c, r| {
            let mut x = secret;
            if c == 1 {
                x[(r.next() % 8) as usize] ^= 1; // diffère dès le début
            }
            x
        },
        |x| {
            black_box(x.iter().zip(secret.iter()).all(|(a, b)| a == b));
        },
    );
    verdict("Témoin : comparaison naïve (doit fuir)", t);

    for p in [ML_KEM_512, ML_KEM_768, ML_KEM_1024] {
        let (ek, dk) = generate_from_seed(p, &[1; 32], &[2; 32]);
        let (_, c_valide) = ek.encapsulate_with(&[3; 32]);

        // Décapsulation : chiffré valide contre chiffré trafiqué. Une fuite
        // révélerait à l'attaquant si son chiffré a été rejeté.
        let t = mesurer(
            n,
            |c, r| {
                let mut b = c_valide.as_bytes().to_vec();
                if c == 1 {
                    let i = (r.next() as usize) % b.len();
                    b[i] ^= 1 << (r.next() % 8);
                }
                Ciphertext::from_bytes(p, &b).unwrap()
            },
            |c| {
                black_box(dk.decapsulate(c).unwrap());
            },
        );
        verdict(&format!("{} : décapsulation, chiffré valide / trafiqué", p.name), t);

        // Encapsulation : aléa fixe contre aléa variable.
        let t = mesurer(
            n,
            |c, r| {
                let mut m = [3u8; 32];
                if c == 1 {
                    for x in m.iter_mut() {
                        *x = r.next() as u8;
                    }
                }
                m
            },
            |m| {
                black_box(ek.encapsulate_with(m));
            },
        );
        verdict(&format!("{} : encapsulation, aléa fixe / variable", p.name), t);
    }
}
