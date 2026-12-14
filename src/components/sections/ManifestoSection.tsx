import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { manifestoContent } from "@/content/manifesto";
import { SectionHeader } from "@/components/SectionHeader";
import { getIcon } from "@/components/icons";
import { CtaLink } from "@/components/CtaLink";

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5 } }
};

const staggerContainer = {
  animate: {
    transition: {
      staggerChildren: 0.15
    }
  }
};

export const ManifestoSection = () => {
  return (
    <section id="mission" className="py-20 scroll-mt-24">
      <div className="container mx-auto px-4 max-w-6xl">
        <SectionHeader
          badge={manifestoContent.mission.badge}
          title={manifestoContent.mission.title}
          description={manifestoContent.mission.description}
          className="mb-20"
        />

        <div className="grid lg:grid-cols-2 gap-12 lg:gap-8">
          {manifestoContent.columns.map((column) => {
            const ColumnIcon = getIcon(column.icon);
            return (
              <div key={column.title}>
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6 }}
                  className="mb-8"
                >
                  <div className="flex items-center gap-3 mb-3">
                    {ColumnIcon && <ColumnIcon className="w-7 h-7 text-primary shrink-0" />}
                    <h3 className="text-2xl md:text-3xl font-bold text-foreground">
                      {column.title}
                    </h3>
                  </div>
                  <p className="text-muted-foreground leading-relaxed lg:min-h-[4.875rem]">
                    {column.description}
                  </p>
                </motion.div>

                <motion.div
                  variants={staggerContainer}
                  initial="initial"
                  whileInView="animate"
                  viewport={{ once: true, amount: 0.2 }}
                  className="space-y-4"
                >
                  {column.principles.map((principle) => {
                    const Icon = getIcon(principle.icon);
                    return (
                      <motion.div
                        key={principle.title}
                        variants={fadeInUp}
                        className="relative group"
                      >
                        <div className="relative bg-card border border-border p-6 hover:border-primary group-hover:shadow-[4px_4px_0_0_hsl(var(--primary))] transition-[border-color,box-shadow] duration-150">
                          <div className="flex items-start gap-4">
                            {Icon && (
                              <div className="p-2.5 border border-primary/50">
                                <Icon className="w-6 h-6 text-primary" />
                              </div>
                            )}
                            <div className="flex-1">
                              <h4 className="text-xl mb-2 text-foreground">
                                {principle.title}
                              </h4>
                              <p className="text-muted-foreground leading-relaxed">
                                {principle.description}
                              </p>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>
              </div>
            );
          })}
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="mt-12 flex flex-col sm:flex-row gap-4 justify-center"
        >
          <CtaLink
            href={manifestoContent.cta.url}
            icon={getIcon(manifestoContent.cta.icon) ?? undefined}
          >
            {manifestoContent.cta.label}
          </CtaLink>
          <CtaLink
            href={manifestoContent.manifestiCta.url}
            variant="secondary"
            icon={ArrowRight}
            iconEnd
          >
            {manifestoContent.manifestiCta.label}
          </CtaLink>
        </motion.div>
      </div>
    </section>
  );
};
