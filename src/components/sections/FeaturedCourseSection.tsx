import { motion } from 'framer-motion'
import { featuredCourseContent } from '@/content/featuredCourse'
import { SectionHeader } from '@/components/SectionHeader'
import { UpcomingEventCard } from '@/components/events/UpcomingEventCard'

export const FeaturedCourseSection = () => {
  const { anchor, badge } = featuredCourseContent

  return (
    <section id={anchor} className="pt-0 pb-20 relative overflow-hidden scroll-mt-24">
      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="max-w-6xl mx-auto"
        >
          <SectionHeader badge={badge} className="mb-10" />
          <UpcomingEventCard mode="home" />
        </motion.div>
      </div>
    </section>
  )
}
