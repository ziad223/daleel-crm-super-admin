import Link from "next/link";

export default function DeferredV2Page() {
  return (
    <main className="mx-auto max-w-xl space-y-4 p-8">
      <h1 className="text-2xl font-bold">هذه الوحدة غير مفعّلة في إصدار V1</h1>
      <p className="text-slate-600">لا توجد بيانات للعرض، ولن يُنفَّذ أي إجراء من هذه الصفحة.</p>
      <Link className="btn-accent inline-block" href="/dashboard">العودة إلى اللوحة</Link>
    </main>
  );
}
