import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./privacy.module.css";

/** HTML renderizado en servidor: los documentos se leen también sin JavaScript. */
export function PrivacyShell({ children }: { children: ReactNode }) {
  return <div className={styles.shell}>
    <a href="#contenido" className={styles.skip}>Saltar al contenido</a>
    <header className={styles.header}>
      <Link href="/" className={styles.brand} aria-label="Edi Developer, inicio"><span aria-hidden="true">▪</span> edi-developer<span>.dev</span></Link>
      <nav aria-label="Navegación de privacidad"><Link href="/apps">Aplicaciones</Link><Link href="/privacidad">Privacidad</Link></nav>
    </header>
    <main id="contenido" className={styles.main}>{children}</main>
    <footer className={styles.footer}><Link href="/">Edi Developer</Link><span>Aplicaciones · privacidad · soporte</span><Link href="/privacidad">Políticas por aplicación</Link></footer>
  </div>;
}
