//! Entrées hostiles ou aléatoires : la librairie doit refuser proprement ou
//! répondre normalement, jamais paniquer.

use ml_kem_rs::*;

struct Xs(u64);
impl Xs {
    fn next(&mut self) -> u64 {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        self.0
    }
    fn bytes(&mut self, n: usize) -> Vec<u8> {
        (0..n).map(|_| self.next() as u8).collect()
    }
}

const JEUX: [Params; 3] = [ML_KEM_512, ML_KEM_768, ML_KEM_1024];

#[test]
fn tailles_fausses_refusees() {
    let mut r = Xs(1);
    for p in JEUX {
        for n in [0, 1, 31, 32, p.ek_len() - 1, p.ek_len() + 1, p.dk_len(), p.ct_len()] {
            let b = r.bytes(n);
            if n != p.ek_len() {
                assert_eq!(EncapsulationKey::from_bytes(p, &b), Err(Error::MauvaiseTaille));
            }
            if n != p.dk_len() {
                assert_eq!(DecapsulationKey::from_bytes(p, &b).err(), Some(Error::MauvaiseTaille));
            }
            if n != p.ct_len() {
                assert_eq!(Ciphertext::from_bytes(p, &b), Err(Error::MauvaiseTaille));
            }
        }
    }
}

/// Clés publiques aléatoires : la plupart ont un coefficient ≥ q et sont
/// refusées ; celles qui passent doivent permettre une encapsulation.
#[test]
fn cles_publiques_aleatoires() {
    let mut r = Xs(2);
    for p in JEUX {
        let (mut ok, mut ko) = (0, 0);
        for _ in 0..300 {
            let mut b = r.bytes(p.ek_len());
            // Une fois sur deux, on force des coefficients valides (< 2048).
            if r.next() & 1 == 0 {
                // Deux nombres de 12 bits par groupe de 3 octets : on met à
                // zéro le bit 11 de chacun.
                for t in (0..384 * p.k).step_by(3) {
                    b[t + 1] &= 0xF7;
                    b[t + 2] &= 0x7F;
                }
            }
            match EncapsulationKey::from_bytes(p, &b) {
                Ok(ek) => {
                    let (_, c) = ek.encapsulate();
                    assert_eq!(c.as_bytes().len(), p.ct_len());
                    ok += 1;
                }
                Err(e) => {
                    assert_eq!(e, Error::ClePubliqueInvalide);
                    ko += 1;
                }
            }
        }
        assert!(ok > 0 && ko > 0, "{} : {ok} acceptées, {ko} refusées", p.name);
    }
}

/// Chiffrés aléatoires : la décapsulation répond toujours (rejet implicite),
/// de façon déterministe, et jamais avec la clé d'un vrai échange.
#[test]
fn chiffres_aleatoires() {
    let mut r = Xs(3);
    for p in JEUX {
        let (ek, dk) = generate(p);
        let (vraie, _) = ek.encapsulate();
        for _ in 0..200 {
            let c = Ciphertext::from_bytes(p, &r.bytes(p.ct_len())).unwrap();
            let k1 = dk.decapsulate(&c).unwrap();
            let k2 = dk.decapsulate(&c).unwrap();
            assert_eq!(k1.as_bytes(), k2.as_bytes());
            assert_ne!(k1.as_bytes(), vraie.as_bytes());
        }
    }
}

/// Chaque bit du chiffré compte : en changer un seul change la clé.
#[test]
fn un_bit_change_tout() {
    let p = ML_KEM_768;
    let (ek, dk) = generate_from_seed(p, &[4; 32], &[5; 32]);
    let (k, c) = ek.encapsulate_with(&[6; 32]);
    let mut r = Xs(4);
    for _ in 0..300 {
        let mut b = c.as_bytes().to_vec();
        let i = (r.next() as usize) % b.len();
        b[i] ^= 1 << (r.next() % 8);
        let k2 = dk.decapsulate(&Ciphertext::from_bytes(p, &b).unwrap()).unwrap();
        assert_ne!(k.as_bytes(), k2.as_bytes());
    }
}

/// Une clé secrète altérée dans sa partie publique est détectée.
#[test]
fn cle_secrete_alteree() {
    let mut r = Xs(5);
    for p in JEUX {
        let (_, dk) = generate(p);
        for _ in 0..100 {
            let mut b = dk.as_bytes().to_vec();
            // Zone ek ‖ H(ek) de la clé secrète.
            let i = 384 * p.k + (r.next() as usize) % (384 * p.k + 64);
            b[i] ^= 1 << (r.next() % 8);
            assert_eq!(DecapsulationKey::from_bytes(p, &b).err(), Some(Error::CleSecreteInvalide));
        }
    }
}

/// Beaucoup d'échanges avec de vraies clés : aucun échec de déchiffrement.
#[test]
fn mille_echanges() {
    for p in JEUX {
        for _ in 0..1000 / JEUX.len() {
            let (ek, dk) = generate(p);
            let (k1, c) = ek.encapsulate();
            assert_eq!(dk.decapsulate(&c).unwrap().as_bytes(), k1.as_bytes());
        }
    }
}
