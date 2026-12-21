//! SHA-3 et SHAKE (FIPS 202), écrits à la main pour ne dépendre de rien.
//!
//! ML-KEM utilise quatre fonctions de cette famille (FIPS 203, section 4.1) :
//! SHA3-256, SHA3-512, SHAKE128 et SHAKE256. Toutes reposent sur la même
//! permutation, `Keccak-f[1600]`, appliquée à un état de 25 mots de 64 bits.
//!
//! Le principe de l'« éponge » : on absorbe le message par blocs de `rate`
//! octets (XOR dans l'état puis permutation), puis on essore la sortie par
//! blocs de `rate` octets (lecture de l'état puis permutation).

const RC: [u64; 24] = [
    0x0000000000000001, 0x0000000000008082, 0x800000000000808A, 0x8000000080008000,
    0x000000000000808B, 0x0000000080000001, 0x8000000080008081, 0x8000000000008009,
    0x000000000000008A, 0x0000000000000088, 0x0000000080008009, 0x000000008000000A,
    0x000000008000808B, 0x800000000000008B, 0x8000000000008089, 0x8000000000008003,
    0x8000000000008002, 0x8000000000000080, 0x000000000000800A, 0x800000008000000A,
    0x8000000080008081, 0x8000000000008080, 0x0000000080000001, 0x8000000080008008,
];

/// Décalages de rotation, indexés par x + 5y.
/// Ordre de parcours de π (cases visitées à partir de la case 1) et
/// rotations ρ correspondantes.
const PI: [usize; 24] = [10, 7, 11, 17, 18, 3, 5, 16, 8, 21, 24, 4, 15, 23, 19, 13, 12, 2, 20, 14, 22, 9, 6, 1];
const ROT: [u32; 24] = [1, 3, 6, 10, 15, 21, 28, 36, 45, 55, 2, 14, 27, 41, 56, 8, 25, 43, 62, 18, 39, 61, 20, 44];

/// La permutation `Keccak-f[1600]` : 24 tours de cinq étapes.
fn keccak_f(a: &mut [u64; 25]) {
    for rc in RC {
        // θ : chaque colonne est mélangée avec ses deux voisines.
        let mut c = [0u64; 5];
        for x in 0..5 {
            c[x] = a[x] ^ a[x + 5] ^ a[x + 10] ^ a[x + 15] ^ a[x + 20];
        }
        for x in 0..5 {
            let d = c[(x + 4) % 5] ^ c[(x + 1) % 5].rotate_left(1);
            for y in 0..5 {
                a[x + 5 * y] ^= d;
            }
        }
        // ρ et π : rotation de chaque mot, puis déplacement dans la grille.
        // On suit le cycle de π à partir de la case 1, sans tableau auxiliaire.
        let mut prec = a[1];
        for i in 0..24 {
            let j = PI[i];
            let t = a[j];
            a[j] = prec.rotate_left(ROT[i]);
            prec = t;
        }
        // χ : la seule étape non linéaire.
        for y in 0..5 {
            let l = [a[5 * y], a[5 * y + 1], a[5 * y + 2], a[5 * y + 3], a[5 * y + 4]];
            for x in 0..5 {
                a[x + 5 * y] = l[x] ^ (!l[(x + 1) % 5] & l[(x + 2) % 5]);
            }
        }
        // ι : une constante pour casser la symétrie entre les tours.
        a[0] ^= rc;
    }
}

/// Une éponge Keccak, avec absorption puis essorage incrémentaux.
#[derive(Clone)]
pub struct Sponge {
    state: [u64; 25],
    rate: usize,
    pos: usize,
    suffix: u8,
    squeezing: bool,
}

impl Sponge {
    fn new(rate: usize, suffix: u8) -> Self {
        Sponge { state: [0; 25], rate, pos: 0, suffix, squeezing: false }
    }

    fn xor_byte(&mut self, i: usize, b: u8) {
        self.state[i / 8] ^= (b as u64) << (8 * (i % 8));
    }

    fn get_byte(&self, i: usize) -> u8 {
        (self.state[i / 8] >> (8 * (i % 8))) as u8
    }

    pub fn absorb(&mut self, data: &[u8]) {
        assert!(!self.squeezing, "absorption après le début de l'essorage");
        let mut data = data;
        while !data.is_empty() {
            // Mots entiers de 8 octets quand c'est possible, octet par octet sinon.
            if self.pos % 8 == 0 && data.len() >= 8 && self.pos + 8 <= self.rate {
                self.state[self.pos / 8] ^= u64::from_le_bytes(data[..8].try_into().unwrap());
                self.pos += 8;
                data = &data[8..];
            } else {
                self.xor_byte(self.pos, data[0]);
                self.pos += 1;
                data = &data[1..];
            }
            if self.pos == self.rate {
                keccak_f(&mut self.state);
                self.pos = 0;
            }
        }
    }

