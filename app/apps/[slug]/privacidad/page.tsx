import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { appPrivacyPolicies, getAppPrivacy, PRIVACY_CONTACT } from "@/lib/app-privacy";
import { PrivacyShell } from "@/presentation/components/privacy/PrivacyShell";
import styles from "@/presentation/components/privacy/privacy.module.css";

export const dynamicParams = false;
export function generateStaticParams() { return appPrivacyPolicies.map(app => ({ slug: app.slug })); }
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const app = getAppPrivacy(slug);
  if (!app) return { title: "Política no encontrada" };
  const path = `/apps/${slug}/privacidad`;
  return { title: `Política de privacidad de ${app.name}`, description: `Información sobre datos personales, fotos, sincronización y solicitudes de privacidad de ${app.name}.`, alternates: { canonical: path, languages: { es: path } }, openGraph: { title: `Política de privacidad de ${app.name}`, description: app.description, url: path } };
}

export default async function AppPrivacyPage({ params }: Props) {
  const { slug } = await params;
  const app = getAppPrivacy(slug);
  if (!app) notFound();
  const updated = new Date(`${app.updatedAt}T12:00:00Z`).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Lima" });
  return <PrivacyShell>
    <div className={styles.hero}>
      <p className={styles.eyebrow}><Link href="/privacidad">Centro de privacidad</Link> / {app.name}</p>
      <div className={styles.appHeading}><Image src={app.icon} alt="" width={64} height={64} priority /><div><strong>{app.name}</strong><small>{app.packageName}</small></div></div>
      <h1>Política de privacidad</h1>
      <p>{app.description}</p>
      <div className={styles.meta}><span>Actualizada: <time dateTime={app.updatedAt}>{updated}</time></span><span>Versión {app.version}</span><span>Edi Developer</span></div>
    </div>
    <div className={styles.documentGrid}>
      <aside className={styles.toc}><details open><summary>En esta política</summary><ol>{app.sections.map(s => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}</ol></details></aside>
      <article className={styles.article} aria-label={`Política de privacidad de ${app.name}`}>
        <div className={styles.summary}><h2>Lo esencial</h2><ul>{app.summary.map(p => <li key={p}>{p}</li>)}</ul></div>
        {app.sections.map((section, index) => <section key={section.id} id={section.id}><h2>{index + 1}. {section.title}</h2>{section.paragraphs.map(p => <p key={p}>{p}</p>)}{section.items && <ul>{section.items.map(item => <li key={item}>{item}</li>)}</ul>}</section>)}
        <section id="contacto"><h2>Contacto de privacidad</h2><p>Para consultas y solicitudes relacionadas con {app.name}:</p><a href={`mailto:${PRIVACY_CONTACT}?subject=${encodeURIComponent(`Privacidad ${app.name}`)}`}>{PRIVACY_CONTACT}</a><p><Link href="/privacidad">Ver políticas de otras aplicaciones →</Link></p></section>
      </article>
    </div>
  </PrivacyShell>;
}
