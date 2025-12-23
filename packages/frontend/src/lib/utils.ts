import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Combines class names using clsx and tailwind-merge
 *
 * @param inputs - Class values to merge
 * @returns Merged class string
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats an Ethereum address to a shorter display format
 *
 * @param address - Full Ethereum address
 * @param chars - Number of characters to show on each end
 * @returns Formatted address string
 */
export function formatAddress(address: string, chars: number = 4): string {
  if (!address) return "";
  return `${address.slice(0, chars + 2)}...${address.slice(-chars)}`;
}

/**
 * Formats a DID to a shorter display format
 *
 * @param did - Full DID string
 * @returns Formatted DID string
 */
export function formatDID(did: string): string {
  if (!did) return "";
  const parts = did.split(":");
  if (parts.length < 3) return did;
  const address = parts[parts.length - 1];
  return `did:ethr:${formatAddress(address)}`;
}

/**
 * Copies text to clipboard
 *
 * @param text - Text to copy
 * @returns Promise that resolves when copied
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Formats a date to a readable string
 *
 * @param date - Date to format
 * @returns Formatted date string
 */
export function formatDate(date: Date | string | number): string {
  const d = new Date(date);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/**
 * Checks if a credential is expired
 *
 * @param expirationDate - Expiration date string
 * @returns True if expired
 */
export function isCredentialExpired(expirationDate?: string): boolean {
  if (!expirationDate) return false;
  return new Date(expirationDate) < new Date();
}
