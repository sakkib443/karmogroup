import Image from "next/image";
import Link from "next/link";
import TwoTone from "@/components/karmo/TwoTone";

/** The buying guides as cards: picture, subject, title and one line. */
export default function BlogCards({ posts, heading, lead, id = "guides", columns = "lg:grid-cols-5" }) {
  return (
    <section id={id} aria-labelledby={`${id}-heading`} className="mt-1.5 scroll-mt-28 bg-[#f7f5f1] py-14 lg:py-16">
      <div className="shell">
        <h2 id={`${id}-heading`} lang="bn" className="title-card-line text-[1.35rem] font-semibold leading-snug text-ink sm:text-[1.6rem]"><TwoTone>{heading}</TwoTone></h2>
        {lead ? <p lang="bn" className="body-copy mt-3 max-w-2xl text-[15px] leading-[1.8] text-ink/70">{lead}</p> : null}
        <ul lang="bn" className={`mt-7 grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 ${columns}`}>
          {posts.map((p) => (
            <li key={p.slug} className="group relative flex flex-col bg-white">
              <div className="relative aspect-[3/2] overflow-hidden bg-ink/5">
                <Image src={p.src} alt={p.alt} fill sizes="(min-width: 1024px) 20vw, (min-width: 480px) 50vw, 100vw" className="object-cover transition-transform duration-700 group-hover:scale-[1.04]" />
              </div>
              <div className="flex flex-1 flex-col px-4 pb-5 pt-4">
                <span className="text-[12px] font-semibold text-brand">{p.tag}</span>
                <h3 className="mt-1 text-[16px] font-semibold leading-[1.5] text-ink">
                  <TwoTone><Link href={p.href} className="transition-colors after:absolute after:inset-0 group-hover:text-brand focus-visible:after:outline-2 focus-visible:after:outline-brand">{p.title}</Link></TwoTone>
                </h3>
                <p className="body-copy mt-2 text-[14px] leading-[1.7] text-ink/65">{p.excerpt}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
