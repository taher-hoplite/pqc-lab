//! Les nombres de ML-KEM : les entiers modulo q = 3329 (FIPS 203, section 2.3).
//!
//! Tout calcul de ML-KEM se fait sur des entiers de 0 à 3328 : après chaque
//! opération, on garde seulement le reste de la division par 3329.
//!
//! Pourquoi 3329 ?
//! - c'est un nombre premier : chaque nombre non nul a un inverse ;
//! - 3329 = 13 × 256 + 1 : c'est ce qui permettra plus tard la multiplication
//!   rapide des polynômes (la NTT).
//!
//! Version simple : la multiplication utilise `%`. Une étape suivante la
//! remplacera par un calcul en temps constant.

/// Le module de ML-KEM.
pub const Q: u16 = 3329;

/// Un élément de Z_q, toujours rangé entre 0 et 3328.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Fq(u16);

impl Fq {
    /// Construit un élément à partir de n'importe quel entier positif.
    pub fn new(x: u32) -> Self {
        Fq((x % Q as u32) as u16)
    }

    /// La valeur, entre 0 et 3328.
    pub fn value(self) -> u16 {
        self.0
    }

    /// Ramène x de [0, 2q[ vers [0, q[ sans `if` : on retire q, et si le
    /// résultat est passé sous zéro, on rajoute q à l'aide d'un masque.
    fn reduce_once(x: u16) -> u16 {
        let y = x.wrapping_sub(Q);
        // mask vaut 0xFFFF si y est « négatif » (bit de poids fort à 1), 0 sinon.
        let mask = 0u16.wrapping_sub(y >> 15);
        y.wrapping_add(Q & mask)
    }

    pub fn add(self, other: Fq) -> Fq {
        Fq(Self::reduce_once(self.0 + other.0))
    }

    pub fn sub(self, other: Fq) -> Fq {
        // a - b + q est dans [1, 2q[ : jamais négatif.
        Fq(Self::reduce_once(self.0 + Q - other.0))
    }

    pub fn mul(self, other: Fq) -> Fq {
        Fq::new(self.0 as u32 * other.0 as u32)
    }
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

    /// Compare add et sub au calcul direct, pour toutes les paires (11 millions).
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
