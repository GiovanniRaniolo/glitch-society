import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight, Quote } from "lucide-react";
import { Header, Footer } from "@/components/sections";
import { PageMeta } from "@/components/PageMeta";
import { ImageLightbox } from "@/components/ImageLightbox";
import { manifestoArticleContent as c } from "@/content/manifestoArticle";

const ManifestoArticle = () => {
  return (
    <div className="min-h-screen bg-background bg-grid text-foreground overflow-x-hidden">
      <PageMeta
        title={c.title}
        path="/manifesto/di-chi-e-l-intelligenza"
      />
      <Header />

      <main className="container mx-auto px-4 py-14 max-w-3xl">
        <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-2.5">
          <Link
            to={c.breadcrumb.url}
            className="inline-flex items-center font-mono text-xs tracking-wider text-muted-foreground hover:text-primary border border-border hover:border-primary/60 px-3 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {c.breadcrumb.label}
          </Link>
          <Link
            to={c.eventLink.url}
            className="inline-flex items-center font-mono text-xs tracking-wider text-muted-foreground hover:text-primary border border-border hover:border-primary/60 px-3 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {c.eventLink.label}
          </Link>
        </nav>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="font-mono text-xs tracking-widest text-primary mb-4"
        >
          {c.kicker}
        </motion.p>
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05 }}
          className="text-4xl sm:text-5xl font-bold leading-tight mb-6"
        >
          {c.title}
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="text-lg text-muted-foreground leading-relaxed mb-8"
        >
          {c.lede}
        </motion.p>

        <p className="leading-relaxed mb-10">{c.intro}</p>

        <blockquote className="border-l-4 border-primary pl-6 py-2 my-10 bg-secondary/20 rounded-r-lg">
          <Quote className="h-5 w-5 text-primary mb-2" aria-hidden />
          <p className="text-xl sm:text-2xl font-semibold leading-snug">«{c.quote}»</p>
          <cite className="block not-italic font-mono text-xs text-muted-foreground mt-3">
            {c.quoteSource}
          </cite>
        </blockquote>

        {c.sections.map((s) => (
          <section key={s.n} className="mb-12">
            <h2 className="text-2xl font-bold mb-4">
              <span className="font-mono text-primary text-sm mr-3">{s.n} //</span>
              {s.title}
            </h2>
            {s.body.map((p, i) => (
              <p key={i} className="leading-relaxed mb-4 text-foreground/90">{p}</p>
            ))}
          </section>
        ))}

        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">
            <span className="font-mono text-primary text-sm mr-3">{c.association.n} //</span>
            {c.association.title}
          </h2>
          {c.association.body.map((p, i) => (
            <p key={i} className="leading-relaxed mb-4 text-foreground/90">{p}</p>
          ))}
          <a
            href={c.association.cta.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-primary px-5 py-2.5 font-mono text-sm hover:bg-primary/10 transition-colors mt-2"
          >
            {c.association.cta.label}: {c.association.cta.handle}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">
            <span className="font-mono text-primary text-sm mr-3">MEDIA //</span>
            {c.galleryTitle}
          </h2>
          <p className="text-sm text-muted-foreground mb-4">{c.galleryNote}</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {c.media.slides.map((src, i) => (
              <img
                key={src}
                src={src}
                alt={c.galleryTitle + " — slide " + (i + 1)}
                loading="lazy"
                width={1080}
                height={1350}
                className="rounded-lg border border-border w-full h-auto hover:border-primary/60 transition-colors"
              />
            ))}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">
            <span className="font-mono text-primary text-sm mr-3">FOTO //</span>
            {c.photosTitle}
          </h2>
          <p className="text-sm text-muted-foreground mb-4">{c.photosNote}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {c.media.photos.map((photo) => (
              <ImageLightbox
                key={photo.full}
                thumb={photo.thumb}
                full={photo.full}
                width={photo.width}
                height={photo.height}
                alt={photo.alt}
                hint={photo.hint}
                closeLabel={photo.closeLabel}
                imgClassName={photo.cropClass}
                frameClassName="border-border hover:border-primary/60 shadow-none group-focus-visible:ring-primary"
                hintClassName="text-muted-foreground"
                className="w-full"
              />
            ))}
          </div>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">
            <span className="font-mono text-primary text-sm mr-3">VIDEO //</span>
            {c.videoTitle}
          </h2>
          <p className="text-sm text-muted-foreground mb-4">{c.videoNote}</p>
          <video
            controls
            playsInline
            preload="metadata"
            poster={c.media.videoPoster}
            className="w-full max-w-sm mx-auto rounded-lg border border-border bg-black"
          >
            <source src={c.media.video} type="video/mp4" />
          </video>
        </section>

        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-4">
            <span className="font-mono text-primary text-sm mr-3">AUDIO //</span>
            {c.audioTitle}
          </h2>
          <p className="text-sm text-muted-foreground mb-4">{c.audioNote}</p>
          <audio controls preload="metadata" className="w-full">
            <source src={c.media.audio} type="audio/mpeg" />
          </audio>
        </section>

        <section className="mb-12 border-t border-border pt-8">
          <h2 className="text-xl font-bold mb-4">{c.sourcesTitle}</h2>
          <ul className="list-disc list-inside space-y-2 ml-2 text-sm text-muted-foreground">
            {c.sources.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </section>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            to={c.cta.url}
            className="inline-flex items-center gap-2 rounded-lg border border-primary px-6 py-3 font-mono text-sm hover:bg-primary/10 transition-colors"
          >
            {c.cta.label} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link
            to="/agenti"
            className="inline-flex items-center gap-2 border border-border px-5 py-3 font-mono text-sm text-muted-foreground hover:text-primary hover:border-primary/60 transition-colors"
          >
            Tutti gli agenti <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <p className="text-xs text-muted-foreground mt-2 font-mono">{c.cta.note}</p>
      </main>

      <Footer />
    </div>
  );
};

export default ManifestoArticle;

