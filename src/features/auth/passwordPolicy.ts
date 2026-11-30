export const passwordRequirements = 'Gunakan minimal 15 karakter dan maksimal 72 byte. Kata sandi tidak boleh hanya berisi spasi.';

export function isValidNewPassword(password: string): boolean {
  return Array.from(password).length >= 15 &&
    new TextEncoder().encode(password).length <= 72 &&
    /\P{White_Space}/u.test(password);
}
