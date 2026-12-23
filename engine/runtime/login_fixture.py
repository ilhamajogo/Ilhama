"""Minimal, localhost-only TFS 8.60 login fixture; not a game client."""
import os
import secrets
import socket
import struct
import subprocess
import sys
import time
import zlib

def receive_exact(sock, n):
    result = bytearray()
    while len(result) < n:
        chunk = sock.recv(n-len(result))
        if not chunk:
            raise RuntimeError("TFS closed connection")
        result.extend(chunk)
    return bytes(result)

def frame(body):
    payload = struct.pack("<I", zlib.adler32(body) & 0xffffffff) + body
    return struct.pack("<H", len(payload)) + payload

def parse_challenge(payload):
    if len(payload) != 12:
        raise ValueError("unexpected challenge size")
    checksum, length, opcode, stamp, nonce = struct.unpack("<IHBIB",payload)
    if length != 6 or opcode != 0x1f or checksum != zlib.adler32(payload[4:]) & 0xffffffff:
        raise ValueError("invalid challenge")
    return stamp, nonce

def string(value):
    b = value.encode("ascii")
    return struct.pack("<H",len(b)) + b

def login_body(modulus, key, password, stamp, nonce, account, character):
    plain = (b"\0" + key + b"\0" + string(account)
             + string(character) + string(password)
             + struct.pack("<IB",stamp,nonce))
    if len(key) != 16 or len(plain) > 128 or modulus.bit_length() != 1024:
        raise ValueError("invalid fixture login parameters")
    # TFS 8.60 expects a fixed-width RSA block without padding protocol.
    block = plain.ljust(128,b"\0")
    encrypted = pow(int.from_bytes(block,"big"),65537,modulus).to_bytes(128,"big")
    return struct.pack("<BHH",0x0a,2,860) + encrypted

def main():
    fixture = sys.argv[2] if len(sys.argv) == 3 else "leader"
    accounts = {"leader": ("ilhama_lab", "Ilhama Lab Adventurer"), "member": ("ilhama_lab_two", "Ilhama Lab Partner")}
    account, character = accounts[fixture]
    password = os.environ["ILHAMA_LAB_PASSWORD"]
    if len(password) != 32 or any(c not in "0123456789abcdef" for c in password):
        raise ValueError("fixture password must be random hex")
    output = subprocess.check_output(["openssl","rsa","-in",sys.argv[1],"-noout","-modulus"],text=True)
    modulus = int(output.strip().split("=",1)[1],16)
    with socket.create_connection(("127.0.0.1",17172),timeout=5) as s:
        length, = struct.unpack("<H",receive_exact(s,2))
        stamp,nonce = parse_challenge(receive_exact(s,length))
        s.sendall(frame(login_body(modulus,secrets.token_bytes(16),password,stamp,nonce,account,character)))
        # The engine-side observer, not this socket, confirms successful login.
        # Drain server output while the integration test drives the character.
        s.settimeout(0.5)
        deadline = time.monotonic()+210
        while time.monotonic() < deadline:
            try:
                if not s.recv(65536):
                    raise RuntimeError("fixture disconnected before test completed")
            except socket.timeout:
                pass
        raise RuntimeError("fixture test exceeded its deadline")

if __name__ == "__main__":
    main()
