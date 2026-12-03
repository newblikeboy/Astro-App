import { LoaderCircle, Info } from "lucide-react";
import { t } from "./i18n";
import "./pending-notice.css";
/** Button renders the shared styled button while forwarding standard button properties. */
export function Button({
  children,
  className = "",
  busy = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  busy?: boolean;
}) {
  return (
    <button
      className={"button " + className}
      {...props}
      disabled={props.disabled || busy}
      aria-busy={busy || undefined}
    >
      {busy ? <LoaderCircle className="spin" size={18} aria-hidden="true" /> : null}
      {children}
    </button>
  );
}
/** PendingNotice announces real pending work without invented percentages or blocking the page. */
export function PendingNotice({ label, hint }: { label: string; hint?: string }) {
  return <div className="pending-notice" role="status" aria-live="polite"><LoaderCircle size={19} className="spin" aria-hidden="true"/><div><p>{t(label)}</p>{hint && <small>{t(hint)}</small>}</div></div>;
}
/** ErrorBox renders a readable, accessible error message only when an error is present. */
export function ErrorBox({ error }: { error: string }) {
  return error ? (
    <p className="error" role="alert">
      <Info size={17} />
      {t(error)}
    </p>
  ) : null;
}
