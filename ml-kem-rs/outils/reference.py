"""Seconde implémentation de ML-KEM, en Python, recopiée ligne à ligne des
algorithmes de FIPS 203 (sans optimisation), pour contrôler la version Rust.

Elle utilise hashlib (SHA-3 et SHAKE de la bibliothèque standard), donc une
autre implémentation de Keccak que celle du projet.

Usage : python outils/reference.py < sorties_rust.txt
Chaque ligne d'entrée : <jeu> <d> <z> <m> <ek> <dk> <c> <k> (hexadécimal),
produite par `cargo run --example controle`.
"""

import hashlib
import sys

Q = 3329
N = 256
JEUX = {
    "ML-KEM-512": (2, 3, 2, 10, 4),
    "ML-KEM-768": (3, 2, 2, 10, 4),
    "ML-KEM-1024": (4, 2, 2, 11, 5),
}


def bitrev7(i):
    return int(f"{i:07b}"[::-1], 2)


ZETA = [pow(17, bitrev7(i), Q) for i in range(128)]
GAMMA = [pow(17, 2 * bitrev7(i) + 1, Q) for i in range(128)]

H = lambda s: hashlib.sha3_256(s).digest()
G = lambda s: (lambda h: (h[:32], h[32:]))(hashlib.sha3_512(s).digest())
J = lambda s: hashlib.shake_256(s).digest(32)
PRF = lambda eta, s, b: hashlib.shake_256(s + bytes([b])).digest(64 * eta)


