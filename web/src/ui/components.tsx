import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { BackArrow, Crown, PlusMinus } from "./PlusMinus";
import { plain, signed, type Player } from "../core";
import { colorHex } from "../playerColors";

/** Nombre de colonnes : une seule ligne jusqu'à 6 joueurs, puis des lignes équilibrées de 5 joueurs au plus (7 → 4+3, 12 → 3 × 4). */
export function gridColumns(n: number): number {
  if (n <= 6) return Math.max(1, n);
  const rows = Math.ceil(n / 5);
  return Math.ceil(n / rows);
}

export function PlayerGrid({ players, children, className = "" }: { players: Player[]; children: (p: Player) => ReactNode; className?: string }) {
  const style: CSSProperties = { gridTemplateColumns: `repeat(${gridColumns(players.length)}, minmax(0, 1fr))` };
  return (
    <div className={`grid ${className}`} style={style}>
      {players.map((p) => (
        <div key={p.id} className={`cell ${colorHex(p.color) ? "pc" : ""}`} style={{ "--nl": p.name.length, "--pc": colorHex(p.color) } as CSSProperties}>{children(p)}</div>
      ))}
    </div>
  );
}

/** `invert` : jeux où moins de points c'est mieux (Skyjo, 6 qui prend…) : un score positif est mauvais (rouge), un négatif est bon (vert). */
export function Score({ value, withSign, big, leader, invert }: { value: number; withSign?: boolean; big?: boolean; leader?: boolean; invert?: boolean }) {
  const text = withSign ? signed(value) : plain(value);
  // Très grands nombres (compteurs libres) : on réduit la taille plutôt que de déborder.
  const size = text.length > 9 ? "vlong" : text.length > 6 ? "long" : "";
  const cls = ["score", big ? "big" : "", leader ? "leader" : "", size, withSign ? (value > 0 ? (invert ? "neg" : "pos") : value < 0 ? (invert ? "pos" : "neg") : "") : ""];
  return <span className={cls.join(" ")} style={{ "--len": text.length } as CSSProperties}>{text}{big && leader && <Crown />}</span>;
}

export function Chip({ label, selected, onClick, disabled }: { label: string; selected: boolean; onClick(): void; disabled?: boolean }) {
  return (
    <button type="button" className={`chip ${selected ? "on" : ""} ${/^\d{1,2}$/.test(label) ? "short" : ""}`} aria-pressed={selected} disabled={disabled} onClick={onClick}>
      {label}
    </button>
  );
}

export const Chips = ({ children }: { children: ReactNode }) => <div className="chips">{children}</div>;
export const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="section">
    <h3>{title}</h3>
    {children}
  </section>
);

export function TopBar({ title, onBack, actions }: { title: ReactNode; onBack?: () => void; actions?: ReactNode }) {
  return (
    <header className="topbar">
      {onBack ? <button className="icon round back" aria-label="Retour" onClick={onBack}><BackArrow /></button> : <span className="icon-gap" />}
      <h1>{typeof title === "string" ? <span className="title-text">{title}</span> : title}</h1>
      <div className="actions">{actions}</div>
    </header>
  );
}

/** Bouton « Règles » : sur écran étroit il devient un simple « ? » pour laisser de la place au titre. */
export function RulesButton({ onClick }: { onClick(): void }) {
  return (
    <button className="btn outline small rules-btn" aria-label="Règles" onClick={onClick}>
      <span className="rules-label">Règles</span><span className="rules-q" aria-hidden="true">?</span>
    </button>
  );
}

/** Bouton « + / − » : un appui change d'un cran, un appui long fait défiler de plus en plus vite (utile jusqu'à 99 joueurs). */
function useHold(step: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const stepRef = useRef(step);
  stepRef.current = step;
  const stop = () => { clearTimeout(timer.current); timer.current = undefined; };
  useEffect(() => stop, []);
  const loop = (delay: number) => {
    timer.current = setTimeout(() => { held.current = true; stepRef.current(); loop(Math.max(50, delay * 0.85)); }, delay);
  };
  return {
    onPointerDown: () => { held.current = false; stop(); loop(450); },
    onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop,
    // Après un appui long, le « clic » qui suit le relâchement ne doit pas ajouter un cran de plus.
    onClick: () => { if (held.current) { held.current = false; return; } stepRef.current(); },
  };
}

export function Stepper({ value, min, max, onChange, label }: { value: number; min: number; max: number; onChange(v: number): void; label: string }) {
  const valueRef = useRef(value);
  valueRef.current = value;
  const less = useHold(() => onChange(Math.max(min, valueRef.current - 1)));
  const more = useHold(() => onChange(Math.min(max, valueRef.current + 1)));
  return (
    <div className="stepper" role="group" aria-label={label}>
      <button type="button" className="icon round" aria-label="Moins" disabled={value <= min} {...less}><PlusMinus plus={false} /></button>
      <span className="value">{value}</span>
      <button type="button" className="icon round" aria-label="Plus" disabled={value >= max} {...more}><PlusMinus plus /></button>
    </div>
  );
}

export function Dialog({ title, children, onClose, closeButton }: { title: string; children: ReactNode; onClose(): void; /** Croix en haut à droite (à la place d'un bouton « Fermer »). */ closeButton?: boolean }) {
  return (
    <div className="scrim" onClick={onClose}>
      <div className={`dialog ${closeButton ? "with-close" : ""}`} role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()}>
        {closeButton && <button type="button" className="icon round plain dialog-close" aria-label="Fermer" onClick={onClose}>✕</button>}
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}
