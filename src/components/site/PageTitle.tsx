export function PageTitle({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="gutter grid items-end gap-6 pt-36 pb-16 md:grid-cols-[1fr_24rem] md:pt-48 md:pb-24">
      <h1 className="display text-[clamp(4.5rem,15vw,16rem)]">{title}</h1>
      <p className="max-w-[40ch] text-steel md:pb-4 md:text-lg">{children}</p>
    </div>
  );
}
