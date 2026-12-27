import type { ReactNode } from "react";
import styles from "./Notice.module.css";

type Props = {
  /** An error interrupts screen readers; information waits for its turn. */
  tone?: "info" | "error";
  children: ReactNode;
};

export function Notice({ tone = "info", children }: Props) {
  const isError = tone === "error";

  return (
    <p
      role={isError ? "alert" : "status"}
      className={`${styles.notice} ${isError ? styles.error : ""}`}
    >
      {children}
    </p>
  );
}
