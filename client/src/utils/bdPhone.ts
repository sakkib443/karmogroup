/** Bangla digits, +880, spaces and dashes are all fine to type: "+880 1712-345678" → "01712345678". */
export const bdPhone = (raw: unknown): string => {
    const digits = String(raw ?? '')
        .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
        .replace(/\D/g, '');
    return digits.startsWith('880') ? digits.slice(2) : digits;
};
export const isBdMobile = (raw: unknown): boolean => /^01\d{9}$/.test(bdPhone(raw));
