import { Navigate, useParams } from "react-router-dom";
import { PlatformLayout } from "../components/platform/PlatformLayout";
import { TopicCard } from "../components/platform/TopicCard";
import { getSubject } from "../features/subjects/registry";

export default function SubjectHub({ subjectId }: { subjectId?: string }) {
  const params = useParams();
  const subject = getSubject(subjectId ?? params.subjectId ?? "");
  if (!subject) return <Navigate to="/" replace />;
  return (
    <PlatformLayout title={subject.title}>
      <section className="relative overflow-hidden bg-brand-night px-4 py-12 text-white sm:px-8">
        <div className="pointer-events-none absolute -right-32 -top-32 h-80 w-80 rounded-full bg-brand-blue/25 blur-[100px]" aria-hidden />
        <div className="relative mx-auto max-w-5xl">
          <span className={`block h-1 w-16 rounded-full bg-gradient-to-r ${subject.accent}`} aria-hidden />
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{subject.title}</h1>
          <p className="mt-2 max-w-2xl text-lg text-white/75">{subject.pitch}</p>
        </div>
      </section>
      <section className="mx-auto grid max-w-5xl gap-4 px-4 py-8 sm:grid-cols-2 sm:px-8">
        {subject.topics.map((t) => (
          <TopicCard key={t.id} topic={t} />
        ))}
      </section>
    </PlatformLayout>
  );
}
