"use client";
import { useEffect } from "react";
import { segnaLette } from "./azioni";

/** Aprendo la pagina delle notifiche, le segna come lette (e si azzera la campanella). */
export function SegnaLette({ daSegnare }: { daSegnare: boolean }) {
  useEffect(() => {
    if (daSegnare) void segnaLette();
  }, [daSegnare]);
  return null;
}
