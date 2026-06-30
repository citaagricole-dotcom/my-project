import logoAsset from "@/assets/cita_logo_new.png.asset.json";

export function Logo({ className = "" }: { className?: string }) {
  return <img src={logoAsset.url} alt="Logo CITA" className={className} />;
}
