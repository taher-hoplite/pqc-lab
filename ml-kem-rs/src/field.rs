//! Les nombres de ML-KEM : les entiers modulo q = 3329 (FIPS 203, section 2.3).
//!
//! Tout calcul de ML-KEM se fait sur des entiers de 0 à 3328 : après chaque
//! opération, on garde seulement le reste de la division par 3329.
//!
//! Pourquoi 3329 ?
//! - c'est un nombre premier : chaque nombre non nul a un inverse ;
//! - 3329 = 13 × 256 + 1 : c'est ce qui permet la multiplication rapide des
//!   polynômes (la NTT, voir `ntt.rs`).
//!
//! Aucune opération ici ne contient de `if` ni de division dépendant des
//! valeurs : le temps de calcul ne dépend pas des nombres manipulés.

/// Le module de ML-KEM.
pub const Q: u16 = 3329;

/// floor(2^32 / q), pour la réduction de Barrett.
const BARRETT: u64 = (1u64 << 32) / Q as u64;

/// Un élément de Z_q, toujours rangé entre 0 et 3328.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub struct Fq(u16);

impl Fq {
    pub const ZERO: Fq = Fq(0);

    /// Construit un élément à partir d'un entier x < q² (cas de tous les
    /// appels de la librairie). En temps constant.
    #[inline(always)]
    pub fn new(x: u32) -> Self {
        debug_assert!(x < (Q as u32) * (Q as u32));
        Fq(barrett(x))
    }

    /// Construit un élément à partir d'une valeur déjà réduite (< q).
    pub(crate) const fn from_reduced(x: u16) -> Self {
        Fq(x)
    }

    /// La valeur, entre 0 et 3328.
    pub fn value(self) -> u16 {
        self.0
    }

    #[inline(always)]
    pub fn add(self, other: Fq) -> Fq {
        Fq(reduce_once(self.0 + other.0))
    }

    #[inline(always)]
    pub fn sub(self, other: Fq) -> Fq {
        // a - b + q est dans [1, 2q[ : jamais négatif.
        Fq(reduce_once(self.0 + Q - other.0))
    }

    #[inline(always)]
    pub fn mul(self, other: Fq) -> Fq {
        Fq(barrett(self.0 as u32 * other.0 as u32))
    }
}

/// Ramène x de [0, 2q[ vers [0, q[ sans `if` : on retire q, et si le
/// résultat est passé sous zéro, on rajoute q à l'aide d'un masque.
#[inline(always)]
fn reduce_once(x: u16) -> u16 {
    let y = x.wrapping_sub(Q) as i16;
    // Décalage arithmétique : mask vaut 0xFFFF si y < 0, 0 sinon. C'est la
    // forme de l'implémentation de référence ; elle se compile en opérations
    // sans branchement, ce que confirme la mesure (examples/temps_constant.rs).
    let mask = (y >> 15) as u16;
    (y as u16).wrapping_add(Q & mask)
}

/// Réduction de Barrett : calcule x mod q pour x < q² sans division.
///
/// Idée : x / q ≈ x × (2^32 / q) / 2^32. On précalcule 2^32 / q une fois pour
/// toutes ; il ne reste qu'une multiplication et un décalage. L'estimation du
/// quotient peut être trop petite de 1, d'où le `reduce_once` final.
#[inline(always)]
fn barrett(x: u32) -> u16 {
    let t = ((x as u64 * BARRETT) >> 32) as u32;
    reduce_once((x - t * Q as u32) as u16)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn exemples() {
        assert_eq!(Fq::new(3329).value(), 0);
        assert_eq!(Fq::new(3330).value(), 1);
        assert_eq!(Fq::new(3000).add(Fq::new(400)).value(), 71); // 3400 - 3329
        assert_eq!(Fq::new(5).sub(Fq::new(7)).value(), 3327); // -2 + 3329
        assert_eq!(Fq::new(2).mul(Fq::new(1665)).value(), 1); // 1665 est l'inverse de 2
    }

    /// Barrett donne exactement x mod q pour tout x < q² (11 millions de cas).
    #[test]
    fn barrett_exhaustif() {
        for x in 0..(Q as u32) * (Q as u32) {
            assert_eq!(barrett(x) as u32, x % Q as u32, "x = {x}");
        }
    }

    /// Compare add et sub au calcul direct, pour toutes les paires.
    #[test]
    fn add_sub_exhaustif() {
        let q = Q as i32;
        for a in 0..Q {
            for b in 0..Q {
                let (x, y) = (Fq(a), Fq(b));
                assert_eq!(x.add(y).value() as i32, (a as i32 + b as i32) % q);
                assert_eq!(x.sub(y).value() as i32, (a as i32 - b as i32).rem_euclid(q));
            }
        }
    }

    /// Petit théorème de Fermat : a^(q-1) = 1 pour tout a non nul, car q est premier.
    #[test]
    fn fermat() {
        for a in 1..Q {
            let mut p = Fq(1);
            for _ in 0..Q - 1 {
                p = p.mul(Fq(a));
            }
            assert_eq!(p.value(), 1, "a = {a}");
        }
    }
}
