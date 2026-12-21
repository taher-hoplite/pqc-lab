//! Effacement des secrets et barrières contre le compilateur.
//!
//! Deux problèmes, une même cause : le compilateur optimise.
//!
//! - **Effacement.** Mettre à zéro un tampon qui ne sert plus est, pour le
//!   compilateur, une écriture inutile qu'il a le droit de supprimer. On
//!   écrit donc avec `write_volatile`, qu'il doit exécuter telle quelle.
//! - **Temps constant.** Un calcul par masque (`a ^ (mask & (a ^ b))`) peut
//!   être reconnu et réécrit en branchement. `barrier` cache la valeur au
//!   compilateur, qui ne peut plus raisonner dessus.
//!
//! Limite : Rust peut copier une valeur en la déplaçant (sur la pile, dans
//! des registres). Les copies intermédiaires ne sont pas toutes effacées.

use crate::field::Fq;
use crate::ntt::Poly;

/// Rend une valeur opaque pour l'optimiseur.
#[inline(always)]
pub fn barrier<T>(x: T) -> T {
    core::hint::black_box(x)
}

/// Ce qui peut être effacé.
pub trait Wipe {
    fn wipe(&mut self);
}

fn fence() {
    core::sync::atomic::compiler_fence(core::sync::atomic::Ordering::SeqCst);
}

impl Wipe for [u8] {
    fn wipe(&mut self) {
        for x in self.iter_mut() {
            // SAFETY : x est une référence valide.
            unsafe { core::ptr::write_volatile(x, 0) };
        }
        fence();
    }
}

impl<const N: usize> Wipe for [u8; N] {
    fn wipe(&mut self) {
        self[..].wipe();
    }
}

impl Wipe for Vec<u8> {
    fn wipe(&mut self) {
        self[..].wipe();
    }
}

impl Wipe for [u16; 256] {
    fn wipe(&mut self) {
        for x in self.iter_mut() {
            // SAFETY : x est une référence valide.
            unsafe { core::ptr::write_volatile(x, 0) };
        }
        fence();
    }
}

impl Wipe for Poly {
    fn wipe(&mut self) {
        for x in self.iter_mut() {
            // SAFETY : x est une référence valide.
            unsafe { core::ptr::write_volatile(x, Fq::ZERO) };
        }
        fence();
    }
}

impl Wipe for Vec<Poly> {
    fn wipe(&mut self) {
        for p in self.iter_mut() {
            p.wipe();
        }
    }
}

/// Enveloppe qui efface son contenu quand elle est détruite, y compris en
/// cas de panique.
pub struct Secret<T: Wipe>(pub T);

impl<T: Wipe> core::ops::Deref for Secret<T> {
    type Target = T;
    fn deref(&self) -> &T {
        &self.0
    }
}

impl<T: Wipe> core::ops::DerefMut for Secret<T> {
    fn deref_mut(&mut self) -> &mut T {
        &mut self.0
    }
}

impl<T: Wipe> Drop for Secret<T> {
    fn drop(&mut self) {
        self.0.wipe();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn efface() {
        let mut v = vec![7u8; 100];
        v.wipe();
        assert!(v.iter().all(|&x| x == 0));
        let mut p: Poly = [Fq::new(5); 256];
        p.wipe();
        assert!(p.iter().all(|&x| x == Fq::ZERO));
    }
}
