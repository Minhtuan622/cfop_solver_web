/** Cặp khóa sao lưu tạo ngay trên máy quản trị viên: khóa riêng tải về máy, máy chủ chỉ nhận khóa công khai. */
export type BackupKeyFile = { publicKey: string; privateKey: string; fileName: string };

function pem(label: "PUBLIC KEY" | "PRIVATE KEY", bytes: ArrayBuffer) {
  const base64 = btoa(String.fromCharCode(...new Uint8Array(bytes)));
  return `-----BEGIN ${label}-----\n${base64.match(/.{1,64}/g)!.join("\n")}\n-----END ${label}-----\n`;
}

export async function createBackupKeyPair(now: Date): Promise<BackupKeyFile> {
  const pair = await crypto.subtle.generateKey(
    { name: "RSA-OAEP", modulusLength: 4096, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["encrypt", "decrypt"]
  );
  const [spki, pkcs8] = await Promise.all([crypto.subtle.exportKey("spki", pair.publicKey), crypto.subtle.exportKey("pkcs8", pair.privateKey)]);
  return {
    publicKey: pem("PUBLIC KEY", spki),
    privateKey: pem("PRIVATE KEY", pkcs8),
    fileName: `cfop-khoa-sao-luu-${now.toISOString().slice(0, 10)}.pem`,
  };
}