def bits_to_bytes(b):
    return bytes(sum(b[8 * i + j] << j for j in range(8)) for i in range(len(b) // 8))


def bytes_to_bits(B):
    return [(B[i // 8] >> (i % 8)) & 1 for i in range(8 * len(B))]


def byte_encode(F, d):  # algorithme 5
    b = []
    for a in F:
        for _ in range(d):
            b.append(a % 2)
            a //= 2
    return bits_to_bytes(b)


def byte_decode(B, d):  # algorithme 6
    m = 2**d if d < 12 else Q
    b = bytes_to_bits(B)
    return [sum(b[i * d + j] << j for j in range(d)) % m for i in range(N)]


def compress(x, d):
    # arrondi(2^d x / q) avec des entiers exacts
    return ((2 * x * 2**d + Q) // (2 * Q)) % 2**d


def decompress(y, d):
    return (2 * Q * y + 2**d) // (2 * 2**d)


def sample_ntt(B):  # algorithme 7, en lisant un long flux SHAKE128
    flux = hashlib.shake_128(B).digest(3 * 1000)
    a, j, i = [], 0, 0
    while len(a) < N:
        C = flux[i : i + 3]
        i += 3
        d1 = C[0] + 256 * (C[1] % 16)
        d2 = C[1] // 16 + 16 * C[2]
        if d1 < Q:
            a.append(d1)
        if d2 < Q and len(a) < N:
            a.append(d2)
    return a


def cbd(B, eta):  # algorithme 8
    b = bytes_to_bits(B)
    return [
        (sum(b[2 * i * eta + j] for j in range(eta)) - sum(b[2 * i * eta + eta + j] for j in range(eta))) % Q
        for i in range(N)
    ]


def ntt(f):  # algorithme 9
    f = list(f)
    i, ln = 1, 128
    while ln >= 2:
        for start in range(0, N, 2 * ln):
            z = ZETA[i]
            i += 1
            for j in range(start, start + ln):
                t = z * f[j + ln] % Q
                f[j + ln] = (f[j] - t) % Q
                f[j] = (f[j] + t) % Q
        ln //= 2
    return f


def ntt_inv(f):  # algorithme 10
    f = list(f)
    i, ln = 127, 2
    while ln <= 128:
        for start in range(0, N, 2 * ln):
            z = ZETA[i]
            i -= 1
            for j in range(start, start + ln):
                t = f[j]
                f[j] = (t + f[j + ln]) % Q
                f[j + ln] = z * (f[j + ln] - t) % Q
        ln *= 2
    return [x * 3303 % Q for x in f]


def mul_ntt(f, g):  # algorithmes 11 et 12
    h = []
    for i in range(128):
        a0, a1, b0, b1 = f[2 * i], f[2 * i + 1], g[2 * i], g[2 * i + 1]
        h += [(a0 * b0 + a1 * b1 * GAMMA[i]) % Q, (a0 * b1 + a1 * b0) % Q]
    return h


add = lambda f, g: [(x + y) % Q for x, y in zip(f, g)]


def dot(u, v):
    acc = [0] * N
    for x, y in zip(u, v):
        acc = add(acc, mul_ntt(x, y))
    return acc


def pke_keygen(d, k, eta1):  # algorithme 13
    rho, sigma = G(d + bytes([k]))
    A = [[sample_ntt(rho + bytes([j, i])) for j in range(k)] for i in range(k)]
    s = [ntt(cbd(PRF(eta1, sigma, i), eta1)) for i in range(k)]
    e = [ntt(cbd(PRF(eta1, sigma, k + i), eta1)) for i in range(k)]
    t = [add(dot(A[i], s), e[i]) for i in range(k)]
    return b"".join(byte_encode(x, 12) for x in t) + rho, b"".join(byte_encode(x, 12) for x in s)


def pke_encrypt(ek, m, r, k, eta1, eta2, du, dv):  # algorithme 14
    t = [byte_decode(ek[384 * i : 384 * (i + 1)], 12) for i in range(k)]
    rho = ek[384 * k :]
    A = [[sample_ntt(rho + bytes([j, i])) for j in range(k)] for i in range(k)]
    y = [ntt(cbd(PRF(eta1, r, i), eta1)) for i in range(k)]
    e1 = [cbd(PRF(eta2, r, k + i), eta2) for i in range(k)]
    e2 = cbd(PRF(eta2, r, 2 * k), eta2)
    u = [add(ntt_inv(dot([A[j][i] for j in range(k)], y)), e1[i]) for i in range(k)]
    mu = [decompress(b, 1) for b in byte_decode(m, 1)]
    v = add(add(ntt_inv(dot(t, y)), e2), mu)
    c1 = b"".join(byte_encode([compress(x, du) for x in ui], du) for ui in u)
    return c1 + byte_encode([compress(x, dv) for x in v], dv)


def pke_decrypt(dk, c, k, du, dv):  # algorithme 15
    u = [[decompress(x, du) for x in byte_decode(c[32 * du * i : 32 * du * (i + 1)], du)] for i in range(k)]
    v = [decompress(x, dv) for x in byte_decode(c[32 * du * k :], dv)]
    s = [byte_decode(dk[384 * i : 384 * (i + 1)], 12) for i in range(k)]
    w = [(a - b) % Q for a, b in zip(v, ntt_inv(dot(s, [ntt(x) for x in u])))]
    return byte_encode([compress(x, 1) for x in w], 1)


def keygen(d, z, P):  # algorithme 16
    k, eta1 = P[0], P[1]
    ek, dkp = pke_keygen(d, k, eta1)
    return ek, dkp + ek + H(ek) + z


def encaps(ek, m, P):  # algorithme 17
    K, r = G(m + H(ek))
    return K, pke_encrypt(ek, m, r, *P)


def decaps(dk, c, P):  # algorithme 18
    k, _, _, du, dv = P
    dkp, ekp, h, z = dk[: 384 * k], dk[384 * k : 768 * k + 32], dk[768 * k + 32 : 768 * k + 64], dk[768 * k + 64 :]
    m2 = pke_decrypt(dkp, c, k, du, dv)
    K2, r2 = G(m2 + h)
    return K2 if pke_encrypt(ekp, m2, r2, *P) == c else J(z + c)


def main():
    ok = 0
    for ligne in sys.stdin:
        if not ligne.strip():
            continue
        jeu, *hx = ligne.split()
        d, z, m, ek, dk, c, k = map(bytes.fromhex, hx)
        P = JEUX[jeu]
        ek2, dk2 = keygen(d, z, P)
        k2, c2 = encaps(ek2, m, P)
        assert (ek2, dk2) == (ek, dk), f"génération différente ({jeu})"
        assert (k2, c2) == (k, c), f"encapsulation différente ({jeu})"
        assert decaps(dk2, c2, P) == k2, f"décapsulation incohérente ({jeu})"
        bad = bytearray(c2)
        bad[0] ^= 1
        assert decaps(dk2, bytes(bad), P) == J(z + bytes(bad)), "rejet implicite"
        ok += 1
    print(f"{ok} cas identiques entre Rust et la référence Python")


if __name__ == "__main__":
    main()
