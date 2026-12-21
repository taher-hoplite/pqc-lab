//! Les trois jeux de paramètres de ML-KEM (FIPS 203, section 8, tableau 2).

/// Un jeu de paramètres.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Params {
    /// Nom, pour l'affichage.
    pub name: &'static str,
    /// Nombre de polynômes par vecteur (taille de la matrice A : k × k).
    pub k: usize,
    /// Amplitude du bruit des secrets et de y.
    pub eta1: usize,
    /// Amplitude du bruit e1 et e2 du chiffrement.
    pub eta2: usize,
    /// Nombre de bits gardés pour u dans le chiffré.
    pub du: usize,
    /// Nombre de bits gardés pour v dans le chiffré.
    pub dv: usize,
}

impl Params {
    /// Taille de la clé d'encapsulation (publique), en octets : 384·k + 32.
    pub const fn ek_len(&self) -> usize {
        384 * self.k + 32
    }
    /// Taille de la clé de décapsulation (secrète), en octets : 768·k + 96.
    pub const fn dk_len(&self) -> usize {
        768 * self.k + 96
    }
    /// Taille du chiffré, en octets : 32·(du·k + dv).
    pub const fn ct_len(&self) -> usize {
        32 * (self.du * self.k + self.dv)
    }
}

/// Catégorie de sécurité 1 (comparable à AES-128).
pub const ML_KEM_512: Params = Params { name: "ML-KEM-512", k: 2, eta1: 3, eta2: 2, du: 10, dv: 4 };
/// Catégorie de sécurité 3 (comparable à AES-192). Le choix par défaut.
pub const ML_KEM_768: Params = Params { name: "ML-KEM-768", k: 3, eta1: 2, eta2: 2, du: 10, dv: 4 };
/// Catégorie de sécurité 5 (comparable à AES-256).
pub const ML_KEM_1024: Params = Params { name: "ML-KEM-1024", k: 4, eta1: 2, eta2: 2, du: 11, dv: 5 };

#[cfg(test)]
mod tests {
    use super::*;

    /// Tailles du tableau 3 de FIPS 203.
    #[test]
    fn tailles() {
        let t = [(ML_KEM_512, 800, 1632, 768), (ML_KEM_768, 1184, 2400, 1088), (ML_KEM_1024, 1568, 3168, 1568)];
        for (p, ek, dk, ct) in t {
            assert_eq!((p.ek_len(), p.dk_len(), p.ct_len()), (ek, dk, ct), "{}", p.name);
        }
    }
}
