export interface StatProps {
  label: string;
  value: string;
  accent?: string;
}

export function Stat({ label, value, accent }: StatProps) {
  return (
    <div className="bg-[#0a0f26] border border-line px-4 py-3">
      <div className="font-pixel text-[7px] text-dim mb-1.5">{label}</div>
      <div className={`font-pixel text-[15px] ${accent ?? "text-ink"}`}>{value}</div>
    </div>
  );
}