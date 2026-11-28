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
      <section className={`bg-gradient-to-br ${subject.accent} px-4 py-10 text-white sm:px-8`}>
        <div className="mx-auto max-w-5xl">
          <h1 className="text-3xl font-extrabold sm:text-4xl">{subject.title}</h1>
          <p className="mt-2 max-w-2xl text-lg text-white/90">{subject.pitch}</p>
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
