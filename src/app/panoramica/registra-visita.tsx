"use client";

import { startTransition, useEffect, useRef } from "react";
import { registraVisita } from "../azioni-panoramica";

export function RegistraVisita() {
  const registrata = useRef(false);

  useEffect(() => {
    if (registrata.current) return;
    registrata.current = true;
    startTransition(() => {
      void registraVisita();
    });
  }, []);

  return null;
}
