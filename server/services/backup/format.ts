import { constants, createCipheriv, createDecipheriv, createPrivateKey, createPublicKey, privateDecrypt, publicEncrypt, randomBytes, type KeyObject } from "node:crypto";

/**
 * Định dạng file sao lưu: "CFOPBAK1", 2 byte độ dài khóa bọc, khóa AES bọc bằng RSA-OAEP (SHA-256),
 * IV 12 byte, tag 16 byte, rồi nội dung mã hóa AES-256-GCM. Máy chủ chỉ giữ khóa công khai,
 * nên chỉ người giữ file khóa riêng mới mở được.
 */
const MAGIC = Buffer.from("CFOPBAK1", "ascii");
const IV_BYTES = 12;
const TAG_BYTES = 16;
const MIN_MODULUS_BITS = 3072;
const OAEP = { padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: "sha256" } as const;

/** Nhận PEM, hoặc base64 của khóa dạng DER (SPKI) cho gọn khi đặt trong biến môi trường. */
export function parseBackupPublicKey(value: string): KeyObject {
  const text = value.trim();
  if (text.includes("PRIVATE KEY")) throw new Error("BACKUP_KEY_IS_PRIVATE");
  const key = text.startsWith("-----")
    ? createPublicKey(text)
    : createPublicKey({ key: Buffer.from(text, "base64"), format: "der", type: "spki" });
  if (key.asymmetricKeyType !== "rsa" || (key.asymmetricKeyDetails?.modulusLength ?? 0) < MIN_MODULUS_BITS) throw new Error("BACKUP_KEY_WEAK");
  return key;
}

export function encryptBackup(data: Buffer, publicKey: string): Buffer {
  const aesKey = randomBytes(32);
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", aesKey, iv);
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  const wrapped = publicEncrypt({ key: parseBackupPublicKey(publicKey), ...OAEP }, aesKey);
  const length = Buffer.alloc(2);
  length.writeUInt16BE(wrapped.length);
  return Buffer.concat([MAGIC, length, wrapped, iv, cipher.getAuthTag(), body]);
}

export function decryptBackup(file: Buffer, privateKeyPem: string): Buffer {
  if (!file.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("BACKUP_FILE_UNKNOWN");
  let offset = MAGIC.length;
  const length = file.readUInt16BE(offset);
  offset += 2;
  const wrapped = file.subarray(offset, (offset += length));
  const iv = file.subarray(offset, (offset += IV_BYTES));
  const tag = file.subarray(offset, (offset += TAG_BYTES));
  const aesKey = privateDecrypt({ key: createPrivateKey(privateKeyPem), ...OAEP }, wrapped);
  const decipher = createDecipheriv("aes-256-gcm", aesKey, iv, { authTagLength: TAG_BYTES });
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(file.subarray(offset)), decipher.final()]);
}
