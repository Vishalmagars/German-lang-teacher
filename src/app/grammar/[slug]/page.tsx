import type { Metadata } from "next";
import { notFound } from "next/navigation";
import GrammarLessonClient from "@/components/GrammarLessonClient";
import { S3_CHAPTERS, getGrammarChapterBySlug } from "@/data/s3-grammar";

interface GrammarLessonPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams(): Promise<{ slug: string }[]> {
  return S3_CHAPTERS.map((chapter) => ({
    slug: chapter.slug,
  }));
}

export async function generateMetadata({
  params,
}: GrammarLessonPageProps): Promise<Metadata> {
  const { slug } = await params;
  const chapter = getGrammarChapterBySlug(slug);

  if (!chapter) {
    return {
      title: "Grammar Lesson Not Found | BhashaBridge",
      description: "The requested grammar lesson could not be found.",
    };
  }

  return {
    title: `Ch ${chapter.number}: ${chapter.title} (${chapter.cefr}) | BhashaBridge`,
    description: `${chapter.titleHi} — Compare Hindi, English, and German grammar rules for ${chapter.title} with Devanagari pronunciation and common mistake tips.`,
  };
}

export default async function GrammarLessonPage({
  params,
}: GrammarLessonPageProps) {
  const { slug } = await params;
  const chapter = getGrammarChapterBySlug(slug);

  if (!chapter) {
    notFound();
  }

  return <GrammarLessonClient chapter={chapter} />;
}
