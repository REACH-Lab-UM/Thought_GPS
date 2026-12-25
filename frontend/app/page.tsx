"use client";

import { useEffect } from "react";

import { getMe } from "@/lib/api";

// The bare root path reveals nothing about study condition. It just resolves the
// signed-in user to their assigned route (/x or /y), or sends them to /login.
export default function RootRedirect() {
  useEffect(() => {
    getMe()
      .then((response) => {
        const isBaseline =
          response.user.role !== "admin" && response.user.study_condition === "baseline";
        window.location.href = isBaseline ? "/y" : "/x";
      })
      .catch(() => {
        window.location.href = "/login";
      });
  }, []);

  return null;
}
