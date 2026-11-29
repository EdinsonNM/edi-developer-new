import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { appPrivacyPolicies, PRIVACY_CONTACT } from "@/lib/app-privacy";
import { PrivacyShell } from "@/presentation/components/privacy/PrivacyShell";
import styles from "@/presentation/components/privacy/privacy.module.css";

export const metadata: Metadata = {
  title: "Privacidad de nuestras aplicaciones",
  description: "Políticas de privacidad, tratamiento de datos y contacto de soporte de las aplicaciones de Edi Developer.",
  alternates: { canonical: "/privacidad", languages: { es: "/privacidad" } },
  openGraph: { title: "Privacidad de nuestras aplicaciones | Edi Developer", url: "/privacidad", description: "Consulta la política específica de cada aplicación." },
};

export default function PrivacyIndex() {
  return <PrivacyShell>
    <div className={styles.hero}>
      <p className={styles.eyebrow}>Edi Developer · Centro de privacidad</p>
      <h1>Tus datos,<br />con claridad.</h1>
      <p>Cada aplicación tiene su propia forma de trabajar con información. Aquí puedes consultar qué datos utiliza, para qué los necesita y cómo contactar con nosotros.</p>
    </div>
    <div className={styles.cards}>
      {appPrivacyPolicies.map(app => <article className={styles.card} key={app.slug}>
        <Image src={app.icon} alt="" width={72} height={72} />
        <h2>{app.name}</h2><p>{app.description}</p>
        <Link href={`/apps/${app.slug}/privacidad`} className={styles.action}>Política de privacidad <span aria-hidden="true">↗</span></Link>
        <small>Actualizada el {new Date(`${app.updatedAt}T12:00:00Z`).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima" })}</small>
      </article>)}
    </div>
    <section className={styles.contact}><h2>¿Necesitas ayuda con tus datos?</h2><p>Indica el nombre de la aplicación para que podamos atender tu consulta.</p><a href={`mailto:${PRIVACY_CONTACT}`}>{PRIVACY_CONTACT}</a></section>
  </PrivacyShell>;
}
