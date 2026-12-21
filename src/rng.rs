//! Aléa du système d'exploitation, sans dépendance externe.
//!
//! ML-KEM a besoin de 64 octets aléatoires pour générer une paire de clés et
//! de 32 pour encapsuler. Ils doivent venir du générateur cryptographique du
//! système (FIPS 203, section 3.3) : jamais d'un générateur « maison ».

/// Remplit `buf` d'octets aléatoires du système. Panique si le système ne
/// répond pas : continuer sans aléa serait pire.
pub fn fill(buf: &mut [u8]) {
    imp::fill(buf).expect("générateur aléatoire du système indisponible");
}

#[cfg(windows)]
mod imp {
    use core::ffi::c_void;

    const BCRYPT_USE_SYSTEM_PREFERRED_RNG: u32 = 0x0000_0002;

    #[link(name = "bcrypt")]
    unsafe extern "system" {
        fn BCryptGenRandom(alg: *mut c_void, buf: *mut u8, len: u32, flags: u32) -> i32;
    }

    pub fn fill(buf: &mut [u8]) -> Result<(), i32> {
        for chunk in buf.chunks_mut(u32::MAX as usize) {
            // SAFETY : le tampon est valide et sa taille est exacte.
            let st = unsafe {
                BCryptGenRandom(core::ptr::null_mut(), chunk.as_mut_ptr(), chunk.len() as u32, BCRYPT_USE_SYSTEM_PREFERRED_RNG)
            };
            if st != 0 {
                return Err(st);
            }
        }
        Ok(())
    }
}

#[cfg(unix)]
mod imp {
    use std::io::Read;

    pub fn fill(buf: &mut [u8]) -> Result<(), std::io::Error> {
        std::fs::File::open("/dev/urandom")?.read_exact(buf)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn deux_tirages_differents() {
        let (mut a, mut b) = ([0u8; 32], [0u8; 32]);
        super::fill(&mut a);
        super::fill(&mut b);
        assert_ne!(a, b);
        assert_ne!(a, [0u8; 32]);
    }
}
