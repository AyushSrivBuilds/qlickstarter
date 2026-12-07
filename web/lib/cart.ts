"use client";
// Q Cart basket. The basket lives on this device; prices, stock and balances are always checked by the server
// when an item is redeemed, so nothing here can change what a member is charged.
import { useEffect, useState } from "react";

const KEY = "qs_cart";
export type CartLine = { id: number; title: string; cost: number };

export function readCart(): CartLine[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(KEY) || "[]"); } catch { return []; }
}
function write(lines: CartLine[]) {
  try { localStorage.setItem(KEY, JSON.stringify(lines)); } catch {}
  window.dispatchEvent(new Event("qs-cart"));
}
export const addToCart = (l: CartLine) => { const c = readCart(); if (!c.some(x => x.id === l.id)) write([...c, l]); };
export const removeFromCart = (id: number) => write(readCart().filter(x => x.id !== id));
export const clearCart = () => write([]);

export function useCart() {
  const [lines, setLines] = useState<CartLine[]>([]);
  useEffect(() => {
    const sync = () => setLines(readCart());
    sync();
    window.addEventListener("qs-cart", sync); window.addEventListener("storage", sync);
    return () => { window.removeEventListener("qs-cart", sync); window.removeEventListener("storage", sync); };
  }, []);
  return lines;
}