    /// Bourrage : le suffixe de domaine (SHA-3 ou SHAKE), puis le bit final.
    fn finish(&mut self) {
        self.xor_byte(self.pos, self.suffix);
        self.xor_byte(self.rate - 1, 0x80);
        keccak_f(&mut self.state);
        self.pos = 0;
        self.squeezing = true;
    }

    pub fn squeeze(&mut self, out: &mut [u8]) {
        if !self.squeezing {
            self.finish();
        }
        let mut out = out;
        while !out.is_empty() {
            if self.pos == self.rate {
                keccak_f(&mut self.state);
                self.pos = 0;
            }
            if self.pos % 8 == 0 && out.len() >= 8 && self.pos + 8 <= self.rate {
                out[..8].copy_from_slice(&self.state[self.pos / 8].to_le_bytes());
                self.pos += 8;
                out = &mut out[8..];
            } else {
                out[0] = self.get_byte(self.pos);
                self.pos += 1;
                out = &mut out[1..];
            }
        }
    }

    /// Efface l'état (il peut contenir des secrets).
    pub fn wipe(&mut self) {
        for w in self.state.iter_mut() {
            // Écriture volatile : le compilateur ne peut pas la supprimer.
            unsafe { core::ptr::write_volatile(w, 0) };
        }
    }
}

impl Drop for Sponge {
    fn drop(&mut self) {
        self.wipe();
    }
}

pub fn shake128() -> Sponge {
    Sponge::new(168, 0x1F)
}

pub fn shake256() -> Sponge {
    Sponge::new(136, 0x1F)
}

pub fn sha3_256(parts: &[&[u8]]) -> [u8; 32] {
    let mut s = Sponge::new(136, 0x06);
    for p in parts {
        s.absorb(p);
    }
    let mut out = [0u8; 32];
    s.squeeze(&mut out);
    out
}

pub fn sha3_512(parts: &[&[u8]]) -> [u8; 64] {
    let mut s = Sponge::new(72, 0x06);
    for p in parts {
        s.absorb(p);
    }
    let mut out = [0u8; 64];
    s.squeeze(&mut out);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn hex(b: &[u8]) -> String {
        b.iter().map(|x| format!("{x:02x}")).collect()
    }

    /// Valeurs de référence publiées (FIPS 202, exemples du NIST).
    #[test]
    fn vecteurs_connus() {
        assert_eq!(
            hex(&sha3_256(&[b""])),
            "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a"
        );
        assert_eq!(
            hex(&sha3_256(&[b"abc"])),
            "3a985da74fe225b2045c172d6bd390bd855f086e3e9d525b46bfe24511431532"
        );
        assert_eq!(
            hex(&sha3_512(&[b"abc"])),
            "b751850b1a57168a5693cd924b6b096e08f621827444f70d884f5d0240d2712e\
             10e116e9192af3c91a7ec57647e3934057340b4cf408d5a56592f8274eec53f0"
        );
        let mut s = shake128();
        s.absorb(b"");
        let mut o = [0u8; 32];
        s.squeeze(&mut o);
        assert_eq!(hex(&o), "7f9c2ba4e88f827d616045507605853ed73b8093f6efbc88eb1a6eacfa66ef26");
        let mut s = shake256();
        s.absorb(b"");
        let mut o = [0u8; 32];
        s.squeeze(&mut o);
        assert_eq!(hex(&o), "46b9dd2b0ba88d13233b3feb743eeb243fcd52ea62b81b82b50c27646ed5762f");
    }

    /// L'essorage par petits morceaux donne la même sortie qu'en une fois.
    #[test]
    fn essorage_incremental() {
        let msg: Vec<u8> = (0..500u32).map(|i| i as u8).collect();
        let mut a = shake128();
        a.absorb(&msg);
        let mut tout = [0u8; 1000];
        a.squeeze(&mut tout);
        let mut b = shake128();
        b.absorb(&msg[..7]);
        b.absorb(&msg[7..]);
        let mut morceaux = Vec::new();
        for n in [3usize, 168, 1, 500, 328] {
            let mut t = vec![0u8; n];
            b.squeeze(&mut t);
            morceaux.extend(t);
        }
        assert_eq!(&tout[..], &morceaux[..]);
    }
}
