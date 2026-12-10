import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-3 px-6 py-24">
      <p className="num text-sm text-faint">404</p>
      <h1 className="text-[22px] font-semibold tracking-[-0.01em] text-ink">Página não encontrada</h1>
      <p className="text-[14px] leading-6 text-subtle">O endereço pode ter mudado ou a página não existe.</p>
      <Link href="/" className="mt-2 inline-flex h-9 items-center rounded-md border border-rule px-3.5 text-[13.5px] font-medium text-ink hover:bg-raised">
        Ir para a visão geral
      </Link>
    </div>
  );
}
