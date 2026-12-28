import { FOCUS } from "../ui.jsx";

/**
 * A link that opens in a tab of its own: a show can't leave the page it is on.
 * @param {{href: string, className?: string, children: React.ReactNode}} props
 */
export default function OutLink({ href, className = "", children }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={`rounded-sm font-medium text-indigo-700 underline decoration-dotted underline-offset-2 hover:decoration-solid dark:text-indigo-300 ${FOCUS} ${className}`}
    >
      {children}
    </a>
  );
}
